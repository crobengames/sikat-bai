# Prompt & Progress Log

This file records the development progress of **`sikat-bai`** alongside the prompts that caused the changes in each commit.

## Archives
- Older entries are archived in batches of 25 under [`docs/prompt-archive/`](./docs/prompt-archive/README.md) once this log exceeds 25 entries or ~300 lines *(none archived yet)*.

---

## Entry Template

```markdown
## Entry #XXX — Short Title (YYYY-MM-DD)

### Triggering Prompt(s)
> Paste the user prompt(s) that initiated this change.

### Summary of Changes
- Bullet points describing what was added, updated, or fixed.

### Files Affected
- `path/to/file`

### Suggested Commit Message
`type: concise summary`
```

---

## Entry #001 — Initial Repository Foundation (2026-11-27)

### Triggering Prompt(s)
> `/plan /grill-me` I am planning to create a web app. This is going to be open source and be tracked on github. the project will track trending videos in, twitter/x, instagram reels, facebook reels, threads, youtube shorts and tiktok. User can filter by language initially the default is Cebuano. I would to see usuage of these colors for the site ff6600ff, 00aa00ff, 3771c8ff, 434343ff. Of course you add colors that would lcomplement them.
> Before starting the project I want to have an inital commit. YOu will not do it ofcourse I will commit it myself. The commit will have a readme, the usual gitignore agents rules and project context. The name of project is "sikat-bai". Please make sure to include in the read me that I am not a web developer and this is going to be 99.9% vibe coded project. This project is atest and progress will be added along with prompts that cause the change of the commit.

Follow-up clarification:
> doesn't antigravity generate fragments? could we perhaps add them on gitignore or is that unncessary?

### Design Decisions Captured (`/grill-me`)
- **Data Sourcing:** Hybrid \$0 approach — free official APIs (starting with YouTube Data API via GitHub Actions) + community submissions/curated links + pluggable future connectors.
- **Language & Trending:** Multi-signal discovery (curated Cebuano/Bisaya hashtags, keywords, creator watchlists + submitter language tags + engagement & community upvotes), defaulting to **Cebuano** (`ceb`).
- **Tech Stack & Hosting:** Vite + React + TypeScript + Tailwind CSS consuming static JSON updated via GitHub Actions (no backend database).
- **Visual Theme:** Dark-first media hub (with light toggle) anchored on `#ff6600`, `#00aa00`, `#3771c8`, and `#434343` with complementary surfaces and accessible tints.
- **Prompt Tracking:** Dedicated `PROMPT_LOG.md` linked from `README.md`, enforced by `AGENTS.md`.
- **License:** MIT License (`2026` with editable copyright holder placeholder).
- **Git Setup:** Local `git init -b main` only; maintainer commits manually via Fork.

### Summary of Changes
- Initialized local Git repository on branch `main` (`git init -b main`, no files staged or committed).
- Created foundational documentation, agent rules, project context, prompt journal, `.gitignore` (including defensive local AI cache ignores), and MIT `LICENSE`.

### Files Affected
- `README.md`
- `PROJECT_CONTEXT.md`
- `AGENTS.md`
- `PROMPT_LOG.md`
- `.gitignore`
- `LICENSE`

### Suggested Commit Message
`chore: initial repository foundation, context, and agent rules`

---

## Entry #002 — Phase 1 Interactive Frontend MVP (2026-11-27)

### Triggering Prompt(s)
> added the initial commit let's proceed to the next step

### Summary of Changes
- Scaffolded the **Vite + React + TypeScript + Tailwind CSS v4** frontend in `sikat-bai`.
- Configured the dark-first media-hub theme with a persistent light-mode toggle and mapped all brand & complementary color tokens (`#ff6600`, `#00aa00`, `#3771c8`, `#434343`) in `src/index.css`.
- Added Phase 1 static JSON sample data (`public/data/languages.json`, `public/data/videos.json`) covering Cebuano (`ceb`, default), Tagalog (`tl`), Hiligaynon (`hil`), and English (`en`) across all 6 platforms (`youtube_shorts`, `tiktok`, `instagram_reels`, `facebook_reels`, `x`, `threads`).
- Implemented `Header`, `FilterBar`, `VideoCard` (with graceful fallback posters), `VideoModal` (supporting iframe embeds and fallback details + outbound links), `InfoModal`, and local upvote persistence.
- Added unit and component integration tests with Vitest + React Testing Library (`src/utils/filterVideos.test.ts`, `src/App.test.tsx`).
- Updated `README.md` with Phase 1 status and plain-English local setup instructions.

### Files Affected
- `package.json`, `package-lock.json`
- `index.html`, `vite.config.ts`, `vitest.config.ts`, `tsconfig.json`, `tsconfig.app.json`, `tsconfig.node.json`, `eslint.config.js`
- `public/data/languages.json`, `public/data/videos.json`
- `src/index.css`, `src/main.tsx`, `src/vite-env.d.ts`, `src/App.tsx`
- `src/types/video.ts`, `src/constants/platforms.ts`, `src/utils/format.ts`, `src/utils/filterVideos.ts`
- `src/hooks/useTheme.ts`, `src/hooks/useUpvotes.ts`, `src/hooks/useFeedData.ts`
- `src/components/PlatformIcon.tsx`, `src/components/Header.tsx`, `src/components/FilterBar.tsx`, `src/components/VideoCard.tsx`, `src/components/VideoModal.tsx`, `src/components/InfoModal.tsx`
- `src/test/setup.ts`, `src/utils/filterVideos.test.ts`, `src/App.test.tsx`
- `README.md`, `PROMPT_LOG.md`

