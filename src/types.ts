export interface ConceptNode {
  id: string;
  name: string;
  englishName: string;
  category: "input" | "2d_extraction" | "fusion_tracking" | "processing_3d" | "applications";
  description: string;
  mathFormula?: string;
  citations: string;
  details: string[];
  x: number;
  y: number;
  z: number;
  originalX?: number;
  originalY?: number;
  originalZ?: number;
}

export interface ConceptLink {
  source: string;
  target: string;
  label?: string;
}

export interface ChatMessage {
  id: string;
  sender: "user" | "bot";
  text: string;
  timestamp: string;
  highlightedNodes?: string[];
  isPending?: boolean;
}

export const CATEGORY_COLORS = {
  input: {
    base: "#e26c6d", // Muted Rose
    glow: "rgba(226, 108, 109, 0.4)",
    text: "text-[#e26c6d]",
    border: "border-[#e26c6d]/35",
    bg: "bg-[#e26c6d]/5",
    label: "数据输入 (Input Sequences)"
  },
  "2d_extraction": {
    base: "#dfb07b", // Muted Sand/Amber
    glow: "rgba(223, 176, 123, 0.4)",
    text: "text-[#dfb07b]",
    border: "border-[#dfb07b]/35",
    bg: "bg-[#dfb07b]/5",
    label: "2D特征提取 (2D Extraction)"
  },
  fusion_tracking: {
    base: "#7eba97", // Muted Sage
    glow: "rgba(126, 186, 151, 0.4)",
    text: "text-[#7eba97]",
    border: "border-[#7eba97]/35",
    bg: "bg-[#7eba97]/5",
    label: "2D至3D追踪 (Fusion & Tracking)"
  },
  processing_3d: {
    base: "#7fa5e3", // Muted Slate Blue
    glow: "rgba(127, 165, 227, 0.4)",
    text: "text-[#7fa5e3]",
    border: "border-[#7fa5e3]/35",
    bg: "bg-[#7fa5e3]/5",
    label: "3D后处理建图 (3D Maps)"
  },
  applications: {
    base: "#b498e6", // Muted Violet/Lavender
    glow: "rgba(180, 152, 230, 0.4)",
    text: "text-[#b498e6]",
    border: "border-[#b498e6]/35",
    bg: "bg-[#b498e6]/5",
    label: "下游应用推理 (Applications & LLM)"
  }
};
