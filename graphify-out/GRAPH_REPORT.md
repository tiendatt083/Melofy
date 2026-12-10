# Graph Report - Melofy  (2026-12-10)

## Corpus Check
- 285 files · ~129,323 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 11 file(s) not represented in the graph (top: (none) 5, .example 2, .dockerignore 1)

## Summary
- 1806 nodes · 5178 edges · 96 communities (94 shown, 2 thin omitted)
- Extraction: 95% EXTRACTED · 5% INFERRED · 0% AMBIGUOUS · INFERRED: 260 edges (avg confidence: 0.94)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `bf32bbd6`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- components/index.ts
- player/index.ts
- dtos.ts
- src/index.ts
- auth.controller.ts
- web/package.json
- integration/http.ts
- contracts.ts
- mockStore.ts
- useArtistDetail.ts
- installMockApiRoutes.ts
- package.json
- AuthContext.tsx
- services/index.ts
- vitest
- useSearchCatalog.ts
- google.service.ts
- 5. Step by step
- B01 — Express API scaffold
- auth.service.ts
- api/package.json
- postgres
- UserRole
- AuthMeDto
- scripts
- steps
- google-oauth.test.ts
- contractMockAdapter.ts
- shared/package.json
- compilerOptions
- integration/auth.test.ts
- Melofy — Implementation Plan
- devDependencies
- api/package.json
- S01 — Freeze API contract and data model
- router.tsx
- S00 — Workspace audit and implementation plan
- tsconfig.base.json
- Melofy — Your music. Your mood.
- web/tsconfig.json
- 5. Master Task Breakdown & Dependency Plan
- A01 — Frontend scaffold
- Melofy workspace rules
- A05 — HTTP client and contract mock API
- A11 — Playback timer and session tracking
- A12 — Queue and shuffle
- A13 — Player bar, Now Playing and mini player
- B08 — Session, CSRF and authorization middleware
- prisma.ts
- Melofy — Team Decisions & Contract Change Log
- tsconfig.build.json
- compilerOptions
- A02 — Design system and reusable components
- 3. Endpoints Overview
- Melofy — Local Setup & Monorepo Guide
- compilerOptions
- .prettierrc.json
- api/tsconfig.json
- src/index.ts
- express
- music.service.ts
- B22 — Backend deployment prep
- studio.service.ts
- factories.ts
- router.tsx
- storage.test.ts
- AuthGuard.tsx
- normalizeAxiosError
- playlists.service.ts
- playerReducer.ts
- useHomeData.ts
- B05 — Search API (PostgreSQL search on PUBLISHED catalog)
- lucide-react
- PlayerRuntime.tsx
- usePlaybackSessionTracker.ts
- design-system.test.tsx
- Backend QA — Melofy API v2.0.0 (B21)
- A06 — Home page
- A08 — Artist detail page
- A09 — Album detail page
- A07 — Search page and debounce
- A10 — Player reducer and playback controls
- B06 — Artist API (detail + albums + PUBLISHED tracks)
- B07 — Album API (detail + ordered PUBLISHED tracks)
- B09B — Backend cleanup Spotify, schema v2.0.0, RBAC & CC0 seed
- B11 — Account profile, Creator request submit & account deletion
- B12 — Playlist list and create API
- B13 — Playlist detail, update and delete API
- B14 — Playlist track mutations and reorder
- B15 — Liked Songs API
- B17 — User preferences API
- B16 — Recently Played & transactional playCount API
- B18 — Top Tracks & Top Artists API (real play counts)
- B19 — Creator Studio API (Artist/Album CRUD & MP3 upload, immediately PUBLISHED)
- A14B — Frontend cleanup Spotify, real `<audio>` player, playCount & RoleGuard
- seed/README.md

## God Nodes (most connected - your core abstractions)
1. `AppError` - 66 edges
2. `TrackDto` - 49 edges
3. `react` - 46 edges
4. `vitest` - 45 edges
5. `cn()` - 41 edges
6. `express` - 40 edges
7. `react-router-dom` - 37 edges
8. `Badge()` - 36 edges
9. `AlbumDto` - 33 edges
10. `lucide-react` - 33 edges

## Surprising Connections (you probably didn't know these)
- `Changed files` --references--> `googleOAuthConfig()`  [INFERRED]
  docs/tasks/B09.md → apps/api/src/config/env.ts
- `Known issues` --references--> `loadConfig()`  [INFERRED]
  docs/tasks/B22.md → apps/api/src/config/env.ts
