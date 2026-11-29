const STRONG_CEBUANO_MARKERS = [
  'bisaya',
  'cebuano',
  'sinugboanon',
  'bisdak',
  'bisayangdako',
  'sugbo',
  'vispop',
  'bai',
  'kaon',
  'gwapo',
  'gwapa',
  'nindot',
  'lingaw',
  'lami',
  'kalami',
  'puhon',
  'padayon',
  'tsada',
  'chada',
  'maayong',
  'ambot',
];

const CEBUANO_PLACE_MARKERS = ['cebu', 'davao', 'bohol', 'dumaguete', 'sinulog'];

const TAGALOG_MARKERS = ['tagalog', 'pinoy', 'manila', 'filipino'];
const HILIGAYNON_MARKERS = ['hiligaynon', 'ilonggo', 'iloilo', 'bacolod', 'namit'];

function matchesWordMarker(text, marker) {
  const escaped = marker.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`\\b${escaped}\\b`, 'i').test(text);
}

export function parseEnvFile(content) {
  const result = {};
  if (!content || typeof content !== 'string') {
    return result;
  }
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) {
      continue;
    }
    const eqIndex = line.indexOf('=');
    if (eqIndex <= 0) {
      continue;
    }
    const key = line.slice(0, eqIndex).trim();
    let value = line.slice(eqIndex + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    result[key] = value;
  }
  return result;
}

export function parseIsoDuration(iso) {
  if (!iso || typeof iso !== 'string') {
    return undefined;
  }
  const match = /^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/i.exec(iso.trim());
  if (!match) {
    return undefined;
  }
  const hours = Number(match[1] ?? 0);
  const minutes = Number(match[2] ?? 0);
  const seconds = Number(match[3] ?? 0);
  const total = hours * 3600 + minutes * 60 + seconds;
  return total > 0 ? total : undefined;
}

export function extractChannelIdFromHtml(html) {
  if (!html || typeof html !== 'string') {
    return null;
  }
  const patterns = [
    /"externalId":"(UC[a-zA-Z0-9_-]{20,})"/,
    /"channelId":"(UC[a-zA-Z0-9_-]{20,})"/,
    /channel_id=(UC[a-zA-Z0-9_-]{20,})/,
  ];
  for (const pattern of patterns) {
    const match = pattern.exec(html);
    if (match?.[1]) {
      return match[1];
    }
  }
  return null;
}

export function decodeXmlEntities(text) {
  if (!text || typeof text !== 'string') {
    return '';
  }
  return text
    .replaceAll('&amp;', '&')
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&quot;', '"')
    .replaceAll('&#39;', "'")
    .replaceAll('&#x27;', "'");
}

