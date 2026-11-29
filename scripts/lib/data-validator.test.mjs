import { describe, expect, it } from 'vitest';
import {
  detectLeakedSecrets,
  validateLanguagesData,
  validateSourcesData,
  validateVideosCollection,
} from './data-validator.mjs';

describe('data-validator', () => {
  it('validates languages data and requires Cebuano (ceb)', () => {
    expect(
      validateLanguagesData([
        { code: 'ceb', label: 'Cebuano', nativeLabel: 'Bisaya', isDefault: true },
        { code: 'en', label: 'English', nativeLabel: 'English', isDefault: false },
      ]),
    ).toEqual({ valid: true, errors: [] });

    const missingCeb = validateLanguagesData([
      { code: 'en', label: 'English', nativeLabel: 'English' },
    ]);
    expect(missingCeb.valid).toBe(false);
    expect(missingCeb.errors.some((e) => e.includes('ceb'))).toBe(true);
  });

  it('validates sources.json queries, channels, and qualityRules', () => {
    const valid = validateSourcesData(
      {
        youtubeQueries: [
          {
            query: '#bisaya #shorts',
            primaryLanguage: 'ceb',
            languages: ['ceb'],
            order: 'viewCount',
            publishedAfterDays: 7,
          },
        ],
        youtubeRssChannels: [
          {
            handle: '@vicdesucatan',
            name: 'Vic Desucatan',
            primaryLanguage: 'ceb',
            languages: ['ceb'],
          },
        ],
        tiktokSources: {
          enabled: true,
          actorId: 'clockworks/tiktok-scraper',
          cacheTtlHours: 20,
          maxItemsPerRun: 36,
          resultsPerPage: 4,
          hashtags: [
            { tag: 'bisayangdako', primaryLanguage: 'ceb', languages: ['ceb'] },
          ],
          profiles: [
            { handle: '@almoralde', name: 'Al Moralde', primaryLanguage: 'ceb', languages: ['ceb'] },
          ],
        },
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
              primaryLanguage: 'ceb',
              languages: ['ceb', 'en'],
            },
          ],
        },
        archiveRules: {
          enabled: true,
          retentionDays: 14,
          maxPerPlatform: 60,
          maxPerCreator: 2,
          maxTotalVideos: 180,
        },
        qualityRules: {
          minSearchViews: 1000,
          minWatchlistViews: 0,
          maxAgeDays: 21,
          maxWatchlistAgeDays: 45,
          maxDurationSeconds: 180,
          platformOverrides: {
            facebook_reels: {
              maxDurationSeconds: 300,
              maxWatchlistAgeDays: 0,
            },
          },
          blockedKeywords: ['scatter'],
          blockedChannelIds: [],
          blockedChannelHandles: [],
        },
      },
      ['ceb', 'tl', 'hil', 'en'],
    );
    expect(valid).toEqual({ valid: true, errors: [] });

    const invalid = validateSourcesData(
      {
        youtubeQueries: [
          { query: '', primaryLanguage: 'xx', languages: ['xx'], order: 'bad', publishedAfterDays: 99 },
        ],
        youtubeRssChannels: [{ name: 'No Handle', primaryLanguage: 'ceb', languages: ['ceb'] }],
        tiktokSources: {
          enabled: 'yes',
          actorId: '',
          cacheTtlHours: 0,
          maxItemsPerRun: 500,
          resultsPerPage: 50,
          hashtags: [{ tag: '', primaryLanguage: 'xx', languages: ['xx'] }],
          profiles: [{ handle: '', name: '', primaryLanguage: 'xx', languages: ['xx'] }],
        },
        facebookSources: {
          enabled: 'yes',
          actorId: '',
          cacheTtlHours: 0,
          maxItemsPerRun: 500,
          resultsLimit: 50,
          pages: [{ url: 'http://facebook.com/sugboph', name: '', primaryLanguage: 'xx', languages: ['xx'] }],
        },
        archiveRules: {
          enabled: 'yes',
          retentionDays: 0,
          maxPerPlatform: 999,
          maxTotalVideos: 0,
        },
        archiveRules: {
          enabled: true,
          retentionDays: 14,
          maxPerPlatform: 60,
          maxTotalVideos: 180,
        },
        qualityRules: {
          minSearchViews: -5,
          minWatchlistViews: 0,
          maxAgeDays: 0,
          maxDurationSeconds: 999,
          platformOverrides: {
            unknown_platform: { maxDurationSeconds: 300 },
          },
          blockedKeywords: 'bad',
          blockedChannelIds: [],
          blockedChannelHandles: [],
        },
      },
      ['ceb', 'en'],
    );
    expect(invalid.valid).toBe(false);
    expect(invalid.errors.some((e) => e.includes('maxItemsPerRun'))).toBe(true);
    expect(invalid.errors.length).toBeGreaterThanOrEqual(10);
  });

  it('validates video collections and catches invalid URLs, platforms, and duplicates', () => {
    const baseVideo = {
      id: 'yt-123',
      platform: 'youtube_shorts',
      url: 'https://www.youtube.com/shorts/123',
      title: 'Sample Short',
      creator: { name: 'Creator' },
      primaryLanguage: 'ceb',
      languages: ['ceb'],
      tags: [],
      metrics: { communityUpvotes: 0 },
      trendingScore: 80,
      source: 'youtube_api',
      publishedAt: '2026-11-28T00:00:00Z',
      addedAt: '2026-11-28T01:00:00Z',
    };

    expect(validateVideosCollection([baseVideo], ['ceb', 'en'], 'test')).toEqual({
      valid: true,
      errors: [],
    });

    const broken = validateVideosCollection(
      [
        baseVideo,
        {
          ...baseVideo,
          platform: 'unknown_app',
          url: 'http://insecure.example.com/v',
        },
      ],
      ['ceb', 'en'],
      'test',
    );
    expect(broken.valid).toBe(false);
    expect(broken.errors.some((e) => e.includes('duplicate id'))).toBe(true);
    expect(broken.errors.some((e) => e.includes('invalid platform'))).toBe(true);
    expect(broken.errors.some((e) => e.includes('non-HTTPS url'))).toBe(true);
  });

  it('detects accidental secret patterns in static JSON text', () => {
    const clean = detectLeakedSecrets('{"query": "#bisaya #shorts"}');
    expect(clean).toEqual([]);

    const fakeGoogleKey = `AIza${'A1b2C3d4E5f6G7h8I9j0K1l2M3n4O5p6Q7r8S'}`;
    const leaked = detectLeakedSecrets(`{"key": "${fakeGoogleKey}"}`);
    expect(leaked.length).toBe(1);
    expect(leaked[0]).toContain('Google API key');

    const fakeApifyToken = `apify_api_${'A1b2C3d4E5f6G7h8I9j0K1l2M3n4'}`;
    const leakedApify = detectLeakedSecrets(`{"token": "${fakeApifyToken}"}`);
    expect(leakedApify.length).toBe(1);
    expect(leakedApify[0]).toContain('Apify API token');
  });
});
