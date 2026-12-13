import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Bookmark,
  BookmarkCheck,
  Globe,
  Loader2,
  Maximize2,
  Sparkles,
  X,
} from 'lucide-react';
import {
  AiConfig,
  EcologicalLink,
  NOVELTY_TAG_META,
  RANK_META,
  RELATION_META,
  RemoteEnrichment,
  TaxonNode,
} from '../types/taxonomy';
import { fetchTaxonEnrichment } from '../services/marineApi';
import { generateNaturalistMonograph } from '../services/aiNaturalist';
import { getCachedAiNote } from '../services/cacheDb';
import {
  getLineagePath,
  getLinksForTaxon,
  TaxonomyIndex,
} from '../utils/taxonomyHelpers';
import { SmartSpecimenImage } from './SpecimenIllustration';
import {
  BathymetricGauge,
  OceanDistributionMap,
  SizeComparator,
} from './OceanDistributionMap';

interface SpecimenInspectorProps {
  node: TaxonNode;
  index: TaxonomyIndex;
  ecologicalLinks: EcologicalLink[];
  isBookmarked: boolean;
  aiConfig: AiConfig;
  expandingId: string | null;
  onToggleBookmark: (node: TaxonNode) => void;
  onSelectNodeId: (id: string) => void;
  onExpandRemote: (node: TaxonNode) => void;
  onOpenSettings: () => void;
  onCloseMobile?: () => void;
}

