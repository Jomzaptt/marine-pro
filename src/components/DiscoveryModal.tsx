import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Dices, Globe, Loader2, Search, X } from 'lucide-react';
import {
  NOVELTY_TAG_META,
  NoveltyTag,
  RANK_META,
  TaxonNode,
} from '../types/taxonomy';
import { SmartSpecimenImage } from './SpecimenIllustration';
import { TaxonomyIndex } from '../utils/taxonomyHelpers';

interface DiscoveryModalProps {
  open: boolean;
  index: TaxonomyIndex;
  activeTag: NoveltyTag | null;
  depthFilter: [number, number] | null;
  obscureOnly: boolean;
  onClose: () => void;
  onSelectNode: (node: TaxonNode) => void;
  onSetActiveTag: (tag: NoveltyTag | null) => void;
  onSetDepthFilter: (range: [number, number] | null) => void;
  onSetObscureOnly: (val: boolean) => void;
  onRandomObscure: () => void;
  onImportRemoteSpecies: (newNode: TaxonNode) => void;
}

const DEPTH_PRESETS: { label: string; range: [number, number] }[] = [
  { label: '0–200M 透光', range: [0, 200] },
  { label: '200–1000M 暮光', range: [200, 1000] },
  { label: '1000–4000M 午夜', range: [1000, 4000] },
  { label: '4000–6000M 深渊', range: [4000, 6000] },
  { label: '6000M+ 海沟', range: [6000, 11000] },
];

