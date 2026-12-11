# Melofy — API Specification (`v2.1.0`)

**Contract Version:** `2.1.0` (`CR-001`, `CR-002`)  
**Base Prefix:** `/api/v1`  
**Shared Contract Package:** `packages/shared` (`@melofy/shared`)  
**OpenAPI Specification:** `docs/openapi.yaml`

---

## 1. Conventions, Envelopes & Security

- **Success envelope:** `{ "success": true, "data": T }` (paginated responses include `"pagination": { "limit": number, "offset": number, "hasMore": boolean }`).
- **Error envelope:** `{ "success": false, "error": { "code": ErrorCode, "message": string, "details"?: ErrorDetail[], "retryAfter"?: number }, "requestId": string }`.
- **Session & CSRF:** Authenticated routes read HttpOnly `melofy_sid`; mutating authenticated requests require header `X-CSRF-Token`.
- **RBAC Tiers:**
  - `Guest` (unauthenticated): public catalog read (`PUBLISHED` only), media Range streaming, public `GET /music/top/:type`, and `POST /music/tracks/:id/play` (rate-limited + `playbackSessionId` deduped).
  - `USER`: all Guest actions + `/playlists*`, `/library/liked*`, `/history*`, `/preferences`, `/users/me`, `POST /creator-requests`, `GET /creator-requests/me`.
  - `CREATOR`: all `USER` actions + `/creator/artists*`, `/creator/albums*`, `/creator/tracks*` (uploads default immediately to `PUBLISHED`; ownership enforced on update/delete).
  - `ADMIN`: all `USER` actions + `/admin/tracks*`, `/admin/creator-requests*`, `/admin/users*` (visibility toggle `PUBLISHED | HIDDEN`, hard delete, Creator promotion/rejection, user role edits with self-demotion guard).
- **Spotify Removed (`v2.0.0`):** Zero `/auth/spotify*` endpoints, zero `?source=spotify|demo` query parameters, zero `SPOTIFY_*` or `LAST_AUTH_METHOD` error codes.

---

## 2. Error Codes (`ErrorCode`)

`VALIDATION_ERROR`, `UNAUTHENTICATED`, `FORBIDDEN`, `REAUTH_REQUIRED`, `CSRF_INVALID`, `RESOURCE_NOT_FOUND`, `VERSION_CONFLICT`, `DUPLICATE_TRACK`, `PLAYLIST_LIMIT_REACHED`, `PLAYLIST_TRACK_LIMIT_REACHED`, `THRESHOLD_NOT_MET`, `INVALID_TRACK`, `INVALID_MEDIA_FILE`, `USER_NOT_FOUND`, `CREATOR_REQUEST_EXISTS`, `CREATOR_REQUEST_RESOLVED`, `ADMIN_SELF_DEMOTION_FORBIDDEN`, `RATE_LIMITED`, `UPSTREAM_ERROR`, `FEATURE_DISABLED`, `INTERNAL_ERROR`.

---

## 3. Endpoints Overview

### 3.1 System & Authentication

| Method & Path                             | Auth / Role                           | Purpose                                                                                                        |
| ----------------------------------------- | ------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| `GET /health`                             | Public                                | Returns `{ status, readiness: { catalog, database, storage? }, timestamp }`                                    |
| `GET /auth/providers`                     | Public                                | Returns `{ googleEnabled, devDemoAuthEnabled }`                                                                |
| `GET /auth/google`                        | Public                                | Starts Google OAuth login with PKCE + state + nonce                                                            |
| `GET /auth/google/callback`               | Public                                | Completes Google OAuth login, creates opaque DB session cookie                                                 |
| `POST /auth/dev-demo`                     | Public (dev only)                     | Non-production test session login (gated by `NODE_ENV !== 'production'` and flag)                              |
| `GET /auth/me`                            | Authenticated                         | Returns `AuthMeDto` including `role`, `creatorRequestStatus`, `providers: ['GOOGLE']`, `connected: { google }` |
| `POST /auth/logout`                       | Authenticated + CSRF                  | Revokes DB session and clears cookie (`204`)                                                                   |
| `DELETE /users/me`                        | Authenticated + CSRF + Recent Re-auth | Deletes user account and cascades owned records (`confirmText: 'DELETE'`) (`204`)                              |
| `GET /preferences` / `PATCH /preferences` | Authenticated (+ CSRF on PATCH)       | Reads/updates `theme: 'LIGHT'                                                                                  | 'DARK' | 'SYSTEM'` |

