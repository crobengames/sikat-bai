import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { facebookConnector } from './facebook-connector.mjs';

const NOW = new Date('2026-11-28T12:00:00Z');

const SAMPLE_SOURCES = {
  facebookSources: {
    enabled: true,
    actorId: 'apify/facebook-reels-scraper',
    cacheTtlHours: 20,
    maxItemsPerRun: 18,
    resultsLimit: 3,
    pages: [
      {
        url: 'https://www.facebook.com/sugboph',
        name: 'Sugbo.ph',
        handle: '@sugboph',
        primaryLanguage: 'ceb',
        languages: ['ceb', 'en'],
        tags: ['#cebu', '#sugbo'],
      },
    ],
  },
  qualityRules: {
    minSearchViews: 1000,
    minWatchlistViews: 0,
    maxAgeDays: 21,
    maxDurationSeconds: 180,
    blockedKeywords: ['scatter'],
    blockedChannelIds: [],
    blockedChannelHandles: [],
  },
};

describe('facebook-connector', () => {
  const tempDirs = [];

  function makeTempPaths() {
    const dir = mkdtempSync(join(tmpdir(), 'sikat-bai-fb-'));
    tempDirs.push(dir);
    return {
      cacheFilePath: join(dir, 'cache', 'facebook-feed.json'),
      thumbnailsDir: join(dir, 'public', 'data', 'thumbnails', 'facebook'),
    };
  }

  afterEach(() => {
    while (tempDirs.length > 0) {
      const dir = tempDirs.pop();
      if (dir && existsSync(dir)) {
        rmSync(dir, { recursive: true, force: true });
      }
    }
  });

  it('skips cleanly when APIFY_API_TOKEN is missing and no cache exists', async () => {
    const { cacheFilePath, thumbnailsDir } = makeTempPaths();
    const fetchMock = vi.fn();

    const result = await facebookConnector.fetchVideos({
      sources: SAMPLE_SOURCES,
      apifyToken: '',
      now: NOW,
      cacheFilePath,
      thumbnailsDir,
      fetchImpl: fetchMock,
    });

    expect(result.videos).toEqual([]);
    expect(result.syncMode).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('calls Apify with Bearer auth, downloads thumbnails locally, caches results, and reuses fresh cache', async () => {
    const { cacheFilePath, thumbnailsDir } = makeTempPaths();
    mkdirSync(thumbnailsDir, { recursive: true });
    writeFileSync(join(thumbnailsDir, 'stale-old.jpg'), 'old');

    const apifyPayload = [
      {
        facebookUrl: 'https://www.facebook.com/sugboph',
        pageName: 'Sugbo.ph',
        videoId: '1690132629510778',
        reelUrl: 'https://www.facebook.com/reel/1690132629510778',
        text: 'Kaon ta sa Carbon Market bai! #cebu',
        playCount: 28000,
        likesCount: 1600,
        commentsCount: 85,
        sharesCount: 240,
        duration: 38,
        timestamp: '2026-11-28T05:00:00Z',
        thumbnailUrl: 'https://scontent.fbcdn.example/reel1.jpg',
      },
      {
        facebookUrl: 'https://www.facebook.com/sugboph',
        videoId: '9999999999999999',
        reelUrl: 'https://www.facebook.com/reel/9999999999999999',
        text: 'Free scatter bonus promo',
        playCount: 50000,
        timestamp: '2026-11-28T05:00:00Z',
      },
    ];

    const fetchMock = vi.fn(async (url, init) => {
      if (String(url).includes('api.apify.com')) {
        expect(String(url)).toContain('apify~facebook-reels-scraper');
        expect(String(url)).not.toContain('secret-apify-token');
        expect(init?.headers?.Authorization).toBe('Bearer secret-apify-token');
        const body = JSON.parse(String(init?.body));
        expect(body).toEqual({
          startUrls: [{ url: 'https://www.facebook.com/sugboph' }],
          resultsLimit: 3,
        });
        return new Response(JSON.stringify(apifyPayload), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        });
      }
      return new Response(new Uint8Array([1, 2, 3, 4]), {
        status: 200,
        headers: { 'content-type': 'image/jpeg' },
      });
    });

    const first = await facebookConnector.fetchVideos({
      sources: SAMPLE_SOURCES,
      apifyToken: 'secret-apify-token',
      now: NOW,
      cacheFilePath,
      thumbnailsDir,
      fetchImpl: fetchMock,
    });

    expect(first.syncMode).toBe('facebook_apify');
    expect(first.fromCache).toBe(false);
    expect(first.videos).toHaveLength(1);
    expect(first.stats.rejectedCount).toBe(1);
    expect(first.videos[0].thumbnailUrl).toBe('./data/thumbnails/facebook/fb-1690132629510778.jpg');
    expect(existsSync(join(thumbnailsDir, 'fb-1690132629510778.jpg'))).toBe(true);
    // Connectors keep existing thumbnails intact so rolling-archive handles pruning after merge
    expect(existsSync(join(thumbnailsDir, 'stale-old.jpg'))).toBe(true);
    expect(existsSync(cacheFilePath)).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(2);

    // Reuse fresh cache 5 hours later without hitting Apify
    const fiveHoursLater = new Date(NOW.getTime() + 5 * 60 * 60 * 1000);
    const second = await facebookConnector.fetchVideos({
      sources: SAMPLE_SOURCES,
      apifyToken: 'secret-apify-token',
      now: fiveHoursLater,
      cacheFilePath,
      thumbnailsDir,
      fetchImpl: fetchMock,
    });

    expect(second.fromCache).toBe(true);
    expect(second.syncMode).toBe('facebook_cached');
    expect(second.videos).toHaveLength(1);
    expect(fetchMock).toHaveBeenCalledTimes(2);

    // Force refresh bypasses cache
    const forced = await facebookConnector.fetchVideos({
      sources: SAMPLE_SOURCES,
      apifyToken: 'secret-apify-token',
      now: fiveHoursLater,
      forceRefresh: true,
      cacheFilePath,
      thumbnailsDir,
      fetchImpl: fetchMock,
    });
    expect(forced.fromCache).toBe(false);
    expect(fetchMock).toHaveBeenCalledTimes(4);
  });

  it('falls back to cached Reels when Apify returns 402 and drops missing local thumbnail paths', async () => {
    const { cacheFilePath, thumbnailsDir } = makeTempPaths();
    mkdirSync(join(cacheFilePath, '..'), { recursive: true });
    writeFileSync(
      cacheFilePath,
      JSON.stringify({
        fetchedAt: '2026-11-27T06:00:00Z',
        actorId: 'apify/facebook-reels-scraper',
        videos: [
          {
            id: 'fb-1690132629510778',
            platform: 'facebook_reels',
            url: 'https://www.facebook.com/reel/1690132629510778',
            title: 'Cached Sugbo Reel',
            creator: { name: 'Sugbo.ph', handle: '@sugboph' },
            thumbnailUrl: './data/thumbnails/facebook/missing.jpg',
            primaryLanguage: 'ceb',
            languages: ['ceb'],
            tags: ['#cebu'],
            metrics: { views: 15000, communityUpvotes: 0 },
            trendingScore: 82,
            source: 'curated_watchlist',
            publishedAt: '2026-11-27T00:00:00Z',
            addedAt: '2026-11-27T06:00:00Z',
          },
        ],
      }),
    );

    const fetchMock = vi.fn(async () => new Response('Quota exceeded', { status: 402 }));

    const result = await facebookConnector.fetchVideos({
      sources: SAMPLE_SOURCES,
      apifyToken: 'secret-apify-token',
      now: NOW,
      cacheFilePath,
      thumbnailsDir,
      fetchImpl: fetchMock,
    });

    expect(result.fromCache).toBe(true);
    expect(result.syncMode).toBe('facebook_cached');
    expect(result.videos).toHaveLength(1);
    expect(result.videos[0].thumbnailUrl).toBeUndefined();
  });

  it('filters out cached watchlist videos from removed Facebook pages immediately', async () => {
    const { cacheFilePath, thumbnailsDir } = makeTempPaths();
    mkdirSync(join(cacheFilePath, '..'), { recursive: true });
    writeFileSync(
      cacheFilePath,
      JSON.stringify({
        fetchedAt: '2026-11-28T10:00:00Z',
        actorId: 'apify/facebook-reels-scraper',
        videos: [
          {
            id: 'fb-1690132629510778',
            platform: 'facebook_reels',
            url: 'https://www.facebook.com/reel/1690132629510778',
            title: 'Active Sugbo Reel',
            creator: { name: 'Sugbo.ph', handle: '@sugboph' },
            primaryLanguage: 'ceb',
            languages: ['ceb'],
            tags: ['#cebu'],
            metrics: { views: 15000, communityUpvotes: 0 },
            trendingScore: 82,
            source: 'curated_watchlist',
            publishedAt: '2026-11-28T05:00:00Z',
            addedAt: '2026-11-28T10:00:00Z',
          },
          {
            id: 'fb-999000111222333',
            platform: 'facebook_reels',
            url: 'https://www.facebook.com/reel/999000111222333',
            title: 'Removed Page Reel',
            creator: { name: 'The Chui Show', handle: '@TheChuiShow' },
            primaryLanguage: 'ceb',
            languages: ['ceb'],
            tags: ['#cebu'],
            metrics: { views: 90000, communityUpvotes: 0 },
            trendingScore: 95,
            source: 'curated_watchlist',
            publishedAt: '2026-11-28T05:00:00Z',
            addedAt: '2026-11-28T10:00:00Z',
          },
        ],
      }),
    );

    const fetchMock = vi.fn();
    const result = await facebookConnector.fetchVideos({
      sources: SAMPLE_SOURCES,
      apifyToken: 'secret-apify-token',
      now: NOW,
      cacheFilePath,
      thumbnailsDir,
      fetchImpl: fetchMock,
    });

    expect(result.fromCache).toBe(true);
    expect(result.videos.map((v) => v.id)).toEqual(['fb-1690132629510778']);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
