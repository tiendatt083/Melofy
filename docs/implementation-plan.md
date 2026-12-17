# Melofy — Implementation Plan

> **Task:** S00 — Workspace audit and implementation plan  
> **Owners:** A (Frontend) + B (Backend / Designated Root Integrator)  
> **Status:** Drafted for A + B mutual sign-off before S01  
> **Date:** 2026-12-04

---

## 1. Workspace & Environment Audit

### 1.1 Repository State

- **Git branch:** `master` (initial unborn branch, **0 commits**).
- **Working tree (`git status`):** Clean except untracked `ex/` directory containing the handoff documentation, 15 static UI mockups, design report PDF, and 50 task prompts.
- **Application code:** None yet (`apps/`, `packages/`, `package.json`, `.env`, and `docs/` do not exist prior to S00).
- **Handoff & Reference Assets Verified:**
  - `ex/AGENTS.md` — durable workspace/stack/security rules.
  - `ex/MASTER_PROMPT.md` — v1.0 product, data model, API contract, player state machine, and QA rules.
  - `ex/TEAM_WORKFLOW.md` & `ex/TASK_INDEX.md` — two-member task split (`S00`–`S04`, `A01`–`A24`, `B01`–`B21`) superseding single-agent P0–P8 ordering.
  - `ex/MELOFY_Design_Report.pdf` (24 pages) — Vietnamese product/design/ERD/API/roadmap specification.
  - `ex/mockups/01-home.png` through `15-home-tablet.png` — static visual references (inspected `01-home.png`, `12-login.png`, `13-home-light.png`, `14-home-mobile.png`, `15-home-tablet.png`).

### 1.2 Local Toolchain & Environment Checks

| Check                 | Command                                                     | Actual Result                                             | Notes / Action Needed                                                                                        |
| --------------------- | ----------------------------------------------------------- | --------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| Node.js               | `node -v`                                                   | `v24.18.0`                                                | Pin in `.nvmrc` (`24.18.0`) at S02.                                                                          |
| npm                   | `npm -v`                                                    | `11.16.0`                                                 | Supports npm workspaces & lockfile v3.                                                                       |
| Git                   | `git --version`                                             | `git version 2.52.0.windows.1`                            | Configured user: `tiendat`.                                                                                  |
| Docker CLI / Compose  | `docker info`                                               | CLI `29.6.2`, Compose `v5.3.1` installed                  | **Daemon NOT running** (`//./pipe/docker_engine` unavailable). Must start Docker Desktop before B02/B03/S03. |
| PostgreSQL CLI        | `where.exe psql`                                            | Not found in PATH                                         | Use Docker Compose PostgreSQL container for local/test DB (`melofy_dev`, `melofy_test`).                     |
| Browsers / Playwright | `Test-Path` on Chrome, Edge, `%LOCALAPPDATA%\ms-playwright` | Chrome, Edge, and Playwright cache present                | Browser binaries available locally; exact Playwright version alignment verified in A01/S03.                  |
| Credentials / `.env`  | `Test-Path ".env"` & env scan                               | No `.env`; no `GOOGLE_*`, `SPOTIFY_*`, `DATABASE_URL` set | Demo-first mode + mocked OAuth/Spotify upstreams until owner supplies credentials.                           |

---

## 2. Product Scope, Demo-First Baseline & Hard Boundaries

- **Primary Experience (Demo-First):**
  - Melofy ("Your music. Your mood.") runs fully offline/locally in **Demo Mode** without Spotify, Google, or external internet access.
  - Original fictional catalog (`>= 24` tracks, `>= 8` albums, `>= 6` artists) with stable IDs (`demo-track-001`, `demo-album-001`, `demo-artist-001`), original abstract cover assets, and silent timer-based playback simulation explicitly labeled `SIMULATION · NO AUDIO` / `Demo simulation — no audio`.
  - No audio streaming, no MP3 downloads, no scraping, no Spotify Web Playback SDK, no preview audio substitution.