### Suggested Commit Message
`feat: scaffold Phase 1 Vite + React + Tailwind Cebuano-first UI`

---

## Entry #003 — Phase 2 Live YouTube Shorts Pipeline & GitHub Pages Setup (2026-11-27)

### Triggering Prompt(s)
> `/grill-me /plan` let's plan phase 2 first and what would be included in it

Design decisions from `/grill-me`:
- Host live on **GitHub Pages** via GitHub Actions while keeping local testing (`npm.cmd run dev` + `npm.cmd run sync:videos`).
- Use **YouTube Data API v3** (`YOUTUBE_API_KEY` secret / local `.env`) as primary source **plus automatic keyless YouTube RSS fallback**.
- Remove broken Phase 1 demo links; add `data/curated-videos.json` for real TikTok, Instagram Reels, Facebook Reels, X, and Threads links preserved across syncs.
- Run deploy-time sync **every 8 hours** (`0 */8 * * *`) + on push + manual button, with **zero bot commits** back to `main`.
- Use a Cebuano-heavy + PH multi-language query split (4 Cebuano + 1 Tagalog + 1 Hiligaynon + 1 PH English).
- Play YouTube Shorts inside a vertical `youtube-nocookie.com` modal player alongside a direct outbound fallback link and graceful fallback cards for restricted platforms.

Follow-up approval:
> sounds good let's build it

### Summary of Changes
- Added `data/sources.json`, `data/curated-videos.json`, `.env.example`, and `scripts/sync-youtube.mjs` + `scripts/lib/youtube-parser.mjs` (`npm.cmd run sync:videos`).
- Replaced Phase 1 placeholder demo links in `public/data/videos.json` with a live synced YouTube snapshot featuring real URLs, real thumbnails, and playable embed URLs.
- Added `.github/workflows/deploy.yml` for 8-hour scheduled + push + manual deploy-time sync & GitHub Pages deployment.
- Updated `VideoModal.tsx` with a centered `9:16` vertical player and fallback guidance, and updated `App.tsx` with a green `Live Feed` status bar and friendly empty-platform CTA.
- Added `docs/SETUP_GUIDE.md` with click-by-click instructions for GitHub Pages and free `YOUTUBE_API_KEY` setup.
- Added `scripts/lib/youtube-parser.test.mjs` and expanded `src/App.test.tsx`.

### Files Affected
- `.env.example`, `.github/workflows/deploy.yml`, `docs/SETUP_GUIDE.md`
- `data/sources.json`, `data/curated-videos.json`, `public/data/videos.json`
- `scripts/sync-youtube.mjs`, `scripts/lib/youtube-parser.mjs`, `scripts/lib/youtube-parser.test.mjs`
- `package.json`, `src/types/video.ts`, `src/hooks/useFeedData.ts`, `src/components/VideoModal.tsx`, `src/App.tsx`, `src/App.test.tsx`
- `README.md`, `PROMPT_LOG.md`

### Suggested Commit Message
`feat: add Phase 2 live YouTube Shorts sync pipeline and GitHub Pages deploy`

---

## Entry #004 — Swap `#ff6600` and `#3771c8` Theme Roles (2026-11-27)

### Triggering Prompt(s)
> this is nice. I can see it working now. However I want to change the colors in the site. Let's swap the ff6600ff and 3771c8ff. I wanna see if it's even better.

### Summary of Changes
- Swapped the visual roles of **Brand Orange (`#ff6600`)** and **Brand Blue (`#3771c8`)** across the entire UI while keeping CSS token names accurate (`--color-brand-orange: #ff6600`, `--color-brand-blue: #3771c8`).
- **Brand Blue (`#3771c8`)** now leads the header logo badge, BETA pill, favicon, top `#1–#3` rank badges, active platform filters, card hover highlights, and primary CTAs (`Submit Video`, `Watch`, `Open on [Platform]`, `Retry`).
- **Brand Orange (`#ff6600`)** now highlights active language filters (`Cebuano`, etc.), primary language chips (`ceb`), keyboard focus outlines, and secondary/accent actions (`Preview`, `About`, `Reset filters`, `View All Platforms`, `Got it`).
- Updated color role descriptions in `PROJECT_CONTEXT.md` and `README.md`.

### Files Affected
- `index.html`, `src/index.css`
- `src/components/Header.tsx`, `src/components/FilterBar.tsx`, `src/components/VideoCard.tsx`, `src/components/VideoModal.tsx`, `src/components/InfoModal.tsx`
- `src/App.tsx`, `src/constants/platforms.ts`
- `PROJECT_CONTEXT.md`, `README.md`, `PROMPT_LOG.md`

