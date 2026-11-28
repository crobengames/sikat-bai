import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DEFAULT_QUALITY_RULES, filterQualityVideos } from '../lib/quality-filter.mjs';
import { normalizeTikTokApifyItems } from '../lib/tiktok-parser.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = resolve(__dirname, '../..');
const DEFAULT_CACHE_PATH = resolve(ROOT_DIR, '.cache', 'tiktok-feed.json');
const DEFAULT_THUMBNAILS_DIR = resolve(ROOT_DIR, 'public', 'data', 'thumbnails', 'tiktok');
const MAX_STALE_CACHE_DAYS = 7;

export function formatActorSlug(actorId) {
  return String(actorId || 'clockworks/tiktok-scraper')
    .trim()
    .replace('/', '~');
}

function emptyStats() {
  return {
    rawCount: 0,
    acceptedCount: 0,
    rejectedCount: 0,
    reasonCounts: {},
  };
}

function readCacheSafe(cacheFilePath) {
  if (!cacheFilePath || !existsSync(cacheFilePath)) {
    return null;
  }
  try {
    return JSON.parse(readFileSync(cacheFilePath, 'utf8'));
  } catch {
    return null;
  }
}

function hydrateCachedVideos(cachedVideos, thumbnailsDir, qualityRules, now) {
  const hydrated = (cachedVideos ?? []).map((video) => {
    const prefix = './data/thumbnails/tiktok/';
    if (
      typeof video?.thumbnailUrl === 'string' &&
      video.thumbnailUrl.startsWith(prefix) &&
      thumbnailsDir
    ) {
      const filename = video.thumbnailUrl.slice(prefix.length);
      if (!existsSync(join(thumbnailsDir, filename))) {
        const copy = { ...video };
        delete copy.thumbnailUrl;
        return copy;
      }
    }
    return video;
  });

  return filterQualityVideos(hydrated, qualityRules, now);
}

function cleanOldThumbnails(thumbnailsDir) {
  if (!existsSync(thumbnailsDir)) {
    return;
  }
  for (const entry of readdirSync(thumbnailsDir)) {
    try {
      unlinkSync(join(thumbnailsDir, entry));
    } catch {
      // Ignore transient unlink issues
    }
  }
}

function resolveImageExtension(contentType) {
  const lower = String(contentType ?? '').toLowerCase();
  if (lower.includes('image/webp')) {
    return '.webp';
  }
  if (lower.includes('image/png')) {
    return '.png';
  }
  return '.jpg';
}

async function cacheThumbnailsLocally(videos, thumbnailsDir, fetchImpl) {
  if (!thumbnailsDir || videos.length === 0) {
    return videos;
  }

  mkdirSync(thumbnailsDir, { recursive: true });
  cleanOldThumbnails(thumbnailsDir);

  const updatedVideos = [];
  for (const video of videos) {
    if (
      !video?.thumbnailUrl ||
      typeof video.thumbnailUrl !== 'string' ||
      !video.thumbnailUrl.startsWith('https://')
    ) {
      updatedVideos.push(video);
      continue;
    }

    try {
      const res = await fetchImpl(video.thumbnailUrl, {
        signal: AbortSignal.timeout(10000),
      });
      const contentType = res.headers?.get?.('content-type') ?? '';
      if (!res.ok || !contentType.toLowerCase().startsWith('image/')) {
        updatedVideos.push(video);
        continue;
      }

      const arrayBuffer = await res.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);
      if (buffer.length === 0) {
        updatedVideos.push(video);
        continue;
      }

      const safeId = String(video.id ?? 'tiktok').replace(/[^a-zA-Z0-9_-]/g, '');
      const ext = resolveImageExtension(contentType);
      const filename = `${safeId}${ext}`;
      writeFileSync(join(thumbnailsDir, filename), buffer);

      updatedVideos.push({
        ...video,
        thumbnailUrl: `./data/thumbnails/tiktok/${filename}`,
      });
    } catch {
      updatedVideos.push(video);
    }
  }

  return updatedVideos;
}

function buildFallbackResult(cache, thumbnailsDir, qualityRules, now) {
  if (!cache?.fetchedAt || !Array.isArray(cache.videos) || cache.videos.length === 0) {
    return {
      videos: [],
      syncMode: null,
      fromCache: false,
      stats: emptyStats(),
    };
  }

  const fetchedMs = Date.parse(cache.fetchedAt);
  const ageDays = Number.isNaN(fetchedMs)
    ? Infinity
    : (now.getTime() - fetchedMs) / (1000 * 60 * 60 * 24);
  if (ageDays >= MAX_STALE_CACHE_DAYS) {
    return {
      videos: [],
      syncMode: null,
      fromCache: false,
      stats: emptyStats(),
    };
  }

  const filtered = hydrateCachedVideos(cache.videos, thumbnailsDir, qualityRules, now);
  return {
    videos: filtered.accepted,
    syncMode: filtered.accepted.length > 0 ? 'tiktok_cached' : null,
    fromCache: true,
    stats: {
      rawCount: cache.videos.length,
      acceptedCount: filtered.accepted.length,
      rejectedCount: filtered.rejectedCount,
      reasonCounts: filtered.reasonCounts,
    },
  };
}