export function extractHashtags(text, maxTags = 5) {
  if (!text || typeof text !== 'string') {
    return [];
  }
  const matches = text.match(/#[a-zA-Z0-9_]+/g) ?? [];
  const seen = new Set();
  const tags = [];
  for (const tag of matches) {
    const normalized = tag.toLowerCase();
    if (!seen.has(normalized)) {
      seen.add(normalized);
      tags.push(normalized);
      if (tags.length >= maxTags) {
        break;
      }
    }
  }
  return tags;
}

export function detectLanguagesAndSignals(
  text,
  basePrimary = 'ceb',
  baseLanguages = ['ceb'],
  baseSignals = [],
) {
  const rawText = text ?? '';
  const languages = new Set([basePrimary, ...baseLanguages]);
  const signals = new Set(baseSignals);

  const strongHits = STRONG_CEBUANO_MARKERS.filter((marker) =>
    matchesWordMarker(rawText, marker),
  );
  if (strongHits.length > 0) {
    languages.add('ceb');
    for (const hit of strongHits.slice(0, 2)) {
      signals.add(`Keyword: ${hit}`);
    }
  }

  if (basePrimary === 'ceb' || languages.has('ceb')) {
    const placeHits = CEBUANO_PLACE_MARKERS.filter((marker) =>
      matchesWordMarker(rawText, marker),
    );
    for (const hit of placeHits.slice(0, Math.max(0, 2 - strongHits.length))) {
      signals.add(`Keyword: ${hit}`);
    }
  }

  if (TAGALOG_MARKERS.some((marker) => matchesWordMarker(rawText, marker))) {
    languages.add('tl');
  }

  if (HILIGAYNON_MARKERS.some((marker) => matchesWordMarker(rawText, marker))) {
    languages.add('hil');
  }

  return {
    primaryLanguage: basePrimary,
    languages: [...languages],
    discoverySignals: [...signals],
  };
}

export function calculateTrendingScore({
  views = 0,
  likes = 0,
  comments = 0,
  publishedAt,
  now = new Date(),
}) {
  const publishedMs = new Date(publishedAt).getTime();
  const ageHours = Number.isNaN(publishedMs)
    ? 168
    : Math.max(1, (now.getTime() - publishedMs) / (1000 * 60 * 60));

  const viewsPerHour = views / ageHours;
  const engagementRate = views > 0 ? (likes + comments * 2) / views : 0;

  const score =
    Math.log10(Math.max(1, views) + 1) * 8 +
    Math.log10(Math.max(1, viewsPerHour) + 1) * 7 +
    Math.log10(Math.max(1, likes) + 1) * 4 +
    Math.min(12, engagementRate * 120) +
    Math.max(0, 26 - ageHours * 0.2);

  const rawScore = Math.round(Math.min(100, Math.max(15, score)));
  const isRising =
    ageHours <= 72 &&
    (viewsPerHour >= 80 || (views >= 2000 && engagementRate >= 0.03) || rawScore >= 72);

  return {
    trendingScore: rawScore,
    isRising,
    viewsPerHour: Math.round(viewsPerHour),
  };
}

export function normalizeYouTubeApiItems(
  apiItems,
  queryMatchMap = new Map(),
  now = new Date(),
  options = {},
) {
  const results = [];
  const nowIso = now.toISOString();
  const maxDurationSeconds = options.maxDurationSeconds ?? 180;

  for (const item of apiItems ?? []) {
    const id = typeof item?.id === 'string' ? item.id : item?.id?.videoId;
    const snippet = item?.snippet;
    if (!id || !snippet?.title) {
      continue;
    }

    const durationSeconds = parseIsoDuration(item?.contentDetails?.duration);
    if (durationSeconds !== undefined && durationSeconds > maxDurationSeconds) {
      continue;
    }

    const matchMeta = queryMatchMap.get(id) ?? {
      primaryLanguage: 'ceb',
      languages: ['ceb'],
      signals: ['YouTube Shorts search'],
    };

    const views = item?.statistics?.viewCount ? Number(item.statistics.viewCount) : undefined;
    const likes = item?.statistics?.likeCount ? Number(item.statistics.likeCount) : undefined;
    const comments = item?.statistics?.commentCount
      ? Number(item.statistics.commentCount)
      : undefined;

    const combinedText =
      matchMeta.primaryLanguage === 'ceb'
        ? `${snippet.title} ${snippet.description ?? ''} ${(snippet.tags ?? []).join(' ')}`
        : `${snippet.title} ${(snippet.tags ?? []).join(' ')}`;
    const { primaryLanguage, languages, discoverySignals } = detectLanguagesAndSignals(
      combinedText,
      matchMeta.primaryLanguage,
      matchMeta.languages,
      matchMeta.signals,
    );

    const extractedTags = extractHashtags(`${snippet.title} ${snippet.description ?? ''}`, 4);
    const fallbackTags = (snippet.tags ?? [])
      .slice(0, 3)
      .map((tag) => `#${String(tag).replace(/^#/, '').replace(/\s+/g, '').toLowerCase()}`);
    const tags = [...new Set([...extractedTags, ...(matchMeta.tags ?? []), ...fallbackTags])].slice(
      0,
      5,
    );

    const thumbs = snippet.thumbnails ?? {};
    const thumbnailUrl =
      thumbs.high?.url ??
      thumbs.standard?.url ??
      thumbs.medium?.url ??
      `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;

    const publishedAt = snippet.publishedAt ?? nowIso;
    const { trendingScore, isRising, viewsPerHour } = calculateTrendingScore({
      views: views ?? 0,
      likes: likes ?? 0,
      comments: comments ?? 0,
      publishedAt,
      now,
    });

    const creator = {
      name: snippet.channelTitle || 'YouTube Creator',
      url: snippet.channelId
        ? `https://www.youtube.com/channel/${snippet.channelId}`
        : undefined,
    };
    if (matchMeta.handle) {
      creator.handle = matchMeta.handle;
    }

    results.push({
      id: `yt-${id}`,
      platform: 'youtube_shorts',
      url: `https://www.youtube.com/shorts/${id}`,
      embedUrl: `https://www.youtube-nocookie.com/embed/${id}`,
      title: snippet.title,
      creator,
      thumbnailUrl,
      primaryLanguage,
      languages,
      tags,
      metrics: {
        views,
        likes,
        comments,
        ...(views !== undefined ? { viewsPerHour } : {}),
        communityUpvotes: 0,
      },
      trendingScore,
      isRising,
      durationSeconds,
      discoverySignals,
      source: matchMeta.source ?? 'youtube_api',
      publishedAt,
      addedAt: nowIso,
    });
  }

  return results;
}

function matchTagText(block, tagName) {
  const escaped = tagName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = new RegExp(`<${escaped}[^>]*>([\\s\\S]*?)<\\/${escaped}>`, 'i').exec(block);
  return match?.[1] ? decodeXmlEntities(match[1].trim()) : '';
}