### Suggested Commit Message
`style: swap #ff6600 and #3771c8 theme roles`

---

## Entry #005 — Future-Proof Prompt Log for Token Efficiency (2026-11-28)

### Triggering Prompt(s)
> curious question since we are constantly adding to PROMPT_LOG would the affect the token usage of my prompts?
> let's future proof this and do both 1 and 2 is that okay?

### Summary of Changes
- Updated `AGENTS.md` Section 4 with token-efficient appending rules (only inspect the last ~20 lines before appending) and a 25-entry archiving policy.
- Created `docs/prompt-archive/README.md` to explain the batch archive convention.
- Added an **Archives** section to the top of `PROMPT_LOG.md` linking to `docs/prompt-archive/README.md`.

### Files Affected
- `AGENTS.md`
- `PROMPT_LOG.md`
- `docs/prompt-archive/README.md`

### Suggested Commit Message
`docs: future-proof PROMPT_LOG.md with append and archive rules`

---

## Entry #006 — Phase 3: Hybrid Automated Engine, Quality Guardrails & Clean Platform UX (2026-11-28)

### Triggering Prompt(s)
> /compact now let's move on to the next phase/stage
> I don't like any of these would have really prepare automated one because what if nobody sends or what if it wasn't even trending or what if it was a bad actor.
> expound more on option 1
> I don't want more language what we currently have is plenty for now. But the rest sounds good. Also I still don't know how we gonna solve the rest of the video filtesr like facebook and tiktok

### Summary of Changes
- Pivoted Phase 3 away from open community submission forms to a **zero-moderation, automated-first discovery engine**:
  - Created a pluggable connector architecture (`scripts/connectors/youtube-connector.mjs`, `scripts/connectors/registry.mjs`) combining YouTube Data API search + the curated Cebuano creator watchlist with real API view/like/comment enrichment.
  - Upgraded `calculateTrendingScore` and `detectLanguagesAndSignals` in `scripts/lib/youtube-parser.mjs` to track `viewsPerHour` velocity and use word-boundary matching for Cebuano keywords (avoiding false positives like `Dubai` matching `bai`).
  - Added anti-spam & quality rules (`data/sources.json` `qualityRules` + `scripts/lib/quality-filter.mjs`) to drop low-view search noise, stale/long videos, and spam keywords/channels.
  - Added `scripts/lib/data-validator.mjs` and `npm run validate:data` (`scripts/validate-data.mjs`) checking schema integrity and accidental leaked secrets, wired into `.github/workflows/deploy.yml`.
  - Updated the React UI (`Header.tsx`, `FilterBar.tsx`, `InfoModal.tsx`, `VideoModal.tsx`, `platforms.ts`, `useFeedData.ts`, `App.tsx`) to hide empty `(0)` API-restricted platform tabs behind an honest **Feed Status & Platform Coverage** modal and show `views/hr` velocity in video previews.
  - Kept the existing 4 languages (`ceb`, `tl`, `hil`, `en`) untouched and added unit/integration tests for all new modules.

### Files Affected
- `data/sources.json`
- `package.json`
- `scripts/lib/youtube-parser.mjs`, `scripts/lib/youtube-parser.test.mjs`
- `scripts/lib/quality-filter.mjs`, `scripts/lib/quality-filter.test.mjs`
- `scripts/lib/data-validator.mjs`, `scripts/lib/data-validator.test.mjs`
- `scripts/validate-data.mjs`, `scripts/sync-youtube.mjs`
- `scripts/connectors/youtube-connector.mjs`, `scripts/connectors/registry.mjs`
- `.github/workflows/deploy.yml`
- `src/types/video.ts`, `src/constants/platforms.ts`, `src/hooks/useFeedData.ts`
- `src/components/Header.tsx`, `src/components/FilterBar.tsx`, `src/components/InfoModal.tsx`, `src/components/VideoModal.tsx`
- `src/App.tsx`, `src/App.test.tsx`
- `PROJECT_CONTEXT.md`, `README.md`, `docs/SETUP_GUIDE.md`, `PROMPT_LOG.md`

### Suggested Commit Message
`feat: upgrade Phase 3 automated hybrid sync, quality filters, and platform status UI`


---

## Entry #007 — Phase 4: Optional Free-Tier TikTok Cebuano Connector via Apify (2026-11-28)

### Triggering Prompt(s)
> "I want to integrate popular videos from tiktok. I asked another model and this is the context it gave. You think this is feasible? ... let's try option a first"