function renderRichProse(text: string): React.ReactNode {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={idx} className="font-bold text-[var(--dna-accent-text)]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

export const SpecimenInspector: React.FC<SpecimenInspectorProps> = ({
  node,
  index,
  ecologicalLinks,
  isBookmarked,
  aiConfig,
  expandingId,
  onToggleBookmark,
  onSelectNodeId,
  onExpandRemote,
  onOpenSettings,
  onCloseMobile,
}) => {
  const [enrichment, setEnrichment] = useState<RemoteEnrichment | null>(null);
  const [loadingEnrich, setLoadingEnrich] = useState(false);
  const [activePhotoIdx, setActivePhotoIdx] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);

  const [aiNote, setAiNote] = useState<string | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  const lineage = useMemo(
    () => getLineagePath(node.id, index.byId, false),
    [node.id, index]
  );

  const relatedLinks = useMemo(
    () => getLinksForTaxon(node.id, ecologicalLinks),
    [node.id, ecologicalLinks]
  );

  useEffect(() => {
    let cancelled = false;
    setActivePhotoIdx(0);
    setEnrichment(null);
    setAiNote(null);
    setAiError(null);

    getCachedAiNote(node.id).then((cached) => {
      if (!cancelled && cached) setAiNote(cached);
    });

    if (node.rank !== 'root') {
      setLoadingEnrich(true);
      fetchTaxonEnrichment(node)
        .then((data) => {
          if (!cancelled) setEnrichment(data);
        })
        .finally(() => {
          if (!cancelled) setLoadingEnrich(false);
        });
    }

    return () => {
      cancelled = true;
    };
  }, [node.id]);

  // Combine local curated specimen photo + live iNaturalist/GBIF gallery
  const gallery = useMemo(() => {
    const items: { url: string; caption?: string }[] = [];
    const localOrRep = node.imageUrl || index.representativeImageByNode.get(node.id);
    if (localOrRep) {
      items.push({
        url: localOrRep,
        caption: node.imageUrl ? '馆藏标本图版' : '下辖代表物种图版',
      });
    }
    if (enrichment?.photos) {
      for (const p of enrichment.photos) {
        if (!items.some((x) => x.url === p.url)) {
          items.push({ url: p.url, caption: p.source });
        }
      }
    }
    return items;
  }, [node, index, enrichment]);

  const currentPhoto = gallery[activePhotoIdx] || gallery[0];
  const rankMeta = RANK_META[node.rank];

  const handleGenerateAi = async () => {
    setAiError(null);
    setAiLoading(true);
    try {
      const text = await generateNaturalistMonograph(
        node,
        lineage.map((n) => `${n.nameZh}(${n.nameLatin})`),
        aiConfig,
        enrichment?.wikiExtractEn
      );
      setAiNote(text);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : '生成失败，请检查配置。');
    } finally {
      setAiLoading(false);
    }
  };

  useEffect(() => {
    if (!lightboxOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lightboxOpen]);

  return (
    <>
      <aside className="h-full w-full bg-[var(--dna-surface)] border-l border-[var(--dna-border-solid)] flex flex-col overflow-hidden">
        {/* Inspector Top Header */}
        <div className="h-9 px-4 bg-[var(--dna-surface-2)] border-b border-[var(--dna-border-solid)] flex items-center justify-between gap-2 shrink-0">
          <div className="dna-eyebrow text-[var(--dna-muted)] truncate">
            {rankMeta.en} · {node.aphiaId ? `APHIA #${node.aphiaId}` : node.rank.toUpperCase()}
          </div>
          <div className="flex items-center gap-1.5">
            <div className="dna-frame dna-cut-xs">
              <button
                onClick={() => onToggleBookmark(node)}
                className={`dna-frame-inner dna-cut-xs px-2 py-0.5 text-xs inline-flex items-center gap-1 cursor-pointer ${
                  isBookmarked
                    ? '!bg-[var(--dna-accent)] !text-[var(--dna-on-accent)]'
                    : 'hover:!bg-[var(--dna-surface-2)]'
                }`}
              >
                {isBookmarked ? (
                  <>
                    <BookmarkCheck strokeWidth={1.5} className="w-3.5 h-3.5" />
                    <span>已藏</span>
                  </>
                ) : (
                  <>
                    <Bookmark strokeWidth={1.5} className="w-3.5 h-3.5" />
                    <span>收藏</span>
                  </>
                )}
              </button>
            </div>
            {onCloseMobile && (
              <button
                onClick={onCloseMobile}
                className="lg:hidden p-1 text-[var(--dna-muted)] hover:text-[var(--dna-ink)] cursor-pointer"
                aria-label="关闭详情"
              >
                <X strokeWidth={1.5} className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Scrollable Naturalist Plate Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* Monumental Sans Title × Warm Serif Binomial × 4px Pigment Dash */}
          <div className="space-y-1.5">
            <h2 className="dna-headline text-xl text-[var(--dna-ink)]">
              {node.nameZh}
            </h2>
            <div className="text-sm text-[var(--dna-muted)]">
              <span className="dna-latin text-base text-[var(--dna-ink)]">
                {node.nameLatin.replace(/_[a-z]+$/i, '')}
              </span>
              {node.authorYear && (
                <span className="ml-1.5 text-xs dna-serif text-[var(--dna-muted)]">
                  {node.authorYear}
                </span>
              )}
            </div>
            <div className="pt-1">
              <div className="dna-dash" />
            </div>
          </div>

          {/* 0px Pure Rectangular Specimen Photograph Plate */}
          <div className="space-y-2">
            <div
              onClick={() => currentPhoto && setLightboxOpen(true)}
              className="dna-media-frame w-full aspect-[16/10] relative overflow-hidden group cursor-zoom-in"
            >
              <SmartSpecimenImage
                primaryUrl={currentPhoto?.url}
                fallbackUrls={gallery.map((g) => g.url)}
                motif={node.iconMotif}
                alt={node.nameZh}
                iconClassName="w-14 h-14"
              />
              {currentPhoto && (
                <div className="absolute bottom-2 right-2 px-1.5 py-0.5 bg-[var(--dna-anchor-bg)]/80 text-[var(--dna-anchor-ink)] text-[10px] dna-mono inline-flex items-center gap-1">
                  <Maximize2 strokeWidth={1.5} className="w-3 h-3" />
                  <span>原图</span>
                </div>
              )}
            </div>

            {/* 0px Thumbnail Strip */}
            {gallery.length > 1 && (
              <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                {gallery.map((img, i) => (
                  <button
                    key={img.url}
                    onClick={() => setActivePhotoIdx(i)}
                    className={`w-11 h-11 shrink-0 dna-media-frame overflow-hidden cursor-pointer ${
                      i === activePhotoIdx
                        ? '!border-[2px] !border-[var(--dna-accent)]'
                        : 'opacity-70 hover:opacity-100'
                    }`}
                  >
                    <SmartSpecimenImage
                      primaryUrl={img.url}
                      motif={node.iconMotif}
                      alt={`${node.nameZh}-${i + 1}`}
                      iconClassName="w-6 h-6"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Novelty Tags (Minimal Chamfered Badges) */}
          {(node.isObscure || (node.tags && node.tags.length > 0)) && (
            <div className="flex flex-wrap gap-1.5">
              {node.isObscure && (
                <span className="px-2 py-0.5 text-[11px] dna-mono bg-[var(--dna-accent)] text-[var(--dna-on-accent)] dna-cut-xs">
                  冷门度 {node.obscurityScore || 3}/5
                </span>
              )}
              {node.tags?.map((tag) => {
                const meta = NOVELTY_TAG_META[tag];
                return (
                  <span
                    key={tag}
                    className="px-2 py-0.5 text-[11px] border border-[var(--dna-border-solid)] bg-[var(--dna-surface-2)] text-[var(--dna-ink)] dna-cut-xs"
                  >
                    {meta.label}
                  </span>
                );
              })}
            </div>
          )}

          {/* Thick / Thin Pigment Rule Key-Value Specs */}
          <div>
            <div className="dna-rule-thick" />
            <dl className="divide-y divide-[var(--dna-border-solid)] text-xs">
              <div className="py-2 flex justify-between gap-3">
                <dt className="dna-mono text-[var(--dna-muted)] shrink-0">分类阶元</dt>
                <dd className="text-right font-medium text-[var(--dna-ink)]">
                  {lineage.map((l) => l.nameZh.split('（')[0]).join(' / ')}
                </dd>
              </div>
              {node.habitatZh && (
                <div className="py-2 flex justify-between gap-3">
                  <dt className="dna-mono text-[var(--dna-muted)] shrink-0">栖息海域</dt>
                  <dd className="text-right text-[var(--dna-ink)]">{node.habitatZh}</dd>
                </div>
              )}
              {node.lifestyleZh && (
                <div className="py-2 flex justify-between gap-3">
                  <dt className="dna-mono text-[var(--dna-muted)] shrink-0">生态习性</dt>
                  <dd className="text-right text-[var(--dna-ink)]">{node.lifestyleZh}</dd>
                </div>
              )}
            </dl>
            <div className="dna-rule-thin" />
          </div>

          {/* Ocean Specialty Gauges: Bathymetry & Size Scale */}
          {typeof node.depthMin === 'number' && typeof node.depthMax === 'number' && (
            <BathymetricGauge depthMin={node.depthMin} depthMax={node.depthMax} />
          )}

          {typeof node.sizeCm === 'number' && (
            <SizeComparator sizeCm={node.sizeCm} sizeLabelZh={node.sizeLabelZh} />
          )}

          {/* Naturalist Prose Monograph */}
          <div className="space-y-3 text-[14px] leading-[1.8] text-[var(--dna-ink)]">
            <p>{renderRichProse(node.summaryZh)}</p>

            {node.anatomyNoteZh && (
              <div className="p-3 bg-[var(--dna-surface-2)]/70 border-l-[3px] border-[var(--dna-accent)] text-[13px] leading-[1.75]">
                <div className="dna-eyebrow text-[var(--dna-accent-text)] mb-1">
                  MORPHOLOGY · 解剖鉴别
                </div>
                {renderRichProse(node.anatomyNoteZh)}
              </div>
            )}

            {node.funFactZh && (
              <div className="p-3 bg-[var(--dna-surface-2)]/45 border-l-[3px] border-[var(--dna-ink)] text-[13px] leading-[1.75]">
                <div className="dna-eyebrow text-[var(--dna-muted)] mb-1">
                  CURIOSITY · 冷门看点
                </div>
                {renderRichProse(node.funFactZh)}
              </div>
            )}

            {/* Dynamic Wiki / AI Supplement for Remote Expanded Nodes */}
            {node.source !== 'curated' && enrichment?.wikiExtractZh && (
              <div className="p-3 bg-[var(--dna-surface-2)]/60 text-[13px] leading-[1.75]">
                <div className="dna-eyebrow text-[var(--dna-muted)] mb-1">ARCHIVE · 百科摘要</div>
                {enrichment.wikiExtractZh}
              </div>
            )}

            {node.source !== 'curated' && !enrichment?.wikiExtractZh && enrichment?.wikiExtractEn && (
              <div className="p-3 bg-[var(--dna-surface-2)]/60 text-[12.5px] leading-[1.7] dna-serif">
                <div className="dna-eyebrow text-[var(--dna-muted)] mb-1">ENGLISH RECORD</div>
                {enrichment.wikiExtractEn}
              </div>
            )}

            {/* AI Chinese Monograph Output */}
            {aiNote && (
              <div className="p-3.5 bg-[var(--dna-surface-2)] border-l-[3px] border-[var(--dna-accent)] text-[13px] leading-[1.8] whitespace-pre-line">
                <div className="dna-eyebrow text-[var(--dna-accent-text)] mb-1">
                  AI MONOGRAPH · 中文博物札记
                </div>
                {aiNote}
              </div>
            )}

            {aiError && (
              <div className="text-xs text-[var(--dna-danger)] flex items-center justify-between gap-2">
                <span>{aiError}</span>
                <button
                  onClick={onOpenSettings}
                  className="underline shrink-0 cursor-pointer"
                >
                  配置接口
                </button>
              </div>
            )}

            {/* Action Buttons: AI Naturalist Note & Live Child Expansion */}
            <div className="flex flex-wrap gap-2 pt-1">
              <div className="dna-frame dna-cut-xs">
                <button
                  onClick={handleGenerateAi}
                  disabled={aiLoading}
                  className="dna-frame-inner dna-cut-xs px-3 py-1.5 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer hover:!bg-[var(--dna-accent)] hover:!text-[var(--dna-on-accent)] disabled:opacity-42"
                >
                  {aiLoading ? (
                    <Loader2 strokeWidth={1.5} className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Sparkles strokeWidth={1.5} className="w-3.5 h-3.5" />
                  )}
                  <span>{aiNote ? '已生成解读' : '博物解读'}</span>
                </button>
              </div>

              {node.rank !== 'species' && (
                <div className="dna-frame dna-cut-xs">
                  <button
                    onClick={() => onExpandRemote(node)}
                    disabled={expandingId === node.id}
                    className="dna-frame-inner dna-cut-xs px-3 py-1.5 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer hover:!bg-[var(--dna-surface-2)] disabled:opacity-42"
                  >
                    {expandingId === node.id ? (
                      <Loader2 strokeWidth={1.5} className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Globe strokeWidth={1.5} className="w-3.5 h-3.5" />
                    )}
                    <span>在线展开</span>
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Cross-Branch Ecological Knowledge Network */}
          {relatedLinks.length > 0 && (
            <div className="space-y-2 pt-1">
              <div className="dna-eyebrow text-[var(--dna-muted)]">
                ECOLOGICAL NET · 跨分支生态关联
              </div>
              <div className="space-y-2">
                {relatedLinks.map((link) => {
                  const partnerId =
                    link.sourceId === node.id ? link.targetId : link.sourceId;
                  const partner = index.byId.get(partnerId);
                  const relMeta = RELATION_META[link.type];
                  if (!partner) return null;

                  return (
                    <div key={link.id} className="dna-frame dna-cut-sm">
                      <button
                        onClick={() => onSelectNodeId(partner.id)}
                        className="dna-frame-inner dna-cut-sm p-2.5 text-left cursor-pointer hover:!bg-[var(--dna-surface-2)]/65 space-y-1"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className="text-xs font-bold"
                            style={{ color: relMeta.color }}
                          >
                            {relMeta.arrow} {link.labelZh}
                          </span>
                          <span className="text-xs font-semibold text-[var(--dna-ink)] inline-flex items-center gap-0.5">
                            {partner.nameZh.split('（')[0]}
                            <ArrowUpRight strokeWidth={1.5} className="w-3.5 h-3.5" />
                          </span>
                        </div>
                        <p className="text-xs text-[var(--dna-muted)] leading-relaxed">
                          {link.detailZh}
                        </p>
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* GBIF Global Ocean Observation Plate */}
          {loadingEnrich ? (
            <div className="py-4 text-xs dna-mono text-[var(--dna-muted)] flex items-center gap-2">
              <Loader2 strokeWidth={1.5} className="w-3.5 h-3.5 animate-spin" />
              <span>同步 GBIF 海域观测记录...</span>
            </div>
          ) : (
            enrichment && <OceanDistributionMap points={enrichment.occurrences} />
          )}

          {/* Direct Authority Links */}
          {(node.aphiaId || enrichment?.gbifKey) && (
            <div className="pt-2 border-t border-[var(--dna-border-solid)] flex items-center gap-4 text-xs dna-mono text-[var(--dna-muted)]">
              {node.aphiaId && (
                <a
                  href={`https://www.marinespecies.org/aphia.php?p=taxdetails&id=${node.aphiaId}`}
                  target="_blank"
                  rel="noreferrer"
                  className="hover:text-[var(--dna-accent-text)] inline-flex items-center gap-0.5"
                >
                  WoRMS #{node.aphiaId}
                  <ArrowUpRight strokeWidth={1.5} className="w-3 h-3" />
                </a>
              )}
              {enrichment?.gbifKey && (
                <a
                  href={`https://www.gbif.org/species/${enrichment.gbifKey}`}
                  target="_blank"
                  rel="noreferrer"
                  className="hover:text-[var(--dna-accent-text)] inline-flex items-center gap-0.5"
                >
                  GBIF #{enrichment.gbifKey}
                  <ArrowUpRight strokeWidth={1.5} className="w-3 h-3" />
                </a>
              )}
            </div>
          )}
        </div>
      </aside>

      {/* Fullscreen 0px Rectangular Specimen Lightbox */}
      {lightboxOpen && currentPhoto && (
        <div
          onClick={() => setLightboxOpen(false)}
          className="fixed inset-0 z-50 bg-[#241D15]/90 flex items-center justify-center p-4 sm:p-10"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-w-4xl w-full bg-[var(--dna-surface)] border border-[var(--dna-border-solid)] p-3 space-y-2"
          >
            <div className="dna-horizon-bar -mt-3 -mx-3 mb-2" />
            <div className="flex items-center justify-between gap-3">
              <div>
                <span className="font-bold text-sm text-[var(--dna-ink)]">
                  {node.nameZh}
                </span>
                <span className="ml-2 text-xs dna-latin text-[var(--dna-muted)]">
                  {node.nameLatin.replace(/_[a-z]+$/i, '')}
                </span>
              </div>
              <button
                onClick={() => setLightboxOpen(false)}
                className="p-1 text-[var(--dna-muted)] hover:text-[var(--dna-ink)] cursor-pointer"
                aria-label="关闭大图"
              >
                <X strokeWidth={1.5} className="w-5 h-5" />
              </button>
            </div>
            <div className="dna-media-frame max-h-[75vh] overflow-hidden flex items-center justify-center bg-[#18130E]">
              <SmartSpecimenImage
                primaryUrl={currentPhoto.url}
                motif={node.iconMotif}
                alt={node.nameZh}
                className="max-h-[74vh] w-auto object-contain"
              />
            </div>
            <div className="flex items-center justify-between text-xs dna-mono text-[var(--dna-muted)]">
              <span>{currentPhoto.caption || 'SPECIMEN PLATE'}</span>
              <span>
                {activePhotoIdx + 1} / {gallery.length} · ESC 关闭
              </span>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
