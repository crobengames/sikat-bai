import {
  calculateTrendingScore,
  detectLanguagesAndSignals,
  extractHashtags,
} from './youtube-parser.mjs';

export function parseMetricCount(value) {
  if (typeof value === 'number') {
    return Number.isFinite(value) && value >= 0 ? Math.round(value) : undefined;
  }
  if (typeof value !== 'string') {
    return undefined;
  }
  const cleaned = value.trim().replaceAll(',', '');
  if (!cleaned) {
    return undefined;
  }
  const compactMatch = /^(\d+(?:\.\d+)?)\s*([kmb])$/i.exec(cleaned);
  if (compactMatch) {
    const base = Number(compactMatch[1]);
    const suffix = compactMatch[2].toLowerCase();
    const multiplier = suffix === 'k' ? 1000 : suffix === 'm' ? 1_000_000 : 1_000_000_000;
    return Number.isFinite(base) ? Math.round(base * multiplier) : undefined;
  }
  const parsed = Number(cleaned);
  return Number.isFinite(parsed) && parsed >= 0 ? Math.round(parsed) : undefined;
}

function isValidHttpsUrl(value) {
  if (typeof value !== 'string' || !value.startsWith('https://')) {
    return false;
  }
  try {
    return new URL(value).protocol === 'https:';
  } catch {
    return false;
  }
}

function normalizeHandle(handle) {
  return String(handle ?? '')
    .trim()
    .toLowerCase()
    .replace(/^@/, '');
}

export function extractFacebookPageKeys(url) {
  if (typeof url !== 'string' || !url.trim()) {
    return [];
  }
  try {
    const parsed = new URL(url);
    const segments = parsed.pathname.split('/').filter(Boolean);
    const keys = [];
    const seen = new Set();
    const addKey = (val) => {
      const clean = String(val ?? '')
        .trim()
        .toLowerCase()
        .replace(/^@/, '');
      if (clean && !seen.has(clean)) {
        seen.add(clean);
        keys.push(clean);
      }
    };

    const first = segments[0]?.toLowerCase();
    if (first === 'profile.php') {
      const id = parsed.searchParams.get('id');
      if (id) {
        addKey(id);
      }
    } else if (first === 'p' && segments[1]) {
      const slug = segments[1];
      addKey(slug);
      const idMatch = /-(\d{6,})$/.exec(slug);
      if (idMatch?.[1]) {
        addKey(idMatch[1]);
      }
    } else if (first === 'people' && segments.length >= 2) {
      if (segments[2]) {
        addKey(segments[2]);
      }
      addKey(segments[1]);
    } else if (segments[0]) {
      addKey(segments[0]);
    }

    return keys;
  } catch {
    return [];
  }
}

function extractPageSlug(url) {
  return extractFacebookPageKeys(url)[0] ?? '';
}

export function extractFacebookReelId(item) {
  const candidates = [
    item?.videoId,
    item?.video?.id,
    item?.playback_video?.id,
    item?.tracking?.video_id,
    item?.attachments?.[0]?.media?.id,
    item?.short_form_video?.id,
    item?.id,
  ];
  for (const candidate of candidates) {
    if (typeof candidate === 'string' || typeof candidate === 'number') {
      const trimmed = String(candidate).trim();
      if (/^\d+$/.test(trimmed)) {
        return trimmed;
      }
    }
  }

  const urlCandidates = [
    item?.shareable_url,
    item?.if_should_change_url_for_reels?.shareable_url,
    item?.topLevelReelUrl,
    item?.playback_video?.permalink_url,
    item?.reelUrl,
    item?.url,
    item?.postUrl,
    item?.topLevelUrl,
  ];
  for (const candidateUrl of urlCandidates) {
    if (typeof candidateUrl === 'string') {
      const match = /\/(?:reel|videos)\/(\d+)/.exec(candidateUrl);
      if (match?.[1]) {
        return match[1];
      }
    }
  }

  return null;
}

export function buildFacebookEmbedUrl(reelUrl) {
  return `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(reelUrl)}&show_text=false&width=360`;
}

export function calculateFacebookTrendingScore({
  views = 0,
  likes = 0,
  comments = 0,
  shares = 0,
  publishedAt,
  now = new Date(),
}) {
  const base = calculateTrendingScore({
    views,
    likes,
    comments,
    publishedAt,
    now,
  });

  let bonus = 0;
  if (views > 0) {
    const shareRate = shares / views;
    if (shareRate >= 0.015) {
      bonus += 4;
    } else if (shareRate >= 0.005) {
      bonus += 2;
    }
  }

  const trendingScore = Math.min(100, base.trendingScore + bonus);
  const isRising =
    base.isRising ||
    (views >= 5000 && shares >= 100 && base.viewsPerHour >= 60);

  return {
    trendingScore,
    isRising,
    viewsPerHour: base.viewsPerHour,
  };
}

