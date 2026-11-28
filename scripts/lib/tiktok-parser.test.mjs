import { describe, expect, it } from 'vitest';
import {
  calculateTikTokBreakoutScore,
  extractTikTokVideoId,
  normalizeTikTokApifyItems,
} from './tiktok-parser.mjs';

const NOW = new Date('2026-11-28T12:00:00Z');

const SAMPLE_SOURCES = {
  hashtags: [
    {
      tag: 'bisayangdako',
      primaryLanguage: 'ceb',
      languages: ['ceb'],
      signals: ['#bisayangdako', 'TikTok Cebuano hashtag'],
    },
    {
      tag: 'cebu',
      primaryLanguage: 'ceb',
      languages: ['ceb', 'en'],
      signals: ['#cebu', 'TikTok Cebuano hashtag'],
    },
  ],
  profiles: [
    {
      handle: '@almoralde',
      name: 'Al Moralde',
      primaryLanguage: 'ceb',
      languages: ['ceb', 'en'],
      tags: ['#bisaya', '#cebu'],
    },
  ],
};

describe('tiktok-parser', () => {
  it('extracts numeric TikTok video IDs from direct id or webVideoUrl', () => {
    expect(extractTikTokVideoId({ id: '7441234567890123456' })).toBe('7441234567890123456');
    expect(
      extractTikTokVideoId({
        webVideoUrl: 'https://www.tiktok.com/@almoralde/video/7441999988887777666?is_from_webapp=1',
      }),
    ).toBe('7441999988887777666');
    expect(extractTikTokVideoId({ text: 'missing id' })).toBeNull();
  });

  it('awards breakout bonus and rising status for small creators going viral', () => {
    const viralSmallCreator = calculateTikTokBreakoutScore({
      views: 45000,
      likes: 3200,
      comments: 140,
      shares: 900,
      followers: 4000,
      publishedAt: '2026-11-26T12:00:00Z',
      now: NOW,
    });

    const normalLargeCreator = calculateTikTokBreakoutScore({
      views: 45000,
      likes: 3200,
      comments: 140,
      shares: 100,
      followers: 500000,
      publishedAt: '2026-11-26T12:00:00Z',
      now: NOW,
    });

    expect(viralSmallCreator.playToFollowerRatio).toBe(11.25);
    expect(viralSmallCreator.isRising).toBe(true);
    expect(viralSmallCreator.trendingScore).toBeGreaterThan(normalLargeCreator.trendingScore);
  });

  it('normalizes Apify TikTok items, merges duplicates, and filters long videos', () => {
    const rawItems = [
      {
        id: '7441111111111111111',
        text: 'Lami kaayo ang lechon sa Cebu bai! #bisayangdako #cebu',
        createTimeISO: '2026-11-27T10:00:00.000Z',
        webVideoUrl: 'https://www.tiktok.com/@smallcreator/video/7441111111111111111',
        videoMeta: {
          duration: 32,
          coverUrl: 'https://p16-sign-sg.tiktokcdn.com/cover1.jpg',
        },
        authorMeta: {
          name: 'smallcreator',
          nickName: 'Small Creator Cebu',
          fans: 2500,
        },
        playCount: 25000,
        diggCount: 1900,
        commentCount: 85,
        shareCount: 450,
        hashtags: [{ name: 'bisayangdako' }, { name: 'cebu' }],
      },
      {
        // Duplicate returned by second hashtag query
        id: '7441111111111111111',
        text: 'Lami kaayo ang lechon sa Cebu bai! #bisayangdako #cebu',
        createTimeISO: '2026-11-27T10:00:00.000Z',
        webVideoUrl: 'https://www.tiktok.com/@smallcreator/video/7441111111111111111',
        authorMeta: { name: 'smallcreator', fans: 2500 },
        playCount: 25000,
        diggCount: 1900,
      },
      {
        id: '7442222222222222222',
        text: 'Bisaya Conyo skit in IT Park',
        createTime: Math.floor(new Date('2026-11-28T06:00:00Z').getTime() / 1000),
        authorMeta: {
          name: 'almoralde',
          nickname: 'Al Moralde',
          fans: 120000,
        },
        videoMeta: { duration: 48 },
        playCount: 60000,
        diggCount: 4200,
        commentCount: 120,
        shareCount: 300,
      },
      {
        id: '7443333333333333333',
        text: 'Too long podcast clip',
        videoMeta: { duration: 300 },
        authorMeta: { name: 'longpod' },
        playCount: 50000,
      },
    ];

    const normalized = normalizeTikTokApifyItems(rawItems, SAMPLE_SOURCES, NOW, {
      maxDurationSeconds: 180,
    });

    expect(normalized).toHaveLength(2);

    const hashtagItem = normalized.find((v) => v.id === 'tt-7441111111111111111');
    expect(hashtagItem).toBeDefined();
    expect(hashtagItem.platform).toBe('tiktok');
    expect(hashtagItem.source).toBe('connector');
    expect(hashtagItem.embedUrl).toBe(
      'https://www.tiktok.com/player/v1/7441111111111111111?controls=1&description=1&music_info=1',
    );
    expect(hashtagItem.metrics.playToFollowerRatio).toBe(10);
    expect(hashtagItem.discoverySignals).toContain('#bisayangdako');
    expect(hashtagItem.discoverySignals).toContain('Breakout: 10.0x followers');
    expect(hashtagItem.primaryLanguage).toBe('ceb');

    const profileItem = normalized.find((v) => v.id === 'tt-7442222222222222222');
    expect(profileItem).toBeDefined();
    expect(profileItem.source).toBe('curated_watchlist');
    expect(profileItem.creator.handle).toBe('@almoralde');
    expect(profileItem.discoverySignals).toContain('Curated Creator: Al Moralde');
  });
});
