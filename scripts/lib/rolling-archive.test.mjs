import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  hydrateAndPruneLocalThumbnails,
  mergeWithRollingArchive,
  rescoreArchivedVideo,
} from './rolling-archive.mjs';

const NOW = new Date('2026-11-28T12:00:00Z');

const QUALITY_RULES = {
  minSearchViews: 1000,
  minWatchlistViews: 0,
  maxAgeDays: 21,
  maxDurationSeconds: 180,
  blockedKeywords: ['scatter', 'jili'],
  blockedChannelIds: [],
  blockedChannelHandles: [],
};

function makeVideo(overrides = {}) {
  return {
    id: 'yt-1',
    platform: 'youtube_shorts',
    url: 'https://www.youtube.com/shorts/1',
    title: 'Bisaya Food Trip',
    creator: { name: 'Creator', handle: '@creator' },
    primaryLanguage: 'ceb',
    languages: ['ceb'],
    tags: ['#bisaya'],
    metrics: {
      views: 20000,
      likes: 1200,
      comments: 40,
      viewsPerHour: 800,
      communityUpvotes: 0,
    },
    trendingScore: 88,
    isRising: true,
    source: 'curated_watchlist',
    publishedAt: '2026-11-27T12:00:00Z',
    addedAt: '2026-11-27T12:00:00Z',
    ...overrides,
  };
}

