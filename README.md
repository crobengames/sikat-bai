# sikat-bai

An open-source web application that tracks trending short-form videos across **Twitter/X**, **Instagram Reels**, **Facebook Reels**, **Threads**, **YouTube Shorts**, and **TikTok**, with language filtering defaulting to **Cebuano**.

> [!NOTE]
> **Vibe-Coding Experiment Disclaimer:** I am **not a web developer**, and this is a **99.9% vibe-coded open-source project**. `sikat-bai` is a public test and learning experiment—progress will be tracked transparently in [`PROMPT_LOG.md`](./PROMPT_LOG.md) alongside the exact prompts that caused the changes in each commit.

---

## Project Status

**Phase 1 — Interactive Frontend MVP (Sample Data)**

- Interactive dark-first media hub with light-mode toggle (`#ff6600ff`, `#00aa00ff`, `#3771c8ff`, `#434343ff`)
- Cebuano (`ceb`) default language filter + multi-language & 6-platform filters, search, sorting, local upvotes, and graceful fallback previews
- Next up (**Phase 2**): Automated YouTube Shorts fetcher via GitHub Actions + live hosting

---

## Running Locally

1. Open a terminal in the project folder (`d:\Projects\Antigravity Web App\sikat-bai`).
2. Install packages:
   - **Windows (PowerShell):** `npm.cmd install`
   - **macOS / Linux:** `npm install`
3. Start the local dev server:
   - **Windows (PowerShell):** `npm.cmd run dev`
   - **macOS / Linux:** `npm run dev`
4. Open the `http://localhost:...` link printed in the terminal.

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
| **Brand Orange** | `#ff6600ff` | `#ff6600` | Primary brand accent, trending highlights, primary CTAs |
| **Brand Green** | `#00aa00ff` | `#00aa00` | Rising/fresh/verified badges, positive momentum |
| **Brand Blue** | `#3771c8ff` | `#3771c8` | Active language/platform filters, interactive links |
| **Brand Charcoal** | `#434343ff` | `#434343` | Dark-mode borders & subtle controls; light-mode primary text |

See [`PROJECT_CONTEXT.md`](./PROJECT_CONTEXT.md) for the complete dark-first and light-toggle complementary token set.

---

## Documentation & Links

- [`PROJECT_CONTEXT.md`](./PROJECT_CONTEXT.md) — Architecture, platform constraints, JSON schema, color tokens, and roadmap.
- [`PROMPT_LOG.md`](./PROMPT_LOG.md) — Chronological log of every prompt and the changes it produced per commit.
- [`AGENTS.md`](./AGENTS.md) — Guardrails and instructions for AI coding agents working on this repo.
- [`LICENSE`](./LICENSE) — MIT License.
