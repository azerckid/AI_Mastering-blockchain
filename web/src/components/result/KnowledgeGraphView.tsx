"use client";

import { useCallback, useMemo, useRef } from "react";
import dynamic from "next/dynamic";
import type { KnowledgeGraphData } from "@/lib/omni-graph";

// SSR 비활성화: react-force-graph-2d는 Canvas API 필요
const ForceGraph2D = dynamic(() => import("react-force-graph-2d"), {
  ssr: false,
});

// 노드 타입별 색상
const TYPE_COLORS: Record<string, string> = {
  Concept: "#3b82f6",      // blue-500
  Person: "#f59e0b",       // amber-500
  Technology: "#10b981",   // emerald-500
  Protocol: "#8b5cf6",     // violet-500
  Cryptography: "#ec4899", // pink-500
  Chapter: "#6b7280",      // gray-500
  Diagram: "#22c55e",      // green-500
};

const DEFAULT_COLOR = "#94a3b8"; // slate-400

// 관계 타입 → 한글 레이블
const RELATION_LABELS: Record<string, string> = {
  depends_on: "의존",
  enables: "활성화",
  part_of: "구성요소",
  created_by: "생성자",
  extends: "확장",
  uses: "사용",
  variant_of: "변형",
  precedes: "선행",
};

interface GraphNode {
  id: string;
  name: string;
  type: string;
  color: string;
  val: number;
}

interface GraphLink {
  source: string;
  target: string;
  label: string;
}

interface KnowledgeGraphViewProps {
  data: KnowledgeGraphData;
}

export function KnowledgeGraphView({ data }: KnowledgeGraphViewProps) {
  const graphRef = useRef<any>(null);

  const graphData = useMemo(() => {
    const nodeMap = new Map<number, GraphNode>();

    // 엔티티 → 노드
    for (const e of data.entities) {
      nodeMap.set(e.id, {
        id: String(e.id),
        name: e.name,
        type: e.type,
        color: TYPE_COLORS[e.type] ?? DEFAULT_COLOR,
        val: 8,
      });
    }

    // 관계에서 참조된 엔티티도 노드에 추가
    for (const r of data.relations) {
      if (!nodeMap.has(r.sourceId)) {
        nodeMap.set(r.sourceId, {
          id: String(r.sourceId),
          name: r.sourceName,
          type: "Concept",
          color: DEFAULT_COLOR,
          val: 5,
        });
      }
      if (!nodeMap.has(r.targetId)) {
        nodeMap.set(r.targetId, {
          id: String(r.targetId),
          name: r.targetName,
          type: "Concept",
          color: DEFAULT_COLOR,
          val: 5,
        });
      }
    }

    const nodes = [...nodeMap.values()];

    const links: GraphLink[] = data.relations.map((r) => ({
      source: String(r.sourceId),
      target: String(r.targetId),
      label: RELATION_LABELS[r.relationType] ?? r.relationType.replace(/_/g, " "),
    }));

    return { nodes, links };
  }, [data]);

  const paintNode = useCallback(
    (node: any, ctx: CanvasRenderingContext2D, globalScale: number) => {
      const label = node.name as string;
      const fontSize = Math.max(10 / globalScale, 3);
      const nodeRadius = Math.max(node.val ?? 5, 4);

      // 노드 원
      ctx.beginPath();
      ctx.arc(node.x, node.y, nodeRadius, 0, 2 * Math.PI);
      ctx.fillStyle = node.color;
      ctx.fill();

      // 라벨
      ctx.font = `${fontSize}px -apple-system, BlinkMacSystemFont, sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      ctx.fillStyle = "#1e293b"; // slate-800
      ctx.fillText(label, node.x, node.y + nodeRadius + 2);
    },
    []
  );

  if (graphData.nodes.length === 0) return null;

  return (
    <div className="rounded-xl border border-muted/50 bg-white/80 overflow-hidden">
      <div className="p-4 border-b border-muted/30">
        <p className="text-[10px] font-black text-muted-foreground uppercase tracking-[0.2em] opacity-70">
          Knowledge Relationships
        </p>
        <div className="flex flex-wrap gap-2 mt-2">
          {Object.entries(TYPE_COLORS).map(([type, color]) => {
            const hasType = graphData.nodes.some((n) => n.type === type);
            if (!hasType) return null;
            return (
              <span key={type} className="flex items-center gap-1 text-[10px] text-muted-foreground">
                <span className="inline-block w-2 h-2 rounded-full" style={{ backgroundColor: color }} />
                {type}
              </span>
            );
          })}
        </div>
      </div>
      <div style={{ height: 320 }}>
        <ForceGraph2D
          ref={graphRef}
          graphData={graphData}
          nodeCanvasObject={paintNode}
          nodePointerAreaPaint={(node: any, color: string, ctx: CanvasRenderingContext2D) => {
            const r = node.val ?? 5;
            ctx.beginPath();
            ctx.arc(node.x, node.y, r + 4, 0, 2 * Math.PI);
            ctx.fillStyle = color;
            ctx.fill();
          }}
          linkDirectionalArrowLength={4}
          linkDirectionalArrowRelPos={0.8}
          linkColor={() => "#cbd5e1"} // slate-300
          linkWidth={1.5}
          linkLabel={(link: any) => link.label}
          width={undefined}
          height={320}
          cooldownTicks={60}
          enableZoomInteraction={true}
          enablePanInteraction={true}
        />
      </div>
    </div>
  );
}
