# Melofy — REST API Specification (`v1.0.0`)

> **Task:** S01 — Freeze API contract and data model  
> **Base Path:** `/api/v1` (same-origin via Vite dev proxy locally and Vercel rewrite in production)  
> **OpenAPI Spec:** [openapi.yaml](./openapi.yaml)  
> **Shared Draft:** `packages/shared/src/`

---

## 1. Transport, Envelopes & Error Contract

### 1.1 Standard Response Envelopes

- **Success (non-paginated):**
  ```json
  { "success": true, "data": {} }
  ```
- **Success (paginated list):**
  ```json
  {
    "success": true,
    "data": [],
    "pagination": { "limit": 20, "offset": 0, "hasMore": false }
  }
  ```
- **No Content:** `204 No Content` MUST have an empty body.
- **Error Envelope:**
  ```json
  {
    "success": false,
    "error": {
      "code": "VALIDATION_ERROR",
      "message": "Human-readable message without secrets",
      "details": [{ "path": "name", "message": "Required" }],
      "retryAfter": 30
    },
    "requestId": "req_01J..."
  }
  ```
  - `details` is optional (`[]` or field issues array).
  - `retryAfter` is optional integer seconds (included on `429` when upstream/rate-limiter provides it).

### 1.2 Canonical Error Codes & HTTP Status Matrix

| HTTP  | Code                                                                                                                          | Meaning                                                                                                                                                              |
| ----- | ----------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `400` | `VALIDATION_ERROR`, `MALFORMED_JSON`, `INVALID_REORDER_PERMUTATION`                                                           | Invalid path/query/body, unknown fields rejected, bad JSON syntax, invalid reorder list.                                                                             |
| `413` | `PAYLOAD_TOO_LARGE` (`CR-001`)                                                                                                | JSON request body exceeds the server body-size limit.                                                                                                                |
| `401` | `UNAUTHORIZED`, `SESSION_EXPIRED`                                                                                             | Missing, invalid, expired, or revoked session cookie.                                                                                                                |
| `403` | `CSRF_INVALID`, `ORIGIN_FORBIDDEN`, `REAUTH_REQUIRED`, `SPOTIFY_FORBIDDEN`, `SPOTIFY_SCOPE_MISSING`, `FEATURE_DISABLED`       | Missing/mismatched `X-CSRF-Token`, invalid `Origin`, expired delete re-auth (>15m), Spotify allowlist/scope block, or disabled provider.                             |
| `404` | `NOT_FOUND`, `RESOURCE_NOT_FOUND`, `PLAYLIST_NOT_FOUND`, `TRACK_NOT_FOUND`, `ALBUM_NOT_FOUND`, `ARTIST_NOT_FOUND`             | Unknown route or missing/foreign resource (never leak foreign ownership).                                                                                            |
| `409` | `VERSION_CONFLICT`, `TRACK_ALREADY_IN_PLAYLIST`, `PROVIDER_ACCOUNT_CONFLICT`, `LAST_AUTH_METHOD`, `PLAYBACK_SESSION_CONFLICT` | Stale playlist `version`, duplicate track in playlist, provider already linked to another user, unlinking sole Spotify provider, or conflicting `playbackSessionId`. |
| `422` | `PLAYLIST_LIMIT_REACHED`, `TRACK_LIMIT_REACHED`, `INVALID_DEMO_TRACK`, `THRESHOLD_NOT_MET`                                    | Exceeded 100 playlists/user or 200 tracks/playlist, unknown demo track ID, or `listenedMs < min(10_000, durationMs)`.                                                |
| `429` | `RATE_LIMITED`, `SPOTIFY_QUOTA_EXCEEDED`                                                                                      | Local rate limiter exceeded or Spotify `429` (`QUOTA_EXCEEDED` vs transient rate limit; includes safe `retryAfter`).                                                 |
| `502` | `UPSTREAM_ERROR`                                                                                                              | Google/Spotify upstream failure or malformed response.                                                                                                               |
| `500` | `INTERNAL_ERROR` (`CR-001`)                                                                                                   | Unexpected server failure; generic message only, never stack traces or secrets.                                                                                      |
| `503` | `SERVICE_UNAVAILABLE`, `FEATURE_DISABLED`                                                                                     | Database unavailable or optional feature disabled.                                                                                                                   |

### 1.3 Security & Headers

