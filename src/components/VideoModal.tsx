import { useEffect } from 'react';
import {
  ArrowBigUp,
  ExternalLink,
  Eye,
  Heart,
  MessageCircle,
  Share2,
  X,
} from 'lucide-react';
import { PLATFORM_MAP } from '../constants/platforms';
import type { VideoItem } from '../types/video';
import { formatCompactNumber, formatRelativeDate } from '../utils/format';
import { PlatformIcon } from './PlatformIcon';

interface VideoModalProps {
  video: VideoItem | null;
  isUpvoted: boolean;
  onToggleUpvote: (id: string) => void;
  onClose: () => void;
}

function resolveEmbedUrl(embedUrl?: string): string | undefined {
  if (!embedUrl) {
    return undefined;
  }
  const legacyTikTokMatch = /^https:\/\/www\.tiktok\.com\/embed\/v2\/(\d+)/i.exec(
    embedUrl,
  );
  if (legacyTikTokMatch?.[1]) {
    return `https://www.tiktok.com/player/v1/${legacyTikTokMatch[1]}?controls=1&description=1&music_info=1`;
  }
  return embedUrl;
}

export function VideoModal({
  video,
  isUpvoted,
  onToggleUpvote,
  onClose,
}: VideoModalProps) {
  useEffect(() => {
    if (!video) {
      return;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [video, onClose]);

  if (!video) {
    return null;
  }

  const platform = PLATFORM_MAP[video.platform];
  const resolvedEmbedUrl = resolveEmbedUrl(video.embedUrl);
  const upvoteTotal = video.metrics.communityUpvotes + (isUpvoted ? 1 : 0);
  const isVerticalEmbed =
    video.platform === 'youtube_shorts' ||
    video.platform === 'tiktok' ||
    video.platform === 'facebook_reels';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="video-modal-title"
      onClick={onClose}
    >
      <div
        className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-light-border bg-light-card p-5 shadow-2xl dark:border-brand-charcoal dark:bg-dark-card"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-brand-orange/15 px-2.5 py-1 text-xs font-semibold text-brand-orange dark:bg-brand-orange/25 dark:text-brand-orange-tint">
              <PlatformIcon platform={video.platform} className="h-3.5 w-3.5" />
              <span>{platform.name}</span>
            </span>
            <span className="text-xs text-[#666666] dark:text-[#b3b3b3]">
              Trending Score: <strong className="text-brand-blue dark:text-brand-blue-tint">{video.trendingScore}</strong>
            </span>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close preview modal"
            className="rounded-lg p-1.5 text-[#666666] hover:bg-light-border hover:text-brand-charcoal dark:text-[#b3b3b3] dark:hover:bg-dark-elevated dark:hover:text-[#f5f5f5]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <h2
          id="video-modal-title"
          className="mt-3 text-lg font-bold text-[#1f1f1f] dark:text-[#f5f5f5]"
        >
          {video.title}
        </h2>

        <p className="mt-1 text-xs text-[#666666] dark:text-[#b3b3b3]">
          By <strong>{video.creator.name}</strong>{' '}
          {video.creator.handle && <span>({video.creator.handle})</span>} •{' '}
          {formatRelativeDate(video.publishedAt)}
        </p>

        {/* Embed or Graceful Fallback Card */}
        <div className="mt-4 overflow-hidden rounded-xl border border-light-border bg-light-canvas dark:border-brand-charcoal dark:bg-dark-canvas">
          {resolvedEmbedUrl ? (
            <div className="p-3">
              <div
                className={
                  isVerticalEmbed
                    ? 'mx-auto aspect-[9/16] max-h-[65vh] w-full max-w-[360px] overflow-hidden rounded-xl bg-black shadow-md'
                    : 'aspect-video w-full overflow-hidden rounded-xl bg-black shadow-md'
                }
              >
                <iframe
                  src={resolvedEmbedUrl}
                  title={video.title}
                  className="h-full w-full"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; fullscreen; gyroscope; picture-in-picture"
                  referrerPolicy="strict-origin-when-cross-origin"
                  allowFullScreen
                />
              </div>
              <p className="mt-2.5 text-center text-[11px] text-[#666666] dark:text-[#b3b3b3]">
                Player blocked by browser or creator? Use the direct button below to watch on{' '}
                {platform.name}.
              </p>
            </div>
          ) : (
            <div
              className={`bg-gradient-to-br ${platform.posterGradient} p-6 text-center text-white`}
            >
              <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl border border-white/15 bg-white/10">
                <PlatformIcon platform={video.platform} className="h-7 w-7" />
              </div>
              <p className="text-sm font-semibold">
                Graceful Fallback Preview Card
              </p>
              <p className="mx-auto mt-1 max-w-md text-xs text-white/75">
                {platform.embedNote} Use the direct link below to watch on{' '}
                {platform.name}.
              </p>
            </div>
          )}
        </div>

        {/* Discovery Signals & Tags */}
        <div className="mt-4 space-y-2">
          {video.discoverySignals && video.discoverySignals.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs font-semibold text-[#666666] dark:text-[#b3b3b3]">
                Signals:
              </span>
              {video.discoverySignals.map((signal) => (
                <span
                  key={signal}
                  className="rounded-md bg-brand-green/15 px-2 py-0.5 text-[11px] font-semibold text-brand-green dark:bg-brand-green/25 dark:text-brand-green-tint"
                >
                  {signal}
                </span>
              ))}
            </div>
          )}

          <div className="flex flex-wrap gap-1.5">
            {video.tags.map((tag) => (
              <span
                key={tag}
                className="rounded-md bg-light-canvas px-2 py-0.5 text-xs text-[#666666] dark:bg-dark-elevated dark:text-[#b3b3b3]"
              >
                {tag}
              </span>
            ))}
          </div>
        </div>

        {/* Metrics Grid */}
        <div className="mt-4 grid grid-cols-2 gap-2 rounded-xl border border-light-border bg-light-canvas p-3 text-xs sm:grid-cols-4 dark:border-brand-charcoal dark:bg-dark-canvas">
          <div className="flex items-center gap-1.5 text-[#666666] dark:text-[#b3b3b3]">
            <Eye className="h-4 w-4 text-brand-orange dark:text-brand-orange-tint" aria-hidden="true" />
            <span>
              <strong className="text-[#1f1f1f] dark:text-[#f5f5f5]">
                {formatCompactNumber(video.metrics.views)}
              </strong>{' '}
              views
              {typeof video.metrics.viewsPerHour === 'number' &&
                video.metrics.viewsPerHour > 0 && (
                  <span className="ml-1 text-[11px] opacity-80">
                    ({formatCompactNumber(video.metrics.viewsPerHour)}/hr)
                  </span>
                )}
            </span>
          </div>
          <div className="flex items-center gap-1.5 text-[#666666] dark:text-[#b3b3b3]">
            <Heart className="h-4 w-4 text-brand-blue dark:text-brand-blue-tint" aria-hidden="true" />
            <span>
              <strong className="text-[#1f1f1f] dark:text-[#f5f5f5]">
                {formatCompactNumber(video.metrics.likes)}
              </strong>{' '}
              likes
            </span>
          </div>
          <div className="flex items-center gap-1.5 text-[#666666] dark:text-[#b3b3b3]">
            <MessageCircle className="h-4 w-4" aria-hidden="true" />
            <span>
              <strong className="text-[#1f1f1f] dark:text-[#f5f5f5]">
                {formatCompactNumber(video.metrics.comments)}
              </strong>{' '}
              comments
            </span>
          </div>
          <div className="flex items-center gap-1.5 text-[#666666] dark:text-[#b3b3b3]">
            <Share2 className="h-4 w-4" aria-hidden="true" />
            <span>
              <strong className="text-[#1f1f1f] dark:text-[#f5f5f5]">
                {formatCompactNumber(video.metrics.shares)}
              </strong>{' '}
              shares
            </span>
          </div>
        </div>

        {/* Footer Buttons */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => onToggleUpvote(video.id)}
            aria-pressed={isUpvoted}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold transition ${
              isUpvoted
                ? 'bg-brand-green text-white'
                : 'border border-light-border bg-light-canvas text-brand-charcoal hover:border-brand-green hover:text-brand-green dark:border-brand-charcoal dark:bg-dark-elevated dark:text-[#f5f5f5]'
            }`}
          >
            <ArrowBigUp className="h-4 w-4" aria-hidden="true" />
            <span>{isUpvoted ? 'Upvoted' : 'Upvote'} ({upvoteTotal})</span>
          </button>

          <a
            href={video.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-xl bg-brand-blue px-5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-brand-blue-hover"
          >
            <span>Open on {platform.name}</span>
            <ExternalLink className="h-4 w-4" aria-hidden="true" />
          </a>
        </div>
      </div>
    </div>
  );
}