- `Security checklist` --references--> `requireRole()`  [INFERRED]
  docs/backend-qa.md → apps/api/src/middleware/auth.ts
- `What was built` --references--> `toPage()`  [INFERRED]
  docs/tasks/B04.md → apps/api/src/lib/http.ts
- `Handoff` --references--> `SearchResponseDto`  [INFERRED]
  docs/tasks/B05.md → packages/shared/src/types/dtos.ts

## Import Cycles
- None detected.

## Communities (96 total, 2 thin omitted)

### Community 0 - "components/index.ts"
Cohesion: 0.12
Nodes (31): BadgeProps, BadgeTone, TONE_CLASSES, ButtonProps, ButtonSize, ButtonVariant, SIZE_CLASSES, VARIANT_CLASSES (+23 more)

### Community 1 - "player/index.ts"
Cohesion: 0.17
Nodes (30): MiniProgressStrip(), MobileMiniPlayer(), NowPlayingPanel(), NowPlayingPanelProps, PlayerBar(), PlayerProgressBar(), PlayerProgressBarProps, generateRuntimeId() (+22 more)

### Community 2 - "dtos.ts"
Cohesion: 0.06
Nodes (44): rankArtists(), Ranked, rankTracks(), recentPlays(), TopQuery, WINDOW_DAYS, OAuthIntent, 1. Core Architectural Rules (+36 more)

### Community 3 - "src/index.ts"
Cohesion: 0.10
Nodes (37): THEME_OPTIONS, ThemeSegmentedControl(), THEME_LABELS, ThemeToggle(), THEME_CYCLE_ORDER, ThemeContext, ThemeContextValue, ThemeProvider() (+29 more)

### Community 4 - "auth.controller.ts"
Cohesion: 0.13
Nodes (30): AppDependencies, AppConfig, booleanFlag, envSchema, googleOAuthConfig(), Database, AuthControllerDeps, createAuthController() (+22 more)

### Community 5 - "web/package.json"
Cohesion: 0.06
Nodes (43): dependencies, axios@^1.22.0, lucide-react@^1.87.0, @melofy/shared@1.0.0, react@^19.3.1, react-dom@^19.3.1, react-router-dom@^7.18.7, sonner@^2.0.8 (+35 more)

### Community 6 - "integration/http.ts"
Cohesion: 0.10
Nodes (30): createApp(), loadConfig(), createHealthController(), createHealthRouter(), DatabaseProbe, getHealth(), isDatabaseReady(), consoleLogger (+22 more)

### Community 7 - "contracts.ts"
Cohesion: 0.09
Nodes (38): AdminTrackVisibilitySchema, AdminUserRolePatchSchema, AlbumDtoSchema, ArtistDtoSchema, AuthProviderSchema, CreatorAlbumUpsertSchema, CreatorArtistUpsertSchema, CreatorRequestCreateSchema (+30 more)

### Community 8 - "mockStore.ts"
Cohesion: 0.21
Nodes (10): getWebSharedSmokeSummary(), cloneTracks(), createInitialPlaylists(), createInitialState(), MockFaultRule, setMockProviders(), state, DEMO_TRACKS (+2 more)

### Community 9 - "useArtistDetail.ts"
Cohesion: 0.14
Nodes (30): AlbumHeaderProps, mergeUniqueTracks(), useAlbumDetail(), UseAlbumDetailResult, AlbumPageProps, DEFAULT_ALBUM_TRACKS_LIMIT, fetchAlbumDetail(), fetchAlbumTracks() (+22 more)

### Community 10 - "installMockApiRoutes.ts"
Cohesion: 0.12
Nodes (23): __dirname, SCREENSHOTS_DIR, VIEWPORTS, __dirname, SCREENSHOTS_DIR, __dirname, SCREENSHOTS_DIR, attachUnexpectedErrorListeners() (+15 more)

### Community 11 - "package.json"
Cohesion: 0.06
Nodes (36): devDependencies, eslint@^10.16.0, @eslint/js@^10.0.1, prettier@^3.7.4, @types/node@^24.10.1, typescript@^5.9.3, typescript-eslint@^8.74.0, vitest@^4.0.18 (+28 more)

### Community 12 - "AuthContext.tsx"
Cohesion: 0.17
Nodes (27): AuthContext, AuthProvider(), AuthProviderProps, useAuth(), useOptionalAuth(), GoogleMark(), LoginPage(), OAuthResultPage() (+19 more)