### 3.2 Public Catalog, Media Streaming & Play Counts

| Method & Path                                                                | Auth / Role           | Purpose                                                                                                                                                            |
| ---------------------------------------------------------------------------- | --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `GET /music/home`                                                            | Public                | Curated Home sections (`hero`, `sections.discoverAlbums`, `freshPicks`, `featuredArtists`) from `PUBLISHED` DB records                                             |
| `GET /music/search`                                                          | Public                | Case-insensitive search (`q`, `type`, per-group offsets) across `PUBLISHED` tracks, artists, and albums                                                            |
| `GET /music/tracks/:id`                                                      | Public                | Track detail (`PUBLISHED`; `HIDDEN` returns `404` for non-owners/non-Admins)                                                                                       |
| `GET /music/artists/:id` & `/albums`                                         | Public                | Artist detail & paginated artist albums (`PUBLISHED` track counts)                                                                                                 |
| `GET /music/albums/:id` & `/tracks`                                          | Public                | Album detail & ordered `PUBLISHED` tracks (`trackNumber ASC`)                                                                                                      |
| `GET /music/top/:type`                                                       | Public                | Public Top Tracks or Top Artists (`type: tracks                                                                                                                    | artists`, `timeRange: short_term | medium_term | long_term`) computed from real DB plays (`playCount` / window aggregates) |
| `POST /music/tracks/:id/play`                                                | Public (Rate-limited) | Guest play event (`{ playbackSessionId }`); atomically increments `tracks.play_count` once per `(trackId, playbackSessionId)` and returns `{ counted, playCount }` |
| `GET /media/seed/:file` & `GET /media/tracks/:id` / `GET /media/covers/:key` | Public                | Streams self-hosted audio with HTTP `206 Partial Content` (`Accept-Ranges: bytes`, `Content-Range`, `Content-Type`) and cover images                               |

### 3.2b Track Recommendations (`v2.1.0`, `CR-002`)

| Method & Path                   | Auth / Role                    | Purpose                                                                                                                                                                                                                                      |
| ------------------------------- | ------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /music/tracks/:id/similar` | Public (Rate-limited, 120/min) | Tracks co-listened with a `PUBLISHED` track (likes, playlist adds, signed-in history; at least 2 distinct users per pair), then `same_album`, `same_artist`, `popular` fallbacks. Missing or `HIDDEN` seed: `404` for every role             |
| `GET /recommendations/for-you`  | `USER+`                        | Personal recommendations from the user's own activity, never returning tracks the user liked, has in a playlist, or played in the last 7 days (the list may be shorter than `limit`). No activity: `popular` only. `Cache-Control: no-store` |

- **Query:** `limit` (1–20, default 10). Invalid: `400 VALIDATION_ERROR`.
- **Response:** `{ "success": true, "data": RecommendedTrackItemDto[] }`, best first, not paginated. Each item is `{ track: TrackDto, reason: 'co_listened' | 'same_album' | 'same_artist' | 'popular', score: number }`; `score` is 0–1 and only an ordering hint.
- **Computation:** plain SQL on PostgreSQL inside the API process. No external service, model file or GPU.

### 3.3 Playlists, Liked Tracks & Playback History (`USER+`)

| Method & Path                                                                                                       | Auth / Role                     | Purpose                                                                                                                                                                |
| ------------------------------------------------------------------------------------------------------------------- | ------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /playlists`, `POST /playlists`                                                                                 | `USER+` (+ CSRF on POST)        | List or create user playlists                                                                                                                                          |
| `GET /playlists/:id`, `PATCH /playlists/:id`, `DELETE /playlists/:id`                                               | `USER+` (owner)                 | Read, optimistic-locked (`version`) rename/edit, or delete playlist                                                                                                    |
| `POST /playlists/:id/tracks`                                                                                        | `USER+` (owner) + CSRF          | Add `PUBLISHED` track `{ trackId, version }` to playlist (`409` on duplicate/conflict, `422` on invalid/hidden track or limit)                                         |
| `DELETE /playlists/:id/tracks/:itemId`, `POST /playlists/:id/tracks/reorder`                                        | `USER+` (owner) + CSRF          | Remove item or reorder `itemIds` with optimistic lock `version`                                                                                                        |
| `GET /library/liked`                                                                                                | `USER+`                         | Paginated liked `PUBLISHED` tracks (`newest first`)                                                                                                                    |
| `GET /library/liked/tracks/:trackId`, `PUT /library/liked/tracks/:trackId`, `DELETE /library/liked/tracks/:trackId` | `USER+` (+ CSRF on PUT/DELETE)  | Idempotent check/like/unlike for a `PUBLISHED` track                                                                                                                   |
| `GET /history`, `POST /history`, `DELETE /history`                                                                  | `USER+` (+ CSRF on POST/DELETE) | List, record (`{ trackId, playbackSessionId, listenedMs }` >= threshold -> creates row & increments `tracks.play_count`), or clear authenticated user playback history |

