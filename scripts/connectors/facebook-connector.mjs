import {
  existsSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { normalizeFacebookReelsItems } from '../lib/facebook-parser.mjs';
import { DEFAULT_QUALITY_RULES, filterQualityVideos } from '../lib/quality-filter.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = resolve(__dirname, '../..');
const DEFAULT_CACHE_PATH = resolve(ROOT_DIR, '.cache', 'facebook-feed.json');
const DEFAULT_THUMBNAILS_DIR = resolve(ROOT_DIR, 'public', 'data', 'thumbnails', 'facebook');
const LOCAL_THUMB_PREFIX = './data/thumbnails/facebook/';
const MAX_STALE_CACHE_DAYS = 7;

export function formatActorSlug(actorId) {
  return String(actorId || 'apify/facebook-reels-scraper')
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

function normalizeSlug(value) {
  return String(value ?? '')
    .trim()
    .toLowerCase()
    .replace(/^@/, '');
}

function getAllowedPageSlugs(pages) {
  const allowed = new Set();
  for (const page of pages ?? []) {
    const handle = normalizeSlug(page?.handle);
    if (handle) {
      allowed.add(handle);
    }
    if (typeof page?.url === 'string') {
      try {
        const slug = new URL(page.url).pathname.split('/').filter(Boolean)[0];
        if (slug) {
          allowed.add(normalizeSlug(slug));
        }
      } catch {
        // Ignore malformed page URL
      }
    }
  }
  return allowed;
}

function isAllowedCachedVideo(video, allowedPageSlugs) {
  if (
    video?.source !== 'curated_watchlist' ||
    !(allowedPageSlugs instanceof Set) ||
    allowedPageSlugs.size === 0
  ) {
    return true;
  }
  const handle = normalizeSlug(video?.creator?.handle);
  if (handle) {
    return allowedPageSlugs.has(handle);
  }
  if (typeof video?.creator?.url === 'string') {
    try {
      const slug = new URL(video.creator.url).pathname.split('/').filter(Boolean)[0];
      if (slug) {
        return allowedPageSlugs.has(normalizeSlug(slug));
      }
    } catch {
      // Ignore malformed creator URL
    }
  }
  return false;
}

function hydrateCachedVideos(
  cachedVideos,
  thumbnailsDir,
  qualityRules,
  now,
  allowedPageSlugs = null,
) {
  const hydrated = (cachedVideos ?? [])
    .filter((video) => isAllowedCachedVideo(video, allowedPageSlugs))
    .map((video) => {
      if (
        typeof video?.thumbnailUrl === 'string' &&
        video.thumbnailUrl.startsWith(LOCAL_THUMB_PREFIX) &&
        thumbnailsDir
      ) {
        const filename = video.thumbnailUrl.slice(LOCAL_THUMB_PREFIX.length);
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

      const safeId = String(video.id ?? 'facebook').replace(/[^a-zA-Z0-9_-]/g, '');
      const ext = resolveImageExtension(contentType);
      const filename = `${safeId}${ext}`;
      writeFileSync(join(thumbnailsDir, filename), buffer);

      updatedVideos.push({
        ...video,
        thumbnailUrl: `${LOCAL_THUMB_PREFIX}${filename}`,
      });
    } catch {
      updatedVideos.push(video);
    }
  }

  return updatedVideos;
}

function buildFallbackResult(
  cache,
  thumbnailsDir,
  qualityRules,
  now,
  allowedPageSlugs = null,
) {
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

  const filtered = hydrateCachedVideos(
    cache.videos,
    thumbnailsDir,
    qualityRules,
    now,
    allowedPageSlugs,
  );
  return {
    videos: filtered.accepted,
    syncMode: filtered.accepted.length > 0 ? 'facebook_cached' : null,
    fromCache: true,
    stats: {
      rawCount: cache.videos.length,
      acceptedCount: filtered.accepted.length,
      rejectedCount: filtered.rejectedCount,
      reasonCounts: filtered.reasonCounts,
    },
  };
}

export const facebookConnector = {
  id: 'facebook_reels',
  name: 'Facebook Reels',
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
    const facebookSources = sources?.facebookSources;
    if (!facebookSources?.enabled) {
      return {
        videos: [],
        syncMode: null,
        fromCache: false,
        stats: emptyStats(),
      };
    }

    const pages = (facebookSources.pages ?? []).filter(
      (entry) => typeof entry?.url === 'string' && entry.url.startsWith('https://'),
    );
    if (pages.length === 0) {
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
    const allowedPageSlugs = getAllowedPageSlugs(pages);

    const cache = readCacheSafe(cacheFilePath);
    const cacheTtlHours = Number(facebookSources.cacheTtlHours ?? 20);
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
      const filtered = hydrateCachedVideos(
        cache.videos,
        thumbnailsDir,
        qualityRules,
        now,
        allowedPageSlugs,
      );
      console.log(
        `Facebook Reels daily cache is fresh (${cacheAgeHours.toFixed(1)}h < ${cacheTtlHours}h). Reusing ${filtered.accepted.length} cached Reels.`,
      );
      return {
        videos: filtered.accepted,
        syncMode: filtered.accepted.length > 0 ? 'facebook_cached' : null,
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
      console.log('No APIFY_API_TOKEN configured. Skipping Facebook Reels Apify sync.');
      return buildFallbackResult(cache, thumbnailsDir, qualityRules, now, allowedPageSlugs);
    }

    const actorId = facebookSources.actorId || 'apify/facebook-reels-scraper';
    const actorSlug = formatActorSlug(actorId);
    const maxItems = Math.min(100, Math.max(1, Number(facebookSources.maxItemsPerRun ?? 18)));
    const resultsLimit = Math.min(20, Math.max(1, Number(facebookSources.resultsLimit ?? 3)));

    const endpoint = `https://api.apify.com/v2/actors/${encodeURIComponent(actorSlug)}/run-sync-get-dataset-items?format=json&clean=true&timeout=180&maxItems=${maxItems}`;

    try {
      console.log(
        `Syncing Cebuano Facebook Reels via Apify (${actorId}, cap: ${maxItems} items)...`,
      );
      const res = await fetchImpl(endpoint, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          startUrls: pages.map((page) => ({ url: page.url })),
          resultsLimit,
        }),
      });

      if (!res.ok) {
        const errorText = await res.text().catch(() => '');
        if (res.status === 402) {
          console.warn(
            'Facebook Reels Apify sync skipped: free monthly Apify credits appear exhausted (HTTP 402). Falling back gracefully.',
          );
        } else if (res.status === 401) {
          console.warn(
            'Facebook Reels Apify sync skipped: APIFY_API_TOKEN was rejected (HTTP 401). Falling back gracefully.',
          );
        } else {
          console.warn(
            `Facebook Reels Apify sync failed (HTTP ${res.status}): ${errorText.slice(0, 140)}`,
          );
        }
        return buildFallbackResult(cache, thumbnailsDir, qualityRules, now, allowedPageSlugs);
      }

      const rawItems = await res.json();
      if (!Array.isArray(rawItems)) {
        console.warn('Facebook Reels Apify sync returned an unexpected non-array payload.');
        return buildFallbackResult(cache, thumbnailsDir, qualityRules, now, allowedPageSlugs);
      }

      const normalized = normalizeFacebookReelsItems(rawItems, facebookSources, now, {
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
        `Facebook Reels Apify synced ${accepted.length} videos (${filtered.rejectedCount} filtered out).`,
      );

      return {
        videos: accepted,
        syncMode: accepted.length > 0 ? 'facebook_apify' : null,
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
        `Facebook Reels Apify sync unavailable (${err instanceof Error ? err.message : 'unknown error'}). Falling back gracefully.`,
      );
      return buildFallbackResult(cache, thumbnailsDir, qualityRules, now, allowedPageSlugs);
    }
  },
};