- **Optional Spotify Integration (Gated):**
  - Disabled by default (`ENABLE_SPOTIFY_AUTH=false`, `ENABLE_SPOTIFY_CATALOG=false`).
  - Strictly separated from Demo Mode: shows metadata, original cover artwork, Spotify attribution, and external `Open in Spotify` links only.
  - **Prohibited:** simulated playback of Spotify tracks, adding Spotify tracks to demo queue/history/likes/playlists, storing Spotify catalog snapshots in PostgreSQL, computing derived rankings/recommendations from Spotify data, or calling deprecated Spotify endpoints (`/browse/categories`, `/browse/new-releases`, `/artists/:id/top-tracks`, plural batch lookups).
  - Subject to current Spotify Developer Policy (Development Mode: owner Premium, max 5 allowlisted users, 25 Client IDs shared developer quota, Search limit <= 10/type, `429` `QUOTA_EXCEEDED` vs transient rate-limit handling).
- **Authentication & Persistence Boundaries:**
  - Google OAuth (OIDC) and Spotify OAuth are distinct sign-in/link providers; **never auto-merge accounts by email**.
  - Unauthenticated guests can browse Demo Home/Search/Artist/Album/Queue and simulate playback, plus switch local theme.
  - Authenticated users persist playlists, liked demo songs, simulated playback history, and theme preferences in PostgreSQL.

---

## 3. Fixed Tech Stack & Architecture

### 3.1 Approved Stack (No Substitutions)

- **Monorepo:** `npm workspaces` (`apps/web`, `apps/api`, `packages/shared`), Node `24.18.0` LTS, strict TypeScript, ESLint + Prettier, GitHub Actions CI.
- **Frontend (`apps/web`):** React + Vite + strict TypeScript, Tailwind CSS, React Router DOM, Context API + `useReducer`, CSS transitions, Lucide React, Sonner. (No Next.js, Redux, Zustand, TanStack Query, or UI component library.)
- **Backend (`apps/api`):** Node.js LTS, Express + strict TypeScript, Prisma ORM + PostgreSQL, Zod, Helmet, Supertest. (Export Express `app` separately from local `server.ts` listen entry for tests and Vercel deployment.)
- **Shared (`packages/shared`):** Pure TypeScript DTOs, source enums (`demo` / `spotify`), canonical demo catalog fixtures, pure Zod schemas (no server-only dependencies).
- **Testing:** Vitest + React Testing Library (web), Vitest + Supertest against disposable PostgreSQL (api), Playwright E2E + viewport checks (`1440x900` dark/light, `768x1024`, `390x844`).
- **Deployment Target (Gated until S04 approval):** Vercel (web + Express API with `/api/*` rewrite before SPA fallback for same-origin cookies) + Neon PostgreSQL (pooled runtime URL + direct migration URL).

### 3.2 Target Directory Structure

```text
melofy/
  AGENTS.md                       # Promoted from ex/AGENTS.md in S02
  package.json / package-lock.json / tsconfig.base.json / .nvmrc / .gitignore / README.md
  docker-compose.yml              # Local dev + disposable test PostgreSQL
  .github/workflows/ci.yml
  apps/
    web/
      src/{app,layouts,features,shared,styles,main.tsx}
      public/                     # Original SVG/PNG covers, equalizer logo, favicon
      tests/e2e/
      .env.example                # VITE_API_BASE_URL=/api/v1 only
    api/
      src/{app.ts,server.ts,config,middlewares,providers,modules,shared,routes}
      prisma/{schema.prisma,migrations,seed.ts}
      tests/
      .env.example
  packages/
    shared/                       # DTOs, source enum, pure schemas, canonical demo fixtures
  docs/                           # implementation-plan.md, team-decisions.md, api-specification.md,
                                  # openapi.yaml, database-design.md, test-plan.md, tasks/<ID>.md, screenshots/
```

### 3.3 Data Flow & Layering

