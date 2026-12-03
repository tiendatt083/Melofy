# Melofy — Database Design (`v1.0.0`)

> **Task:** S01 — Freeze API contract and data model  
> **Engine:** PostgreSQL (16+ / Neon Serverless) via Prisma ORM  
> **Conventions:** UUID v4 primary keys, UTC `timestamptz` timestamps, `snake_case` table/column names mapped to `camelCase` in Prisma/TypeScript.

---

## 1. Design Principles & Data Integrity Rules

1. **Demo-Only Persistence:** User-owned library tables (`playlists`, `playlist_tracks`, `liked_songs`, `demo_history`) store **only** `DEMO` track references (`demo-track-001`..`demo-track-028`). Spotify metadata is **never** persisted to PostgreSQL.
2. **Defense-in-Depth Constraints:** Uniqueness, foreign keys with `ON DELETE CASCADE`, and `CHECK` constraints (`source = 'DEMO'`, `position >= 0`, `listened_ms >= 0`, `version >= 0`) are enforced in SQL migrations, not solely in application code.
3. **No SQL Foreign Key to JSON Fixtures:** `track_ref` / `demo_track_id` are validated in the service layer against the canonical catalog in `packages/shared`.
4. **Row-Level Ownership:** Every repository query for user-owned resources filters explicitly by `user_id` (or `playlist.user_id`), returning `404` for foreign IDs to avoid existence leaks.
5. **Account Deletion Cascade:** Deleting a `users` row cascades atomically to all 8 dependent tables, followed by cookie clear.

---

## 2. Entity-Relationship Diagram

```mermaid
erDiagram
    users ||--o{ oauth_accounts : "has"
    users ||--o{ sessions : "owns"
    users ||--o{ oauth_transactions : "initiates (optional)"
    users ||--o| user_preferences : "configures"
    users ||--o{ playlists : "owns"
    users ||--o{ liked_songs : "likes"
    users ||--o{ demo_history : "logs"
    playlists ||--o{ playlist_tracks : "contains"

    users {
        uuid id PK
        varchar_100 display_name
        text avatar_url "nullable"
        timestamptz created_at
        timestamptz updated_at
    }
    oauth_accounts {
        uuid id PK
        uuid user_id FK
        auth_provider provider "GOOGLE | SPOTIFY"
        varchar_255 provider_user_id
        text access_token_encrypted "nullable"
        text refresh_token_encrypted "nullable"
        timestamptz expires_at "nullable"
        text scopes "nullable"
        timestamptz created_at
        timestamptz updated_at
    }
    sessions {
        uuid id PK
        uuid user_id FK
        char_64 token_hash UK
        timestamptz last_authenticated_at
        timestamptz expires_at
        timestamptz revoked_at "nullable"
        timestamptz created_at
    }
    oauth_transactions {
        uuid id PK
        char_64 state_hash UK
        auth_provider provider
        oauth_intent intent "LOGIN | LINK"
        uuid user_id FK "nullable"
        text code_verifier_encrypted
        text nonce "nullable"
        varchar_256 return_to
        char_64 browser_binding_hash
        timestamptz expires_at
        timestamptz consumed_at "nullable"
        timestamptz created_at
    }
    user_preferences {
        uuid user_id PK_FK
        theme_mode theme "LIGHT | DARK | SYSTEM"
        timestamptz updated_at
    }
    playlists {
        uuid id PK
        uuid user_id FK
        varchar_100 name
        varchar_500 description "nullable"
        int version "default 0"
        timestamptz created_at
        timestamptz updated_at
    }
    playlist_tracks {
        uuid id PK
        uuid playlist_id FK
        catalog_source source "DEMO"
        varchar_64 track_ref
        int position ">= 0"
        timestamptz added_at
    }
    liked_songs {
        uuid id PK
        uuid user_id FK
        catalog_source source "DEMO"
        varchar_64 track_ref
        timestamptz created_at
    }
    demo_history {
        uuid id PK
        uuid user_id FK
        varchar_64 demo_track_id
        uuid playback_session_id
        timestamptz played_at
        int listened_ms ">= 0"
    }
```

---

## 3. PostgreSQL Enums

