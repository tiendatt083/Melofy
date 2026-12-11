# Track recommendations: task specs (S05, B23, A25)

- **Status:** `S05`, `B23` and `A25` are DONE on branch `minh_recommendations`, awaiting A review. The
  evidence is in `docs/tasks/S05.md`, `B23.md` and `A25.md`.
- **Goal:** Add "Recommended for you" and "Similar tracks" features. They run on CPU inside the existing
  API, using plain SQL on PostgreSQL. No GPU, no external API, no new npm dependency, no schema migration.
- **Method:** item-based collaborative filtering on implicit feedback (likes, playlist adds and
  signed-in playback history). When there is too little data, it falls back to the same album, then the
  same artist, then the most popular tracks.
- **Data source:** only Melofy's own DB records. This does not conflict with
  `implementation-plan.md` §2, which bans recommendations derived from Spotify data.
- **Honesty rule (AGENTS.md):** the UI calls these "recommendations based on listening activity". It
  never claims "AI that understands your taste". Every item carries the real `reason` it was picked.

Order: `S05` → `B23` → `A25`. `B23` and `A25` can run in parallel once `S05` is merged, because `A25`
builds against the frozen contract.

---

## Algorithm (shared reference for B23)

### Signal weight per (user, track)

```
w(u, t) = 3 · liked(u, t)                       -- liked_tracks
        + 2 · inAnyPlaylistOf(u, t)             -- playlist_items ⨝ playlists.user_id
        + LEAST(plays(u, t), 3)                 -- playback_history rows (already threshold-filtered)
```

- Plays are capped at 3, so that one user replaying one track cannot dominate the score.
- Guest plays (`guest_play_events`) are **excluded**. Each Guest session is one play of one track, so it
  has no user identity to pair with other tracks.

### Item–item similarity (cosine)

```
sim(i, j) = Σ_u w(u,i)·w(u,j) / ( √Σ_u w(u,i)² · √Σ_u w(u,j)² )
```

- A pair only counts when `COUNT(DISTINCT u) >= MIN_CO_USERS` (default **2**). This is a **privacy
  guard**: the public `/similar` endpoint must not reveal what one single user listened to. It also
  reduces noise.
- Only `PUBLISHED` tracks are returned. `HIDDEN` tracks are never a result.

### Reference SQL (`/similar`, seed track `$1`)

```sql
WITH s AS (
  SELECT user_id, track_id, 3 AS w FROM liked_tracks
  UNION ALL
  SELECT DISTINCT p.user_id, pi.track_id, 2 FROM playlist_items pi
    JOIN playlists p ON p.id = pi.playlist_id
  UNION ALL
  SELECT user_id, track_id, LEAST(COUNT(*), 3) FROM playback_history GROUP BY user_id, track_id
), ut AS (
  SELECT user_id, track_id, SUM(w)::float8 AS w FROM s GROUP BY user_id, track_id
), norm AS (
  SELECT track_id, SQRT(SUM(w * w)) AS n FROM ut GROUP BY track_id
)
SELECT b.track_id,
       SUM(a.w * b.w) / (na.n * nb.n) AS score
FROM ut a
JOIN ut b      ON b.user_id = a.user_id AND b.track_id <> a.track_id
JOIN norm na   ON na.track_id = a.track_id
JOIN norm nb   ON nb.track_id = b.track_id
JOIN tracks t  ON t.id = b.track_id AND t.status = 'PUBLISHED'
WHERE a.track_id = $1
GROUP BY b.track_id, na.n, nb.n
HAVING COUNT(DISTINCT a.user_id) >= $2          -- MIN_CO_USERS
ORDER BY score DESC, b.track_id ASC
LIMIT $3;
```

- Write it with `Prisma.sql` / `$queryRaw` tagged templates, the same as `top.service.ts`. Never use
  string concatenation.
- **Scaling limit:** this is computed on every request, which is fine up to roughly 10⁵ interaction rows.
  Upgrade path when needed: a `track_similarity` materialized view refreshed by a scheduled job. Leave a
  `ponytail:` comment in the code that says this.

### "For you" (signed-in user `u`)

```
score(j) = Σ_{i ∈ seeds(u)} w(u, i) · sim(i, j)  /  Σ_{i ∈ seeds(u)} w(u, i)
```

- Dividing by the total seed weight makes `score` a weighted mean of cosine values, so it stays in
  `0–1` like the `/similar` score.

- `seeds(u)` = the user's top `MAX_SEEDS` (default 50) tracks by `w(u, i)`.
- Excluded everywhere in `for-you`: tracks `u` already liked, tracks in any of `u`'s playlists, and
  tracks `u` played in the last `RECENT_EXCLUDE_DAYS` (default 7). The list may come back shorter than
  `limit` rather than repeat the user's own tracks.