### Community 13 - "services/index.ts"
Cohesion: 0.22
Nodes (18): axios, AxiosRequestConfig, createApiClient(), CreateApiClientOptions, createTypedApiHelpers(), isAuthProbeUrl(), MelofyRequestConfig, MUTATION_METHODS (+10 more)

### Community 14 - "vitest"
Cohesion: 0.14
Nodes (29): AppProviders(), AppProvidersProps, ThemedToaster(), MelofyToaster(), AuthSessionContextValue, api, LocationTracker(), renderAlbum() (+21 more)

### Community 15 - "useSearchCatalog.ts"
Cohesion: 0.20
Nodes (20): SearchQuery, SearchResultsSectionProps, createOfflineError(), EMPTY_GROUP_ERRORS, EMPTY_GROUP_LOADING, GROUP_TO_SEARCH_TYPE, GroupLoadMoreState, isOfflineBrowser() (+12 more)

### Community 16 - "google.service.ts"
Cohesion: 0.15
Nodes (22): asRandomToken(), bindingKey(), completeGoogleLogin(), GOOGLE_ISSUERS, GoogleCallbackInput, googleClaimsSchema, OAuthFlowError, OAuthResultCode (+14 more)

### Community 17 - "5. Step by step"
Cohesion: 0.14
Nodes (13): 1. How the pieces fit, 2. The Docker image, 3. Environment variables, 4. Reverse proxy (`TRUST_PROXY`), 5.1 PostgreSQL, 5.2 Cloudflare R2, 5.3 Google OAuth, 5.4 Render (+5 more)

### Community 18 - "B01 — Express API scaffold"
Cohesion: 0.22
Nodes (8): Acceptance criteria checked, API contract version / impact, B01 — Express API scaffold, Commands + actual exit codes, Handoff to A, Known issues, Sanitized sample responses, Skipped checks & reasons

### Community 19 - "auth.service.ts"
Cohesion: 0.24
Nodes (14): buildAuthMe(), devDemoLogin(), DevDemoSlot, logout(), unauthorized(), findSessionByTokenHash(), insertSession(), revokeSession() (+6 more)

### Community 20 - "api/package.json"
Cohesion: 0.13
Nodes (15): dependencies, express@^5.3.0, helmet@^8.3.0, jose@^6.3.0, multer@^2.5.0, music-metadata@^13.2.0, pg@^8.23.1, @prisma/client@^7.10.1 (+7 more)

### Community 21 - "postgres"
Cohesion: 0.11
Nodes (17): POSTGRES_DB, POSTGRES_PASSWORD, POSTGRES_USER, interval, retries, test, timeout, name (+9 more)

### Community 22 - "UserRole"
Cohesion: 0.18
Nodes (11): DevIdentity, SessionRecord, UserRecord, 1. `apps/web` (`npm run typecheck -w @melofy/web` — awaits **`A14B`**), 2. `apps/api` (awaits **`B09B`**), Contract `v2.0.0` Summary (`CR-001`), Expected Temporary Typecheck Breakages (`apps/web` & `apps/api`), Handoff (+3 more)

### Community 23 - "AuthMeDto"
Cohesion: 0.11
Nodes (21): AuthContextValue, MockApiState, A14 — Login, OAuth result and auth guards, Acceptance criteria checked, API contract version / impact, Commands + actual exit codes, Handoff to B / Next step for A, Known issues and blockers (+13 more)

### Community 24 - "scripts"
Cohesion: 0.12
Nodes (17): scripts, build, db:deploy, db:down, db:generate, db:migrate, db:seed, db:up (+9 more)

### Community 25 - "steps"
Cohesion: 0.12
Nodes (16): jobs, verify, name, on, pull_request, push, branches, branches (+8 more)

### Community 26 - "google-oauth.test.ts"
Cohesion: 0.14
Nodes (16): GoogleOAuthConfig, createGoogleOidcClient(), GOOGLE_AUTHORIZATION_ENDPOINT, GoogleOidcClient, tokenResponseSchema, callback(), config, cookieValue() (+8 more)

### Community 27 - "contractMockAdapter.ts"
Cohesion: 0.17
Nodes (19): buildErrorResponse(), buildSuccessResponse(), contractMockAdapter(), getQueryParams(), nextMockUuid(), nextRequestId(), normalizePath(), paginate() (+11 more)

### Community 28 - "shared/package.json"
Cohesion: 0.14
Nodes (14): dependencies, zod@^4.6.7, exports, zod, main, name, private, scripts (+6 more)

