# Melofy workspace rules

- Read `MASTER_PROMPT.md` and `MELOFY_Design_Report.pdf`. Inspect `mockups/` for UI layout inspiration; fictional static references, not code. Respect task scope and prerequisites. Record progress, commands, and actual test outcomes in `docs/tasks/<TASK_ID>.md`.
- Fixed stack: React + Vite + strict TypeScript + Tailwind + React Router DOM + Context/useReducer + Axios + CSS transitions; Node LTS + Express + Prisma + PostgreSQL + Zod; npm workspaces; Vitest + Playwright. No substitution without approval.
- **Self-hosted audio & 4-role RBAC (`Guest` / `User` / `Creator` / `Admin`):**
  - No Spotify integration, no external music scraping, no fake OAuth, and no unsupported claims.
  - Real `<audio>` playback from uploaded/seeded royalty-free or Creator-owned audio tracks stored via the backend Storage Adapter (local disk in dev/test; S3 / Cloudflare R2 / Supabase Storage in production) and served with HTTP Range `206` support.
  - `Guest`: browse public `PUBLISHED` catalog, listen to real audio, increment guest play counts via session-deduped rate-limited endpoint.
  - `User`: Google OAuth sign-in, personal playlists, liked songs, listening history, real Top charts, and submit Creator upgrade request.
  - `Creator`: create/edit own Artist profile and Albums, upload/edit/delete own Tracks (immediately `PUBLISHED`, subject to Admin moderation), view track play counts.
  - `Admin`: hide/restore/delete any track or album (`PUBLISHED` / `HIDDEN`), approve/reject Creator upgrade requests, and manage user roles.
- Use feature-based frontend and route/controller/service/repository backend. Validate inputs & uploaded files (MIME/magic bytes/size), enforce RBAC (`requireRole`) and ownership inside DB transactions, keep player reducer pure, handle `<audio>` lifecycle cleanly, share DTOs in `packages/shared`, ensure accessibility and responsive UI. Never add dead buttons to completed features.
- Secrets only in server `.env`; never commit, log, or expose them. OAuth state/PKCE/nonce, opaque DB sessions, HttpOnly cookies, CSRF (`X-CSRF-Token`), and strict `Origin` checks. No real production migration, deployment, or destructive command without explicit approval. Never overwrite unrelated files.
- Remove temporary/obsolete mock API adapters (`apps/web/src/mocks/`, `VITE_USE_MOCK_API`) and unused Spotify code during the designated cleanup and real-API integration tasks (`S02B`, `B09B`, `A14B`, `A24`).
- Run lint, typecheck, tests, build, and actual browser checks per task. Fix failures, report blockers accurately, and never fabricate results. Use disposable PostgreSQL for DB tests.
- Final handoff in Vietnamese: explain actual results, commands, known issues, required credentials/env, and next steps.

## Two-member task workflow (supersedes phase execution order)

Read `TEAM_WORKFLOW.md` and `TASK_INDEX.md`. A owns `apps/web`, B owns `apps/api`; both may write their own `docs/tasks/<TASK_ID>.md` evidence. `S00`/`S01`/`S02` + `S02B` (contract v2.0.0 reset) are joint prerequisite tasks; no new RBAC/upload feature begins before the updated contract and cleanup tasks are done. One approved task per agent invocation, not the entire Master Prompt. Root/shared/lockfile edits require a designated writer and mutual review. Do not silently change contracts. Record each task separately, stop after task, never fake completed checks.
