import { describe, expect, it } from 'vitest';
import {
  calculateTrendingScore,
  detectLanguagesAndSignals,
  extractChannelIdFromHtml,
  mergeAndDeduplicateVideos,
  normalizeYouTubeApiItems,
  parseEnvFile,
  parseIsoDuration,
  parseYouTubeAtomFeed,
} from './youtube-parser.mjs';

describe('youtube-parser', () => {
  it('parses ISO 8601 YouTube durations into seconds', () => {
    expect(parseIsoDuration('PT45S')).toBe(45);
    expect(parseIsoDuration('PT1M30S')).toBe(90);
    expect(parseIsoDuration('PT1H2M5S')).toBe(3725);
    expect(parseIsoDuration('invalid')).toBeUndefined();
    expect(parseIsoDuration('')).toBeUndefined();
  });

  it('parses .env content safely', () => {
    const parsed = parseEnvFile(`
      # comment
      YOUTUBE_API_KEY="test-key-123"
      EMPTY=
    `);
    expect(parsed.YOUTUBE_API_KEY).toBe('test-key-123');
    expect(parsed.EMPTY).toBe('');
  });

  it('extracts YouTube UC channel IDs from HTML', () => {
    expect(
      extractChannelIdFromHtml('<script>{"externalId":"UC1234567890abcdefghij"}</script>'),
    ).toBe('UC1234567890abcdefghij');
    expect(
      extractChannelIdFromHtml('<link href="https://www.youtube.com/feeds/videos.xml?channel_id=UCabcdefghijklmnopqrstuv">'),
    ).toBe('UCabcdefghijklmnopqrstuv');
    expect(extractChannelIdFromHtml('<html>no channel</html>')).toBeNull();
  });

  it('normalizes YouTube API items, filters >180s videos, and detects Cebuano signals', () => {
    const now = new Date('2026-11-27T12:00:00Z');
    const queryMatchMap = new Map([
      [
        'short1',
        {
          primaryLanguage: 'ceb',
          languages: ['ceb'],
          signals: ['#bisaya', 'YouTube Shorts search'],
        },
      ],
    ]);

    const items = [
      {
        id: 'short1',
        snippet: {
          title: 'Kaon Ta Bai sa Cebu! #bisaya #cebufood',
          description: 'Best lechon sa Sugbo',
          channelTitle: 'Cebu Eats',
          channelId: 'UCtest123',
          publishedAt: '2026-11-27T06:00:00Z',
          thumbnails: { high: { url: 'https://i.ytimg.com/vi/short1/hqdefault.jpg' } },
        },
        contentDetails: { duration: 'PT48S' },
        statistics: { viewCount: '52000', likeCount: '3100', commentCount: '120' },
      },
      {
        id: 'long1',
        snippet: {
          title: 'Full 1 Hour Documentary',
          channelTitle: 'Long Doc',
          publishedAt: '2026-11-27T06:00:00Z',
        },
        contentDetails: { duration: 'PT45M' },
        statistics: { viewCount: '10000' },
      },
    ];

    const normalized = normalizeYouTubeApiItems(items, queryMatchMap, now);
    expect(normalized).toHaveLength(1);
    expect(normalized[0]).toMatchObject({
      id: 'yt-short1',
      platform: 'youtube_shorts',
      url: 'https://www.youtube.com/shorts/short1',
      embedUrl: 'https://www.youtube-nocookie.com/embed/short1',
      thumbnailUrl: 'https://i.ytimg.com/vi/short1/hqdefault.jpg',
      primaryLanguage: 'ceb',
      durationSeconds: 48,
      source: 'youtube_api',
    });
    expect(normalized[0].discoverySignals).toContain('#bisaya');
    expect(normalized[0].trendingScore).toBeGreaterThan(50);
  });

  it('parses keyless YouTube Atom XML feeds accurately', () => {
    const now = new Date('2026-11-27T12:00:00Z');
    const sampleXml = `<?xml version="1.0" encoding="UTF-8"?>
      <feed xmlns:yt="http://www.youtube.com/xml/schemas/2015" xmlns:media="http://search.yahoo.com/mrss/">
        <entry>
          <yt:videoId>abc123XYZ</yt:videoId>
          <title>Bisaya Comedy &amp; Vispop Jam #bisaya</title>
          <link rel="alternate" href="https://www.youtube.com/shorts/abc123XYZ"/>
          <author>
            <name>Vic Desucatan</name>
            <uri>https://www.youtube.com/channel/UCvic123</uri>
          </author>
          <published>2026-11-27T05:00:00+00:00</published>
          <media:group>
            <media:thumbnail url="https://i2.ytimg.com/vi/abc123XYZ/hqdefault.jpg" width="480" height="360"/>
            <media:community>
              <media:starRating count="1450"/>
              <media:statistics views="42500"/>
            </media:community>
          </media:group>
        </entry>
      </feed>`;

    const parsed = parseYouTubeAtomFeed(
      sampleXml,
      {
        handle: '@vicdesucatan',
        name: 'Vic Desucatan',
        primaryLanguage: 'ceb',
        languages: ['ceb'],
        tags: ['#bisaya', '#comedy'],
      },
      now,
    );

    expect(parsed).toHaveLength(1);
    expect(parsed[0]).toMatchObject({
      id: 'yt-abc123XYZ',
      title: 'Bisaya Comedy & Vispop Jam #bisaya',
      url: 'https://www.youtube.com/shorts/abc123XYZ',
      embedUrl: 'https://www.youtube-nocookie.com/embed/abc123XYZ',
      thumbnailUrl: 'https://i2.ytimg.com/vi/abc123XYZ/hqdefault.jpg',
      primaryLanguage: 'ceb',
      source: 'curated_watchlist',
      metrics: {
        views: 42500,
        likes: 1450,
        communityUpvotes: 0,
      },
    });
  });

  it('merges curated videos first, deduplicates, and sorts by trending score', () => {
    const curated = [
      {
        id: 'tt-curated-1',
        platform: 'tiktok',
        url: 'https://www.tiktok.com/@bai/video/123',
        title: 'Curated TikTok',
        trendingScore: 99,
      },
    ];
    const fetched = [
      {
        id: 'dup-url',
        platform: 'tiktok',
        url: 'https://www.tiktok.com/@bai/video/123/',
        title: 'Duplicate URL',
        trendingScore: 50,
      },
      {
        id: 'yt-new-2',
        platform: 'youtube_shorts',
        url: 'https://www.youtube.com/shorts/new2',
        title: 'Fresh Short',
        trendingScore: 84,
      },
    ];

    const merged = mergeAndDeduplicateVideos(fetched, curated);
    expect(merged.map((v) => v.id)).toEqual(['tt-curated-1', 'yt-new-2']);
  });

  it('scores recent popular videos higher, tracks viewsPerHour, and marks them as rising', () => {
    const now = new Date('2026-11-27T12:00:00Z');
    const fresh = calculateTrendingScore({
      views: 80000,
      likes: 4000,
      comments: 200,
      publishedAt: '2026-11-27T08:00:00Z',
      now,
    });
    const stale = calculateTrendingScore({
      views: 5000,
      likes: 100,
      comments: 5,
      publishedAt: '2026-11-10T08:00:00Z',
      now,
    });
    expect(fresh.trendingScore).toBeGreaterThan(stale.trendingScore);
    expect(fresh.viewsPerHour).toBe(20000);
    expect(fresh.isRising).toBe(true);
    expect(stale.isRising).toBe(false);
  });

  it('uses word boundaries for Cebuano detection so substrings like Dubai do not false-match', () => {
    const nonCebuano = detectLanguagesAndSignals(
      'Travel vlog in Dubai and Mumbai',
      'en',
      ['en'],
      [],
    );
    expect(nonCebuano.languages).toEqual(['en']);

    const cebuano = detectLanguagesAndSignals(
      'Kaon ta bai sa tindahan',
      'en',
      ['en'],
      [],
    );
    expect(cebuano.languages).toContain('ceb');
    expect(cebuano.discoverySignals.some((s) => s.includes('bai'))).toBe(true);

    const tagalogSikatOrPlaceOnly = detectLanguagesAndSignals(
      'Sikat na artista nasa Cebu at Davao ngayon',
      'tl',
      ['tl'],
      [],
    );
    expect(tagalogSikatOrPlaceOnly.languages).toEqual(['tl']);
    expect(tagalogSikatOrPlaceOnly.languages).not.toContain('ceb');
  });

  it('prefers /shorts/ entries when parsing Atom RSS feeds with preferShorts enabled', () => {
    const now = new Date('2026-11-27T12:00:00Z');
    const mixedXml = `<?xml version="1.0" encoding="UTF-8"?>
      <feed xmlns:yt="http://www.youtube.com/xml/schemas/2015" xmlns:media="http://search.yahoo.com/mrss/">
        <entry>
          <yt:videoId>longVlog1</yt:videoId>
          <title>20 Minute Full Vlog</title>
          <link rel="alternate" href="https://www.youtube.com/watch?v=longVlog1"/>
          <published>2026-11-27T10:00:00+00:00</published>
        </entry>
        <entry>
          <yt:videoId>shortClip1</yt:videoId>
          <title>Quick Bisaya Short</title>
          <link rel="alternate" href="https://www.youtube.com/shorts/shortClip1"/>
          <published>2026-11-27T09:00:00+00:00</published>
        </entry>
      </feed>`;

    const parsed = parseYouTubeAtomFeed(
      mixedXml,
      {
        handle: '@baitvcebu',
        name: 'BAI TV',
        primaryLanguage: 'ceb',
        languages: ['ceb'],
      },
      now,
      3,
      { preferShorts: true },
    );

    expect(parsed).toHaveLength(1);
    expect(parsed[0].id).toBe('yt-shortClip1');
    expect(parsed[0].url).toBe('https://www.youtube.com/shorts/shortClip1');
  });

  it('preserves curated_watchlist source and creator handle during API enrichment', () => {
    const now = new Date('2026-11-27T12:00:00Z');
    const queryMatchMap = new Map([
      [
        'watch1',
        {
          primaryLanguage: 'ceb',
          languages: ['ceb'],
          signals: ['Curated Creator: Vic Desucatan'],
          source: 'curated_watchlist',
          handle: '@vicdesucatan',
          tags: ['#bisaya', '#comedy'],
        },
      ],
    ]);

    const normalized = normalizeYouTubeApiItems(
      [
        {
          id: 'watch1',
          snippet: {
            title: 'Bisaya Acoustic Session',
            channelTitle: 'Vic Desucatan',
            channelId: 'UCvic123',
            publishedAt: '2026-11-27T09:00:00Z',
          },
          contentDetails: { duration: 'PT40S' },
          statistics: { viewCount: '9000', likeCount: '600', commentCount: '25' },
        },
      ],
      queryMatchMap,
      now,
    );

    expect(normalized).toHaveLength(1);
    expect(normalized[0]).toMatchObject({
      source: 'curated_watchlist',
      creator: {
        name: 'Vic Desucatan',
        handle: '@vicdesucatan',
      },
    });
    expect(normalized[0].metrics.viewsPerHour).toBe(3000);
    expect(normalized[0].tags).toContain('#bisaya');
  });
});