1. **Browser (`apps/web`):** Routes wrapped by separated `AuthProvider`, `ThemeProvider`, `SourceProvider`, `PlayerProvider` (state/dispatch split + isolated high-frequency progress tick), and `LibraryProvider`.
2. **HTTP Layer:** Same-origin `/api/v1` (Vite dev proxy locally, Vercel rewrite in production) via Axios with timeout, `withCredentials: true`, CSRF header on mutations, normalized error envelope, and `AbortController` + generation guard on Search.
3. **API (`apps/api`):** `route -> middleware (requestId, rateLimit, auth, csrf, zodValidate) -> controller (thin) -> service (business rules, ownership, provider orchestration) -> repository (Prisma scoped by userId)` + `MusicProvider` (`DemoProvider` / gated `SpotifyProvider`).
4. **Database (PostgreSQL via Prisma):** 9 models (`users`, `oauth_accounts`, `sessions`, `oauth_transactions`, `user_preferences`, `playlists`, `playlist_tracks`, `liked_songs`, `demo_history`), UUID PKs, UTC timestamps, `snake_case` columns, cascade deletes, unique/check constraints enforced via SQL migrations.

---

## 4. Ownership, Branching & Coordination Protocol

- **Workspace Ownership:**
  - **Member A:** `apps/web/**`, `apps/web/tests/e2e/**`, `docs/tasks/A*.md`.
  - **Member B:** `apps/api/**`, `apps/api/prisma/**`, `docs/tasks/B*.md`.
  - **Designated Root/Shared Integrator:** **Member B** writes root `package.json`, `package-lock.json`, `tsconfig.base.json`, `packages/shared/**`, `docs/openapi.yaml`, `.github/workflows/**`; **Member A** reviews all shared/root PRs before merge.
- **Branching Model:** `master` (or `main` once initialized) -> `develop` integration branch -> `feat/<TASK_ID>-<slug>` per task. One approved task per agent run; no concurrent lockfile edits; no unilateral contract edits.
- **Contract Changes:** Proposed in `docs/team-decisions.md` with rationale, example payloads, and impact; both A and B approve before updating `docs/openapi.yaml` / `packages/shared`.

---

## 5. Master Task Breakdown & Dependency Plan

### Wave 0 — Joint Foundation (`A + B`)

| ID    | Task                                    | Owner                 | Prerequisites | Key Deliverables                                                                                                                        |
| ----- | --------------------------------------- | --------------------- | ------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| `S00` | Workspace audit and implementation plan | A + B                 | None          | `docs/implementation-plan.md`, `docs/team-decisions.md`, `docs/tasks/S00.md`                                                            |
| `S01` | Freeze API contract and data model      | A + B                 | `S00`         | `docs/api-specification.md`, `docs/openapi.yaml`, `docs/database-design.md`, `packages/shared` draft, resolved `docs/team-decisions.md` |
| `S02` | Monorepo foundation and shared fixtures | A + B (B writes root) | `S01`         | Workspaces, `.nvmrc`, lint/prettier, `packages/shared` DTOs + 24+ track demo catalog + cover mapping, CI skeleton                       |

### Wave 1 — Scaffolds, DB & Core Catalog

| ID    | Task                                        | Owner | Prerequisites | Key Deliverables                                                                                                                            |
| ----- | ------------------------------------------- | ----- | ------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| `A01` | Frontend scaffold                           | A     | `S02`         | Vite/React/TS strict/Tailwind/Router/Axios/Vitest/Playwright setup, `/api/v1` proxy                                                         |
| `A02` | Design system and reusable components       | A     | `A01`         | Design tokens, Button, IconButton, Input, SearchInput, Modal, ConfirmDialog, Tabs, Skeleton, ErrorState, EmptyState, Toast, Cards, TrackRow |
| `A03` | App shell and navigation                    | A     | `A02`         | Desktop/Tablet/Mobile layouts, Sidebar, Topbar, BottomNav, 404 route                                                                        |
| `A04` | Theme and preferences UI                    | A     | `A03`         | Dark/Light/System tokens, no-flash boot script, header guest toggle                                                                         |
| `A05` | HTTP client and contract mock API           | A     | `A01`, `S01`  | Axios client, error normalization, CSRF injection, dev/test mock adapter matching OpenAPI v1                                                |
| `B01` | Express API scaffold                        | B     | `S02`         | `app.ts` / `server.ts`, env validation, Zod, Helmet, requestId, error middleware, `GET /api/v1/health`                                      |
| `B02` | PostgreSQL schema and migration             | B     | `B01`, `S01`  | 9 Prisma models, SQL migrations, CHECK/UNIQUE/FK constraints, seed script                                                                   |
| `B03` | Repository and test database infrastructure | B     | `B02`         | Prisma singleton, safe test DB guard, transaction helpers, two-user test factories                                                          |
| `B04` | Demo provider and home catalog              | B     | `B01`, `S02`  | `MusicProvider` interface, `DemoProvider`, `GET /music/home`                                                                                |

