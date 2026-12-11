# Melofy — Team Decisions & Contract Change Log

> **Maintainers:** Member A (Frontend) & Member B (Backend / Root Integrator)  
> **Contract Version:** `v2.1.0` (`v2.0.0` from `S02B` via `CR-001`, which superseded the Spotify/simulation sections of `v1.0.0`; `v2.1.0` adds recommendations via `CR-002` in `S05`)  
> **Rule:** Neither member may unilaterally alter root files, `packages/shared` DTOs, `docs/openapi.yaml`, or shared conventions. Record proposals here and obtain A + B approval before implementation.

---

## 1. Approved Baseline & S01 Frozen Decisions

| ID        | Topic                                                  | Frozen Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | Status           | Approvers |
| --------- | ------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- | --------- |
| `DEC-001` | Root / Shared / Lockfile Integrator                    | **Member B** is sole designated writer for root configs (`package.json`, `package-lock.json`, `tsconfig.base.json`, `.nvmrc`, `.gitignore`, `.github/workflows/**`), `packages/shared/**`, and `docs/openapi.yaml`. **Member A** reviews all root/shared PRs before merge.                                                                                                                                                                                                                                                                                                                                                                                                                               | Approved (`S01`) | A + B     |
| `DEC-002` | Demo-First Default & Gated Providers                   | Demo Mode is primary and silent. `ENABLE_GOOGLE_AUTH=false`, `ENABLE_SPOTIFY_AUTH=false`, `ENABLE_SPOTIFY_CATALOG=false`, `DEV_DEMO_AUTH=false` by default. Spotify mode never simulates playback or persists to demo DB tables.                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | Approved (`S01`) | A + B     |
| `DEC-003` | Disposable PostgreSQL Strategy                         | Local dev (`melofy_dev`) and isolated disposable test DB (`melofy_test`) run via Docker Compose PostgreSQL. Test harness (`B03`) rejects any `DATABASE_URL` without explicit test marker/host before running reset/cleanup.                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | Approved (`S01`) | A + B     |
| `DEC-004` | Toolchain & Version Pin                                | Node.js pinned to `24.18.0` LTS in `.nvmrc` and root `engines`; npm `11.16.0` workspaces. Exact package versions verified and locked in `S02`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | Approved (`S01`) | A + B     |
| `DEC-005` | Workspace Root `AGENTS.md` & Git Flow                  | Copy `ex/AGENTS.md` to repo root `AGENTS.md` in `S02` while preserving `ex/` untouched. Use `master` (stable) + `develop` (integration) + `feat/<TASK_ID>-<slug>`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | Approved (`S01`) | A + B     |
| `DEC-006` | `GET /api/v1/auth/providers` (`OPEN-S01-01`)           | Approved public endpoint returning `{ googleEnabled, spotifyAuthEnabled, spotifyCatalogEnabled, devDemoAuthEnabled }` with `Cache-Control: no-store`. UI disables unavailable providers with clear reason.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | Frozen (`S01`)   | A + B     |
| `DEC-007` | CSRF Header & Origin Policy (`OPEN-S01-02`)            | Canonical header name: `X-CSRF-Token`. Required on all authenticated state-changing requests (`POST`, `PUT`, `PATCH`, `DELETE`) except `POST /auth/dev-demo`. Paired with strict `Origin`/`Referer` check against `APP_URL` and `Content-Type: application/json` when body is present.                                                                                                                                                                                                                                                                                                                                                                                                                   | Frozen (`S01`)   | A + B     |
| `DEC-008` | Theme Enum Casing (`OPEN-S01-03`)                      | DB and JSON API use uppercase `ThemeMode`: `'LIGHT' \| 'DARK' \| 'SYSTEM'` (default `'SYSTEM'`). Frontend `ThemeProvider` maps to DOM `data-theme="light" \| "dark"` and `dark` class cleanly.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | Frozen (`S01`)   | A + B     |
| `DEC-009` | Playlist Mutation & Concurrency (`OPEN-S01-04`)        | 1) `POST /playlists/:id/tracks` returns `201` with updated `PlaylistDetailDto` (new `version`, `tracks`, `updatedAt`). 2) `DELETE /playlists/:id` accepts optional `?version=<int>`; if provided, checks optimistic version (`409 VERSION_CONFLICT` on stale), returns `204`. 3) `DELETE /playlists/:id/tracks/:itemId?version=<int>` requires `version`, compacts positions atomically, sets `X-Playlist-Version` header, returns `204` (no body); client reconciles via `GET /playlists/:id`. 4) `PATCH /playlists/:id/tracks/reorder` verifies exact permutation + `version`, bumps version inside DB transaction using temporary negative/offset positions, returns `200` with `PlaylistDetailDto`.  | Frozen (`S01`)   | A + B     |
| `DEC-010` | Home, Top, History & Search `all` DTOs (`OPEN-S01-05`) | 1) `GET /music/home` returns `{ source, hero, sections: { discoverAlbums, freshPicks, featuredArtists }, attribution? }`. 2) `GET /playlists` returns `PlaylistSummaryDto[]` (`id, name, description, trackCount, coverUrl, version, createdAt, updatedAt`). 3) `GET /music/top/:type` returns paginated items `{ rank, timeRange, isSample, track \| artist }`. 4) `GET /history` returns paginated `DemoHistoryItemDto[]` (`id, demoTrackId, playbackSessionId, playedAt, listenedMs, track`). 5) `GET /music/search` supports optional `tracksOffset`, `artistsOffset`, `albumsOffset` when `type=all` (defaulting to `offset`), returning only requested groups `{ items, limit, offset, hasMore }`. | Frozen (`S01`)   | A + B     |
| `DEC-011` | History Threshold & Idempotency (`OPEN-S01-06`)        | Qualifying threshold = `min(10_000, track.durationMs)` ms; upper bound = `track.durationMs + 5_000` ms. Duplicate `(userId, playbackSessionId)` with **same** `demoTrackId` returns `200 OK` (idempotent existing row); **different** `demoTrackId` returns `409 PLAYBACK_SESSION_CONFLICT`. First insert returns `201 Created`. Retention default: 90 days.                                                                                                                                                                                                                                                                                                                                             | Frozen (`S01`)   | A + B     |
| `DEC-012` | Account Deletion Re-auth & `returnTo` (`OPEN-S01-07`)  | `DELETE /users/me` requires `{ confirmText: "DELETE" }` and `lastAuthenticatedAt` within 15 minutes (`900_000` ms), else `403 REAUTH_REQUIRED`. Safe `returnTo` must start with single `/`, not `//`, contain no protocol/backslash/control chars, max 256 chars, fallback `/`.                                                                                                                                                                                                                                                                                                                                                                                                                          | Frozen (`S01`)   | A + B     |
| `DEC-013` | Sole Spotify Provider Unlink Rule (`OPEN-S01-08`)      | Never auto-merge accounts by email. If user's only row in `oauth_accounts` is `SPOTIFY`, `DELETE /auth/spotify/connect` returns `409 LAST_AUTH_METHOD` (user must link Google first or delete account via `DELETE /users/me`).                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | Frozen (`S01`)   | A + B     |
| `DEC-014` | Canonical Demo Catalog & Cover Mapping (`OPEN-S01-09`) | Canonical fixture catalog in `packages/shared` contains **6 artists, 8 albums, 28 tracks** (`demo-artist-001`..`006`, `demo-album-001`..`008`, `demo-track-001`..`028`) with deterministic cover paths `/assets/covers/melofy-01.svg`..`melofy-08.svg` served from `apps/web/public/assets/covers/`.                                                                                                                                                                                                                                                                                                                                                                                                     | Frozen (`S01`)   | A + B     |

