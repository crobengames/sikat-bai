import { useEffect } from 'react';
import { CheckCircle2, Code2, Lock, Radio, ShieldCheck, Sparkles, X } from 'lucide-react';
import { PLATFORMS, PLATFORM_MAP } from '../constants/platforms';
import type { PlatformId, SyncMode } from '../types/video';
import { formatRelativeDate } from '../utils/format';
import { PlatformIcon } from './PlatformIcon';

export type InfoModalMode = 'about' | 'status' | null;

interface InfoModalProps {
  mode: InfoModalMode;
  onClose: () => void;
  updatedAt?: string | null;
  syncMode?: SyncMode | null;
  filteredOutCount?: number;
  activeConnectors?: PlatformId[];
}

const SYNC_MODE_DESCRIPTIONS: Record<SyncMode, string> = {
  multi_platform: 'Multi-Platform Cebuano Sync',
  youtube_hybrid: 'YouTube Search + Cebuano Watchlist',
  youtube_api: 'YouTube Data API v3',
  rss_fallback: 'Keyless YouTube RSS Fallback',
  tiktok_apify: 'TikTok Cebuano Sync (Apify)',
  facebook_apify: 'Facebook Reels Cebuano Sync (Apify)',
  curated_only: 'Curated Links Only',
  sample: 'Sample Demo Data',
};

function formatSyncDescription(syncMode: SyncMode, activeConnectors?: PlatformId[]): string {
  if (syncMode === 'multi_platform' && activeConnectors && activeConnectors.length >= 2) {
    return `${activeConnectors.map((id) => PLATFORM_MAP[id]?.name ?? id).join(' + ')} Sync`;
  }
  return SYNC_MODE_DESCRIPTIONS[syncMode];
}

const BRAND_SWATCHES = [
  { hex: '#3771c8', label: 'Brand Blue — Primary Brand, Trending & CTAs' },
  { hex: '#00aa00', label: 'Brand Green — Rising & Upvotes' },
  { hex: '#ff6600', label: 'Brand Orange — Language Filters & Accents' },
  { hex: '#434343', label: 'Brand Charcoal — Borders & Surfaces' },
];