### Summary of Changes
- Added an optional, free-tier-safe **TikTok Cebuano trend connector** powered by Apify (`clockworks/tiktok-scraper`) with a 20-hour daily cache (`cacheTtlHours: 20`) and a 36-item cap (`maxItemsPerRun: 36`) to stay within Apify's \$5/month free credit.
- Created `scripts/lib/tiktok-parser.mjs` to normalize Apify TikTok items into `VideoItem`, calculate **play-to-follower breakout scores** (`playToFollowerRatio` + `Breakout: X.Xx followers` signals), detect Cebuano keywords/hashtags, and output `https://www.tiktok.com/embed/v2/<id>` vertical modal embeds.
- Created `scripts/connectors/tiktok-connector.mjs` using `Authorization: Bearer` headers, graceful fallback to cached videos on missing tokens or Apify quota errors (`402`), and **build-time thumbnail caching** into `public/data/thumbnails/tiktok/` to avoid TikTok's 24–48h signed CDN URL expiration.
- Updated `scripts/connectors/registry.mjs`, `scripts/sync-youtube.mjs`, `scripts/lib/quality-filter.mjs`, `scripts/lib/data-validator.mjs`, and `scripts/validate-data.mjs` to support multi-platform sync (`multi_platform`, `tiktok_apify`), enforce quality rules on `connector` items, validate `tiktokSources`, and detect accidental leaked `apify_api_...` tokens.
- Updated frontend types and status UI (`src/types/video.ts`, `src/constants/platforms.ts`, `src/components/InfoModal.tsx`, `src/App.tsx`) so TikTok shows **Optional Setup** when no token is configured and **Live Auto-Sync** when active.
- Updated `.github/workflows/deploy.yml` with `actions/cache@v4` for `.cache` and `public/data/thumbnails`, `APIFY_API_TOKEN` secret wiring, and a `force_tiktok_sync` manual workflow input; updated `.gitignore`, `.env.example`, `PROJECT_CONTEXT.md`, and `docs/SETUP_GUIDE.md`.
- Added unit and integration tests in `scripts/lib/tiktok-parser.test.mjs`, `scripts/connectors/tiktok-connector.test.mjs`, `scripts/lib/quality-filter.test.mjs`, `scripts/lib/data-validator.test.mjs`, and `src/App.test.tsx`.

### Files Affected
- `.gitignore`, `.env.example`, `.github/workflows/deploy.yml`
- `data/sources.json`
- `scripts/lib/tiktok-parser.mjs`, `scripts/lib/tiktok-parser.test.mjs`
- `scripts/connectors/tiktok-connector.mjs`, `scripts/connectors/tiktok-connector.test.mjs`, `scripts/connectors/registry.mjs`
- `scripts/sync-youtube.mjs`, `scripts/validate-data.mjs`
- `scripts/lib/quality-filter.mjs`, `scripts/lib/quality-filter.test.mjs`
- `scripts/lib/data-validator.mjs`, `scripts/lib/data-validator.test.mjs`
- `src/types/video.ts`, `src/constants/platforms.ts`, `src/components/InfoModal.tsx`, `src/App.tsx`, `src/App.test.tsx`
- `docs/SETUP_GUIDE.md`, `PROJECT_CONTEXT.md`, `PROMPT_LOG.md`

### Suggested Commit Message
`feat: add optional Apify TikTok Cebuano trend connector with daily cache and breakout scoring`


---

## Entry #008 — Fix TikTok Modal Playback Using Official `player/v1` Iframe (2026-11-28)

### Triggering Prompt(s)
> "the tiktok platform manage to display 6. The video however do not play on the popup so I have to use the external link. Other than that I don't see anything off when compared to youtube"

### Summary of Changes
- Switched TikTok embed generation in `scripts/lib/tiktok-parser.mjs` from the legacy `embed/v2` URL to TikTok's official `https://www.tiktok.com/player/v1/<video_id>?controls=1&description=1&music_info=1` endpoint.
- Added `resolveEmbedUrl` in `src/components/VideoModal.tsx` to automatically upgrade any already-cached `embed/v2` TikTok URLs to `player/v1` on the client, and added `fullscreen` to `allow` plus `referrerPolicy="strict-origin-when-cross-origin"` on the preview `<iframe>`.
- Updated `scripts/lib/tiktok-parser.test.mjs`, `src/App.test.tsx`, and `PROJECT_CONTEXT.md`.

### Files Affected
- `scripts/lib/tiktok-parser.mjs`, `scripts/lib/tiktok-parser.test.mjs`
- `src/components/VideoModal.tsx`, `src/App.test.tsx`
- `PROJECT_CONTEXT.md`, `PROMPT_LOG.md`

### Suggested Commit Message
`fix: use TikTok player/v1 embed endpoint and referrer policy for modal playback`


---

## Entry #009 — Phase 4: Daily Facebook Reels Connector & Shared Apify Free-Tier Budget (2026-11-28)

### Triggering Prompt(s)
> "I stash it now let's plan out facebook"
> "Let's do daily for both"