export const DiscoveryModal: React.FC<DiscoveryModalProps> = ({
  open,
  index,
  activeTag,
  depthFilter,
  obscureOnly,
  onClose,
  onSelectNode,
  onSetActiveTag,
  onSetDepthFilter,
  onSetObscureOnly,
  onRandomObscure,
  onImportRemoteSpecies,
}) => {
  const [query, setQuery] = useState('');
  const [remoteLoading, setRemoteLoading] = useState(false);
  const [remoteResults, setRemoteResults] = useState<TaxonNode[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 40);
    } else {
      setQuery('');
      setRemoteResults([]);
    }
  }, [open]);

  const localMatches = useMemo(() => {
    const q = query.trim().toLowerCase();
    const all = Array.from(index.byId.values()).filter((n) => n.rank !== 'root');
    if (!q) {
      // Show top obscure highlights when query is empty
      return all
        .filter((n) => n.rank === 'species' && (n.obscurityScore || 0) >= 4)
        .slice(0, 12);
    }
    return all
      .filter(
        (n) =>
          n.nameZh.toLowerCase().includes(q) ||
          n.nameLatin.toLowerCase().includes(q) ||
          (n.nameEn && n.nameEn.toLowerCase().includes(q)) ||
          n.summaryZh.toLowerCase().includes(q)
      )
      .slice(0, 24);
  }, [query, index]);

  const searchRemoteCatalog = async () => {
    const q = query.trim();
    if (!q) return;
    setRemoteLoading(true);
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5000);
      const res = await fetch(
        `https://api.inaturalist.org/v1/taxa?q=${encodeURIComponent(
          q
        )}&per_page=10&locale=zh-CN`,
        { signal: controller.signal }
      );
      clearTimeout(timer);
      if (!res.ok) return;
      const data = await res.json();
      const mapped: TaxonNode[] = [];
      for (const item of data?.results || []) {
        if (!item.name) continue;
        // Map phylum parent in our local 34 phyla if iconic_taxon_name or ancestor matches, fallback to k-animalia
        let parentId = 'k-animalia';
        const iconic = (item.iconic_taxon_name || '').toLowerCase();
        if (iconic === 'mollusca') parentId = 'p-mollusca';
        else if (iconic === 'actinopterygii' || iconic === 'mammalia') parentId = 'p-chordata';
        else if (iconic === 'arachnida' || iconic === 'insecta') parentId = 'p-arthropoda';
        else if (iconic === 'plantae') parentId = 'p-tracheophyta';
        else if (iconic === 'chromista') parentId = 'p-ochrophyta';

        mapped.push({
          id: `inat-${item.id}`,
          parentId,
          rank: item.rank === 'species' ? 'species' : 'genus',
          nameZh: item.preferred_common_name || item.name,
          nameLatin: item.name,
          nameEn: item.english_common_name,
          summaryZh: `在线检索自全球生物观测库（#${item.id}）。点击进入详情面板可自动同步实拍图集、GBIF 海域观测点与中文博物解读。`,
          isObscure: true,
          obscurityScore: 4,
          imageUrl: item.default_photo?.medium_url,
          source: 'gbif',
        });
      }
      setRemoteResults(mapped);
    } catch {
      // Ignore network timeout
    } finally {
      setRemoteLoading(false);
    }
  };

  if (!open) return null;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-[#241D15]/60 flex items-start justify-center pt-12 sm:pt-20 px-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl dna-frame dna-cut-lg"
      >
        <div className="dna-frame-inner dna-cut-lg overflow-hidden">
          <div className="dna-horizon-bar" />

          {/* Search Input Row */}
          <div className="px-4 py-3 border-b border-[var(--dna-border-solid)] flex items-center gap-3">
            <Search strokeWidth={1.5} className="w-4 h-4 text-[var(--dna-muted)] shrink-0" />
            <input
              ref={inputRef}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && localMatches.length === 0) {
                  searchRemoteCatalog();
                }
              }}
              placeholder="检索中文名、拉丁学名、门类或生理特征..."
              className="flex-1 bg-transparent text-sm text-[var(--dna-ink)] placeholder:text-[var(--dna-muted)] focus:outline-none"
            />
            <div className="dna-frame dna-cut-xs shrink-0">
              <button
                onClick={() => {
                  onRandomObscure();
                  onClose();
                }}
                className="dna-frame-inner dna-cut-xs px-2.5 py-1 text-xs font-medium inline-flex items-center gap-1 cursor-pointer hover:!bg-[var(--dna-accent)] hover:!text-[var(--dna-on-accent)]"
              >
                <Dices strokeWidth={1.5} className="w-3.5 h-3.5" />
                <span>随机偶遇</span>
              </button>
            </div>
            <button
              onClick={onClose}
              className="p-1 text-[var(--dna-muted)] hover:text-[var(--dna-ink)] cursor-pointer"
              aria-label="关闭检索"
            >
              <X strokeWidth={1.5} className="w-4 h-4" />
            </button>
          </div>

          {/* Novelty & Bathymetric Filter Matrix */}
          <div className="px-4 py-3 bg-[var(--dna-surface-2)]/60 border-b border-[var(--dna-border-solid)] space-y-2.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="dna-eyebrow text-[var(--dna-muted)] mr-1">专题:</span>
              <button
                onClick={() => onSetObscureOnly(!obscureOnly)}
                className={`px-2 py-0.5 text-xs dna-cut-xs border cursor-pointer dna-shutter ${
                  obscureOnly
                    ? 'bg-[var(--dna-accent)] text-[var(--dna-on-accent)] border-[var(--dna-accent)] font-semibold'
                    : 'bg-[var(--dna-surface)] text-[var(--dna-ink)] border-[var(--dna-border-solid)]'
                }`}
              >
                仅看冷门
              </button>
              {(Object.keys(NOVELTY_TAG_META) as NoveltyTag[]).map((tag) => {
                const active = activeTag === tag;
                return (
                  <button
                    key={tag}
                    onClick={() => onSetActiveTag(active ? null : tag)}
                    className={`px-2 py-0.5 text-xs dna-cut-xs border cursor-pointer dna-shutter ${
                      active
                        ? 'bg-[var(--dna-accent)] text-[var(--dna-on-accent)] border-[var(--dna-accent)] font-semibold'
                        : 'bg-[var(--dna-surface)] text-[var(--dna-ink)] border-[var(--dna-border-solid)]'
                    }`}
                  >
                    {NOVELTY_TAG_META[tag].label}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="dna-eyebrow text-[var(--dna-muted)] mr-1">水深:</span>
                {DEPTH_PRESETS.map((dp) => {
                  const active =
                    depthFilter?.[0] === dp.range[0] && depthFilter?.[1] === dp.range[1];
                  return (
                    <button
                      key={dp.label}
                      onClick={() => onSetDepthFilter(active ? null : dp.range)}
                      className={`px-2 py-0.5 text-[11px] dna-mono dna-cut-xs border cursor-pointer dna-shutter ${
                        active
                          ? 'bg-[var(--dna-ink)] text-[var(--dna-surface)] border-[var(--dna-ink)]'
                          : 'bg-[var(--dna-surface)] text-[var(--dna-muted)] border-[var(--dna-border-solid)]'
                      }`}
                    >
                      {dp.label}
                    </button>
                  );
                })}
              </div>

              {(activeTag || depthFilter || obscureOnly) && (
                <button
                  onClick={() => {
                    onSetActiveTag(null);
                    onSetDepthFilter(null);
                    onSetObscureOnly(false);
                  }}
                  className="text-xs text-[var(--dna-accent-text)] underline cursor-pointer"
                >
                  重置筛选
                </button>
              )}
            </div>
          </div>

          {/* Search Results */}
          <div className="max-h-[52vh] overflow-y-auto p-3 space-y-1.5">
            <div className="px-1 pb-1 flex items-center justify-between text-[11px] dna-eyebrow text-[var(--dna-muted)]">
              <span>{query.trim() ? `本地匹配 (${localMatches.length})` : '冷门奇珍精选'}</span>
              {query.trim() && (
                <button
                  onClick={searchRemoteCatalog}
                  disabled={remoteLoading}
                  className="text-[var(--dna-accent-text)] hover:underline inline-flex items-center gap-1 cursor-pointer"
                >
                  {remoteLoading ? (
                    <Loader2 strokeWidth={1.5} className="w-3 h-3 animate-spin" />
                  ) : (
                    <Globe strokeWidth={1.5} className="w-3 h-3" />
                  )}
                  <span>在线检索全量库</span>
                </button>
              )}
            </div>

            {localMatches.map((item) => {
              const thumb =
                item.imageUrl || index.representativeImageByNode.get(item.id);
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    onSelectNode(item);
                    onClose();
                  }}
                  className="w-full text-left p-2 hover:bg-[var(--dna-surface-2)] flex items-center gap-3 cursor-pointer dna-shutter"
                >
                  <div className="w-10 h-10 dna-media-frame shrink-0 overflow-hidden">
                    <SmartSpecimenImage
                      primaryUrl={thumb}
                      motif={item.iconMotif}
                      alt={item.nameZh}
                      iconClassName="w-6 h-6"
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-[var(--dna-ink)] truncate">
                        {item.nameZh}
                      </span>
                      <span className="text-xs dna-latin text-[var(--dna-muted)] truncate">
                        {item.nameLatin.replace(/_[a-z]+$/i, '')}
                      </span>
                    </div>
                    <p className="text-xs text-[var(--dna-muted)] truncate">
                      {item.summaryZh}
                    </p>
                  </div>
                  <span className="dna-mono text-[11px] px-1.5 py-0.5 bg-[var(--dna-surface-2)] text-[var(--dna-ink)] shrink-0">
                    {RANK_META[item.rank].zh}
                  </span>
                </button>
              );
            })}

            {remoteResults.length > 0 && (
              <div className="pt-2 border-t border-[var(--dna-border-solid)] space-y-1.5">
                <div className="px-1 text-[11px] dna-eyebrow text-[var(--dna-accent-text)]">
                  ONLINE RESULTS · 全球物种库实时结果
                </div>
                {remoteResults.map((item) => (
                  <button
                    key={item.id}
                    onClick={() => {
                      onImportRemoteSpecies(item);
                      onClose();
                    }}
                    className="w-full text-left p-2 hover:bg-[var(--dna-surface-2)] flex items-center gap-3 cursor-pointer"
                  >
                    <div className="w-10 h-10 dna-media-frame shrink-0 overflow-hidden">
                      <SmartSpecimenImage
                        primaryUrl={item.imageUrl}
                        alt={item.nameZh}
                        iconClassName="w-6 h-6"
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-semibold text-[var(--dna-ink)] truncate">
                        {item.nameZh}
                      </div>
                      <div className="text-xs dna-latin text-[var(--dna-muted)] truncate">
                        {item.nameLatin}
                      </div>
                    </div>
                    <span className="dna-mono text-[11px] text-[var(--dna-accent-text)]">
                      载入图谱 →
                    </span>
                  </button>
                ))}
              </div>
            )}

            {localMatches.length === 0 && remoteResults.length === 0 && (
              <div className="py-8 text-center space-y-2 text-xs text-[var(--dna-muted)]">
                <div>本地库未找到对应词条。</div>
                <div className="dna-frame dna-cut-xs inline-block">
                  <button
                    onClick={searchRemoteCatalog}
                    disabled={remoteLoading}
                    className="dna-frame-inner dna-cut-xs px-3 py-1.5 text-xs font-medium text-[var(--dna-ink)] hover:!bg-[var(--dna-accent)] hover:!text-[var(--dna-on-accent)] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    {remoteLoading ? (
                      <Loader2 strokeWidth={1.5} className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Globe strokeWidth={1.5} className="w-3.5 h-3.5" />
                    )}
                    <span>在线搜索「{query.trim()}」</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