- **Session cookie:** `melofy_sid` — `HttpOnly`, `SameSite=Lax`, `Path=/`, `Secure=true` in production (`Secure=false` on local HTTP `127.0.0.1`), 7-day TTL, opaque 256-bit token stored SHA-256 hashed in `sessions`.
- **CSRF protection:** All authenticated mutations (`POST`, `PUT`, `PATCH`, `DELETE`, except `POST /auth/dev-demo`) require `X-CSRF-Token: <token>` matching the session + `Origin`/`Referer` allowlist + `Content-Type: application/json` whenever a request body is expected.
- **Cache headers:** `Cache-Control: no-store` on `/auth/*`, `/users/me`, `/playlists*`, `/library/*`, `/history*`, `/preferences*`, and `/music/top/*`.
- **Pagination defaults:** `limit` default `20`, max `100` (`offset >= 0`), except Spotify search max `10` per type and `/music/top/:type` max `50`.

---

## 2. Canonical DTOs (Summary)

- `MusicSource`: `'demo' | 'spotify'`
- `AuthProvider`: `'GOOGLE' | 'SPOTIFY'`
- `ThemeMode`: `'LIGHT' | 'DARK' | 'SYSTEM'`
- `TrackDto`: `{ id, source, title, artistIds, artistNames, albumId, albumTitle, durationMs, coverUrl: string | null, externalUrl: string | null }`
- `AlbumDto`: `{ id, source, title, artistIds, artistNames, coverUrl: string | null, releaseDate: string | null, totalTracks: number | null, externalUrl: string | null }`
- `ArtistDto`: `{ id, source, name, coverUrl: string | null, externalUrl: string | null }`
- `PlaylistSummaryDto`: `{ id, name, description: string | null, trackCount: number, coverUrl: string | null, version: number, createdAt: string, updatedAt: string }`
- `PlaylistTrackItemDto`: `{ itemId: string, position: number, addedAt: string, track: TrackDto }`
- `PlaylistDetailDto`: `{ id, name, description: string | null, version: number, createdAt: string, updatedAt: string, tracks: PlaylistTrackItemDto[] }`
- `DemoHistoryItemDto`: `{ id, demoTrackId, playbackSessionId, playedAt, listenedMs, track: TrackDto }`

> External URLs (`externalUrl`, `coverUrl` when remote) are strictly scheme/host validated (`https://`); demo covers use relative local paths `/assets/covers/melofy-01.svg`..`melofy-08.svg`. Never return OAuth tokens in any DTO or error payload.

---

## 3. Endpoint Contracts & Examples

### 3.1 System & Health

#### `GET /health` (Public)

- **Success (`200`):**
  ```json
  {
    "success": true,
    "data": {
      "status": "ok",
      "readiness": { "catalog": "ready", "database": "ready" },
      "timestamp": "2026-12-04T00:00:00.000Z"
    }
  }
  ```
- **Error (`503 SERVICE_UNAVAILABLE`):** returned if DB readiness probe fails when DB is configured as required (`status: "degraded"` or `503` envelope without DB connection string).

---

### 3.2 Authentication & Account

#### `GET /auth/providers` (Public)

- Returns enabled auth/catalog feature flags (`Cache-Control: no-store`).
- **Success (`200`):**
  ```json
  {
    "success": true,
    "data": {
      "googleEnabled": false,
      "spotifyAuthEnabled": false,
      "spotifyCatalogEnabled": false,
      "devDemoAuthEnabled": false
    }
  }
  ```

#### `GET /auth/google` & `GET /auth/spotify` (Public, Gated)

- **Query:** `returnTo` (optional relative path, default `/`, validated: starts with `/`, not `//`, no scheme/backslash, max 256 chars; invalid values safely fall back to `/`).
- **Success (`302 Found`):** Sets short-lived HttpOnly binding cookie + redirects to provider authorization URL with `state`, PKCE `code_challenge` (`S256`), and `nonce` (Google).
- **Error (`503 FEATURE_DISABLED`):** Provider flag is `false` or credentials missing.

#### `GET /auth/google/callback` & `GET /auth/spotify/callback` (OAuth Transaction)

- **Query:** `code`, `state`, or `error` (provider denied consent).
- **Success (`302 Found`):** Verifies single-use `oauth_transactions`, browser binding, token exchange, and identity; rotates session cookie; redirects to `${APP_URL}/auth/result?status=success&intent=login|link&provider=google|spotify&returnTo=/...`. **Never puts tokens in URL.**
- **Error Redirect (`302 Found`):** Redirects to `${APP_URL}/auth/result?status=error&code=OAUTH_DENIED|OAUTH_STATE_INVALID|PROVIDER_ACCOUNT_CONFLICT&returnTo=/...` (sanitized codes only).