### 3.4 Creator Upgrade Requests (`USER` -> `CREATOR`) & Creator Studio (`CREATOR | ADMIN`)

| Method & Path                                                                                                | Auth / Role               | Purpose                                                                                                                                                        |
| ------------------------------------------------------------------------------------------------------------ | ------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `POST /creator-requests`                                                                                     | `USER` + CSRF             | Submit Creator request (`stageName`, `bio`, optional `https://` `portfolioUrl`); `409 CREATOR_REQUEST_EXISTS` if `PENDING` exists                              |
| `GET /creator-requests/me`                                                                                   | Authenticated             | View current user's latest Creator request status                                                                                                              |
| `GET /creator/artists`, `POST /creator/artists`, `PATCH /creator/artists/:id`, `DELETE /creator/artists/:id` | `CREATOR \| ADMIN` + CSRF | List & manage Creator's own artist profiles (`CreatorArtistUpsertSchema`, optional multipart cover)                                                            |
| `GET /creator/albums`, `POST /creator/albums`, `PATCH /creator/albums/:id`, `DELETE /creator/albums/:id`     | `CREATOR \| ADMIN` + CSRF | List & manage Creator's own albums (`CreatorAlbumUpsertSchema`, optional cover upload)                                                                         |
| `GET /creator/tracks`, `POST /creator/tracks`, `PATCH /creator/tracks/:id`, `DELETE /creator/tracks/:id`     | `CREATOR \| ADMIN` + CSRF | Upload MP3/OGG/WAV (`<= 15 MB`) + optional cover (`<= 2 MB`, JPEG/PNG/WebP) immediately published as `PUBLISHED`; Creator may edit/delete only tracks they own |

### 3.5 Admin Moderation & Governance (`ADMIN`)

| Method & Path                                     | Auth / Role    | Purpose                                                                              |
| ------------------------------------------------- | -------------- | ------------------------------------------------------------------------------------ |
| `GET /admin/tracks`                               | `ADMIN`        | List all tracks (both `PUBLISHED` and `HIDDEN`) with owner metadata & filter options |
| `PATCH /admin/tracks/:id/visibility`              | `ADMIN` + CSRF | Toggle track visibility `{ status: 'PUBLISHED'                                       | 'HIDDEN' }` |
| `DELETE /admin/tracks/:id`                        | `ADMIN` + CSRF | Permanently delete track and clean up storage/cascade references (`204`)             |
| `GET /admin/creator-requests`                     | `ADMIN`        | List Creator requests (`PENDING                                                      | APPROVED    | REJECTED`)                                                            |
| `POST /admin/creator-requests/:id/approve`        | `ADMIN` + CSRF | Approve `PENDING` request, promote user to `CREATOR`, create/link artist if needed   |
| `POST /admin/creator-requests/:id/reject`         | `ADMIN` + CSRF | Reject `PENDING` request with optional `reviewNote`                                  |
| `GET /admin/users`, `PATCH /admin/users/:id/role` | `ADMIN` + CSRF | List users and assign `'USER'                                                        | 'CREATOR'   | 'ADMIN'`; rejects self-demotion (`409 ADMIN_SELF_DEMOTION_FORBIDDEN`) |

---

## 4. Upload & Playback Threshold Rules

- `MAX_AUDIO_SIZE_BYTES = 15 * 1024 * 1024` (15 MB); `ALLOWED_AUDIO_MIME_TYPES = ['audio/mpeg', 'audio/mp3', 'audio/ogg', 'audio/wav', 'audio/x-wav']`
- `MAX_COVER_SIZE_BYTES = 2 * 1024 * 1024` (2 MB); `ALLOWED_IMAGE_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp']`
- History qualification threshold: `min(10_000, durationMs)` (`getHistoryThresholdMs(durationMs)`).