### Community 29 - "compilerOptions"
Cohesion: 0.13
Nodes (15): compilerOptions, esModuleInterop, forceConsistentCasingInFileNames, isolatedModules, lib, module, moduleResolution, noFallthroughCasesInSwitch (+7 more)

### Community 30 - "integration/auth.test.ts"
Cohesion: 0.17
Nodes (13): main(), SEED_DIR, seedDurationMs(), DEV_DEMO_ADMIN, DEV_DEMO_CREATOR, DEV_DEMO_SECONDARY_USER, DEV_DEMO_USER, DEV_DEMO_USERS (+5 more)

### Community 31 - "Melofy — Implementation Plan"
Cohesion: 0.14
Nodes (14): 1.1 Repository State, 1.2 Local Toolchain & Environment Checks, 1. Workspace & Environment Audit, 2. Product Scope, Demo-First Baseline & Hard Boundaries, 3.1 Approved Stack (No Substitutions), 3.2 Target Directory Structure, 3.3 Data Flow & Layering, 3. Fixed Tech Stack & Architecture (+6 more)

### Community 32 - "devDependencies"
Cohesion: 0.13
Nodes (14): devDependencies, prisma@^7.10.1, supertest@^7.3.2, tsx@^4.23.15, @types/express@^5.0.6, @types/multer@^2.3.0, @types/pg@^8.23.1, @types/supertest@^7.2.1 (+6 more)

### Community 33 - "api/package.json"
Cohesion: 0.18
Nodes (10): @aws-sdk/client-s3@^3.1187.0, @melofy/shared@1.0.0, @prisma/adapter-pg@^7.10.1, @melofy/shared, name, private, type, version (+2 more)

### Community 34 - "S01 — Freeze API contract and data model"
Cohesion: 0.10
Nodes (19): Acceptance criteria checked, API contract version / impact, Changed files, Commands + actual exit codes, Handoff to A + B, Known issues and blockers, S01 — Freeze API contract and data model, Skipped checks & reasons (+11 more)

### Community 35 - "router.tsx"
Cohesion: 0.18
Nodes (27): ShellRouteView(), AlbumPage(), AlbumSkeleton(), ArtistHeader(), ArtistPage(), ArtistSkeleton(), HomePage(), HomeSkeleton() (+19 more)

### Community 36 - "S00 — Workspace audit and implementation plan"
Cohesion: 0.22
Nodes (8): Acceptance criteria checked, API contract version / impact, Changed files, Commands + actual exit codes, Handoff to A + B, Known issues and blockers, S00 — Workspace audit and implementation plan, Skipped checks & reasons

### Community 37 - "tsconfig.base.json"
Cohesion: 0.22
Nodes (6): extends, include, compilerOptions, noEmit, extends, include

### Community 38 - "Melofy — Your music. Your mood."
Cohesion: 0.22
Nodes (9): 1. Kiến trúc & Công nghệ, 2. Hướng dẫn cài đặt & chạy nhanh (Local), 3. Các lệnh kiểm tra chất lượng, 4. Quy tắc sản phẩm & bảo mật cốt lõi, 5. Tài liệu liên quan, Các bước chạy Frontend ngay, Cấu trúc thư mục chính, Melofy — Your music. Your mood. (+1 more)

### Community 39 - "web/tsconfig.json"
Cohesion: 0.25
Nodes (6): extends, include, compilerOptions, types, extends, include

### Community 40 - "5. Master Task Breakdown & Dependency Plan"
Cohesion: 0.25
Nodes (8): 5. Master Task Breakdown & Dependency Plan, Wave 0 — Joint Foundation (`A + B`), Wave 1 — Scaffolds, DB & Core Catalog, Wave 2 — Discovery Pages & Public Catalog APIs, Wave 3 — Simulation Player & Auth/Security Backbone, Wave 4 — Library, Playlists, Likes, History, Preferences & Top Music, Wave 5 — Optional Spotify Provider & Full Real-API Integration, Wave 6 & 7 — Cross-Stack E2E, Final QA & Release Readiness

### Community 41 - "A01 — Frontend scaffold"
Cohesion: 0.22
Nodes (8): A01 — Frontend scaffold, Acceptance criteria checked, API contract version / impact, Changed files, Commands + actual exit codes, Handoff to B / Next step for A, Known issues and blockers, Skipped checks & reasons

### Community 43 - "A05 — HTTP client and contract mock API"
Cohesion: 0.25
Nodes (7): A05 — HTTP client and contract mock API, Acceptance criteria checked, API contract version / impact, Commands + actual exit codes, Handoff to B / Next step for A, Known issues and blockers, Skipped checks & reasons

