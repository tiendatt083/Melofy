# Melofy — Database Design (`v2.0.0`)

**Status:** Approved (`CR-001`, Contract `v2.0.0`)  
**Engine:** PostgreSQL 16 (`@prisma/client`)  
**Owner:** Member B (`apps/api/prisma/schema.prisma`)

---

## 1. Core Architectural Rules

1. **Relational Catalog & Self-Hosted Audio:** Artists, albums, tracks, audio URLs, cover URLs, publication visibility (`PUBLISHED | HIDDEN`), and cumulative `play_count` live in PostgreSQL (`artists`, `albums`, `tracks`) and replace the legacy `v1.0.0` `catalog_source` / `demo_track_id` model.
2. **4-Role RBAC (`Guest`, `USER`, `CREATOR`, `ADMIN`):**
   - `Guest` has no row in `users`; Guest browse/stream access is read-only over `PUBLISHED` catalog items plus session-deduped play tracking via `guest_play_events`.
   - `users.role` stores `'USER' | 'CREATOR' | 'ADMIN'` (`@default(USER)`).
3. **Zero Spotify Tables or Token Encryption:** `AuthProvider` supports `'GOOGLE'` only. No Spotify OAuth tokens or provider link rows exist.
4. **Cascade & Integrity Guarantees:** Foreign keys reference `tracks(id)` with `ON DELETE CASCADE` across `playlist_items`, `liked_tracks`, `playback_history`, and `guest_play_events` so Admin track hard-delete leaves zero orphan records.
5. **Transactional Play Counting:**
   - Authenticated qualifying `POST /history` inserts a `playback_history` row (idempotent on `(user_id, playback_session_id)`) and increments `tracks.play_count` in the same DB transaction (`HTTP 201` increments; idempotent `HTTP 200` does not double-count).
   - Guest `POST /music/tracks/:id/play` inserts a `guest_play_events` row (idempotent on `(track_id, playback_session_id)`) and atomically increments `tracks.play_count` inside the same transaction.

---

## 2. Enum Types

| Enum Name              | Values                            | Notes                                                                       |
| ---------------------- | --------------------------------- | --------------------------------------------------------------------------- |
| `UserRole`             | `USER`, `CREATOR`, `ADMIN`        | Persisted role for authenticated accounts (`Guest` is unauthenticated)      |
| `TrackStatus`          | `PUBLISHED`, `HIDDEN`             | Creator uploads default to `PUBLISHED`; Admin can toggle `HIDDEN` or delete |
| `CreatorRequestStatus` | `PENDING`, `APPROVED`, `REJECTED` | User upgrade request workflow reviewed by `ADMIN`                           |
| `AuthProvider`         | `GOOGLE`                          | Single external OAuth provider (`SPOTIFY` removed in `v2.0.0`)              |
| `OAuthIntent`          | `LOGIN`                           | Single OAuth intent                                                         |
| `ThemeMode`            | `LIGHT`, `DARK`, `SYSTEM`         | Stored user UI preference                                                   |

---

## 3. Entity-Relationship Overview

```mermaid
erDiagram
    users ||--o{ oauth_accounts : owns
    users ||--o{ sessions : has
    users ||--o| user_preferences : configures
    users ||--o{ creator_requests : submits
    users ||--o{ artists : "owns (creator)"
    users ||--o{ albums : "owns (creator)"
    users ||--o{ tracks : "owns (creator)"
    users ||--o{ playlists : owns
    users ||--o{ liked_tracks : likes
    users ||--o{ playback_history : listens

    artists ||--o{ album_artists : credits
    albums ||--o{ album_artists : credits
    albums ||--o{ tracks : contains
    tracks ||--o{ track_artists : credits
    artists ||--o{ track_artists : performs

    playlists ||--o{ playlist_items : holds
    tracks ||--o{ playlist_items : referenced_by
    tracks ||--o{ liked_tracks : liked_in
    tracks ||--o{ playback_history : logged_in
    tracks ||--o{ guest_play_events : counted_in
```

---

## 4. Tables & Constraints

### 4.1 Identity, Sessions & Preferences

