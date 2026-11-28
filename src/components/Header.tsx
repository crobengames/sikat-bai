import { Flame, Info, Moon, Radio, Search, Sun, X } from 'lucide-react';
import type { ThemeMode } from '../hooks/useTheme';

interface HeaderProps {
  query: string;
  onQueryChange: (value: string) => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  onOpenAbout: () => void;
  onOpenStatus: () => void;
}

export function Header({
  query,
  onQueryChange,
  theme,
  onToggleTheme,
  onOpenAbout,
  onOpenStatus,
}: HeaderProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-light-border bg-light-card/90 backdrop-blur-md dark:border-brand-charcoal dark:bg-dark-canvas/90">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-blue text-white shadow-sm">
            <Flame className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-lg font-extrabold tracking-tight text-[#1f1f1f] dark:text-[#f5f5f5]">
                sikat-bai
              </span>
              <span className="rounded-full bg-brand-blue/15 px-2 py-0.5 text-[11px] font-semibold text-brand-blue dark:text-brand-blue-tint">
                BETA
              </span>
            </div>
            <p className="text-xs text-[#666666] dark:text-[#b3b3b3]">
              Trending short-form videos • Cebuano-first
            </p>
          </div>
        </div>

        <div className="order-3 w-full sm:order-2 sm:max-w-md sm:flex-1">
          <label htmlFor="video-search" className="sr-only">
            Search trending videos, creators, or hashtags
          </label>
          <div className="relative">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#666666] dark:text-[#b3b3b3]"
              aria-hidden="true"
            />
            <input
              id="video-search"
              type="search"
              value={query}
              onChange={(event) => onQueryChange(event.target.value)}
              placeholder="Search titles, @creators, or #hashtags..."
              className="w-full rounded-xl border border-light-border bg-light-canvas py-2 pr-9 pl-9 text-sm text-brand-charcoal placeholder:text-[#666666] focus:border-brand-orange focus:outline-none dark:border-brand-charcoal dark:bg-dark-card dark:text-[#f5f5f5] dark:placeholder:text-[#b3b3b3]"
            />
            {query && (
              <button
                type="button"
                onClick={() => onQueryChange('')}
                aria-label="Clear search"
                className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-md p-1 text-[#666666] hover:bg-light-border hover:text-brand-charcoal dark:text-[#b3b3b3] dark:hover:bg-dark-elevated dark:hover:text-[#f5f5f5]"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        <div className="order-2 flex items-center gap-2 sm:order-3">
          <button
            type="button"
            onClick={onOpenAbout}
            className="inline-flex items-center gap-1.5 rounded-xl border border-light-border bg-light-canvas px-3 py-2 text-xs font-medium text-brand-charcoal transition hover:border-brand-orange hover:text-brand-orange dark:border-brand-charcoal dark:bg-dark-card dark:text-[#f5f5f5] dark:hover:border-brand-orange-tint dark:hover:text-brand-orange-tint"
          >
            <Info className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden md:inline">About</span>
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label="Toggle color theme"
            title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            className="inline-flex items-center justify-center rounded-xl border border-light-border bg-light-canvas p-2 text-brand-charcoal transition hover:border-brand-orange hover:text-brand-orange dark:border-brand-charcoal dark:bg-dark-card dark:text-[#f5f5f5] dark:hover:border-brand-orange-tint dark:hover:text-brand-orange-tint"
          >
            {theme === 'dark' ? (
              <Sun className="h-4 w-4 text-brand-orange-tint" aria-hidden="true" />
            ) : (
              <Moon className="h-4 w-4 text-brand-blue" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            onClick={onOpenStatus}
            className="inline-flex items-center gap-1.5 rounded-xl bg-brand-blue px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-brand-blue-hover"
          >
            <Radio className="h-4 w-4" aria-hidden="true" />
            <span>Feed Status</span>
          </button>
        </div>
      </div>
    </header>
  );
}
