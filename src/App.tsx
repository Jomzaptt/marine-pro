import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Bookmark,
  Columns3,
  Dices,
  GitFork,
  Layers,
  PanelRightOpen,
  Search,
  SlidersHorizontal,
} from 'lucide-react';
import {
  ALL_PHYLA_IDS,
  ECOLOGICAL_LINKS,
  INITIAL_TAXON_NODES,
} from './data';
import {
  AiConfig,
  NOVELTY_TAG_META,
  NoveltyTag,
  SpecimenBookmark,
  TaxonNode,
} from './types/taxonomy';
import {
  buildTaxonomyIndex,
  getAncestorPhylum,
  getLineagePath,
} from './utils/taxonomyHelpers';
import { expandRemoteChildren } from './services/marineApi';
import { getAllCachedRemoteChildren } from './services/cacheDb';
import { ColumnExplorerView } from './components/ColumnExplorerView';
import { SwimlaneTreeView } from './components/SwimlaneTreeView';
import { SpecimenInspector } from './components/SpecimenInspector';
import { DiscoveryModal } from './components/DiscoveryModal';
import { CabinetModal } from './components/CabinetModal';
import { SettingsModal } from './components/SettingsModal';

const STORAGE_EXPLORED = 'pelagia_explored_v1';
const STORAGE_BOOKMARKS = 'pelagia_bookmarks_v1';
const STORAGE_AI_CONFIG = 'pelagia_ai_config_v1';

const DEFAULT_AI_CONFIG: AiConfig = {
  enabled: false,
  baseUrl: 'https://api.deepseek.com/v1',
  apiKey: '',
  model: 'deepseek-chat',
};

