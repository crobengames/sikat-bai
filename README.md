# sikat-bai

An open-source web application that tracks trending short-form videos across **Twitter/X**, **Instagram Reels**, **Facebook Reels**, **Threads**, **YouTube Shorts**, and **TikTok**, with language filtering defaulting to **Cebuano**.

> [!NOTE]
> **Vibe-Coding Experiment Disclaimer:** I am **not a web developer**, and this is a **99.9% vibe-coded open-source project**. `sikat-bai` is a public test and learning experiment—progress will be tracked transparently in [`PROMPT_LOG.md`](./PROMPT_LOG.md) alongside the exact prompts that caused the changes in each commit.

---

## Project Status

**Phase 3 — Hybrid Automated Discovery Engine, Quality Guardrails & Clean Platform UX**

- Hybrid YouTube Shorts sync combining **YouTube Search** + **Curated Cebuano Creator Watchlist** (`scripts/connectors/youtube-connector.mjs`) with automatic **keyless YouTube RSS fallback**
- Built-in **trending velocity** (`viewsPerHour` + engagement rate) and **anti-spam quality rules** (minimum search view threshold, max age/duration, spam keyword & channel blocklists in `data/sources.json`)
- Automated JSON & secret-leak validation (`npm run validate:data`) wired into GitHub Actions before deployment
- Clean platform bar that hides empty API-restricted `(0)` filters behind a transparent **Feed Status & Platform Coverage** modal
- Scheduled **8-hour GitHub Actions** build & deploy to **GitHub Pages** with zero noisy bot commits to `main`
- Next up (**Phase 4**): Pluggable connectors for additional open-API video platforms if free access becomes available, and ongoing Cebuano discovery tuning

---

## Setup & Running Locally

- **Deploy live & enable YouTube Data API v3:** Follow the step-by-step non-developer walkthrough in [`docs/SETUP_GUIDE.md`](./docs/SETUP_GUIDE.md).
- **Run locally in VS Code terminal:**
  1. Install packages: `npm.cmd install` (Windows PowerShell) or `npm install` (macOS/Linux)
  2. *(Optional)* Refresh live video data: `npm.cmd run sync:videos` (or `npm run sync:videos`)
  3. Start dev server: `npm.cmd run dev` (or `npm run dev`) and open the `http://localhost:...` link printed in the terminal.

---

## Planned Features

- **6-Platform Coverage:** Track trending short-form videos across **YouTube Shorts**, **TikTok**, **Instagram Reels**, **Facebook Reels**, **Twitter/X**, and **Threads**.
- **Cebuano-First Language Filter:** Filter videos by language, defaulting to **Cebuano** (`ceb`), using multi-signal discovery (curated Bisaya/Cebuano hashtags, keywords, creator watchlists, and community language tags).
- **Hybrid \$0 Data Pipeline:** Combines free official APIs (starting with YouTube Data API v3 via GitHub Actions), community submissions via GitHub Issues/PRs, and pluggable connectors for future expansion.
- **Dark-First Media Hub:** Deep charcoal surfaces so vertical video thumbnails pop, complete with a clean light-mode toggle.

---

## Planned Tech Stack

- **Frontend:** Vite + React + TypeScript + Tailwind CSS
- **Data Layer:** Static JSON files updated by scheduled GitHub Actions and community PRs (no backend database)
- **Hosting:** \$0 static hosting (GitHub Pages or Cloudflare Pages)

---

## Brand Color Palette

| Role | Hex (RGBA) | Hex | Usage |
| :--- | :--- | :--- | :--- |
| **Brand Blue** | `#3771c8ff` | `#3771c8` | Primary brand accent, top rank badges, platform filters, primary CTAs |
| **Brand Green** | `#00aa00ff` | `#00aa00` | Rising/fresh/verified badges, positive momentum |
| **Brand Orange** | `#ff6600ff` | `#ff6600` | Active language filters, focus rings, secondary accents |
| **Brand Charcoal** | `#434343ff` | `#434343` | Dark-mode borders & subtle controls; light-mode primary text |

See [`PROJECT_CONTEXT.md`](./PROJECT_CONTEXT.md) for the complete dark-first and light-toggle complementary token set.

---

## Documentation & Links

- [`PROJECT_CONTEXT.md`](./PROJECT_CONTEXT.md) — Architecture, platform constraints, JSON schema, color tokens, and roadmap.
- [`PROMPT_LOG.md`](./PROMPT_LOG.md) — Chronological log of every prompt and the changes it produced per commit.
- [`AGENTS.md`](./AGENTS.md) — Guardrails and instructions for AI coding agents working on this repo.
- [`LICENSE`](./LICENSE) — MIT License.