---

## 2. Change Request Template (For Post-S01 Contract Edits)

```md
### CR-XXX — <Short title>

- **Proposed by:** A / B
- **Date:** YYYY-MM-DD
- **Reason:**
- **Breaking Change:** Yes / No
- **Affected Endpoints / DTOs:**
- **Example Request / Response:**
- **UI / API / DB Impact & Migration:**
- **Required Tests:**
- **Approval:** A [ ] / B [ ]
```

---

## 3. Approved Post-S01 Contract Upgrades

### CR-001 — Self-Hosted Audio, Real Play Counts & 4-Role RBAC (`v2.0.0`)

- **Proposed by:** User / Product Owner + A & B (`S02B`)
- **Date:** 2026-12-07
- **Reason:** Eliminate external Spotify dependency (and Spotify account/Dev-Mode allowlist restrictions), showcase backend engineering via PostgreSQL catalog + RBAC + media storage, enable real `<audio>` streaming, and count real plays for both Guests and authenticated Users.
- **Breaking Change:** Yes (`v1.0.0` -> `v2.0.0`)
- **Supersedes:** `DEC-002`, `DEC-013`, and Spotify/no-audio items in `DEC-006`, `DEC-009`, `DEC-010`, `DEC-011`.
- **Key Decisions Frozen in `v2.0.0`:**
  1. **Zero Spotify / External Music APIs:** Remove `'SPOTIFY'` from `AuthProvider` (`GOOGLE` only), remove `MusicSource` `'spotify'`, remove `spotifyAuthEnabled` / `spotifyCatalogEnabled`, remove `/auth/spotify*` and `LAST_AUTH_METHOD` / `SPOTIFY_*` codes.
  2. **4-Role RBAC (`Guest` / `USER` / `CREATOR` / `ADMIN`):**
     - `Guest` (unauthenticated): Browse public `PUBLISHED` catalog + `/top`, stream real `<audio>`, emit Guest play counts (`POST /music/tracks/:id/play`).
     - `USER` (Google OAuth): Playlists, Likes, Playback History, Theme Sync, `POST /creator-requests`, Account Delete.
     - `CREATOR`: Manage own Artist profile & Albums, upload/edit/delete own Tracks (immediately `PUBLISHED` upon upload), view play counts.
     - `ADMIN`: Hide/restore (`PUBLISHED` <-> `HIDDEN`) or permanently delete any Track/Album, approve/reject `CreatorRequest` applications, manage user roles (`ADMIN_SELF_DEMOTION_FORBIDDEN` safeguard).
  3. **Real Audio & Play Count Tracking:**
     - `TrackDto` includes `audioUrl`, `trackNumber`, `playCount`, `status: 'PUBLISHED' | 'HIDDEN'`, `createdAt`.
     - Storage adapter supports `local` (`apps/api/uploads/` + HTTP `Range` `206`) in dev/test and S3-compatible / Cloudflare R2 / Supabase Storage in production.
     - Threshold `min(10_000, track.durationMs)` increments `tracks.play_count + 1` once per unique `playbackSessionId`: `POST /history` (authenticated, transactional) or `POST /music/tracks/:id/play` (public Guest, rate-limited & session-deduped).
     - `GET /music/top/:type` becomes public and aggregates real `tracks.play_count` + `playback_history` / `guest_play_events`.
