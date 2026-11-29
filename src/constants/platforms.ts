import type { PlatformId } from '../types/video';

export type PlatformSyncStatus = 'active' | 'optional' | 'api_restricted';

export interface PlatformMeta {
  id: PlatformId;
  name: string;
  shortName: string;
  posterGradient: string;
  badgeColor: string;
  embedNote: string;
  autoSyncStatus: PlatformSyncStatus;
  syncNote: string;
}

export const PLATFORMS: PlatformMeta[] = [
  {
    id: 'youtube_shorts',
    name: 'YouTube Shorts',
    shortName: 'YT Shorts',
    posterGradient: 'from-[#3a120a] via-[#1c1c1c] to-[#121212]',
    badgeColor: '#3771c8',
    embedNote: 'Supports official iframe embeds when a live YouTube video ID is connected.',
    autoSyncStatus: 'active',
    syncNote:
      'Automated every 6 hours (5 AM, 11 AM, 5 PM, 11 PM PHT) using YouTube Search + our Cebuano creator watchlist.',
  },
  {
    id: 'tiktok',
    name: 'TikTok',
    shortName: 'TikTok',
    posterGradient: 'from-[#0d2b2b] via-[#1c1c1c] to-[#121212]',
    badgeColor: '#ff6600',
    embedNote: 'TikTok embeds may be rate-limited or blocked by browser privacy shields.',
    autoSyncStatus: 'optional',
    syncNote:
      'Cebuano hashtag & creator sync every ~36 hours via Apify free tier (add APIFY_API_TOKEN to activate).',
  },
  {
    id: 'instagram_reels',
    name: 'Instagram Reels',
    shortName: 'IG Reels',
    posterGradient: 'from-[#34162b] via-[#1c1c1c] to-[#121212]',
    badgeColor: '#3771c8',
    embedNote: 'Instagram often blocks third-party embeds or prompts for login.',
    autoSyncStatus: 'api_restricted',
    syncNote: 'Paused — Meta does not offer a free open trending search API for Reels.',
  },
  {
    id: 'facebook_reels',
    name: 'Facebook Reels',
    shortName: 'FB Reels',
    posterGradient: 'from-[#102442] via-[#1c1c1c] to-[#121212]',
    badgeColor: '#ff6600',
    embedNote: 'Facebook Reels frequently block embedded playback in browsers.',
    autoSyncStatus: 'optional',
    syncNote:
      'Cebuano public Page Reels sync every ~3 days via Apify free tier (add APIFY_API_TOKEN to activate).',
  },
  {
    id: 'x',
    name: 'Twitter / X',
    shortName: 'X',
    posterGradient: 'from-[#262626] via-[#1c1c1c] to-[#121212]',
    badgeColor: '#434343',
    embedNote: 'X post embeds work inconsistently when tracking protection is enabled.',
    autoSyncStatus: 'api_restricted',
    syncNote: 'Paused — X removed free search access and charges high monthly fees.',
  },
  {
    id: 'threads',
    name: 'Threads',
    shortName: 'Threads',
    posterGradient: 'from-[#142d1a] via-[#1c1c1c] to-[#121212]',
    badgeColor: '#00aa00',
    embedNote: 'Threads provides limited third-party video embed support.',
    autoSyncStatus: 'api_restricted',
    syncNote: 'Paused — Threads lacks a free open public video trending endpoint.',
  },
];

export const PLATFORM_MAP: Record<PlatformId, PlatformMeta> = PLATFORMS.reduce(
  (acc, platform) => {
    acc[platform.id] = platform;
    return acc;
  },
  {} as Record<PlatformId, PlatformMeta>,
);
