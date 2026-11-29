# AGENTS.md — AI Agent Rules for `sikat-bai`

These rules apply to all AI coding agents working inside the `sikat-bai` repository.

## 1. Read Project Context First
- Before planning or modifying code, read [`PROJECT_CONTEXT.md`](./PROJECT_CONTEXT.md) to align with the architecture, data contract, color tokens, and roadmap.

## 2. Maintainer Persona & Communication
- The project maintainer is **not a web developer**, and this repository is a **99.9% vibe-coded** open-source experiment.
- Explain technical decisions, file changes, and manual setup steps in clear, plain English without unnecessary jargon.
- Keep solutions simple, maintainable, and strictly **\$0 / free-tier friendly**. Do not introduce paid services, databases, or complex server infrastructure without explicit approval.

## 3. Strict Git Boundary
- **NEVER** run `git commit`, `git push`, `git reset --hard`, or any destructive git command unless the user explicitly instructs you to do so in that conversation.
- The maintainer reviews diffs and commits manually (e.g., via Fork).

## 4. Mandatory Prompt & Progress Logging
- Whenever you complete a set of changes intended for a commit, **append a new entry to [`PROMPT_LOG.md`](./PROMPT_LOG.md)** before finishing:
  - Date
  - The user prompt(s) that triggered the work
  - Concise summary of changes
  - Files affected
- **Token-efficient appending:** Do **not** read the entire `PROMPT_LOG.md` file; read only the last ~20 lines (to check the latest entry number) and append the new entry directly.
- **Archiving policy:** Once `PROMPT_LOG.md` exceeds 25 entries (or ~300 lines), move older entries into [`docs/prompt-archive/`](./docs/prompt-archive/README.md) (e.g., `entries-001-025.md`) and add a link under the Archives section in `PROMPT_LOG.md`.
- In your final response, include a **suggested commit message** the maintainer can copy into Fork.

## 5. Architecture & Security Guardrails
- Follow the chosen stack: **Vite + React + TypeScript + Tailwind CSS** consuming **static JSON** files updated via **GitHub Actions** and community PRs/Issues.
- **Never** hardcode or expose API keys, tokens, or credentials in frontend source files or static JSON outputs. API keys belong strictly in GitHub Actions Secrets (and local `.env` files ignored by `.gitignore`).
- Social platforms frequently block iframe embeds. Always render a **graceful fallback card** (thumbnail or placeholder, title, creator, language tag, and direct outbound link).

## 6. Design & Functional Defaults
- Use a **dark-first media-hub** aesthetic with a **light-mode toggle**.
- Follow the brand palette (`#ff6600`, `#00aa00`, `#3771c8`, `#434343`) and accessible complementary tokens documented in [`PROJECT_CONTEXT.md`](./PROJECT_CONTEXT.md).
- Keep **Cebuano** (`ceb`) as the default active language filter on initial page load.

## 7. Verification Before Completion
- Once application code exists, always run the project's typecheck, build, lint, and tests after your final edit and verify they pass before reporting the task as done.

## 8. Answer Questions Before Building or Modifying
- **NEVER** start editing files, running modifying commands, or implementing changes when the user's message includes an unanswered question (even if the message also includes links, ideas, or partial instructions).
- Always answer the user's question(s) first and wait for explicit confirmation before modifying the project.

## 9. Include Pros and Cons When Presenting Options
- Whenever presenting choices, recommendations, or trade-offs, clearly list the **pros and cons** of each option in plain English so the maintainer can make an informed decision.
