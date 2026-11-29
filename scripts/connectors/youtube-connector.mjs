import {
  extractChannelIdFromHtml,
  normalizeYouTubeApiItems,
  parseYouTubeAtomFeed,
} from '../lib/youtube-parser.mjs';
import { DEFAULT_QUALITY_RULES, filterQualityVideos } from '../lib/quality-filter.mjs';

const REQUEST_HEADERS = {
  'User-Agent': 'sikat-bai-sync/1.0 (+https://github.com/crobengames/sikat-bai)',
  Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,application/json',
};

const VALID_SEARCH_ORDERS = new Set(['viewCount', 'relevance', 'date']);

function normalizeHandle(handle) {
  return String(handle ?? '')
    .trim()
    .toLowerCase()
    .replace(/^@/, '');
}

async function resolveChannelId(channel) {
  if (channel.channelId) {
    return channel.channelId;
  }
  if (!channel.handle) {
    return null;
  }
  const cleanHandle = channel.handle.startsWith('@')
    ? channel.handle
    : `@${channel.handle}`;
  const res = await fetch(`https://www.youtube.com/${cleanHandle}`, {
    headers: REQUEST_HEADERS,
  });
  if (!res.ok) {
    throw new Error(`Failed to resolve ${cleanHandle} (${res.status})`);
  }
  const html = await res.text();
  return extractChannelIdFromHtml(html);
}

async function fetchRssWatchlistEntries(channels, now, maxEntries = 15, options = {}) {
  const parsedVideos = [];
  const entriesByVideoId = new Map();
  const resolvedChannelIds = new Set();

  for (const channel of channels) {
    try {
      const channelId = await resolveChannelId(channel);
      if (!channelId) {
        console.warn(`Could not find channel ID for ${channel.handle ?? channel.name}`);
        continue;
      }
      resolvedChannelIds.add(channelId);
      const rssRes = await fetch(
        `https://www.youtube.com/feeds/videos.xml?channel_id=${encodeURIComponent(channelId)}`,
        { headers: REQUEST_HEADERS },
      );
      if (!rssRes.ok) {
        console.warn(`RSS fetch failed for ${channel.name} (${rssRes.status})`);
        continue;
      }
      const xml = await rssRes.text();
      const parsed = parseYouTubeAtomFeed(xml, channel, now, maxEntries, options);
      for (const item of parsed) {
        const rawVideoId = item.id.replace(/^yt-/, '');
        entriesByVideoId.set(rawVideoId, { channel, item });
      }
      parsedVideos.push(...parsed);
      console.log(`RSS synced ${parsed.length} videos from ${channel.name}`);
    } catch (err) {
      console.warn(
        `Skipping channel ${channel.name ?? channel.handle}: ${err instanceof Error ? err.message : String(err)}`,
      );
    }
  }

  return { parsedVideos, entriesByVideoId, resolvedChannelIds };
}

function selectFallbackRssVideos(parsedVideos, maxPerChannel = 3) {
  const byCreator = new Map();
  for (const video of parsedVideos) {
    const key = normalizeHandle(video.creator?.handle) || video.creator?.name || 'unknown';
    const list = byCreator.get(key) ?? [];
    list.push(video);
    byCreator.set(key, list);
  }

  const selected = [];
  for (const list of byCreator.values()) {
    const shortsOnly = list.filter((video) => video.url?.includes('/shorts/'));
    const chosen = shortsOnly.length > 0 ? shortsOnly : list;
    selected.push(...chosen.slice(0, maxPerChannel));
  }
  return selected;
}

async function fetchSearchMatches(apiKey, queries, now = new Date()) {
  const queryMatchMap = new Map();

  for (const entry of queries) {
    const days =
      typeof entry.publishedAfterDays === 'number' && entry.publishedAfterDays > 0
        ? entry.publishedAfterDays
        : 14;
    const publishedAfter = new Date(
      now.getTime() - days * 24 * 60 * 60 * 1000,
    ).toISOString();
    const order = VALID_SEARCH_ORDERS.has(entry.order) ? entry.order : 'viewCount';

    const params = new URLSearchParams({
      part: 'snippet',
      type: 'video',
      videoDuration: 'short',
      order,
      regionCode: 'PH',
      maxResults: '10',
      publishedAfter,
      q: entry.query,
      key: apiKey,
    });

    const searchRes = await fetch(
      `https://www.googleapis.com/youtube/v3/search?${params.toString()}`,
    );
    if (!searchRes.ok) {
      const errorBody = await searchRes.text().catch(() => '');
      throw new Error(
        `YouTube search API failed (${searchRes.status}): ${errorBody.slice(0, 160)}`,
      );
    }

    const searchData = await searchRes.json();
    for (const item of searchData.items ?? []) {
      const videoId = item?.id?.videoId;
      if (videoId && !queryMatchMap.has(videoId)) {
        queryMatchMap.set(videoId, {
          primaryLanguage: entry.primaryLanguage ?? 'ceb',
          languages: entry.languages ?? ['ceb'],
          signals: [...(entry.signals ?? ['YouTube Shorts search'])],
          source: 'youtube_api',
          channelId: item?.snippet?.channelId,
        });
      }
    }
  }

  return queryMatchMap;
}

