# Backend QA — Melofy API v2.0.0 (B21)

- **Date:** 2026-12-09
- **Branch:** `minh_be`, base `9897183`; one commit per task.
- **Database:** disposable PostgreSQL 17 (`melofy-postgres-1`, port 5433). Tests use `melofy_test`; the live smoke run used `melofy_dev`.
- **Scope:** `apps/api/**`, `docs/openapi.yaml`.

## Gate results

| Command                                                | Exit | Result                                                                                                |
| ------------------------------------------------------ | ---- | ----------------------------------------------------------------------------------------------------- |
| `npx prettier --check apps packages docs package.json` | 0    | All files formatted                                                                                   |
| `npx eslint apps packages`                             | 0    | No problems                                                                                           |
| `npm run typecheck -w @melofy/api`                     | 0    |                                                                                                       |
| `npm run build -w @melofy/api`                         | 0    |                                                                                                       |
| `npm test -w @melofy/api`                              | 0    | 8 files, **103** tests                                                                                |
| `npm run test:integration -w @melofy/api`              | 0    | 12 files, **173** tests                                                                               |
| `npm run format:check` (root)                          | 1    | Only `graphify-out/**` (generated, tracked) and `.github/modernize/.runtime` (git-ignored local tool) |
| `npm run lint` (root)                                  | 1    | Only `.github/modernize/.runtime/agent-hooks/*.mjs` (git-ignored local tool, `process` not defined)   |

The root failures are outside the project code and pre-date this work. Fixing them needs a root `.prettierignore` / `eslint.config.mjs` change: a shared file that needs review by A (see Known issues).

### Integration tests per file

| File                         | Tests | Covers                                       |
| ---------------------------- | ----- | -------------------------------------------- |
| `admin.test.ts`              | 7     | B20                                          |
| `auth.test.ts`               | 26    | B08, B09B role slots                         |
| `e2e-rbac.test.ts`           | 2     | B21 cross-feature flow, CSRF/Origin per role |
| `google-oauth.test.ts`       | 30    | B09                                          |
| `library.test.ts`            | 11    | B15, B16, B17                                |
| `music.test.ts`              | 27    | B04–B07                                      |
| `playlists.test.ts`          | 16    | B12–B14                                      |
| `repository.test.ts`         | 8     | repositories                                 |
| `schema-constraints.test.ts` | 17    | B09B schema                                  |
| `studio.test.ts`             | 8     | B19                                          |
| `top.test.ts`                | 4     | B18                                          |
| `users.test.ts`              | 17    | B11                                          |

## Cross-feature flow (`e2e-rbac.test.ts`, real PostgreSQL + real `LocalStorage` in a temp dir)

1. A Guest plays a track twice with one `playbackSessionId`: 201, then 200; `playCount` goes up by exactly 1.
2. A USER records the same history session twice: 201, then 200; `playCount` goes up by exactly 1.
3. The USER gets 403 on `/creator/tracks`, submits a Creator request (201), and an Admin approves it (200).
4. The **same session** now reads `role: CREATOR`; the role is re-read on every request. The approval seeded an Artist.
5. The Creator creates an album and uploads an MP3 (201, PUBLISHED). The file is on disk. The track shows up in `/music/home`, `/music/search` and `/music/top`. Range `bytes=0-99` answers **206** with the right `Content-Range`.
6. The Admin hides it: gone from home, search and top; public detail 404; the owner still sees it.
7. The Admin deletes it: the row and the file are gone.
8. The Creator uploads again, then deletes their account (`confirmText: DELETE`): the user, album and file are gone, and the old cookie gets 401.
9. For USER, CREATOR and ADMIN: no CSRF token gives `CSRF_INVALID`; a foreign Origin gives `ORIGIN_FORBIDDEN`; a form-encoded body gives 403.

## Live smoke run (built server, `node dist/server.js`, port 3001, `melofy_dev`)

| Step                                                            | Result                                                                          |
| --------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| `GET /health`                                                   | `database: ready`, `catalog: ready`                                             |
| `GET /music/top/tracks?timeRange=long_term&limit=3`             | Midnight Dreams 1480 > Purple Horizon 1320 > Ocean Lights 1190, `hasMore: true` |
| `GET /media/seed/demo-track-001.mp3` with `Range: bytes=0-1023` | `206`, `Content-Range: bytes 0-1023/80550`, `audio/mpeg`                        |
| `GET /library/liked`, `GET /admin/tracks` as Guest              | `401`, `401`                                                                    |
| Dev-demo `creator`: multipart upload of `demo-track-002.mp3`    | `201 PUBLISHED`, `durationMs: 20062`, `/api/v1/media/uploads/audio/<uuid>.mp3`  |
| Range on the uploaded file                                      | `206`                                                                           |
| `GET /music/search?q=live smoke&type=track`                     | 1 hit                                                                           |
| Dev-demo `admin`: `PATCH /admin/tracks/:id/visibility {HIDDEN}` | `200`; public detail then `404`                                                 |
| Creator `PATCH /creator/tracks/:id {status: PUBLISHED}`         | `400` (status not writable)                                                     |
| Admin `DELETE /admin/tracks/:id`                                | `204`; `uploads/audio` back to 0 files                                          |
| Upload of a text file declared as `audio/mpeg`                  | `400 INVALID_MEDIA_FILE`                                                        |

The smoke run cleaned up after itself; the uploaded track was deleted.

