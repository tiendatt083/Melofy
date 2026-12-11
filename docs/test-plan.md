# Melofy v2.0.0 — Cross-Stack Integration & E2E Test Plan (`S03`)

- **Document ID:** `docs/test-plan.md`
- **Task:** `S03 — Cross-stack integration and E2E` (Joint owners: A + B)
- **Prerequisites:** `A24` (`apps/web/src/mocks/` removed), `B21` (API RBAC, local/object storage & OpenAPI v2.0.0)
- **Target Architecture:** Self-hosted audio (`Range 206` local storage in dev/test), 4-role RBAC (`Guest`, `USER`, `CREATOR`, `ADMIN`), PostgreSQL (`melofy_test` disposable test database — never `melofy_dev` or production).

---

## 1. Test Environment & Isolation Guarantees

| Layer                 | Target / Isolation Mechanism                                                                                                                                                                                                                                                                                         |
| --------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **PostgreSQL**        | Disposable `melofy_test` database (`127.0.0.1:5432`, guarded by `assertSafeTestDatabaseUrl` rejecting non-local or non-`*_test` URLs).                                                                                                                                                                               |
| **Express API**       | Unit (`vitest`) + PostgreSQL Integration (`apps/api/vitest.integration.config.ts`, `melofy_test`) + Live compiled `node apps/api/dist/server.js` on isolated port `127.0.0.1:3101` with ephemeral `UPLOAD_DIR` (`os.tmpdir()/melofy-live-e2e-*`).                                                                    |
| **Web Frontend**      | Unit/RTL (`vitest`) + Component/Route E2E (`playwright.config.ts` using Playwright test-only route fixtures on `5173` — zero runtime `src/mocks/`) + Full-stack Live Chromium E2E (`playwright.live.config.ts` via `apps/web/tests/e2e/run-live-e2e.ts` on `127.0.0.1:5174` proxying `/api/v1` -> `127.0.0.1:3101`). |
| **Mock Removal Gate** | `apps/web/src/mocks/` absent; `VITE_USE_MOCK_API`, `isMockApiEnabled`, `setMockApiEnabled`, `contractMockAdapter`, and `mockStore` absent from `apps/web/src/**`.                                                                                                                                                    |

---

## 2. 4-Role RBAC & Journey Coverage Matrix

| Role / Domain                       | Scenarios Verified Across API + UI                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Guest** (Unauthenticated)         | Public catalog (`/`), debounced `/search`, `/artist/:id`, `/album/:id`, `/top` (`tracks` & `artists`, URL query sync); real `<audio>` playback (`readyState > 0`, `!paused`); 10s listen triggers `POST /api/v1/music/tracks/:id/play` (`201 counted: true`); retry with identical `playbackSessionId` deduplicates (`200 counted: false`); zero `401` on public catalog; redirect `/login` when accessing protected routes (`/library`, `/studio`, `/admin`); open-redirect query (`//evil.com`) sanitized to `/`.                                                                                                                                                                                                 |
| **USER** (Authenticated listener)   | Dev-demo / session cookie login + `GET /api/v1/auth/me` (`role: 'USER'`, CSRF token); `/studio` & `/admin` return UI `"Access denied"` & backend `403 FORBIDDEN`; Playlist Create (`POST /playlists`), Add Tracks (`POST /playlists/:id/tracks`), Keyboard Reorder (`PATCH /playlists/:id/tracks/reorder`), Stale `version` `409 VERSION_CONFLICT` + Refresh recovery, Delete (`DELETE /playlists/:id?version=...`); Like/Unlike (`/liked`); 10s authenticated playback emits `POST /api/v1/history` (`201`) -> saves `/recently-played` AND atomically increments `playCount` on `/top`; `/settings` submits `POST /api/v1/creator-requests` (`PENDING`); Sign out clears session cookie/CSRF & blocks `/library`. |
| **CREATOR** (Studio & Uploads)      | Dev-demo Creator session; `/admin` denied (`403`); `/studio` creates Artist profile & Album; uploads real `.mp3` + `.png` cover (`POST /api/v1/creator/tracks` multipart with `X-CSRF-Token` + magic-byte validation); immediate `PUBLISHED` visibility on public `/search` and real Range `206` `<audio>` streaming; cross-owner track `PATCH` returns `403`/`404`.                                                                                                                                                                                                                                                                                                                                                |
| **ADMIN** (Governance & Moderation) | Dev-demo Admin session; `/admin` approves `USER`'s Creator request (`USER -> CREATOR` promotion verified); Track Moderation toggles `PUBLISHED -> HIDDEN` (`PATCH /api/v1/admin/tracks/:id/visibility`) -> separate Guest Chromium context confirms hidden track returns `"No results for ..."` publicly; Restores `HIDDEN -> PUBLISHED`; Permanent Delete (`DELETE /api/v1/admin/tracks/:id`) removes DB row + stored audio/cover files cleanly.                                                                                                                                                                                                                                                                   |
| **Security & Layout**               | CSRF `X-CSRF-Token` + strict `Origin` verification, SQL `LIKE` wildcard escaping (`%`/`_`), keyed HMAC guest IP hashing, self-demotion guard, zero uncaught `console.error` / `pageerror`, zero horizontal overflow (`scrollWidth <= innerWidth`) across `1440x900` (desktop), `768x1024` (tablet), and `390x844` (mobile).                                                                                                                                                                                                                                                                                                                                                                                         |

---

## 3. Execution Commands

1. **Workspace hygiene & build:**
   - `npx prettier --check apps packages docs/test-plan.md docs/integration-results.md docs/tasks/S03.md`
   - `npx eslint apps packages`
   - `npm run typecheck -w @melofy/shared` / `@melofy/api` / `@melofy/web`
   - `npm run build`
2. **Unit & Contract tests:**
   - `npm test -w @melofy/shared`
   - `npm test -w @melofy/api`
   - `npm test -w @melofy/web`
3. **API PostgreSQL Integration tests (`melofy_test`):**
   - `TEST_DATABASE_URL=postgresql://melofy:melofy_local_only@127.0.0.1:5432/melofy_test npm run test:integration -w @melofy/api`
4. **Frontend Playwright E2E (UI harness) & Full-Stack Live Playwright E2E:**
   - `npm run test:e2e -w @melofy/web` (`playwright.config.ts`)
   - `TEST_DATABASE_URL=postgresql://melofy:melofy_local_only@127.0.0.1:5432/melofy_test npx tsx apps/web/tests/e2e/run-live-e2e.ts`