async function fetchVideoDetailsBatch(apiKey, videoIds) {
  const detailedItems = [];
  for (let i = 0; i < videoIds.length; i += 50) {
    const batch = videoIds.slice(i, i + 50);
    const detailParams = new URLSearchParams({
      part: 'snippet,contentDetails,statistics',
      id: batch.join(','),
      key: apiKey,
    });

    const detailRes = await fetch(
      `https://www.googleapis.com/youtube/v3/videos?${detailParams.toString()}`,
    );
    if (!detailRes.ok) {
      throw new Error(`YouTube videos API failed (${detailRes.status})`);
    }
    const detailData = await detailRes.json();
    detailedItems.push(...(detailData.items ?? []));
  }
  return detailedItems;
}

export const youtubeConnector = {
  id: 'youtube_shorts',
  name: 'YouTube Shorts',
  status: 'active',

  async fetchVideos({ sources, apiKey, now = new Date() }) {
    const queries = sources?.youtubeQueries ?? [];
    const channels = sources?.youtubeRssChannels ?? [];
    const qualityRules = {
      ...DEFAULT_QUALITY_RULES,
      ...(sources?.qualityRules ?? {}),
    };

    let rssCache = null;

    if (apiKey) {
      try {
        console.log(
          'YOUTUBE_API_KEY detected. Running hybrid YouTube Search + Cebuano Watchlist sync...',
        );
        const queryMatchMap = await fetchSearchMatches(apiKey, queries, now);
        const searchIdsCount = queryMatchMap.size;

        rssCache = await fetchRssWatchlistEntries(channels, now, 15);
        let watchlistOnlyCount = 0;

        for (const [videoId, { channel }] of rssCache.entriesByVideoId.entries()) {
          const curatorSignal = `Curated Creator: ${channel.name}`;
          if (queryMatchMap.has(videoId)) {
            const existing = queryMatchMap.get(videoId);
            existing.signals = [...new Set([...existing.signals, curatorSignal])];
            if (channel.handle && !existing.handle) {
              existing.handle = channel.handle;
            }
            if (Array.isArray(channel.tags)) {
              existing.tags = [...new Set([...(existing.tags ?? []), ...channel.tags])];
            }
          } else {
            watchlistOnlyCount += 1;
            queryMatchMap.set(videoId, {
              primaryLanguage: channel.primaryLanguage ?? 'ceb',
              languages: channel.languages ?? ['ceb'],
              signals: [curatorSignal],
              source: 'curated_watchlist',
              handle: channel.handle,
              tags: channel.tags ?? [],
            });
          }
        }

        for (const [videoId, meta] of queryMatchMap.entries()) {
          if (
            meta.source === 'youtube_api' &&
            !rssCache.entriesByVideoId.has(videoId) &&
            (!meta.channelId || !rssCache.resolvedChannelIds.has(meta.channelId))
          ) {
            meta.signals = [...new Set([...(meta.signals ?? []), 'New Creator Discovery'])];
          }
        }

        const allIds = [...queryMatchMap.keys()];
        if (allIds.length > 0) {
          const detailedItems = await fetchVideoDetailsBatch(apiKey, allIds);
          const normalized = normalizeYouTubeApiItems(detailedItems, queryMatchMap, now, {
            maxDurationSeconds: qualityRules.maxDurationSeconds,
          });
          const filtered = filterQualityVideos(normalized, qualityRules, now);

          if (filtered.accepted.length > 0) {
            const syncMode =
              searchIdsCount > 0 && watchlistOnlyCount > 0
                ? 'youtube_hybrid'
                : 'youtube_api';

            return {
              videos: filtered.accepted,
              syncMode,
              stats: {
                rawCount: normalized.length,
                acceptedCount: filtered.accepted.length,
                rejectedCount: filtered.rejectedCount,
                reasonCounts: filtered.reasonCounts,
              },
            };
          }
        }

        console.warn(
          'YouTube Data API yielded 0 qualifying Shorts; falling back to keyless RSS channels...',
        );
      } catch (err) {
        console.warn(
          `YouTube Data API unavailable (${err instanceof Error ? err.message : 'unknown error'}). Falling back to keyless RSS channels...`,
        );
      }
    } else {
      console.log('No YOUTUBE_API_KEY configured. Using keyless YouTube RSS channel fallback...');
    }

    const fallbackVideos = rssCache
      ? selectFallbackRssVideos(rssCache.parsedVideos, 3)
      : (await fetchRssWatchlistEntries(channels, now, 3, { preferShorts: true })).parsedVideos;
    const filteredRss = filterQualityVideos(fallbackVideos, qualityRules, now);

    return {
      videos: filteredRss.accepted,
      syncMode: filteredRss.accepted.length > 0 ? 'rss_fallback' : 'curated_only',
      stats: {
        rawCount: fallbackVideos.length,
        acceptedCount: filteredRss.accepted.length,
        rejectedCount: filteredRss.rejectedCount,
        reasonCounts: filteredRss.reasonCounts,
      },
    };
  },
};