| Table                | Key Columns                                                                                                                                                                                                        | Constraints & Indexes                                                     |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------- |
| `users`              | `id` (UUID PK), `display_name`, `avatar_url?`, `role` (`UserRole`, default `USER`), `created_at`, `updated_at`                                                                                                     | Index on `role`                                                           |
| `oauth_accounts`     | `id` (UUID PK), `user_id` (FK -> `users.id` CASCADE), `provider` (`AuthProvider`), `provider_user_id`, `email?`, `created_at`                                                                                      | `UNIQUE(provider, provider_user_id)`, `UNIQUE(user_id, provider)`         |
| `sessions`           | `id` (UUID PK), `user_id` (FK -> `users.id` CASCADE), `token_hash` (SHA-256 hex), `csrf_secret`, `last_authenticated_at`, `expires_at`, `revoked_at?`, `created_at`                                                | `UNIQUE(token_hash)`, index `(user_id, revoked_at)`, index `(expires_at)` |
| `oauth_transactions` | `id` (UUID PK), `provider` (`AuthProvider`), `intent` (`OAuthIntent`), `user_id?` (FK -> `users.id` CASCADE), `state_hash`, `nonce_hash`, `code_verifier`, `return_to`, `expires_at`, `consumed_at?`, `created_at` | `UNIQUE(state_hash)`, index `(expires_at)`                                |
| `user_preferences`   | `user_id` (UUID PK, FK -> `users.id` CASCADE), `theme` (`ThemeMode`, default `SYSTEM`), `updated_at`                                                                                                               | 1:1 with `users`                                                          |

### 4.2 Creator Upgrade Requests (`creator_requests`)

| Column                      | Type & Nullable                 | Constraints / Purpose                   |
| --------------------------- | ------------------------------- | --------------------------------------- |
| `id`                        | `UUID` PK                       | Request identifier                      |
| `user_id`                   | `UUID` NOT NULL                 | FK -> `users.id` (`ON DELETE CASCADE`)  |
| `stage_name`                | `VARCHAR(80)` NOT NULL          | Requested Creator artist/stage name     |
| `bio`                       | `VARCHAR(500)` NOT NULL         | Short artist bio / musical focus        |
| `portfolio_url`             | `TEXT` NULL                     | Optional `https://` portfolio link      |
| `status`                    | `CreatorRequestStatus` NOT NULL | Default `PENDING`                       |
| `reviewed_by_user_id`       | `UUID` NULL                     | FK -> `users.id` (`ON DELETE SET NULL`) |
| `review_note`               | `VARCHAR(300)` NULL             | Optional Admin approval/rejection note  |
| `reviewed_at`               | `TIMESTAMPTZ` NULL              | Timestamp when Admin resolved request   |
| `created_at` / `updated_at` | `TIMESTAMPTZ` NOT NULL          | Audit timestamps                        |

- **Constraint / Rule:** A user may have at most one active `PENDING` request (enforced via partial unique index `WHERE status = 'PENDING'` or transactional check returning `409 CREATOR_REQUEST_EXISTS`).
- Approving a `PENDING` request updates `creator_requests.status = 'APPROVED'` AND promotes `users.role = 'CREATOR'` inside one transaction.

### 4.3 Music Catalog & Self-Hosted Media