- A `co_listened` candidate needs `MIN_CO_USERS` distinct users **other than `u`**, so `for-you` never
  reveals what one other person listened to.

### Fallback chain (fills up to `limit`, dedupes, never returns the seed track itself)

| Endpoint  | 1st           | 2nd                                                                           | 3rd                               | 4th                           |
| --------- | ------------- | ----------------------------------------------------------------------------- | --------------------------------- | ----------------------------- |
| `similar` | `co_listened` | `same_album` (`trackNumber ASC`)                                              | `same_artist` (`play_count DESC`) | `popular` (`play_count DESC`) |
| `for-you` | `co_listened` | `same_artist` (artists of every track `u` has a signal on, `play_count DESC`) | `popular` (`play_count DESC`)     | none                          |

An earlier draft had a 4th `for-you` step, "popular with no exclusion". It was dropped in `B23`
because it only ever re-recommended the user's own liked tracks.

A user with no signal at all receives only `popular` items. That is correct behaviour, not an error.

---

## S05 — Recommendations contract

- **Role:** A + B (B is the designated writer for `packages/shared/**` and `docs/openapi.yaml`; A reviews)
- **Prerequisites:** `S02B`, `B22`
- **Scope:** `packages/shared/src/types/enums.ts`, `packages/shared/src/types/dtos.ts`,
  `packages/shared/src/schemas/contracts.ts`, `packages/shared/src/constants/limits.ts`,
  `packages/shared/tests/contract.test.ts`, `docs/api-specification.md`, `docs/openapi.yaml`,
  `docs/team-decisions.md` (record the CR), `docs/tasks/S05.md`

### Contract additions (minor version bump, additive only)

```ts
// enums.ts
export const RECOMMENDATION_REASONS = ['co_listened', 'same_album', 'same_artist', 'popular'] as const;
export type RecommendationReason = (typeof RECOMMENDATION_REASONS)[number];

// limits.ts (inside MELOFY_LIMITS)
RECOMMENDATIONS_DEFAULT_LIMIT: 10,
RECOMMENDATIONS_MAX_LIMIT: 20,

// dtos.ts
export interface RecommendedTrackItemDto {
  track: TrackDto;
  reason: RecommendationReason;
  /** 0–1 cosine score for `co_listened`; 0 for fallback reasons. Ordering hint only, not a %. */
  score: number;
}

// contracts.ts
export const RecommendationReasonSchema = z.enum(RECOMMENDATION_REASONS);
export const RecommendationsQuerySchema = z.object({
  limit: z.coerce.number().int().min(1)
    .max(MELOFY_LIMITS.RECOMMENDATIONS_MAX_LIMIT)
    .default(MELOFY_LIMITS.RECOMMENDATIONS_DEFAULT_LIMIT),
});
```

### Endpoints

| Method & Path                   | Auth / Role                    | Response                                | Errors                                                                |
| ------------------------------- | ------------------------------ | --------------------------------------- | --------------------------------------------------------------------- |
| `GET /music/tracks/:id/similar` | Public (rate-limited, 120/min) | `ApiSuccess<RecommendedTrackItemDto[]>` | `404 TRACK_NOT_FOUND` (missing or `HIDDEN`), `400` bad `limit`, `429` |
| `GET /recommendations/for-you`  | `USER+` (session cookie)       | `ApiSuccess<RecommendedTrackItemDto[]>` | `401` no session, `400` bad `limit`                                   |

- Both endpoints are read-only `GET`s, so they need no CSRF.
- `for-you` sends `Cache-Control: no-store` (the existing `noStore` middleware).
- Both return a plain array, without pagination. A recommendation list has no stable "page 2".

### Done when

- The shared package builds, and the typecheck and the tests pass. The new Zod schemas have tests:
  default limit, max limit, rejected `0`/`21`, and reason enum.
- `openapi.yaml` and `api-specification.md` describe both endpoints, and the CR is recorded in
  `team-decisions.md`.
- No `apps/**` file changes in this task.

---

## B23 — Recommendations backend

- **Role:** B — Backend engineer
- **Prerequisites:** `S05`
- **Scope:** `apps/api/src/features/recommendations/**` (new: `recommendations.service.ts`,
  `recommendations.routes.ts`), `apps/api/src/features/music/music.routes.ts` (add the `/similar`
  route), `apps/api/src/app.ts` (mount `/api/v1/recommendations`), `apps/api/prisma/seed.ts`
  (dev-only demo listening data, see below), `apps/api/tests/**`, `docs/tasks/B23.md`

### Requirements

- Implement the algorithm and the fallback chain above.
  - Reuse `findTracksInOrder` (from `catalog.repository.ts`) to hydrate DTOs.
  - Reuse `rateLimit` and `requireSession` from the existing middleware.
