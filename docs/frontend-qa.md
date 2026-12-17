# Melofy v2.0.0 — Frontend QA, Bundle Splitting & Release Report (`A25`)

- **Document ID:** `docs/frontend-qa.md`
- **Owner:** Member A (Frontend engineer)
- **Prerequisites:** `A24`, `S03`
- **Date:** 2026-12-09
- **Status:** `DONE`

---

## 1. Vite Bundle & Route Code-Splitting Optimization

### Before (`A24` / `S03` baseline)

- Single monolithic entry chunk: `dist/assets/index-CpQ636os.js` — **`757.71 kB` (`209.33 kB` gzip)**
- Build warning: `(!) Some chunks are larger than 500 kB after minification.`

### After (`A25` `React.lazy` + `Suspense` + Rolldown `codeSplitting`)

- Removed barrel static cross-imports in [`apps/web/src/app/providers.tsx`](../apps/web/src/app/providers.tsx) and [`apps/web/src/layouts/Topbar.tsx`](../apps/web/src/layouts/Topbar.tsx).
- Added route-level `React.lazy` imports across all sub-routes (`/search`, `/artist/:id`, `/album/:id`, `/queue`, `/top`, `/library`, `/liked`, `/playlist/:id`, `/recently-played`, `/settings`, `/studio`, `/admin`, `/login`, `/auth/result`) in [`apps/web/src/app/router.tsx`](../apps/web/src/app/router.tsx), paired with accessible `<Suspense fallback={<RouteSkeleton />}>` inside [`MainLayout.tsx`](../apps/web/src/layouts/MainLayout.tsx) and [`AuthLayout.tsx`](../apps/web/src/layouts/AuthLayout.tsx) so navigation chrome stays mounted during chunk loads.
- Configured Rolldown `build.rolldownOptions.output.codeSplitting.groups` (`vendor-react`, `vendor-libs`) in [`apps/web/vite.config.ts`](../apps/web/vite.config.ts).
- **Zero Vite >500 kB warnings and zero `[INEFFECTIVE_DYNAMIC_IMPORT]` warnings.**

| Asset / Chunk                                  | Raw Size       | Gzip Size      |
| ---------------------------------------------- | -------------- | -------------- |
| `dist/index.html`                              | `1.98 kB`      | `0.80 kB`      |
| `dist/assets/index-v3n3nD7J.css`               | `44.85 kB`     | `8.37 kB`      |
| `dist/assets/index-gJxzmaN5.js` (Entry / Home) | **`83.82 kB`** | **`21.13 kB`** |
| `dist/assets/vendor-react-vtY_G87u.js`         | `257.85 kB`    | `81.93 kB`     |
| `dist/assets/vendor-libs-DrsVMbO3.js`          | `197.22 kB`    | `61.53 kB`     |
| `dist/assets/components-DFTOdNPr.js`           | `32.25 kB`     | `9.21 kB`      |
| `dist/assets/CreatorStudioPage-DH_he72g.js`    | `41.30 kB`     | `9.00 kB`      |
| `dist/assets/AdminConsolePage-B5o0z115.js`     | `20.11 kB`     | `5.57 kB`      |
| `dist/assets/SettingsPage-Dz5NFSUj.js`         | `19.74 kB`     | `5.20 kB`      |
| `dist/assets/QueuePage-W6bLFy7s.js`            | `18.16 kB`     | `3.87 kB`      |
| `dist/assets/PlaylistPage-DcDWanF8.js`         | `16.20 kB`     | `4.82 kB`      |
| `dist/assets/SearchPage-DkDbR0_R.js`           | `13.51 kB`     | `4.45 kB`      |
| `dist/assets/ArtistPage-DSMUDWO_.js`           | `10.81 kB`     | `3.28 kB`      |
| `dist/assets/AlbumPage-BhX-GWcl.js`            | `10.27 kB`     | `3.24 kB`      |
| `dist/assets/TopMusicPage-BBT4RP7E.js`         | `8.97 kB`      | `3.12 kB`      |
| `dist/assets/LikedSongsPage-Cc7T1Y7O.js`       | `7.55 kB`      | `2.71 kB`      |
| `dist/assets/RecentlyPlayedPage-l95TYNPQ.js`   | `6.91 kB`      | `2.75 kB`      |
| `dist/assets/LoginPage-1ydQ8yCy.js`            | `6.31 kB`      | `1.91 kB`      |
| `dist/assets/LibraryPage-DXAM6-JH.js`          | `5.37 kB`      | `2.17 kB`      |
| `dist/assets/OAuthResultPage-CNlP-iOW.js`      | `3.97 kB`      | `1.33 kB`      |