| Table           | Key Columns                                                                                                                                                                                                                                                                                                                      | Constraints & Indexes                                                                                                                                             |
| --------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `artists`       | `id` (`VARCHAR(64)` PK / UUID or seed ID), `name`, `bio?`, `cover_url?`, `owner_user_id?` (FK -> `users.id` SET NULL), `created_at`, `updated_at`                                                                                                                                                                                | Index on `(owner_user_id)`, trigram/case-insensitive search index on `name`                                                                                       |
| `albums`        | `id` (`VARCHAR(64)` PK), `title`, `cover_url?`, `release_date?`, `owner_user_id?` (FK -> `users.id` SET NULL), `created_at`, `updated_at`                                                                                                                                                                                        | Index on `(owner_user_id)`, search index on `title`                                                                                                               |
| `album_artists` | `album_id` (FK -> `albums.id` CASCADE), `artist_id` (FK -> `artists.id` CASCADE), `position` (`INT`)                                                                                                                                                                                                                             | Composite PK `(album_id, artist_id)`                                                                                                                              |
| `tracks`        | `id` (`VARCHAR(64)` PK), `title`, `album_id` (FK -> `albums.id` CASCADE), `track_number` (`INT`), `duration_ms` (`INT`), `audio_url` (`TEXT`), `cover_url?` (`TEXT`), `play_count` (`INT`, default `0`), `status` (`TrackStatus`, default `PUBLISHED`), `owner_user_id?` (FK -> `users.id` SET NULL), `created_at`, `updated_at` | Index `(album_id, track_number)`, index `(status, play_count DESC)`, index `(owner_user_id)`, `CHECK (duration_ms > 0 AND play_count >= 0 AND track_number >= 1)` |
| `track_artists` | `track_id` (FK -> `tracks.id` CASCADE), `artist_id` (FK -> `artists.id` CASCADE), `position` (`INT`)                                                                                                                                                                                                                             | Composite PK `(track_id, artist_id)`                                                                                                                              |

### 4.4 User Library, Playlists & Play Tracking

| Table               | Key Columns                                                                                                                                                    | Constraints & Indexes                                                                                         |
| ------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| `playlists`         | `id` (UUID PK), `user_id` (FK -> `users.id` CASCADE), `name`, `description?`, `version` (`INT`, default `0`), `created_at`, `updated_at`                       | Index `(user_id, updated_at DESC)`                                                                            |
| `playlist_items`    | `id` (UUID PK), `playlist_id` (FK -> `playlists.id` CASCADE), `track_id` (FK -> `tracks.id` CASCADE), `position` (`INT`), `added_at`                           | `UNIQUE(playlist_id, track_id)`, `UNIQUE(playlist_id, position)`                                              |
| `liked_tracks`      | `id` (UUID PK), `user_id` (FK -> `users.id` CASCADE), `track_id` (FK -> `tracks.id` CASCADE), `liked_at`                                                       | `UNIQUE(user_id, track_id)`, index `(user_id, liked_at DESC)`                                                 |
| `playback_history`  | `id` (UUID PK), `user_id` (FK -> `users.id` CASCADE), `track_id` (FK -> `tracks.id` CASCADE), `playback_session_id` (UUID), `listened_ms` (`INT`), `played_at` | `UNIQUE(user_id, playback_session_id)`, index `(user_id, played_at DESC)`, index `(track_id, played_at DESC)` |
| `guest_play_events` | `id` (UUID PK), `track_id` (FK -> `tracks.id` CASCADE), `playback_session_id` (UUID), `ip_hash` (`VARCHAR(64)`), `created_at`                                  | `UNIQUE(track_id, playback_session_id)`, index `(track_id, created_at DESC)`                                  |

---

## 5. Time-Range Top Rankings Query (`GET /music/top/:type`)

- Only `status = 'PUBLISHED'` tracks are eligible in public Top Tracks and Top Artists rankings.
- `long_term` ranks tracks by `tracks.play_count` (and artists by `SUM(tracks.play_count)` across their `PUBLISHED` tracks).
- `short_term` (last 7 days) and `medium_term` (last 30 days) aggregate plays across `playback_history` + `guest_play_events` within the window, falling back gracefully with deterministic tie-breakers (`play_count DESC`, `title ASC`).

---

## 6. Seeding & Retention

- `apps/api/prisma/seed.ts` idempotently seeds the canonical 6 artists, 8 albums, and 28 tracks (`PUBLISHED`, deterministic `play_count`, relative `/api/v1/media/seed/*.mp3` audio URLs, and `/assets/covers/melofy-0*.svg` covers) plus optional local dev Creator/Admin accounts when explicitly configured.
- `playback_history` and `guest_play_events` respect the 90-day retention window (`MELOFY_LIMITS.HISTORY_RETENTION_DAYS`); `tracks.play_count` persists cumulative plays cleanly across retention prunes.