### Wave 2 — Discovery Pages & Public Catalog APIs

| ID    | Task                     | Owner | Prerequisites       | Key Deliverables                                                         |
| ----- | ------------------------ | ----- | ------------------- | ------------------------------------------------------------------------ |
| `A06` | Home page                | A     | `A03`, `A04`, `A05` | Hero banner, Discover albums, Fresh picks, 3-viewport verification       |
| `A07` | Search page and debounce | A     | `A03`, `A05`        | 400ms debounce, >=2 chars, `AbortController`, URL sync, tabs, pagination |
| `A08` | Artist detail page       | A     | `A03`, `A05`        | Artist header, discography, album tracks, 404 handling                   |
| `A09` | Album detail page        | A     | `A03`, `A05`        | Album header, tracklist, play demo, add-to-playlist trigger              |
| `B05` | Search API               | B     | `B04`               | `GET /music/search` with group pagination & validation                   |
| `B06` | Artist API               | B     | `B04`               | `GET /music/artists/:id`, `GET /music/artists/:id/albums`                |
| `B07` | Album API                | B     | `B04`               | `GET /music/albums/:id`, `GET /music/albums/:id/tracks`                  |

### Wave 3 — Simulation Player & Auth/Security Backbone

| ID    | Task                                       | Owner | Prerequisites              | Key Deliverables                                                                                       |
| ----- | ------------------------------------------ | ----- | -------------------------- | ------------------------------------------------------------------------------------------------------ |
| `A10` | Player reducer and playback controls       | A     | `A03`, `A05`               | Pure `playerReducer`, actions, demo-source validation, >=80% coverage                                  |
| `A11` | Playback timer and session tracking        | A     | `A10`                      | Monotonic `performance.now()` timer, StrictMode-safe cleanup, `min(10s, duration)` threshold           |
| `A12` | Queue and shuffle                          | A     | `A10`, `A11`               | Unique `queueId`, deterministic shuffle, canonical restore, `/queue` screen                            |
| `A13` | Player bar, Now Playing and mini player    | A     | `A06`, `A09`, `A11`, `A12` | Desktop PlayerBar + NowPlayingPanel, Mobile MiniPlayer + expanded sheet, `SIMULATION · NO AUDIO` badge |
| `A14` | Login, OAuth result and auth guards        | A     | `A03`, `A05`, `S01`        | `/login`, `/auth/result`, `AuthProvider`, safe `returnTo`, skeleton guard                              |
| `B08` | Session, CSRF and authorization middleware | B     | `B03`                      | Opaque 256-bit DB sessions, HttpOnly cookie, CSRF + Origin check, rate limiter                         |
| `B09` | Google OAuth                               | B     | `B08`                      | OIDC state/PKCE/nonce, `oauth_transactions`, `GET /auth/google` + callback                             |
| `B10` | Spotify OAuth sign-in and identity linking | B     | `B08`, `B09`               | Gated Spotify login & `POST /auth/spotify/connect`, AES-256-GCM token encryption, 409 collision        |
| `B11` | Account disconnect and deletion            | B     | `B10`                      | `DELETE /auth/spotify/connect`, `DELETE /users/me` with re-auth check & cascade                        |

### Wave 4 — Library, Playlists, Likes, History, Preferences & Top Music

