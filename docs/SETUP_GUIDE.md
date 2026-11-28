# Setup Guide — Live Sync & GitHub Pages Hosting (\$0)

Follow these steps once to publish **`sikat-bai`** on GitHub Pages and enable automatic **YouTube Shorts** updates every 8 hours (with zero bot commits in Fork!).

---

## Part 1: Turn On GitHub Pages

1. Open your **`sikat-bai`** repository on GitHub.
2. Click **Settings** (top tab) → **Pages** (left sidebar).
3. Under **Build and deployment**, change **Source** from *Deploy from a branch* to **`GitHub Actions`**.
4. That's it! After your next push, your live site will appear at:
   `https://<your-github-username>.github.io/sikat-bai/`

---

## Part 2: Get a Free YouTube Data API v3 Key (No Credit Card Required)

> [!TIP]
> Even without an API key, `sikat-bai` automatically falls back to **keyless YouTube RSS channel feeds** so the site still gets real videos and thumbnails! Adding a free API key unlocks trending hashtag search (`#bisaya`, `#cebuano`, `#cebu`) and live view/like stats.

1. Go to [Google Cloud Console](https://console.cloud.google.com/) and sign in with a Google account.
2. Click the project dropdown at the top → **New Project** → name it `sikat-bai` → **Create**.
3. Make sure `sikat-bai` is selected in the top dropdown.
4. Open the left menu (**☰**) → **APIs & Services** → **Library**.
5. Search for **`YouTube Data API v3`**, click it, and click **Enable**.
6. In the left menu, click **Credentials** → **+ Create Credentials** → **API key**.
7. Copy the generated API key. *(Optional safety step: click **Edit API key** → **API restrictions** → **Restrict key** → select **YouTube Data API v3** → **Save**.)*

---

## Part 3: Add `YOUTUBE_API_KEY` to GitHub Secrets

1. In your GitHub repository, click **Settings** → **Secrets and variables** → **Actions**.
2. Click **New repository secret**.
3. Set:
   - **Name:** `YOUTUBE_API_KEY`
   - **Secret:** paste your YouTube API key
4. Click **Add secret**. *(Your key stays hidden on GitHub and is never included in the website code.)*

---

## Part 4: Run Your First Live Deploy Anytime

1. Go to the **Actions** tab in your GitHub repository.
2. Click **Sync Videos & Deploy to GitHub Pages** on the left.
3. Click **Run workflow** → **Run workflow**.
4. Wait ~1 minute for the **build** and **deploy** checkmarks to turn green, then click the live GitHub Pages URL shown under **deploy**!

---

## Part 5: Optional — Test Live Sync Locally

1. Copy `.env.example` to `.env` in `d:\Projects\Antigravity Web App\sikat-bai\`.
2. Paste your key after `YOUTUBE_API_KEY=` in `.env` (`.env` is ignored by Git so it will never be committed).
3. In VS Code's terminal, run:
   - **Windows (PowerShell):** `npm.cmd run sync:videos` then `npm.cmd run dev`
   - **macOS / Linux:** `npm run sync:videos` then `npm run dev`

---

## Part 6: Tuning Quality Rules & Cebuano Channels

You can customize how `sikat-bai` discovers and filters YouTube Shorts in `data/sources.json`:
- **`youtubeQueries`**: Trending search keywords and hashtags (e.g., `#bisaya #shorts`).
- **`youtubeRssChannels`**: Your trusted Cebuano creator watchlist. When `YOUTUBE_API_KEY` is configured, their latest uploads automatically get real view/like stats enriched too.
- **`qualityRules`**: Automatic anti-spam guardrails (`minSearchViews`, `maxAgeDays`, `maxDurationSeconds`, and `blockedKeywords` / `blockedChannelIds` / `blockedChannelHandles`).

Run `npm.cmd run validate:data` after editing `data/sources.json` to make sure everything is valid before pushing.

---

## Part 7: Optional Curated Links for TikTok, Reels, X & Threads

Because TikTok, Instagram Reels, Facebook Reels, X, and Threads do not offer free open discovery APIs, their filter buttons stay neatly tucked under **API-restricted** in the UI unless you personally add verified links into `data/curated-videos.json`. Every sync preserves `data/curated-videos.json` and runs safety checks automatically.