| SQL Enum         | Values                          | Notes                                                       |
| ---------------- | ------------------------------- | ----------------------------------------------------------- |
| `auth_provider`  | `'GOOGLE'`, `'SPOTIFY'`         | Distinct identity providers; no auto-merge by email.        |
| `oauth_intent`   | `'LOGIN'`, `'LINK'`             | `LINK` requires non-null `user_id` bound to active session. |
| `theme_mode`     | `'LIGHT'`, `'DARK'`, `'SYSTEM'` | Default `'SYSTEM'`.                                         |
| `catalog_source` | `'DEMO'`                        | Enforces demo-only persistence at DB enum + CHECK level.    |

---

## 4. Table Definitions, Constraints & Indexes

### 4.1 `users`

| Column         | Type             | Constraints / Default                   |
| -------------- | ---------------- | --------------------------------------- |
| `id`           | `UUID`           | `PRIMARY KEY DEFAULT gen_random_uuid()` |
| `display_name` | `VARCHAR(100)`   | `NOT NULL`                              |
| `avatar_url`   | `TEXT`           | `NULL` (HTTPS URL validated or null)    |
| `created_at`   | `TIMESTAMPTZ(3)` | `NOT NULL DEFAULT now()`                |
| `updated_at`   | `TIMESTAMPTZ(3)` | `NOT NULL`                              |

### 4.2 `oauth_accounts`

| Column                    | Type             | Constraints / Default                                        |
| ------------------------- | ---------------- | ------------------------------------------------------------ |
| `id`                      | `UUID`           | `PRIMARY KEY DEFAULT gen_random_uuid()`                      |
| `user_id`                 | `UUID`           | `NOT NULL REFERENCES users(id) ON DELETE CASCADE`            |
| `provider`                | `auth_provider`  | `NOT NULL`                                                   |
| `provider_user_id`        | `VARCHAR(255)`   | `NOT NULL`                                                   |
| `access_token_encrypted`  | `TEXT`           | `NULL` (AES-256-GCM envelope for Spotify; `NULL` for Google) |
| `refresh_token_encrypted` | `TEXT`           | `NULL` (AES-256-GCM envelope for Spotify; `NULL` for Google) |
| `expires_at`              | `TIMESTAMPTZ(3)` | `NULL`                                                       |
| `scopes`                  | `TEXT`           | `NULL` (space-delimited granted scopes)                      |
| `created_at`              | `TIMESTAMPTZ(3)` | `NOT NULL DEFAULT now()`                                     |
| `updated_at`              | `TIMESTAMPTZ(3)` | `NOT NULL`                                                   |

- **Constraints:** `UNIQUE (provider, provider_user_id)`, `UNIQUE (user_id, provider)`.
- **Index:** `idx_oauth_accounts_user_id` on `(user_id)`.

### 4.3 `sessions`

| Column                  | Type             | Constraints / Default                                                       |
| ----------------------- | ---------------- | --------------------------------------------------------------------------- |
| `id`                    | `UUID`           | `PRIMARY KEY DEFAULT gen_random_uuid()`                                     |
| `user_id`               | `UUID`           | `NOT NULL REFERENCES users(id) ON DELETE CASCADE`                           |
| `token_hash`            | `CHAR(64)`       | `NOT NULL UNIQUE` (SHA-256 hex of 256-bit opaque token)                     |
| `last_authenticated_at` | `TIMESTAMPTZ(3)` | `NOT NULL DEFAULT now()` (checked for 15-min re-auth on `DELETE /users/me`) |
| `expires_at`            | `TIMESTAMPTZ(3)` | `NOT NULL` (default +7 days)                                                |
| `revoked_at`            | `TIMESTAMPTZ(3)` | `NULL`                                                                      |
| `created_at`            | `TIMESTAMPTZ(3)` | `NOT NULL DEFAULT now()`                                                    |

- **Indexes:** `idx_sessions_user_id` on `(user_id)`, `idx_sessions_expires_at` on `(expires_at)`.

### 4.4 `oauth_transactions`