describe('rolling-archive', () => {
  const tempDirs = [];

  afterEach(() => {
    while (tempDirs.length > 0) {
      const dir = tempDirs.pop();
      if (dir && existsSync(dir)) {
        rmSync(dir, { recursive: true, force: true });
      }
    }
  });

  it('decays trendingScore and clears isRising on older archived videos', () => {
    const freshScore = rescoreArchivedVideo(
      makeVideo({
        publishedAt: '2026-11-28T06:00:00Z',
        addedAt: '2026-11-28T06:00:00Z',
      }),
      NOW,
    );

    const agedScore = rescoreArchivedVideo(
      makeVideo({
        platform: 'tiktok',
        metrics: {
          views: 20000,
          likes: 1200,
          comments: 40,
          shares: 300,
          playToFollowerRatio: 4,
          communityUpvotes: 0,
        },
        publishedAt: '2026-11-18T12:00:00Z',
        addedAt: '2026-11-18T12:00:00Z',
      }),
      NOW,
    );

    expect(freshScore.isRising).toBe(true);
    expect(agedScore.isRising).toBe(false);
    expect(agedScore.trendingScore).toBeLessThan(freshScore.trendingScore);
    expect(agedScore.metrics.playToFollowerRatio).toBe(4);
  });

  it('merges fresh + archived videos across platforms, drops expired/blocked, and lets fresh win', () => {
    const freshYt = makeVideo({
      id: 'yt-fresh',
      url: 'https://www.youtube.com/shorts/fresh',
      title: 'Fresh YT Short (updated stats)',
      metrics: { views: 50000, likes: 3000, communityUpvotes: 0 },
      publishedAt: '2026-11-28T10:00:00Z',
      addedAt: '2026-11-28T12:00:00Z',
    });

    const staleCopyOfFresh = makeVideo({
      id: 'yt-fresh',
      url: 'https://www.youtube.com/shorts/fresh/',
      title: 'Old YT Short Copy',
      metrics: { views: 1000, likes: 50, communityUpvotes: 0 },
      publishedAt: '2026-11-27T10:00:00Z',
      addedAt: '2026-11-27T12:00:00Z',
    });

    const carriedTikTok = makeVideo({
      id: 'tt-keep',
      platform: 'tiktok',
      url: 'https://www.tiktok.com/@cebu/video/111',
      title: 'Yesterday Cebu TikTok',
      publishedAt: '2026-11-25T12:00:00Z',
      addedAt: '2026-11-25T12:00:00Z',
    });

    const carriedFb = makeVideo({
      id: 'fb-keep',
      platform: 'facebook_reels',
      url: 'https://www.facebook.com/reel/222',
      title: 'Yesterday Cebu FB Reel',
      publishedAt: '2026-11-24T12:00:00Z',
      addedAt: '2026-11-24T12:00:00Z',
    });

    const expiredVideo = makeVideo({
      id: 'tt-expired',
      platform: 'tiktok',
      url: 'https://www.tiktok.com/@cebu/video/333',
      title: 'Old 16-day Video',
      publishedAt: '2026-11-12T00:00:00Z',
      addedAt: '2026-11-12T00:00:00Z',
    });

    const newlyBlockedVideo = makeVideo({
      id: 'fb-blocked',
      platform: 'facebook_reels',
      url: 'https://www.facebook.com/reel/444',
      title: 'Free scatter bonus promo',
      publishedAt: '2026-11-27T00:00:00Z',
      addedAt: '2026-11-27T00:00:00Z',
    });

    const curatedPermanent = makeVideo({
      id: 'curated-1',
      platform: 'instagram_reels',
      url: 'https://www.instagram.com/reel/perm1',
      title: 'Pinned Curated Reel',
      source: 'community_submission',
      publishedAt: '2026-10-01T00:00:00Z',
      addedAt: '2026-10-01T00:00:00Z',
    });

    const result = mergeWithRollingArchive({
      freshVideos: [freshYt],
      archivedVideos: [
        staleCopyOfFresh,
        carriedTikTok,
        carriedFb,
        expiredVideo,
        newlyBlockedVideo,
      ],
      curatedVideos: [curatedPermanent],
      archiveRules: {
        enabled: true,
        retentionDays: 14,
        maxPerPlatform: 60,
        maxTotalVideos: 180,
      },
      qualityRules: QUALITY_RULES,
      now: NOW,
    });

    const ids = result.videos.map((v) => v.id);
    expect(ids).toContain('yt-fresh');
    expect(ids).toContain('tt-keep');
    expect(ids).toContain('fb-keep');
    expect(ids).toContain('curated-1');
    expect(ids).not.toContain('tt-expired');
    expect(ids).not.toContain('fb-blocked');

    const ytEntry = result.videos.find((v) => v.id === 'yt-fresh');
    expect(ytEntry?.title).toBe('Fresh YT Short (updated stats)');
    expect(result.stats).toEqual({
      freshCount: 1,
      carriedOverCount: 2,
      expiredCount: 1,
      filteredCount: 1,
      cappedCount: 0,
    });
  });

  it('enforces maxPerPlatform and maxTotalVideos caps while preserving curatedVideos', () => {
    const manyTikToks = Array.from({ length: 5 }, (_, index) =>
      makeVideo({
        id: `tt-${index}`,
        platform: 'tiktok',
        url: `https://www.tiktok.com/@c/video/${index}`,
        metrics: { views: (5 - index) * 10000, likes: 500, communityUpvotes: 0 },
        publishedAt: '2026-11-28T08:00:00Z',
        addedAt: '2026-11-28T08:00:00Z',
      }),
    );
    const curated = makeVideo({
      id: 'curated-keep',
      platform: 'youtube_shorts',
      url: 'https://www.youtube.com/shorts/curated',
      source: 'community_submission',
    });

    const result = mergeWithRollingArchive({
      freshVideos: manyTikToks,
      archivedVideos: [],
      curatedVideos: [curated],
      archiveRules: {
        enabled: true,
        retentionDays: 14,
        maxPerPlatform: 3,
        maxTotalVideos: 3,
      },
      qualityRules: QUALITY_RULES,
      now: NOW,
    });

    expect(result.rollingVideos).toHaveLength(2);
    expect(result.videos).toHaveLength(3);
    expect(result.videos.some((v) => v.id === 'curated-keep')).toBe(true);
    expect(result.stats.cappedCount).toBe(3);
  });

  it('hydrates missing local thumbnails and prunes unreferenced thumbnail files only', () => {
    const rootDir = mkdtempSync(join(tmpdir(), 'sikat-bai-thumbs-'));
    tempDirs.push(rootDir);

    const ttDir = join(rootDir, 'tiktok');
    const fbDir = join(rootDir, 'facebook');
    mkdirSync(ttDir, { recursive: true });
    mkdirSync(fbDir, { recursive: true });

    writeFileSync(join(ttDir, 'tt-keep.webp'), 'keep');
    writeFileSync(join(ttDir, 'tt-stale.webp'), 'stale');
    writeFileSync(join(fbDir, 'fb-keep.jpg'), 'keep');
    writeFileSync(join(fbDir, 'fb-stale.jpg'), 'stale');

    const inputVideos = [
      makeVideo({
        id: 'tt-keep',
        platform: 'tiktok',
        thumbnailUrl: './data/thumbnails/tiktok/tt-keep.webp',
      }),
      makeVideo({
        id: 'fb-keep',
        platform: 'facebook_reels',
        thumbnailUrl: './data/thumbnails/facebook/fb-keep.jpg',
      }),
      makeVideo({
        id: 'fb-missing',
        platform: 'facebook_reels',
        thumbnailUrl: './data/thumbnails/facebook/fb-missing.jpg',
      }),
    ];

    const { videos, removedThumbnailsCount } = hydrateAndPruneLocalThumbnails(
      inputVideos,
      rootDir,
    );

    expect(removedThumbnailsCount).toBe(2);
    expect(existsSync(join(ttDir, 'tt-keep.webp'))).toBe(true);
    expect(existsSync(join(ttDir, 'tt-stale.webp'))).toBe(false);
    expect(existsSync(join(fbDir, 'fb-keep.jpg'))).toBe(true);
    expect(existsSync(join(fbDir, 'fb-stale.jpg'))).toBe(false);
    expect(videos[0].thumbnailUrl).toBe('./data/thumbnails/tiktok/tt-keep.webp');
    expect(videos[2].thumbnailUrl).toBeUndefined();
  });

  it('enforces maxPerCreator cap per platform and prunes removed watchlist channels immediately', () => {
    const creatorAVideos = [1, 2, 3].map((idx) =>
      makeVideo({
        id: `yt-a-${idx}`,
        url: `https://www.youtube.com/shorts/a${idx}`,
        title: `Creator A Short ${idx}`,
        creator: { name: 'Haydol Food Trip', handle: '@HaydolFoodTrip' },
        metrics: { views: 40000 - idx * 5000, likes: 1000, communityUpvotes: 0 },
        trendingScore: 95 - idx,
        publishedAt: '2026-11-28T10:00:00Z',
        addedAt: '2026-11-28T10:00:00Z',
      }),
    );

    const creatorBVideo = makeVideo({
      id: 'yt-b-1',
      url: 'https://www.youtube.com/shorts/b1',
      title: 'Creator B Short',
      creator: { name: 'BAI TV', handle: '@BAITVcebu' },
      metrics: { views: 500, likes: 20, communityUpvotes: 0 },
      trendingScore: 55,
      publishedAt: '2026-11-26T09:00:00Z',
      addedAt: '2026-11-26T09:00:00Z',
    });

    const removedWatchlistVideo = makeVideo({
      id: 'yt-removed-chui',
      url: 'https://www.youtube.com/shorts/chui1',
      title: 'Manila Sisig Vlog',
      creator: { name: 'The Chui Show', handle: '@TheChuiShow' },
      metrics: { views: 500000, likes: 20000, communityUpvotes: 0 },
      trendingScore: 99,
      publishedAt: '2026-11-28T08:00:00Z',
      addedAt: '2026-11-28T08:00:00Z',
    });

    const result = mergeWithRollingArchive({
      freshVideos: creatorAVideos,
      archivedVideos: [creatorBVideo, removedWatchlistVideo],
      curatedVideos: [],
      archiveRules: {
        enabled: true,
        retentionDays: 14,
        maxPerPlatform: 60,
        maxPerCreator: 2,
        maxTotalVideos: 180,
      },
      qualityRules: QUALITY_RULES,
      activeWatchlistHandles: {
        youtube_shorts: new Set(['haydolfoodtrip', 'baitvcebu']),
      },
      now: NOW,
    });

    const ids = result.videos.map((v) => v.id);
    expect(ids).toEqual(['yt-a-1', 'yt-a-2', 'yt-b-1']);
    expect(ids).not.toContain('yt-a-3');
    expect(ids).not.toContain('yt-removed-chui');
    expect(result.stats.cappedCount).toBe(1);
    expect(result.stats.filteredCount).toBe(1);
  });
});
