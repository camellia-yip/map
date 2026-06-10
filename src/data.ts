import { ConceptNode, ConceptLink } from "./types";

export const nodes: ConceptNode[] = [
  // --- LAYER 1: INPUT SEQUENCE DATA ---
  {
    id: "rgbd_images",
    name: "RGB-D 图像序列",
    englishName: "RGB-D Image Sequence",
    category: "input",
    description: "机器人运动过程中采集的彩色 (RGB) 与对应物理深度 (Depth) 帧流。通过按步长采样，在重叠覆盖率与低冗余计算开销间取得优雅平衡。",
    mathFormula: "\\mathcal{I} = \\{ I_0, I_1, I_2, ..., I_n \\}",
    citations: "Replica 采样采样跨度 s = 40 帧",
    details: [
      "作为系统最原始的感知数据，包含物体反求三维形体的物理基础",
      "高重叠率的多视角流便于系统跨视角追踪并一致关联物体",
      "作为 GroundedSAM 前向分割的核心色彩视觉源",
      "非批处理处理，支持增量式机器人在线建图"
    ],
    x: -120,
    y: -150,
    z: -30
  },
  {
    id: "camera_intrinsics",
    name: "相机内参",
    englishName: "Camera Intrinsics K",
    category: "input",
    description: "定义相机感光芯片到镜头的焦距、主点光学常数。是将 2D 像素位面映射到 3D 相机坐标位面几何射影的比例标尺。",
    mathFormula: "K = \\begin{pmatrix} f_x & 0 & c_x \\\\ 0 & f_y & c_y \\\\ 0 & 0 & 1 \\end{pmatrix}",
    citations: "控制单帧单像素的三维反投影比例",
    details: [
      "用于建立 2D 贴图像素坐标 (u, v) 与 3D 射线条间的解析连通性",
      "提供几何逆映射中不可或缺的尺度比率校准",
      "能良好适应异构相机的视野 (FOV) 变换"
    ],
    x: -40,
    y: -150,
    z: -120
  },
  {
    id: "global_poses",
    name: "全局位姿",
    englishName: "Global Poses T",
    category: "input",
    description: "反映相机当前绝对机位在三维世界参考里的位置和姿态。来自于移动机器人的里程计 (Odometry) 或 SLAM 地图定位结果。",
    mathFormula: "T = [R \\mid t] \\in \\mathbb{R}^{4 \\times 4}",
    citations: "从 SLAM 里程计或位姿评估系统实时抓取",
    details: [
      "将局部相机坐标系计算的点云刚体平移旋转对齐至全局统一世界坐标系",
      "使得机器人在行走时能将分散的相片碎块无缝拼接成宏观场景",
      "用于校准多视角对于同一个物理位置的视差观测向量"
    ],
    x: 40,
    y: -150,
    z: -120
  },
  {
    id: "depth_maps",
    name: "深度图序列",
    englishName: "Depth Maps D",
    category: "input",
    description: "由红外飞行时间 (ToF) 或双目立体深度解码获知的每个像素对应的物理距离值。是重建 3D 物体不可或缺的几何基础。",
    mathFormula: "D(u, v) \\in \\mathbb{R}",
    citations: "场景体素尺寸大小归格 ϵ = 0.02 (2cm)",
    details: [
      "与 K 直接成乘法映射，决定 3D 新反写点的绝对 Z 轴深度距离",
      "提供高频细节几何断层，从而刻画 2D 边缘转至 3D 边界时的阻断面",
      "对透亮、高反光及极深色杂音表面易失真，需 DBSCAN 点云离群去噪"
    ],
    x: 120,
    y: -150,
    z: -30
  },

  // --- LAYER 2: 2D FEATURE EXTRACTION ---
  {
    id: "grounded_sam",
    name: "GroundedSAM 实例提议",
    englishName: "GroundedSAM Proposal",
    category: "2d_extraction",
    description: "级联 RAM++、GroundingDINO 与 SAM 进行深度多任务图像推理。在 2D 零样样本状态下输出高鲁棒的物体标签名、物体定位框 BB 及其像素完备二维掩模集 M。",
    mathFormula: "M, BB, S_{pred} = \\text{GroundedSAM}(I')",
    citations: "检测阈值 parameter: bounding_box_th = 0.25; text_th = 0.25",
    details: [
      "使用 RAM++ 极其庞大的开放视觉分类库提取零样本潜在事物名称 N",
      "基于 GroundingDINO 在文字 Prompt 下定位高精贴物包围框 BB",
      "输入 SAM 高品质模型生成具有抗锯齿质感的 2D 掩模，划定精确的前景"
    ],
    x: -140,
    y: -50,
    z: 50
  },
  {
    id: "gpt4v_refinement",
    name: "GPT-4V 标注精炼",
    englishName: "GPT-4V Refinement",
    category: "2d_extraction",
    description: "针对 GroundedSAM 所抠选的 2D 实例区域，裁切图像局部并直接送入 GPT-4V 视觉大模型进行智能细粒度标注，产出纯净的英语短提词并过滤伪实例。",
    mathFormula: "\\text{Prompt: } ``\\text{Give name and description to the object}''",
    citations: "选择最匹配评分的 top m 裁剪帧图像输入 GPT-4V 精研",
    details: [
      "通过多模态预训练模型滤除 GroundedSAM 提取出的错误冗余背景标签",
      "生成符合人类自然认知的细粒度材质、属性和精炼物体称谓",
      "解决 2D 识别对类似物体出现近义和分类混乱的归属分类盲区"
    ],
    x: -70,
    y: -50,
    z: 130
  },
  {
    id: "clip_encoder",
    name: "CLIP 图像编码器",
    englishName: "CLIP Visual Encoder",
    category: "2d_extraction",
    description: "OpenAI CLIP 预训练编码器。将物体的二维图案映射到极度紧凑的统一语言-图像（Text-Image）多模态高阶特征向量上，为开放世界检索架设统一相似桥梁。",
    mathFormula: "f_1 = \\text{CLIP}(Crop_1(I'))",
    citations: "采用 pre-trained ViT-H-14 CLIP 视觉模型",
    details: [
      "提取物体裁剪块的核心嵌入特征，保持其与相应文本检索的高相似度",
      "生成整帧图片的宏观全局特征向量 $f_G$ 用于后续的环境背景融合",
      "由于是全连接降维，丢失了微观深度分布和遮挡几何抗扰度"
    ],
    x: 70,
    y: -50,
    z: 130
  },
  {
    id: "crop_expansion_ratio",
    name: "多尺度裁剪扩张",
    englishName: "Crop Scale Ratio Sr",
    category: "2d_extraction",
    description: "在裁剪物体的 2D 区域时，使用不同的物理边界扩张拉伸比例。能在 CLIP 向量学习中不仅学习本物体的视觉信息，还自然吃进邻近局部上下文关系。",
    mathFormula: "S_r = [0.8, 1.0, 1.2], \\quad k = 3",
    citations: "使用 k = 3 个裁剪等级，采用 0.2 的比例拉伸阶梯",
    details: [
      "在近距离级别 ($0.8$) 能够提取更纯净、物我解耦的实例局部纹理",
      "在远距离级别 ($1.2$) 吸收环境提示，利于后续解答‘花在桌子上’等关系查询",
      "多层级提取极大地解决了 CLIP 在单尺度下检索小物体的弱敏感性"
    ],
    x: 140,
    y: -50,
    z: 50
  },
  {
    id: "multiscale_fusion",
    name: "多尺度特征融合",
    englishName: "Multiscale Fusion",
    category: "2d_extraction",
    description: "提出一种高度精炼的多尺度权重融合逻辑。摒弃无脑的简单求余弦平均法，将各个邻近尺度的扩展向量投影到核心代表尺度特征上的相似性对特征加权聚集。",
    mathFormula: "f_{MS} = \\frac{1}{k} \\sum_{i=1}^k \\frac{f_1 \\cdot f_i}{\\max(\\|f_1\\|_2 \\cdot \\|f_i\\|_2, \\varepsilon)} \\cdot f_i",
    citations: "公式 (5)，引入微动极小纠偏因子 \\varepsilon \\approx 10^{-8}",
    details: [
      "自动强化最合理、表征能力最强的多尺度融合嵌入，消减噪声偏移量",
      "不仅具有高可分本体特征，又隐式融入邻近物体的空间提示向量",
      "显著提升模型对各种复杂且长句子查询的零样本匹配精度"
    ],
    x: 0,
    y: -50,
    z: -140
  },

  // --- LAYER 3: FUSION & TRACKING ---
  {
    id: "back_projection",
    name: "3D 逆向投影映射",
    englishName: "3D Back-Projection",
    category: "fusion_tracking",
    description: "利用点物理逆深度公式，将 RGB 画幅上每个落于 SAM 掩模底下的像素，借助 K 和 T 反写物理推至真实三维坐标 $[x, y, z]$。赋予像素唯一且代表的 3D 实存意义。",
    mathFormula: "P_{frame} = \\left\\{ T \\left( D(u, v) \\cdot K^{-1} \\begin{bmatrix} u \\\\ v \\\\ 1 \\end{bmatrix} \\right), M'(u, v) \\right\\}",
    citations: "公式 (1)，为了完美剥离连通层，对 2D 掩模额外施加 px = 20 的掩模边缘膨胀",
    details: [
      "完成了离散 2D 的纯语义向连续 3D 几何大度量的时空转化",
      "将 2D 前景局部精准锚定到物理世界并标记唯一临时分割 ID",
      "利用点云切片局部采样，在有限内存开销内保存物体的深度分布"
    ],
    x: -140,
    y: 50,
    z: -50
  },
  {
    id: "kdtree_search",
    name: "KD树近邻时空对齐",
    englishName: "KDTree Search",
    category: "fusion_tracking",
    description: "鉴于长序列拼合带来的多视段重叠几何开销，对当前帧点云建立 KD-Tree 树型物理结构。将已有全局场景点云的碰撞比对，快速聚焦由于空间重合度产生的碰撞子局部内。",
    mathFormula: "d(p, q) < \\epsilon \\quad (\\epsilon = 0.02)",
    citations: "空间搜索阈值 ϵ = 0.02 (2cm) 并限制空间在重叠面内",
    details: [
      "由无脑的 $O(N_1 \\times N_2)$ 对抗搜索提升到常数及对数级 $O(N \\log N)$ 效率",
      "极大缩减在整条全景图序列反向对齐中的每帧耗时，保证系统满足增量要求",
      "完美解决因测量局部残卷与视角跳变在匹配时面临的大部分盲点问题"
    ],
    x: -50,
    y: 50,
    z: 140
  },
  {
    id: "overlap_ratio_metric",
    name: "3D 点云重叠比计算",
    englishName: "Overlap Ratio Metric",
    category: "fusion_tracking",
    description: "提出一种创新的几何交叠度比率算法。它分别计算已有场景 3D 分类块与当前反投影新点片的共享交集。用以客观评判这两个不同视图抓出的物理快是不是同一个物体。",
    mathFormula: "\\text{OverlapRatio} = \\frac{\\max(\\{c_{Ps}\\})}{\\min(c_{Pf}, \\max(\\{c_{Ps}\\}))}",
    citations: "公式 (2)，重叠决策匹配的硬阈值定为 \\rho = 0.3",
    details: [
      "$c_{Pf}$ 及 $c_{Ps}$ 对应当前帧和全局场景相近点数分布",
      "当重叠率达到 $\\ge \\rho = 0.3$ 时被识别为旧物体，保留旧 ID 并实行向量和点集的增量累积",
      "低于该阈值说明这是个刚进入相机边缘的新物体，立刻创建新 ID 注册"
    ],
    x: 50,
    y: 50,
    z: 140
  },
  {
    id: "id_replacement",
    name: "全局 ID 追踪与对齐",
    englishName: "Unique ID Tracking & Hash Table Q",
    category: "fusion_tracking",
    description: "维护一个持久化的非空全实例全局映射哈希表 Q。它追踪全局唯一的 Instance IDs。遇到有匹配的合并观测时快速用旧的全局 ID 进行覆盖替换，保持单物体在机器人移动过程中的一惯单 ID 性。",
    mathFormula: "Q : Q \\mapsto \\{ID \\in \\text{uniq}(ID \\in P_{scene})\\}",
    citations: "比传统的跨视图 CLIP 平均距离去辨识更精准，因为它基于无可辩驳的 3D 几何交叠",
    details: [
      "提供完美的长期视角下跨视角重识别（Re-ID）能力",
      "当相机在房间里面打圈环绕回来时，能够瞬间把曾经发现的物体认出来而不断联",
      "保证了语义信息（文字标注、CLIP 特征向量）能跨帧极其平滑、低延迟地连续共享"
    ],
    x: 140,
    y: 50,
    z: -50
  },

  // --- LAYER 4: 3D MAP & PROCESSING ---
  {
    id: "dbscan_clustering",
    name: "DBSCAN 稳态降噪去噪",
    englishName: "DBSCAN Clustering",
    category: "processing_3d",
    description: "多帧图像叠加不可避免会带来大量的重投影噪点、散乱微尘和视角边界的拖尾干扰。利用基于密度的 DBSCAN 算法在后处理中直接切除碎杂点，对多视角 3D 外观进行清洗。",
    mathFormula: "\\epsilon = 0.1, \\quad \\text{MinPts} = 20",
    citations: "聚类去噪距离阈值 ϵ = 0.1, 最小邻群数 MinPts = 20",
    details: [
      "移除由于深度不精确和遮挡边缘半影所产生的 3D 漂浮像素尘埃",
      "将碎片点云物理重聚合，使得每个 3D 物体在物理结构上完美连续且自合",
      "针对可能出现连通错误的超庞大簇，自动提取点群前 $80\\%$ 大的子核重新按独立实体分割"
    ],
    x: -120,
    y: 130,
    z: -50
  },
  {
    id: "bounding_box_geometry",
    name: "3D Bounding Box 包围盒",
    englishName: "3D Bounding Box & Centroid",
    category: "processing_3d",
    description: "为每个去噪清空后的高精度实例点云实体，解析其世界三维质心 $(x_c, y_c, z_c)$ 和外接 3D 朝向包围外盒。是机器人能安全防撞、对准夹取物体的底层底层表达。",
    mathFormula: "(x_c, y_c, z_c)_i, \\quad \\text{bb}_{3D, i}",
    citations: "在点云散漫分布时迅速重建其实体体积占据特征",
    details: [
      "向空间推理引擎和大模型提供质心在笛卡尔直角平面下的绝对米级物理坐标",
      "利用 3D 包围外盒的信息，通过计算物理距离，完成空间相对关系推导",
      "极度紧缩不必要的 3D 精细点云传输，向大语言模型传输仅需几行几何文本"
    ],
    x: -40,
    y: 130,
    z: -120
  },
  {
    id: "multiview_fusion",
    name: "跨视角上下文特征融合",
    englishName: "Multiview Feature Fusion",
    category: "processing_3d",
    description: "在全局，将同一物体在历史 top m 帧图像中的特征向量进行融合。创新性地求取物体局部 CLIP 嵌入与全景大图特征 $f_{G}$ 之间的投影。通过加权使实例向量真正感知宏观环境语义。",
    mathFormula: "f_{MV} = \\frac{1}{m} \\sum_{i=1}^m f_{MSi} + \\left( \\frac{f_{MSi} \\cdot f_{Gi}}{\\max(\\|f_{MSi}\\|_2 \\cdot \\|f_{Gi}\\|_2, \\varepsilon)} \\right) \\cdot f_{Gi}",
    citations: "公式 (6)，用于将全图大背景（如“厨房桌上”）灌注进入实例特征向量之中，使用 m = 5",
    details: [
      "投影融合系数使得环境的语义和物体的类别天然捆绑，不再是个突兀的孤立点",
      "极大提高了系统针对‘位于桌子上的杯子’这一类伴随相对指示命令的响应度",
      "基于余弦大投影的高动态表征，显著克服了因单一视角阴影、逆光导致的信息偏轨"
    ],
    x: 40,
    y: 130,
    z: -120
  },
  {
    id: "opensu3d_scene_map",
    name: "OpenSU3D 场景认知图谱",
    englishName: "OpenSU3D Scene Map",
    category: "processing_3d",
    description: "融合阶段所得的终极产物数据库 $\\mathcal{M}$。每一条记录都是一个代表性的 3D 实体，集成了高精 3D 遮罩、融合多视角 CLIP 特征向量、GPT-4V 的精细文字描述及绝对物我笛卡尔几何数据。",
    mathFormula: "\\mathcal{M} = \\left\\{ (P, n, c, f_{MV}, \\text{bb}_{3D}, (x_c, y_c, z_c))_i \\mid i \\in \\text{uniq}(ID) \\right\\}",
    citations: "全系统高度集中的三维多模态核心数据库",
    details: [
      "作为空间推理大脑和物理定位模块统一的基础事实底盘",
      "包含纯 3D 实物的完整高阶语境特征，随时应答多语意形式检索",
      "去除了千万级点云大容量冗余，形成超轻盈、高可读的场景多模态目录"
    ],
    x: 120,
    y: 130,
    z: -50
  },

  // --- LAYER 5: DOWNSTREAM APPLICATIONS ---
  {
    id: "open_vocab_retrieval",
    name: "开放世界词汇表检索",
    englishName: "Open Vocabulary Instance Retrieval",
    category: "applications",
    description: "通过直接将用户任意输入的查询短语（如“装咖啡的马克杯”、“蓝白相间的洗漱包”）使用 CLIP 文本端转换为 $f_K$，并全速检索与场景图谱 $\\mathcal{M}$ 的余弦距离评分。毫秒级定位目标 3D 掩模。",
    mathFormula: "S_{score} = \\max\\left( \\frac{f_K \\cdot f_{MV}}{\\|f_K\\|_2 \\cdot \\|f_{MV}\\|_2} \\right)",
    citations: "支持属性检索、关联检索和功用功能性的抽象词汇模糊检索",
    details: [
      "从常识数据库关联到具体的 3D 体素。支持‘你可以坐下看书的家具’这类暗指检索",
      "计算是在紧凑的实例级特征空间内并行，无需冗长的逐点对比，检索效率极快",
      "可以在 ScanNet 和 Replica 等大规模杂乱房间里做到无监督、零样本分类定位"
    ],
    x: -120,
    y: 210,
    z: 80
  },
  {
    id: "open_set_segmentation",
    name: "未知开放集 3D 语义分割",
    englishName: "Open-Set 3D Instance Segmentation",
    category: "applications",
    description: "由于整个 3D 分类并不限制在固定的比如“20类/40类”闭集训练集中，所以对全屋所有零碎实体能够做到完全的增量增量式语义分割。完全摆脱有限类标签的束缚。",
    mathFormula: "\\text{mAcc} = 42.6\\%, \\quad \\text{F-mIoU} = 40.9\\% \\quad (\\text{Replica})",
    citations: "在精准度、F-mIoU 双重指标上打破多项世界级 SOTA 纪录",
    details: [
      "即便对新兴奇特的玩具、前卫设计感的摆件也能够通过 2D 基础模型分割并投射回 3D 边界学实体里",
      "利用几何邻近度自动完成跨视角边界一致性修复，使 3D 实例割裂度更小、形态更完整",
      "为仓储机器人搬运未知货物或服务机器人整理杂乱屋子提供高精度物理底执掩膜"
    ],
    x: 0,
    y: 210,
    z: -120
  },
  {
    id: "llm_spatial_reasoning",
    name: "LLM 3D 复杂空间推理",
    englishName: "LLM 3D Spatial Reasoning",
    category: "applications",
    description: "将场景图谱 $\\mathcal{M}$ 高度提炼为文本 JSON。喂给大语言模型作为它的常识输入脑。让 LLM 可以像真实机器人那样计算欧氏距离、常识推演各种复杂的动作和规划难题。",
    mathFormula: "\\text{Output} = \\text{LLM}(\\mathcal{M}' \\mid \\text{System Prompts})",
    citations: "在Replica上取得 0.83 以及 ScanNet 上取得 0.68 的超高空间逻辑规划答题成功率",
    details: [
      "支持推理逻辑，例如用户问‘我感到有点冷该干什么？’，LLM 根据 $\\mathcal{M}$ 寻找并指出‘绿色的被毯 (毯子，ID:5)’或者是‘暖气阀门 (ID:11)’的绝对质心和操作包围盒",
      "大语言模型无需加载庞大 3D 文件。极致节约了 API 通信代价和处理资源",
      "支持在嘈杂环境里分析多重条件并排序：洗手池比餐桌离床更近还是离门更近"
    ],
    x: 120,
    y: 210,
    z: 80
  }
];