| Column                    | Type             | Constraints / Default                                    |
| ------------------------- | ---------------- | -------------------------------------------------------- |
| `id`                      | `UUID`           | `PRIMARY KEY DEFAULT gen_random_uuid()`                  |
| `state_hash`              | `CHAR(64)`       | `NOT NULL UNIQUE` (SHA-256 of cryptographic `state`)     |
| `provider`                | `auth_provider`  | `NOT NULL`                                               |
| `intent`                  | `oauth_intent`   | `NOT NULL`                                               |
| `user_id`                 | `UUID`           | `NULL REFERENCES users(id) ON DELETE CASCADE`            |
| `code_verifier_encrypted` | `TEXT`           | `NOT NULL` (AES-256-GCM encrypted PKCE verifier)         |
| `nonce`                   | `VARCHAR(128)`   | `NULL` (required for Google OIDC)                        |
| `return_to`               | `VARCHAR(256)`   | `NOT NULL DEFAULT '/'`                                   |
| `browser_binding_hash`    | `CHAR(64)`       | `NOT NULL` (hash of HttpOnly short-lived binding cookie) |
| `expires_at`              | `TIMESTAMPTZ(3)` | `NOT NULL` (TTL 10 minutes)                              |
| `consumed_at`             | `TIMESTAMPTZ(3)` | `NULL`                                                   |
| `created_at`              | `TIMESTAMPTZ(3)` | `NOT NULL DEFAULT now()`                                 |

- **CHECK Constraint:** `(intent = 'LOGIN' AND user_id IS NULL) OR (intent = 'LINK' AND user_id IS NOT NULL)`.
- **Index:** `idx_oauth_transactions_expires_at` on `(expires_at)`.

### 4.5 `user_preferences`

| Column       | Type             | Constraints / Default                                |
| ------------ | ---------------- | ---------------------------------------------------- |
| `user_id`    | `UUID`           | `PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE` |
| `theme`      | `theme_mode`     | `NOT NULL DEFAULT 'SYSTEM'`                          |
| `updated_at` | `TIMESTAMPTZ(3)` | `NOT NULL`                                           |

### 4.6 `playlists`

| Column        | Type             | Constraints / Default                             |
| ------------- | ---------------- | ------------------------------------------------- |
| `id`          | `UUID`           | `PRIMARY KEY DEFAULT gen_random_uuid()`           |
| `user_id`     | `UUID`           | `NOT NULL REFERENCES users(id) ON DELETE CASCADE` |
| `name`        | `VARCHAR(100)`   | `NOT NULL`                                        |
| `description` | `VARCHAR(500)`   | `NULL`                                            |
| `version`     | `INTEGER`        | `NOT NULL DEFAULT 0`                              |
| `created_at`  | `TIMESTAMPTZ(3)` | `NOT NULL DEFAULT now()`                          |
| `updated_at`  | `TIMESTAMPTZ(3)` | `NOT NULL`                                        |

- **CHECK Constraints:** `char_length(btrim(name)) BETWEEN 1 AND 100`, `version >= 0`.
- **Index:** `idx_playlists_user_updated` on `(user_id, updated_at DESC)`.
- **App Cap:** Max **100 playlists per user**, enforced inside a transaction.

### 4.7 `playlist_tracks`

| Column        | Type             | Constraints / Default                                 |
| ------------- | ---------------- | ----------------------------------------------------- |
| `id`          | `UUID`           | `PRIMARY KEY DEFAULT gen_random_uuid()`               |
| `playlist_id` | `UUID`           | `NOT NULL REFERENCES playlists(id) ON DELETE CASCADE` |
| `source`      | `catalog_source` | `NOT NULL DEFAULT 'DEMO'`                             |
| `track_ref`   | `VARCHAR(64)`    | `NOT NULL`                                            |
| `position`    | `INTEGER`        | `NOT NULL`                                            |
| `added_at`    | `TIMESTAMPTZ(3)` | `NOT NULL DEFAULT now()`                              |

- **Constraints:** `UNIQUE (playlist_id, track_ref)`, `UNIQUE (playlist_id, position)`.
- **CHECK Constraints:** `source = 'DEMO'`, `position >= 0` (note: during reorder transaction only, temporary negative positions or deferred constraint? **Decision:** Use PostgreSQL `DEFERRABLE INITIALLY IMMEDIATE` with `SET CONSTRAINTS ... DEFERRED` OR shift via negative temporary offset ONLY if `position >= 0` allows it — wait: if SQL has `CHECK (position >= 0)`, negative offsets would violate `CHECK (position >= 0)`! Therefore, use **positive high offset** `+ 1_000_000` (`position = 1_000_000 + newIndex`, then `position = position - 1_000_000`) inside the transaction! That keeps `CHECK (position >= 0)` always satisfied even mid-transaction!).
- **App Cap:** Max **200 tracks per playlist**.

