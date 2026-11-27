import type { PlatformId } from '../types/video';

export interface PlatformMeta {
  id: PlatformId;
  name: string;
  shortName: string;
  posterGradient: string;
  badgeColor: string;
  embedNote: string;
}

export const PLATFORMS: PlatformMeta[] = [
  {
    id: 'youtube_shorts',
    name: 'YouTube Shorts',
    shortName: 'YT Shorts',
    posterGradient: 'from-[#3a120a] via-[#1c1c1c] to-[#121212]',
    badgeColor: '#ff6600',
    embedNote: 'Supports official iframe embeds when a live YouTube video ID is connected.',
  },
  {
    id: 'tiktok',
    name: 'TikTok',
    shortName: 'TikTok',
    posterGradient: 'from-[#0d2b2b] via-[#1c1c1c] to-[#121212]',
    badgeColor: '#3771c8',
    embedNote: 'TikTok embeds may be rate-limited or blocked by browser privacy shields.',
  },
  {
    id: 'instagram_reels',
    name: 'Instagram Reels',
    shortName: 'IG Reels',
    posterGradient: 'from-[#34162b] via-[#1c1c1c] to-[#121212]',
    badgeColor: '#ff6600',
    embedNote: 'Instagram often blocks third-party embeds or prompts for login.',
  },
  {
    id: 'facebook_reels',
    name: 'Facebook Reels',
    shortName: 'FB Reels',
    posterGradient: 'from-[#102442] via-[#1c1c1c] to-[#121212]',
    badgeColor: '#3771c8',
    embedNote: 'Facebook Reels frequently block embedded playback in browsers.',
  },
  {
    id: 'x',
    name: 'Twitter / X',
    shortName: 'X',
    posterGradient: 'from-[#262626] via-[#1c1c1c] to-[#121212]',
    badgeColor: '#434343',
    embedNote: 'X post embeds work inconsistently when tracking protection is enabled.',
  },
  {
    id: 'threads',
    name: 'Threads',
    shortName: 'Threads',
    posterGradient: 'from-[#142d1a] via-[#1c1c1c] to-[#121212]',
    badgeColor: '#00aa00',
    embedNote: 'Threads provides limited third-party video embed support.',
  },
];

export const PLATFORM_MAP: Record<PlatformId, PlatformMeta> = PLATFORMS.reduce(
  (acc, platform) => {
    acc[platform.id] = platform;
    return acc;
  },
  {} as Record<PlatformId, PlatformMeta>,
);
