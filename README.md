# Melofy — Your music. Your mood.

Self-hosted full-stack music streaming and creator publishing platform built with strict TypeScript (`React + Vite + Express + Prisma + PostgreSQL`), real HTML5 `<audio>` playback (`Range 206`), real `playCount` analytics, and 4-role RBAC (`Guest` / `USER` / `CREATOR` / `ADMIN`).

---

## 1. Core Capabilities & Architecture

- **Self-Hosted Audio Streaming:** Real `<audio>` playback backed by local filesystem storage in development (`apps/api/storage/seed` & `apps/api/uploads`) and S3-compatible object storage (**Cloudflare R2** / **Supabase Storage** / **AWS S3**) in production (`STORAGE_DRIVER=s3`), with HTTP `Range 206 Partial Content` streaming. Zero Spotify or external music scraping dependencies.
- **4-Role RBAC (`v2.0.0` Contract):**
  - **Guest** _(unauthenticated)_: Browse public `PUBLISHED` catalog (`/`, `/search`, `/artist/:id`, `/album/:id`, `/top`, `/queue`), stream real `<audio>`, and increment `playCount` via session-deduped rate-limited endpoint (`POST /api/v1/music/tracks/:id/play`).
  - **`USER`**: Google OAuth sign-in, personal Playlists (optimistic-lock `version`), Liked Songs, Recently Played (`POST /api/v1/history` atomically writes history and increments `playCount`), theme preference sync, Become a Creator application, and account deletion.
  - **`CREATOR`**: All `USER` features + `/studio` (Artist profile management, Album CRUD, `.mp3` / `.ogg` / `.wav` + cover upload published immediately as `PUBLISHED`, track edit/delete, real `playCount` stats).
  - **`ADMIN`**: All `USER` / `CREATOR` features + `/admin` moderation console (`PUBLISHED` / `HIDDEN` visibility toggle, permanent track delete with storage cleanup, Creator application approval/rejection, and User role management).
- **Monorepo (`npm workspaces`, Node.js `24.18.0` in `.nvmrc`):**
  - `packages/shared` (`@melofy/shared`): Contract DTOs (`v2.0.0`), enums, Zod validation schemas, limits, sanitizers, and test catalog fixtures.
  - `apps/api` (`@melofy/api`): Express 5, TypeScript strict, Prisma ORM 7, PostgreSQL 17, opaque DB sessions (`HttpOnly`), `X-CSRF-Token`, strict `Origin` check, PKCE Google OAuth, Multer + magic-byte media validation, S3/local storage adapter.
  - `apps/web` (`@melofy/web`): React 19, Vite 8 (route-level `React.lazy` + Rolldown vendor splitting), TypeScript strict, Tailwind CSS v4, React Router 7, Context + `useReducer`, Axios, Lucide React, Sonner.

---

## 2. Local Development Setup

### Prerequisites

- **Node.js:** `24.18.0` (pinned in [`.nvmrc`](.nvmrc))
- **npm:** `11.x`
- **PostgreSQL 17** (local Windows/macOS install on `127.0.0.1:5432` or Docker Compose via `npm run db:up -w @melofy/api` on `127.0.0.1:5433`)

### Quick Start

```bash
# 1. Install dependencies from lockfile & build shared DTO contract
npm ci
npm run build -w @melofy/shared

# 2. Configure API & Web environment files (never commit .env)
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env.local
# Update DATABASE_URL in apps/api/.env to match your local PostgreSQL instance.
# Optional local testing without Google credentials: set DEV_DEMO_AUTH=true in apps/api/.env.

# 3. Apply database migrations & seed initial royalty-free catalog (7 artists, 9 albums, 30 tracks, 4 dev users)
npm run db:deploy -w @melofy/api
npm run db:seed -w @melofy/api

# 4. Start Express API (http://127.0.0.1:3001) and Vite Web (http://127.0.0.1:5173)
npm run dev:api
npm run dev:web
```

Open `http://127.0.0.1:5173` in your browser.

---

## 3. Quality & Verification Commands

```bash
npm run format:check          # Prettier check across workspace
npm run lint                  # ESLint across workspace
npm run typecheck             # Strict TypeScript checks across shared, api, web
npm run build                 # Production builds (shared + api tsc + web Vite chunks)
npm test                      # Vitest unit/component tests across all workspaces
npm run test:integration      # PostgreSQL integration tests (requires TEST_DATABASE_URL -> *_test DB)
npm run test:e2e              # Playwright Chromium UI E2E suite
npx tsx apps/web/tests/e2e/run-live-e2e.ts  # Full-stack live Chromium E2E against melofy_test
```

---

## 4. Security & Storage Rules

- Keep all secrets (`DATABASE_URL`, `DIRECT_URL`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`) strictly in server environment variables — never commit `.env` files or expose secrets via `VITE_*`.
- `NODE_ENV=production` rejects `DEV_DEMO_AUTH=true`, requires an `https://` `APP_URL`, requires `DATABASE_URL`, and requires full S3/R2 configuration when `STORAGE_DRIVER=s3`.

---

## 5. Documentation

- [Production Deployment Blueprint](./docs/deployment.md) & [Backend Docker/Cloud Guide](./docs/backend-deploy.md)
- [Release Readiness Checklist](./docs/release-checklist.md)
- [Cross-Stack Test Plan](./docs/test-plan.md) & [Integration Results](./docs/integration-results.md)
- [Frontend QA & Bundle Report](./docs/frontend-qa.md) & [Backend QA Report](./docs/backend-qa.md)
- [REST API Specification](./docs/api-specification.md) & [OpenAPI 3.0.3](./docs/openapi.yaml)
- [Database Design](./docs/database-design.md) & [Team Decisions](./docs/team-decisions.md)
