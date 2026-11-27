import { useState } from 'react';
import {
  ArrowBigUp,
  ExternalLink,
  Eye,
  Flame,
  Heart,
  Play,
  TrendingUp,
} from 'lucide-react';
import { PLATFORM_MAP } from '../constants/platforms';
import type { VideoItem } from '../types/video';
import {
  formatCompactNumber,
  formatDuration,
  formatRelativeDate,
} from '../utils/format';
import { PlatformIcon } from './PlatformIcon';

interface VideoCardProps {
  video: VideoItem;
  rank: number;
  isUpvoted: boolean;
  onToggleUpvote: (id: string) => void;
  onPreview: (video: VideoItem) => void;
}

export function VideoCard({
  video,
  rank,
  isUpvoted,
  onToggleUpvote,
  onPreview,
}: VideoCardProps) {
  const [imageError, setImageError] = useState(false);
  const platform = PLATFORM_MAP[video.platform];
  const showThumbnail = Boolean(video.thumbnailUrl) && !imageError;
  const upvoteTotal = video.metrics.communityUpvotes + (isUpvoted ? 1 : 0);
  const duration = formatDuration(video.durationSeconds);

  return (
    <article className="group flex flex-col overflow-hidden rounded-2xl border border-light-border bg-light-card transition duration-200 hover:-translate-y-0.5 hover:border-brand-blue/60 hover:shadow-lg dark:border-brand-charcoal dark:bg-dark-card dark:hover:bg-dark-elevated">
      {/* Vertical 4:5 Poster or Thumbnail */}
      <div className="relative aspect-[4/5] w-full overflow-hidden bg-dark-canvas">
        {showThumbnail ? (
          <img
            src={video.thumbnailUrl}
            alt={video.title}
            loading="lazy"
            onError={() => setImageError(true)}
            className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
          />
        ) : (
          <div
            className={`flex h-full w-full flex-col items-center justify-center bg-gradient-to-br ${platform.posterGradient} p-5 text-center`}
          >
            <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl border border-white/15 bg-white/10 text-white shadow-inner backdrop-blur-sm transition group-hover:scale-105">
              <PlatformIcon platform={video.platform} className="h-7 w-7" />
            </div>
            <p className="line-clamp-3 max-w-[16rem] text-sm font-semibold text-white/90">
              {video.title}
            </p>
            <span className="mt-2 text-[11px] font-medium text-white/60">
              {platform.name} • Fallback Preview
            </span>
          </div>
        )}

        {/* Top Badges */}
        <div className="pointer-events-none absolute inset-x-3 top-3 flex items-center justify-between gap-2">
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold shadow-sm ${
              rank <= 3
                ? 'bg-brand-blue text-white'
                : 'bg-black/70 text-white backdrop-blur-sm'
            }`}
          >
            {rank <= 3 && <Flame className="h-3 w-3" aria-hidden="true" />}
            <span>#{rank}</span>
          </span>

          {video.isRising && (
            <span className="inline-flex items-center gap-1 rounded-full bg-brand-green px-2.5 py-1 text-[11px] font-bold text-white shadow-sm">
              <TrendingUp className="h-3 w-3" aria-hidden="true" />
              <span>Rising</span>
            </span>
          )}
        </div>

        {/* Bottom Overlay Badges */}
        <div className="pointer-events-none absolute inset-x-3 bottom-3 flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-lg bg-black/75 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur-sm">
            <PlatformIcon platform={video.platform} className="h-3.5 w-3.5" />
            <span>{platform.shortName}</span>
          </span>

          {duration && (
            <span className="rounded-md bg-black/75 px-2 py-0.5 text-[11px] font-semibold text-white backdrop-blur-sm">
              {duration}
            </span>
          )}
        </div>

        {/* Hover Preview Trigger */}
        <button
          type="button"
          onClick={() => onPreview(video)}
          aria-label={`Preview ${video.title}`}
          className="absolute inset-0 flex items-center justify-center bg-black/0 opacity-0 transition group-hover:bg-black/35 group-hover:opacity-100 focus-visible:bg-black/45 focus-visible:opacity-100"
        >
          <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-blue px-4 py-2 text-xs font-bold text-white shadow-md">
            <Play className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Preview</span>
          </span>
        </button>
      </div>

      {/* Card Body */}
      <div className="flex flex-1 flex-col justify-between p-4">
        <div className="space-y-2.5">
          <button
            type="button"
            onClick={() => onPreview(video)}
            className="line-clamp-2 text-left text-sm leading-snug font-bold text-[#1f1f1f] transition hover:text-brand-blue dark:text-[#f5f5f5] dark:hover:text-brand-blue-tint"
          >
            {video.title}
          </button>

          <div className="flex items-center justify-between gap-2 text-xs text-[#666666] dark:text-[#b3b3b3]">
            <span className="truncate font-medium">
              {video.creator.name}{' '}
              {video.creator.handle && (
                <span className="opacity-75">({video.creator.handle})</span>
              )}
            </span>
            <span className="shrink-0">{formatRelativeDate(video.publishedAt)}</span>
          </div>

          {/* Language & Tag Chips */}
          <div className="flex flex-wrap items-center gap-1.5">
            {video.languages.map((langCode) => {
              const isPrimary = langCode === video.primaryLanguage;
              return (
                <span
                  key={langCode}
                  className={`rounded-md px-2 py-0.5 text-[11px] font-semibold uppercase ${
                    isPrimary
                      ? 'bg-brand-orange/15 text-brand-orange dark:bg-brand-orange/25 dark:text-brand-orange-tint'
                      : 'bg-black/5 text-[#666666] dark:bg-white/10 dark:text-[#b3b3b3]'
                  }`}
                >
                  {langCode}
                </span>
              );
            })}
            {video.tags.slice(0, 2).map((tag) => (
              <span
                key={tag}
                className="truncate text-[11px] text-[#666666] dark:text-[#b3b3b3]"
              >
                {tag}
              </span>
            ))}
          </div>
        </div>

        {/* Metrics & Actions Footer */}
        <div className="mt-4 space-y-3 border-t border-light-border pt-3 dark:border-brand-charcoal/70">
          <div className="flex items-center justify-between gap-2 text-xs text-[#666666] dark:text-[#b3b3b3]">
            <div className="flex items-center gap-3">
              <span className="inline-flex items-center gap-1" title="Views">
                <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                {formatCompactNumber(video.metrics.views)}
              </span>
              <span className="inline-flex items-center gap-1" title="Likes">
                <Heart className="h-3.5 w-3.5" aria-hidden="true" />
                {formatCompactNumber(video.metrics.likes)}
              </span>
            </div>

            <button
              type="button"
              onClick={() => onToggleUpvote(video.id)}
              aria-pressed={isUpvoted}
              aria-label={`Upvote ${video.title}`}
              className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold transition ${
                isUpvoted
                  ? 'bg-brand-green/15 text-brand-green dark:bg-brand-green/25 dark:text-brand-green-tint'
                  : 'bg-light-canvas text-brand-charcoal hover:bg-brand-green/10 hover:text-brand-green dark:bg-dark-canvas dark:text-[#f5f5f5] dark:hover:text-brand-green-tint'
              }`}
            >
              <ArrowBigUp className="h-4 w-4" aria-hidden="true" />
              <span>{upvoteTotal}</span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onPreview(video)}
              className="flex-1 rounded-xl border border-light-border bg-light-canvas px-3 py-1.5 text-xs font-semibold text-brand-charcoal transition hover:border-brand-orange hover:text-brand-orange dark:border-brand-charcoal dark:bg-dark-canvas dark:text-[#f5f5f5] dark:hover:border-brand-orange-tint dark:hover:text-brand-orange-tint"
            >
              Preview
            </button>
            <a
              href={video.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl bg-brand-blue px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-brand-blue-hover"
            >
              <span>Watch</span>
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          </div>
        </div>
      </div>
    </article>
  );
}
