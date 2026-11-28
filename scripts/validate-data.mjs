import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  detectLeakedSecrets,
  validateLanguagesData,
  validateSourcesData,
  validateVideosCollection,
} from './lib/data-validator.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = resolve(__dirname, '..');

function readAndParse(relPath) {
  const fullPath = resolve(ROOT_DIR, relPath);
  if (!existsSync(fullPath)) {
    return { exists: false, raw: '', json: null };
  }
  const raw = readFileSync(fullPath, 'utf8');
  return {
    exists: true,
    raw,
    json: JSON.parse(raw),
  };
}

function main() {
  const allErrors = [];

  const languagesFile = readAndParse('public/data/languages.json');
  if (!languagesFile.exists) {
    allErrors.push('Missing required file public/data/languages.json.');
  } else {
    for (const finding of detectLeakedSecrets(languagesFile.raw)) {
      allErrors.push(`public/data/languages.json: ${finding}`);
    }
    const res = validateLanguagesData(languagesFile.json);
    allErrors.push(...res.errors);
  }

  const validLangCodes = Array.isArray(languagesFile.json)
    ? languagesFile.json.map((l) => l.code).filter(Boolean)
    : ['ceb', 'tl', 'hil', 'en'];

  const sourcesFile = readAndParse('data/sources.json');
  if (!sourcesFile.exists) {
    allErrors.push('Missing required file data/sources.json.');
  } else {
    for (const finding of detectLeakedSecrets(sourcesFile.raw)) {
      allErrors.push(`data/sources.json: ${finding}`);
    }
    const res = validateSourcesData(sourcesFile.json, validLangCodes);
    allErrors.push(...res.errors);
  }

  const curatedFile = readAndParse('data/curated-videos.json');
  if (!curatedFile.exists) {
    allErrors.push('Missing required file data/curated-videos.json.');
  } else {
    for (const finding of detectLeakedSecrets(curatedFile.raw)) {
      allErrors.push(`data/curated-videos.json: ${finding}`);
    }
    const res = validateVideosCollection(
      curatedFile.json?.videos,
      validLangCodes,
      'curated-videos.json',
    );
    allErrors.push(...res.errors);
  }

  const feedFile = readAndParse('public/data/videos.json');
  let feedCount = 0;
  if (feedFile.exists) {
    for (const finding of detectLeakedSecrets(feedFile.raw)) {
      allErrors.push(`public/data/videos.json: ${finding}`);
    }
    const res = validateVideosCollection(
      feedFile.json?.videos,
      validLangCodes,
      'public/data/videos.json',
    );
    allErrors.push(...res.errors);
    feedCount = Array.isArray(feedFile.json?.videos) ? feedFile.json.videos.length : 0;
  }

  if (allErrors.length > 0) {
    console.error('Data validation failed:');
    for (const err of allErrors) {
      console.error(`  - ${err}`);
    }
    process.exitCode = 1;
    return;
  }

  const queryCount = sourcesFile.json?.youtubeQueries?.length ?? 0;
  const channelCount = sourcesFile.json?.youtubeRssChannels?.length ?? 0;
  const tiktokHashtagCount = sourcesFile.json?.tiktokSources?.hashtags?.length ?? 0;
  const tiktokProfileCount = sourcesFile.json?.tiktokSources?.profiles?.length ?? 0;
  const facebookPageCount = sourcesFile.json?.facebookSources?.pages?.length ?? 0;
  const archiveDays = sourcesFile.json?.archiveRules?.retentionDays;
  const archiveText = archiveDays ? `, ${archiveDays}d rolling archive` : '';
  const curatedCount = curatedFile.json?.videos?.length ?? 0;
  console.log(
    `Data validation passed (${validLangCodes.length} languages, ${queryCount} YT queries, ${channelCount} YT watchlist channels, ${tiktokHashtagCount} TikTok hashtags, ${tiktokProfileCount} TikTok profiles, ${facebookPageCount} FB pages${archiveText}, ${curatedCount} curated videos, ${feedCount} feed videos, 0 leaked secrets).`,
  );
}

main();
