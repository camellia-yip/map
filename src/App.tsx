import React, { useState, useEffect, useRef, useMemo, ChangeEvent } from "react";
import { animate, motion, AnimatePresence } from "motion/react";
import {
  RotateCw,
  ZoomIn,
  ZoomOut,
  Search,
  Send,
  Brain,
  Cpu,
  Database,
  Activity,
  RefreshCw,
  Layers,
  BookOpen,
  ChevronRight,
  HelpCircle,
  Sparkles,
  Check,
  Play,
  Pause,
  ExternalLink,
  ChevronLeft,
  ChevronRight as ChevronRightIcon,
  MessageCircle,
  X,
  Plus
} from "lucide-react";
import { nodes as initialNodes, links } from "./data";
import { ConceptNode, ChatMessage, CATEGORY_COLORS } from "./types";

export default function App() {
  // --- UI STATES ---
  const [nodes, setNodes] = useState<ConceptNode[]>(initialNodes);
  const [selectedNodeId, setSelectedNodeId] = useState<string>("opensu3d_scene_map");
  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [activeCategoryFilter, setActiveCategoryFilter] = useState<string | null>(null);
  
  // --- 3D INTERACTIVE CANVAS STATES ---
  const [zoom, setZoom] = useState<number>(0.92);
  const [yaw, setYaw] = useState<number>(-0.45); // horizontal angle
  const [pitch, setPitch] = useState<number>(0.21); // vertical angle
  const [isRotating, setIsRotating] = useState<boolean>(true);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [dragStart, setDragStart] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [dragStartAngles, setDragStartAngles] = useState<{ yaw: number; pitch: number }>({ yaw: 0, pitch: 0 });
  
  // --- TAB CONTROLS ---
  const [activeTab, setActiveTab] = useState<"detail" | "ai_chat">("detail");
  
  // --- AI CHATBOT STATES ---
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([
    {
      id: "welcome",
      sender: "bot",
      text: "👋 您好！我是 **OpenSU3D 学术研究大脑**。\n\n我已经将整篇《OpenSU3D: Open World 3D Scene Understanding using Foundation Models》论文的知识图谱索引进了我的推理内核。\n\n点击 3D 认知地图中发光的重要节点查看其公式指标，或直接在此向我提问（如：*“这篇论文是如何融合多视角特征的？”*），我将为您解答，并在 3D 画布中点亮和追踪关联核心概念！",
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      highlightedNodes: ["opensu3d_scene_map"]
    }
  ]);
  const [userInput, setUserInput] = useState<string>("");
  const [isChatLoading, setIsChatLoading] = useState<boolean>(false);
  
  // --- REFS ---
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const animationFrameRef = useRef<number | null>(null);
  const rotationAngleRef = useRef<number>(0);

  // --- DERIVED SELECTED NODE ---
  const selectedNode = useMemo(() => {
    return nodes.find(n => n.id === selectedNodeId) || nodes[0];
  }, [nodes, selectedNodeId]);

  // --- SAMPLE AI QUESTIONS ---
  const sampleQuestions = [
    { text: "这篇论文的核心贡献是什么？", short: "核贡献" },
    { text: "如何利用多尺度裁剪扩展(Crop Scale Ratio)增强 CLIP？", short: "多尺度" },
    { text: "2D 到 3D 的重叠度评测 (Overlap Ratio) 如何结算？", short: "重叠度" },
    { text: "DBSCAN 算法在此起到什么重塑作用？", short: "DBSCAN" },
    { text: "如何在大模型下执行空间推理 (Spatial Reasoning)？", short: "空间推理" }
  ];

  // --- FILTERED NODES LIST ---
  const filteredNodes = useMemo(() => {
    return nodes.filter(node => {
      const matchSearch = 
        node.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        node.englishName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        node.description.toLowerCase().includes(searchQuery.toLowerCase());
      
      const matchCategory = activeCategoryFilter ? node.category === activeCategoryFilter : true;
      
      return matchSearch && matchCategory;
    });
  }, [nodes, searchQuery, activeCategoryFilter]);

  // --- CANVAS INTERACTION & perspecitve projection draw ---
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let width = canvas.width;
    let height = canvas.height;

    // Pulse effects
    let pulseProgress = 0;

    const handleResize = () => {
      if (canvas && containerRef.current) {
        width = containerRef.current.clientWidth;
        height = containerRef.current.clientHeight;
        canvas.width = width * window.devicePixelRatio;
        canvas.height = height * window.devicePixelRatio;
        canvas.style.width = `${width}px`;
        canvas.style.height = `${height}px`;
        ctx.scale(window.devicePixelRatio, window.devicePixelRatio);
      }
    };

    handleResize();
    window.addEventListener("resize", handleResize);

    // Animation Render loop
    const render = () => {
      ctx.clearRect(0, 0, width, height);
      
      // Auto-rotation handling
      let currentYaw = yaw;
      if (isRotating && !isDragging) {
        rotationAngleRef.current += 0.003;
        currentYaw = yaw + rotationAngleRef.current;
      }

      pulseProgress = (pulseProgress + 0.01) % 1;

      // Project Nodes to 2D
      const projectedNodes = nodes.map(node => {
        // Translate node slightly so center is origin
        const x = node.x;
        const y = node.y;
        const z = node.z;

        // Yaw Y-axis rotation
        const cosY = Math.cos(currentYaw);
        const sinY = Math.sin(currentYaw);
        const x1 = x * cosY - z * sinY;
        const z1 = x * sinY + z * cosY;

        // Pitch X-axis rotation
        const cosP = Math.cos(pitch);
        const sinP = Math.sin(pitch);
        const y2 = y * cosP - z1 * sinP;
        const z2 = y * sinP + z1 * cosP;

        // Perspective Projection
        const cameraDistance = 450;
        const fov = 380;
        const scaleZ = fov / (z2 + cameraDistance);

        const screenX = width / 2 + x1 * scaleZ * zoom;
        const screenY = height / 2 + y2 * scaleZ * zoom;

        return {
          ...node,
          projX: screenX,
          projY: screenY,
          depth: z2, // Keep depth for sorting (Painter's algorithm)
          scaleZ: scaleZ
        };
      });

      // Sort nodes back-to-front (Painter's algorithm to render overlapping properly)
      const sortedProjectedNodes = [...projectedNodes].sort((a, b) => b.depth - a.depth);

      // --- DRAW CYBER BACKGROUND GRID RINGS ---
      ctx.strokeStyle = "rgba(255, 255, 255, 0.02)";
      ctx.lineWidth = 0.8;
      
      // Draw grid ring level 1 (Inputs)
      ctx.save();
      ctx.strokeStyle = "rgba(226, 108, 109, 0.03)";
      ctx.beginPath();
      ctx.ellipse(width / 2, height / 2 - 150 * zoom * Math.cos(pitch), 150 * zoom, 50 * zoom, 0, 0, 2 * Math.PI);
      ctx.stroke();
      ctx.restore();

      // Draw grid ring level 3 (Fusion)
      ctx.save();
      ctx.strokeStyle = "rgba(126, 186, 151, 0.03)";
      ctx.beginPath();
      ctx.ellipse(width / 2, height / 2 + 50 * zoom * Math.cos(pitch), 150 * zoom, 50 * zoom, 0, 0, 2 * Math.PI);
      ctx.stroke();
      ctx.restore();

      // Draw grid ring level 5 (Applications)
      ctx.save();
      ctx.strokeStyle = "rgba(180, 152, 230, 0.03)";
      ctx.beginPath();
      ctx.ellipse(width / 2, height / 2 + 210 * zoom * Math.cos(pitch), 150 * zoom, 50 * zoom, 0, 0, 2 * Math.PI);
      ctx.stroke();
      ctx.restore();

      // --- DRAW 3D CONNECTIONS (LINKS) ---
      links.forEach(link => {
        const sourceNode = projectedNodes.find(n => n.id === link.source);
        const targetNode = projectedNodes.find(n => n.id === link.target);

        if (sourceNode && targetNode) {
          const isSelectedPath = 
            sourceNode.id === selectedNodeId || 
            targetNode.id === selectedNodeId;

          const isHoveredPath = 
            hoveredNodeId && (sourceNode.id === hoveredNodeId || targetNode.id === hoveredNodeId);

          // Connection styling
          ctx.beginPath();
          ctx.moveTo(sourceNode.projX, sourceNode.projY);
          ctx.lineTo(targetNode.projX, targetNode.projY);

          if (isSelectedPath) {
            ctx.strokeStyle = "rgba(255, 255, 255, 0.65)";
            ctx.lineWidth = 1.8;
          } else if (isHoveredPath) {
            ctx.strokeStyle = "rgba(255, 255, 255, 0.3)";
            ctx.lineWidth = 1.2;
          } else {
            ctx.strokeStyle = "rgba(255, 255, 255, 0.06)";
            ctx.lineWidth = 0.8;
          }
          ctx.stroke();

          // Flow data movement pulse - pure white particles for minimalism
          ctx.fillStyle = isSelectedPath ? "#ffffff" : "rgba(255, 255, 255, 0.35)";
          const ratio = (pulseProgress + (sourceNode.x % 10) / 10) % 1;
          const particleX = sourceNode.projX + (targetNode.projX - sourceNode.projX) * ratio;
          const particleY = sourceNode.projY + (targetNode.projY - sourceNode.projY) * ratio;
          
          ctx.beginPath();
          ctx.arc(particleX, particleY, isSelectedPath ? 3 : 1.8, 0, 2 * Math.PI);
          ctx.fill();

          // Label center of selected links briefly
          if (isSelectedPath && link.label && sourceNode.scaleZ > 0.8) {
            ctx.save();
            ctx.fillStyle = "rgba(255, 255, 255, 0.75)";
            ctx.font = "9px monospace";
            ctx.textAlign = "center";
            const midX = (sourceNode.projX + targetNode.projX) / 2;
            const midY = (sourceNode.projY + targetNode.projY) / 2;
            ctx.fillText(link.label, midX, midY - 6);
            ctx.restore();
          }
        }
      });

      // --- DRAW 3D NODES & labels ---
      sortedProjectedNodes.forEach(node => {
        const isSelected = node.id === selectedNodeId;
        const isHovered = node.id === hoveredNodeId;
        const colorCfg = CATEGORY_COLORS[node.category];

        const baseSize = 7.5;
        const radius = (baseSize + (node.scaleZ * 3.5)) * (isSelected ? 1.5 : isHovered ? 1.25 : 1.0);

        // Highlight halo/glowing background - soft white/gray glow
        if (isSelected || isHovered) {
          ctx.save();
          const shadowGrad = ctx.createRadialGradient(
            node.projX, node.projY, radius * 0.3,
            node.projX, node.projY, radius * 2.5
          );
          shadowGrad.addColorStop(0, isSelected ? "rgba(255, 255, 255, 0.15)" : "rgba(255, 255, 255, 0.08)");
          shadowGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
          ctx.fillStyle = shadowGrad;
          ctx.beginPath();
          ctx.arc(node.projX, node.projY, radius * 2.5, 0, 2 * Math.PI);
          ctx.fill();
          ctx.restore();
        }

        // Concentric shell ring
        ctx.save();
        ctx.beginPath();
        ctx.arc(node.projX, node.projY, radius + (isSelected ? 2.5 : 1.8), 0, 2 * Math.PI);
        ctx.strokeStyle = isSelected ? "rgba(255, 255, 255, 0.85)" : "rgba(255, 255, 255, 0.25)";
        ctx.lineWidth = isSelected ? 1.2 : 0.6;
        ctx.stroke();
        ctx.restore();

        // Node Solid Core
        const nodeGrad = ctx.createRadialGradient(
          node.projX - radius * 0.25, node.projY - radius * 0.25, radius * 0.05,
          node.projX, node.projY, radius
        );
        nodeGrad.addColorStop(0, isSelected ? "#ffffff" : "#f1f1f1");
        nodeGrad.addColorStop(0.3, isSelected ? "#ffffff" : colorCfg.base);
        nodeGrad.addColorStop(1, "rgba(10, 10, 11, 0.95)");

        ctx.fillStyle = nodeGrad;
        ctx.beginPath();
        ctx.arc(node.projX, node.projY, radius, 0, 2 * Math.PI);
        ctx.fill();

        // --- SPACE TEXT LABELS ---
        // Adaptive opacity based on camera Z depth (closer = fully opaque, further = faded)
        const minDepth = -160;
        const maxDepth = 160;
        let depthOpacity = (node.depth - minDepth) / (maxDepth - minDepth);
        depthOpacity = Math.max(0.18, Math.min(1.0, 1.1 - depthOpacity)); // Closer to viewport = higher depth index

        ctx.save();
        ctx.textAlign = "center";
        
        // Primary text
        ctx.fillStyle = isSelected 
          ? "rgba(255, 255, 255, 1)" 
          : isHovered 
            ? "rgba(255, 255, 255, 0.9)" 
            : `rgba(235, 235, 235, ${depthOpacity * 0.9})`;

        ctx.font = isSelected 
          ? "500 12px sans-serif" 
          : isHovered 
            ? "400 11px sans-serif" 
            : `${depthOpacity > 0.4 ? "400" : "300"} 9.5px sans-serif`;

        ctx.shadowColor = "rgba(10, 10, 11, 0.95)";
        ctx.shadowBlur = 3;
        ctx.fillText(node.name, node.projX, node.projY - radius - (isSelected ? 8 : 6));

        // Subtext / English name for selected/hovered or very close nodes
        if (isSelected || isHovered || (depthOpacity > 0.75 && zoom > 0.8)) {
          ctx.fillStyle = isSelected 
            ? "rgba(255, 255, 255, 0.65)" 
            : `rgba(255, 255, 255, ${depthOpacity * 0.4})`;
          
          ctx.font = "8px monospace";
          ctx.fillText(node.englishName, node.projX, node.projY + radius + (isSelected ? 10 : 8));
        }

        ctx.restore();
      });

      animationFrameRef.current = requestAnimationFrame(render);
    };

    render();

    return () => {
      window.removeEventListener("resize", handleResize);
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
    };
  }, [nodes, selectedNodeId, hoveredNodeId, zoom, yaw, pitch, isRotating, isDragging]);

  // Scroll to bottom of chat helper
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [chatMessages, isChatLoading]);

  // --- CANVAS CONTROL HANDLERS ---
  const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;

    // First check if user clicked on any node path
    const canvasWidth = rect.width;
    const canvasHeight = rect.height;
    
    // Project nodes current state
    const currentYaw = isRotating ? yaw + rotationAngleRef.current : yaw;
    let clickedNodeId: string | null = null;

    nodes.forEach(node => {
      const cosY = Math.cos(currentYaw);
      const sinY = Math.sin(currentYaw);
      const x1 = node.x * cosY - node.z * sinY;
      const z1 = node.x * sinY + node.z * cosY;

      const cosP = Math.cos(pitch);
      const sinP = Math.sin(pitch);
      const y2 = node.y * cosP - z1 * sinP;
      const z2 = node.y * sinP + z1 * cosP;

      const cameraDistance = 450;
      const fov = 380;
      const scaleZ = fov / (z2 + cameraDistance);

      const screenX = canvasWidth / 2 + x1 * scaleZ * zoom;
      const screenY = canvasHeight / 2 + y2 * scaleZ * zoom;

      const distance = Math.hypot(mouseX - screenX, mouseY - screenY);
      const baseSize = 8.5;
      const clickableRadius = (baseSize + (scaleZ * 4)) * 2.2; // Generous clickable bounds

      if (distance < clickableRadius) {
        clickedNodeId = node.id;
      }
    });

    if (clickedNodeId) {
      setSelectedNodeId(clickedNodeId);
      // Temporarily stop auto rotate so user can inspect it
      setIsRotating(false);
    } else {
      // Initiate drag rotation
      setIsDragging(true);
      setDragStart({ x: e.clientX, y: e.clientY });
      setDragStartAngles({ yaw, pitch });
    }
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();

    if (isDragging) {
      // Calculate delta dragging
      const dx = e.clientX - dragStart.x;
      const dy = e.clientY - dragStart.y;
      
      // Update camera angles
      const sensitivity = 0.005;
      setYaw(dragStartAngles.yaw - dx * sensitivity);
      setPitch(Math.max(-Math.PI / 2.2, Math.min(Math.PI / 2.2, dragStartAngles.pitch + dy * sensitivity)));
      
      // Lock rotation position
      rotationAngleRef.current = 0;
    } else {
      // Node Hover detection
      const mouseX = e.clientX - rect.left;
      const mouseY = e.clientY - rect.top;
      const canvasWidth = rect.width;
      const canvasHeight = rect.height;
      const currentYaw = isRotating ? yaw + rotationAngleRef.current : yaw;
      let hoveredId: string | null = null;

      nodes.forEach(node => {
        const cosY = Math.cos(currentYaw);
        const sinY = Math.sin(currentYaw);
        const x1 = node.x * cosY - node.z * sinY;
        const z1 = node.x * sinY + node.z * cosY;

        const cosP = Math.cos(pitch);
        const sinP = Math.sin(pitch);
        const y2 = node.y * cosP - z1 * sinP;
        const z2 = node.y * sinP + z1 * cosP;

        const cameraDistance = 450;
        const fov = 380;
        const scaleZ = fov / (z2 + cameraDistance);

        const screenX = canvasWidth / 2 + x1 * scaleZ * zoom;
        const screenY = canvasHeight / 2 + y2 * scaleZ * zoom;

        const distance = Math.hypot(mouseX - screenX, mouseY - screenY);
        const baseSize = 8.5;
        const clickableRadius = (baseSize + (scaleZ * 4)) * 1.8;

        if (distance < clickableRadius) {
          hoveredId = node.id;
        }
      });

      setHoveredNodeId(hoveredId);
    }
  };

  const handleMouseUp = () => {
    setIsDragging(false);
  };

  const handleMouseLeave = () => {
    setIsDragging(false);
    setHoveredNodeId(null);
  };

  // --- ZOOM ACTION CONTROLS ---
  const handleZoomIn = () => setZoom(prev => Math.min(1.8, prev + 0.12));
  const handleZoomOut = () => setZoom(prev => Math.max(0.4, prev - 0.12));

  // --- CATEGORY EVENT ---
  const handleCategoryFilterClick = (cat: string) => {
    if (activeCategoryFilter === cat) {
      setActiveCategoryFilter(null);
    } else {
      setActiveCategoryFilter(cat);
      // Automatically pan camera nicely to center a node in this category
      const targetNode = nodes.find(n => n.category === cat);
      if (targetNode) {
        setSelectedNodeId(targetNode.id);
      }
    }
  };

  // --- SELECTION LINK ACTION ---
  const handleSelectNodeFromList = (nodeId: string) => {
    setSelectedNodeId(nodeId);
    // Auto-scroll logic or focusing
    const canvas = canvasRef.current;
    if (canvas) {
      // Pulse animation to notify
      const element = document.getElementById(`list-item-${nodeId}`);
      element?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  };

  // --- AI ASK SUBMISSION ---
  const handleAskAI = async (textToSend: string) => {
    if (!textToSend.trim()) return;
    
    const userMsg: ChatMessage = {
      id: Math.random().toString(),
      sender: "user",
      text: textToSend,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    setChatMessages(prev => [...prev, userMsg]);
    setUserInput("");
    setIsChatLoading(true);

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: textToSend }),
      });

      if (!response.ok) {
        throw new Error("API call error");
      }

      const data = await response.json();
      
      const botMsg: ChatMessage = {
        id: Math.random().toString(),
        sender: "bot",
        text: data.answer || "抱歉，服务器没有返回有效信息。你可以点击图谱节点自助查阅！",
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        highlightedNodes: data.nodes || []
      };

      setChatMessages(prev => [...prev, botMsg]);

      // If Gemini returned highlighted nodes, let's flash and select the first one!
      if (data.nodes && data.nodes.length > 0) {
        const matched = nodes.find(n => data.nodes.includes(n.id));
        if (matched) {
          setSelectedNodeId(matched.id);
          // Gently stop rotation so the camera locks on the highlighted answer
          setIsRotating(false);
          
          // Flash the node visually by scaling all nodes momentarily
          const originalList = [...initialNodes];
          const updated = originalList.map(n => {
            if (data.nodes.includes(n.id)) {
              return { ...n, scaleZ: 2 }; // visual scalar
            }
            return n;
          });
        }
      }

    } catch (err) {
      console.error(err);
      const errorMsg: ChatMessage = {
        id: Math.random().toString(),
        sender: "bot",
        text: "❌ **服务连接异常**。服务器没有正确响应。这可能是因为网络原因或是 API 密钥暂时不可用。\n\n不过，您可以继续交互式旋转 3D 地图，点击任意节点查阅论文数据与精密公式表达！",
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      };
      setChatMessages(prev => [...prev, errorMsg]);
    } finally {
      setIsChatLoading(false);
    }
  };

  return (
    <div className="flex flex-col h-screen bg-[#0A0A0B] font-sans text-white overflow-hidden relative selection:bg-white selection:text-black">
      {/* Background Mesh Pattern */}
      <div className="absolute inset-0 opacity-12 pointer-events-none minimal-mesh z-0"></div>

      {/* Artistic Accents: Floating Grid Lines */}
      <div className="absolute left-0 top-0 w-px h-full bg-gradient-to-b from-transparent via-white/10 to-transparent pointer-events-none z-10"></div>
      <div className="absolute right-0 top-0 w-px h-full bg-gradient-to-b from-transparent via-white/10 to-transparent pointer-events-none z-10"></div>
      <div className="absolute top-0 left-0 w-full h-px bg-gradient-to-r from-transparent via-white/10 to-transparent pointer-events-none z-10"></div>
      <div className="absolute bottom-0 left-0 w-full h-px bg-gradient-to-r from-transparent via-white/10 to-transparent pointer-events-none z-10"></div>

      {/* --- DASHBOARD HEADER --- */}
      <header className="flex flex-col md:flex-row items-center justify-between px-8 py-5 border-b border-white/10 bg-[#0A0A0B]/90 backdrop-blur-md shrink-0 gap-3 relative z-10">
        <div className="flex items-center gap-4">
          <div className="w-10 h-10 border border-white/20 rounded-full flex items-center justify-center text-white shrink-0">
            <Layers className="w-4 h-4 font-light text-white" />
          </div>
          <div>
            <div className="flex flex-col sm:flex-row sm:items-center gap-2">
              <h1 className="text-xl font-light tracking-tight text-white font-sans">OpenSU3D Cognitive Map</h1>
              <span className="self-start sm:self-auto text-[9px] bg-white text-black font-bold tracking-tighter uppercase px-2 py-0.5 rounded-none font-sans">
                Research Node v2.5
              </span>
            </div>
            <p className="text-xs text-white/50 italic font-light mt-0.5">
              Open World 3D Scene Understanding using Foundation Models (ICRA 2025)
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs text-white/50">
          <div className="flex items-center gap-1.5 px-3 py-1 bg-white/[0.03] rounded-none border border-white/10">
            <span className="w-1.5 h-1.5 rounded-full bg-white animate-ping"></span>
            <span className="font-mono text-[9px] uppercase tracking-wider text-white/75">3D Cognitive Neural Engine Online</span>
          </div>
          
          <a
            href="https://opensu3d.github.io/"
            target="_blank"
            referrerPolicy="no-referrer"
            className="flex items-center gap-1 text-white hover:text-white/80 border-b border-white/20 pb-0.5 ml-2 transition-all font-mono text-[10px]"
          >
            <span>PROJECT HOME</span>
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>
      </header>

      {/* --- MAIN FULL SECTION Layout --- */}
      <main className="flex-1 flex flex-col md:flex-row overflow-hidden relative z-10">
        {/* ================= COLUMN 1: PIPELINE NAVIGATOR ================= */}
        <section className="w-full md:w-80 shrink-0 border-r border-white/10 bg-[#0A0A0B]/40 flex flex-col overflow-hidden">
          {/* STAGE LEGENDS / FILTER BUTTONS */}
          <div className="p-5 border-b border-white/10 space-y-4 shrink-0">
            <h3 className="text-[10px] font-semibold tracking-widest text-white/40 flex items-center gap-2 uppercase">
              <Cpu className="w-3.5 h-3.5" />
              <span>Pipeline Stages</span>
            </h3>
            
            <div className="space-y-1">
              {Object.entries(CATEGORY_COLORS).map(([key, value]) => {
                const isActive = activeCategoryFilter === key;
                return (
                  <button
                    key={key}
                    onClick={() => handleCategoryFilterClick(key)}
                    className={`w-full text-left px-3 py-2 rounded-none text-xs flex items-center justify-between transition-all border ${
                      isActive 
                        ? `bg-white text-black border-white font-medium` 
                        : "border-white/5 text-white/60 hover:bg-white/5 hover:text-white"
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full" style={{ backgroundColor: value.base }} />
                      <span className="truncate">{value.label}</span>
                    </div>
                    {isActive && <Check className="w-3.5 h-3.5 shrink-0" />}
                  </button>
                );
              })}
            </div>
          </div>

          {/* SEARCH AREA */}
          <div className="p-4 border-b border-white/10 shrink-0 bg-black/20">
            <div className="relative">
              <Search className="absolute left-3 top-2.5 w-4 h-4 text-white/30" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="搜索核心概念、公式、论文术语..."
                className="w-full pl-9 pr-8 py-2 bg-transparent border border-white/10 rounded-none text-xs text-white placeholder-white/30 focus:outline-none focus:border-white/40 transition-all font-sans"
              />
              {searchQuery && (
                <button 
                  onClick={() => setSearchQuery("")} 
                  className="absolute right-3 top-2 text-white/40 hover:text-white"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* SCROLLABLE CONCEPTS LIST */}
          <div className="flex-1 overflow-y-auto p-3 space-y-1 bg-black/10">
            <div className="px-2 py-1.5 text-[9px] font-mono tracking-widest text-white/30 uppercase">
              CONCEPTS INDEX ({filteredNodes.length})
            </div>
            
            {filteredNodes.map((node) => {
              const isSelected = node.id === selectedNodeId;
              const colorCfg = CATEGORY_COLORS[node.category];
              
              return (
                <button
                  key={node.id}
                  id={`list-item-${node.id}`}
                  onClick={() => handleSelectNodeFromList(node.id)}
                  className={`w-full text-left px-3 py-2.5 rounded-none transition-all flex items-start gap-2.5 border-l-2 ${
                    isSelected 
                      ? "bg-white/10 border-white text-white font-medium" 
                      : "hover:bg-white/5 border-transparent text-white/50 hover:text-white"
                  }`}
                >
                  <span 
                    className="w-2 h-2 rounded-full mt-1.5 shrink-0" 
                    style={{ backgroundColor: colorCfg.base }} 
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-normal truncate">{node.name}</p>
                    <p className="text-[9px] font-mono text-white/40 truncate mt-0.5 uppercase tracking-tight">{node.englishName}</p>
                  </div>
                </button>
              );
            })}
            
            {filteredNodes.length === 0 && (
              <div className="text-center py-10 text-xs text-white/30 italic">
                No matching academic nodes found.
              </div>
            )}
          </div>
        </section>

        {/* ================= COLUMN 2: 3D COGNITIVE CANVAS AREA ================= */}
        <section ref={containerRef} className="flex-1 relative flex flex-col bg-transparent overflow-hidden">
          {/* Canvas Component */}
          <canvas
            ref={canvasRef}
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
            onMouseLeave={handleMouseLeave}
            className="w-full flex-grow block cursor-grab active:cursor-grabbing z-0"
          />

          {/* Interactive Tutorial Float Helper */}
          <div className="absolute top-6 left-6 p-4 bg-black/85 backdrop-blur-md border border-white/10 rounded-none max-w-xs text-xs space-y-2.5 pointer-events-none select-none shadow-xl z-10">
            <div className="flex items-center gap-2 font-medium tracking-widest text-white/90 uppercase text-[10px]">
              <Activity className="w-3.5 h-3.5 text-white" />
              <span>3D COGNITIVE INTERACTIVE GUIDE</span>
            </div>
            <p className="text-[11px] text-white/50 leading-relaxed">
              👈 **LEFT-CLICK & DRAG** to traverse the 3D multi-dimensional manifold.<br />
              💡 **CLICK NODE** to bind camera focus and query core equations.<br />
              🔍 Use bottom hotbars or wheel to **scale topological zoom**.
            </p>
          </div>

          {/* Canvas Bottom Tool Rails */}
          <div className="absolute bottom-6 left-1/2 -translate-x-1/2 px-5 py-3 bg-black/85 border border-white/10 rounded-none flex items-center gap-5 shadow-2xl backdrop-blur-md z-10">
            {/* Play auto rotate */}
            <button
              onClick={() => setIsRotating(r => !r)}
              className={`px-3 py-1.5 rounded-none text-[10px] uppercase font-mono tracking-wider flex items-center justify-center transition-all border ${
                isRotating 
                  ? "bg-white text-black border-white" 
                  : "border-white/10 text-white/50 hover:border-white hover:text-white"
              }`}
              title={isRotating ? "Pause 3D auto rotation" : "Resume 3D auto rotation"}
            >
              {isRotating ? <span className="flex items-center gap-1"><Pause className="w-3 h-3" /> PAUSED</span> : <span className="flex items-center gap-1"><Play className="w-3 h-3" /> ROTATE</span>}
            </button>

            {/* Zoom selectors */}
            <div className="flex items-center gap-1 shrink-0 border-l border-white/10 pl-4">
              <button 
                onClick={handleZoomOut} 
                className="p-1.5 rounded-none border border-white/10 text-white/50 hover:text-white hover:border-white transition-all"
                title="Zoom Out"
              >
                <ZoomOut className="w-3 h-3" />
              </button>
              
              <span className="text-[10px] font-mono text-white/75 w-12 text-center select-none tracking-tight">
                {Math.round(zoom * 100)}%
              </span>
              
              <button 
                onClick={handleZoomIn} 
                className="p-1.5 rounded-none border border-white/10 text-white/50 hover:text-white hover:border-white transition-all"
                title="Zoom In"
              >
                <ZoomIn className="w-3 h-3" />
              </button>
            </div>

            {/* Reset Camera Position */}
            <button
              onClick={() => {
                setYaw(-0.45);
                setPitch(0.21);
                setZoom(0.92);
                rotationAngleRef.current = 0;
              }}
              className="p-1.5 border border-white/10 hover:border-white text-white/70 hover:text-white rounded-none text-xs transition-all flex items-center gap-1.5 shrink-0 font-mono"
              title="Reset topological camera settings"
            >
              <RotateCw className="w-3 h-3" />
              <span className="text-[9px] uppercase tracking-wider hidden sm:inline">RESET VIEW</span>
            </button>
          </div>
        </section>

        {/* ================= COLUMN 3: DETAIL INSPECTOR & AI BOT CHAT ================= */}
        <section className="w-full md:w-96 shrink-0 border-t md:border-t-0 md:border-l border-white/10 bg-[#0A0A0B]/60 flex flex-col overflow-hidden h-80 md:h-auto z-10">
          {/* Tabs Controllers */}
          <div className="flex border-b border-white/10 bg-black/40 shrink-0">
            <button
              onClick={() => setActiveTab("detail")}
              className={`flex-1 py-3.5 text-[10px] font-semibold flex items-center justify-center gap-2 border-b-2 transition-all uppercase tracking-widest ${
                activeTab === "detail"
                  ? "border-white text-white bg-white/[0.05]"
                  : "border-transparent text-white/40 hover:text-white"
              }`}
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>Detail Inspector</span>
            </button>

            <button
              onClick={() => setActiveTab("ai_chat")}
              className={`flex-1 py-3.5 text-[10px] font-semibold flex items-center justify-center gap-2 border-b-2 transition-all relative uppercase tracking-widest ${
                activeTab === "ai_chat"
                  ? "border-white text-white bg-white/[0.05]"
                  : "border-transparent text-white/40 hover:text-white font-normal"
              }`}
            >
              <Brain className="w-3.5 h-3.5 text-white" />
              <span>AI Discussion</span>
              <span className="absolute top-2 right-4 w-1 h-1 rounded-full bg-white animate-pulse"></span>
            </button>
          </div>

          {/* TAB CONTENTS CONTAINER */}
          <div className="flex-1 overflow-hidden flex flex-col">
            <AnimatePresence mode="wait">
              {/* --- TAB A: CORRESPONDING NODE DETAIL DETAILED --- */}
              {activeTab === "detail" && (
                <motion.div
                  key="detail-tab"
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -20 }}
                  transition={{ duration: 0.18 }}
                  className="flex-1 overflow-y-auto p-5 space-y-5 flex flex-col"
                >
                  {/* Category Pill Tag */}
                  <div className="flex items-center justify-between">
                    <span className="text-[9px] px-2.5 py-0.5 rounded-none font-mono border border-white/20 bg-white/10 text-white uppercase tracking-wider">
                      {CATEGORY_COLORS[selectedNode.category].label}
                    </span>
                    
                    <span className="text-[10px] text-white/40 font-mono">ID: {selectedNode.id}</span>
                  </div>

                  {/* Title */}
                  <div className="space-y-1">
                    <h2 className="text-xl font-light text-white tracking-tight leading-snug">{selectedNode.name}</h2>
                    <p className="text-[10px] text-white/40 font-mono uppercase tracking-wider">{selectedNode.englishName}</p>
                  </div>

                  {/* Explanation card */}
                  <div className="p-4 bg-white/[0.03] border border-white/10 rounded-none space-y-2">
                    <h4 className="text-[10px] font-mono font-semibold text-white/50 flex items-center gap-1.5 uppercase tracking-wider">
                      <HelpCircle className="w-3.5 h-3.5 text-white/60" />
                      <span>学术概念诠释 / Explanation</span>
                    </h4>
                    <p className="text-xs text-white/80 leading-relaxed text-justify font-sans">
                      {selectedNode.description}
                    </p>
                  </div>

                  {/* Formula segment (If available) */}
                  {selectedNode.mathFormula && (
                    <div className="p-4 bg-black border border-white/10 rounded-none space-y-2.5 relative overflow-hidden">
                      <div className="absolute right-0 top-0 text-[35px] font-mono text-white/[0.02] select-none font-bold">
                        f(x)
                      </div>
                      <h4 className="text-[10px] font-mono font-semibold text-white/50 flex items-center gap-1.5 uppercase tracking-wider">
                        <Sparkles className="w-3.5 h-3.5 text-white/60" />
                        <span>数学建模公式 / Core Formula</span>
                      </h4>
                      <div className="bg-white/[0.02] p-3 rounded-none border border-white/10 font-mono text-[11px] text-white py-3 overflow-x-auto text-center">
                        {`$$ ${selectedNode.mathFormula} $$`}
                      </div>
                    </div>
                  )}

                  {/* Citations and Params */}
                  <div className="p-4 bg-white/[0.02] border border-white/10 rounded-none text-[11px] font-mono space-y-1.5">
                    <div className="text-white/40 uppercase tracking-widest text-[9px]">论文实证参数与依据 (Hyperparameters)</div>
                    <div className="text-white/80 font-medium leading-normal flex items-start gap-1">
                      <ChevronRight className="w-3.5 h-3.5 text-white/60 shrink-0 mt-0.5" />
                      <span>{selectedNode.citations}</span>
                    </div>
                  </div>

                  {/* Detailed points */}
                  <div className="space-y-3">
                    <h4 className="text-[10px] font-bold text-white/40 tracking-widest uppercase">执行机制细节 / Details:</h4>
                    <ul className="space-y-2 text-xs text-white/70 pl-0.5">
                      {selectedNode.details.map((point, index) => (
                        <li key={index} className="flex items-start gap-2.5">
                          <Check className="w-3.5 h-3.5 text-white/60 mt-0.5 shrink-0" />
                          <span className="leading-relaxed text-justify">{point}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </motion.div>
              )}

              {/* --- TAB B: INTELLIGENT AI ACADEMIC DISCUSSION BOT --- */}
              {activeTab === "ai_chat" && (
                <motion.div
                  key="chat-tab"
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 20 }}
                  transition={{ duration: 0.18 }}
                  className="flex-1 flex flex-col overflow-hidden bg-transparent"
                >
                  {/* Messages container list */}
                  <div className="flex-grow overflow-y-auto p-5 space-y-4">
                    {chatMessages.map((msg) => (
                      <div
                        key={msg.id}
                        className={`flex flex-col max-w-[90%] ${
                          msg.sender === "user" ? "ml-auto items-end" : "mr-auto items-start"
                        }`}
                      >
                        {/* Text bubble */}
                        <div
                          className={`p-3.5 rounded-none text-xs leading-relaxed whitespace-pre-wrap ${
                            msg.sender === "user"
                              ? "bg-white text-black font-sans"
                              : "bg-white/[0.03] border border-white/10 text-white/95"
                          }`}
                        >
                          {msg.text}
                          
                          {/* Node Highlight indicator badge */}
                          {msg.highlightedNodes && msg.highlightedNodes.length > 0 && (
                            <div className="mt-2.5 pt-2.5 border-t border-white/10 flex flex-wrap gap-1">
                              <span className="text-[9px] text-white/40 font-mono block w-full uppercase tracking-wider">Related nodes highlighted:</span>
                              {msg.highlightedNodes.map((hId) => {
                                const matchingN = nodes.find(n => n.id === hId);
                                if (!matchingN) return null;
                                return (
                                  <button
                                    key={hId}
                                    onClick={() => handleSelectNodeFromList(hId)}
                                    className="bg-white/10 hover:bg-white/20 text-[9px] text-white border border-white/25 px-2 py-0.5 rounded-none flex items-center gap-1 font-mono transition-all cursor-pointer uppercase tracking-tight"
                                  >
                                    <span>{matchingN.name}</span>
                                    <Sparkles className="w-2.5 h-2.5" />
                                  </button>
                                );
                              })}
                            </div>
                          )}
                        </div>
                        
                        {/* Timestamp */}
                        <span className="text-[9px] text-white/30 mt-1 font-mono uppercase tracking-tight">{msg.timestamp}</span>
                      </div>
                    ))}

                    {/* Pending dots animation */}
                    {isChatLoading && (
                      <div className="mr-auto items-start flex flex-col max-w-[80%]">
                        <div className="p-3.5 rounded-none text-xs bg-white/[0.03] border border-white/10 text-white/60 flex items-center gap-1.5">
                          <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse"></span>
                          <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse [animation-delay:0.2s]"></span>
                          <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse [animation-delay:0.4s]"></span>
                          <span className="font-mono text-[9px] ml-1 uppercase tracking-wider text-white/40">Thinking...</span>
                        </div>
                      </div>
                    )}
                    
                    <div ref={chatEndRef} />
                  </div>

                  {/* Suggest queries scroll */}
                  <div className="px-4 py-2.5 border-t border-white/15 bg-black/40 overflow-x-auto whitespace-nowrap shrink-0 flex items-center gap-1.5 no-scrollbar">
                    {sampleQuestions.map((q, idx) => (
                      <button
                        key={idx}
                        onClick={() => handleAskAI(q.text)}
                        className="text-[9px] uppercase tracking-wider border border-white/15 hover:border-white bg-transparent text-white/70 hover:text-white font-mono px-3 py-1.5 rounded-none shrink-0 transition-all cursor-pointer"
                      >
                        {q.short}
                      </button>
                    ))}
                  </div>

                  {/* Chat input form */}
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      handleAskAI(userInput);
                    }}
                    className="p-3 border-t border-white/10 bg-black/60 shrink-0 flex items-center gap-2"
                  >
                    <input
                      type="text"
                      value={userInput}
                      onChange={(e) => setUserInput(e.target.value)}
                      placeholder="向学术大脑询问关于该论文的细节..."
                      className="flex-1 bg-transparent border border-white/15 rounded-none text-xs px-3.5 py-2 text-white focus:outline-none focus:border-white placeholder-white/30 font-sans"
                    />
                    
                    <button
                      type="submit"
                      disabled={isChatLoading || !userInput.trim()}
                      className="p-2.5 bg-white hover:bg-neutral-200 disabled:bg-neutral-900 disabled:text-neutral-700 text-black rounded-none text-xs transition-all pointer-events-auto shrink-0"
                    >
                      <Send className="w-3.5 h-3.5" />
                    </button>
                  </form>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </section>
      </main>
    </div>
  );
}
