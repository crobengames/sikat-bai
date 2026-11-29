# sikat-bai — Project Context & Architecture

This document is the living blueprint for **`sikat-bai`**. Read it before designing, scaffolding, or modifying features.

---

## 1. Project Overview & Philosophy

- **Name:** `sikat-bai`
- **Mission:** Surface trending short-form videos across six major social platforms with a **Cebuano-first** (`ceb`) discovery experience and multi-language filtering.
- **Experiment Transparency:** The maintainer is **not a web developer**, and this repository is **99.9% vibe-coded** as an open-source test. Every meaningful change is documented in [`PROMPT_LOG.md`](./PROMPT_LOG.md) alongside the prompt(s) that triggered it.
- **Cost Target:** **\$0 operational cost** using static hosting, static JSON data, free official API tiers, and GitHub Actions.

---

## 2. Supported Platforms & Realities

| Platform ID | Display Name | Official Free API | Embed / Playback Reality | Initial Sourcing Strategy |
| :--- | :--- | :--- | :--- | :--- |
| `youtube_shorts` | YouTube Shorts | Yes (YouTube Data API v3, quota-limited) | Reliable iframe embed (`youtube.com/embed/...`) | Scheduled GitHub Action + curated queries/watchlists |
| `tiktok` | TikTok | Restricted for open discovery (optional Apify free tier) | Official `player/v1` iframe + graceful fallback card; build-time thumbnail caching | Optional daily Apify connector (`APIFY_API_TOKEN`) for Cebuano hashtags/creators + curated links |
| `instagram_reels` | Instagram Reels | Restricted (requires business/app review) | Embeds frequently blocked or login-gated in browsers | Community submissions & curated links; always provide fallback card |
| `facebook_reels` | Facebook Reels | Restricted (optional Apify free tier) | Meta video plugin iframe + graceful fallback card; build-time thumbnail caching | Optional daily Apify connector (`APIFY_API_TOKEN`) for public Cebuano Pages + curated links |
| `x` | Twitter / X | Free tier is severely read-restricted | Tweet/video embed widget works inconsistently with privacy blockers | Community submissions & curated links; always provide fallback card |
| `threads` | Threads | Limited API access for third-party search | Limited embed support across browsers | Community submissions & curated links; always provide fallback card |

> [!IMPORTANT]
> Because Instagram, Facebook, X, Threads, and TikTok restrict free automated scraping and may block embedded iframes in user browsers, **every video card must render a graceful fallback** (thumbnail or platform placeholder, title, creator, language tag, metrics, and a direct outbound link) rather than relying solely on live iframes.

---

## 3. Hybrid \$0 Data Architecture

```mermaid
flowchart TD
    YT["YouTube Data API v3 (Scheduled GitHub Action)"] --> Merge["Data Normalizer & Ranking Script"]
    Community["Community Submissions (GitHub Issues / PRs)"] --> Merge
    Curated["Curated Cebuano Watchlists & Hashtags (JSON)"] --> Merge
    Future["Optional Pluggable Connectors (TikTok / Reels / X / Threads)"] -.-> Merge
    Merge --> StaticData["Static JSON Data (public/data/*.json)"]
    StaticData --> App["Vite + React + TypeScript + Tailwind App"]
    App --> Host["GitHub Pages / Cloudflare Pages ($0 Hosting)"]
```

- **Frontend:** `Vite` + `React` + `TypeScript` + `Tailwind CSS`.
- **Static Data Store:** JSON files committed or deployed under `public/data/` (e.g., `videos.json`, `creators.json`, `languages.json`). No backend database is required.
- **Scheduled Sync:** GitHub Actions run periodically (using secrets stored strictly in GitHub Actions Secrets, never in frontend code) to fetch new videos from free APIs like YouTube Data API v3 and optional Apify connectors, merge them with a **14-day rolling archive** (`archiveRules`: capped at 100/platform, 2/creator/platform, and 250 total with automatic score decay), normalize records, and update `public/data/`.
- **Community Curation:** Users submit trending links and language tags via GitHub Issue templates or Pull Requests.
- **Pluggable Adapters:** Ingestion scripts should use a clean provider interface so additional platform connectors can be added later without rewriting the UI.

---

## 4. Cebuano-First Language & Trending Strategy

- **Default Filter:** On initial page load, the active language filter defaults to **Cebuano** (`ceb`), with presets/filters for additional languages such as Tagalog (`tl`), English (`en`), Hiligaynon (`hil`), and `All`.
- **Multi-Signal Language Discovery:** Platforms rarely tag Cebuano accurately, and creators frequently code-switch between Cebuano, Tagalog, and English. Discovery combines:
  1. **Curated Bisaya/Cebuano hashtags & keywords** (e.g., `#bisaya`, `#cebuano`, `#cebu`, `#bisayavlogs`, `#cebuphilippines`, `#bisayahumor`).
  2. **Curated creator watchlists** known to produce Cebuano content.
  3. **Submitter/community language tags** (`primaryLanguage` + `languages[]`).
