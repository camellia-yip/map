import express from "express";
import path from "path";
import dotenv from "dotenv";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";

dotenv.config();

const app = express();
app.use(express.json());

const PORT = 3000;

// Initialize Gemini Client server-side ONLY. Key is never leaked to browser.
const apiKey = process.env.GEMINI_API_KEY;
let ai: GoogleGenAI | null = null;

if (apiKey) {
  ai = new GoogleGenAI({
    apiKey: apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      }
    }
  });
}

// OpenSU3D Paper context for Gemini grounding
const OPENSU3D_PAPER_CONTEXT = `
Title: OpenSU3D: Open World 3D Scene Understanding using Foundation Models
Authors: Rafay Mohiuddin, Sai Manoj Prakhya, Fiona Collins, Ziyuan Liu and André Borrmann

Key Insights:
1. Introduction:
- Tackles Open-Set Instance-Level 3D scene representation.
- Overcomes limitations of per-point dense representations which raise memory and scale problems.
- Employs 2D foundation models GroundedSAM and GPT-4V to extract instance-level masks, names and captions, and maps them to a unified 3D point cloud incrementaly.
- Feature fusion schemes handle relative and contextual queries (e.g., "plant on table").
- Explores LLMs for spatial reasoning over the database M of 3D bounding boxes and centroids, achieving high performance.

2. Architecture & Methods:
A. Per-Image Feature Extraction:
- Series of images sampled with a stride "s = 40" frames.
- GroundedSAM extracts 2D masks M, bounding boxes BB, and predictions scores Spred. Thresholds: bounding box = 0.25, text = 0.25, IoU = 0.4.
- Bounding Box crops passed to GPT-4V with prompt: "Give name and description to the object. Output e.g. 'name':'description'" to obtain names N and detailed captions C.
- Feature vectors extracted via CLIP ViT-H-14 (laion2b-s32b-b79k).
- A crop scaling ratio Sr = [0.8, 1, 1.2] (k = 3 levels) increments of 0.2 is used.
- Multiscale Fusion formula:
f_MS = (1 / k) * sum_{i=1 to k} ( (f_1 * f_i) / max(||f_1||_2 * ||f_i||_2, epsilon) * f_i )
Here f_1 represents the best-fit crop's feature vector, epsilon = 1e-8. This projects other scales onto f_1.

B. 2D to 3D Fusion & Tracking:
- Each pixel (u,v) back-projected to 3D coordinate p inside a frame using depth D and camera intrinsics K and pose T:
  P_frame = T * D(u, v) * K^-1 * [u, v, 1]^T.
- Uses KDTree (spatial search voxel size epsilon = 0.02, i.e. 2cm) to match points between current frame P_frame and global scene P_scene.
- OverlapRatio formula:
  OverlapRatio = max({c_Ps}) / min(c_Pf, max({c_Ps}))
  where c_Pf is the point count of the single frame 3D segment, c_Ps is point count in scene segment.
- If OverlapRatio >= rho (rho = 0.3), overwrite 3D segment ID with matching historical scene entity ID to maintain consistent tracking. Otherwise register as a new entity in Global Hash Table Q.
- DBSCAN-based clustering (epsilon = 0.1, MinPts = 20) is run as post-processing on point cloud to reduce noise and isolate masks.
- Outlier filtering: walls, ground, ceiling, and bounding boxes > 95% of image area are excluded from CLIP feature extraction.

C. Scene representation M:
- Contains: Mask P, label name n, detailed caption c, fused multiview feature f_MV, 3D bounding box bb_3D, and centroid (xc, yc).
- Multiview Fusion is obtained by fusing top m = 5 feature vectors:
  f_MV = (1 / m) * sum_{i=1 to m} ( f_MSi + ( (f_MSi * f_Gi) / max(||f_MSi||_2 * ||f_Gi||_2, epsilon) ) * f_Gi )
  where f_Gi is the global image feature of frame i.

D. Downstream Applications:
- Open-Vocabulary Retrieval: Cosine similarity of text input feature f_K and visual features f_MV: S_score = f_K * f_MV / (||f_K||_2 * ||f_MV||_2).
- Open-Set Instance Segmentation: segment and track unknown objects on Replica dataset (mAcc = 42.6%, F-mIoU = 40.9%).
- LLM 3D Spatial Reasoning: Feed structured centroids, bounding boxes, labels, and captions M to LLM for spatial logic (e.g. "I feel cold, what should I do?" finding a blanket or space heater, proximity, etc.) in Cartesian coordinates.
`;

