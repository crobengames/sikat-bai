import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { tiktokConnector } from './tiktok-connector.mjs';

const NOW = new Date('2026-11-28T12:00:00Z');

const SAMPLE_SOURCES = {
  tiktokSources: {
    enabled: true,
    actorId: 'clockworks/tiktok-scraper',
    cacheTtlHours: 20,
    maxItemsPerRun: 36,
    resultsPerPage: 4,
    hashtags: [
      {
        tag: 'bisayangdako',
        primaryLanguage: 'ceb',
        languages: ['ceb'],
        signals: ['#bisayangdako'],
      },
    ],
    profiles: [
      {
        handle: '@almoralde',
        name: 'Al Moralde',
        primaryLanguage: 'ceb',
        languages: ['ceb'],
        tags: ['#bisaya'],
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

describe('tiktok-connector', () => {
  const tempDirs = [];

  function makeTempPaths() {
    const dir = mkdtempSync(join(tmpdir(), 'sikat-bai-tt-'));
    tempDirs.push(dir);
    return {
      cacheFilePath: join(dir, 'cache', 'tiktok-feed.json'),
      thumbnailsDir: join(dir, 'public', 'data', 'thumbnails', 'tiktok'),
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

    const result = await tiktokConnector.fetchVideos({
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
        id: '7441111111111111111',
        text: 'Bisaya humor sa Colon! #bisayangdako',
        createTimeISO: '2026-11-28T04:00:00.000Z',
        webVideoUrl: 'https://www.tiktok.com/@cebucreator/video/7441111111111111111',
        videoMeta: {
          duration: 28,
          coverUrl: 'https://cdn.tiktok.example/cover1.webp',
        },
        authorMeta: { name: 'cebucreator', nickName: 'Cebu Creator', fans: 2000 },
        playCount: 18000,
        diggCount: 1200,
        commentCount: 40,
        shareCount: 250,
        hashtags: [{ name: 'bisayangdako' }],
      },
      {
        id: '7449999999999999999',
        text: 'Free scatter bonus #bisayangdako',
        createTimeISO: '2026-11-28T04:00:00.000Z',
        authorMeta: { name: 'spammer', fans: 500 },
        playCount: 50000,
      },
    ];

    const fetchMock = vi.fn(async (url, init) => {
      if (String(url).includes('api.apify.com')) {
        expect(String(url)).not.toContain('secret-apify-token');
        expect(init?.headers?.Authorization).toBe('Bearer secret-apify-token');
        return new Response(JSON.stringify(apifyPayload), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        });
      }
      return new Response(new Uint8Array([1, 2, 3, 4]), {
        status: 200,
        headers: { 'content-type': 'image/webp' },
      });
    });

    const first = await tiktokConnector.fetchVideos({
      sources: SAMPLE_SOURCES,
      apifyToken: 'secret-apify-token',
      now: NOW,
      cacheFilePath,
      thumbnailsDir,
      fetchImpl: fetchMock,
    });

    expect(first.syncMode).toBe('tiktok_apify');
    expect(first.fromCache).toBe(false);
    expect(first.videos).toHaveLength(1);
    expect(first.stats.rejectedCount).toBe(1);
    expect(first.videos[0].thumbnailUrl).toBe('./data/thumbnails/tiktok/tt-7441111111111111111.webp');
    expect(existsSync(join(thumbnailsDir, 'tt-7441111111111111111.webp'))).toBe(true);
    // Connectors keep existing thumbnails intact so rolling-archive handles pruning after merge
    expect(existsSync(join(thumbnailsDir, 'stale-old.jpg'))).toBe(true);
    expect(existsSync(cacheFilePath)).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(2);

    // Second run 4 hours later should reuse cache without calling Apify
    const fourHoursLater = new Date(NOW.getTime() + 4 * 60 * 60 * 1000);
    const second = await tiktokConnector.fetchVideos({
      sources: SAMPLE_SOURCES,
      apifyToken: 'secret-apify-token',
      now: fourHoursLater,
      cacheFilePath,
      thumbnailsDir,
      fetchImpl: fetchMock,
    });

    expect(second.fromCache).toBe(true);
    expect(second.syncMode).toBe('tiktok_cached');
    expect(second.videos).toHaveLength(1);
    expect(fetchMock).toHaveBeenCalledTimes(2);

    // Force refresh bypasses cache
    const forced = await tiktokConnector.fetchVideos({
      sources: SAMPLE_SOURCES,
      apifyToken: 'secret-apify-token',
      now: fourHoursLater,
      forceRefresh: true,
      cacheFilePath,
      thumbnailsDir,
      fetchImpl: fetchMock,
    });
    expect(forced.fromCache).toBe(false);
    expect(fetchMock).toHaveBeenCalledTimes(4);
  });

  it('falls back to cached videos when Apify returns 402 and drops missing local thumbnail paths', async () => {
    const { cacheFilePath, thumbnailsDir } = makeTempPaths();
    mkdirSync(join(cacheFilePath, '..'), { recursive: true });
    writeFileSync(
      cacheFilePath,
      JSON.stringify({
        fetchedAt: '2026-11-27T06:00:00Z', // 30h old -> past 20h TTL, within 7d fallback
        actorId: 'clockworks/tiktok-scraper',
        videos: [
          {
            id: 'tt-7441111111111111111',
            platform: 'tiktok',
            url: 'https://www.tiktok.com/@cebucreator/video/7441111111111111111',
            title: 'Cached Cebuano Video',
            creator: { name: 'Cebu Creator', handle: '@cebucreator' },
            thumbnailUrl: './data/thumbnails/tiktok/missing-file.jpg',
            primaryLanguage: 'ceb',
            languages: ['ceb'],
            tags: ['#bisaya'],
            metrics: { views: 12000, communityUpvotes: 0 },
            trendingScore: 80,
            source: 'connector',
            publishedAt: '2026-11-27T00:00:00Z',
            addedAt: '2026-11-27T06:00:00Z',
          },
        ],
      }),
    );

    const fetchMock = vi.fn(async () => new Response('Quota exceeded', { status: 402 }));

    const result = await tiktokConnector.fetchVideos({
      sources: SAMPLE_SOURCES,
      apifyToken: 'secret-apify-token',
      now: NOW,
      cacheFilePath,
      thumbnailsDir,
      fetchImpl: fetchMock,
    });

    expect(result.fromCache).toBe(true);
    expect(result.syncMode).toBe('tiktok_cached');
    expect(result.videos).toHaveLength(1);
    expect(result.videos[0].thumbnailUrl).toBeUndefined();
  });
});
