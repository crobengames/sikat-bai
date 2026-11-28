import { describe, expect, it } from 'vitest';
import {
  buildFacebookEmbedUrl,
  calculateFacebookTrendingScore,
  extractFacebookReelId,
  normalizeFacebookReelsItems,
  parseMetricCount,
} from './facebook-parser.mjs';

const NOW = new Date('2026-11-28T12:00:00Z');

const SAMPLE_SOURCES = {
  pages: [
    {
      url: 'https://www.facebook.com/sugboph',
      name: 'Sugbo.ph',
      handle: '@sugboph',
      primaryLanguage: 'ceb',
      languages: ['ceb', 'en'],
      tags: ['#cebu', '#sugbo'],
    },
    {
      url: 'https://www.facebook.com/kalamicebu',
      name: 'Kalami Cebu',
      handle: '@kalamicebu',
      primaryLanguage: 'ceb',
      languages: ['ceb', 'en'],
      tags: ['#cebufood', '#bisaya'],
    },
  ],
};

describe('facebook-parser', () => {
  it('parses integer, comma-separated, and compact metric counts', () => {
    expect(parseMetricCount(4200)).toBe(4200);
    expect(parseMetricCount('12,400')).toBe(12400);
    expect(parseMetricCount('38K')).toBe(38000);
    expect(parseMetricCount('1.5M')).toBe(1500000);
    expect(parseMetricCount('bad')).toBeUndefined();
  });

  it('extracts numeric Facebook Reel IDs and builds Meta plugin embed URLs', () => {
    expect(extractFacebookReelId({ videoId: '1690132629510778' })).toBe('1690132629510778');
    expect(
      extractFacebookReelId({
        short_form_video: { id: '9988776655443322' },
      }),
    ).toBe('9988776655443322');
    expect(
      extractFacebookReelId({
        url: 'https://www.facebook.com/reel/123456789012345/?s=single_unit',
      }),
    ).toBe('123456789012345');
    expect(extractFacebookReelId({ text: 'no reel id' })).toBeNull();

    expect(buildFacebookEmbedUrl('https://www.facebook.com/reel/123456789012345')).toBe(
      'https://www.facebook.com/plugins/video.php?href=https%3A%2F%2Fwww.facebook.com%2Freel%2F123456789012345&show_text=false&width=360',
    );
  });

  it('boosts Facebook Reels score when share velocity is high', () => {
    const highShare = calculateFacebookTrendingScore({
      views: 25000,
      likes: 1500,
      comments: 90,
      shares: 650,
      publishedAt: '2026-11-27T12:00:00Z',
      now: NOW,
    });
    const lowShare = calculateFacebookTrendingScore({
      views: 25000,
      likes: 1500,
      comments: 90,
      shares: 10,
      publishedAt: '2026-11-27T12:00:00Z',
      now: NOW,
    });

    expect(highShare.isRising).toBe(true);
    expect(highShare.trendingScore).toBeGreaterThan(lowShare.trendingScore);
  });

  it('normalizes Apify Facebook Reels items, deduplicates, and filters long videos', () => {
    const rawItems = [
      {
        facebookUrl: 'https://www.facebook.com/sugboph',
        pageName: 'Sugbo.ph',
        videoId: '1690132629510778',
        reelUrl: 'https://www.facebook.com/reel/1690132629510778',
        text: 'Hidden lechon spot sa Cebu! Lami kaayo #cebu #bisaya',
        playCountText: '38K',
        engagement: {
          likesCount: 2400,
          commentsCount: 110,
          sharesCount: 420,
        },
        duration: 42.3,
        creationTime: '2026-11-27T14:30:00Z',
        thumbnailUrl: 'https://scontent.xx.fbcdn.net/v/thumb1.jpg',
      },
      {
        // Duplicate item returned in same batch
        facebookUrl: 'https://www.facebook.com/sugboph',
        videoId: '1690132629510778',
        reelUrl: 'https://www.facebook.com/reel/1690132629510778',
        text: 'Hidden lechon spot sa Cebu! Lami kaayo #cebu #bisaya',
        playCount: 38000,
      },
      {
        facebookUrl: 'https://www.facebook.com/randompage',
        ownerName: 'Random Cebu Page',
        url: 'https://www.facebook.com/reel/5555666677778888',
        text: 'Too long livestream clip',
        duration: 240,
        playCount: 9000,
      },
    ];

    const normalized = normalizeFacebookReelsItems(rawItems, SAMPLE_SOURCES, NOW, {
      maxDurationSeconds: 180,
    });

    expect(normalized).toHaveLength(1);
    const item = normalized[0];
    expect(item.id).toBe('fb-1690132629510778');
    expect(item.platform).toBe('facebook_reels');
    expect(item.source).toBe('curated_watchlist');
    expect(item.creator.name).toBe('Sugbo.ph');
    expect(item.creator.handle).toBe('@sugboph');
    expect(item.metrics.views).toBe(38000);
    expect(item.metrics.likes).toBe(2400);
    expect(item.metrics.shares).toBe(420);
    expect(item.durationSeconds).toBe(42);
    expect(item.embedUrl).toBe(
      'https://www.facebook.com/plugins/video.php?href=https%3A%2F%2Fwww.facebook.com%2Freel%2F1690132629510778&show_text=false&width=360',
    );
    expect(item.discoverySignals).toContain('Curated Page: Sugbo.ph');
    expect(item.primaryLanguage).toBe('ceb');
  });
});
