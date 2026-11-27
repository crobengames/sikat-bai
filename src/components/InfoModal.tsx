import { useEffect } from 'react';
import { Code2, GitPullRequest, X } from 'lucide-react';

export type InfoModalMode = 'about' | 'submit' | null;

interface InfoModalProps {
  mode: InfoModalMode;
  onClose: () => void;
}

const BRAND_SWATCHES = [
  { hex: '#3771c8', label: 'Brand Blue — Primary Brand, Trending & CTAs' },
  { hex: '#00aa00', label: 'Brand Green — Rising & Upvotes' },
  { hex: '#ff6600', label: 'Brand Orange — Language Filters & Accents' },
  { hex: '#434343', label: 'Brand Charcoal — Borders & Surfaces' },
];

export function InfoModal({ mode, onClose }: InfoModalProps) {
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
        className="w-full max-w-lg rounded-2xl border border-light-border bg-light-card p-6 shadow-2xl dark:border-brand-charcoal dark:bg-dark-card"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-2">
            {mode === 'about' ? (
              <Code2 className="h-5 w-5 text-brand-blue" aria-hidden="true" />
            ) : (
              <GitPullRequest className="h-5 w-5 text-brand-green" aria-hidden="true" />
            )}
            <h2
              id="info-modal-title"
              className="text-lg font-bold text-[#1f1f1f] dark:text-[#f5f5f5]"
            >
              {mode === 'about'
                ? 'About sikat-bai'
                : 'Submit a Trending Video'}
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
              It runs at <strong>$0 hosting cost</strong> using Vite, React,
              TypeScript, Tailwind CSS, and static JSON data files (with
              automated YouTube Shorts syncing and GitHub-based community
              submissions coming in Phases 2 &amp; 3).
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
              To keep <strong>sikat-bai</strong> 100% free with zero backend
              databases, community video submissions work through{' '}
              <strong>GitHub Issues &amp; Pull Requests</strong> (coming in Phase 3).
            </p>
            <ol className="list-decimal space-y-2 pl-5 text-xs sm:text-sm">
              <li>
                Copy the video URL from YouTube Shorts, TikTok, Instagram Reels,
                Facebook Reels, X, or Threads.
              </li>
              <li>
                Tag the primary language (default:{' '}
                <code className="rounded bg-black/10 px-1 py-0.5 dark:bg-white/10">
                  ceb
                </code>{' '}
                for Cebuano) and add Bisaya/regional hashtags.
              </li>
              <li>
                Submit via the GitHub Issue template or open a PR updating{' '}
                <code className="rounded bg-black/10 px-1 py-0.5 dark:bg-white/10">
                  public/data/videos.json
                </code>
                .
              </li>
            </ol>
            <p className="rounded-xl border border-brand-orange/30 bg-brand-orange/10 p-3 text-xs text-brand-orange dark:text-brand-orange-tint">
              Currently in <strong>Phase 1</strong>: you are browsing sample
              demo data while the UI and filters are tested.
            </p>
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