### Community 44 - "A11 — Playback timer and session tracking"
Cohesion: 0.25
Nodes (7): A11 — Playback timer and session tracking, Acceptance criteria checked, API contract version / impact, Commands + actual exit codes, Handoff to B / Next step for A, Known issues and blockers, Skipped checks & reasons

### Community 45 - "A12 — Queue and shuffle"
Cohesion: 0.25
Nodes (7): A12 — Queue and shuffle, Acceptance criteria checked, API contract version / impact, Commands + actual exit codes, Handoff to B / Next step for A, Known issues and blockers, Skipped checks & reasons

### Community 46 - "A13 — Player bar, Now Playing and mini player"
Cohesion: 0.25
Nodes (7): A13 — Player bar, Now Playing and mini player, Acceptance criteria checked, API contract version / impact, Commands + actual exit codes, Handoff to B / Next step for A, Known issues and blockers, Skipped checks & reasons

### Community 47 - "B08 — Session, CSRF and authorization middleware"
Cohesion: 0.25
Nodes (7): Acceptance criteria checked, API contract version / impact, B08 — Session, CSRF and authorization middleware, Commands + actual exit codes, Handoff to A, Known issues, Skipped checks & reasons

### Community 48 - "prisma.ts"
Cohesion: 0.13
Nodes (20): adapterErrorKind(), isUniqueViolation(), mapDatabaseError(), UNAVAILABLE_CODES, UNAVAILABLE_KINDS, createDatabaseProbe(), createPrismaClient(), DbClient (+12 more)

### Community 49 - "Melofy — Team Decisions & Contract Change Log"
Cohesion: 0.25
Nodes (7): 1. Approved Baseline & S01 Frozen Decisions, 2. Change Request Template (For Post-S01 Contract Edits), 3. Approved Post-S01 Contract Upgrades, 3. Change Requests, CR-001 — Error codes for oversized body and unexpected server errors, CR-001 — Self-Hosted Audio, Real Play Counts & 4-Role RBAC (`v2.0.0`), Melofy — Team Decisions & Contract Change Log

### Community 50 - "tsconfig.build.json"
Cohesion: 0.29
Nodes (6): compilerOptions, noEmit, outDir, rootDir, extends, include

### Community 51 - "compilerOptions"
Cohesion: 0.29
Nodes (7): compilerOptions, jsx, lib, module, moduleResolution, noEmit, types

### Community 52 - "A02 — Design system and reusable components"
Cohesion: 0.29
Nodes (6): A02 — Design system and reusable components, Acceptance criteria checked, Commands + actual exit codes, Handoff to B / Next step for A, Known issues and blockers, Skipped checks & reasons

### Community 53 - "3. Endpoints Overview"
Cohesion: 0.18
Nodes (10): 1. Conventions, Envelopes & Security, 2. Error Codes (`ErrorCode`), 3.1 System & Authentication, 3.2 Public Catalog, Media Streaming & Play Counts, 3.3 Playlists, Liked Tracks & Playback History (`USER+`), 3.4 Creator Upgrade Requests (`USER` -> `CREATOR`) & Creator Studio (`CREATOR | ADMIN`), 3.5 Admin Moderation & Governance (`ADMIN`), 3. Endpoints Overview (+2 more)

### Community 54 - "Melofy — Local Setup & Monorepo Guide"
Cohesion: 0.20
Nodes (6): 1. Prerequisites, 2. Workspaces & Ownership, 3. Initial Install & Verification Commands, 4. Demo Cover Asset Mapping (`DEC-014`), 5. Secrets & Environment Rules, Melofy — Local Setup & Monorepo Guide

### Community 55 - "compilerOptions"
Cohesion: 0.33
Nodes (6): compilerOptions, composite, declaration, declarationMap, outDir, rootDir

### Community 56 - ".prettierrc.json"
Cohesion: 0.33
Nodes (5): printWidth, semi, singleQuote, tabWidth, trailingComma

### Community 57 - "api/tsconfig.json"
Cohesion: 0.40
Nodes (4): compilerOptions, noEmit, extends, include

### Community 58 - "src/index.ts"
Cohesion: 0.18
Nodes (17): requireOwned(), SESSION_TTL_MS, SessionContext, historyInclude, HistoryInput, loadItem(), recordPlay(), resolveExisting() (+9 more)

### Community 59 - "express"
Cohesion: 0.13
Nodes (41): API_PREFIX, createAdminRouter(), pageQuery, requestQuery, trackQuery, listCreatorRequests(), reviewCreatorRequest(), createCreatorRequestsRouter() (+33 more)