- **Trending Score Outline:** Combines normalized platform engagement metrics (when available from APIs or submissions), community upvotes/reactions, and a recency decay factor so fresh rising videos surface alongside viral hits.

---

## 5. Proposed Static JSON Schema (`VideoItem`)

```ts
export type PlatformId =
  | 'youtube_shorts'
  | 'tiktok'
  | 'instagram_reels'
  | 'facebook_reels'
  | 'x'
  | 'threads';

export interface VideoItem {
  id: string;
  platform: PlatformId;
  url: string;
  embedUrl?: string;
  title: string;
  creator: {
    name: string;
    handle?: string;
    url?: string;
  };
  thumbnailUrl?: string;
  primaryLanguage: string; // e.g., 'ceb'
  languages: string[];     // e.g., ['ceb', 'en']
  tags: string[];
  metrics: {
    views?: number;
    likes?: number;
    comments?: number;
    shares?: number;
    communityUpvotes: number;
  };
  trendingScore: number;
  source: 'youtube_api' | 'community_submission' | 'curated_watchlist' | 'connector';
  submittedBy?: string;
  publishedAt: string; // ISO 8601
  addedAt: string;     // ISO 8601
}
```

---

## 6. Visual Design System & Color Tokens

The UI is a **dark-first media hub** (with a light-mode toggle) designed so vertical video thumbnails and platform badges stand out clearly.

| Role | Hex | RGBA Hex | Usage |
| :--- | :--- | :--- | :--- |
| **Brand Blue (User)** | `#3771c8` | `#3771c8ff` | Primary brand accent, "Sikat" / top rank badges, active platform filters, primary CTAs |
| **Brand Green (User)** | `#00aa00` | `#00aa00ff` | Rising / fresh / verified badges, positive momentum indicators |
| **Brand Orange (User)** | `#ff6600` | `#ff6600ff` | Active language filters, primary language chips, focus rings, secondary accents |
| **Brand Charcoal (User)** | `#434343` | `#434343ff` | Dark-mode borders/dividers & subtle controls; light-mode primary text |
| **Dark Canvas** | `#121212` | `#121212ff` | App background in dark mode |
| **Dark Card Surface** | `#1c1c1c` | `#1c1c1cff` | Video cards, filter bars, and panels in dark mode |
| **Dark Elevated / Hover** | `#262626` | `#262626ff` | Card hover states, secondary buttons in dark mode |
| **Light Canvas (Toggle)** | `#f7f7f5` | `#f7f7f5ff` | App background in light mode |
| **Light Card Surface** | `#ffffff` | `#ffffffff` | Video cards and panels in light mode |
| **Light Border** | `#e5e5e5` | `#e5e5e5ff` | Dividers and card borders in light mode |
| **Dark Text (Primary / Muted)** | `#f5f5f5` / `#b3b3b3` | — | Body text and metadata on dark surfaces |
| **Light Text (Heading / Muted)** | `#1f1f1f` / `#666666` | — | Headings and muted metadata paired with `#434343` body text |
| **WCAG AA Dark-Mode Tints** | `#ff944d` / `#4ade80` / `#6ea3f0` | — | Readable orange/green/blue label text on `#1c1c1c` dark cards |
| **Hover Accents** | `#e55c00` / `#009900` / `#2f62b0` | — | Hover states for solid orange, green, and blue interactive elements |
| **Semantic Warning / Error** | `#f59e0b` / `#ef4444` | — | Broken embed notices, validation errors, rate-limit warnings |

---

## 7. Phased Roadmap

- **Phase 0 (Current Commit):** Initial repository foundation — `README.md`, `.gitignore`, `AGENTS.md`, `PROJECT_CONTEXT.md`, `PROMPT_LOG.md`, `LICENSE`.
- **Phase 1:** Scaffold Vite + React + TypeScript + Tailwind CSS app with dark/light theme toggle, brand palette, mock Cebuano feed, and platform + language filters.
- **Phase 2:** Build GitHub Actions data pipeline for YouTube Shorts (using GitHub Actions Secrets) writing normalized static JSON, plus free hosting setup (GitHub Pages / Cloudflare Pages).
- **Phase 3:** Upgrade to a **hybrid automated discovery engine** (YouTube Search + curated Cebuano creator watchlist with API stats enrichment), trending velocity & anti-spam quality filters, pluggable connector registry, automated data validation (`npm run validate:data`), and a clean UI hiding empty `(0)` platform tabs in favor of a transparent Feed Status modal.
- **Phase 4:** Expand pluggable connectors with optional free-tier Apify **TikTok** and **Facebook Reels** Cebuano connectors sharing one `APIFY_API_TOKEN` (rebalanced daily caches + breakout scoring + build-time thumbnail caching), plus other open-API platforms if available.