function buildTitle(rawCaption, creatorName, trackTitle) {
  const cleaned = String(rawCaption ?? '').replace(/\s+/g, ' ').trim();
  if (!cleaned) {
    const cleanTrack = String(trackTitle ?? '').replace(/\s+/g, ' ').trim();
    if (cleanTrack && !/original audio$/i.test(cleanTrack)) {
      const combined = `${creatorName} — ${cleanTrack}`;
      return combined.length <= 160 ? combined : `${combined.slice(0, 159).trimEnd()}…`;
    }
    return `Facebook Reel by ${creatorName}`;
  }
  if (cleaned.length <= 160) {
    return cleaned;
  }
  return `${cleaned.slice(0, 159).trimEnd()}…`;
}

function resolveDurationSeconds(item) {
  const direct = parseMetricCount(
    item?.duration ??
      item?.lengthInSecond ??
      item?.videoDuration ??
      item?.playback_video?.length_in_second,
  );
  if (direct !== undefined && direct > 0) {
    return direct;
  }
  const durationMs = parseMetricCount(
    item?.video?.playable_duration_in_ms ??
      item?.attachments?.[0]?.media?.playable_duration_in_ms ??
      item?.short_form_video?.video?.playable_duration_in_ms,
  );
  if (durationMs !== undefined && durationMs > 0) {
    return Math.round(durationMs / 1000);
  }
  return undefined;
}

function resolvePublishedAt(item, nowIso) {
  const candidates = [
    item?.timestamp,
    item?.creationTime,
    item?.time,
    item?.publishedAt,
  ];
  for (const candidate of candidates) {
    if (typeof candidate === 'string' && !Number.isNaN(Date.parse(candidate))) {
      return new Date(candidate).toISOString();
    }
    if (typeof candidate === 'number' && Number.isFinite(candidate) && candidate > 0) {
      const ms = candidate > 1e12 ? candidate : candidate * 1000;
      return new Date(ms).toISOString();
    }
  }
  return nowIso;
}

function findMatchedPage(item, pageMap) {
  const urlCandidates = [
    item?.facebookUrl,
    item?.inputUrl,
    item?.pageUrl,
    item?.video_owner?.url,
    item?.owner?.url,
    item?.ownerUrl,
  ];
  for (const candidate of urlCandidates) {
    for (const key of extractFacebookPageKeys(candidate)) {
      if (pageMap.has(key)) {
        return pageMap.get(key);
      }
    }
  }

  const handleCandidates = [
    item?.owner?.username,
    item?.video_owner?.name,
    item?.pageName,
    item?.ownerName,
  ];
  for (const candidate of handleCandidates) {
    const key = normalizeHandle(candidate);
    if (key && pageMap.has(key)) {
      return pageMap.get(key);
    }
  }

  return undefined;
}

