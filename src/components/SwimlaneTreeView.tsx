import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Expand, Focus, Globe, Loader2, Minimize2, Minus, Plus } from 'lucide-react';
import {
  ALL_DISPLAY_RANKS,
  EcologicalLink,
  NoveltyTag,
  RANK_META,
  RELATION_META,
  STANDARD_RANKS,
  TaxonNode,
  TaxonRank,
} from '../types/taxonomy';
import {
  getEffectiveChildren,
  getLineagePath,
  nodeMatchesFilter,
  TaxonomyIndex,
} from '../utils/taxonomyHelpers';

interface SwimlaneTreeViewProps {
  index: TaxonomyIndex;
  selectedId: string;
  strictSevenRanks: boolean;
  activeTag: NoveltyTag | null;
  depthFilter: [number, number] | null;
  obscureOnly: boolean;
  ecologicalLinks: EcologicalLink[];
  expandingId: string | null;
  onSelectNode: (node: TaxonNode) => void;
  onExpandRemote: (node: TaxonNode) => void;
}

interface PositionedNode {
  node: TaxonNode;
  x: number;
  y: number;
  parentX?: number;
  parentY?: number;
  hasChildren: boolean;
  isExpanded: boolean;
}

function chamferPoints(w: number, h: number, cut = 9): string {
  return `0,0 ${w - cut},0 ${w},${cut} ${w},${h} 0,${h}`;
}