| ID    | Task                                        | Owner | Prerequisites       | Key Deliverables                                                                                     |
| ----- | ------------------------------------------- | ----- | ------------------- | ---------------------------------------------------------------------------------------------------- |
| `A15` | Library and playlist create/list            | A     | `A05`, `A14`        | `/library`, create modal, empty/loading/error states                                                 |
| `A16` | Playlist detail edit and delete             | A     | `A15`               | `/playlist/:id`, edit metadata modal, delete confirmation, 404 foreign guard                         |
| `A17` | Playlist track add/remove/reorder           | A     | `A16`, `A13`        | Add from album/track menu, remove track, accessible up/down + reorder with version conflict handling |
| `A18` | Liked Songs                                 | A     | `A14`, `A13`        | `/liked`, heart toggle feedback, play/shuffle demo selection                                         |
| `A19` | Recently Played                             | A     | `A11`, `A14`, `A05` | `/recently-played`, date grouping, clear history confirmation                                        |
| `A20` | Top Tracks and Top Artists                  | A     | `A14`, `A05`        | `/top`, Tracks/Artists tabs, demo sample rankings labeled                                            |
| `A21` | Settings, account and Spotify connection UI | A     | `A04`, `A14`        | `/settings`, profile, theme sync, gated Spotify connect/disconnect, privacy & delete account         |
| `B12` | Playlist list and create API                | B     | `B03`, `B08`        | `GET /playlists`, `POST /playlists` (max 100/user)                                                   |
| `B13` | Playlist detail/update/delete API           | B     | `B12`               | `GET / PATCH / DELETE /playlists/:id` with ownership & version checks                                |
| `B14` | Playlist track mutations and reorder        | B     | `B13`, `B04`        | Add (max 200), remove + compact, transactional permutation reorder + 409 stale version               |
| `B15` | Liked Songs API                             | B     | `B03`, `B08`, `B04` | `GET /library/liked`, `GET/PUT/DELETE /library/liked/demo/:trackId` (idempotent)                     |
| `B16` | Recently Played API                         | B     | `B03`, `B08`, `B04` | `GET / POST / DELETE /history`, idempotent `playbackSessionId`, 90-day retention policy              |
| `B17` | User preferences API                        | B     | `B03`, `B08`        | `GET / PATCH /preferences`                                                                           |
| `B18` | Top Music demo API                          | B     | `B04`, `B08`        | `GET /music/top/:type` demo branch                                                                   |

### Wave 5 — Optional Spotify Provider & Full Real-API Integration

| ID    | Task                                                | Owner | Prerequisites                     | Key Deliverables                                                                           |
| ----- | --------------------------------------------------- | ----- | --------------------------------- | ------------------------------------------------------------------------------------------ |
| `B19` | Spotify catalog provider, token refresh & Top Items | B     | `B05`, `B06`, `B07`, `B10`, `B18` | `SpotifyProvider`, single-flight 401 refresh, 403/429 handling, mocked upstream tests      |
| `B20` | Backend integration, OpenAPI and security QA        | B     | `B11`, `B14`–`B17`, `B19`         | OpenAPI contract assertions, Supertest security/concurrency suite                          |
| `A22` | Spotify connected discovery UI                      | A     | `A07`–`A09`, `A20`, `A21`, `B19`  | Gated Spotify discovery mode, attribution + `Open in Spotify`, disabled demo player notice |
| `A23` | Wire frontend to real API and fix integration       | A     | `A13`, `A15`, `A17`–`A22`, `B20`  | Disable mock adapter in real API runs, verify end-to-end flows against Express API         |

### Wave 6 & 7 — Cross-Stack E2E, Final QA & Release Readiness

| ID    | Task                               | Owner | Prerequisites       | Key Deliverables                                                                                                      |
| ----- | ---------------------------------- | ----- | ------------------- | --------------------------------------------------------------------------------------------------------------------- |
| `S03` | Cross-stack integration and E2E    | A + B | `A23`, `B20`        | Real Express + disposable PostgreSQL + React Playwright suite, `docs/test-plan.md`, `docs/integration-results.md`     |
| `A24` | Frontend final QA and release prep | A     | `A23`, `S03`        | Responsive screenshots (`docs/screenshots/`), a11y/keyboard/contrast/console check, bundle audit                      |
| `B21` | Backend deployment prep            | B     | `B20`, `S03`        | Serverless/pooled DB readiness, `npm audit` review, security checklist                                                |
| `S04` | Release readiness and deployment   | A + B | `S03`, `A24`, `B21` | `README.md`, `docs/deployment.md`, `docs/release-checklist.md`, Vercel/Neon config (deploy only on explicit approval) |

