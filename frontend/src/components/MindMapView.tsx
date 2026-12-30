import React, { useMemo, useRef, useState } from 'react';
import { Download, ZoomIn, ZoomOut } from 'lucide-react';

export interface MindMapChild {
  label: string;
  detail: string;
}

export interface MindMapBranch {
  label: string;
  color: string;
  detail: string;
  children: MindMapChild[];
}

export interface MindMapData {
  title: string;
  summary: string;
  branches: MindMapBranch[];
  provider?: string;
}

interface MindMapViewProps {
  data: MindMapData;
}

interface PositionedNode {
  id: string;
  label: string;
  detail: string;
  color: string;
  x: number;
  y: number;
  w: number;
  h: number;
  level: 0 | 1 | 2;
}

export const MindMapView: React.FC<MindMapViewProps> = ({ data }) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [zoom, setZoom] = useState(1);
  const [selected, setSelected] = useState<PositionedNode | null>(null);

  const layout = useMemo(() => {
    const branches = data.branches || [];
    const totalLeaves = Math.max(
      branches.length,
      branches.reduce((acc, b) => acc + Math.max(1, (b.children || []).length), 0)
    );
    const leafGap = 62;
    const height = Math.max(460, totalLeaves * leafGap + 90);
    const width = 940;

    const nodes: PositionedNode[] = [];
    const edges: { x1: number; y1: number; x2: number; y2: number; color: string }[] = [];

    const rootNode: PositionedNode = {
      id: 'root',
      label: data.title,
      detail: data.summary,
      color: '#1E3A8A',
      x: 24,
      y: height / 2 - 34,
      w: 196,
      h: 68,
      level: 0,
    };
    nodes.push(rootNode);

    let cursorY = 45;
    branches.forEach((branch, bi) => {
      const children = branch.children || [];
      const span = Math.max(1, children.length) * leafGap;
      const by = cursorY + span / 2 - 24;
      const bColor = branch.color || '#2563EB';
      const bNode: PositionedNode = {
        id: `b-${bi}`,
        label: branch.label,
        detail: branch.detail,
        color: bColor,
        x: 315,
        y: by,
        w: 205,
        h: 48,
        level: 1,
      };
      nodes.push(bNode);
      edges.push({
        x1: rootNode.x + rootNode.w,
        y1: rootNode.y + rootNode.h / 2,
        x2: bNode.x,
        y2: bNode.y + bNode.h / 2,
        color: bColor,
      });

      children.forEach((child, ci) => {
        const cy = cursorY + ci * leafGap + leafGap / 2 - 20;
        const cNode: PositionedNode = {
          id: `c-${bi}-${ci}`,
          label: child.label,
          detail: child.detail,
          color: bColor,
          x: 615,
          y: cy,
          w: 285,
          h: 40,
          level: 2,
        };
        nodes.push(cNode);
        edges.push({
          x1: bNode.x + bNode.w,
          y1: bNode.y + bNode.h / 2,
          x2: cNode.x,
          y2: cNode.y + cNode.h / 2,
          color: bColor,
        });
      });
      cursorY += span;
    });

    return { width, height, nodes, edges };
  }, [data]);

  const active = selected || layout.nodes[0];

  const downloadSvg = () => {
    if (!svgRef.current) return;
    const xml = new XMLSerializer().serializeToString(svgRef.current);
    const blob = new Blob([xml], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${data.title.replace(/[^a-z0-9]+/gi, '_').slice(0, 36) || 'mindmap'}.svg`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-body text-body-sm text-light-on-surface-variant">
          Click any node in the mind map to read its clear explanation.
        </p>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.65, Number((z - 0.15).toFixed(2))))}
            aria-label="Zoom out"
            className="p-1.5 rounded border border-light-outline-variant hover:border-light-secondary text-light-on-surface"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          <span className="font-mono text-mono-sm text-light-on-surface-variant w-12 text-center">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(1.5, Number((z + 0.15).toFixed(2))))}
            aria-label="Zoom in"
            className="p-1.5 rounded border border-light-outline-variant hover:border-light-secondary text-light-on-surface"
          >
            <ZoomIn className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={downloadSvg}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-light-primary text-light-on-primary font-label text-label-sm ml-1"
          >
            <Download className="w-3.5 h-3.5" />
            <span>SVG</span>
          </button>
        </div>
      </div>

      <div className="overflow-auto rounded-xl border border-light-outline-variant bg-white/90 p-3">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${layout.width} ${layout.height}`}
          style={{ width: `${layout.width * zoom}px`, minWidth: '100%', height: 'auto' }}
          xmlns="http://www.w3.org/2000/svg"
        >
          {/* Curved Bezier edges */}
          {layout.edges.map((e, i) => {
            const mx = (e.x1 + e.x2) / 2;
            return (
              <path
                key={i}
                d={`M ${e.x1} ${e.y1} C ${mx} ${e.y1}, ${mx} ${e.y2}, ${e.x2} ${e.y2}`}
                fill="none"
                stroke={e.color}
                strokeWidth="2.4"
                strokeOpacity="0.65"
              />
            );
          })}

          {/* Clickable Nodes */}
          {layout.nodes.map((n) => {
            const isSel = active?.id === n.id;
            const fill =
              n.level === 0 ? '#1E3A8A' : n.level === 1 ? n.color : '#F8FAFC';
            const textFill = n.level === 2 ? '#0F172A' : '#FFFFFF';
            const truncated =
              n.label.length > (n.level === 2 ? 32 : 22)
                ? n.label.slice(0, n.level === 2 ? 31 : 21) + '…'
                : n.label;
            return (
              <g
                key={n.id}
                onClick={() => setSelected(n)}
                style={{ cursor: 'pointer' }}
              >
                <rect
                  x={n.x}
                  y={n.y}
                  width={n.w}
                  height={n.h}
                  rx={n.level === 0 ? 14 : 10}
                  fill={fill}
                  stroke={isSel ? '#FACC15' : n.color}
                  strokeWidth={isSel ? 3.5 : n.level === 2 ? 1.8 : 1.5}
                />
                <text
                  x={n.x + n.w / 2}
                  y={n.y + n.h / 2 + 4.5}
                  textAnchor="middle"
                  fill={textFill}
                  fontFamily="Inter, Segoe UI, sans-serif"
                  fontSize={n.level === 0 ? 13 : n.level === 1 ? 12 : 11}
                  fontWeight={n.level === 2 ? 600 : 700}
                >
                  {truncated}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Selected Node Detail Card */}
      {active && (
        <div
          className="p-4 rounded-xl border bg-light-surface-container-low flex flex-col gap-1"
          style={{ borderLeftWidth: 4, borderLeftColor: active.color }}
        >
          <span className="font-label text-label-sm uppercase tracking-wider text-light-secondary">
            {active.level === 0 ? 'Main Topic' : active.level === 1 ? 'Branch Concept' : 'Sub-Concept Detail'}
          </span>
          <h4 className="font-headline text-headline-sm text-light-on-surface">{active.label}</h4>
          <p className="font-body text-body-md text-light-on-surface-variant">{active.detail}</p>
        </div>
      )}
    </div>
  );
};