// API routes
app.post("/api/chat", async (req, res) => {
  try {
    const { message } = req.body;
    if (!message) {
      return res.status(400).json({ error: "Missing message query" });
    }

    if (!ai) {
      return res.json({
        answer: "⚠️ **Gemini API 密钥未配置**。可在右侧系统的 **Settings > Secrets** 面板中，添加名为 `GEMINI_API_KEY` 的环境变量来激活这款强大的人智能对话助手！\n\n我也能先用本地离线模式回答：您正在浏览的是 OpenSU3D 增量式 3D 开放世界场景地图。您可以点击画布上代表任意计算概念的 3D 发光节点以查阅公式与细节！",
        nodes: []
      });
    }

    // Call Gemini with Structured JSON Schema output to extract referenced nodelist
    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: message,
      config: {
        systemInstruction: `You are an expert AI researcher specializing in the "OpenSU3D" paper.
Based on the paper context below, answer the user's question accurately in elegant Chinese, citing formulas and exact parameters where appropriate.
In your response, you MUST ALSO identify which of the following node IDs are directly relevant or mentioned in this query and response:
Available node IDs:
- "rgbd_images" (RGB-D 图像序列)
- "camera_intrinsics" (相机内参 K)
- "global_poses" (全局位姿 T)
- "depth_maps" (深度图序列)
- "grounded_sam" (GroundedSAM 实例提议)
- "gpt4v_refinement" (GPT-4V 标注精炼)
- "clip_encoder" (CLIP 视觉编码器)
- "crop_expansion_ratio" (剪裁特征扩展)
- "multiscale_fusion" (多尺度特征融合)
- "back_projection" (3D 逆射影映射)
- "kdtree_search" (KD树近邻时空对齐)
- "overlap_ratio_metric" (3D 重叠比交叠计算)
- "id_replacement" (全局 ID 追踪哈希)
- "dbscan_clustering" (DBSCAN 稳态降噪去噪)
- "bounding_box_geometry" (3D包围盒与中心坐标)
- "multiview_fusion" (跨视角上下文特征融合)
- "opensu3d_scene_map" (OpenSU3D 场景认知图谱)
- "open_vocab_retrieval" (开放世界词汇检索)
- "open_set_segmentation" (未知开放集 3D 二维分割)
- "llm_spatial_reasoning" (LLM 3D 复杂空间推理)

You MUST return your response strictly formatted in JSON adhering to this schema:
{
  "answer": "markdown text answer written in elegant, academic Chinese",
  "nodes": ["list_of_relevant_node_ids"]
}

Context: ${OPENSU3D_PAPER_CONTEXT}`,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            answer: {
              type: Type.STRING,
              description: "The complete markdown formatted answer in Chinese, with academic tone."
            },
            nodes: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: "List of related Node ID strings selected from available nodes which are relevant to this discussion."
            }
          },
          required: ["answer", "nodes"]
        }
      }
    });

    const resultText = response.text?.trim() || "{}";
    try {
      const parsed = JSON.parse(resultText);
      res.json(parsed);
    } catch (e) {
      // Fallback if JSON format was slightly corrupted
      res.json({
        answer: resultText,
        nodes: []
      });
    }

  } catch (error: any) {
    console.error("Gemini API Error:", error);
    res.status(500).json({ error: error.message || "Internal server error" });
  }
});

// Setup dev server or static middleware
async function start() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

start();