export function parseYouTubeAtomFeed(
  xml,
  channelConfig,
  now = new Date(),
  maxEntries = 4,
  options = {},
) {
  if (!xml || typeof xml !== 'string') {
    return [];
  }

  const nowIso = now.toISOString();
  const entries = xml.match(/<entry>[\s\S]*?<\/entry>/gi) ?? [];
  const preferShorts = Boolean(options?.preferShorts);
  const shortsOnly = Boolean(options?.shortsOnly);

  let selectedEntries;
  if (preferShorts) {
    const shortsEntries = entries.filter((entry) => {
      const hrefMatch = /<link[^>]+rel=["']alternate["'][^>]+href=["']([^"']+)["']/i.exec(
        entry,
      );
      return Boolean(hrefMatch?.[1] && hrefMatch[1].includes('/shorts/'));
    });
    if (shortsEntries.length > 0) {
      selectedEntries = shortsEntries.slice(0, maxEntries);
    } else if (shortsOnly) {
      selectedEntries = [];
    } else {
      selectedEntries = entries.slice(0, maxEntries);
    }
  } else {
    selectedEntries = entries.slice(0, maxEntries);
  }

  const videos = [];

  for (const entry of selectedEntries) {
    const videoId = matchTagText(entry, 'yt:videoId');
    const title = matchTagText(entry, 'title');
    if (!videoId || !title) {
      continue;
    }

    const authorBlock = /<author>[\s\S]*?<\/author>/i.exec(entry)?.[0] ?? '';
    const authorName = matchTagText(authorBlock, 'name') || channelConfig.name || 'YouTube Creator';
    const authorUri = matchTagText(authorBlock, 'uri') || undefined;
    const publishedAt = matchTagText(entry, 'published') || nowIso;

    const alternateHrefMatch = /<link[^>]+rel=["']alternate["'][^>]+href=["']([^"']+)["']/i.exec(
      entry,
    );
    const alternateUrl = alternateHrefMatch?.[1]
      ? decodeXmlEntities(alternateHrefMatch[1])
      : `https://www.youtube.com/watch?v=${videoId}`;

    const thumbMatch = /<media:thumbnail[^>]+url=["']([^"']+)["']/i.exec(entry);
    const thumbnailUrl = thumbMatch?.[1]
      ? decodeXmlEntities(thumbMatch[1])
      : `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;

    const viewsMatch = /<media:statistics[^>]+views=["'](\d+)["']/i.exec(entry);
    const views = viewsMatch?.[1] ? Number(viewsMatch[1]) : undefined;

    const ratingMatch = /<media:starRating[^>]+count=["'](\d+)["']/i.exec(entry);
    const likes = ratingMatch?.[1] ? Number(ratingMatch[1]) : undefined;

    const baseSignals = [
      `YouTube RSS: ${channelConfig.handle ?? channelConfig.name}`,
    ];
    const { primaryLanguage, languages, discoverySignals } = detectLanguagesAndSignals(
      title,
      channelConfig.primaryLanguage ?? 'ceb',
      channelConfig.languages ?? ['ceb'],
      baseSignals,
    );

    const titleTags = extractHashtags(title, 3);
    const tags = [...new Set([...titleTags, ...(channelConfig.tags ?? [])])].slice(0, 5);

    const { trendingScore, isRising, viewsPerHour } = calculateTrendingScore({
      views: views ?? 0,
      likes: likes ?? 0,
      comments: 0,
      publishedAt,
      now,
    });

    videos.push({
      id: `yt-${videoId}`,
      platform: 'youtube_shorts',
      url: alternateUrl,
      embedUrl: `https://www.youtube-nocookie.com/embed/${videoId}`,
      title,
      creator: {
        name: authorName,
        handle: channelConfig.handle,
        url: authorUri,
      },
      thumbnailUrl,
      primaryLanguage,
      languages,
      tags,
      metrics: {
        views,
        likes,
        ...(views !== undefined ? { viewsPerHour } : {}),
        communityUpvotes: 0,
      },
      trendingScore,
      isRising,
      discoverySignals,
      source: 'curated_watchlist',
      publishedAt,
      addedAt: nowIso,
    });
  }

  return videos;
}

function normalizeUrlForDedup(url) {
  return String(url ?? '')
    .trim()
    .replace(/\/+$/, '')
    .toLowerCase();
}

export function mergeAndDeduplicateVideos(fetchedVideos, curatedVideos) {
  const byId = new Set();
  const byUrl = new Set();
  const merged = [];

  for (const video of [...(curatedVideos ?? []), ...(fetchedVideos ?? [])]) {
    if (!video?.id || !video?.url) {
      continue;
    }
    const normUrl = normalizeUrlForDedup(video.url);
    if (byId.has(video.id) || byUrl.has(normUrl)) {
      continue;
    }
    byId.add(video.id);
    byUrl.add(normUrl);
    merged.push(video);
  }

  return merged.sort((a, b) => (b.trendingScore ?? 0) - (a.trendingScore ?? 0));
}