### Community 60 - "music.service.ts"
Cohesion: 0.09
Nodes (45): createMusicRouter(), groupOffset, pageQuery, searchQuery, topQuery, getAlbum, getArtist, getHome() (+37 more)

### Community 61 - "B22 — Backend deployment prep"
Cohesion: 0.22
Nodes (8): shutdown(), B22 — Backend deployment prep, Changed files, Handoff to S04, Known issues, Production env variables the user must provide, Verification (2026-12-10), What was done

### Community 62 - "studio.service.ts"
Cohesion: 0.11
Nodes (35): listTracks(), blankToNull(), coverOf(), createStudioRouter(), missingAudio(), noChanges(), Actor, AlbumInput (+27 more)

### Community 63 - "factories.ts"
Cohesion: 0.05
Nodes (55): PLAY_RATE_LIMIT_PER_MINUTE, SEARCH_RATE_LIMIT_PER_MINUTE, db, requestFrom(), assertSafeTestDatabaseUrl(), LOCAL_HOSTS, db, MP3 (+47 more)

### Community 64 - "router.tsx"
Cohesion: 0.16
Nodes (17): App(), AppRoutes(), ConnectedAlbumPage(), ConnectedArtistPage(), ConnectedHomePage(), ConnectedSearchPage(), NotFoundPage(), ShellRouteViewProps (+9 more)

### Community 65 - "storage.test.ts"
Cohesion: 0.06
Nodes (38): MediaContext, ascii(), AUDIO_FAMILY, DetectedMedia, invalid(), sniffAudio(), sniffImage(), UploadedFile (+30 more)

### Community 67 - "AuthGuard.tsx"
Cohesion: 0.11
Nodes (37): AuthLayout(), AuthLayoutProps, MainLayout(), MainLayoutProps, MobileBottomChrome(), MobileLayout(), MobileNavDrawer(), MobileNavDrawerProps (+29 more)

### Community 69 - "normalizeAxiosError"
Cohesion: 0.27
Nodes (11): useAbortController(), AsyncRequestState, useAsyncRequest(), ApiClientError, ApiClientErrorInit, isAbortError(), isApiErrorEnvelope(), normalizeAxiosError() (+3 more)

### Community 71 - "playlists.service.ts"
Cohesion: 0.26
Nodes (17): createPlaylistsRouter(), addTrack(), bumpVersion(), createPlaylist(), deletePlaylist(), getPlaylist(), isUuid(), lockUser() (+9 more)

### Community 72 - "playerReducer.ts"
Cohesion: 0.20
Nodes (19): activateIndex(), advanceTrack(), allocateQueueId(), buildQueueItems(), buildShuffledQueue(), clampPosition(), clampVolume(), createDeterministicRng() (+11 more)

### Community 73 - "useHomeData.ts"
Cohesion: 0.30
Nodes (11): RecordResult, HomeHero(), HomeHeroProps, useHomeData(), UseHomeDataResult, fetchHomeCatalog(), fetchRecentHomeHistory(), Changed files (+3 more)

### Community 74 - "B05 — Search API (PostgreSQL search on PUBLISHED catalog)"
Cohesion: 0.15
Nodes (12): escapeLike(), B05 — Search API (PostgreSQL search on PUBLISHED catalog), Changed files, Handoff, Tests, Verification (final run, 2026-12-09, `minh_be`, PostgreSQL 17 `melofy_test` on port 5433), What was built, B21 — Backend integration, OpenAPI v2.0.0 and RBAC/security QA (+4 more)

### Community 78 - "lucide-react"
Cohesion: 0.50
Nodes (5): AlbumHeader(), formatAlbumTotalDuration(), AlbumCard(), formatPlayCount(), formatReleaseYear()

### Community 79 - "PlayerRuntime.tsx"
Cohesion: 0.24
Nodes (10): isJsdomEnvironment(), monotonicNow(), PlayerRuntime(), usePlayerDispatch(), monotonicNow(), nextRuntimeUuid(), PLAYBACK_TICK_INTERVAL_MS, usePlaybackTimer() (+2 more)

### Community 80 - "usePlaybackSessionTracker.ts"
Cohesion: 0.33
Nodes (9): HISTORY_RETRY_DELAY_MS, isRetryableTrackingError(), MAX_HISTORY_RETRIES, usePlaybackSessionTracker(), GuestPlayCreatePayload, HistoryCreatePayload, recordGuestTrackPlay(), recordPlaybackHistory() (+1 more)

