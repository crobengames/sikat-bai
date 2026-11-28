import { ArrowUpDown, Globe, Lock, RotateCcw } from 'lucide-react';
import { PLATFORMS } from '../constants/platforms';
import type { LanguageOption, PlatformId, SortOption, VideoItem } from '../types/video';
import { matchesLanguage } from '../utils/filterVideos';
import { PlatformIcon } from './PlatformIcon';

interface FilterBarProps {
  videos: VideoItem[];
  languages: LanguageOption[];
  selectedLanguage: string;
  onSelectLanguage: (code: string) => void;
  selectedPlatform: PlatformId | 'all';
  onSelectPlatform: (platform: PlatformId | 'all') => void;
  sortBy: SortOption;
  onSelectSort: (sort: SortOption) => void;
  filteredCount: number;
  hasActiveFilters: boolean;
  onResetFilters: () => void;
  onOpenStatus: () => void;
}

const SORT_OPTIONS: Array<{ value: SortOption; label: string }> = [
  { value: 'trending', label: 'Trending Score' },
  { value: 'rising', label: 'Rising Fast' },
  { value: 'newest', label: 'Newest' },
  { value: 'upvoted', label: 'Most Upvoted' },
];

export function FilterBar({
  videos,
  languages,
  selectedLanguage,
  onSelectLanguage,
  selectedPlatform,
  onSelectPlatform,
  sortBy,
  onSelectSort,
  filteredCount,
  hasActiveFilters,
  onResetFilters,
  onOpenStatus,
}: FilterBarProps) {
  const languageScopedVideos = videos.filter((video) =>
    matchesLanguage(video, selectedLanguage),
  );
  const activePlatforms = PLATFORMS.filter((platform) =>
    videos.some((video) => video.platform === platform.id),
  );
  const inactiveCount = PLATFORMS.length - activePlatforms.length;

  return (
    <section
      aria-label="Feed filters"
      className="space-y-3 rounded-2xl border border-light-border bg-light-card p-4 dark:border-brand-charcoal dark:bg-dark-card"
    >
      {/* Language Filter Row */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1.5 pr-1 text-xs font-semibold tracking-wide text-[#666666] uppercase dark:text-[#b3b3b3]">
          <Globe className="h-3.5 w-3.5 text-brand-orange dark:text-brand-orange-tint" aria-hidden="true" />
          Language:
        </span>

        {languages.map((lang) => {
          const count = videos.filter((v) => matchesLanguage(v, lang.code)).length;
          const isActive = selectedLanguage === lang.code;
          return (
            <button
              key={lang.code}
              type="button"
              aria-pressed={isActive}
              onClick={() => onSelectLanguage(lang.code)}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                isActive
                  ? 'bg-brand-orange text-white shadow-sm'
                  : 'border border-light-border bg-light-canvas text-brand-charcoal hover:border-brand-orange hover:text-brand-orange dark:border-brand-charcoal dark:bg-dark-elevated dark:text-[#f5f5f5] dark:hover:border-brand-orange-tint dark:hover:text-brand-orange-tint'
              }`}
            >
              <span>{lang.label}</span>
              <span
                className={`rounded-full px-1.5 py-0.2 text-[11px] ${
                  isActive
                    ? 'bg-white/20 text-white'
                    : 'bg-black/5 text-[#666666] dark:bg-white/10 dark:text-[#b3b3b3]'
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}

        <button
          type="button"
          aria-pressed={selectedLanguage === 'all'}
          onClick={() => onSelectLanguage('all')}
          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition ${
            selectedLanguage === 'all'
              ? 'bg-brand-orange text-white shadow-sm'
              : 'border border-light-border bg-light-canvas text-brand-charcoal hover:border-brand-orange hover:text-brand-orange dark:border-brand-charcoal dark:bg-dark-elevated dark:text-[#f5f5f5] dark:hover:border-brand-orange-tint dark:hover:text-brand-orange-tint'
          }`}
        >
          <span>All Languages</span>
          <span
            className={`rounded-full px-1.5 py-0.2 text-[11px] ${
              selectedLanguage === 'all'
                ? 'bg-white/20 text-white'
                : 'bg-black/5 text-[#666666] dark:bg-white/10 dark:text-[#b3b3b3]'
            }`}
          >
            {videos.length}
          </span>
        </button>
      </div>

      {/* Platform Filter + Sort Row */}
      <div className="flex flex-col gap-3 border-t border-light-border pt-3 lg:flex-row lg:items-center lg:justify-between dark:border-brand-charcoal/70">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            aria-pressed={selectedPlatform === 'all'}
            onClick={() => onSelectPlatform('all')}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
              selectedPlatform === 'all'
                ? 'bg-brand-blue text-white shadow-sm'
                : 'border border-light-border bg-light-canvas text-brand-charcoal hover:border-brand-blue hover:text-brand-blue dark:border-brand-charcoal dark:bg-dark-elevated dark:text-[#f5f5f5] dark:hover:border-brand-blue-tint dark:hover:text-brand-blue-tint'
            }`}
          >
            <span>All Platforms</span>
            <span className="opacity-80">({languageScopedVideos.length})</span>
          </button>

          {activePlatforms.map((platform) => {
            const count = languageScopedVideos.filter(
              (v) => v.platform === platform.id,
            ).length;
            const isActive = selectedPlatform === platform.id;
            return (
              <button
                key={platform.id}
                type="button"
                aria-pressed={isActive}
                onClick={() => onSelectPlatform(platform.id)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-medium transition ${
                  isActive
                    ? 'bg-brand-blue text-white shadow-sm'
                    : 'border border-light-border bg-light-canvas text-brand-charcoal hover:border-brand-blue hover:text-brand-blue dark:border-brand-charcoal dark:bg-dark-elevated dark:text-[#f5f5f5] dark:hover:border-brand-blue-tint dark:hover:text-brand-blue-tint'
                }`}
              >
                <PlatformIcon platform={platform.id} className="h-3.5 w-3.5" />
                <span>{platform.shortName}</span>
                <span className="opacity-75">({count})</span>
              </button>
            );
          })}

          {inactiveCount > 0 && (
            <button
              type="button"
              onClick={onOpenStatus}
              title="See why other platforms are paused"
              className="inline-flex items-center gap-1.5 rounded-xl border border-dashed border-light-border px-2.5 py-1.5 text-xs font-medium text-[#666666] transition hover:border-brand-orange hover:text-brand-orange dark:border-brand-charcoal dark:text-[#b3b3b3] dark:hover:border-brand-orange-tint dark:hover:text-brand-orange-tint"
            >
              <Lock className="h-3 w-3" aria-hidden="true" />
              <span>{inactiveCount} API-restricted</span>
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <label
              htmlFor="sort-select"
              className="inline-flex items-center gap-1 text-xs font-medium text-[#666666] dark:text-[#b3b3b3]"
            >
              <ArrowUpDown className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Sort:</span>
            </label>
            <select
              id="sort-select"
              value={sortBy}
              onChange={(event) => onSelectSort(event.target.value as SortOption)}
              className="rounded-xl border border-light-border bg-light-canvas px-3 py-1.5 text-xs font-semibold text-brand-charcoal focus:border-brand-orange focus:outline-none dark:border-brand-charcoal dark:bg-dark-elevated dark:text-[#f5f5f5]"
            >
              {SORT_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2 text-xs text-[#666666] dark:text-[#b3b3b3]">
            <span>
              Showing <strong className="text-[#1f1f1f] dark:text-[#f5f5f5]">{filteredCount}</strong>{' '}
              {filteredCount === 1 ? 'video' : 'videos'}
            </span>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={onResetFilters}
                className="inline-flex items-center gap-1 rounded-lg px-2 py-1 font-semibold text-brand-orange hover:bg-brand-orange/10 dark:text-brand-orange-tint"
              >
                <RotateCcw className="h-3 w-3" aria-hidden="true" />
                <span>Reset filters</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