- **UI / API / DB Impact & Migration:** Cleanly executed via `B09B` (Backend schema/cleanup) and `A14B` (Frontend `<audio>` upgrade/cleanup).
- **Approval:** A [x] / B [x] (User-approved prompt migration `S02B`)

---

## 3. Change Requests

### CR-001 — Error codes for oversized body and unexpected server errors

- **Proposed by:** B
- **Date:** 2026-12-04
- **Reason:** `B01` requires a JSON body-size limit and a centralized error middleware, but the frozen `ERROR_CODES` (`v1.0.0`) has no code for `413` (body too large) or `500` (unexpected failure). Reusing `VALIDATION_ERROR` / `SERVICE_UNAVAILABLE` would misrepresent the failure.
- **Breaking Change:** No (additive). `ErrorResponse.error.code` is already `string` in `docs/openapi.yaml`; existing codes unchanged.
- **Affected Endpoints / DTOs:** all endpoints (error envelope); `ERROR_CODES` / `ErrorCode` in `packages/shared/src/types/enums.ts`; `docs/openapi.yaml` (`components.responses.PayloadTooLarge`, `components.responses.InternalError`); `docs/api-specification.md` §1.2 matrix.
- **Example Request / Response:**
  - `POST /api/v1/<any>` with body > limit → `413 { "success": false, "error": { "code": "PAYLOAD_TOO_LARGE", "message": "Request body is too large" }, "requestId": "req_..." }`
  - Unhandled exception → `500 { "success": false, "error": { "code": "INTERNAL_ERROR", "message": "An unexpected error occurred" }, "requestId": "req_..." }` (no stack trace, no secrets)
- **UI / API / DB Impact & Migration:** API emits the new codes from `B01` onward. UI may treat unknown codes generically (existing `ApiError.code` already accepts arbitrary strings), so no forced frontend change. No DB impact.
- **Required Tests:** `apps/api` integration tests for `413 PAYLOAD_TOO_LARGE` and `500 INTERNAL_ERROR` envelopes (added in `B01`).
- **Approval:** A [ ] (pending PR review) / B [x] (2026-12-04)

### CR-002 — Listening-based track recommendations (`v2.1.0`)

- **Proposed by:** B (`S05`)
- **Date:** 2026-12-11
- **Reason:** Add "Recommended for you" and "Similar tracks" without a GPU, an external API or a new dependency. The data already exists (`liked_tracks`, `playlist_items`, `playback_history`). The full algorithm and task split are in `docs/recommendations-spec.md`.
- **Breaking Change:** No (additive, `v2.0.0` -> `v2.1.0`).
- **Affected Endpoints / DTOs:**
  - New `GET /music/tracks/:id/similar` (public, rate-limited) and `GET /recommendations/for-you` (`USER+`).
  - New `RECOMMENDATION_REASONS` / `RecommendationReason`, `RecommendedTrackItemDto`, `RecommendationReasonSchema`, `RecommendedTrackItemDtoSchema`, `RecommendationsQuerySchema`, and `MELOFY_LIMITS.RECOMMENDATIONS_DEFAULT_LIMIT` (10) / `RECOMMENDATIONS_MAX_LIMIT` (20).
- **Example Request / Response:**
  - `GET /api/v1/music/tracks/demo-track-001/similar?limit=2` → `200 { "success": true, "data": [ { "track": TrackDto, "reason": "co_listened", "score": 0.71 }, { "track": TrackDto, "reason": "same_album", "score": 0 } ] }`
  - `GET /api/v1/recommendations/for-you` without a session → `401 UNAUTHENTICATED`.
- **Privacy:** a `co_listened` pair needs at least 2 distinct users, so the public endpoint cannot reveal one user's listening. Guest plays are not used.
- **UI / API / DB Impact & Migration:** no DB migration. API work in `B23`, UI work in `A25`. The UI shows the `reason` as plain text and must not present `score` as a percentage or call the feature "AI that understands your taste".
- **Required Tests:** shared schema tests (`S05`); API integration tests for the privacy guard, `HIDDEN` exclusion, limits, `401` and `429` (`B23`); UI states and Playwright flow (`A25`).
- **Approval:** A [ ] (pending PR review) / B [x] (2026-12-11)