### Summary of Changes
- Added a daily **Facebook Reels connector** powered by Apify (`apify/facebook-reels-scraper`) sharing the existing `APIFY_API_TOKEN` secret.
- Rebalanced `data/sources.json` daily caps so both platforms fit inside Apify's \$5/month free credit (~22 TikTok items/day + ~18 Facebook Reels/day across 6 public Cebuano Facebook Pages: Sugbo.ph, Kalami Cebu, The Chui Show, Vic Desucatan, CDN Digital, SunStar Cebu; both using `cacheTtlHours: 20`).
- Created `scripts/lib/facebook-parser.mjs` (`parseMetricCount`, `extractFacebookReelId`, `buildFacebookEmbedUrl`, `calculateFacebookTrendingScore`, `normalizeFacebookReelsItems`) and `scripts/connectors/facebook-connector.mjs` with Bearer authentication, `.cache/facebook-feed.json`, build-time thumbnail caching into `public/data/thumbnails/facebook/`, and graceful fallback on missing tokens or `HTTP 402`.
- Updated `scripts/connectors/registry.mjs`, `scripts/sync-youtube.mjs`, `scripts/lib/data-validator.mjs`, `scripts/validate-data.mjs`, and `.github/workflows/deploy.yml` (added `force_facebook_sync` manual input).
- Updated `src/types/video.ts`, `src/constants/platforms.ts`, `src/components/VideoModal.tsx` (vertical 9:16 framing for Facebook Reels), `src/components/InfoModal.tsx`, and `src/App.tsx` (dynamic multi-platform sync labels and **Optional Setup** status badge).
- Updated `docs/SETUP_GUIDE.md`, `PROJECT_CONTEXT.md`, and added tests in `scripts/lib/facebook-parser.test.mjs`, `scripts/connectors/facebook-connector.test.mjs`, `scripts/lib/data-validator.test.mjs`, and `src/App.test.tsx`.

### Files Affected
- `data/sources.json`, `.env.example`, `.github/workflows/deploy.yml`
- `scripts/lib/facebook-parser.mjs`, `scripts/lib/facebook-parser.test.mjs`
- `scripts/connectors/facebook-connector.mjs`, `scripts/connectors/facebook-connector.test.mjs`, `scripts/connectors/registry.mjs`
- `scripts/sync-youtube.mjs`, `scripts/validate-data.mjs`
- `scripts/lib/data-validator.mjs`, `scripts/lib/data-validator.test.mjs`
- `src/types/video.ts`, `src/constants/platforms.ts`, `src/components/VideoModal.tsx`, `src/components/InfoModal.tsx`, `src/App.tsx`, `src/App.test.tsx`
- `docs/SETUP_GUIDE.md`, `PROJECT_CONTEXT.md`, `PROMPT_LOG.md`

### Suggested Commit Message
`feat: add daily Apify Facebook Reels Cebuano connector and rebalance free-tier caps`


---

## Entry #010 — Fix Facebook Reels Parser for Live Apify Schema & Drop Restricted Pages (2026-11-28)

### Triggering Prompt(s)
> "I just check apify and it looks like we already but .3 cents and facebok is not working"

### Summary of Changes
- Inspected the live `apify/facebook-reels-scraper` dataset output (`LW2RvW0flZMTzt5oN`) and updated `scripts/lib/facebook-parser.mjs` to handle the exact Apify payload structure:
  - Skips `{ error: "not_available" }` items instead of trying to parse them.
  - Extracts IDs and clean `/reel/...` URLs from `video.id`, `playback_video.id`, `shareable_url`, `topLevelReelUrl`, and `playback_video.permalink_url` (avoiding broken `/posts/undefined/` `topLevelUrl` values).
  - Reads thumbnails from `playback_video.thumbnailImage.uri` and `video.first_frame_thumbnail`, duration from `playback_video.length_in_second` / `playable_duration_in_ms`, creator from `video_owner`, and views from `playCountRounded` / `play_count_reduced`.
  - Falls back cleanly to `Facebook Reel by <creator>` (or non-generic track title) when `text` is empty.
- Removed the 2 Facebook Pages that returned `not_available` (`vicdesucatan`, `sunstarcebu`) from `data/sources.json` and lowered `facebookSources.maxItemsPerRun` from `18` to `12` (~12 Reels/day across 4 verified public Cebuano Pages, keeping combined TikTok + Facebook spend around ~\$3.50/month).
- Added a regression test in `scripts/lib/facebook-parser.test.mjs` covering the real Apify output shape and updated `docs/SETUP_GUIDE.md`.

### Files Affected
- `scripts/lib/facebook-parser.mjs`, `scripts/lib/facebook-parser.test.mjs`
- `data/sources.json`
- `docs/SETUP_GUIDE.md`, `PROMPT_LOG.md`

### Suggested Commit Message
`fix: align Facebook Reels parser with live Apify schema and drop restricted pages`


---

## Entry #011 — Rebalance TikTok & Facebook Reels to Equal 50/50 Daily Caps (2026-11-28)

### Triggering Prompt(s)
> "the rebalance is nice but I don't really favor tiktok over facebook so can we do another rebalance+ tiktok seemed cost more too."

### Summary of Changes
- Rebalanced `data/sources.json` to an equal 50/50 daily item split so neither platform is favored while staying inside Apify's \$5/month free credit:
  - `tiktokSources`: `maxItemsPerRun: 16`, `resultsPerPage: 2` (8 sources × 2 = 16 items/day).
  - `facebookSources`: `maxItemsPerRun: 16`, `resultsLimit: 4` (4 verified Cebuano pages × 4 = 16 Reels/day).
- Updated the free-tier budget note in `docs/SETUP_GUIDE.md`.

### Files Affected
- `data/sources.json`
- `docs/SETUP_GUIDE.md`
- `PROMPT_LOG.md`