#### `POST /auth/dev-demo` (Local/Test-Only, Rejected in Production)

- **Guard:** Active **only** when `DEV_DEMO_AUTH === 'true'` and `NODE_ENV !== 'production'`. Returns `404` otherwise.
- **Body (optional):** `{ "userSlot": "primary" | "secondary" }` (default `"primary"`).
- **Success (`200`):** Sets `melofy_sid` cookie and returns `AuthMeDto`.

#### `GET /auth/me` (Session)

- **Success (`200`):**
  ```json
  {
    "success": true,
    "data": {
      "id": "550e8400-e29b-41d4-a716-446655440000",
      "displayName": "Melofy Demo User",
      "avatarUrl": null,
      "providers": ["GOOGLE"],
      "connected": { "google": true, "spotify": false },
      "preferences": { "theme": "SYSTEM" },
      "csrfToken": "csrf_opaque_session_bound_token",
      "lastAuthenticatedAt": "2026-12-04T00:00:00.000Z",
      "reauthRequiredForDelete": false
    }
  }
  ```
- **Error (`401 UNAUTHORIZED`):** Missing/expired/revoked session.

#### `POST /auth/logout` (Session + CSRF)

- **Success (`204 No Content`):** Revokes current session in DB and clears `melofy_sid`.
- **Error (`401`, `403 CSRF_INVALID`).**

#### `POST /auth/spotify/connect` (Session + CSRF, Gated)

- **Body:** `{ "returnTo"?: "/settings" }`
- **Success (`200`):** `{ "success": true, "data": { "authorizationUrl": "https://accounts.spotify.com/authorize?..." } }`
- **Errors:** `401`, `403 CSRF_INVALID`, `409 PROVIDER_ACCOUNT_CONFLICT` (if Spotify already linked on current user), `503 FEATURE_DISABLED`.

#### `DELETE /auth/spotify/connect` (Session + CSRF)

- **Success (`204 No Content`):** Deletes Spotify row/tokens from `oauth_accounts`.
- **Errors:** `401`, `403 CSRF_INVALID`, `404 RESOURCE_NOT_FOUND` (not connected), `409 LAST_AUTH_METHOD` (Spotify is sole sign-in provider).

#### `DELETE /users/me` (Session + CSRF + Recent Re-auth)

- **Body:** `{ "confirmText": "DELETE" }`
- **Success (`204 No Content`):** Cascades delete across all user tables, revokes session, clears cookie.
- **Errors:** `400 VALIDATION_ERROR` (`confirmText !== "DELETE"`), `401`, `403 CSRF_INVALID`, `403 REAUTH_REQUIRED` (`lastAuthenticatedAt` older than 15 minutes).

---

### 3.3 Music Discovery & Catalog

> All endpoints below take `source=demo|spotify` (default `demo`). `demo` is public (except `/music/top/:type` which requires session). `spotify` requires `ENABLE_SPOTIFY_CATALOG=true` + authenticated session with connected Spotify account (`401`/`403`/`503` otherwise).

#### `GET /music/home`

- **Query:** `source` (`demo` | `spotify`, default `demo`).
- **Success (`200`, Demo):**
  ```json
  {
    "success": true,
    "data": {
      "source": "demo",
      "hero": {
        "eyebrow": "FIND YOUR FREQUENCY",
        "title": "Music for every mood.",
        "subtitle": "Curate your own sound space.",
        "ctaLabel": "Explore collections",
        "ctaHref": "/search",
        "featuredAlbumId": "demo-album-001"
      },
      "sections": {
        "discoverAlbums": [],
        "freshPicks": [],
        "featuredArtists": []
      },
      "attribution": null
    }
  }
  ```
- **Errors:** `400 VALIDATION_ERROR`, `403 SPOTIFY_FORBIDDEN`, `503 FEATURE_DISABLED`.

#### `GET /music/search`

- **Query:** `q` (trimmed length `2..100`), `type` (`all|track|artist|album`, default `all`), `source` (`demo|spotify`, default `demo`), `limit` (`1..100` demo, `1..10` spotify; default `10`), `offset` (`>=0`, default `0`), optional `tracksOffset`, `artistsOffset`, `albumsOffset` (`>=0`, defaulting to `offset`).
- **Success (`200`):** Includes ONLY requested group(s):
  ```json
  {
    "success": true,
    "data": {
      "source": "demo",
      "query": "midnight",
      "type": "all",
      "tracks": { "items": [], "limit": 10, "offset": 0, "hasMore": false },
      "artists": { "items": [], "limit": 10, "offset": 0, "hasMore": false },
      "albums": { "items": [], "limit": 10, "offset": 0, "hasMore": false }
    }
  }
  ```