## Security checklist

| Check                  | Status                                                                                                                                                                          | Evidence                                                     |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| Spotify code           | None left in `apps/api/src`. Mentions remain only in the historical init migration, the v2 migration that deletes `SPOTIFY` rows, and a schema test asserting the enum is gone. | `grep -rni spotify apps/api`                                 |
| Hardcoded secrets      | None found (`sk_live`, `AKIA…`, private keys, `client_secret=` literals)                                                                                                        | grep in B21                                                  |
| Secrets in `.env` only | `.env` is gitignored; `.env.example` holds placeholders only                                                                                                                    |                                                              |
| RBAC                   | `requireRole` on `/creator/*` (CREATOR, ADMIN) and `/admin/*` (ADMIN). The role is re-read from the DB per request.                                                             | `admin.test.ts`, `studio.test.ts`, `e2e-rbac.test.ts`        |
| Ownership              | CREATOR scope `owner_user_id = me`, enforced in the query; foreign ids get 404                                                                                                  | `studio.test.ts` (9 foreign mutations)                       |
| CSRF + Origin          | Every session mutation. Multipart is allowed only on upload routes.                                                                                                             | `e2e-rbac.test.ts`, `playlists.test.ts`                      |
| Upload validation      | Declared MIME + magic bytes + decodable duration (audio) / image signature (cover); 15 MiB / 2 MiB limits; multer field and part limits                                         | `storage.test.ts`, `studio.test.ts`                          |
| Orphan media           | Objects are stored only after validation and the ownership check; a failed write removes what it stored; deletes clean up after commit; seed files can never be deleted         | `studio.test.ts`, `storage.test.ts`                          |
| Path traversal         | Media file names allow-listed (`<uuid>.<media ext>`), `sendFile` with a fixed root                                                                                              | `storage.test.ts`                                            |
| SQL injection          | Prisma queries; raw SQL only through tagged `$queryRaw` / `Prisma.sql`; LIKE metacharacters escaped in search                                                                   | code review, `music.test.ts`                                 |
| Rate limiting          | Guest play 60/min, search 120/min per IP; 429 with `Retry-After`                                                                                                                | `music.test.ts`                                              |
| Concurrency            | Play/history dedup by unique index; playlist version CAS; playlist limit row lock; Creator request claim; Admin rows locked for role changes (last Admin protected)             | concurrent tests in `music`, `library`, `playlists`, `admin` |
| Privacy                | Guest IP stored only as an HMAC under a random per-process key                                                                                                                  | `music.service.ts`                                           |
| Error envelope         | `{ success:false, error:{code,message,details?,retryAfter?}, requestId }`; responses never carry a stack; logs carry one only when `logStack` is on (development)               | `error-handler.test.ts`                                      |

## `npm audit`

- `npm audit --omit=dev`: **3 high**, all one chain: `effect` → `@prisma/config` → `prisma` (CLI 7.x).
  - Present before this work; not introduced by `multer`, `music-metadata` or `@aws-sdk/client-s3`.
  - npm's only suggested fix is `npm audit fix --force`, which moves Prisma to a different major. **Not applied**; it needs a team decision.
  - The vulnerable code runs only in the Prisma CLI (migrate/generate), not in the API request path.

## OpenAPI v2.0.0 reconciliation

A script compared every `router.<method>('<path>')` (with its mount prefix) to `docs/openapi.yaml`. After the edits below: **0 routes in code but missing from the spec, and 0 in the spec but missing from code** (47 operations).

Edits to `docs/openapi.yaml` (joint file, needs A's review):

- `POST /music/tracks/{id}/play`: added `201` (counted); `200` is now "already counted".
- Added `GET /music/artists/{id}/tracks`.
- Added `GET /media/uploads/{kind}/{file}`. `/media/tracks/{id}` documents `302` (S3 redirect) and `416`; `/media/seed/{file}` documents `416`.
- Added `GET /users/me` (same payload as `/auth/me`).
- `GET /library/liked/tracks/{trackId}`: removed the `422` that is never sent.
- `POST /history`: description lists 422 `THRESHOLD_NOT_MET`, 400 overage, 422 `INVALID_TRACK`, 409 conflict.
- Creator upload routes: added `413`. `ValidationError` mentions `INVALID_MEDIA_FILE`; `PayloadTooLarge` mentions the upload limits.
- `/creator/albums`, `/creator/tracks` GET: "or all for Admin".

## Dead code removed in B21

- `isPrismaError` in `src/db/errors.ts` (unused since before this work).
- `src/shared-smoke.ts` and `tests/shared-import.test.ts` were removed in B09B.

## Known issues / follow-ups

1. **Root lint/format** fail only on `graphify-out/**` and the git-ignored `.github/modernize/`. Proposal: add both to `.prettierignore` and the `eslint.config.mjs` ignores (shared root files, need A's review).
2. **Lockfile review by A:** `multer`, `music-metadata`, `@aws-sdk/client-s3`, `@types/multer` were added to `apps/api`.
3. **Prisma CLI audit chain** (see above): decide whether to wait for an upstream fix or pin.
4. **Local `.env`** still has `ENABLE_SPOTIFY_*` lines. They are ignored and safe to delete.
5. **Not done here:** a live Google OAuth round trip (needs real credentials), a real S3/R2 bucket run (the adapter is tested against a fake client), and a production migration/deploy (needs explicit approval).