---

## 6. Verification, Testing & Threat Model Summary

### 6.1 Testing & Quality Gates

- **Root scripts (defined in S02):** `dev`, `build`, `lint`, `typecheck`, `test`, `test:integration`, `test:e2e`, `db:migrate`, `db:seed`.
- **Coverage target:** `>= 80%` unit coverage on `playerReducer` and core API business services (measured and reported via Vitest, never fabricated).
- **UI & Visual QA:** Compare rendered pages against `ex/mockups/01–15` at `1440x900` (dark & light), `768x1024`, and `390x844`; verify 0 console errors, 0 horizontal overflow, keyboard focus/trap, and `44px` touch targets.
- **DB QA:** All SQL constraint tests (unique, FK cascade, CHECK constraints, reorder transaction) run against an isolated disposable PostgreSQL instance (`melofy_test`), guarded against running against production/unknown URLs.

### 6.2 Core Threat Model & Mitigations

| Threat                                                | Mitigation                                                                                                                                                                    |
| ----------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| OAuth CSRF / replay / open redirect / provider mix-up | Cryptographic `state` + PKCE `S256` + OIDC `nonce` + browser binding cookie hash in `oauth_transactions` (short TTL, single-use); strict relative `returnTo` allowlist.       |
| Account takeover via email auto-merge                 | Never merge Google and Spotify accounts by email; explicit authenticated `LINK` transaction with `409` on conflicting provider identity.                                      |
| Session hijacking / CSRF on mutations                 | 256-bit opaque session token stored only as SHA-256 hash in PostgreSQL; `HttpOnly`, `SameSite=Lax`, `Secure` (prod) cookie; session-bound CSRF token + `Origin` verification. |
| Spotify token leakage                                 | Server-side AES-256-GCM encryption with versioned key + unique nonce; never expose tokens in DTOs, logs, errors, or `VITE_*` vars.                                            |
| IDOR / cross-user playlist/history access             | Mandatory `userId` scoping in repository queries; foreign playlist IDs return `404` without leaking existence.                                                                |
| Playlist reorder race / duplicate position crash      | Optimistic `version` check + DB transaction with temporary position offset + `409` conflict response.                                                                         |

---

## 7. Current Blockers & Risks

1. **Docker Desktop Daemon Not Running / No Local `psql`:**
   - _Impact:_ Blocks real PostgreSQL schema migration and DB constraint tests starting at `B02`/`B03` and `S03`.
   - _Mitigation:_ User/team starts Docker Desktop before `B02`; `S00`–`S02`, `A01`–`A21` (with contract mock), and `B01` do not require a running DB.
2. **Missing Google & Spotify OAuth Credentials:**
   - _Impact:_ Live OAuth login (`B09`, `B10`) and live Spotify API calls (`B19`, `A22`) cannot be live-verified without credentials and Spotify allowlisted tester accounts.
   - _Mitigation:_ Default feature flags stay `false`; build and verify full auth/provider flows with mocked OIDC/Spotify upstreams and test-only `DEV_DEMO_AUTH` (strictly disabled in production).
3. **OneDrive Sync & Windows `EPERM` during `npm install`:**
   - _Impact:_ Workspace resides under `OneDrive\Desktop`; heavy `node_modules` sync can cause transient file locks.
   - _Mitigation:_ Single root integrator (`B`) runs workspace installs sequentially; ensure clean `npm ci` reproducibility in CI.
4. **Handoff Docs Nested Under `ex/`:**
   - _Impact:_ `AGENTS.md` is currently at `ex/AGENTS.md` rather than repo root.
   - _Mitigation:_ Copy/promote `AGENTS.md` to repo root in `S02` while preserving `ex/` untouched.
