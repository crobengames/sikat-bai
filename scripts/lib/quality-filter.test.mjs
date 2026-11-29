import { describe, expect, it } from 'vitest';
import {
  evaluateVideoQuality,
  filterQualityVideos,
  isBlockedVideo,
} from './quality-filter.mjs';

const RULES = {
  minSearchViews: 1000,
  minWatchlistViews: 0,
  maxAgeDays: 21,
  maxDurationSeconds: 180,
  blockedKeywords: ['online casino', 'scatter', 'jili'],
  blockedChannelIds: ['UCspammer999'],
  blockedChannelHandles: ['@SpamAccount'],
};

const NOW = new Date('2026-11-28T12:00:00Z');

describe('quality-filter', () => {
  it('blocks videos matching spam keywords, blocked channels, handles, or long durations', () => {
    expect(
      isBlockedVideo(
        {
          title: 'Legit Scatter Win Online Casino PH',
          creator: { name: 'Promo' },
          tags: [],
        },
        RULES,
      ),
    ).toBe(true);

    expect(
      isBlockedVideo(
        {
          title: 'Normal Short',
          creator: { name: 'Spammer', url: 'https://www.youtube.com/channel/UCspammer999' },
          tags: [],
        },
        RULES,
      ),
    ).toBe(true);

    expect(
      isBlockedVideo(
        {
          title: 'Normal Short',
          creator: { name: 'Spammer', handle: 'spamaccount' },
          tags: [],
        },
        RULES,
      ),
    ).toBe(true);

    expect(
      isBlockedVideo(
        {
          title: 'Too Long Video',
          creator: { name: 'Creator' },
          durationSeconds: 240,
          tags: [],
        },
        RULES,
      ),
    ).toBe(true);

    expect(
      isBlockedVideo(
        {
          title: 'Kaon Ta Bai Cebu Lechon',
          creator: { name: 'Cebu Eats', handle: '@cebueats' },
          durationSeconds: 45,
          tags: ['#bisaya'],
        },
        RULES,
      ),
    ).toBe(false);
  });

  it('enforces minimum views and age limits on open youtube_api search results, while trusting curated_watchlist', () => {
    const lowViewSearch = {
      id: 'yt-low',
      source: 'youtube_api',
      title: 'My 12-view vlog',
      creator: { name: 'Random' },
      metrics: { views: 120, communityUpvotes: 0 },
      publishedAt: '2026-11-28T06:00:00Z',
    };
    expect(evaluateVideoQuality(lowViewSearch, RULES, NOW)).toEqual({
      ok: false,
      reason: 'below_min_search_views',
    });

    const staleSearch = {
      id: 'yt-old',
      source: 'youtube_api',
      title: 'Old Bisaya Short',
      creator: { name: 'Old Channel' },
      metrics: { views: 25000, communityUpvotes: 0 },
      publishedAt: '2026-10-01T00:00:00Z',
    };
    expect(evaluateVideoQuality(staleSearch, RULES, NOW)).toEqual({
      ok: false,
      reason: 'stale_search_video',
    });

    const freshWatchlist = {
      id: 'yt-watch',
      source: 'curated_watchlist',
      title: 'Fresh Cebuano Creator Upload',
      creator: { name: 'BAI TV', handle: '@BAITVcebu' },
      metrics: { views: 350, communityUpvotes: 0 },
      publishedAt: '2026-11-28T11:30:00Z',
    };
    expect(evaluateVideoQuality(freshWatchlist, RULES, NOW)).toEqual({ ok: true });

    const staleWatchlist = {
      id: 'yt-watch-old',
      source: 'curated_watchlist',
      title: 'Old Inactive Channel Upload',
      creator: { name: 'BAI TV', handle: '@BAITVcebu' },
      metrics: { views: 5000, communityUpvotes: 0 },
      publishedAt: '2026-09-01T00:00:00Z',
    };
    expect(
      evaluateVideoQuality(staleWatchlist, { ...RULES, maxWatchlistAgeDays: 45 }, NOW),
    ).toEqual({
      ok: false,
      reason: 'stale_watchlist_video',
    });

    const rulesWithFbOverride = {
      ...RULES,
      maxWatchlistAgeDays: 45,
      platformOverrides: {
        facebook_reels: {
          maxDurationSeconds: 300,
          maxWatchlistAgeDays: 0,
        },
      },
    };
    const fbLongerReel = {
      id: 'fb-215s',
      platform: 'facebook_reels',
      source: 'curated_watchlist',
      title: 'Mika Bisayang Haponesa Vlog Reel',
      creator: { name: 'Mika Bisayang Haponesa', handle: '@mikabisayanghaponesa' },
      durationSeconds: 215,
      metrics: { views: 128000, communityUpvotes: 0 },
      publishedAt: '2026-06-01T00:00:00Z',
    };
    expect(evaluateVideoQuality(fbLongerReel, rulesWithFbOverride, NOW)).toEqual({ ok: true });

    const fbLivestream = {
      ...fbLongerReel,
      id: 'fb-stream',
      durationSeconds: 4000,
    };
    expect(evaluateVideoQuality(fbLivestream, rulesWithFbOverride, NOW)).toEqual({
      ok: false,
      reason: 'exceeds_max_duration',
    });

    const yt215s = {
      ...fbLongerReel,
      id: 'yt-215s',
      platform: 'youtube_shorts',
    };
    expect(evaluateVideoQuality(yt215s, rulesWithFbOverride, NOW)).toEqual({
      ok: false,
      reason: 'exceeds_max_duration',
    });

    const lowViewConnector = {
      id: 'tt-low',
      source: 'connector',
      title: 'Low-view TikTok hashtag clip',
      creator: { name: 'Random TikToker' },
      metrics: { views: 250, communityUpvotes: 0 },
      publishedAt: '2026-11-28T06:00:00Z',
    };
    expect(evaluateVideoQuality(lowViewConnector, RULES, NOW)).toEqual({
      ok: false,
      reason: 'below_min_search_views',
    });
  });

  it('summarizes accepted and rejected reason counts in filterQualityVideos', () => {
    const result = filterQualityVideos(
      [
        {
          id: 'yt-good',
          source: 'youtube_api',
          title: 'Trending Bisaya Short',
          creator: { name: 'Creator' },
          metrics: { views: 15000 },
          publishedAt: '2026-11-27T12:00:00Z',
        },
        {
          id: 'yt-spam',
          source: 'youtube_api',
          title: 'Free Jili Bonus',
          creator: { name: 'Bot' },
          metrics: { views: 50000 },
          publishedAt: '2026-11-27T12:00:00Z',
        },
        {
          id: 'yt-tiny',
          source: 'youtube_api',
          title: 'Low views',
          creator: { name: 'Bot' },
          metrics: { views: 20 },
          publishedAt: '2026-11-27T12:00:00Z',
        },
      ],
      RULES,
      NOW,
    );

    expect(result.accepted.map((v) => v.id)).toEqual(['yt-good']);
    expect(result.rejectedCount).toBe(2);
    expect(result.reasonCounts).toEqual({
      blocked_keyword: 1,
      below_min_search_views: 1,
    });
  });
});
