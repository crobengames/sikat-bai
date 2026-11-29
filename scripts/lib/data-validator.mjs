export const VALID_PLATFORMS = [
  'youtube_shorts',
  'tiktok',
  'instagram_reels',
  'facebook_reels',
  'x',
  'threads',
];

export const VALID_SOURCES = [
  'youtube_api',
  'community_submission',
  'curated_watchlist',
  'connector',
];

const SECRET_PATTERNS = [
  { label: 'Google API key (AIza...)', regex: /AIza[0-9A-Za-z_-]{35}/ },
  { label: 'GitHub classic token (ghp_...)', regex: /ghp_[A-Za-z0-9]{30,}/ },
  { label: 'GitHub fine-grained token (github_pat_...)', regex: /github_pat_[A-Za-z0-9_]{20,}/ },
  { label: 'Apify API token (apify_api_...)', regex: /apify_api_[A-Za-z0-9]{20,}/ },
  { label: 'Secret API key (sk-...)', regex: /\bsk-[A-Za-z0-9_-]{20,}\b/ },
];

export function detectLeakedSecrets(rawText) {
  if (!rawText || typeof rawText !== 'string') {
    return [];
  }
  const findings = [];
  for (const entry of SECRET_PATTERNS) {
    if (entry.regex.test(rawText)) {
      findings.push(entry.label);
    }
  }
  return findings;
}

export function validateLanguagesData(languages) {
  const errors = [];
  if (!Array.isArray(languages) || languages.length === 0) {
    return { valid: false, errors: ['languages.json must be a non-empty array.'] };
  }

  const seenCodes = new Set();
  for (const [index, entry] of languages.entries()) {
    if (!entry || typeof entry !== 'object') {
      errors.push(`languages[${index}] must be an object.`);
      continue;
    }
    if (!entry.code || typeof entry.code !== 'string') {
      errors.push(`languages[${index}] is missing a valid string "code".`);
    } else if (seenCodes.has(entry.code)) {
      errors.push(`Duplicate language code "${entry.code}".`);
    } else {
      seenCodes.add(entry.code);
    }
    if (!entry.label || typeof entry.label !== 'string') {
      errors.push(`languages[${index}] is missing a valid string "label".`);
    }
  }

  if (!seenCodes.has('ceb')) {
    errors.push('languages.json must include the default "ceb" (Cebuano) language.');
  }

  return { valid: errors.length === 0, errors };
}

