import React, { useRef } from 'react';
import { Download, Trash2, Upload, X } from 'lucide-react';
import { SpecimenBookmark, TaxonNode } from '../types/taxonomy';
import { TaxonomyIndex } from '../utils/taxonomyHelpers';

interface CabinetModalProps {
  open: boolean;
  tab: 'phyla' | 'bookmarks';
  index: TaxonomyIndex;
  allPhylaIds: string[];
  exploredIds: Set<string>;
  bookmarks: SpecimenBookmark[];
  onChangeTab: (tab: 'phyla' | 'bookmarks') => void;
  onClose: () => void;
  onSelectNodeId: (id: string, snapshot?: TaxonNode) => void;
  onUpdateBookmarkNote: (taxonId: string, note: string) => void;
  onRemoveBookmark: (taxonId: string) => void;
  onImportArchive: (data: { bookmarks?: SpecimenBookmark[]; exploredIds?: string[] }) => void;
}

export const CabinetModal: React.FC<CabinetModalProps> = ({
  open,
  tab,
  index,
  allPhylaIds,
  exploredIds,
  bookmarks,
  onChangeTab,
  onClose,
  onSelectNodeId,
  onUpdateBookmarkNote,
  onRemoveBookmark,
  onImportArchive,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!open) return null;

  const phylaNodes = allPhylaIds
    .map((id) => index.byId.get(id))
    .filter((n): n is TaxonNode => Boolean(n));

  const litPhylaCount = phylaNodes.filter((p) => exploredIds.has(p.id)).length;

  const handleExportJson = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      exploredIds: Array.from(exploredIds),
      bookmarks,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pelagia-specimens-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        onImportArchive(parsed);
      } catch {
        // Ignore invalid JSON
      }
    };
    reader.readAsText(file);
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-[#241D15]/60 flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-3xl dna-frame dna-cut-lg"
      >
        <div className="dna-frame-inner dna-cut-lg overflow-hidden flex flex-col max-h-[82vh]">
          <div className="dna-horizon-bar" />

          {/* Header & Two-Char Tabs */}
          <div className="px-5 py-3.5 bg-[var(--dna-surface-2)] border-b border-[var(--dna-border-solid)] flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button
                onClick={() => onChangeTab('phyla')}
                className={`px-3 py-1 text-xs font-semibold dna-cut-xs cursor-pointer dna-shutter ${
                  tab === 'phyla'
                    ? 'bg-[var(--dna-accent)] text-[var(--dna-on-accent)]'
                    : 'bg-[var(--dna-surface)] text-[var(--dna-ink)]'
                }`}
              >
                门类 ({litPhylaCount}/{phylaNodes.length})
              </button>
              <button
                onClick={() => onChangeTab('bookmarks')}
                className={`px-3 py-1 text-xs font-semibold dna-cut-xs cursor-pointer dna-shutter ${
                  tab === 'bookmarks'
                    ? 'bg-[var(--dna-accent)] text-[var(--dna-on-accent)]'
                    : 'bg-[var(--dna-surface)] text-[var(--dna-ink)]'
                }`}
              >
                标本 ({bookmarks.length})
              </button>
            </div>

            <div className="flex items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json"
                onChange={handleFileChange}
                className="hidden"
              />
              <div className="dna-frame dna-cut-xs">
                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="dna-frame-inner dna-cut-xs px-2.5 py-1 text-xs inline-flex items-center gap-1 cursor-pointer hover:!bg-[var(--dna-surface-2)]"
                >
                  <Upload strokeWidth={1.5} className="w-3.5 h-3.5" />
                  <span>导入</span>
                </button>
              </div>
              <div className="dna-frame dna-cut-xs">
                <button
                  onClick={handleExportJson}
                  className="dna-frame-inner dna-cut-xs px-2.5 py-1 text-xs inline-flex items-center gap-1 cursor-pointer hover:!bg-[var(--dna-surface-2)]"
                >
                  <Download strokeWidth={1.5} className="w-3.5 h-3.5" />
                  <span>导出</span>
                </button>
              </div>
              <button
                onClick={onClose}
                className="p-1 text-[var(--dna-muted)] hover:text-[var(--dna-ink)] cursor-pointer"
                aria-label="关闭"
              >
                <X strokeWidth={1.5} className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Content */}
          <div className="flex-1 overflow-y-auto p-5">
            {tab === 'phyla' ? (
              <div className="space-y-4">
                <div className="flex items-baseline justify-between">
                  <div>
                    <div className="dna-eyebrow text-[var(--dna-muted)]">
                      PHYLA EXPLORATION MATRIX
                    </div>
                    <h3 className="dna-headline text-lg mt-0.5">
                      海洋全门类点亮图谱（共 {phylaNodes.length} 门）
                    </h3>
                  </div>
                  <span className="dna-mono text-sm font-semibold text-[var(--dna-accent-text)]">
                    {Math.round((litPhylaCount / Math.max(1, phylaNodes.length)) * 100)}% 已点亮
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
                  {phylaNodes.map((phylum, idx) => {
                    const lit = exploredIds.has(phylum.id);
                    const kingdom = phylum.parentId
                      ? index.byId.get(phylum.parentId)
                      : undefined;
                    return (
                      <div
                        key={phylum.id}
                        className={`dna-cut-sm ${
                          lit ? 'dna-frame-active' : 'dna-frame'
                        }`}
                      >
                        <button
                          onClick={() => {
                            onSelectNodeId(phylum.id);
                            onClose();
                          }}
                          className={`dna-frame-inner dna-cut-sm p-3 text-left cursor-pointer space-y-1 ${
                            lit
                              ? '!bg-[var(--dna-surface-2)]'
                              : 'hover:!bg-[var(--dna-surface-2)]/50'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 text-[11px] dna-mono">
                            <span className="text-[var(--dna-muted)]">
                              {String(idx + 1).padStart(2, '0')} · {kingdom?.nameZh || '海洋'}
                            </span>
                            <span
                              className={
                                lit
                                  ? 'text-[var(--dna-accent-text)] font-bold'
                                  : 'text-[var(--dna-muted)]'
                              }
                            >
                              {lit ? '● 已点亮' : '○ 未探索'}
                            </span>
                          </div>
                          <div className="text-xs font-bold text-[var(--dna-ink)] truncate">
                            {phylum.nameZh}
                          </div>
                          <div className="text-xs dna-latin text-[var(--dna-muted)] truncate">
                            {phylum.nameLatin}
                          </div>
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                {bookmarks.length === 0 ? (
                  <div className="py-12 text-center text-xs text-[var(--dna-muted)]">
                    标本夹为空。在右侧详情点击「收藏」添加。
                  </div>
                ) : (
                  bookmarks.map((bm) => (
                    <div key={bm.taxonId} className="dna-frame dna-cut-sm">
                      <div className="dna-frame-inner dna-cut-sm p-3.5 space-y-2">
                        <div className="flex items-center justify-between gap-3">
                          <button
                            onClick={() => {
                              onSelectNodeId(bm.taxonId, bm.snapshotNode);
                              onClose();
                            }}
                            className="text-left cursor-pointer group"
                          >
                            <span className="text-sm font-bold text-[var(--dna-ink)] group-hover:text-[var(--dna-accent-text)]">
                              {bm.nameZh}
                            </span>
                            <span className="ml-2 text-xs dna-latin text-[var(--dna-muted)]">
                              {bm.nameLatin}
                            </span>
                            {bm.phylumZh && (
                              <span className="ml-2 text-[11px] dna-mono text-[var(--dna-muted)]">
                                [{bm.phylumZh.split('（')[0]}]
                              </span>
                            )}
                          </button>

                          <button
                            onClick={() => onRemoveBookmark(bm.taxonId)}
                            className="p-1 text-[var(--dna-muted)] hover:text-[var(--dna-danger)] cursor-pointer"
                            aria-label="移除标本"
                          >
                            <Trash2 strokeWidth={1.5} className="w-4 h-4" />
                          </button>
                        </div>

                        <input
                          value={bm.note}
                          onChange={(e) => onUpdateBookmarkNote(bm.taxonId, e.target.value)}
                          placeholder="写一句观察随笔..."
                          className="w-full px-2.5 py-1.5 text-xs bg-[var(--dna-bg)] border border-[var(--dna-border-solid)] text-[var(--dna-ink)] placeholder:text-[var(--dna-muted)] focus:outline-none focus:border-[var(--dna-accent)]"
                        />
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
