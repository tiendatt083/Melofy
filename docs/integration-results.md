# Melofy v2.0.0 — Cross-Stack Integration Results (`S03`)

- **Document ID:** `docs/integration-results.md`
- **Task:** `S03 — Cross-stack integration and E2E` (Joint owners: A + B)
- **Date:** 2026-12-09
- **Status:** `DONE` (All unit, PostgreSQL integration, mocked-UI E2E, and live full-stack E2E suites passing against `melofy_test` + Express `127.0.0.1:3101` + Vite `127.0.0.1:5174`).

---

## 1. Mock Removal & Hygiene Verification

- `Test-Path apps\web\src\mocks` -> `False` (runtime mock folder removed in `A24`, confirmed absent).
- `npx eslint apps packages` -> exit `0`
- `npm run typecheck` (`@melofy/shared`, `@melofy/api`, `@melofy/web`) -> exit `0`
- `npm run build` (`@melofy/shared`, `@melofy/api`, `@melofy/web`) -> exit `0`

---

## 2. Automated Suite Summary (Latest Run)

| Suite                                | Command                                      | Environment                                                                                            | Result                                                                                              |
| ------------------------------------ | -------------------------------------------- | ------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------- |
| `@melofy/shared` unit                | `npm test -w @melofy/shared`                 | Vitest (`4.1.12`)                                                                                      | **2 files passed, 11 tests passed**                                                                 |
| `@melofy/api` unit                   | `npm test -w @melofy/api`                    | Vitest (`4.1.12`)                                                                                      | **8 files passed, 103 tests passed**                                                                |
| `@melofy/web` unit/RTL               | `npm test -w @melofy/web`                    | Vitest (`4.1.12`)                                                                                      | **25 files passed, 121 tests passed**                                                               |
| `@melofy/api` PostgreSQL integration | `npm run test:integration -w @melofy/api`    | PostgreSQL `melofy_test` (`127.0.0.1:5432`)                                                            | **12 files passed, 173 tests passed** (`50.72s`)                                                    |
| `@melofy/web` UI Playwright E2E      | `npm run test:e2e -w @melofy/web`            | Chromium headless (`playwright.config.ts`)                                                             | **28 passed, 1 skipped** (`cross-stack.live.spec.ts` skips without `MELOFY_LIVE_E2E=true`, `37.8s`) |
| **Live Full-Stack Cross-Stack E2E**  | `npx tsx apps/web/tests/e2e/run-live-e2e.ts` | Live Express `127.0.0.1:3101` + PostgreSQL `melofy_test` + temp `LocalStorage` + Vite `127.0.0.1:5174` | **1 passed** (`38.5s` Playwright / `40.5s` total)                                                   |

---

## 3. Verified Cross-Stack Live E2E Journey (`cross-stack.live.spec.ts`)

Executed cleanly in headless Chromium against compiled `apps/api/dist/server.js` + freshly reset & seeded PostgreSQL `melofy_test`:

1. **Guest Journey:**
   - Verified `/` (`Discover albums`, `Role: Guest`), responsive overflow check (`scrollWidth <= innerWidth === false` overflow across `1440x900`, `768x1024`, `390x844`), debounced `/search`, `/artist/demo-artist-001`, `/album/demo-album-001`, `/top`.
   - Triggered real HTML5 `<audio>` playback (`audio.readyState > 0 && !audio.paused`); waited >= 10s for real playback timer to emit `POST /api/v1/music/tracks/demo-track-001/play` (`201`, `counted: true`, `playCount: initialPlays + 1`).
   - Re-sent identical `playbackSessionId` -> returned `200`, `counted: false`, unchanged `playCount`.
   - Verified `0` unexpected `401` errors on public routes and open-redirect sanitization (`/login?returnTo=//evil.com` -> `data-return-to="/"`).
2. **USER Journey:**
   - Signed in via dev-demo (`GET /api/v1/auth/me` -> `role: 'USER'`, `Role: USER`); confirmed `/studio` and `/admin` return `"Access denied"`.
   - Library CRUD & conflict recovery: created `"Live S03 Playlist"`, added 2 tracks from `/album/demo-album-001`, reordered via `"Move Quiet Signals up from position 2"`, simulated stale `version` via background `PATCH`, verified UI `409 VERSION_CONFLICT` prompt + `"Refresh playlist"` -> `"Server Bumped Title"`, and confirmed deletion -> `/library`.
   - Liked `"Quiet Signals"` (`PUT /api/v1/library/liked/tracks/demo-track-002`) -> verified `/liked`.
   - Played `"Quiet Signals"` >= 10s -> verified `POST /api/v1/history` (`201`) -> `/recently-played` entry + `/top` real `playCount` incremented to `initialQuietPlays + 1`.
   - Submitted `"Live Stage Alias"` Creator application on `/settings` (`"Application under Admin review"`), signed out, and verified `/library` redirects to `/login?returnTo=%2Flibrary`.
3. **CREATOR Journey:**
   - Signed in as seeded `CREATOR`; confirmed `/admin` returns `"Access denied"`.
   - On `/studio`, created `"S03 Live Creator"` artist + `"S03 Live Album"`, uploaded real `.mp3` + valid `.png` cover (`Track published live immediately`, screenshot captured), verified cross-owner `PATCH /api/v1/creator/tracks/demo-track-001` returns `403`/`404`, and verified public `/search` finds `"S03 Real Uploaded Anthem"`.
4. **ADMIN & Security Journey:**
   - Signed in as seeded `ADMIN`; approved `"Live Stage Alias"` (`USER -> CREATOR` promotion).
   - Hid `"S03 Real Uploaded Anthem"` (screenshot captured); verified in a separate Guest browser context that public `/search` displays `No results for "S03 Real Uploaded Anthem"`.
   - Restored track -> permanently deleted track from DB + local storage cleanly; verified `consoleErrors === []` and `pageErrors === []`.

---

## 4. Captured Live E2E Screenshots

- [`docs/screenshots/s03-live-creator-upload.png`](screenshots/s03-live-creator-upload.png) — Live `/studio` Creator upload & immediate `PUBLISHED` confirmation against Express + PostgreSQL + LocalStorage.
- [`docs/screenshots/s03-live-admin-moderation.png`](screenshots/s03-live-admin-moderation.png) — Live `/admin` Track Moderation with approved Creator toast and `HIDDEN` moderation state.