- Put the tunables as named constants at the top of the service: `MIN_CO_USERS = 2`, `MAX_SEEDS = 50`,
  `RECENT_EXCLUDE_DAYS = 7`, `PLAY_WEIGHT_CAP = 3`.
- `/similar` on a missing or `HIDDEN` track returns `404 TRACK_NOT_FOUND`, the same for every role.
  There is deliberately no owner exception.
- Validate `limit` with `RecommendationsQuerySchema`. A database outage returns the existing
  `databaseUnavailable()` error.
- **Seed:** add demo users plus likes, playlists and history so that `co_listened` appears in local
  demos.
  - Only when it is not production (`NODE_ENV !== 'production'`).
  - Clearly mark the data as demo data (for example, a `demo-listener-*` email prefix).
  - Never run it against production.

### Tests (Vitest + disposable PostgreSQL)

- Two users both like A and B gives `similar(A)` → B with `reason: 'co_listened'` and `score > 0`.
- Only **one** user co-listened gives no `co_listened` item (the privacy guard). The result comes from the
  fallback reasons instead.
- `HIDDEN` tracks never appear. `/similar` on a `HIDDEN` seed returns `404`.
- The seed track is never in its own result, and the result has no duplicates.
- `limit` is respected. `limit=0` and `limit=21` return `400 VALIDATION_ERROR`.
- A user with no signal gets only `popular` items. Already-liked tracks are excluded from `for-you`.
- `for-you` without a session returns `401`. `/similar` returns `429` after the rate limit.
- An integration test drives the real routes with supertest, the same way the existing music tests do.

### Done when

- `npm run lint`, `typecheck`, `test` and `build -w @melofy/api` all pass, and the actual output is
  recorded in `docs/tasks/B23.md`.
- A manual `curl` against the seeded DB shows at least one `co_listened` item.

---

## A25 — Recommendations UI

- **Role:** A — Frontend engineer
- **Prerequisites:** `S05` (A25 can build on the contract before `B23` merges, but the final browser
  check needs `B23`)
- **Scope:** `apps/web/src/features/recommendations/**` (new: `services/recommendationsApi.ts`,
  hooks, components), `apps/web/src/features/home/pages/HomePage.tsx`,
  `apps/web/src/features/queue/pages/QueuePage.tsx`, `apps/web/tests/**`, `docs/tasks/A25.md`

### Requirements

- **Home → "Recommended for you":** a list of tracks, using the same `TrackRow` list as "Fresh picks".
  - Rendered only for a signed-in `USER+`.
  - Guests see nothing, and get no locked teaser and no dead button.
- **Queue page → "Similar tracks":** shown when a track is playing. It reloads when the current
  track changes. Each item has a working play action and a working add-to-queue action that go through
  the existing player reducer actions.
- **Reason label on every item.** Map the reason in the UI, and never show `score` as a percentage:
  - `co_listened` → "Listeners also played"
  - `same_album` → "From the same album"
  - `same_artist` → "More from this artist"
  - `popular` → "Popular on Melofy"
- **States:**
  - Loading shows a skeleton.
  - An error shows an inline message with a Retry button that actually refetches.
  - An empty array hides the section.
  - A `401` on `for-you` hides the section silently. This covers an expired session.
- Use Axios through the existing API client and the existing `TrackRow` / card components. Add no new
  UI library.
- **Accessibility:**
  - Each section is a `<section aria-labelledby>`.
  - Reason labels are visible text, not only an icon.
  - The row works by keyboard, and focus is visible.

### Tests

- Vitest tests for the hook and the component:
  - loading, error with Retry, empty-hides-section, and Guest-not-rendered states;
  - all four reason labels;
  - the similar list refetches when the current track changes.
- Playwright against the real API and the seeded DB:
  - sign in and see "Recommended for you" on Home;
  - play a track and see "Similar tracks" on `/queue`;
  - click an item and confirm the player changes track.
- Responsive check at 320, 768 and 1440 px, with no horizontal overflow.

### Done when

- `npm run lint`, `typecheck`, `test` and `build -w @melofy/web` pass, plus the Playwright run. The
  actual results and screenshots go in `docs/tasks/A25.md`.

---

## Out of scope (revisit later)

- Typo-tolerant, accent-insensitive search (`pg_trgm` + `unaccent`). It is cheap but is a separate task,
  and it needs a migration.
- Audio-content features (BPM/MFCC via `meyda`/`essentia.js`) for cold-start tracks. They need a new
  dependency and decoding at upload time. `essentia.js` is AGPL.
- Embeddings / pgvector / local LLM. They need a new dependency or a DB extension, and the catalog has
  too little text metadata to benefit.
