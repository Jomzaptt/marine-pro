import React from 'react';
import { X } from 'lucide-react';
import { AiConfig } from '../types/taxonomy';
import { DOMESTIC_AI_PRESETS } from '../services/aiNaturalist';

interface SettingsModalProps {
  open: boolean;
  config: AiConfig;
  onChange: (next: AiConfig) => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  config,
  onChange,
  onClose,
}) => {
  if (!open) return null;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-[#241D15]/60 flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg dna-frame dna-cut-lg"
      >
        <div className="dna-frame-inner dna-cut-lg overflow-hidden">
          <div className="dna-horizon-bar" />

          <div className="px-5 py-3.5 bg-[var(--dna-surface-2)] border-b border-[var(--dna-border-solid)] flex items-center justify-between">
            <div>
              <div className="dna-eyebrow text-[var(--dna-muted)]">NETWORK & AI MONOGRAPH</div>
              <h3 className="dna-headline text-base mt-0.5">国内直连与博物解读设置</h3>
            </div>
            <button
              onClick={onClose}
              className="p-1 text-[var(--dna-muted)] hover:text-[var(--dna-ink)] cursor-pointer"
              aria-label="关闭"
            >
              <X strokeWidth={1.5} className="w-4 h-4" />
            </button>
          </div>

          <div className="p-5 space-y-4 text-xs">
            {/* 4-Layer Mainland Connectivity Status */}
            <div className="p-3 bg-[var(--dna-bg)] border border-[var(--dna-border-solid)] space-y-1.5">
              <div className="dna-eyebrow text-[var(--dna-accent-text)]">
                DIRECT-CONNECT PIPELINE · 四层网络状态
              </div>
              <div className="grid grid-cols-2 gap-1.5 dna-mono text-[11px]">
                <div>● 本地离线图文库：已就绪</div>
                <div>● WoRMS 海洋分类库：直连启用</div>
                <div>● GBIF 全球分布库：直连启用</div>
                <div>● 边缘图片防裂代理：自动兜底</div>
              </div>
            </div>

            {/* Domestic AI Presets */}
            <div className="space-y-2">
              <div className="dna-eyebrow text-[var(--dna-muted)]">
                一键切换国内直连大模型预设（用于无中文百科的极冷门物种）
              </div>
              <div className="flex flex-wrap gap-1.5">
                {DOMESTIC_AI_PRESETS.map((p) => {
                  const active = config.baseUrl === p.baseUrl;
                  return (
                    <button
                      key={p.id}
                      onClick={() =>
                        onChange({
                          ...config,
                          enabled: true,
                          baseUrl: p.baseUrl,
                          model: p.model,
                        })
                      }
                      className={`px-2.5 py-1 dna-cut-xs border cursor-pointer dna-shutter ${
                        active
                          ? 'bg-[var(--dna-accent)] text-[var(--dna-on-accent)] border-[var(--dna-accent)] font-semibold'
                          : 'bg-[var(--dna-surface)] text-[var(--dna-ink)] border-[var(--dna-border-solid)]'
                      }`}
                    >
                      {p.label.split('（')[0]}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Credentials Form */}
            <div className="space-y-3">
              <div>
                <label className="block dna-mono text-[11px] text-[var(--dna-muted)] mb-1">
                  BASE URL (OpenAI 兼容端点)
                </label>
                <input
                  value={config.baseUrl}
                  onChange={(e) => onChange({ ...config, baseUrl: e.target.value })}
                  placeholder="https://api.deepseek.com/v1"
                  className="w-full px-3 py-1.5 bg-[var(--dna-bg)] border border-[var(--dna-border-solid)] dna-mono text-xs focus:outline-none focus:border-[var(--dna-accent)]"
                />
              </div>

              <div>
                <label className="block dna-mono text-[11px] text-[var(--dna-muted)] mb-1">
                  MODEL
                </label>
                <input
                  value={config.model}
                  onChange={(e) => onChange({ ...config, model: e.target.value })}
                  placeholder="deepseek-chat"
                  className="w-full px-3 py-1.5 bg-[var(--dna-bg)] border border-[var(--dna-border-solid)] dna-mono text-xs focus:outline-none focus:border-[var(--dna-accent)]"
                />
              </div>

              <div>
                <label className="block dna-mono text-[11px] text-[var(--dna-muted)] mb-1">
                  API KEY（仅保存在当前浏览器本地，不上传第三方）
                </label>
                <input
                  type="password"
                  value={config.apiKey}
                  onChange={(e) => onChange({ ...config, apiKey: e.target.value })}
                  placeholder="sk-..."
                  className="w-full px-3 py-1.5 bg-[var(--dna-bg)] border border-[var(--dna-border-solid)] dna-mono text-xs focus:outline-none focus:border-[var(--dna-accent)]"
                />
              </div>
            </div>

            <div className="pt-2 flex justify-end">
              <div className="dna-frame dna-cut-xs">
                <button
                  onClick={onClose}
                  className="dna-frame-inner dna-cut-xs px-4 py-1.5 font-semibold !bg-[var(--dna-accent)] !text-[var(--dna-on-accent)] cursor-pointer"
                >
                  保存
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