export const SwimlaneTreeView: React.FC<SwimlaneTreeViewProps> = ({
  index,
  selectedId,
  strictSevenRanks,
  activeTag,
  depthFilter,
  obscureOnly,
  ecologicalLinks,
  expandingId,
  onSelectNode,
  onExpandRemote,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [expandedIds, setExpandedIds] = useState<Set<string>>(
    () => new Set(['root-marine', 'k-animalia', 'k-chromista', 'k-plantae'])
  );
  const [ecoMode, setEcoMode] = useState<'active' | 'all' | 'off'>('active');
  const [zoom, setZoom] = useState(0.95);
  const [pan, setPan] = useState({ x: 24, y: 20 });
  const dragState = useRef({
    dragging: false,
    startX: 0,
    startY: 0,
    origX: 0,
    origY: 0,
  });

  useEffect(() => {
    const path = getLineagePath(selectedId, index.byId, false);
    if (path.length === 0) return;
    setExpandedIds((prev) => {
      const next = new Set(prev);
      next.add('root-marine');
      for (const p of path) {
        if (p.rank !== 'species') next.add(p.id);
      }
      const partnerLinks = ecologicalLinks.filter(
        (l) => l.sourceId === selectedId || l.targetId === selectedId
      );
      for (const link of partnerLinks) {
        const partnerId = link.sourceId === selectedId ? link.targetId : link.sourceId;
        for (const pp of getLineagePath(partnerId, index.byId, false)) {
          if (pp.rank !== 'species') next.add(pp.id);
        }
      }
      return next;
    });
  }, [selectedId, index, ecologicalLinks]);

  const rankColumns: TaxonRank[] = useMemo(
    () => (strictSevenRanks ? [...STANDARD_RANKS] : [...ALL_DISPLAY_RANKS]),
    [strictSevenRanks]
  );

  const laneXByRank = useMemo(() => {
    const map = new Map<TaxonRank, number>();
    const spacing = strictSevenRanks ? 232 : 194;
    rankColumns.forEach((r, idx) => map.set(r, 112 + idx * spacing));
    return map;
  }, [rankColumns, strictSevenRanks]);

  const layout = useMemo(() => {
    const positioned: PositionedNode[] = [];
    const posById = new Map<string, PositionedNode>();
    let currentLeafY = 76;
    const rowGap = 48;
    const hasFilter = Boolean(activeTag || depthFilter || obscureOnly);

    function layoutSubtree(node: TaxonNode, pX?: number, pY?: number): number {
      const x = laneXByRank.get(node.rank) ?? 112;
      const allKids = getEffectiveChildren(node.id, index, strictSevenRanks);
      const visibleKids = hasFilter
        ? allKids.filter((k) => nodeMatchesFilter(k.id, index, activeTag, depthFilter, obscureOnly))
        : allKids;

      const isExpanded = expandedIds.has(node.id);

      if (!isExpanded || visibleKids.length === 0) {
        const y = currentLeafY;
        currentLeafY += rowGap;
        const item: PositionedNode = {
          node,
          x,
          y,
          parentX: pX,
          parentY: pY,
          hasChildren: allKids.length > 0,
          isExpanded,
        };
        positioned.push(item);
        posById.set(node.id, item);
        return y;
      }

      const childYs: number[] = [];
      for (const child of visibleKids) {
        childYs.push(layoutSubtree(child, x, 0));
      }
      const myY = (childYs[0] + childYs[childYs.length - 1]) / 2;
      for (const child of visibleKids) {
        const cp = posById.get(child.id);
        if (cp) cp.parentY = myY;
      }

      const item: PositionedNode = {
        node,
        x,
        y: myY,
        parentX: pX,
        parentY: pY,
        hasChildren: allKids.length > 0,
        isExpanded: true,
      };
      positioned.push(item);
      posById.set(node.id, item);
      return myY;
    }

    for (const k of getEffectiveChildren('root-marine', index, strictSevenRanks)) {
      if (hasFilter && !nodeMatchesFilter(k.id, index, activeTag, depthFilter, obscureOnly)) {
        continue;
      }
      layoutSubtree(k);
      currentLeafY += 20;
    }

    const maxX = (laneXByRank.get(rankColumns[rankColumns.length - 1]) || 1600) + 280;
    const maxY = Math.max(560, currentLeafY + 80);
    return { positioned, posById, width: maxX, height: maxY };
  }, [
    index,
    strictSevenRanks,
    expandedIds,
    laneXByRank,
    rankColumns,
    activeTag,
    depthFilter,
    obscureOnly,
  ]);

  const centerOnSelected = () => {
    const target = layout.posById.get(selectedId);
    const el = containerRef.current;
    if (!target || !el) return;
    const rect = el.getBoundingClientRect();
    setPan({
      x: rect.width / 2 - target.x * zoom,
      y: rect.height / 2 - target.y * zoom,
    });
  };

  const expandAllCurated = () => {
    const allNonLeaf = new Set<string>(['root-marine']);
    index.byId.forEach((n) => {
      if (n.rank !== 'species') allNonLeaf.add(n.id);
    });
    setExpandedIds(allNonLeaf);
  };

  const collapseToCurrentPath = () => {
    const next = new Set<string>(['root-marine', 'k-animalia', 'k-chromista', 'k-plantae']);
    for (const n of getLineagePath(selectedId, index.byId, false)) {
      if (n.rank !== 'species') next.add(n.id);
    }
    setExpandedIds(next);
    setPan({ x: 24, y: 24 });
  };

  const toggleNodeExpand = (node: TaxonNode) => {
    onSelectNode(node);
    if (node.rank === 'species') return;
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(node.id)) next.delete(node.id);
      else next.add(node.id);
      return next;
    });
  };

  const visibleEcoArcs = useMemo(() => {
    if (ecoMode === 'off') return [];
    const findVisibleAnchor = (taxonId: string): PositionedNode | undefined => {
      let cur = index.byId.get(taxonId);
      while (cur) {
        const pos = layout.posById.get(cur.id);
        if (pos) return pos;
        cur = cur.parentId ? index.byId.get(cur.parentId) : undefined;
      }
      return undefined;
    };

    const arcs: {
      link: EcologicalLink;
      src: PositionedNode;
      dst: PositionedNode;
      isDirectFocus: boolean;
    }[] = [];

    for (const link of ecologicalLinks) {
      const isDirectFocus = link.sourceId === selectedId || link.targetId === selectedId;
      if (ecoMode === 'active' && !isDirectFocus) continue;
      const src = findVisibleAnchor(link.sourceId);
      const dst = findVisibleAnchor(link.targetId);
      if (src && dst && src.node.id !== dst.node.id) {
        arcs.push({ link, src, dst, isDirectFocus });
      }
    }
    return arcs;
  }, [ecoMode, ecologicalLinks, selectedId, index, layout]);

  const handleWheel = (e: React.WheelEvent) => {
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault();
      const delta = e.deltaY < 0 ? 0.1 : -0.1;
      setZoom((z) => Math.min(1.75, Math.max(0.42, Number((z + delta).toFixed(2)))));
    } else {
      setPan((p) => ({
        x: p.x - e.deltaX - (e.shiftKey ? e.deltaY : 0),
        y: p.y - (e.shiftKey ? 0 : e.deltaY),
      }));
    }
  };

  const handleMouseDown = (e: React.MouseEvent) => {
    if ((e.target as HTMLElement).closest('[data-tree-node]')) return;
    dragState.current = {
      dragging: true,
      startX: e.clientX,
      startY: e.clientY,
      origX: pan.x,
      origY: pan.y,
    };
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!dragState.current.dragging) return;
    setPan({
      x: dragState.current.origX + (e.clientX - dragState.current.startX),
      y: dragState.current.origY + (e.clientY - dragState.current.startY),
    });
  };

  const handleMouseUp = () => {
    dragState.current.dragging = false;
  };

  const selectedLineageSet = useMemo(
    () => new Set(getLineagePath(selectedId, index.byId, false).map((n) => n.id)),
    [selectedId, index]
  );

  const selectedNode = index.byId.get(selectedId);

  return (
    <div className="relative z-10 h-full w-full overflow-hidden flex flex-col select-none">
      {/* Minimalist Toolbar */}
      <div className="h-9 px-4 bg-[var(--dna-surface-2)] border-b border-[var(--dna-border-solid)] flex items-center justify-between gap-2 text-xs shrink-0">
        <div className="flex items-center gap-1.5 overflow-x-auto whitespace-nowrap">
          <div className="dna-frame dna-cut-xs">
            <button
              onClick={collapseToCurrentPath}
              className="dna-frame-inner dna-cut-xs px-2 py-0.5 inline-flex items-center gap-1 cursor-pointer hover:!bg-[var(--dna-surface-2)]"
            >
              <Minimize2 strokeWidth={1.5} className="w-3.5 h-3.5" />
              <span>聚焦主干</span>
            </button>
          </div>
          <div className="dna-frame dna-cut-xs">
            <button
              onClick={expandAllCurated}
              className="dna-frame-inner dna-cut-xs px-2 py-0.5 inline-flex items-center gap-1 cursor-pointer hover:!bg-[var(--dna-surface-2)]"
            >
              <Expand strokeWidth={1.5} className="w-3.5 h-3.5" />
              <span>全图展开</span>
            </button>
          </div>
          <div className="dna-frame dna-cut-xs">
            <button
              onClick={centerOnSelected}
              className="dna-frame-inner dna-cut-xs px-2 py-0.5 inline-flex items-center gap-1 cursor-pointer hover:!bg-[var(--dna-surface-2)]"
            >
              <Focus strokeWidth={1.5} className="w-3.5 h-3.5" />
              <span>定位</span>
            </button>
          </div>

          {selectedNode && selectedNode.rank !== 'species' && (
            <div className="dna-frame dna-cut-xs">
              <button
                onClick={() => onExpandRemote(selectedNode)}
                disabled={expandingId === selectedNode.id}
                className="dna-frame-inner dna-cut-xs px-2 py-0.5 inline-flex items-center gap-1 cursor-pointer hover:!bg-[var(--dna-accent)] hover:!text-[var(--dna-on-accent)] disabled:opacity-42"
              >
                {expandingId === selectedNode.id ? (
                  <Loader2 strokeWidth={1.5} className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Globe strokeWidth={1.5} className="w-3.5 h-3.5" />
                )}
                <span>在线展开</span>
              </button>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {/* Ecological Net Switch */}
          <div className="dna-frame dna-cut-xs">
            <div className="dna-frame-inner dna-cut-xs flex items-center">
              {(
                [
                  ['active', '当前网'],
                  ['all', '全网'],
                  ['off', '纯树'],
                ] as const
              ).map(([mode, label]) => (
                <button
                  key={mode}
                  onClick={() => setEcoMode(mode)}
                  className={`px-2 py-0.5 cursor-pointer dna-shutter ${
                    ecoMode === mode
                      ? 'bg-[var(--dna-accent)] text-[var(--dna-on-accent)] font-semibold'
                      : 'text-[var(--dna-muted)] hover:text-[var(--dna-ink)]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* Zoom Readout */}
          <div className="hidden sm:block dna-frame dna-cut-xs">
            <div className="dna-frame-inner dna-cut-xs flex items-center">
              <button
                onClick={() => setZoom((z) => Math.max(0.45, Number((z - 0.12).toFixed(2))))}
                className="px-1.5 py-0.5 hover:bg-[var(--dna-surface-2)] cursor-pointer"
                aria-label="缩小"
              >
                <Minus strokeWidth={1.5} className="w-3.5 h-3.5" />
              </button>
              <span className="px-1.5 dna-mono text-[11px] text-[var(--dna-ink)]">
                {Math.round(zoom * 100)}%
              </span>
              <button
                onClick={() => setZoom((z) => Math.min(1.75, Number((z + 0.12).toFixed(2))))}
                className="px-1.5 py-0.5 hover:bg-[var(--dna-surface-2)] cursor-pointer"
                aria-label="放大"
              >
                <Plus strokeWidth={1.5} className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* SVG Swimlane Canvas */}
      <div
        ref={containerRef}
        onWheel={handleWheel}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        className="flex-1 relative overflow-hidden cursor-grab active:cursor-grabbing"
      >
        <svg
          width={layout.width}
          height={layout.height}
          style={{
            transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
            transformOrigin: '0 0',
          }}
          className="overflow-visible"
        >
          {/* Vertical Rank Swimlane Columns */}
          {rankColumns.map((rank, rIdx) => {
            const x = laneXByRank.get(rank) || 0;
            const meta = RANK_META[rank];
            return (
              <g key={rank}>
                <line
                  x1={x}
                  y1={34}
                  x2={x}
                  y2={layout.height - 24}
                  stroke="#B8A88E"
                  strokeWidth={1}
                  strokeDasharray={meta.isIntermediate ? '2 5' : '4 4'}
                  opacity={0.75}
                />
                <polygon
                  points={`0,0 92,0 98,6 98,24 0,24`}
                  transform={`translate(${x - 49}, 6)`}
                  fill={meta.isIntermediate ? '#E7DEC9' : '#FAF7F0'}
                  stroke="#B8A88E"
                  strokeWidth={1}
                />
                <text
                  x={x}
                  y={22}
                  textAnchor="middle"
                  fill="#241D15"
                  fontSize={11}
                  fontWeight={700}
                  fontFamily="var(--font-mono)"
                >
                  {String(rIdx + 1).padStart(2, '0')} · {meta.zh}
                </text>
              </g>
            );
          })}

          {/* Taxonomic Tree Bezier Edges */}
          {layout.positioned.map((item) => {
            if (typeof item.parentX !== 'number' || typeof item.parentY !== 'number') {
              return null;
            }
            const x1 = item.parentX + 76;
            const y1 = item.parentY;
            const x2 = item.x - 76;
            const y2 = item.y;
            const mx = (x1 + x2) / 2;
            const onPath = selectedLineageSet.has(item.node.id);

            return (
              <path
                key={`edge-${item.node.id}`}
                d={`M ${x1} ${y1} C ${mx} ${y1}, ${mx} ${y2}, ${x2} ${y2}`}
                fill="none"
                stroke={onPath ? '#8C3A23' : '#B8A88E'}
                strokeWidth={onPath ? 2 : 1.2}
              />
            );
          })}

          {/* Cross-Branch Ecological Arcs */}
          {visibleEcoArcs.map(({ link, src, dst, isDirectFocus }) => {
            const relMeta = RELATION_META[link.type];
            const x1 = src.x + 76;
            const y1 = src.y;
            const x2 = dst.x + 76;
            const y2 = dst.y;
            const bulge = Math.min(220, Math.max(84, Math.abs(y2 - y1) * 0.35));
            const ctrlX = Math.max(x1, x2) + bulge;
            const midY = (y1 + y2) / 2;

            return (
              <g key={link.id}>
                <path
                  d={`M ${x1} ${y1} C ${ctrlX} ${y1}, ${ctrlX} ${y2}, ${x2} ${y2}`}
                  fill="none"
                  stroke={relMeta.color}
                  strokeWidth={isDirectFocus ? 2 : 1.4}
                  strokeDasharray={relMeta.dash || '6 3'}
                />
                {isDirectFocus && (
                  <g transform={`translate(${ctrlX - 16}, ${midY - 10})`}>
                    <polygon
                      points={chamferPoints(link.labelZh.length * 12 + 22, 20, 5)}
                      fill="#FAF7F0"
                      stroke={relMeta.color}
                      strokeWidth={1}
                    />
                    <text x={6} y={14} fill={relMeta.color} fontSize={11} fontWeight={600}>
                      {relMeta.arrow} {link.labelZh}
                    </text>
                  </g>
                )}
              </g>
            );
          })}

          {/* Single-TR 45° Chamfered Taxon Nodes */}
          {layout.positioned.map((item) => {
            const n = item.node;
            const isSelected = n.id === selectedId;
            const onActiveLineage = selectedLineageSet.has(n.id);
            const cardW = 152;
            const cardH = 38;
            const cleanZh = n.nameZh.split('（')[0];
            const truncZh = cleanZh.length > 9 ? `${cleanZh.slice(0, 8)}…` : cleanZh;
            const cleanLat = n.nameLatin.replace(/_[a-z]+$/i, '');
            const truncLat = cleanLat.length > 18 ? `${cleanLat.slice(0, 17)}…` : cleanLat;

            return (
              <g
                key={n.id}
                data-tree-node="true"
                transform={`translate(${item.x - cardW / 2}, ${item.y - cardH / 2})`}
                onClick={(e) => {
                  e.stopPropagation();
                  toggleNodeExpand(n);
                }}
                className="cursor-pointer"
              >
                <polygon
                  points={chamferPoints(cardW, cardH, 8)}
                  fill={isSelected ? '#8C3A23' : onActiveLineage ? '#E7DEC9' : '#FAF7F0'}
                  stroke={isSelected || onActiveLineage ? '#8C3A23' : '#B8A88E'}
                  strokeWidth={isSelected ? 1.8 : 1}
                />
                <rect
                  x={0}
                  y={0}
                  width={3.5}
                  height={cardH}
                  fill={isSelected ? '#FAF7F0' : RANK_META[n.rank].color}
                />
                <text
                  x={10}
                  y={16}
                  fill={isSelected ? '#FAF7F0' : '#241D15'}
                  fontSize={12}
                  fontWeight={700}
                >
                  {truncZh}
                </text>
                <text
                  x={10}
                  y={31}
                  fill={isSelected ? '#EFE8DC' : '#6E5F4B'}
                  fontSize={11}
                  fontStyle="italic"
                  fontFamily="var(--font-display)"
                >
                  {truncLat}
                </text>

                {item.hasChildren && (
                  <text
                    x={cardW - 13}
                    y={23}
                    textAnchor="middle"
                    fill={isSelected ? '#FAF7F0' : '#8C3A23'}
                    fontSize={13}
                    fontWeight={700}
                    fontFamily="var(--font-mono)"
                  >
                    {item.isExpanded ? '−' : '+'}
                  </text>
                )}
              </g>
            );
          })}
        </svg>

        {/* Minimalist Legend Strip */}
        <div className="absolute bottom-3 left-3 dna-frame dna-cut-xs pointer-events-none">
          <div className="dna-frame-inner dna-cut-xs px-3 py-1 text-[11px] dna-mono text-[var(--dna-muted)] flex items-center gap-3">
            <span>DRAG / CTRL+SCROLL</span>
            <span className="text-[#2E6B5E]">⇄ 共生</span>
            <span className="text-[#9E3B24]">→ 捕食</span>
            <span className="text-[#6E3B5E]">⇢ 寄生</span>
            <span className="text-[#966018]">⋯ 群落</span>
          </div>
        </div>
      </div>
    </div>
  );
};