export function validateSourcesData(sources, validLanguageCodes = ['ceb', 'tl', 'hil', 'en']) {
  const errors = [];
  if (!sources || typeof sources !== 'object' || Array.isArray(sources)) {
    return { valid: false, errors: ['sources.json must be a JSON object.'] };
  }

  const allowedLangs = new Set(validLanguageCodes);

  if (!Array.isArray(sources.youtubeQueries)) {
    errors.push('sources.youtubeQueries must be an array.');
  } else {
    for (const [index, q] of sources.youtubeQueries.entries()) {
      if (!q?.query || typeof q.query !== 'string') {
        errors.push(`youtubeQueries[${index}] is missing a non-empty "query".`);
      }
      if (!allowedLangs.has(q?.primaryLanguage)) {
        errors.push(
          `youtubeQueries[${index}] has unknown primaryLanguage "${q?.primaryLanguage}".`,
        );
      }
      if (!Array.isArray(q?.languages) || q.languages.some((c) => !allowedLangs.has(c))) {
        errors.push(`youtubeQueries[${index}] has invalid "languages" entries.`);
      }
      if (q?.order !== undefined && !['viewCount', 'relevance', 'date'].includes(q.order)) {
        errors.push(`youtubeQueries[${index}] has invalid order "${q.order}".`);
      }
      if (
        q?.publishedAfterDays !== undefined &&
        (typeof q.publishedAfterDays !== 'number' ||
          q.publishedAfterDays < 1 ||
          q.publishedAfterDays > 60)
      ) {
        errors.push(`youtubeQueries[${index}].publishedAfterDays must be between 1 and 60.`);
      }
    }
  }

  if (!Array.isArray(sources.youtubeRssChannels)) {
    errors.push('sources.youtubeRssChannels must be an array.');
  } else {
    for (const [index, ch] of sources.youtubeRssChannels.entries()) {
      if (!ch?.name || typeof ch.name !== 'string') {
        errors.push(`youtubeRssChannels[${index}] is missing "name".`);
      }
      if (!ch?.handle && !ch?.channelId) {
        errors.push(`youtubeRssChannels[${index}] must specify "handle" or "channelId".`);
      }
      if (!allowedLangs.has(ch?.primaryLanguage)) {
        errors.push(
          `youtubeRssChannels[${index}] has unknown primaryLanguage "${ch?.primaryLanguage}".`,
        );
      }
      if (!Array.isArray(ch?.languages) || ch.languages.some((c) => !allowedLangs.has(c))) {
        errors.push(`youtubeRssChannels[${index}] has invalid "languages" entries.`);
      }
    }
  }

  if (sources.tiktokSources !== undefined) {
    const tt = sources.tiktokSources;
    if (!tt || typeof tt !== 'object' || Array.isArray(tt)) {
      errors.push('sources.tiktokSources must be an object.');
    } else {
      if (typeof tt.enabled !== 'boolean') {
        errors.push('tiktokSources.enabled must be a boolean.');
      }
      if (!tt.actorId || typeof tt.actorId !== 'string') {
        errors.push('tiktokSources.actorId must be a non-empty string.');
      }
      if (typeof tt.cacheTtlHours !== 'number' || tt.cacheTtlHours <= 0) {
        errors.push('tiktokSources.cacheTtlHours must be a number > 0.');
      }
      if (
        typeof tt.maxItemsPerRun !== 'number' ||
        tt.maxItemsPerRun < 1 ||
        tt.maxItemsPerRun > 100
      ) {
        errors.push('tiktokSources.maxItemsPerRun must be between 1 and 100.');
      }
      if (
        typeof tt.resultsPerPage !== 'number' ||
        tt.resultsPerPage < 1 ||
        tt.resultsPerPage > 20
      ) {
        errors.push('tiktokSources.resultsPerPage must be between 1 and 20.');
      }
      if (!Array.isArray(tt.hashtags)) {
        errors.push('tiktokSources.hashtags must be an array.');
      } else {
        for (const [index, h] of tt.hashtags.entries()) {
          if (!h?.tag || typeof h.tag !== 'string') {
            errors.push(`tiktokSources.hashtags[${index}] is missing a non-empty "tag".`);
          }
          if (!allowedLangs.has(h?.primaryLanguage)) {
            errors.push(
              `tiktokSources.hashtags[${index}] has unknown primaryLanguage "${h?.primaryLanguage}".`,
            );
          }
          if (!Array.isArray(h?.languages) || h.languages.some((c) => !allowedLangs.has(c))) {
            errors.push(`tiktokSources.hashtags[${index}] has invalid "languages" entries.`);
          }
        }
      }
      if (!Array.isArray(tt.profiles)) {
        errors.push('tiktokSources.profiles must be an array.');
      } else {
        for (const [index, p] of tt.profiles.entries()) {
          if (!p?.handle || typeof p.handle !== 'string') {
            errors.push(`tiktokSources.profiles[${index}] is missing a non-empty "handle".`);
          }
          if (!p?.name || typeof p.name !== 'string') {
            errors.push(`tiktokSources.profiles[${index}] is missing a non-empty "name".`);
          }
          if (!allowedLangs.has(p?.primaryLanguage)) {
            errors.push(
              `tiktokSources.profiles[${index}] has unknown primaryLanguage "${p?.primaryLanguage}".`,
            );
          }
          if (!Array.isArray(p?.languages) || p.languages.some((c) => !allowedLangs.has(c))) {
            errors.push(`tiktokSources.profiles[${index}] has invalid "languages" entries.`);
          }
        }
      }
    }
  }

  if (sources.facebookSources !== undefined) {
    const fb = sources.facebookSources;
    if (!fb || typeof fb !== 'object' || Array.isArray(fb)) {
      errors.push('sources.facebookSources must be an object.');
    } else {
      if (typeof fb.enabled !== 'boolean') {
        errors.push('facebookSources.enabled must be a boolean.');
      }
      if (!fb.actorId || typeof fb.actorId !== 'string') {
        errors.push('facebookSources.actorId must be a non-empty string.');
      }
      if (typeof fb.cacheTtlHours !== 'number' || fb.cacheTtlHours <= 0) {
        errors.push('facebookSources.cacheTtlHours must be a number > 0.');
      }
      if (
        typeof fb.maxItemsPerRun !== 'number' ||
        fb.maxItemsPerRun < 1 ||
        fb.maxItemsPerRun > 100
      ) {
        errors.push('facebookSources.maxItemsPerRun must be between 1 and 100.');
      }
      if (
        typeof fb.resultsLimit !== 'number' ||
        fb.resultsLimit < 1 ||
        fb.resultsLimit > 20
      ) {
        errors.push('facebookSources.resultsLimit must be between 1 and 20.');
      }
      if (!Array.isArray(fb.pages)) {
        errors.push('facebookSources.pages must be an array.');
      } else {
        for (const [index, page] of fb.pages.entries()) {
          if (!isValidHttpsUrl(page?.url)) {
            errors.push(`facebookSources.pages[${index}] has invalid or non-HTTPS url "${page?.url}".`);
          }
          if (!page?.name || typeof page.name !== 'string') {
            errors.push(`facebookSources.pages[${index}] is missing a non-empty "name".`);
          }
          if (!allowedLangs.has(page?.primaryLanguage)) {
            errors.push(
              `facebookSources.pages[${index}] has unknown primaryLanguage "${page?.primaryLanguage}".`,
            );
          }
          if (!Array.isArray(page?.languages) || page.languages.some((c) => !allowedLangs.has(c))) {
            errors.push(`facebookSources.pages[${index}] has invalid "languages" entries.`);
          }
        }
      }
    }
  }

  if (sources.archiveRules !== undefined) {
    const ar = sources.archiveRules;
    if (!ar || typeof ar !== 'object' || Array.isArray(ar)) {
      errors.push('sources.archiveRules must be an object.');
    } else {
      if (typeof ar.enabled !== 'boolean') {
        errors.push('archiveRules.enabled must be a boolean.');
      }
      if (typeof ar.retentionDays !== 'number' || ar.retentionDays < 1 || ar.retentionDays > 90) {
        errors.push('archiveRules.retentionDays must be between 1 and 90.');
      }
      if (
        typeof ar.maxPerPlatform !== 'number' ||
        ar.maxPerPlatform < 1 ||
        ar.maxPerPlatform > 500
      ) {
        errors.push('archiveRules.maxPerPlatform must be between 1 and 500.');
      }
      if (
        ar.maxPerCreator !== undefined &&
        (typeof ar.maxPerCreator !== 'number' || ar.maxPerCreator < 1 || ar.maxPerCreator > 20)
      ) {
        errors.push('archiveRules.maxPerCreator must be between 1 and 20.');
      }
      if (
        typeof ar.maxTotalVideos !== 'number' ||
        ar.maxTotalVideos < 1 ||
        ar.maxTotalVideos > 1000
      ) {
        errors.push('archiveRules.maxTotalVideos must be between 1 and 1000.');
      }
    }
  }

  if (sources.qualityRules !== undefined) {
    const qr = sources.qualityRules;
    if (!qr || typeof qr !== 'object' || Array.isArray(qr)) {
      errors.push('sources.qualityRules must be an object.');
    } else {
      if (typeof qr.minSearchViews !== 'number' || qr.minSearchViews < 0) {
        errors.push('qualityRules.minSearchViews must be a number >= 0.');
      }
      if (typeof qr.minWatchlistViews !== 'number' || qr.minWatchlistViews < 0) {
        errors.push('qualityRules.minWatchlistViews must be a number >= 0.');
      }
      if (typeof qr.maxAgeDays !== 'number' || qr.maxAgeDays <= 0) {
        errors.push('qualityRules.maxAgeDays must be a number > 0.');
      }
      if (
        qr.maxWatchlistAgeDays !== undefined &&
        (typeof qr.maxWatchlistAgeDays !== 'number' || qr.maxWatchlistAgeDays <= 0)
      ) {
        errors.push('qualityRules.maxWatchlistAgeDays must be a number > 0.');
      }
      if (
        typeof qr.maxDurationSeconds !== 'number' ||
        qr.maxDurationSeconds <= 0 ||
        qr.maxDurationSeconds > 600
      ) {
        errors.push('qualityRules.maxDurationSeconds must be between 1 and 600.');
      }
      for (const field of ['blockedKeywords', 'blockedChannelIds', 'blockedChannelHandles']) {
        if (!Array.isArray(qr[field]) || qr[field].some((v) => typeof v !== 'string')) {
          errors.push(`qualityRules.${field} must be an array of strings.`);
        }
      }
      if (qr.platformOverrides !== undefined) {
        if (
          !qr.platformOverrides ||
          typeof qr.platformOverrides !== 'object' ||
          Array.isArray(qr.platformOverrides)
        ) {
          errors.push('qualityRules.platformOverrides must be an object.');
        } else {
          for (const [platformKey, override] of Object.entries(qr.platformOverrides)) {
            if (!VALID_PLATFORMS.includes(platformKey)) {
              errors.push(`qualityRules.platformOverrides has unknown platform "${platformKey}".`);
              continue;
            }
            if (!override || typeof override !== 'object' || Array.isArray(override)) {
              errors.push(`qualityRules.platformOverrides.${platformKey} must be an object.`);
              continue;
            }
            if (
              override.maxDurationSeconds !== undefined &&
              (typeof override.maxDurationSeconds !== 'number' ||
                override.maxDurationSeconds <= 0 ||
                override.maxDurationSeconds > 600)
            ) {
              errors.push(
                `qualityRules.platformOverrides.${platformKey}.maxDurationSeconds must be between 1 and 600.`,
              );
            }
            if (
              override.maxWatchlistAgeDays !== undefined &&
              (typeof override.maxWatchlistAgeDays !== 'number' ||
                override.maxWatchlistAgeDays < 0)
            ) {
              errors.push(
                `qualityRules.platformOverrides.${platformKey}.maxWatchlistAgeDays must be >= 0.`,
              );
            }
          }
        }
      }
    }
  }

  return { valid: errors.length === 0, errors };
}