- **Errors:** `400 VALIDATION_ERROR` (`q` < 2 chars or invalid `type`/`limit`), `429 RATE_LIMITED` / `SPOTIFY_QUOTA_EXCEEDED`, `502 UPSTREAM_ERROR`.

#### `GET /music/tracks/:id`, `GET /music/artists/:id`, `GET /music/albums/:id`

- **Query:** `source` (`demo|spotify`, default `demo`).
- **Success (`200`):** Single `TrackDto`, `ArtistDto`, or `AlbumDto`.
- **Errors:** `400 VALIDATION_ERROR`, `404 TRACK_NOT_FOUND` / `ARTIST_NOT_FOUND` / `ALBUM_NOT_FOUND`, `403`, `429`, `502`.

#### `GET /music/artists/:id/albums` & `GET /music/albums/:id/tracks`

- **Query:** `source` (`demo|spotify`, default `demo`), `limit` (`1..100`, default `20`), `offset` (`>=0`, default `0`).
- **Success (`200`):** Paginated envelope of `AlbumDto[]` or `TrackDto[]`.
- **Errors:** `404 ARTIST_NOT_FOUND` / `ALBUM_NOT_FOUND`, `400`, `403`, `429`, `502`.

#### `GET /music/top/:type` (Session Required)

- **Path:** `type` = `tracks` | `artists`.
- **Query:** `source` (`demo|spotify`, default `demo`), `timeRange` (`short_term|medium_term|long_term`, default `medium_term`), `limit` (`1..50`, default `20`), `offset` (`>=0`, default `0`).
- **Success (`200`):** Paginated envelope of `TopTrackItemDto` (`{ rank, timeRange, isSample, track }`) or `TopArtistItemDto` (`{ rank, timeRange, isSample, artist }`). In demo mode, `isSample: true` (deterministic illustrative rankings, never derived from Spotify or user history).
- **Errors:** `401 UNAUTHORIZED`, `400 VALIDATION_ERROR`, `403 SPOTIFY_SCOPE_MISSING` / `SPOTIFY_FORBIDDEN`, `429`, `502`.

---

### 3.4 Playlists (Session + Owner-Scoped)

#### `GET /playlists` (Session)

- **Query:** `limit` (`1..100`, default `20`), `offset` (`>=0`, default `0`).
- **Success (`200`):** Paginated `PlaylistSummaryDto[]` sorted by `updatedAt DESC, id ASC`.

#### `POST /playlists` (Session + CSRF)

- **Body:** `{ "name": string (trimmed 1..100), "description"?: string | null (trimmed <=500) }`
- **Success (`201 Created`):** `{ "success": true, "data": PlaylistDetailDto }` (`version: 0`, `tracks: []`).
- **Errors:** `400 VALIDATION_ERROR`, `401`, `403 CSRF_INVALID`, `422 PLAYLIST_LIMIT_REACHED` (>100 playlists).

#### `GET /playlists/:id` (Session Owner)

- **Success (`200`):** `{ "success": true, "data": PlaylistDetailDto }`.
- **Errors:** `400 VALIDATION_ERROR` (non-UUID `id`), `401`, `404 PLAYLIST_NOT_FOUND` (missing or foreign owner).

#### `PATCH /playlists/:id` (Session Owner + CSRF)

- **Body:** `{ "name"?: string (1..100), "description"?: string | null (<=500), "version": int >= 0 }` (at least one of `name` or `description` required).
- **Success (`200`):** Updated `PlaylistDetailDto` with `version + 1`.
- **Errors:** `400`, `401`, `403`, `404 PLAYLIST_NOT_FOUND`, `409 VERSION_CONFLICT`.

#### `DELETE /playlists/:id` (Session Owner + CSRF)

- **Query:** optional `version` (`int >= 0`).
- **Success (`204 No Content`).**
- **Errors:** `400`, `401`, `403`, `404 PLAYLIST_NOT_FOUND`, `409 VERSION_CONFLICT` (if `version` supplied and stale).

#### `POST /playlists/:id/tracks` (Session Owner + CSRF)

