import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ACTIVE_CONNECTORS } from './connectors/registry.mjs';
import { DEFAULT_QUALITY_RULES, isBlockedVideo } from './lib/quality-filter.mjs';
import { mergeAndDeduplicateVideos, parseEnvFile } from './lib/youtube-parser.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = resolve(__dirname, '..');
const ENV_PATH = resolve(ROOT_DIR, '.env');
const SOURCES_PATH = resolve(ROOT_DIR, 'data', 'sources.json');
const CURATED_PATH = resolve(ROOT_DIR, 'data', 'curated-videos.json');
const OUTPUT_PATH = resolve(ROOT_DIR, 'public', 'data', 'videos.json');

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

async function main() {
  loadLocalEnv();

  const now = new Date();
  const sources = readJsonSafe(SOURCES_PATH, {
    youtubeQueries: [],
    youtubeRssChannels: [],
    qualityRules: DEFAULT_QUALITY_RULES,
  });
  const qualityRules = {
    ...DEFAULT_QUALITY_RULES,
    ...(sources.qualityRules ?? {}),
  };

  const curatedData = readJsonSafe(CURATED_PATH, { videos: [] });
  const curatedVideos = Array.isArray(curatedData.videos) ? curatedData.videos : [];
  const safeCuratedVideos = curatedVideos.filter((video) => !isBlockedVideo(video, qualityRules));
  const blockedCuratedCount = curatedVideos.length - safeCuratedVideos.length;

  const apiKey = process.env.YOUTUBE_API_KEY?.trim();
  const apifyToken = process.env.APIFY_API_TOKEN?.trim();
  const forceTikTokSync =
    process.env.FORCE_TIKTOK_SYNC === '1' || process.env.FORCE_TIKTOK_SYNC === 'true';
  const forceFacebookSync =
    process.env.FORCE_FACEBOOK_SYNC === '1' || process.env.FORCE_FACEBOOK_SYNC === 'true';

  const fetchedVideos = [];
  const activeConnectors = [];
  const connectorModes = {};
  let filteredOutCount = blockedCuratedCount;

  for (const connector of ACTIVE_CONNECTORS) {
    const forceRefresh =
      connector.id === 'tiktok'
        ? forceTikTokSync
        : connector.id === 'facebook_reels'
          ? forceFacebookSync
          : false;
    const result = await connector.fetchVideos({
      sources,
      apiKey,
      apifyToken,
      now,
      forceRefresh,
    });
    if (Array.isArray(result.videos) && result.videos.length > 0) {
      fetchedVideos.push(...result.videos);
      activeConnectors.push(connector.id);
      if (result.syncMode) {
        connectorModes[connector.id] = result.syncMode;
      }
    }
    filteredOutCount += result.stats?.rejectedCount ?? 0;

    if (result.stats?.rejectedCount > 0) {
      console.log(
        `${connector.name} quality filter removed ${result.stats.rejectedCount} videos (${JSON.stringify(result.stats.reasonCounts)}).`,
      );
    }
  }

  let syncMode = 'curated_only';
  if (activeConnectors.length >= 2) {
    syncMode = 'multi_platform';
  } else if (activeConnectors.length === 1) {
    const onlyId = activeConnectors[0];
    if (onlyId === 'tiktok') {
      syncMode = 'tiktok_apify';
    } else if (onlyId === 'facebook_reels') {
      syncMode = 'facebook_apify';
    } else {
      syncMode = connectorModes[onlyId] ?? 'curated_only';
    }
  }

  const mergedVideos = mergeAndDeduplicateVideos(fetchedVideos, safeCuratedVideos);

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
    updatedAt: now.toISOString(),
    isSampleData: false,
    syncMode,
    stats: {
      filteredOutCount,
      activeConnectors,
    },
    videos: mergedVideos,
  };

  writeFileSync(OUTPUT_PATH, `${JSON.stringify(payload, null, 2)}\n`, 'utf8');

  const langCounts = mergedVideos.reduce((acc, video) => {
    const code = video.primaryLanguage || 'unknown';
    acc[code] = (acc[code] ?? 0) + 1;
    return acc;
  }, {});

  const platformCounts = mergedVideos.reduce((acc, video) => {
    const platform = video.platform || 'unknown';
    acc[platform] = (acc[platform] ?? 0) + 1;
    return acc;
  }, {});

  console.log(
    `Wrote ${mergedVideos.length} videos to public/data/videos.json (mode: ${syncMode}, filteredOut: ${filteredOutCount}, platforms: ${JSON.stringify(platformCounts)}, languages: ${JSON.stringify(langCounts)}).`,
  );
}

main().catch((err) => {
  console.error('Sync failed:', err instanceof Error ? err.message : err);
  process.exitCode = 1;
});
