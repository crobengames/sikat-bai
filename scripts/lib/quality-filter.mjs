export const DEFAULT_QUALITY_RULES = {
  minSearchViews: 1000,
  minWatchlistViews: 0,
  maxAgeDays: 21,
  maxWatchlistAgeDays: 0,
  maxDurationSeconds: 180,
  blockedKeywords: [],
  blockedChannelIds: [],
  blockedChannelHandles: [],
};

function mergeRules(rules = {}, platform = null) {
  const baseOverride =
    platform &&
    rules?.platformOverrides &&
    typeof rules.platformOverrides === 'object' &&
    rules.platformOverrides[platform] &&
    typeof rules.platformOverrides[platform] === 'object'
      ? rules.platformOverrides[platform]
      : {};

  const combined = {
    ...DEFAULT_QUALITY_RULES,
    ...rules,
    ...baseOverride,
  };

  return {
    ...combined,
    blockedKeywords: Array.isArray(combined?.blockedKeywords) ? combined.blockedKeywords : [],
    blockedChannelIds: Array.isArray(combined?.blockedChannelIds)
      ? combined.blockedChannelIds
      : [],
    blockedChannelHandles: Array.isArray(combined?.blockedChannelHandles)
      ? combined.blockedChannelHandles
      : [],
  };
}

export function getEffectiveQualityRules(rules = DEFAULT_QUALITY_RULES, platform = null) {
  return mergeRules(rules, platform);
}

function normalizeHandle(handle) {
  return String(handle ?? '')
    .trim()
    .toLowerCase()
    .replace(/^@/, '');
}

function extractChannelId(video) {
  if (video?.channelId) {
    return String(video.channelId).trim();
  }
  const url = String(video?.creator?.url ?? '');
  const match = /\/channel\/(UC[a-zA-Z0-9_-]+)/.exec(url);
  return match?.[1] ?? '';
}

function getBlockReason(video, rules) {
  const merged = mergeRules(rules, video?.platform);

  const searchableText = [
    video?.title ?? '',
    video?.creator?.name ?? '',
    video?.creator?.handle ?? '',
    ...(Array.isArray(video?.tags) ? video.tags : []),
  ]
    .join(' ')
    .toLowerCase();

  for (const keyword of merged.blockedKeywords) {
    const cleanKeyword = String(keyword ?? '').trim().toLowerCase();
    if (cleanKeyword && searchableText.includes(cleanKeyword)) {
      return 'blocked_keyword';
    }
  }

  const channelId = extractChannelId(video);
  if (channelId && merged.blockedChannelIds.includes(channelId)) {
    return 'blocked_channel_id';
  }

  const videoHandle = normalizeHandle(video?.creator?.handle);
  if (
    videoHandle &&
    merged.blockedChannelHandles.some((entry) => normalizeHandle(entry) === videoHandle)
  ) {
    return 'blocked_channel_handle';
  }

  if (
    typeof video?.durationSeconds === 'number' &&
    video.durationSeconds > merged.maxDurationSeconds
  ) {
    return 'exceeds_max_duration';
  }

  return null;
}

export function isBlockedVideo(video, rules = DEFAULT_QUALITY_RULES) {
  return getBlockReason(video, rules) !== null;
}

export function evaluateVideoQuality(video, rules = DEFAULT_QUALITY_RULES, now = new Date()) {
  const blockReason = getBlockReason(video, rules);
  if (blockReason) {
    return { ok: false, reason: blockReason };
  }

  const merged = mergeRules(rules, video?.platform);
  const views = video?.metrics?.views ?? 0;

  if (video?.source === 'youtube_api' || video?.source === 'connector') {
    if (video.publishedAt) {
      const publishedMs = new Date(video.publishedAt).getTime();
      if (!Number.isNaN(publishedMs)) {
        const ageDays = (now.getTime() - publishedMs) / (1000 * 60 * 60 * 24);
        if (ageDays > merged.maxAgeDays) {
          return { ok: false, reason: 'stale_search_video' };
        }
      }
    }

    if (views < merged.minSearchViews) {
      return { ok: false, reason: 'below_min_search_views' };
    }
  } else if (video?.source === 'curated_watchlist') {
    if (merged.maxWatchlistAgeDays > 0 && video.publishedAt) {
      const publishedMs = new Date(video.publishedAt).getTime();
      if (!Number.isNaN(publishedMs)) {
        const ageDays = (now.getTime() - publishedMs) / (1000 * 60 * 60 * 24);
        if (ageDays > merged.maxWatchlistAgeDays) {
          return { ok: false, reason: 'stale_watchlist_video' };
        }
      }
    }
    if (merged.minWatchlistViews > 0 && views < merged.minWatchlistViews) {
      return { ok: false, reason: 'below_min_watchlist_views' };
    }
  }

  return { ok: true };
}

export function filterQualityVideos(
  videos,
  rules = DEFAULT_QUALITY_RULES,
  now = new Date(),
) {
  const accepted = [];
  const reasonCounts = {};
  let rejectedCount = 0;

  for (const video of videos ?? []) {
    const verdict = evaluateVideoQuality(video, rules, now);
    if (verdict.ok) {
      accepted.push(video);
    } else {
      rejectedCount += 1;
      const reason = verdict.reason ?? 'unknown';
      reasonCounts[reason] = (reasonCounts[reason] ?? 0) + 1;
    }
  }

  return { accepted, rejectedCount, reasonCounts };
}