export function normalizeFacebookReelsItems(
  rawItems,
  facebookSources = {},
  now = new Date(),
  options = {},
) {
  const nowIso = now.toISOString();
  const maxDurationSeconds = options.maxDurationSeconds ?? 180;

  const pageMap = new Map();
  for (const page of facebookSources?.pages ?? []) {
    for (const key of extractFacebookPageKeys(page?.url)) {
      pageMap.set(key, page);
    }
    const handleKey = normalizeHandle(page?.handle);
    if (handleKey) {
      pageMap.set(handleKey, page);
    }
    const nameKey = normalizeHandle(page?.name);
    if (nameKey) {
      pageMap.set(nameKey, page);
    }
  }

  const dedupedById = new Map();

  for (const item of rawItems ?? []) {
    if (!item || item.error) {
      continue;
    }

    const reelId = extractFacebookReelId(item);
    if (!reelId) {
      continue;
    }

    const durationSeconds = resolveDurationSeconds(item);
    if (durationSeconds !== undefined && durationSeconds > maxDurationSeconds) {
      continue;
    }

    const urlCandidate = [
      item?.shareable_url,
      item?.if_should_change_url_for_reels?.shareable_url,
      item?.playback_video?.permalink_url,
      item?.topLevelReelUrl,
      item?.reelUrl,
      item?.url,
    ].find((candidate) => isValidHttpsUrl(candidate));
    const url = urlCandidate ?? `https://www.facebook.com/reel/${reelId}`;

    const matchedPage = findMatchedPage(item, pageMap);

    const rawHandle = normalizeHandle(item?.owner?.username ?? '');
    const handle = rawHandle
      ? `@${rawHandle}`
      : matchedPage?.handle;

    const creatorName =
      item?.video_owner?.name ||
      item?.owner?.name ||
      item?.ownerName ||
      item?.pageName ||
      matchedPage?.name ||
      'Facebook Creator';

    const creatorUrl = [
      item?.video_owner?.url,
      item?.owner?.url,
      item?.ownerUrl,
      item?.facebookUrl,
      matchedPage?.url,
    ].find((candidate) => isValidHttpsUrl(candidate));

    const rawCaption = String(
      item?.text ??
        item?.caption ??
        item?.title ??
        item?.message ??
        item?.short_form_video?.video?.message?.text ??
        '',
    )
      .replace(/\s+/g, ' ')
      .trim();
    const title = buildTitle(rawCaption, creatorName, item?.track_title);

    const thumbnailUrl = [
      item?.playback_video?.thumbnailImage?.uri,
      item?.video?.first_frame_thumbnail,
      item?.thumbnailUrl,
      item?.thumbnail,
      item?.previewImage,
      item?.coverUrl,
      item?.videoThumbnail,
      item?.media?.[0]?.thumbnail,
    ].find((candidate) => isValidHttpsUrl(candidate));

    const publishedAt = resolvePublishedAt(item, nowIso);

    const views = parseMetricCount(
      item?.playCount ??
        item?.viewCount ??
        item?.viewsCount ??
        item?.views ??
        item?.playCountText ??
        item?.playCountRounded ??
        item?.play_count_reduced,
    );
    const likes = parseMetricCount(
      item?.likesCount ??
        item?.likes ??
        item?.engagement?.likesCount ??
        item?.reactionsCount,
    );
    const comments = parseMetricCount(
      item?.commentsCount ??
        item?.comments ??
        item?.engagement?.commentsCount,
    );
    const shares = parseMetricCount(
      item?.sharesCount ??
        item?.shares ??
        item?.engagement?.sharesCount,
    );

    const { trendingScore, isRising, viewsPerHour } = calculateFacebookTrendingScore({
      views: views ?? 0,
      likes: likes ?? 0,
      comments: comments ?? 0,
      shares: shares ?? 0,
      publishedAt,
      now,
    });

    const source = matchedPage ? 'curated_watchlist' : 'connector';
    const basePrimary = matchedPage?.primaryLanguage ?? 'ceb';
    const baseLanguages = matchedPage?.languages ?? ['ceb'];
    const baseSignals = matchedPage
      ? [`Curated Page: ${matchedPage.name}`]
      : ['Facebook Reels sync'];

    const captionTags = extractHashtags(rawCaption, 5);
    const pageTags = Array.isArray(matchedPage?.tags)
      ? matchedPage.tags.map((tag) => `#${String(tag).replace(/^#/, '').toLowerCase()}`)
      : [];
    const tags = [...new Set([...captionTags, ...pageTags])].slice(0, 5);

    const combinedText = `${rawCaption} ${tags.join(' ')}`;
    const { primaryLanguage, languages, discoverySignals } = detectLanguagesAndSignals(
      combinedText,
      basePrimary,
      baseLanguages,
      baseSignals,
    );

    const creator = {
      name: creatorName,
      ...(handle ? { handle } : {}),
      ...(creatorUrl ? { url: creatorUrl } : {}),
    };

    const metrics = {
      ...(views !== undefined ? { views } : {}),
      ...(likes !== undefined ? { likes } : {}),
      ...(comments !== undefined ? { comments } : {}),
      ...(shares !== undefined ? { shares } : {}),
      ...(views !== undefined ? { viewsPerHour } : {}),
      communityUpvotes: 0,
    };

    const id = `fb-${reelId}`;
    const candidate = {
      id,
      platform: 'facebook_reels',
      url,
      embedUrl: buildFacebookEmbedUrl(url),
      title,
      creator,
      ...(thumbnailUrl ? { thumbnailUrl } : {}),
      primaryLanguage,
      languages,
      tags,
      metrics,
      trendingScore,
      isRising,
      ...(durationSeconds !== undefined ? { durationSeconds } : {}),
      discoverySignals,
      source,
      publishedAt,
      addedAt: nowIso,
    };

    const existing = dedupedById.get(id);
    if (!existing) {
      dedupedById.set(id, candidate);
    } else {
      existing.discoverySignals = [
        ...new Set([...(existing.discoverySignals ?? []), ...candidate.discoverySignals]),
      ];
      existing.tags = [...new Set([...(existing.tags ?? []), ...candidate.tags])].slice(0, 5);
      existing.languages = [
        ...new Set([...(existing.languages ?? []), ...candidate.languages]),
      ];
      if (candidate.trendingScore > existing.trendingScore) {
        existing.trendingScore = candidate.trendingScore;
        existing.isRising = candidate.isRising;
      }
    }
  }

  return [...dedupedById.values()];
}
