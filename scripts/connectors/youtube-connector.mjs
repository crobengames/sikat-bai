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

async function fetchRssWatchlistEntries(channels, now, maxEntries = 4) {
  const parsedVideos = [];
  const entriesByVideoId = new Map();

  for (const channel of channels) {
    try {
      const channelId = await resolveChannelId(channel);
      if (!channelId) {
        console.warn(`Could not find channel ID for ${channel.handle ?? channel.name}`);
        continue;
      }
      const rssRes = await fetch(
        `https://www.youtube.com/feeds/videos.xml?channel_id=${encodeURIComponent(channelId)}`,
        { headers: REQUEST_HEADERS },
      );
      if (!rssRes.ok) {
        console.warn(`RSS fetch failed for ${channel.name} (${rssRes.status})`);
        continue;
      }
      const xml = await rssRes.text();
      const parsed = parseYouTubeAtomFeed(xml, channel, now, maxEntries);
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

  return { parsedVideos, entriesByVideoId };
}

async function fetchSearchMatches(apiKey, queries) {
  const publishedAfter = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000).toISOString();
  const queryMatchMap = new Map();

  for (const entry of queries) {
    const params = new URLSearchParams({
      part: 'snippet',
      type: 'video',
      videoDuration: 'short',
      order: 'viewCount',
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
        const queryMatchMap = await fetchSearchMatches(apiKey, queries);
        const searchIdsCount = queryMatchMap.size;

        rssCache = await fetchRssWatchlistEntries(channels, now, 4);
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

    const rssResult = rssCache ?? (await fetchRssWatchlistEntries(channels, now, 4));
    const filteredRss = filterQualityVideos(rssResult.parsedVideos, qualityRules, now);

    return {
      videos: filteredRss.accepted,
      syncMode: filteredRss.accepted.length > 0 ? 'rss_fallback' : 'curated_only',
      stats: {
        rawCount: rssResult.parsedVideos.length,
        acceptedCount: filteredRss.accepted.length,
        rejectedCount: filteredRss.rejectedCount,
        reasonCounts: filteredRss.reasonCounts,
      },
    };
  },
};
