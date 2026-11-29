import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ACTIVE_CONNECTORS } from './connectors/registry.mjs';
import { DEFAULT_QUALITY_RULES, isBlockedVideo } from './lib/quality-filter.mjs';
import {
  DEFAULT_ARCHIVE_RULES,
  hydrateAndPruneLocalThumbnails,
  mergeWithRollingArchive,
} from './lib/rolling-archive.mjs';
import { parseEnvFile } from './lib/youtube-parser.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = resolve(__dirname, '..');
const ENV_PATH = resolve(ROOT_DIR, '.env');
const SOURCES_PATH = resolve(ROOT_DIR, 'data', 'sources.json');
const CURATED_PATH = resolve(ROOT_DIR, 'data', 'curated-videos.json');
const OUTPUT_PATH = resolve(ROOT_DIR, 'public', 'data', 'videos.json');
const ARCHIVE_PATH = resolve(ROOT_DIR, '.cache', 'feed-archive.json');
const THUMBNAILS_ROOT_DIR = resolve(ROOT_DIR, 'public', 'data', 'thumbnails');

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

function normalizeHandle(value) {
  return String(value ?? '')
    .trim()
    .toLowerCase()
    .replace(/^@/, '');
}

function buildActiveWatchlistHandles(sources) {
  const youtubeHandles = new Set(
    (sources?.youtubeRssChannels ?? [])
      .map((ch) => normalizeHandle(ch?.handle))
      .filter(Boolean),
  );
  const tiktokHandles = new Set(
    (sources?.tiktokSources?.profiles ?? [])
      .map((p) => normalizeHandle(p?.handle))
      .filter(Boolean),
  );
  const facebookHandles = new Set();
  for (const page of sources?.facebookSources?.pages ?? []) {
    const handle = normalizeHandle(page?.handle);
    if (handle) {
      facebookHandles.add(handle);
    }
    if (typeof page?.url === 'string') {
      try {
        const slug = new URL(page.url).pathname.split('/').filter(Boolean)[0];
        if (slug) {
          facebookHandles.add(normalizeHandle(slug));
        }
      } catch {
        // Ignore malformed page URL
      }
    }
  }

  return {
    youtube_shorts: youtubeHandles,
    tiktok: tiktokHandles,
    facebook_reels: facebookHandles,
  };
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
  const archiveRules = {
    ...DEFAULT_ARCHIVE_RULES,
    ...(sources.archiveRules ?? {}),
  };

  const curatedData = readJsonSafe(CURATED_PATH, { videos: [] });
  const curatedVideos = Array.isArray(curatedData.videos) ? curatedData.videos : [];
  const safeCuratedVideos = curatedVideos.filter((video) => !isBlockedVideo(video, qualityRules));
  const blockedCuratedCount = curatedVideos.length - safeCuratedVideos.length;

  const existingOutput = readJsonSafe(OUTPUT_PATH, null);
  const existingArchive = readJsonSafe(ARCHIVE_PATH, null);
  const archivedVideos = Array.isArray(existingArchive?.videos)
    ? existingArchive.videos
    : existingOutput && !existingOutput.isSampleData && Array.isArray(existingOutput.videos)
      ? existingOutput.videos
      : [];

  const apiKey = process.env.YOUTUBE_API_KEY?.trim();
  const apifyToken = process.env.APIFY_API_TOKEN?.trim();
  const forceTikTokSync =
    process.env.FORCE_TIKTOK_SYNC === '1' || process.env.FORCE_TIKTOK_SYNC === 'true';
  const forceFacebookSync =
    process.env.FORCE_FACEBOOK_SYNC === '1' || process.env.FORCE_FACEBOOK_SYNC === 'true';

  const fetchedVideos = [];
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

  const activeWatchlistHandles = buildActiveWatchlistHandles(sources);

  const archiveResult = mergeWithRollingArchive({
    freshVideos: fetchedVideos,
    archivedVideos,
    curatedVideos: safeCuratedVideos,
    archiveRules,
    qualityRules,
    activeWatchlistHandles,
    now,
  });

  if (archiveResult.videos.length === 0) {
    if (existingOutput?.videos?.length > 0) {
      console.warn(
        'Sync returned 0 videos (likely offline or blocked). Keeping existing public/data/videos.json intact.',
      );
      return;
    }
  }

  const { videos: mergedVideos, removedThumbnailsCount } = hydrateAndPruneLocalThumbnails(
    archiveResult.videos,
    THUMBNAILS_ROOT_DIR,
  );
  const rollingHydrated = hydrateAndPruneLocalThumbnails(
    archiveResult.rollingVideos,
    THUMBNAILS_ROOT_DIR,
  ).videos;

  if (rollingHydrated.length > 0) {
    mkdirSync(dirname(ARCHIVE_PATH), { recursive: true });
    writeFileSync(
      ARCHIVE_PATH,
      `${JSON.stringify({ updatedAt: now.toISOString(), videos: rollingHydrated }, null, 2)}\n`,
      'utf8',
    );
  }

  const rollingPlatforms = new Set(rollingHydrated.map((v) => v.platform));
  const activeConnectors = ACTIVE_CONNECTORS.filter(
    (connector) => Boolean(connectorModes[connector.id]) || rollingPlatforms.has(connector.id),
  ).map((connector) => connector.id);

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

  filteredOutCount += archiveResult.stats.filteredCount;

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
    `Wrote ${mergedVideos.length} videos to public/data/videos.json (mode: ${syncMode}, fresh: ${archiveResult.stats.freshCount}, carriedOver: ${archiveResult.stats.carriedOverCount}, expired: ${archiveResult.stats.expiredCount}, capped: ${archiveResult.stats.cappedCount}, prunedThumbs: ${removedThumbnailsCount}, filteredOut: ${filteredOutCount}, platforms: ${JSON.stringify(platformCounts)}, languages: ${JSON.stringify(langCounts)}).`,
  );
}

main().catch((err) => {
  console.error('Sync failed:', err instanceof Error ? err.message : err);
  process.exitCode = 1;
});