### Community 81 - "design-system.test.tsx"
Cohesion: 0.15
Nodes (21): QueueItemRow(), QueueItemRowProps, QueuePage(), QUICK_ADD_DEMO_TRACKS, Button(), ConfirmDialog(), ConfirmDialogProps, Input() (+13 more)

### Community 82 - "Backend QA — Melofy API v2.0.0 (B21)"
Cohesion: 0.20
Nodes (9): Backend QA — Melofy API v2.0.0 (B21), Dead code removed in B21, Gate results, Integration tests per file, Known issues / follow-ups, Live smoke run (built server, `node dist/server.js`, port 3001, `melofy_dev`), `npm audit`, OpenAPI v2.0.0 reconciliation (+1 more)

### Community 85 - "A06 — Home page"
Cohesion: 0.25
Nodes (7): A06 — Home page, Acceptance criteria checked, API contract version / impact, Commands + actual exit codes, Handoff to B / Next step for A, Known issues and blockers, Skipped checks & reasons

### Community 86 - "A08 — Artist detail page"
Cohesion: 0.25
Nodes (7): A08 — Artist detail page, Acceptance criteria checked, API contract version / impact, Commands + actual exit codes, Handoff to B / Next step for A, Known issues and blockers, Skipped checks & reasons

### Community 87 - "A09 — Album detail page"
Cohesion: 0.25
Nodes (7): A09 — Album detail page, Acceptance criteria checked, API contract version / impact, Commands + actual exit codes, Handoff to B / Next step for A, Known issues and blockers, Skipped checks & reasons

### Community 90 - "A07 — Search page and debounce"
Cohesion: 0.22
Nodes (8): A07 — Search page and debounce, Acceptance criteria checked, API contract version / impact, Changed files, Commands + actual exit codes, Handoff to B / Next step for A, Known issues and blockers, Skipped checks & reasons

### Community 91 - "A10 — Player reducer and playback controls"
Cohesion: 0.29
Nodes (6): A10 — Player reducer and playback controls, Acceptance criteria checked, API contract version / impact, Commands + actual exit codes, Known issues and blockers, Skipped checks & reasons

### Community 92 - "B06 — Artist API (detail + albums + PUBLISHED tracks)"
Cohesion: 0.29
Nodes (6): B06 — Artist API (detail + albums + PUBLISHED tracks), Changed files, Handoff, Tests, Verification (final run, 2026-12-09, `minh_be`, PostgreSQL 17 `melofy_test` on port 5433), What was built

### Community 93 - "B07 — Album API (detail + ordered PUBLISHED tracks)"
Cohesion: 0.29
Nodes (6): B07 — Album API (detail + ordered PUBLISHED tracks), Changed files, Handoff, Tests, Verification (final run, 2026-12-09, `minh_be`, PostgreSQL 17 `melofy_test` on port 5433), What was built

### Community 94 - "B09B — Backend cleanup Spotify, schema v2.0.0, RBAC & CC0 seed"
Cohesion: 0.29
Nodes (6): B09B — Backend cleanup Spotify, schema v2.0.0, RBAC & CC0 seed, Changed files, Handoff, Tests, Verification (final run, 2026-12-09, `minh_be`, PostgreSQL 17 `melofy_test` on port 5433), What was built

### Community 95 - "B11 — Account profile, Creator request submit & account deletion"
Cohesion: 0.29
Nodes (6): B11 — Account profile, Creator request submit & account deletion, Changed files, Handoff, Tests, Verification (final run, 2026-12-09, `minh_be`, PostgreSQL 17 `melofy_test` on port 5433), What was built

### Community 96 - "B12 — Playlist list and create API"
Cohesion: 0.29
Nodes (6): B12 — Playlist list and create API, Changed files, Handoff, Tests, Verification (final run, 2026-12-09, `minh_be`, PostgreSQL 17 `melofy_test` on port 5433), What was built

### Community 97 - "B13 — Playlist detail, update and delete API"
Cohesion: 0.29
Nodes (6): B13 — Playlist detail, update and delete API, Changed files, Handoff, Tests, Verification (final run, 2026-12-09, `minh_be`, PostgreSQL 17 `melofy_test` on port 5433), What was built

### Community 98 - "B14 — Playlist track mutations and reorder"
Cohesion: 0.29
Nodes (6): B14 — Playlist track mutations and reorder, Changed files, Handoff, Tests, Verification (final run, 2026-12-09, `minh_be`, PostgreSQL 17 `melofy_test` on port 5433), What was built