export function InfoModal({
  mode,
  onClose,
  updatedAt,
  syncMode,
  filteredOutCount = 0,
  activeConnectors,
}: InfoModalProps) {
  useEffect(() => {
    if (!mode) {
      return;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mode, onClose]);

  if (!mode) {
    return null;
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="info-modal-title"
      onClick={onClose}
    >
      <div
        className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-light-border bg-light-card p-6 shadow-2xl dark:border-brand-charcoal dark:bg-dark-card"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-2">
            {mode === 'about' ? (
              <Code2 className="h-5 w-5 text-brand-blue" aria-hidden="true" />
            ) : (
              <Radio className="h-5 w-5 text-brand-green" aria-hidden="true" />
            )}
            <h2
              id="info-modal-title"
              className="text-lg font-bold text-[#1f1f1f] dark:text-[#f5f5f5]"
            >
              {mode === 'about'
                ? 'About sikat-bai'
                : 'Feed Status & Platform Coverage'}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-[#666666] hover:bg-light-border hover:text-brand-charcoal dark:text-[#b3b3b3] dark:hover:bg-dark-elevated dark:hover:text-[#f5f5f5]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {mode === 'about' ? (
          <div className="mt-4 space-y-4 text-sm leading-relaxed text-brand-charcoal dark:text-[#d4d4d4]">
            <p>
              <strong>sikat-bai</strong> is an open-source,{' '}
              <strong>99.9% vibe-coded experiment</strong> maintained by a
              non-developer. Every change and prompt is logged publicly in{' '}
              <code className="rounded bg-black/10 px-1.5 py-0.5 text-xs dark:bg-white/10">
                PROMPT_LOG.md
              </code>
              .
            </p>
            <p>
              It runs at <strong>$0 operational cost</strong> on GitHub Pages
              using Vite, React, TypeScript, Tailwind CSS, and static JSON.
              YouTube Shorts syncs automatically every 6 hours (5 AM, 11 AM,
              5 PM, 11 PM PHT, best-effort via GitHub Actions), TikTok refreshes
              every ~36 hours, and Facebook Reels refreshes every ~3 days.
            </p>

            <div className="space-y-2 pt-1">
              <p className="text-xs font-semibold tracking-wide text-[#666666] uppercase dark:text-[#b3b3b3]">
                Brand Palette
              </p>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {BRAND_SWATCHES.map((swatch) => (
                  <div
                    key={swatch.hex}
                    className="flex items-center gap-2.5 rounded-xl border border-light-border bg-light-canvas p-2 text-xs dark:border-brand-charcoal dark:bg-dark-canvas"
                  >
                    <span
                      className="h-5 w-5 shrink-0 rounded-md border border-black/10"
                      style={{ backgroundColor: swatch.hex }}
                    />
                    <span className="truncate">{swatch.label}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <div className="mt-4 space-y-4 text-sm leading-relaxed text-brand-charcoal dark:text-[#d4d4d4]">
            <p>
              To avoid spam, self-promotion, and broken links,{' '}
              <strong>sikat-bai</strong> relies on automated discovery rather
              than open public submission forms.
            </p>

            {(updatedAt || syncMode || filteredOutCount > 0) && (
              <div className="flex flex-wrap items-center gap-2 rounded-xl border border-brand-green/30 bg-brand-green/10 p-3 text-xs">
                <ShieldCheck
                  className="h-4 w-4 shrink-0 text-brand-green dark:text-brand-green-tint"
                  aria-hidden="true"
                />
                <div className="space-y-0.5">
                  <p className="font-semibold text-[#1f1f1f] dark:text-[#f5f5f5]">
                    {syncMode ? formatSyncDescription(syncMode, activeConnectors) : 'Automated Sync'}
                    {updatedAt ? ` • Updated ${formatRelativeDate(updatedAt)}` : ''}
                  </p>
                  <p className="text-[#666666] dark:text-[#b3b3b3]">
                    Quality filters enforce minimum views, freshness, creator
                    diversity, and a gambling/scam keyword blocklist
                    {filteredOutCount > 0
                      ? ` (${filteredOutCount} low-quality or blocked items filtered on last sync)`
                      : ''}
                    . Scheduled GitHub Actions runs are best-effort and may
                    start a few minutes after the target hour.
                  </p>
                </div>
              </div>
            )}

            <div className="space-y-2">
              <p className="text-xs font-semibold tracking-wide text-[#666666] uppercase dark:text-[#b3b3b3]">
                Platform Sync Status
              </p>
              <div className="space-y-2">
                {PLATFORMS.map((platform) => {
                  const isActive = activeConnectors
                    ? activeConnectors.includes(platform.id)
                    : platform.autoSyncStatus === 'active';
                  const isOptional = !isActive && platform.autoSyncStatus === 'optional';
                  return (
                    <div
                      key={platform.id}
                      className="flex items-start justify-between gap-3 rounded-xl border border-light-border bg-light-canvas p-3 text-xs dark:border-brand-charcoal dark:bg-dark-canvas"
                    >
                      <div className="flex items-start gap-2.5">
                        <div className="mt-0.5 rounded-lg bg-black/5 p-1.5 text-brand-charcoal dark:bg-white/10 dark:text-[#f5f5f5]">
                          <PlatformIcon platform={platform.id} className="h-4 w-4" />
                        </div>
                        <div>
                          <p className="font-semibold text-[#1f1f1f] dark:text-[#f5f5f5]">
                            {platform.name}
                          </p>
                          <p className="mt-0.5 text-[#666666] dark:text-[#b3b3b3]">
                            {platform.syncNote}
                          </p>
                        </div>
                      </div>
                      <span
                        className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                          isActive
                            ? 'bg-brand-green/15 text-brand-green dark:bg-brand-green/25 dark:text-brand-green-tint'
                            : isOptional
                              ? 'bg-brand-orange/15 text-brand-orange dark:bg-brand-orange/25 dark:text-brand-orange-tint'
                              : 'bg-black/5 text-[#666666] dark:bg-white/10 dark:text-[#b3b3b3]'
                        }`}
                      >
                        {isActive ? (
                          <>
                            <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                            <span>Live Auto-Sync</span>
                          </>
                        ) : isOptional ? (
                          <>
                            <Sparkles className="h-3 w-3" aria-hidden="true" />
                            <span>Optional Setup</span>
                          </>
                        ) : (
                          <>
                            <Lock className="h-3 w-3" aria-hidden="true" />
                            <span>API Restricted</span>
                          </>
                        )}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        <div className="mt-6 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-brand-orange px-4 py-2 text-xs font-semibold text-white transition hover:bg-brand-orange-hover"
          >
            Got it
          </button>
        </div>
      </div>
    </div>
  );
}
