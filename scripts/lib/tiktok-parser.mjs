import {
  calculateTrendingScore,
  detectLanguagesAndSignals,
  extractHashtags,
} from './youtube-parser.mjs';

function toPositiveNumber(value) {
  if (typeof value === 'number') {
    return Number.isFinite(value) && value >= 0 ? value : undefined;
  }
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value);
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : undefined;
  }
  return undefined;
}

function normalizeHandle(handle) {
  return String(handle ?? '')
    .trim()
    .toLowerCase()
    .replace(/^@/, '');
}

function normalizeTag(tag) {
  return String(tag ?? '')
    .trim()
    .toLowerCase()
    .replace(/^#/, '');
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

export function extractTikTokVideoId(item) {
  const directId = typeof item?.id === 'string' || typeof item?.id === 'number'
    ? String(item.id).trim()
    : '';
  if (/^\d+$/.test(directId)) {
    return directId;
  }

  const candidateUrl = item?.webVideoUrl ?? item?.url ?? '';
  if (typeof candidateUrl === 'string') {
    const match = /\/video\/(\d+)/.exec(candidateUrl);
    if (match?.[1]) {
      return match[1];
    }
  }

  return null;
}

export function calculateTikTokBreakoutScore({
  views = 0,
  likes = 0,
  comments = 0,
  shares = 0,
  followers = 0,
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

  const publishedMs = new Date(publishedAt).getTime();
  const ageHours = Number.isNaN(publishedMs)
    ? 168
    : Math.max(1, (now.getTime() - publishedMs) / (1000 * 60 * 60));

  const playToFollowerRatio =
    followers > 0 && views > 0
      ? Number((views / Math.max(100, followers)).toFixed(2))
      : undefined;

  let bonus = 0;
  if (playToFollowerRatio !== undefined) {
    if (playToFollowerRatio >= 5) {
      bonus += 10;
    } else if (playToFollowerRatio >= 2) {
      bonus += 6;
    } else if (playToFollowerRatio >= 1) {
      bonus += 3;
    }
  }

  if (views > 0 && shares / views >= 0.015) {
    bonus += 3;
  }

  const trendingScore = Math.min(100, base.trendingScore + bonus);
  const isRising =
    base.isRising ||
    (ageHours <= 96 && (playToFollowerRatio ?? 0) >= 2.5 && views >= 2000);

  return {
    trendingScore,
    isRising,
    viewsPerHour: base.viewsPerHour,
    playToFollowerRatio,
  };
}

function buildTitle(rawCaption, handle, creatorName) {
  const cleaned = String(rawCaption ?? '').replace(/\s+/g, ' ').trim();
  if (!cleaned) {
    return `TikTok by ${handle ?? creatorName}`;
  }
  if (cleaned.length <= 160) {
    return cleaned;
  }
  return `${cleaned.slice(0, 159).trimEnd()}…`;
}

function resolvePublishedAt(item, nowIso) {
  if (typeof item?.createTimeISO === 'string' && !Number.isNaN(Date.parse(item.createTimeISO))) {
    return item.createTimeISO;
  }
  const unixSeconds = toPositiveNumber(item?.createTime);
  if (unixSeconds !== undefined && unixSeconds > 0) {
    return new Date(unixSeconds * 1000).toISOString();
  }
  return nowIso;
}

export function normalizeTikTokApifyItems(
  rawItems,
  tiktokSources = {},
  now = new Date(),
  options = {},
) {
  const nowIso = now.toISOString();
  const maxDurationSeconds = options.maxDurationSeconds ?? 180;

  const profileMap = new Map();
  for (const profile of tiktokSources?.profiles ?? []) {
    const key = normalizeHandle(profile?.handle);
    if (key) {
      profileMap.set(key, profile);
    }
  }

  const hashtagMap = new Map();
  for (const hashtag of tiktokSources?.hashtags ?? []) {
    const key = normalizeTag(hashtag?.tag);
    if (key) {
      hashtagMap.set(key, hashtag);
    }
  }

  const dedupedById = new Map();

  for (const item of rawItems ?? []) {
    const videoId = extractTikTokVideoId(item);
    if (!videoId) {
      continue;
    }

    const durationSeconds = toPositiveNumber(item?.videoMeta?.duration ?? item?.duration);
    if (durationSeconds !== undefined && durationSeconds > maxDurationSeconds) {
      continue;
    }

    const rawHandle = normalizeHandle(
      item?.authorMeta?.name ?? item?.author?.uniqueId ?? '',
    );
    const handle = rawHandle ? `@${rawHandle}` : undefined;
    const creatorName =
      item?.authorMeta?.nickName ||
      item?.authorMeta?.nickname ||
      item?.author?.nickname ||
      rawHandle ||
      'TikTok Creator';
    const creatorUrl = rawHandle
      ? `https://www.tiktok.com/@${rawHandle}`
      : isValidHttpsUrl(item?.authorMeta?.profileUrl)
        ? item.authorMeta.profileUrl
        : undefined;
    const followers = toPositiveNumber(
      item?.authorMeta?.fans ?? item?.authorMeta?.followers,
    );

    const url = isValidHttpsUrl(item?.webVideoUrl)
      ? item.webVideoUrl
      : isValidHttpsUrl(item?.url)
        ? item.url
        : rawHandle
          ? `https://www.tiktok.com/@${rawHandle}/video/${videoId}`
          : `https://www.tiktok.com/video/${videoId}`;

    const rawCaption = String(item?.text ?? item?.desc ?? item?.caption ?? '')
      .replace(/\s+/g, ' ')
      .trim();
    const title = buildTitle(rawCaption, handle, creatorName);

    const thumbnailCandidate =
      item?.videoMeta?.coverUrl ||
      item?.videoMeta?.originalCoverUrl ||
      item?.coverUrl ||
      item?.covers?.default;
    const thumbnailUrl = isValidHttpsUrl(thumbnailCandidate)
      ? thumbnailCandidate
      : undefined;

    const publishedAt = resolvePublishedAt(item, nowIso);
    const views = toPositiveNumber(item?.playCount ?? item?.stats?.playCount);
    const likes = toPositiveNumber(item?.diggCount ?? item?.stats?.diggCount);
    const comments = toPositiveNumber(item?.commentCount ?? item?.stats?.commentCount);
    const shares = toPositiveNumber(item?.shareCount ?? item?.stats?.shareCount);

    const itemHashtags = (Array.isArray(item?.hashtags) ? item.hashtags : [])
      .map((entry) => normalizeTag(typeof entry === 'string' ? entry : entry?.name))
      .filter(Boolean);
    const captionTags = extractHashtags(rawCaption, 6).map((tag) => normalizeTag(tag));
    const searchTag = normalizeTag(item?.searchHashtag?.name);
    const allItemTags = [...new Set([searchTag, ...itemHashtags, ...captionTags].filter(Boolean))];

    const matchedProfile = rawHandle ? profileMap.get(rawHandle) : undefined;
    const matchedHashtags = allItemTags
      .map((tag) => hashtagMap.get(tag))
      .filter(Boolean);

    let source = 'connector';
    let basePrimary = 'ceb';
    let baseLanguages = ['ceb'];
    const baseSignals = [];
    const matchedConfigTags = [];

    if (matchedProfile) {
      source = 'curated_watchlist';
      basePrimary = matchedProfile.primaryLanguage ?? 'ceb';
      baseLanguages = matchedProfile.languages ?? ['ceb'];
      baseSignals.push(`Curated Creator: ${matchedProfile.name}`);
      if (Array.isArray(matchedProfile.tags)) {
        matchedConfigTags.push(...matchedProfile.tags);
      }
    }

    if (matchedHashtags.length > 0) {
      const firstHashtag = matchedHashtags[0];
      if (!matchedProfile) {
        basePrimary = firstHashtag.primaryLanguage ?? 'ceb';
        baseLanguages = firstHashtag.languages ?? ['ceb'];
      }
      for (const h of matchedHashtags) {
        if (Array.isArray(h.signals)) {
          baseSignals.push(...h.signals);
        }
        matchedConfigTags.push(`#${normalizeTag(h.tag)}`);
      }
    }

    if (baseSignals.length === 0) {
      baseSignals.push('TikTok Cebuano trend');
    }

    const { trendingScore, isRising, viewsPerHour, playToFollowerRatio } =
      calculateTikTokBreakoutScore({
        views: views ?? 0,
        likes: likes ?? 0,
        comments: comments ?? 0,
        shares: shares ?? 0,
        followers: followers ?? 0,
        publishedAt,
        now,
      });

    if ((playToFollowerRatio ?? 0) >= 2) {
      baseSignals.push(`Breakout: ${playToFollowerRatio.toFixed(1)}x followers`);
    }

    const combinedText = `${rawCaption} ${allItemTags.map((t) => `#${t}`).join(' ')}`;
    const { primaryLanguage, languages, discoverySignals } = detectLanguagesAndSignals(
      combinedText,
      basePrimary,
      baseLanguages,
      baseSignals,
    );

    const formattedTags = [
      ...new Set([
        ...allItemTags.map((t) => `#${t}`),
        ...matchedConfigTags.map((t) => `#${normalizeTag(t)}`),
      ]),
    ].slice(0, 5);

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
      ...(playToFollowerRatio !== undefined ? { playToFollowerRatio } : {}),
      communityUpvotes: 0,
    };

    const id = `tt-${videoId}`;
    const candidate = {
      id,
      platform: 'tiktok',
      url,
      embedUrl: `https://www.tiktok.com/player/v1/${videoId}?controls=1&description=1&music_info=1`,
      title,
      creator,
      ...(thumbnailUrl ? { thumbnailUrl } : {}),
      primaryLanguage,
      languages,
      tags: formattedTags,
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
      if (existing.source !== 'curated_watchlist' && candidate.source === 'curated_watchlist') {
        existing.source = 'curated_watchlist';
      }
      if (candidate.trendingScore > existing.trendingScore) {
        existing.trendingScore = candidate.trendingScore;
        existing.isRising = candidate.isRising;
      }
    }
  }

  return [...dedupedById.values()];
}