### Community 99 - "B15 — Liked Songs API"
Cohesion: 0.29
Nodes (6): B15 — Liked Songs API, Changed files, Handoff, Tests, Verification (final run, 2026-12-09, `minh_be`, PostgreSQL 17 `melofy_test` on port 5433), What was built

### Community 100 - "B17 — User preferences API"
Cohesion: 0.29
Nodes (6): B17 — User preferences API, Changed files, Handoff, Tests, Verification (final run, 2026-12-09, `minh_be`, PostgreSQL 17 `melofy_test` on port 5433), What was built

### Community 103 - "B16 — Recently Played & transactional playCount API"
Cohesion: 0.29
Nodes (6): B16 — Recently Played & transactional playCount API, Changed files, Handoff, Tests, Verification (final run, 2026-12-09, `minh_be`, PostgreSQL 17 `melofy_test` on port 5433), What was built

### Community 104 - "B18 — Top Tracks & Top Artists API (real play counts)"
Cohesion: 0.33
Nodes (5): B18 — Top Tracks & Top Artists API (real play counts), Changed files, Tests, Verification (final run, 2026-12-09, `minh_be`, PostgreSQL 17 `melofy_test` on port 5433), What was built

### Community 105 - "B19 — Creator Studio API (Artist/Album CRUD & MP3 upload, immediately PUBLISHED)"
Cohesion: 0.20
Nodes (9): playCount(), Cross-feature flow (`e2e-rbac.test.ts`, real PostgreSQL + real `LocalStorage` in a temp dir), Handoff, B19 — Creator Studio API (Artist/Album CRUD & MP3 upload, immediately PUBLISHED), Changed files, Handoff, Tests, Verification (final run, 2026-12-09, `minh_be`, PostgreSQL 17 `melofy_test` on port 5433) (+1 more)

### Community 106 - "A14B — Frontend cleanup Spotify, real `<audio>` player, playCount & RoleGuard"
Cohesion: 0.40
Nodes (4): A14B — Frontend cleanup Spotify, real `<audio>` player, playCount & RoleGuard, Handoff, Key Files Updated, Verification & Checks

## Knowledge Gaps
- **2 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `vitest` connect `vitest` to `src/index.ts`, `auth.controller.ts`, `web/package.json`, `integration/http.ts`, `contracts.ts`, `mockStore.ts`, `package.json`, `services/index.ts`, `auth.service.ts`, `google-oauth.test.ts`, `contractMockAdapter.ts`, `integration/auth.test.ts`, `prisma.ts`, `src/index.ts`, `factories.ts`, `router.tsx`, `storage.test.ts`, `playerReducer.ts`, `design-system.test.tsx`?**
  _High betweenness centrality (0.112) - this node is a cross-community bridge._
- **Are the 2 inferred relationships involving `AppError` (e.g. with `Changed files` and `Changed files`) actually correct?**
  _`AppError` has 2 INFERRED edges - model-reasoned connections that need verification._
- **Should `components/index.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.1191919191919192 - nodes in this community are weakly interconnected._
- **Why does `TrackDto` connect `useArtistDetail.ts` to `components/index.ts`, `player/index.ts`, `dtos.ts`, `mockStore.ts`, `installMockApiRoutes.ts`, `vitest`, `useSearchCatalog.ts`, `UserRole`, `AuthMeDto`, `contractMockAdapter.ts`, `router.tsx`, `prisma.ts`, `Melofy — Team Decisions & Contract Change Log`, `music.service.ts`, `studio.service.ts`, `factories.ts`, `playerReducer.ts`, `lucide-react`, `PlayerRuntime.tsx`, `design-system.test.tsx`, `A10 — Player reducer and playback controls`?**
  _High betweenness centrality (0.046) - this node is a cross-community bridge._
- **Are the 5 inferred relationships involving `TrackDto` (e.g. with `API contract version / impact` and `API contract version / impact`) actually correct?**
  _`TrackDto` has 5 INFERRED edges - model-reasoned connections that need verification._
- **Should `dtos.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.05585106382978723 - nodes in this community are weakly interconnected._
- **Why does `express` connect `express` to `api/package.json`, `storage.test.ts`, `google-oauth.test.ts`, `auth.controller.ts`, `integration/http.ts`, `prisma.ts`, `api/package.json`, `src/index.ts`, `music.service.ts`, `integration/auth.test.ts`, `factories.ts`?**
  _High betweenness centrality (0.036) - this node is a cross-community bridge._