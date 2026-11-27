import { describe, expect, it } from 'vitest';
import type { VideoItem } from '../types/video';
import { filterAndSortVideos } from './filterVideos';

const SAMPLE_VIDEOS: VideoItem[] = [
  {
    id: 'ceb-yt',
    platform: 'youtube_shorts',
    url: 'https://www.youtube.com/shorts/1',
    title: 'Cebu Lechon Review',
    creator: { name: 'Kuya Jun', handle: '@kuyajun' },
    primaryLanguage: 'ceb',
    languages: ['ceb', 'en'],
    tags: ['#bisaya', '#cebufood'],
    metrics: { views: 12000, likes: 900, communityUpvotes: 20 },
    trendingScore: 95,
    isRising: false,
    source: 'youtube_api',
    publishedAt: '2026-11-26T10:00:00Z',
    addedAt: '2026-11-26T11:00:00Z',
  },
  {
    id: 'ceb-tt',
    platform: 'tiktok',
    url: 'https://www.tiktok.com/@bisayabytes/video/2',
    title: 'Bisaya Coffee Joke',
    creator: { name: 'Bisaya Bytes', handle: '@bisayabytes' },
    primaryLanguage: 'ceb',
    languages: ['ceb'],
    tags: ['#bisayahumor', '#cebuano'],
    metrics: { views: 35000, likes: 4100, communityUpvotes: 35 },
    trendingScore: 88,
    isRising: true,
    source: 'community_submission',
    publishedAt: '2026-11-27T08:00:00Z',
    addedAt: '2026-11-27T09:00:00Z',
  },
  {
    id: 'tl-ig',
    platform: 'instagram_reels',
    url: 'https://www.instagram.com/reel/3/',
    title: 'Manila Street Food',
    creator: { name: 'Manila Bites', handle: '@manilabites' },
    primaryLanguage: 'tl',
    languages: ['tl'],
    tags: ['#tagalog', '#manila'],
    metrics: { views: 50000, likes: 5000, communityUpvotes: 40 },
    trendingScore: 99,
    isRising: true,
    source: 'curated_watchlist',
    publishedAt: '2026-11-27T09:00:00Z',
    addedAt: '2026-11-27T09:30:00Z',
  },
];

describe('filterAndSortVideos', () => {
  it('filters by Cebuano including code-switched videos', () => {
    const result = filterAndSortVideos(SAMPLE_VIDEOS, {
      language: 'ceb',
      platform: 'all',
      query: '',
      sort: 'trending',
    });

    expect(result.map((v) => v.id)).toEqual(['ceb-yt', 'ceb-tt']);
  });

  it('includes cross-tagged English videos when filtering by en', () => {
    const result = filterAndSortVideos(SAMPLE_VIDEOS, {
      language: 'en',
      platform: 'all',
      query: '',
      sort: 'trending',
    });

    expect(result.map((v) => v.id)).toEqual(['ceb-yt']);
  });

  it('filters by platform and search query across title, handle, and tags', () => {
    const byPlatform = filterAndSortVideos(SAMPLE_VIDEOS, {
      language: 'all',
      platform: 'tiktok',
      query: '',
      sort: 'trending',
    });
    expect(byPlatform.map((v) => v.id)).toEqual(['ceb-tt']);

    const byTag = filterAndSortVideos(SAMPLE_VIDEOS, {
      language: 'ceb',
      platform: 'all',
      query: '#cebufood',
      sort: 'trending',
    });
    expect(byTag.map((v) => v.id)).toEqual(['ceb-yt']);

    const byHandle = filterAndSortVideos(SAMPLE_VIDEOS, {
      language: 'ceb',
      platform: 'all',
      query: '@bisayabytes',
      sort: 'trending',
    });
    expect(byHandle.map((v) => v.id)).toEqual(['ceb-tt']);
  });

  it('sorts by trending, rising, newest, and upvoted (with local upvote boost)', () => {
    const rising = filterAndSortVideos(SAMPLE_VIDEOS, {
      language: 'ceb',
      platform: 'all',
      query: '',
      sort: 'rising',
    });
    expect(rising[0]?.id).toBe('ceb-tt');

    const newest = filterAndSortVideos(SAMPLE_VIDEOS, {
      language: 'all',
      platform: 'all',
      query: '',
      sort: 'newest',
    });
    expect(newest.map((v) => v.id)).toEqual(['tl-ig', 'ceb-tt', 'ceb-yt']);

    const upvoted = filterAndSortVideos(SAMPLE_VIDEOS, {
      language: 'all',
      platform: 'all',
      query: '',
      sort: 'upvoted',
      upvotedIds: new Set(['ceb-yt']),
    });
    expect(upvoted.map((v) => v.id)).toEqual(['tl-ig', 'ceb-tt', 'ceb-yt']);
  });
});