function isValidHttpsUrl(value) {
  if (typeof value !== 'string' || !value.startsWith('https://')) {
    return false;
  }
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function validateVideosCollection(
  videos,
  validLanguageCodes = ['ceb', 'tl', 'hil', 'en'],
  label = 'videos',
) {
  const errors = [];
  if (!Array.isArray(videos)) {
    return { valid: false, errors: [`${label} must be an array.`] };
  }

  const allowedLangs = new Set(validLanguageCodes);
  const seenIds = new Set();
  const seenUrls = new Set();

  for (const [index, video] of videos.entries()) {
    const prefix = `${label}[${index}]`;
    if (!video || typeof video !== 'object') {
      errors.push(`${prefix} must be an object.`);
      continue;
    }

    if (!video.id || typeof video.id !== 'string') {
      errors.push(`${prefix} is missing a valid string "id".`);
    } else if (seenIds.has(video.id)) {
      errors.push(`${prefix} has duplicate id "${video.id}".`);
    } else {
      seenIds.add(video.id);
    }

    if (!VALID_PLATFORMS.includes(video.platform)) {
      errors.push(`${prefix} has invalid platform "${video.platform}".`);
    }

    if (!isValidHttpsUrl(video.url)) {
      errors.push(`${prefix} has invalid or non-HTTPS url "${video.url}".`);
    } else {
      const normalizedUrl = video.url.trim().replace(/\/+$/, '').toLowerCase();
      if (seenUrls.has(normalizedUrl)) {
        errors.push(`${prefix} has duplicate url "${video.url}".`);
      } else {
        seenUrls.add(normalizedUrl);
      }
    }

    if (!video.title || typeof video.title !== 'string') {
      errors.push(`${prefix} is missing a valid "title".`);
    }

    if (!video.creator?.name || typeof video.creator.name !== 'string') {
      errors.push(`${prefix} is missing "creator.name".`);
    }

    if (!allowedLangs.has(video.primaryLanguage)) {
      errors.push(`${prefix} has unknown primaryLanguage "${video.primaryLanguage}".`);
    }

    if (
      !Array.isArray(video.languages) ||
      video.languages.length === 0 ||
      video.languages.some((code) => !allowedLangs.has(code))
    ) {
      errors.push(`${prefix} has invalid "languages" array.`);
    }

    if (typeof video.trendingScore !== 'number' || !Number.isFinite(video.trendingScore)) {
      errors.push(`${prefix} has invalid "trendingScore".`);
    }

    if (video.source !== undefined && !VALID_SOURCES.includes(video.source)) {
      errors.push(`${prefix} has invalid source "${video.source}".`);
    }

    if (!video.publishedAt || Number.isNaN(Date.parse(video.publishedAt))) {
      errors.push(`${prefix} has invalid "publishedAt" timestamp.`);
    }

    if (!video.addedAt || Number.isNaN(Date.parse(video.addedAt))) {
      errors.push(`${prefix} has invalid "addedAt" timestamp.`);
    }
  }

  return { valid: errors.length === 0, errors };
}