---

## 2. Production SPA & API Proxy Convention (`S04` Handoff)

- Added [`apps/web/vercel.json`](../apps/web/vercel.json) with:
  - SPA fallback rewrite excluding `/api/v1/*` and `/assets/*`: `{ "source": "/((?!api/v1/|assets/).*)", "destination": "/index.html" }`
  - Immutable caching header for Vite hashed assets: `Cache-Control: public, max-age=31536000, immutable` on `/assets/(.*)`
- **Production API Proxy Convention (`S04`):** When deploying `@melofy/web` on Vercel and `@melofy/api` on Render/Railway, configure Vercel `rewrites` by prepending `{ "source": "/api/v1/:path*", "destination": "https://<API_ORIGIN>/api/v1/:path*" }` before the SPA catch-all so cookies (`SameSite=Lax`), CSRF headers (`X-CSRF-Token`), and Google OAuth callbacks stay first-party relative to the web origin (`VITE_API_BASE_URL=/api/v1`).

---

## 3. Accessibility, Contrast & Responsive Verification

Verified cleanly via automated Playwright Chromium QA ([`apps/web/tests/e2e/a25-release-qa.spec.ts`](../apps/web/tests/e2e/a25-release-qa.spec.ts)):

- **Routes Audited (12 routes):** `/`, `/search`, `/top`, `/album/demo-album-001`, `/artist/demo-artist-001`, `/queue`, `/library`, `/liked`, `/recently-played`, `/settings`, `/studio`, `/admin`.
- **Viewports Checked (48 matrix checks):** Desktop `1440x900`, Tablet `768x1024`, Mobile `390x844`, Narrow-mobile `320x640` — **0 horizontal overflow**, **0 broken images (`complete && naturalWidth > 0`)**, **0 `>= 500` responses**, **0 `console.error`**, **0 `pageerror`**.
- **Focus Traps & Keyboard Return:** Verified live Tab containment + Escape close + trigger focus restoration on `Modal` (`CreatePlaylistModal`), `ConfirmDialog` (`alertdialog` on `/admin`), Tablet Now Playing drawer (`768x1024`), and Mobile Expanded Audio Player Sheet (`390x844`).
- **Dark & Light Theme Contrast:** Visually inspected dark (`#0f0f14` / `#18181f` / `#f4f3fa`) and light (`#f8fafc` / `#ffffff` / `#222236`) themes:
  - [`docs/screenshots/a25-release-home-desktop-dark.png`](screenshots/a25-release-home-desktop-dark.png)
  - [`docs/screenshots/a25-release-home-desktop-light.png`](screenshots/a25-release-home-desktop-light.png)
  - [`docs/screenshots/a25-release-studio-tablet.png`](screenshots/a25-release-studio-tablet.png)
  - [`docs/screenshots/a25-release-admin-mobile.png`](screenshots/a25-release-admin-mobile.png)

---

## 4. Verification Summary

| Command                                                     | Result                                                              |
| ----------------------------------------------------------- | ------------------------------------------------------------------- |
| `npx prettier --check apps/web`                             | PASS (exit `0`)                                                     |
| `npm run lint` (`eslint .`) & `npm run lint -w @melofy/web` | PASS (exit `0`)                                                     |
| `npm run typecheck -w @melofy/web`                          | PASS (exit `0`)                                                     |
| `npm run build -w @melofy/web`                              | PASS (exit `0`, 0 chunk warnings)                                   |
| `npm test -w @melofy/web`                                   | PASS (**25 files, 121 tests passed**, `27.40s`)                     |
| `npm run test:e2e -w @melofy/web`                           | PASS (**30 passed, 1 skipped** `cross-stack.live.spec.ts`, `41.9s`) |
| `npx tsx apps/web/tests/e2e/run-live-e2e.ts`                | PASS (**1 passed** `38.0s` Playwright / `40.0s` total)              |