export const links: ConceptLink[] = [
  // Inputs Flow
  { source: "rgbd_images", target: "grounded_sam", label: "RGB画面抽取" },
  { source: "depth_maps", target: "back_projection", label: "物理深度反算" },
  { source: "camera_intrinsics", target: "back_projection", label: "内参约束比例" },
  { source: "global_poses", target: "back_projection", label: "坐标统一对齐" },

  // GroundedSAM Flow
  { source: "grounded_sam", target: "gpt4v_refinement", label: "定位框裁剪" },
  { source: "grounded_sam", target: "clip_encoder", label: "2D多尺度抠图" },
  { source: "grounded_sam", target: "back_projection", label: "掩模三维投影" },

  // GPT-4V & CLIP Features Flow
  { source: "clip_encoder", target: "crop_expansion_ratio", label: "多尺度延申" },
  { source: "crop_expansion_ratio", target: "multiscale_fusion", label: "加权特征聚合" },
  { source: "multiscale_fusion", target: "back_projection", label: "特征投影" },

  // Intermediary Projection and KD-Tree
  { source: "back_projection", target: "kdtree_search", label: "极速邻点检索" },
  { source: "kdtree_search", target: "overlap_ratio_metric", label: "相近交叠度估计" },
  { source: "overlap_ratio_metric", target: "id_replacement", label: "ID对齐与合并" },

  // Tracking and Post-processing
  { source: "id_replacement", target: "dbscan_clustering", label: "累积点云滤波" },
  { source: "gpt4v_refinement", target: "id_replacement", label: "多帧语义投票" },

  // Spatial representation & Application mapping
  { source: "dbscan_clustering", target: "bounding_box_geometry", label: "实体成形几何" },
  { source: "dbscan_clustering", target: "multiview_fusion", label: "跨视角均值纠偏" },
  { source: "bounding_box_geometry", target: "opensu3d_scene_map", label: "笛卡尔坐标注册" },
  { source: "multiview_fusion", target: "opensu3d_scene_map", label: "高动态多模态特征" },

  // Applications
  { source: "opensu3d_scene_map", target: "open_vocab_retrieval", label: "余弦相似度极速比对" },
  { source: "opensu3d_scene_map", target: "open_set_segmentation", label: "体基三维掩模分割" },
  { source: "opensu3d_scene_map", target: "llm_spatial_reasoning", label: "语境事实库注入" }
];
