import React, { useEffect, useMemo, useRef } from 'react';
import { ChevronRight, Globe, Loader2 } from 'lucide-react';
import {
  EcologicalLink,
  NoveltyTag,
  RANK_META,
  TaxonNode,
} from '../types/taxonomy';
import {
  getEffectiveChildren,
  getLineagePath,
  getLinksForTaxon,
  nodeMatchesFilter,
  TaxonomyIndex,
} from '../utils/taxonomyHelpers';
import { SmartSpecimenImage } from './SpecimenIllustration';

interface ColumnExplorerViewProps {
  index: TaxonomyIndex;
  selectedId: string;
  strictSevenRanks: boolean;
  activeTag: NoveltyTag | null;
  depthFilter: [number, number] | null;
  obscureOnly: boolean;
  exploredIds: Set<string>;
  ecologicalLinks: EcologicalLink[];
  expandingId: string | null;
  onSelectNode: (node: TaxonNode) => void;
  onExpandRemote: (node: TaxonNode) => void;
}

interface ColumnDef {
  parentNode: TaxonNode;
  items: TaxonNode[];
  activeChildId?: string;
}

export const ColumnExplorerView: React.FC<ColumnExplorerViewProps> = ({
  index,
  selectedId,
  strictSevenRanks,
  activeTag,
  depthFilter,
  obscureOnly,
  exploredIds,
  ecologicalLinks,
  expandingId,
  onSelectNode,
  onExpandRemote,
}) => {
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  const lineage = useMemo(() => {
    const selected = index.byId.get(selectedId);
    if (!selected || selected.rank === 'root') return [];
    return getLineagePath(selectedId, index.byId, strictSevenRanks);
  }, [index, selectedId, strictSevenRanks]);

  const columns = useMemo<ColumnDef[]>(() => {
    const rootNode = index.byId.get('root-marine');
    if (!rootNode) return [];

    const cols: ColumnDef[] = [
      {
        parentNode: rootNode,
        items: getEffectiveChildren('root-marine', index, strictSevenRanks),
        activeChildId: lineage[0]?.id,
      },
    ];

    for (let i = 0; i < lineage.length; i++) {
      const currentParent = lineage[i];
      if (currentParent.rank === 'species') break;
      cols.push({
        parentNode: currentParent,
        items: getEffectiveChildren(currentParent.id, index, strictSevenRanks),
        activeChildId: lineage[i + 1]?.id,
      });
    }

    return cols;
  }, [index, lineage, strictSevenRanks]);

  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const timer = setTimeout(() => {
      el.scrollTo({
        left: Math.max(0, el.scrollWidth - el.clientWidth),
        behavior: 'smooth',
      });
    }, 60);
    return () => clearTimeout(timer);
  }, [columns.length]);

  const hasAnyFilter = Boolean(activeTag || depthFilter || obscureOnly);

  return (
    <div className="relative z-10 flex flex-col h-full w-full overflow-hidden">
      {/* Slim Monospace Lineage Strip */}
      <div className="h-9 px-4 bg-[var(--dna-surface-2)] border-b border-[var(--dna-border-solid)] flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-1.5 overflow-x-auto whitespace-nowrap">
          <span className="dna-eyebrow text-[var(--dna-muted)] mr-1">PATH</span>
          {lineage.length === 0 ? (
            <span className="text-xs text-[var(--dna-muted)]">选择左侧生物界展开谱系</span>
          ) : (
            lineage.map((item, i) => {
              const meta = RANK_META[item.rank];
              const isLast = i === lineage.length - 1;
              return (
                <React.Fragment key={item.id}>
                  {i > 0 && <span className="dna-mono text-xs text-[var(--dna-muted)]">/</span>}
                  <button
                    onClick={() => onSelectNode(item)}
                    className={`text-xs px-1.5 py-0.5 dna-shutter cursor-pointer inline-flex items-center gap-1 ${
                      isLast
                        ? 'bg-[var(--dna-accent)] text-[var(--dna-on-accent)] font-semibold dna-cut-xs'
                        : 'text-[var(--dna-ink)] hover:text-[var(--dna-accent-text)]'
                    }`}
                  >
                    <span className="dna-mono text-[11px] opacity-75">{meta.shortZh}</span>
                    <span>{item.nameZh.split('（')[0]}</span>
                  </button>
                </React.Fragment>
              );
            })
          )}
        </div>
        <span className="hidden md:inline dna-mono text-xs text-[var(--dna-muted)] shrink-0">
          L{String(columns.length).padStart(2, '0')}
        </span>
      </div>

      {/* Multi-Column Stage (Transparent over bottom-layer orthogonal grid) */}
      <div
        ref={scrollContainerRef}
        className="flex-1 flex overflow-x-auto overflow-y-hidden divide-x divide-[var(--dna-border-solid)]"
      >
        {columns.map((col, colIdx) => {
          const sampleRank = col.items[0]?.rank;
          const rankInfo = sampleRank ? RANK_META[sampleRank] : null;
          const filteredItems = hasAnyFilter
            ? col.items.filter((it) =>
                nodeMatchesFilter(it.id, index, activeTag, depthFilter, obscureOnly)
              )
            : col.items;

          const isExpandingThis = expandingId === col.parentNode.id;

          return (
            <div
              key={`${col.parentNode.id}-${colIdx}`}
              className="w-[268px] sm:w-[286px] shrink-0 h-full flex flex-col bg-[var(--dna-bg)]/82"
            >
              {/* Architectural Column Header with Pigment Rule */}
              <div className="px-3.5 pt-3 pb-2 bg-[var(--dna-surface)] border-b border-[var(--dna-border-solid)] shrink-0">
                <div className="flex items-baseline justify-between gap-2">
                  <div className="flex items-baseline gap-2 min-w-0">
                    <span className="dna-eyebrow text-[var(--dna-accent-text)] font-medium">
                      {String(colIdx + 1).padStart(2, '0')} · {rankInfo ? rankInfo.en : 'TAXA'}
                    </span>
                    <span className="text-sm font-bold text-[var(--dna-ink)] truncate">
                      {rankInfo ? rankInfo.zh : '下级'}
                    </span>
                  </div>
                  <span className="dna-mono text-xs text-[var(--dna-muted)]">
                    {String(filteredItems.length).padStart(2, '0')}
                  </span>
                </div>
                <div className="mt-2 dna-rule-thin opacity-80" />
              </div>

              {/* Taxon Cards (45° Single-TR Chamfer + 0px Rectangular Media) */}
              <div className="flex-1 overflow-y-auto p-2.5 space-y-2">
                {filteredItems.length === 0 ? (
                  <div className="py-8 px-3 text-center text-xs text-[var(--dna-muted)]">
                    {col.items.length > 0 ? '当前筛选无匹配项。' : '暂无本地子支，可在线展开。'}
                  </div>
                ) : (
                  filteredItems.map((item) => {
                    const isActive = col.activeChildId === item.id || selectedId === item.id;
                    const thumbUrl =
                      item.imageUrl || index.representativeImageByNode.get(item.id);
                    const spCount = index.descendantSpeciesCount.get(item.id) || 0;
                    const ecoCount = getLinksForTaxon(item.id, ecologicalLinks).length;
                    const isExplored = exploredIds.has(item.id);

                    return (
                      <div
                        key={item.id}
                        className={`dna-cut-sm ${
                          isActive ? 'dna-frame-active' : 'dna-frame hover:bg-[var(--dna-ink)]'
                        }`}
                      >
                        <button
                          onClick={() => onSelectNode(item)}
                          className={`dna-frame-inner dna-cut-sm text-left p-2.5 cursor-pointer flex items-center gap-2.5 ${
                            isActive
                              ? '!bg-[var(--dna-surface-2)]'
                              : 'hover:!bg-[var(--dna-surface-2)]/55'
                          }`}
                        >
                          {/* 0px Pure Rectangular Specimen Frame */}
                          <div className="w-11 h-11 shrink-0 dna-media-frame overflow-hidden relative">
                            <SmartSpecimenImage
                              primaryUrl={thumbUrl}
                              motif={item.iconMotif}
                              alt={item.nameZh}
                              iconClassName="w-7 h-7"
                            />
                          </div>

                          {/* Clean Two-Level Text Hierarchy */}
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between gap-1">
                              <span
                                className={`text-[13px] truncate ${
                                  isActive
                                    ? 'font-bold text-[var(--dna-accent-text)]'
                                    : 'font-semibold text-[var(--dna-ink)]'
                                }`}
                              >
                                {item.nameZh.split('（')[0]}
                              </span>
                              <div className="flex items-center gap-1 shrink-0">
                                {item.isObscure && (item.obscurityScore || 3) >= 4 && (
                                  <span
                                    className="dna-mono text-[10px] px-1 text-[var(--dna-accent-text)] border border-[var(--dna-accent)]/45"
                                    title="冷门奇珍"
                                  >
                                    奇
                                  </span>
                                )}
                                {ecoCount > 0 && (
                                  <span
                                    className="dna-mono text-[10px] px-1 text-[var(--dna-success)] border border-[var(--dna-success)]/45"
                                    title="存在跨分支生态关系"
                                  >
                                    网
                                  </span>
                                )}
                                {item.rank !== 'species' && (
                                  <ChevronRight
                                    strokeWidth={1.5}
                                    className={`w-4 h-4 ${
                                      isActive ? 'text-[var(--dna-accent)]' : 'text-[var(--dna-muted)]'
                                    }`}
                                  />
                                )}
                              </div>
                            </div>

                            <div className="flex items-center justify-between gap-2 mt-0.5">
                              <span className="text-xs dna-latin text-[var(--dna-muted)] truncate">
                                {item.nameLatin.replace(/_[a-z]+$/i, '')}
                              </span>
                              <span className="dna-mono text-[11px] text-[var(--dna-muted)] shrink-0">
                                {item.rank === 'species'
                                  ? isExplored
                                    ? '已阅'
                                    : ''
                                  : spCount > 0
                                  ? String(spCount).padStart(2, '0')
                                  : item.source !== 'curated'
                                  ? 'API'
                                  : ''}
                              </span>
                            </div>
                          </div>
                        </button>
                      </div>
                    );
                  })
                )}
              </div>

              {/* Terse Live Expansion Footer */}
              {colIdx > 0 && col.parentNode.rank !== 'species' && (
                <div className="p-2.5 bg-[var(--dna-surface)] border-t border-[var(--dna-border-solid)] shrink-0">
                  <div className="dna-frame dna-cut-sm">
                    <button
                      onClick={() => onExpandRemote(col.parentNode)}
                      disabled={isExpandingThis}
                      className="dna-frame-inner dna-cut-sm py-1.5 px-3 text-xs font-medium text-[var(--dna-ink)] hover:!bg-[var(--dna-accent)] hover:!text-[var(--dna-on-accent)] flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-42"
                    >
                      {isExpandingThis ? (
                        <>
                          <Loader2 strokeWidth={1.5} className="w-3.5 h-3.5 animate-spin" />
                          <span>检索中</span>
                        </>
                      ) : (
                        <>
                          <Globe strokeWidth={1.5} className="w-3.5 h-3.5" />
                          <span>在线展开</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