### Suggested Commit Message
`chore: rebalance TikTok and Facebook Reels daily Apify caps to equal 16/day split`


---

## Entry #012 — Rebalance Daily Apify Caps to 20 Facebook Reels / 12 TikTok (2026-11-28)

### Triggering Prompt(s)
> "let's do more on facebook 20 on FB and 12 on tiktok how about that?"

### Summary of Changes
- Updated `data/sources.json` daily Apify caps to prioritize Facebook Reels while keeping combined spend inside Apify's \$5/month free credit (~ \$3.80/month):
  - `facebookSources`: `maxItemsPerRun: 20`, `resultsLimit: 5` (4 verified Cebuano pages × 5 = 20 Reels/day).
  - `tiktokSources`: `maxItemsPerRun: 12`, `resultsPerPage: 2` (capped at 12 billed items/day).
- Updated Part 8 of `docs/SETUP_GUIDE.md` to reflect the 20 FB / 12 TikTok caps.

### Files Affected
- `data/sources.json`
- `docs/SETUP_GUIDE.md`
- `PROMPT_LOG.md`

### Suggested Commit Message
`chore: rebalance daily Apify caps to 20 Facebook Reels and 12 TikTok items`


---

## Entry #013 — Unified 14-Day Rolling Feed Archive Across All Platforms (2026-11-28)

### Triggering Prompt(s)
> "Let's do your suggestion for tiktok/facebook but for all platforms"

### Summary of Changes
- Added a unified **14-day rolling feed archive** across all platforms (`youtube_shorts`, `tiktok`, `facebook_reels`, and any future connectors) at \$0 extra API/Apify cost:
  - Added `archiveRules` (`enabled: true`, `retentionDays: 14`, `maxPerPlatform: 60`, `maxTotalVideos: 180`) in `data/sources.json` and schema validation in `scripts/lib/data-validator.mjs` / `scripts/validate-data.mjs`.
  - Created `scripts/lib/rolling-archive.mjs` with `mergeWithRollingArchive`, `rescoreArchivedVideo` (recalculates time-decay `trendingScore`, `viewsPerHour`, and `isRising` across platforms), and `hydrateAndPruneLocalThumbnails` (preserves thumbnails referenced by surviving archived videos and removes unreferenced stale files).
  - Removed eager pre-deletion of local thumbnails in `scripts/connectors/tiktok-connector.mjs` and `scripts/connectors/facebook-connector.mjs` so multi-day archived cards retain their cached cover images until pruned post-merge.
  - Updated `scripts/sync-youtube.mjs` to persist `.cache/feed-archive.json` (seeding from existing `public/data/videos.json` on first run), apply rolling archive merging + thumbnail pruning, and derive `activeConnectors` / `syncMode` from both fresh and surviving rolling items.
  - Updated `.github/workflows/deploy.yml` cache key to `feed-cache-...` (with `tiktok-cache-` fallback restore-key for seamless transition).
  - Updated `docs/SETUP_GUIDE.md`, `PROJECT_CONTEXT.md`, `scripts/lib/data-validator.test.mjs`, `scripts/connectors/tiktok-connector.test.mjs`, `scripts/connectors/facebook-connector.test.mjs`, and created `scripts/lib/rolling-archive.test.mjs`.

### Files Affected
- `data/sources.json`, `.github/workflows/deploy.yml`
- `scripts/lib/rolling-archive.mjs`, `scripts/lib/rolling-archive.test.mjs`
- `scripts/connectors/tiktok-connector.mjs`, `scripts/connectors/tiktok-connector.test.mjs`
- `scripts/connectors/facebook-connector.mjs`, `scripts/connectors/facebook-connector.test.mjs`
- `scripts/sync-youtube.mjs`, `scripts/validate-data.mjs`
- `scripts/lib/data-validator.mjs`, `scripts/lib/data-validator.test.mjs`
- `docs/SETUP_GUIDE.md`, `PROJECT_CONTEXT.md`, `PROMPT_LOG.md`

### Suggested Commit Message
`feat: add 14-day rolling feed archive with score decay and caps across all platforms`

---

## Entry #014 — Fix YouTube Cebuano Watchlist, Creator Discovery & 6-Hour PHT Schedule (2026-11-29)

### Triggering Prompt(s)
> "Youtube feed is wrong this need to be adjusted. For example the channels on the watchlist are not cebuano content creators. the current feed is now full of thecHUISHOW in the default Cebuano filter. The live feed also says it was update 9h ago but youtube update every 8 hours right."
> *(Follow-up clarifications: remove `@TheChuiShow`, `@cebuano101`, `@vicdesucatan`, `@gmanews`, and `@ABSCBNNews`; add `@HaydolFoodTrip` and Cebuano/Bisaya creators; prioritize new creator discovery; update YouTube sync to every 6 hours starting 5:00 AM GMT+8 / PHT.)*