- **Body:** `{ "source": "demo", "trackId": string, "version": int >= 0 }`
- **Success (`201 Created`):** Updated `PlaylistDetailDto` (`version + 1`, new item appended at end).
- **Errors:** `400 VALIDATION_ERROR` (rejects `source !== "demo"`), `404 PLAYLIST_NOT_FOUND`, `409 VERSION_CONFLICT`, `409 TRACK_ALREADY_IN_PLAYLIST`, `422 INVALID_DEMO_TRACK`, `422 TRACK_LIMIT_REACHED` (200 cap).

#### `DELETE /playlists/:id/tracks/:itemId` (Session Owner + CSRF)

- **Query:** `version` (`int >= 0`, required).
- **Success (`204 No Content`):** Compacts remaining track positions `0..n-1`; returns `X-Playlist-Version: <newVersion>` response header.
- **Errors:** `400`, `401`, `403`, `404 PLAYLIST_NOT_FOUND` (if playlist or `itemId` missing/foreign), `409 VERSION_CONFLICT`.

#### `PATCH /playlists/:id/tracks/reorder` (Session Owner + CSRF)

- **Body:** `{ "itemIds": string[] (UUIDs), "version": int >= 0 }`
- **Success (`200`):** Updated `PlaylistDetailDto` (`version + 1`).
- **Errors:** `400 INVALID_REORDER_PERMUTATION` (missing/extra/duplicate IDs), `404 PLAYLIST_NOT_FOUND`, `409 VERSION_CONFLICT`.

---

### 3.5 Liked Songs, Recently Played & Preferences (Session)

#### `GET /library/liked`

- **Query:** `limit` (`1..100`, default `20`), `offset` (`>=0`, default `0`).
- **Success (`200`):** Paginated `{ id, track: TrackDto, likedAt: string }[]` ordered newest first.

#### `GET /library/liked/demo/:trackId`

- **Success (`200`):** `{ "success": true, "data": { "liked": true } }` (returns `422 INVALID_DEMO_TRACK` if `trackId` not in demo catalog).

#### `PUT /library/liked/demo/:trackId` (Session + CSRF)

- **Success (`200`):** Idempotent like; returns `{ "success": true, "data": { "liked": true, "trackId": "demo-track-001", "likedAt": "..." } }`.
- **Errors:** `401`, `403`, `422 INVALID_DEMO_TRACK`.

#### `DELETE /library/liked/demo/:trackId` (Session + CSRF)

- **Success (`204 No Content`):** Idempotent unlike (succeeds even if not previously liked; validates `trackId` format/existence or safely no-ops for valid demo ID).

#### `GET /history`

- **Query:** `limit` (`1..100`, default `20`), `offset` (`>=0`, default `0`).
- **Success (`200`):** Paginated `DemoHistoryItemDto[]` ordered by `playedAt DESC`.

#### `POST /history` (Session + CSRF)

- **Body:** `{ "demoTrackId": string, "playbackSessionId": string (UUID), "listenedMs": int >= 0 }`
- **Rules:** Validates `demoTrackId` in demo catalog; requires `listenedMs >= min(10_000, track.durationMs)` and `listenedMs <= track.durationMs + 5_000`.
- **Success:** `201 Created` on first write; `200 OK` on idempotent retry with matching `(playbackSessionId, demoTrackId)`. Returns `DemoHistoryItemDto`.
- **Errors:** `400 VALIDATION_ERROR`, `401`, `403`, `409 PLAYBACK_SESSION_CONFLICT` (same `playbackSessionId`, different `demoTrackId`), `422 INVALID_DEMO_TRACK`, `422 THRESHOLD_NOT_MET`.

#### `DELETE /history` (Session + CSRF)

- **Success (`204 No Content`):** Deletes all `demo_history` rows owned by current user.

#### `GET /preferences` & `PATCH /preferences` (Session / Session + CSRF)

- **Body (`PATCH`):** `{ "theme": "LIGHT" | "DARK" | "SYSTEM" }`
- **Success (`200`):** `{ "success": true, "data": { "theme": "DARK", "updatedAt": "..." } }`.

---

## 4. Frontend Mock Adapter Parity Rules (`A05`)

- The dev/test mock adapter in `apps/web` MUST implement this exact envelope, status codes (`400`, `401`, `403`, `404`, `409`, `422`, `429`), `pagination`, and `packages/shared` fixtures.
- Mock mode is strictly for dev/unit/component tests before backend integration; `A23` and `S03` run against the real Express API without silent fallback to mocks.
