import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  extractChannelIdFromHtml,
  mergeAndDeduplicateVideos,
  normalizeYouTubeApiItems,
  parseEnvFile,
  parseYouTubeAtomFeed,
} from './lib/youtube-parser.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = resolve(__dirname, '..');
const ENV_PATH = resolve(ROOT_DIR, '.env');
const SOURCES_PATH = resolve(ROOT_DIR, 'data', 'sources.json');
const CURATED_PATH = resolve(ROOT_DIR, 'data', 'curated-videos.json');
const OUTPUT_PATH = resolve(ROOT_DIR, 'public', 'data', 'videos.json');

const REQUEST_HEADERS = {
  'User-Agent': 'sikat-bai-sync/1.0 (+https://github.com/sikat-bai)',
  Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,application/json',
};

function loadLocalEnv() {
  if (!existsSync(ENV_PATH)) {
    return;
  }
  const parsed = parseEnvFile(readFileSync(ENV_PATH, 'utf8'));
  for (const [key, value] of Object.entries(parsed)) {
    if (!process.env[key] && value) {
      process.env[key] = value;
    }
  }
}

function readJsonSafe(filePath, fallback) {
  if (!existsSync(filePath)) {
    return fallback;
  }
  try {
    return JSON.parse(readFileSync(filePath, 'utf8'));
  } catch {
    return fallback;
  }
}

async function fetchFromYouTubeApi(apiKey, queries) {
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
      throw new Error(`YouTube search API failed (${searchRes.status}): ${errorBody.slice(0, 160)}`);
    }

    const searchData = await searchRes.json();
    for (const item of searchData.items ?? []) {
      const videoId = item?.id?.videoId;
      if (videoId && !queryMatchMap.has(videoId)) {
        queryMatchMap.set(videoId, {
          primaryLanguage: entry.primaryLanguage ?? 'ceb',
          languages: entry.languages ?? ['ceb'],
          signals: entry.signals ?? ['YouTube Shorts search'],
        });
      }
    }
  }

  const allIds = [...queryMatchMap.keys()];
  if (allIds.length === 0) {
    return [];
  }

  const detailedItems = [];
  for (let i = 0; i < allIds.length; i += 50) {
    const batch = allIds.slice(i, i + 50);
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

  return normalizeYouTubeApiItems(detailedItems, queryMatchMap, new Date());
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

async function fetchFromYouTubeRss(channels) {
  const collected = [];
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
      const parsed = parseYouTubeAtomFeed(xml, channel, new Date(), 4);
      collected.push(...parsed);
      console.log(`RSS synced ${parsed.length} videos from ${channel.name}`);
    } catch (err) {
      console.warn(
        `Skipping channel ${channel.name ?? channel.handle}: ${err instanceof Error ? err.message : String(err)}`,
      );
    }
  }
  return collected;
}

async function main() {
  loadLocalEnv();

  const sources = readJsonSafe(SOURCES_PATH, {
    youtubeQueries: [],
    youtubeRssChannels: [],
  });
  const curatedData = readJsonSafe(CURATED_PATH, { videos: [] });
  const curatedVideos = Array.isArray(curatedData.videos) ? curatedData.videos : [];

  const apiKey = process.env.YOUTUBE_API_KEY?.trim();
  let fetchedVideos = [];
  let syncMode = 'rss_fallback';

  if (apiKey) {
    try {
      console.log('YOUTUBE_API_KEY detected. Fetching YouTube Shorts via YouTube Data API v3...');
      fetchedVideos = await fetchFromYouTubeApi(apiKey, sources.youtubeQueries ?? []);
      if (fetchedVideos.length > 0) {
        syncMode = 'youtube_api';
      } else {
        console.warn('YouTube Data API returned 0 Shorts; falling back to keyless RSS channels...');
      }
    } catch (err) {
      console.warn(
        `YouTube Data API unavailable (${err instanceof Error ? err.message : 'unknown error'}). Falling back to keyless RSS channels...`,
      );
    }
  } else {
    console.log('No YOUTUBE_API_KEY configured. Using keyless YouTube RSS channel fallback...');
  }

  if (fetchedVideos.length === 0) {
    fetchedVideos = await fetchFromYouTubeRss(sources.youtubeRssChannels ?? []);
    syncMode = fetchedVideos.length > 0 ? 'rss_fallback' : 'curated_only';
  }

  const mergedVideos = mergeAndDeduplicateVideos(fetchedVideos, curatedVideos);

  if (mergedVideos.length === 0) {
    const existing = readJsonSafe(OUTPUT_PATH, null);
    if (existing?.videos?.length > 0) {
      console.warn(
        'Sync returned 0 videos (likely offline or blocked). Keeping existing public/data/videos.json intact.',
      );
      return;
    }
  }

  const payload = {
    updatedAt: new Date().toISOString(),
    isSampleData: false,
    syncMode,
    videos: mergedVideos,
  };

  writeFileSync(OUTPUT_PATH, `${JSON.stringify(payload, null, 2)}\n`, 'utf8');

  const langCounts = mergedVideos.reduce((acc, video) => {
    const code = video.primaryLanguage || 'unknown';
    acc[code] = (acc[code] ?? 0) + 1;
    return acc;
  }, {});

  console.log(
    `Wrote ${mergedVideos.length} videos to public/data/videos.json (mode: ${syncMode}, languages: ${JSON.stringify(langCounts)}).`,
  );
}

main().catch((err) => {
  console.error('Sync failed:', err instanceof Error ? err.message : err);
  process.exitCode = 1;
});
