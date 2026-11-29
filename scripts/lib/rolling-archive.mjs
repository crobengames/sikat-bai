import { existsSync, readdirSync, statSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';
import { calculateFacebookTrendingScore } from './facebook-parser.mjs';
import { DEFAULT_QUALITY_RULES, evaluateVideoQuality } from './quality-filter.mjs';
import { calculateTikTokBreakoutScore } from './tiktok-parser.mjs';
import { calculateTrendingScore, mergeAndDeduplicateVideos } from './youtube-parser.mjs';

export const DEFAULT_ARCHIVE_RULES = {
  enabled: true,
  retentionDays: 14,
  maxPerPlatform: 60,
  maxPerCreator: 0,
  maxTotalVideos: 180,
};

function normalizeHandle(handle) {
  return String(handle ?? '')
    .trim()
    .toLowerCase()
    .replace(/^@/, '');
}

function extractCreatorKey(video) {
  const handle = normalizeHandle(video?.creator?.handle);
  if (handle) {
    return `handle:${handle}`;
  }
  const url = String(video?.creator?.url ?? '');
  const channelMatch = /\/channel\/(UC[a-zA-Z0-9_-]+)/.exec(url);
  if (channelMatch?.[1]) {
    return `channel:${channelMatch[1]}`;
  }
  try {
    if (url) {
      const parsed = new URL(url);
      const slug = parsed.pathname.split('/').filter(Boolean)[0]?.toLowerCase();
      if (slug) {
        return `slug:${slug}`;
      }
    }
  } catch {
    // Ignore malformed creator URL
  }
  const name = String(video?.creator?.name ?? '').trim().toLowerCase();
  return name ? `name:${name}` : `id:${video?.id ?? 'unknown'}`;
}

function isActiveWatchlistVideo(video, activeWatchlistHandles) {
  if (video?.source !== 'curated_watchlist' || !activeWatchlistHandles) {
    return true;
  }
  const allowedSet = activeWatchlistHandles[video.platform];
  if (!(allowedSet instanceof Set)) {
    return true;
  }
  const handle = normalizeHandle(video?.creator?.handle);
  if (handle) {
    return allowedSet.has(handle);
  }
  const url = String(video?.creator?.url ?? '');
  if (url) {
    try {
      const slug = new URL(url).pathname.split('/').filter(Boolean)[0]?.toLowerCase();
      if (slug) {
        return allowedSet.has(slug.replace(/^@/, ''));
      }
    } catch {
      // Ignore malformed URL
    }
  }
  return false;
}

function normalizeUrlForDedup(url) {
  return String(url ?? '')
    .trim()
    .replace(/\/+$/, '')
    .toLowerCase();
}

export function rescoreArchivedVideo(video, now = new Date()) {
  const views = video?.metrics?.views ?? 0;
  const likes = video?.metrics?.likes ?? 0;
  const comments = video?.metrics?.comments ?? 0;
  const shares = video?.metrics?.shares ?? 0;
  const publishedAt = video?.publishedAt ?? video?.addedAt ?? now.toISOString();

  let scored;
  if (video?.platform === 'tiktok') {
    const ratio = video?.metrics?.playToFollowerRatio;
    const approxFollowers =
      typeof ratio === 'number' && ratio > 0 && views > 0
        ? Math.round(views / ratio)
        : 0;
    const tt = calculateTikTokBreakoutScore({
      views,
      likes,
      comments,
      shares,
      followers: approxFollowers,
      publishedAt,
      now,
    });
    scored = {
      trendingScore: tt.trendingScore,
      isRising: tt.isRising,
      viewsPerHour: tt.viewsPerHour,
      playToFollowerRatio: ratio ?? tt.playToFollowerRatio,
    };
  } else if (video?.platform === 'facebook_reels') {
    scored = calculateFacebookTrendingScore({
      views,
      likes,
      comments,
      shares,
      publishedAt,
      now,
    });
  } else {
    scored = calculateTrendingScore({
      views,
      likes,
      comments,
      publishedAt,
      now,
    });
  }

  const nextMetrics = {
    ...(video?.metrics ?? { communityUpvotes: 0 }),
  };
  if (video?.metrics?.views !== undefined) {
    nextMetrics.viewsPerHour = scored.viewsPerHour;
  }
  if (scored.playToFollowerRatio !== undefined) {
    nextMetrics.playToFollowerRatio = scored.playToFollowerRatio;
  }

  return {
    ...video,
    metrics: nextMetrics,
    trendingScore: scored.trendingScore,
    isRising: scored.isRising,
  };
}

function getArchiveTimestampMs(video) {
  const addedMs = Date.parse(video?.addedAt ?? '');
  if (!Number.isNaN(addedMs)) {
    return addedMs;
  }
  const publishedMs = Date.parse(video?.publishedAt ?? '');
  return Number.isNaN(publishedMs) ? NaN : publishedMs;
}

export function mergeWithRollingArchive({
  freshVideos = [],
  archivedVideos = [],
  curatedVideos = [],
  archiveRules = DEFAULT_ARCHIVE_RULES,
  qualityRules = DEFAULT_QUALITY_RULES,
  activeWatchlistHandles = null,
  now = new Date(),
}) {
  const rules = {
    ...DEFAULT_ARCHIVE_RULES,
    ...(archiveRules ?? {}),
  };

  const freshDeduplicated = mergeAndDeduplicateVideos(freshVideos, []);
  const freshIds = new Set(freshDeduplicated.map((v) => v.id));
  const freshUrls = new Set(freshDeduplicated.map((v) => normalizeUrlForDedup(v.url)));

  const seenArchiveIds = new Set();
  const seenArchiveUrls = new Set();
  const survivingArchived = [];

  let expiredCount = 0;
  let filteredCount = 0;

  if (rules.enabled) {
    for (const video of archivedVideos ?? []) {
      if (!video?.id || !video?.url) {
        continue;
      }
      if (video.source === 'community_submission') {
        continue;
      }
      const normUrl = normalizeUrlForDedup(video.url);
      if (
        freshIds.has(video.id) ||
        freshUrls.has(normUrl) ||
        seenArchiveIds.has(video.id) ||
        seenArchiveUrls.has(normUrl)
      ) {
        continue;
      }

      const addedMs = getArchiveTimestampMs(video);
      if (Number.isNaN(addedMs)) {
        expiredCount += 1;
        continue;
      }
      const ageDays = (now.getTime() - addedMs) / (1000 * 60 * 60 * 24);
      if (ageDays > rules.retentionDays) {
        expiredCount += 1;
        continue;
      }

      const verdict = evaluateVideoQuality(video, qualityRules, now);
      if (!verdict.ok) {
        filteredCount += 1;
        continue;
      }

      if (!isActiveWatchlistVideo(video, activeWatchlistHandles)) {
        filteredCount += 1;
        continue;
      }

      seenArchiveIds.add(video.id);
      seenArchiveUrls.add(normUrl);
      survivingArchived.push(rescoreArchivedVideo(video, now));
    }
  }

  const allCandidates = [...freshDeduplicated, ...survivingArchived];
  const byPlatform = new Map();
  for (const video of allCandidates) {
    const list = byPlatform.get(video.platform) ?? [];
    list.push(video);
    byPlatform.set(video.platform, list);
  }

  let cappedCount = 0;
  const platformCapped = [];
  for (const list of byPlatform.values()) {
    list.sort((a, b) => {
      const scoreDiff = (b.trendingScore ?? 0) - (a.trendingScore ?? 0);
      if (scoreDiff !== 0) {
        return scoreDiff;
      }
      return (Date.parse(b.publishedAt ?? '') || 0) - (Date.parse(a.publishedAt ?? '') || 0);
    });

    let creatorFiltered = list;
    if (rules.maxPerCreator > 0) {
      const creatorCounts = new Map();
      creatorFiltered = [];
      for (const video of list) {
        const key = extractCreatorKey(video);
        const count = creatorCounts.get(key) ?? 0;
        if (count >= rules.maxPerCreator) {
          cappedCount += 1;
          continue;
        }
        creatorCounts.set(key, count + 1);
        creatorFiltered.push(video);
      }
    }

    if (creatorFiltered.length > rules.maxPerPlatform) {
      cappedCount += creatorFiltered.length - rules.maxPerPlatform;
    }
    platformCapped.push(...creatorFiltered.slice(0, rules.maxPerPlatform));
  }

  platformCapped.sort((a, b) => (b.trendingScore ?? 0) - (a.trendingScore ?? 0));

  const curatedDeduped = mergeAndDeduplicateVideos([], curatedVideos);
  const maxRollingSlots = Math.max(0, rules.maxTotalVideos - curatedDeduped.length);
  if (platformCapped.length > maxRollingSlots) {
    cappedCount += platformCapped.length - maxRollingSlots;
  }
  const rollingVideos = platformCapped.slice(0, maxRollingSlots);

  const finalVideos = mergeAndDeduplicateVideos(rollingVideos, curatedDeduped);
  const carriedOverCount = rollingVideos.filter((v) => !freshIds.has(v.id)).length;

  return {
    videos: finalVideos,
    rollingVideos,
    stats: {
      freshCount: freshDeduplicated.length,
      carriedOverCount,
      expiredCount,
      filteredCount,
      cappedCount,
    },
  };
}

const LOCAL_THUMB_PATTERN = /^\.\/data\/thumbnails\/([^/]+)\/([^/]+)$/;

export function hydrateAndPruneLocalThumbnails(videos, thumbnailsRootDir) {
  if (!thumbnailsRootDir) {
    return { videos: [...(videos ?? [])], removedThumbnailsCount: 0 };
  }

  const referencedPaths = new Set();
  const hydratedVideos = (videos ?? []).map((video) => {
    if (typeof video?.thumbnailUrl !== 'string') {
      return video;
    }
    const match = LOCAL_THUMB_PATTERN.exec(video.thumbnailUrl);
    if (!match) {
      return video;
    }
    const [, subdir, filename] = match;
    const diskPath = join(thumbnailsRootDir, subdir, filename);
    if (!existsSync(diskPath)) {
      const copy = { ...video };
      delete copy.thumbnailUrl;
      return copy;
    }
    referencedPaths.add(`${subdir}/${filename}`);
    return video;
  });

  let removedThumbnailsCount = 0;
  if (existsSync(thumbnailsRootDir)) {
    for (const subdir of readdirSync(thumbnailsRootDir)) {
      const subdirPath = join(thumbnailsRootDir, subdir);
      try {
        if (!statSync(subdirPath).isDirectory()) {
          continue;
        }
      } catch {
        continue;
      }

      for (const filename of readdirSync(subdirPath)) {
        if (!referencedPaths.has(`${subdir}/${filename}`)) {
          try {
            unlinkSync(join(subdirPath, filename));
            removedThumbnailsCount += 1;
          } catch {
            // Ignore transient unlink errors
          }
        }
      }
    }
  }

  return { videos: hydratedVideos, removedThumbnailsCount };
}