export const App: React.FC = () => {
  const [nodes, setNodes] = useState<TaxonNode[]>(INITIAL_TAXON_NODES);
  const [viewMode, setViewMode] = useState<'columns' | 'tree'>('columns');
  const [strictSevenRanks, setStrictSevenRanks] = useState(false);

  // Default to Venus' Flower Basket (偕老同穴) so the user immediately sees a complete 7-rank cold-species lineage + cross-phylum symbiosis!
  const [selectedId, setSelectedId] = useState<string>('sp-euplectella-aspergillum');
  const [mobileInspectorOpen, setMobileInspectorOpen] = useState(false);

  // Filters
  const [activeTag, setActiveTag] = useState<NoveltyTag | null>(null);
  const [depthFilter, setDepthFilter] = useState<[number, number] | null>(null);
  const [obscureOnly, setObscureOnly] = useState(false);

  // Modals
  const [discoveryOpen, setDiscoveryOpen] = useState(false);
  const [cabinetOpen, setCabinetOpen] = useState(false);
  const [cabinetTab, setCabinetTab] = useState<'phyla' | 'bookmarks'>('phyla');
  const [settingsOpen, setSettingsOpen] = useState(false);

  // Live API status & Toast
  const [expandingId, setExpandingId] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Persistent User State
  const [exploredIds, setExploredIds] = useState<Set<string>>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_EXPLORED);
      if (raw) return new Set(JSON.parse(raw));
    } catch {
      // Ignore
    }
    return new Set([
      'k-animalia',
      'p-porifera',
      'c-hexactinellida',
      'sp-euplectella-aspergillum',
    ]);
  });

  const [bookmarks, setBookmarks] = useState<SpecimenBookmark[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_BOOKMARKS);
      if (raw) return JSON.parse(raw);
    } catch {
      // Ignore
    }
    return [];
  });

  const [aiConfig, setAiConfig] = useState<AiConfig>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_AI_CONFIG);
      if (raw) return { ...DEFAULT_AI_CONFIG, ...JSON.parse(raw) };
    } catch {
      // Ignore
    }
    return DEFAULT_AI_CONFIG;
  });

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
  }, []);

  useEffect(() => {
    if (!toastMsg) return;
    const t = setTimeout(() => setToastMsg(null), 2600);
    return () => clearTimeout(t);
  }, [toastMsg]);

  // Hydrate previously expanded WoRMS/GBIF branches from IndexedDB on boot
  useEffect(() => {
    getAllCachedRemoteChildren().then((cachedRemote) => {
      if (cachedRemote.length === 0) return;
      setNodes((prev) => {
        const existing = new Set(prev.map((n) => n.id));
        const extra = cachedRemote.filter((c) => !existing.has(c.id));
        return extra.length > 0 ? [...prev, ...extra] : prev;
      });
    });
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_EXPLORED, JSON.stringify(Array.from(exploredIds)));
    } catch {
      // Ignore
    }
  }, [exploredIds]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_BOOKMARKS, JSON.stringify(bookmarks));
    } catch {
      // Ignore
    }
  }, [bookmarks]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_AI_CONFIG, JSON.stringify(aiConfig));
    } catch {
      // Ignore
    }
  }, [aiConfig]);

  const index = useMemo(() => buildTaxonomyIndex(nodes), [nodes]);

  const markExploredWithAncestors = useCallback(
    (targetId: string) => {
      const path = getLineagePath(targetId, index.byId, false);
      setExploredIds((prev) => {
        const next = new Set(prev);
        next.add(targetId);
        for (const p of path) next.add(p.id);
        return next;
      });
    },
    [index.byId]
  );

  const handleSelectNode = useCallback(
    (node: TaxonNode) => {
      setSelectedId(node.id);
      markExploredWithAncestors(node.id);
    },
    [markExploredWithAncestors]
  );

  const handleSelectNodeId = useCallback(
    (id: string, snapshot?: TaxonNode) => {
      if (!index.byId.has(id) && snapshot) {
        setNodes((prev) => [...prev, snapshot]);
      }
      setSelectedId(id);
      markExploredWithAncestors(id);
    },
    [index.byId, markExploredWithAncestors]
  );

  const handleExpandRemote = useCallback(
    async (parentNode: TaxonNode) => {
      if (expandingId) return;
      setExpandingId(parentNode.id);
      try {
        const { children, engine } = await expandRemoteChildren(parentNode);
        if (children.length === 0) {
          showToast('已达最末级或暂无更多子支。');
          return;
        }
        let addedCount = 0;
        setNodes((prev) => {
          const existingIds = new Set(prev.map((n) => n.id));
          const existingLatinsUnderParent = new Set(
            prev
              .filter((n) => n.parentId === parentNode.id)
              .map((n) => n.nameLatin.toLowerCase())
          );
          const fresh = children.filter(
            (c) =>
              !existingIds.has(c.id) &&
              !existingLatinsUnderParent.has(c.nameLatin.toLowerCase())
          );
          addedCount = fresh.length;
          return fresh.length > 0 ? [...prev, ...fresh] : prev;
        });

        setSelectedId(parentNode.id);
        showToast(
          addedCount > 0
            ? `已载入 ${addedCount} 个子支 (${engine.toUpperCase()})`
            : '全量子支已在当前栏位中。'
        );
      } catch {
        showToast('连接超时，已保持本地图谱。');
      } finally {
        setExpandingId(null);
      }
    },
    [expandingId, showToast]
  );

  const handleRandomObscure = useCallback(() => {
    const candidates = nodes.filter(
      (n) =>
        n.rank === 'species' &&
        n.id !== selectedId &&
        (n.isObscure || (n.obscurityScore || 0) >= 3)
    );
    if (candidates.length === 0) return;
    // Prefer unvisited obscure species first!
    const unvisited = candidates.filter((c) => !exploredIds.has(c.id));
    const pool = unvisited.length > 0 ? unvisited : candidates;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    handleSelectNode(pick);
    showToast(`偶遇：${pick.nameZh.split('（')[0]}`);
  }, [nodes, selectedId, exploredIds, handleSelectNode, showToast]);

  const handleToggleBookmark = useCallback(
    (node: TaxonNode) => {
      setBookmarks((prev) => {
        const exists = prev.some((b) => b.taxonId === node.id);
        if (exists) {
          showToast('已移出标本夹。');
          return prev.filter((b) => b.taxonId !== node.id);
        }
        const phylum = getAncestorPhylum(node.id, index.byId);
        showToast('已收入标本夹。');
        return [
          {
            taxonId: node.id,
            nameZh: node.nameZh,
            nameLatin: node.nameLatin,
            rank: node.rank,
            phylumId: phylum?.id,
            phylumZh: phylum?.nameZh,
            note: '',
            savedAt: Date.now(),
            snapshotNode: node.source !== 'curated' ? node : undefined,
          },
          ...prev,
        ];
      });
    },
    [index.byId, showToast]
  );

  // Global Keyboard Shortcuts (Ctrl+K / R / Esc)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.isContentEditable;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setDiscoveryOpen((v) => !v);
        return;
      }
      if (e.key === 'Escape') {
        setDiscoveryOpen(false);
        setCabinetOpen(false);
        setSettingsOpen(false);
        return;
      }
      if (!isTyping && e.key.toLowerCase() === 'r' && !e.ctrlKey && !e.metaKey) {
        handleRandomObscure();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleRandomObscure]);

  const selectedNode =
    index.byId.get(selectedId) || index.byId.get('sp-euplectella-aspergillum')!;

  const litPhylaCount = useMemo(
    () => ALL_PHYLA_IDS.filter((id) => exploredIds.has(id)).length,
    [exploredIds]
  );

  const isBookmarked = useMemo(
    () => bookmarks.some((b) => b.taxonId === selectedNode.id),
    [bookmarks, selectedNode.id]
  );

  const hasActiveFilter = Boolean(activeTag || depthFilter || obscureOnly);

  return (
    <div className="relative h-[100dvh] w-full flex flex-col overflow-hidden bg-[var(--dna-bg)] text-[var(--dna-ink)]">
      {/* Bottom-Layer Single Unbroken Sparse Orthogonal Grid Watermark */}
      <div className="dna-grid-layer" />

      {/* 2px Signature Horizon Hairline */}
      <div className="dna-horizon-bar relative z-20 shrink-0" />

      {/* Slim 48px Architectural Topbar */}
      <header className="relative z-20 h-12 px-4 bg-[var(--dna-surface)] border-b border-[var(--dna-border-solid)] flex items-center justify-between gap-3 shrink-0">
        {/* Brand Identity */}
        <div className="flex items-baseline gap-2.5 shrink-0">
          <h1 className="dna-headline text-base tracking-tight text-[var(--dna-ink)]">
            沧溟
          </h1>
          <span className="hidden sm:inline dna-latin text-sm text-[var(--dna-muted)]">
            Pelagia Archive
          </span>
        </div>

        {/* Center Primary View & Rank Controls (Two-Char Nav Labels) */}
        <nav className="flex items-center gap-2 overflow-x-auto">
          {/* View Mode Switcher: 分栏 / 树网 */}
          <div className="dna-frame dna-cut-xs">
            <div className="dna-frame-inner dna-cut-xs flex items-center text-xs">
              <button
                onClick={() => setViewMode('columns')}
                className={`px-2.5 py-1 inline-flex items-center gap-1.5 cursor-pointer dna-shutter ${
                  viewMode === 'columns'
                    ? 'bg-[var(--dna-accent)] text-[var(--dna-on-accent)] font-semibold'
                    : 'text-[var(--dna-ink)] hover:bg-[var(--dna-surface-2)]'
                }`}
              >
                <Columns3 strokeWidth={1.5} className="w-3.5 h-3.5" />
                <span>分栏</span>
              </button>
              <button
                onClick={() => setViewMode('tree')}
                className={`px-2.5 py-1 inline-flex items-center gap-1.5 cursor-pointer dna-shutter ${
                  viewMode === 'tree'
                    ? 'bg-[var(--dna-accent)] text-[var(--dna-on-accent)] font-semibold'
                    : 'text-[var(--dna-ink)] hover:bg-[var(--dna-surface-2)]'
                }`}
              >
                <GitFork strokeWidth={1.5} className="w-3.5 h-3.5" />
                <span>树网</span>
              </button>
            </div>
          </div>

          {/* 7-Rank Standard vs Intermediate Sub-Ranks Toggle */}
          <div className="hidden md:block dna-frame dna-cut-xs">
            <button
              onClick={() => setStrictSevenRanks((v) => !v)}
              className={`dna-frame-inner dna-cut-xs px-2.5 py-1 text-xs inline-flex items-center gap-1.5 cursor-pointer ${
                strictSevenRanks
                  ? '!bg-[var(--dna-ink)] !text-[var(--dna-surface)] font-medium'
                  : 'hover:!bg-[var(--dna-surface-2)]'
              }`}
              title="切换是否显示亚门、亚纲等关键演化中间阶元"
            >
              <Layers strokeWidth={1.5} className="w-3.5 h-3.5" />
              <span>{strictSevenRanks ? '标准七级' : '含亚阶元'}</span>
            </button>
          </div>

          {/* Random Cold-Species Blind-Box (偶遇) */}
          <div className="dna-frame dna-cut-xs">
            <button
              onClick={handleRandomObscure}
              className="dna-frame-inner dna-cut-xs px-2.5 py-1 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer hover:!bg-[var(--dna-accent)] hover:!text-[var(--dna-on-accent)]"
              title="随机偶遇冷门奇珍海洋生物 (快捷键 R)"
            >
              <Dices strokeWidth={1.5} className="w-3.5 h-3.5" />
              <span>偶遇</span>
            </button>
          </div>

          {/* Active Filter Indicator Chip */}
          {hasActiveFilter && (
            <button
              onClick={() => setDiscoveryOpen(true)}
              className="px-2 py-1 text-xs dna-mono bg-[var(--dna-accent)] text-[var(--dna-on-accent)] dna-cut-xs cursor-pointer"
            >
              {activeTag
                ? NOVELTY_TAG_META[activeTag].label.slice(0, 4)
                : depthFilter
                ? `${depthFilter[0]}M+`
                : '冷门'}
              ×
            </button>
          )}
        </nav>

        {/* Right Actions: 门类 / 标本 / Sharp 1.5px Search & Settings Icons */}
        <div className="flex items-center gap-1.5 shrink-0">
          <div className="hidden sm:block dna-frame dna-cut-xs">
            <button
              onClick={() => {
                setCabinetTab('phyla');
                setCabinetOpen(true);
              }}
              className="dna-frame-inner dna-cut-xs px-2.5 py-1 text-xs inline-flex items-center gap-1.5 cursor-pointer hover:!bg-[var(--dna-surface-2)]"
            >
              <span>门类</span>
              <span className="dna-mono text-[11px] text-[var(--dna-accent-text)] font-semibold">
                {litPhylaCount}/{ALL_PHYLA_IDS.length}
              </span>
            </button>
          </div>

          <div className="dna-frame dna-cut-xs">
            <button
              onClick={() => {
                setCabinetTab('bookmarks');
                setCabinetOpen(true);
              }}
              className="dna-frame-inner dna-cut-xs px-2 py-1 text-xs inline-flex items-center gap-1 cursor-pointer hover:!bg-[var(--dna-surface-2)]"
            >
              <Bookmark strokeWidth={1.5} className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">标本</span>
              <span className="dna-mono text-[11px]">{bookmarks.length}</span>
            </button>
          </div>

          {/* 1.5px Sharp Icon Button for Command/Search Palette (No literal ⌘K pill) */}
          <div className="dna-frame dna-cut-xs">
            <button
              onClick={() => setDiscoveryOpen(true)}
              className="dna-frame-inner dna-cut-xs p-1.5 cursor-pointer hover:!bg-[var(--dna-surface-2)]"
              aria-label="检索与筛选"
              title="全局检索与专题筛选 (Ctrl+K)"
            >
              <Search strokeWidth={1.5} className="w-4 h-4" />
            </button>
          </div>

          <div className="dna-frame dna-cut-xs">
            <button
              onClick={() => setSettingsOpen(true)}
              className="dna-frame-inner dna-cut-xs p-1.5 cursor-pointer hover:!bg-[var(--dna-surface-2)]"
              aria-label="网络与模型设置"
              title="国内直连与博物解读设置"
            >
              <SlidersHorizontal strokeWidth={1.5} className="w-4 h-4" />
            </button>
          </div>

          {/* Mobile Inspector Toggle */}
          <div className="lg:hidden dna-frame dna-cut-xs">
            <button
              onClick={() => setMobileInspectorOpen(true)}
              className="dna-frame-inner dna-cut-xs p-1.5 cursor-pointer hover:!bg-[var(--dna-surface-2)]"
              aria-label="展开物种详情"
            >
              <PanelRightOpen strokeWidth={1.5} className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Workspace Stage + Right 380px Fluid Specimen Inspector */}
      <div className="relative z-10 flex-1 flex min-h-0 overflow-hidden">
        <main className="flex-1 min-w-0 h-full overflow-hidden">
          {viewMode === 'columns' ? (
            <ColumnExplorerView
              index={index}
              selectedId={selectedNode.id}
              strictSevenRanks={strictSevenRanks}
              activeTag={activeTag}
              depthFilter={depthFilter}
              obscureOnly={obscureOnly}
              exploredIds={exploredIds}
              ecologicalLinks={ECOLOGICAL_LINKS}
              expandingId={expandingId}
              onSelectNode={handleSelectNode}
              onExpandRemote={handleExpandRemote}
            />
          ) : (
            <SwimlaneTreeView
              index={index}
              selectedId={selectedNode.id}
              strictSevenRanks={strictSevenRanks}
              activeTag={activeTag}
              depthFilter={depthFilter}
              obscureOnly={obscureOnly}
              ecologicalLinks={ECOLOGICAL_LINKS}
              expandingId={expandingId}
              onSelectNode={handleSelectNode}
              onExpandRemote={handleExpandRemote}
            />
          )}
        </main>

        {/* Desktop Right Inspector Drawer */}
        <div className="hidden lg:block w-[376px] xl:w-[404px] shrink-0 h-full dna-fluid">
          <SpecimenInspector
            node={selectedNode}
            index={index}
            ecologicalLinks={ECOLOGICAL_LINKS}
            isBookmarked={isBookmarked}
            aiConfig={aiConfig}
            expandingId={expandingId}
            onToggleBookmark={handleToggleBookmark}
            onSelectNodeId={handleSelectNodeId}
            onExpandRemote={handleExpandRemote}
            onOpenSettings={() => setSettingsOpen(true)}
          />
        </div>
      </div>

      {/* Mobile / Tablet Slide-Over Inspector Drawer */}
      {mobileInspectorOpen && (
        <div
          onClick={() => setMobileInspectorOpen(false)}
          className="lg:hidden fixed inset-0 z-40 bg-[#241D15]/55 flex justify-end"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[390px] h-full dna-fluid"
          >
            <SpecimenInspector
              node={selectedNode}
              index={index}
              ecologicalLinks={ECOLOGICAL_LINKS}
              isBookmarked={isBookmarked}
              aiConfig={aiConfig}
              expandingId={expandingId}
              onToggleBookmark={handleToggleBookmark}
              onSelectNodeId={handleSelectNodeId}
              onExpandRemote={handleExpandRemote}
              onOpenSettings={() => setSettingsOpen(true)}
              onCloseMobile={() => setMobileInspectorOpen(false)}
            />
          </div>
        </div>
      )}

      {/* Command & Cold-Species Discovery Palette (Ctrl+K) */}
      <DiscoveryModal
        open={discoveryOpen}
        index={index}
        activeTag={activeTag}
        depthFilter={depthFilter}
        obscureOnly={obscureOnly}
        onClose={() => setDiscoveryOpen(false)}
        onSelectNode={handleSelectNode}
        onSetActiveTag={setActiveTag}
        onSetDepthFilter={setDepthFilter}
        onSetObscureOnly={setObscureOnly}
        onRandomObscure={handleRandomObscure}
        onImportRemoteSpecies={(newNode) => {
          setNodes((prev) =>
            prev.some((n) => n.id === newNode.id) ? prev : [...prev, newNode]
          );
          handleSelectNode(newNode);
        }}
      />

      {/* Phyla Progress & Specimen Bookmark Cabinet */}
      <CabinetModal
        open={cabinetOpen}
        tab={cabinetTab}
        index={index}
        allPhylaIds={ALL_PHYLA_IDS}
        exploredIds={exploredIds}
        bookmarks={bookmarks}
        onChangeTab={setCabinetTab}
        onClose={() => setCabinetOpen(false)}
        onSelectNodeId={handleSelectNodeId}
        onUpdateBookmarkNote={(taxonId, note) => {
          setBookmarks((prev) =>
            prev.map((b) => (b.taxonId === taxonId ? { ...b, note } : b))
          );
        }}
        onRemoveBookmark={(taxonId) => {
          setBookmarks((prev) => prev.filter((b) => b.taxonId !== taxonId));
        }}
        onImportArchive={(data) => {
          if (Array.isArray(data.bookmarks)) {
            setBookmarks(data.bookmarks);
          }
          if (Array.isArray(data.exploredIds)) {
            setExploredIds(new Set(data.exploredIds));
          }
          showToast('标本档案已导入。');
        }}
      />

      {/* Domestic Direct-Connect & AI Monograph Settings */}
      <SettingsModal
        open={settingsOpen}
        config={aiConfig}
        onChange={setAiConfig}
        onClose={() => setSettingsOpen(false)}
      />

      {/* Terse Matte Toast */}
      {toastMsg && (
        <div className="fixed bottom-4 right-4 z-50 dna-frame dna-cut-sm pointer-events-none">
          <div className="dna-frame-inner dna-cut-sm px-3.5 py-2 text-xs font-medium !bg-[var(--dna-anchor-bg)] !text-[var(--dna-anchor-ink)]">
            {toastMsg}
          </div>
        </div>
      )}
    </div>
  );
};