### Summary of Changes
- Replaced non-Cebuano channels (`@TheChuiShow`, `@cebuano101`, `@vicdesucatan`, `@gmanews`, `@ABSCBNNews`) in `data/sources.json` (`youtubeRssChannels` and `facebookSources.pages`) with authentic Cebuano/Bisaya creators (`@HaydolFoodTrip`, `@BAITVcebu`, `@DavaoConyoOfficial`, `@AlMoralde`, `@MedyoMaldito`, `@ChitoSamontina`, `@SugboPH`, `@KalamiCebu`, `@artistkocebu`), tuned Cebuano discovery queries (`minSearchViews: 500`, `order`, `publishedAfterDays`), and enabled `maxPerCreator: 2` and `maxWatchlistAgeDays: 45`.
- Tightened Cebuano language detection in `scripts/lib/youtube-parser.mjs` (removed ambiguous `"sikat"` and stopped place-only words like `"cebu"`/`"davao"` from tagging non-Cebuano videos as `ceb`), added `/shorts/` preference in Atom RSS fallback parsing, and updated `scripts/connectors/youtube-connector.mjs` to scan 15 RSS entries per channel and tag open-search discoveries as `'New Creator Discovery'`.
- Added per-creator diversity capping (`maxPerCreator`) and immediate pruning of removed watchlist channels in `scripts/lib/rolling-archive.mjs`, `scripts/sync-youtube.mjs`, and `scripts/connectors/facebook-connector.mjs`, plus `maxWatchlistAgeDays` in `scripts/lib/quality-filter.mjs` and schema validation in `scripts/lib/data-validator.mjs`.
- Updated `.github/workflows/deploy.yml` cron to `'7 3,9,15,21 * * *'` (every 6 hours at `05:07`, `11:07`, `17:07`, `23:07` PHT / GMT+8 to avoid `:00` UTC queue congestion), added `{ cache: 'no-cache' }` in `src/hooks/useFeedData.ts`, added a local-timestamp hover tooltip in `src/App.tsx`, and updated schedule copy in `src/components/InfoModal.tsx`, `src/constants/platforms.ts`, and `docs/SETUP_GUIDE.md`.
- Refreshed `public/data/videos.json` and added unit test coverage across parser, quality filter, rolling archive, Facebook connector, and data validator tests.

### Files Affected
- `data/sources.json`, `public/data/videos.json`, `.github/workflows/deploy.yml`
- `scripts/lib/youtube-parser.mjs`, `scripts/lib/youtube-parser.test.mjs`
- `scripts/connectors/youtube-connector.mjs`, `scripts/connectors/facebook-connector.mjs`, `scripts/connectors/facebook-connector.test.mjs`
- `scripts/lib/quality-filter.mjs`, `scripts/lib/quality-filter.test.mjs`
- `scripts/lib/rolling-archive.mjs`, `scripts/lib/rolling-archive.test.mjs`
- `scripts/lib/data-validator.mjs`, `scripts/lib/data-validator.test.mjs`, `scripts/sync-youtube.mjs`
- `src/hooks/useFeedData.ts`, `src/App.tsx`, `src/components/InfoModal.tsx`, `src/constants/platforms.ts`
- `docs/SETUP_GUIDE.md`, `PROMPT_LOG.md`

### Suggested Commit Message
`fix: curate Cebuano YouTube watchlist, cap per-creator flood, and move sync to 6h PHT schedule`

---

## Entry #015 — Expand Facebook Reels Watchlist, Support `/p/` & `profile.php?id=` URLs & Add Per-Platform Quality Overrides (2026-11-29)

### Triggering Prompt(s)
> "youtube and tiktok looks good specialy the variety in there. Facebook however only have 6 and it's not well varied basicaly 3 channels only and how come it ended with 6 I thought we are querying 20 on FB?"
> "Let's add Mika Bisayang haponesa, can also add girley mindset & family let's also avoid adding the same people that already exist on youtube and tiktok"
> "https://www.facebook.com/recmargwapo/, https://www.facebook.com/djheart2021/, https://www.facebook.com/p/Mika-Bisayang-haponesa-61556407183380/ btw since I'm directly linking this page how would this affect visibility of new creators in facebook reels?"

### Summary of Changes
- Added `extractFacebookPageKeys(url)` in `scripts/lib/facebook-parser.mjs` and wired it into `scripts/connectors/facebook-connector.mjs`, `scripts/lib/rolling-archive.mjs`, and `scripts/sync-youtube.mjs` so `/p/<slug>-<id>/`, `profile.php?id=<id>`, `/people/<name>/<id>/`, and standard vanity Facebook URLs match accurately without colliding.
- Added `qualityRules.platformOverrides` support in `scripts/lib/quality-filter.mjs` (`getEffectiveQualityRules`) and `scripts/lib/data-validator.mjs`, and configured `facebook_reels` in `data/sources.json` with `maxDurationSeconds: 300` (so 3–5 min Cebuano Facebook Reels are accepted while 60+ min livestreams stay blocked) and `maxWatchlistAgeDays: 0` (since `apify/facebook-reels-scraper` returns popular/featured Reels alongside recent ones).
- Expanded `facebookSources.pages` in `data/sources.json` to 7 live-verified working Cebuano pages (`CDN Digital`, `Page ni Recmar`, `Girley Mindset & Family`, `Mika Bisayang Haponesa`, `Bisayang Hilaw`, `Sugbo.ph`, `Kalami Cebu`) with `resultsLimit: 3` and `maxItemsPerRun: 20` (after testing and dropping 3 restricted/empty candidate pages: `iluvcebu`, `cebuflashreport`, `mycebuph`).
- Refreshed `public/data/videos.json` (14 varied Facebook Reels — 2 per page across all 7 pages, 33 Cebuano videos total) and added unit tests in `scripts/lib/facebook-parser.test.mjs`, `scripts/lib/quality-filter.test.mjs`, and `scripts/lib/data-validator.test.mjs`.

