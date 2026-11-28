export type PlatformId =
  | 'youtube_shorts'
  | 'tiktok'
  | 'instagram_reels'
  | 'facebook_reels'
  | 'x'
  | 'threads';

export type VideoSource =
  | 'youtube_api'
  | 'community_submission'
  | 'curated_watchlist'
  | 'connector';

export interface VideoCreator {
  name: string;
  handle?: string;
  url?: string;
}

export interface VideoMetrics {
  views?: number;
  likes?: number;
  comments?: number;
  shares?: number;
  viewsPerHour?: number;
  playToFollowerRatio?: number;
  communityUpvotes: number;
}

export interface VideoItem {
  id: string;
  platform: PlatformId;
  url: string;
  embedUrl?: string;
  title: string;
  creator: VideoCreator;
  thumbnailUrl?: string;
  primaryLanguage: string;
  languages: string[];
  tags: string[];
  metrics: VideoMetrics;
  trendingScore: number;
  isRising?: boolean;
  durationSeconds?: number;
  discoverySignals?: string[];
  source: VideoSource;
  submittedBy?: string;
  publishedAt: string;
  addedAt: string;
}

export type SyncMode =
  | 'multi_platform'
  | 'youtube_hybrid'
  | 'youtube_api'
  | 'rss_fallback'
  | 'tiktok_apify'
  | 'facebook_apify'
  | 'curated_only'
  | 'sample';

export interface FeedStats {
  filteredOutCount?: number;
  activeConnectors?: PlatformId[];
}

export interface VideosFeedResponse {
  updatedAt: string;
  isSampleData?: boolean;
  syncMode?: SyncMode;
  stats?: FeedStats;
  videos: VideoItem[];
}

export interface LanguageOption {
  code: string;
  label: string;
  nativeLabel: string;
  isDefault?: boolean;
}

export type SortOption = 'trending' | 'rising' | 'newest' | 'upvoted';
