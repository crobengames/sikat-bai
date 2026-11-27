import { PLATFORM_MAP } from '../constants/platforms';
import type { PlatformId, SortOption, VideoItem } from '../types/video';

export interface FilterVideosOptions {
  language: string;
  platform: PlatformId | 'all';
  query: string;
  sort: SortOption;
  upvotedIds?: Set<string>;
}

export function matchesLanguage(video: VideoItem, language: string): boolean {
  if (language === 'all') {
    return true;
  }
  return video.primaryLanguage === language || video.languages.includes(language);
}

export function filterAndSortVideos(
  videos: VideoItem[],
  options: FilterVideosOptions,
): VideoItem[] {
  const normalizedQuery = options.query.trim().toLowerCase();
  const upvotedIds = options.upvotedIds ?? new Set<string>();

  const filtered = videos.filter((video) => {
    if (!matchesLanguage(video, options.language)) {
      return false;
    }
    if (options.platform !== 'all' && video.platform !== options.platform) {
      return false;
    }
    if (!normalizedQuery) {
      return true;
    }

    const platformMeta = PLATFORM_MAP[video.platform];
    const searchable = [
      video.title,
      video.creator.name,
      video.creator.handle ?? '',
      platformMeta.name,
      platformMeta.shortName,
      ...video.tags,
    ]
      .join(' ')
      .toLowerCase();

    return searchable.includes(normalizedQuery);
  });

  return [...filtered].sort((a, b) => {
    switch (options.sort) {
      case 'rising': {
        const risingDiff = Number(Boolean(b.isRising)) - Number(Boolean(a.isRising));
        if (risingDiff !== 0) {
          return risingDiff;
        }
        const bRecencyBoost =
          b.trendingScore + new Date(b.publishedAt).getTime() / 1e11;
        const aRecencyBoost =
          a.trendingScore + new Date(a.publishedAt).getTime() / 1e11;
        return bRecencyBoost - aRecencyBoost;
      }
      case 'newest':
        return (
          new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime()
        );
      case 'upvoted': {
        const bVotes =
          b.metrics.communityUpvotes + (upvotedIds.has(b.id) ? 1 : 0);
        const aVotes =
          a.metrics.communityUpvotes + (upvotedIds.has(a.id) ? 1 : 0);
        if (bVotes !== aVotes) {
          return bVotes - aVotes;
        }
        return b.trendingScore - a.trendingScore;
      }
      case 'trending':
      default:
        return b.trendingScore - a.trendingScore;
    }
  });
}