### 4.8 `liked_songs`

| Column       | Type             | Constraints / Default                             |
| ------------ | ---------------- | ------------------------------------------------- |
| `id`         | `UUID`           | `PRIMARY KEY DEFAULT gen_random_uuid()`           |
| `user_id`    | `UUID`           | `NOT NULL REFERENCES users(id) ON DELETE CASCADE` |
| `source`     | `catalog_source` | `NOT NULL DEFAULT 'DEMO'`                         |
| `track_ref`  | `VARCHAR(64)`    | `NOT NULL`                                        |
| `created_at` | `TIMESTAMPTZ(3)` | `NOT NULL DEFAULT now()`                          |

- **Constraints:** `UNIQUE (user_id, track_ref)`.
- **CHECK Constraint:** `source = 'DEMO'`.
- **Index:** `idx_liked_songs_user_created` on `(user_id, created_at DESC)`.

### 4.9 `demo_history`

| Column                | Type             | Constraints / Default                             |
| --------------------- | ---------------- | ------------------------------------------------- |
| `id`                  | `UUID`           | `PRIMARY KEY DEFAULT gen_random_uuid()`           |
| `user_id`             | `UUID`           | `NOT NULL REFERENCES users(id) ON DELETE CASCADE` |
| `demo_track_id`       | `VARCHAR(64)`    | `NOT NULL`                                        |
| `playback_session_id` | `UUID`           | `NOT NULL`                                        |
| `played_at`           | `TIMESTAMPTZ(3)` | `NOT NULL DEFAULT now()`                          |
| `listened_ms`         | `INTEGER`        | `NOT NULL`                                        |

- **Constraints:** `UNIQUE (user_id, playback_session_id)`.
- **CHECK Constraint:** `listened_ms >= 0`.
- **Index:** `idx_demo_history_user_played` on `(user_id, played_at DESC)`.
- **Retention Policy:** Default **90 days** (`played_at < now() - interval '90 days'` eligible for scheduled/explicit cleanup; no automatic background timer inside serverless request handlers).

---

## 5. Transaction & Concurrency Recipes (B02–B16)

1. **Playlist Reorder (`PATCH /playlists/:id/tracks/reorder`):**
   - Begin `prisma.$transaction`.
   - `UPDATE playlists SET version = version + 1, updated_at = now() WHERE id = $1 AND user_id = $2 AND version = $3 RETURNING id`. If 0 rows affected: verify whether playlist exists for `user_id` (`409 VERSION_CONFLICT` if exists, `404 PLAYLIST_NOT_FOUND` if missing/foreign).
   - Fetch current `playlist_tracks` IDs; assert `itemIds` is an exact permutation (same length, no duplicates, exact set match; else throw `400 INVALID_REORDER_PERMUTATION` and rollback).
   - Phase 1: move positions to `1_000_000 + newIndex` (satisfies `position >= 0` and avoids `UNIQUE(playlist_id, position)` collisions).
   - Phase 2: update positions to `newIndex` (`0..n-1`).
2. **Playlist Track Remove (`DELETE /playlists/:id/tracks/:itemId?version=`):**
   - Transactional optimistic lock on `playlists(id, user_id, version)` -> delete item -> compact remaining `position` values `0..n-1` via the same `+ 1_000_000` shift if needed.
3. **Add Playlist Track (`POST /playlists/:id/tracks`):**
   - Validate `trackId` in demo catalog, check current count `< 200` (`422 PLAYLIST_LIMIT_REACHED`), bump `playlists.version` atomically with `WHERE version = $expected`, insert at `position = count`, catch unique `(playlist_id, track_ref)` -> `409 TRACK_ALREADY_IN_PLAYLIST`.
4. **History Idempotent Insert (`POST /history`):**
   - Validate `demoTrackId` and `listenedMs >= min(10_000, durationMs)`.
   - Look up `(user_id, playback_session_id)`; if absent, insert (`201`); on `P2002` race or existing row, verify `existing.demo_track_id === demoTrackId` -> `200`, else `409 PLAYBACK_SESSION_CONFLICT`.
