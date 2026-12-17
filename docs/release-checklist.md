# Melofy v2.0.0 — Release Readiness Checklist (`S04`)

- **Document ID:** `docs/release-checklist.md`
- **Task:** `S04 — Release readiness and deployment`
- **Date:** 2026-12-11
- **Status:** Pre-release verification `DONE`; Live Cloud Deployment `PENDING` (awaiting user cloud accounts & secret injection).

---

## 1. Pre-Release Automated Verification Gates

| Check                  | Command                                                                           | Observed Result                                                                                                                                               |
| ---------------------- | --------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Mock removal gate      | `Test-Path apps\web\src\mocks` + `VITE_USE_MOCK_API` / `contractMockAdapter` scan | **PASS** (`False`, `0` matches in `apps/web/src`)                                                                                                             |
| Workspace formatting   | `npm run format:check`                                                            | **PASS** (exit `0`)                                                                                                                                           |
| Workspace linting      | `npm run lint`                                                                    | **PASS** (exit `0`)                                                                                                                                           |
| Strict TypeScript      | `npm run typecheck`                                                               | **PASS** (exit `0`)                                                                                                                                           |
| Production build       | `npm run build`                                                                   | **PASS** (exit `0`; Web `index` `83.82 kB`, `0` chunk warnings)                                                                                               |
| Unit & contract tests  | `npm test`                                                                        | **PASS** (`@melofy/shared` 2 files / 11 tests; `@melofy/api` 8 files / 105 tests; `@melofy/web` 25 files / 121 tests)                                         |
| PostgreSQL integration | `TEST_DATABASE_URL=.../melofy_test npm run test:integration -w @melofy/api`       | **PASS** (`12` files, `173` tests passed in `45.20s`)                                                                                                         |
| UI Playwright E2E      | `npm run test:e2e -w @melofy/web`                                                 | **PASS** (`30` passed, `1` skipped `cross-stack.live.spec.ts` gated by `MELOFY_LIVE_E2E=true`, `32.8s`)                                                       |
| Live Full-Stack E2E    | `TEST_DATABASE_URL=.../melofy_test npx tsx apps/web/tests/e2e/run-live-e2e.ts`    | **PASS** (`1` passed in `35.6s` / `36.7s` total)                                                                                                              |
| Dependency audit       | `npm audit` & `npm audit --omit=dev`                                              | **3 high** (`effect <=3.22.0` via `@prisma/config -> prisma` CLI chain; not on Express runtime path; `npm audit fix --force` would downgrade Prisma v7 -> v6) |

---

## 2. Production Configuration Gate (Verify Before Going Live)

- [ ] `NODE_ENV=production` & `DEV_DEMO_AUTH=false` (enforced on API startup)
- [ ] `APP_URL=https://<public-web-domain>` (HTTPS required; used by `Origin` checks)
- [ ] `DATABASE_URL` (pooled `?sslmode=require`) & `DIRECT_URL` (direct `?sslmode=require`) configured
- [ ] `STORAGE_DRIVER=s3`, `S3_ENDPOINT`, `S3_REGION=auto`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `MEDIA_PUBLIC_BASE_URL=https://...` configured (no local disk reliance)
- [ ] `ENABLE_GOOGLE_AUTH=true`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI=https://<public-web-domain>/api/v1/auth/google/callback`, Google OAuth Consent Screen = `Published`, zero `localhost` redirects
- [ ] `apps/web/vercel.json` `/api/v1/:path*` rewrite points to live backend HTTPS host and `TRUST_PROXY=2` is set on API (or `1` if single proxy)

---

## 3. Post-Deploy Smoke Checks (Operator Execution After Cloud Launch)

1. **API Health & Providers:**
   - `GET https://<web-domain>/api/v1/health` -> `200`, `database: "ready"`
   - `GET https://<web-domain>/api/v1/auth/providers` -> `{ googleEnabled: true, devDemoAuthEnabled: false }`
2. **Guest Audio Streaming & Play Count:**
   - Open `/` as Guest -> verify catalog loads with `0` console errors -> play a track -> confirm Range `206` audio stream -> listen `>= 10s` -> confirm `POST /api/v1/music/tracks/:id/play` (`201`) updates `playCount`.
3. **Google OAuth & Listener CRUD:**
   - Sign in with Google -> create/edit/reorder/delete a Playlist (exercising `HttpOnly` cookie, `X-CSRF-Token`, `Origin`) -> verify Liked Songs & Recently Played.
4. **Creator Upload to R2/S3:**
   - Promote a test account to `CREATOR` (or approve via `/admin`) -> open `/studio` -> upload an `.mp3` + cover image -> confirm `audioUrl` points to `MEDIA_PUBLIC_BASE_URL` and streams publicly.
5. **Admin Moderation:**
   - Sign in as bootstrapped `ADMIN` -> open `/admin` -> hide track (verify hidden from Guest) -> restore -> delete permanently (confirm R2 object + DB row removed).
