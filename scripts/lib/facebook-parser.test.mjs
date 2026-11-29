import { describe, expect, it } from 'vitest';
import {
  buildFacebookEmbedUrl,
  calculateFacebookTrendingScore,
  extractFacebookPageKeys,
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

  it('normalizes the live apify/facebook-reels-scraper payload shape and skips error items', () => {
    const liveItems = [
      {
        url: 'https://www.facebook.com/sunstarcebu',
        error: 'not_available',
        errorDescription: 'This content is not available.',
      },
      {
        facebookUrl: 'https://www.facebook.com/sugboph',
        inputUrl: 'https://www.facebook.com/sugboph',
        topLevelUrl: 'https://facebook.com/abc/posts/undefined/',
        topLevelReelUrl: 'https://facebook.com/reel/1698139248421380/',
        shareable_url: 'https://www.facebook.com/reel/1698139248421380',
        text: '',
        time: '2026-11-28T11:00:12.000Z',
        playCountRounded: 9200,
        play_count_reduced: '9.2K',
        track_title: 'Sugbo.ph · Original audio',
        video: {
          id: '1698139248421380',
          first_frame_thumbnail: 'https://scontent.fbcdn.net/frame1.jpg',
          playable_duration_in_ms: 14900,
        },
        playback_video: {
          id: '1698139248421380',
          length_in_second: 14.9,
          permalink_url: 'https://www.facebook.com/reel/1698139248421380/',
          thumbnailImage: {
            uri: 'https://scontent.fbcdn.net/thumb1.jpg',
          },
        },
        video_owner: {
          name: 'Sugbo.ph',
          url: 'https://www.facebook.com/sugboph',
        },
      },
    ];

    const normalized = normalizeFacebookReelsItems(liveItems, SAMPLE_SOURCES, NOW, {
      maxDurationSeconds: 180,
    });

    expect(normalized).toHaveLength(1);
    const reel = normalized[0];
    expect(reel.id).toBe('fb-1698139248421380');
    expect(reel.url).toBe('https://www.facebook.com/reel/1698139248421380');
    expect(reel.title).toBe('Facebook Reel by Sugbo.ph');
    expect(reel.creator.name).toBe('Sugbo.ph');
    expect(reel.thumbnailUrl).toBe('https://scontent.fbcdn.net/thumb1.jpg');
    expect(reel.durationSeconds).toBe(15);
    expect(reel.metrics.views).toBe(9200);
    expect(reel.source).toBe('curated_watchlist');
    expect(reel.embedUrl).toBe(
      'https://www.facebook.com/plugins/video.php?href=https%3A%2F%2Fwww.facebook.com%2Freel%2F1698139248421380&show_text=false&width=360',
    );
  });

  it('extracts page keys and matches /p/ and profile.php?id= Facebook page URLs', () => {
    expect(
      extractFacebookPageKeys(
        'https://www.facebook.com/p/Mika-Bisayang-haponesa-61556407183380/',
      ),
    ).toEqual(['mika-bisayang-haponesa-61556407183380', '61556407183380']);
    expect(
      extractFacebookPageKeys('https://www.facebook.com/profile.php?id=61556407183380'),
    ).toEqual(['61556407183380']);

    const sourcesWithPUrl = {
      pages: [
        {
          url: 'https://www.facebook.com/p/Mika-Bisayang-haponesa-61556407183380/',
          name: 'Mika Bisayang Haponesa',
          handle: '@mikabisayanghaponesa',
          primaryLanguage: 'ceb',
          languages: ['ceb', 'en'],
          tags: ['#bisaya'],
        },
      ],
    };

    const normalized = normalizeFacebookReelsItems(
      [
        {
          inputUrl: 'https://www.facebook.com/p/Mika-Bisayang-haponesa-61556407183380/',
          shareable_url: 'https://www.facebook.com/reel/1677171693868419',
          time: '2026-11-25T09:29:45.000Z',
          playCountRounded: 128000,
          video: { id: '1677171693868419', playable_duration_in_ms: 191000 },
          video_owner: {
            name: 'Mika Bisayang haponesa',
            url: 'https://www.facebook.com/profile.php?id=61556407183380',
          },
        },
      ],
      sourcesWithPUrl,
      NOW,
      { maxDurationSeconds: 300 },
    );

    expect(normalized).toHaveLength(1);
    expect(normalized[0].creator.handle).toBe('@mikabisayanghaponesa');
    expect(normalized[0].discoverySignals).toContain('Curated Page: Mika Bisayang Haponesa');
  });
});