### Files Affected
- `data/sources.json`, `public/data/videos.json`
- `scripts/lib/facebook-parser.mjs`, `scripts/lib/facebook-parser.test.mjs`
- `scripts/connectors/facebook-connector.mjs`, `scripts/lib/rolling-archive.mjs`, `scripts/sync-youtube.mjs`
- `scripts/lib/quality-filter.mjs`, `scripts/lib/quality-filter.test.mjs`
- `scripts/lib/data-validator.mjs`, `scripts/lib/data-validator.test.mjs`
- `PROMPT_LOG.md`

### Suggested Commit Message
`feat: expand Cebuano Facebook Reels pages, support /p/ URLs, and add per-platform quality overrides`

---

## Entry #016 — Add Rule Requiring Questions Be Answered Before Building or Modifying (2026-11-29)

### Triggering Prompt(s)
> "I commit what you made simple because it is done. But I want make a new rule. Please do not start building/modifying anything when I still have a question/s. I ask 'btw since I'm directly linking this page how would this affect visibility of new creators in facebook reels?' but you just straight up change the project."

### Summary of Changes
- Added **Rule 8 ("Answer Questions Before Building or Modifying")** to `AGENTS.md` so all AI agents must answer any open questions from the user and wait for explicit confirmation before editing files or running modifying commands.

### Files Affected
- `AGENTS.md`, `PROMPT_LOG.md`

### Suggested Commit Message
`docs: add rule requiring agents to answer questions before modifying code`

---

## Entry #017 — Add Rule Requiring Pros and Cons When Presenting Options (2026-11-29)

### Triggering Prompt(s)
> "When presetting an option also tell me the pros and cons so I can make inform decisions"

### Summary of Changes
- Added **Rule 9 ("Include Pros and Cons When Presenting Options")** to `AGENTS.md` requiring agents to clearly list the pros and cons of each option in plain English whenever presenting choices or trade-offs.

### Files Affected
- `AGENTS.md`, `PROMPT_LOG.md`

### Suggested Commit Message
`docs: add rule requiring pros and cons when presenting options`

---

## Entry #018 — Rebalance TikTok (36 every ~36h) & Facebook (20 every ~3d) and Raise Archive Caps (2026-11-29)

### Triggering Prompt(s)
> "/plan I discard everything but let's rebalance tiktok and facebook. Since facebook is already harded coded channel we don't need to check them daily so every 3 days should be fine. Then what we save on facebook we add to tiktok."
> *(Follow-up choices: switch TikTok to every ~36 hours / 1.5 days with 36 items/run and add `#bisdak` & `#cebuano`; increase rolling archive caps to `maxPerPlatform: 100` and `maxTotalVideos: 250`.)*

### Summary of Changes
- Rebalanced Apify sync schedules and fetch budgets in `data/sources.json` while keeping combined monthly spend around **~\$3.68/month** (inside Apify's \$5/month free allowance):
  - `tiktokSources`: set `cacheTtlHours: 32` (~36h / 1.5 days), `maxItemsPerRun: 36`, `resultsPerPage: 4`, and added `#bisdak` and `#cebuano` Cebuano hashtags (7 hashtags + 3 profiles).
  - `facebookSources`: set `cacheTtlHours: 68` (~every 3 days), keeping `maxItemsPerRun: 20`, `resultsLimit: 3`, and the 7 verified Cebuano pages.
- Raised `archiveRules` caps in `data/sources.json` from `maxPerPlatform: 60` / `maxTotalVideos: 180` to `maxPerPlatform: 100` / `maxTotalVideos: 250` (keeping `retentionDays: 14` and `maxPerCreator: 2`).
- Updated cache log wording in `scripts/connectors/tiktok-connector.mjs` and `scripts/connectors/facebook-connector.mjs`, workflow input labels/comments in `.github/workflows/deploy.yml`, UI copy in `src/constants/platforms.ts` and `src/components/InfoModal.tsx`, and documentation in `docs/SETUP_GUIDE.md` and `PROJECT_CONTEXT.md`.

### Files Affected
- `data/sources.json`, `.github/workflows/deploy.yml`
- `scripts/connectors/tiktok-connector.mjs`, `scripts/connectors/facebook-connector.mjs`
- `src/constants/platforms.ts`, `src/components/InfoModal.tsx`
- `docs/SETUP_GUIDE.md`, `PROJECT_CONTEXT.md`, `PROMPT_LOG.md`

### Suggested Commit Message
`chore: rebalance TikTok (36/36h) & Facebook (20/3d) Apify caps and raise archive limits`