export const tiktokConnector = {
  id: 'tiktok',
  name: 'TikTok',
  status: 'optional_apify',

  async fetchVideos({
    sources,
    apifyToken,
    now = new Date(),
    forceRefresh = false,
    cacheFilePath = DEFAULT_CACHE_PATH,
    thumbnailsDir = DEFAULT_THUMBNAILS_DIR,
    fetchImpl = fetch,
  }) {
    const tiktokSources = sources?.tiktokSources;
    if (!tiktokSources?.enabled) {
      return {
        videos: [],
        syncMode: null,
        fromCache: false,
        stats: emptyStats(),
      };
    }

    const hashtags = (tiktokSources.hashtags ?? [])
      .map((entry) => String(entry?.tag ?? '').replace(/^#/, '').trim())
      .filter(Boolean);
    const profiles = (tiktokSources.profiles ?? [])
      .map((entry) => String(entry?.handle ?? '').replace(/^@/, '').trim())
      .filter(Boolean);

    if (hashtags.length === 0 && profiles.length === 0) {
      return {
        videos: [],
        syncMode: null,
        fromCache: false,
        stats: emptyStats(),
      };
    }

    const qualityRules = {
      ...DEFAULT_QUALITY_RULES,
      ...(sources?.qualityRules ?? {}),
    };

    const cache = readCacheSafe(cacheFilePath);
    const cacheTtlHours = Number(tiktokSources.cacheTtlHours ?? 20);
    const cacheAgeHours = cache?.fetchedAt
      ? (now.getTime() - Date.parse(cache.fetchedAt)) / (1000 * 60 * 60)
      : Infinity;

    if (
      !forceRefresh &&
      cache &&
      Number.isFinite(cacheAgeHours) &&
      cacheAgeHours >= 0 &&
      cacheAgeHours < cacheTtlHours &&
      Array.isArray(cache.videos) &&
      cache.videos.length > 0
    ) {
      const filtered = hydrateCachedVideos(cache.videos, thumbnailsDir, qualityRules, now);
      console.log(
        `TikTok daily cache is fresh (${cacheAgeHours.toFixed(1)}h < ${cacheTtlHours}h). Reusing ${filtered.accepted.length} cached TikTok videos.`,
      );
      return {
        videos: filtered.accepted,
        syncMode: filtered.accepted.length > 0 ? 'tiktok_cached' : null,
        fromCache: true,
        stats: {
          rawCount: cache.videos.length,
          acceptedCount: filtered.accepted.length,
          rejectedCount: filtered.rejectedCount,
          reasonCounts: filtered.reasonCounts,
        },
      };
    }

    const token = (apifyToken ?? process.env.APIFY_API_TOKEN ?? '').trim();
    if (!token) {
      console.log('No APIFY_API_TOKEN configured. Skipping TikTok Apify sync.');
      return buildFallbackResult(cache, thumbnailsDir, qualityRules, now);
    }

    const actorId = tiktokSources.actorId || 'clockworks/tiktok-scraper';
    const actorSlug = formatActorSlug(actorId);
    const maxItems = Math.min(100, Math.max(1, Number(tiktokSources.maxItemsPerRun ?? 36)));
    const resultsPerPage = Math.min(20, Math.max(1, Number(tiktokSources.resultsPerPage ?? 4)));

    const endpoint = `https://api.apify.com/v2/actors/${encodeURIComponent(actorSlug)}/run-sync-get-dataset-items?format=json&clean=true&timeout=180&maxItems=${maxItems}`;

    try {
      console.log(
        `Syncing Cebuano TikTok trends via Apify (${actorId}, cap: ${maxItems} items)...`,
      );
      const res = await fetchImpl(endpoint, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          hashtags,
          profiles,
          resultsPerPage,
          shouldDownloadVideos: false,
          shouldDownloadCovers: false,
          shouldDownloadSubtitles: false,
        }),
      });

      if (!res.ok) {
        const errorText = await res.text().catch(() => '');
        if (res.status === 402) {
          console.warn(
            'TikTok Apify sync skipped: free monthly Apify credits appear exhausted (HTTP 402). Falling back gracefully.',
          );
        } else if (res.status === 401) {
          console.warn(
            'TikTok Apify sync skipped: APIFY_API_TOKEN was rejected (HTTP 401). Falling back gracefully.',
          );
        } else {
          console.warn(
            `TikTok Apify sync failed (HTTP ${res.status}): ${errorText.slice(0, 140)}`,
          );
        }
        return buildFallbackResult(cache, thumbnailsDir, qualityRules, now);
      }

      const rawItems = await res.json();
      if (!Array.isArray(rawItems)) {
        console.warn('TikTok Apify sync returned an unexpected non-array payload.');
        return buildFallbackResult(cache, thumbnailsDir, qualityRules, now);
      }

      const normalized = normalizeTikTokApifyItems(rawItems, tiktokSources, now, {
        maxDurationSeconds: qualityRules.maxDurationSeconds,
      });
      const filtered = filterQualityVideos(normalized, qualityRules, now);
      const accepted =
        filtered.accepted.length > 0
          ? await cacheThumbnailsLocally(filtered.accepted, thumbnailsDir, fetchImpl)
          : [];

      if (cacheFilePath) {
        mkdirSync(dirname(cacheFilePath), { recursive: true });
        writeFileSync(
          cacheFilePath,
          `${JSON.stringify(
            {
              fetchedAt: now.toISOString(),
              actorId,
              videos: accepted,
            },
            null,
            2,
          )}\n`,
          'utf8',
        );
      }

      console.log(
        `TikTok Apify synced ${accepted.length} videos (${filtered.rejectedCount} filtered out).`,
      );

      return {
        videos: accepted,
        syncMode: accepted.length > 0 ? 'tiktok_apify' : null,
        fromCache: false,
        stats: {
          rawCount: normalized.length,
          acceptedCount: accepted.length,
          rejectedCount: filtered.rejectedCount,
          reasonCounts: filtered.reasonCounts,
        },
      };
    } catch (err) {
      console.warn(
        `TikTok Apify sync unavailable (${err instanceof Error ? err.message : 'unknown error'}). Falling back gracefully.`,
      );
      return buildFallbackResult(cache, thumbnailsDir, qualityRules, now);
    }
  },
};
