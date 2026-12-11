# Graph Report - Melofy  (2026-12-11)

## Corpus Check
- 299 files · ~139,534 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 11 file(s) not represented in the graph (top: (none) 5, .example 2, .dockerignore 1)

## Summary
- 1995 nodes · 5411 edges · 108 communities (105 shown, 3 thin omitted)
- Extraction: 95% EXTRACTED · 5% INFERRED · 0% AMBIGUOUS · INFERRED: 277 edges (avg confidence: 0.94)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `97fd8dd1`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- components/index.ts
- PlayerContext.tsx
- dtos.ts
- src/index.ts
- auth.controller.ts
- web/package.json
- integration/http.ts
- contracts.ts
- TrackDto
- installMockApiRoutes.ts
- package.json
- AuthContext.tsx
- services/index.ts
- router.tsx
- useSearchCatalog.ts
- google-oauth.test.ts
- 5. Step by step
- health.service.ts
- Changed files
- api/package.json
- postgres
- TrackStatus
- Badge
- scripts
- steps
- schema-constraints.test.ts
- contractMockAdapter.ts
- shared/package.json
- compilerOptions
- Algorithm (shared reference for B23)
- Melofy — Implementation Plan
- devDependencies
- useArtistDetail.ts
- B09 — Google OAuth
- design-system.test.tsx
- S00 — Workspace audit and implementation plan
- tsconfig.base.json
- Melofy — Your music. Your mood.
- web/tsconfig.json
- S05 — Recommendations contract (`v2.1.0`, `CR-002`)
- playback-timer.test.tsx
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
- integration/http.ts
- usePlayerActions
- storage.test.ts
- demo-catalog.test.ts
- A03 — App shell and navigation
- music.routes.ts
- recommendations.service.ts
- recommendations.test.tsx
- playlists.service.ts
- playerReducer.ts
- HomePage.tsx
- B05 — Search API (PostgreSQL search on PUBLISHED catalog)
- A14 — Login, OAuth result and auth guards
- B04 — Home catalog & public Guest/User play-count tracking API
- B20 — Admin Moderation & RBAC API
- music.test.ts
- PlayerRuntime.tsx
- usePlaybackSessionTracker.ts
- 3. Fixed Tech Stack & Architecture
- Backend QA — Melofy API v2.0.0 (B21)
- top.service.ts
- api/package.json
- A06 — Home page
- A08 — Artist detail page
- A09 — Album detail page
- users.test.ts
- recommendations.test.ts
- A07 — Search page and debounce
- catalog.repository.ts
- B06 — Artist API (detail + albums + PUBLISHED tracks)
- B09B — Backend cleanup Spotify, schema v2.0.0, RBAC & CC0 seed
- S02B — Cleanup Spotify & upgrade contract/schema to v2.0.0
- B11 — Account profile, Creator request submit & account deletion
- B12 — Playlist list and create API
- B13 — Playlist detail, update and delete API
- B14 — Playlist track mutations and reorder
- B15 — Liked Songs API
- B17 — User preferences API
- usePlayAlbum.ts
- B23 — Recommendations backend
- B16 — Recently Played & transactional playCount API
- B18 — Top Tracks & Top Artists API (real play counts)
- B19 — Creator Studio API (Artist/Album CRUD & MP3 upload, immediately PUBLISHED)
- A14B — Frontend cleanup Spotify, real `<audio>` player, playCount & RoleGuard
- seed/README.md

## God Nodes (most connected - your core abstractions)
1. `AppError` - 66 edges
2. `react` - 47 edges
3. `vitest` - 47 edges
4. `TrackDto` - 43 edges
5. `express` - 42 edges
6. `cn()` - 41 edges
7. `react-router-dom` - 38 edges
8. `lucide-react` - 34 edges
9. `Badge()` - 32 edges
10. `AlbumDto` - 30 edges

## Surprising Connections (you probably didn't know these)
- `Skipped checks & reasons` --references--> `contractMockAdapter()`  [INFERRED]
  docs/tasks/A06.md → apps/web/tests/helpers/mocks/contractMockAdapter.ts
- `Skipped checks & reasons` --references--> `contractMockAdapter()`  [INFERRED]
  docs/tasks/A07.md → apps/web/tests/helpers/mocks/contractMockAdapter.ts
- `API contract version / impact` --references--> `contractMockAdapter()`  [INFERRED]
  docs/tasks/A08.md → apps/web/tests/helpers/mocks/contractMockAdapter.ts
- `Skipped checks & reasons` --references--> `contractMockAdapter()`  [INFERRED]
  docs/tasks/A08.md → apps/web/tests/helpers/mocks/contractMockAdapter.ts
- `API contract version / impact` --references--> `contractMockAdapter()`  [INFERRED]
  docs/tasks/A09.md → apps/web/tests/helpers/mocks/contractMockAdapter.ts

## Import Cycles
- None detected.

## Communities (108 total, 3 thin omitted)

### Community 0 - "components/index.ts"
Cohesion: 0.09
Nodes (43): NowPlayingPanelProps, QueueItemRow(), QueueItemRowProps, AlbumCardProps, BadgeProps, BadgeTone, TONE_CLASSES, ButtonProps (+35 more)

### Community 1 - "PlayerContext.tsx"
Cohesion: 0.19
Nodes (17): generateRuntimeId(), PlayerActions, PlayerDispatchContext, PlayerDispatchValue, PlayerMetaState, PlayerProgressContext, PlayerProgressState, PlayerProvider() (+9 more)

### Community 2 - "dtos.ts"
Cohesion: 0.18
Nodes (14): Handoff, What was built, Changed & Cleaned Files (`S02B` Scope Only), AdminTrackModerationDto, AdminUserDto, CreatorRequestDto, GuestPlayResultDto, LikedTrackEntryDto (+6 more)

### Community 3 - "src/index.ts"
Cohesion: 0.10
Nodes (39): UserRecord, AppProvidersProps, THEME_OPTIONS, ThemeSegmentedControl(), THEME_LABELS, ThemeToggle(), THEME_CYCLE_ORDER, ThemeContext (+31 more)

### Community 4 - "auth.controller.ts"
Cohesion: 0.06
Nodes (70): GoogleOAuthConfig, googleOAuthConfig(), isUniqueViolation(), Database, DbClient, createAuthController(), devDemoBodySchema, OAUTH_BINDING_COOKIE (+62 more)

### Community 5 - "web/package.json"
Cohesion: 0.06
Nodes (42): dependencies, lucide-react@^1.87.0, @melofy/shared@1.0.0, react@^19.3.1, react-dom@^19.3.1, react-router-dom@^7.18.7, sonner@^2.0.8, devDependencies (+34 more)

### Community 6 - "integration/http.ts"
Cohesion: 0.07
Nodes (40): booleanFlag, envSchema, loadConfig(), adapterErrorKind(), mapDatabaseError(), UNAVAILABLE_CODES, UNAVAILABLE_KINDS, createDatabaseProbe() (+32 more)

### Community 7 - "contracts.ts"
Cohesion: 0.06
Nodes (41): AdminTrackVisibilitySchema, AdminUserRolePatchSchema, AlbumDtoSchema, ArtistDtoSchema, AuthProviderSchema, CreatorAlbumUpsertSchema, CreatorArtistUpsertSchema, CreatorRequestCreateSchema (+33 more)

### Community 9 - "TrackDto"
Cohesion: 0.27
Nodes (16): AlbumHeader(), AlbumHeaderProps, formatAlbumTotalDuration(), mergeUniqueTracks(), useAlbumDetail(), UseAlbumDetailResult, AlbumPageProps, DEFAULT_ALBUM_TRACKS_LIMIT (+8 more)

### Community 10 - "installMockApiRoutes.ts"
Cohesion: 0.07
Nodes (34): DEMO_LISTENERS, main(), SEED_DIR, seedDurationMs(), DEV_DEMO_ADMIN, DEV_DEMO_CREATOR, DEV_DEMO_SECONDARY_USER, DEV_DEMO_USER (+26 more)

### Community 11 - "package.json"
Cohesion: 0.06
Nodes (36): devDependencies, eslint@^10.16.0, @eslint/js@^10.0.1, prettier@^3.7.4, @types/node@^24.10.1, typescript@^5.9.3, typescript-eslint@^8.74.0, vitest@^4.0.18 (+28 more)

### Community 12 - "AuthContext.tsx"
Cohesion: 0.15
Nodes (32): AuthContext, AuthContextValue, AuthProvider(), AuthProviderProps, useAuth(), useOptionalAuth(), GoogleMark(), LoginPage() (+24 more)

### Community 13 - "services/index.ts"
Cohesion: 0.15
Nodes (28): axios@^1.22.0, useAbortController(), AsyncRequestState, useAsyncRequest(), axios, AxiosRequestConfig, createApiClient(), CreateApiClientOptions (+20 more)

### Community 14 - "router.tsx"
Cohesion: 0.17
Nodes (22): App(), AppProviders(), ThemedToaster(), AppRoutes(), ConnectedAlbumPage(), ConnectedArtistPage(), ConnectedHomePage(), ConnectedSearchPage() (+14 more)

### Community 15 - "useSearchCatalog.ts"
Cohesion: 0.19
Nodes (20): SearchResultsSectionProps, createOfflineError(), EMPTY_GROUP_ERRORS, EMPTY_GROUP_LOADING, GROUP_TO_SEARCH_TYPE, GroupLoadMoreState, isOfflineBrowser(), mergeUniqueGroup() (+12 more)

### Community 16 - "google-oauth.test.ts"
Cohesion: 0.21
Nodes (11): callback(), config, cookieValue(), db, FakeGoogle, KeyPair, loginAs(), setCookies() (+3 more)

### Community 17 - "5. Step by step"
Cohesion: 0.14
Nodes (13): 1. How the pieces fit, 2. The Docker image, 3. Environment variables, 4. Reverse proxy (`TRUST_PROXY`), 5.1 PostgreSQL, 5.2 Cloudflare R2, 5.3 Google OAuth, 5.4 Render (+5 more)

### Community 18 - "health.service.ts"
Cohesion: 0.18
Nodes (14): createHealthController(), createHealthRouter(), DatabaseProbe, getHealth(), isDatabaseReady(), Acceptance criteria checked, API contract version / impact, B01 — Express API scaffold (+6 more)

### Community 19 - "Changed files"
Cohesion: 0.18
Nodes (11): requireOwned(), createTestDb(), resetDb(), db, Acceptance criteria checked, API contract version / impact, B03 — Repository and test database infrastructure, Commands + actual exit codes (+3 more)

### Community 20 - "api/package.json"
Cohesion: 0.13
Nodes (15): dependencies, express@^5.3.0, helmet@^8.3.0, jose@^6.3.0, multer@^2.5.0, music-metadata@^13.2.0, pg@^8.23.1, @prisma/client@^7.10.1 (+7 more)

### Community 21 - "postgres"
Cohesion: 0.11
Nodes (17): POSTGRES_DB, POSTGRES_PASSWORD, POSTGRES_USER, interval, retries, test, timeout, name (+9 more)

### Community 22 - "TrackStatus"
Cohesion: 0.15
Nodes (15): TrackOverrides, OAuthIntent, 1. Core Architectural Rules, 2. Enum Types, 3. Entity-Relationship Overview, 4.1 Identity, Sessions & Preferences, 4.2 Creator Upgrade Requests (`creator_requests`), 4.3 Music Catalog & Self-Hosted Media (+7 more)

### Community 23 - "Badge"
Cohesion: 0.13
Nodes (32): SessionRecord, NowPlayingPanel(), AuthLayout(), AuthLayoutProps, MainLayout(), MainLayoutProps, MobileBottomChrome(), MobileLayout() (+24 more)

### Community 24 - "scripts"
Cohesion: 0.12
Nodes (17): scripts, build, db:deploy, db:down, db:generate, db:migrate, db:seed, db:up (+9 more)

### Community 25 - "steps"
Cohesion: 0.12
Nodes (16): jobs, verify, name, on, pull_request, push, branches, branches (+8 more)

### Community 26 - "schema-constraints.test.ts"
Cohesion: 0.14
Nodes (8): assertSafeTestDatabaseUrl(), LOCAL_HOSTS, TRUNCATE_ALL_SQL, setup(), createTestPool(), sqlState(), truncateAll(), vitest

### Community 27 - "contractMockAdapter.ts"
Cohesion: 0.10
Nodes (14): buildErrorResponse(), buildSuccessResponse(), contractMockAdapter(), getQueryParams(), mockRecommendations(), nextMockUuid(), nextRequestId(), normalizePath() (+6 more)

### Community 28 - "shared/package.json"
Cohesion: 0.14
Nodes (14): dependencies, zod@^4.6.7, exports, zod, main, name, private, scripts (+6 more)

### Community 29 - "compilerOptions"
Cohesion: 0.13
Nodes (15): compilerOptions, esModuleInterop, forceConsistentCasingInFileNames, isolatedModules, lib, module, moduleResolution, noFallthroughCasesInSwitch (+7 more)

### Community 30 - "Algorithm (shared reference for B23)"
Cohesion: 0.10
Nodes (19): A25 — Recommendations UI, Algorithm (shared reference for B23), B23 — Recommendations backend, Contract additions (minor version bump, additive only), Done when, Done when, Done when, Endpoints (+11 more)

### Community 31 - "Melofy — Implementation Plan"
Cohesion: 0.11
Nodes (18): 1.1 Repository State, 1.2 Local Toolchain & Environment Checks, 1. Workspace & Environment Audit, 2. Product Scope, Demo-First Baseline & Hard Boundaries, 4. Ownership, Branching & Coordination Protocol, 5. Master Task Breakdown & Dependency Plan, 6.1 Testing & Quality Gates, 6.2 Core Threat Model & Mitigations (+10 more)

### Community 32 - "devDependencies"
Cohesion: 0.13
Nodes (14): devDependencies, prisma@^7.10.1, supertest@^7.3.2, tsx@^4.23.15, @types/express@^5.0.6, @types/multer@^2.3.0, @types/pg@^8.23.1, @types/supertest@^7.2.1 (+6 more)

### Community 33 - "useArtistDetail.ts"
Cohesion: 0.26
Nodes (14): ArtistHeaderProps, loadTracksForAlbums(), mergeUniqueById(), useArtistDetail(), UseArtistDetailResult, DEFAULT_ARTIST_ALBUMS_LIMIT, fetchAlbumTracksForArtist(), fetchArtistAlbums() (+6 more)

### Community 34 - "B09 — Google OAuth"
Cohesion: 0.05
Nodes (35): A01 — Frontend scaffold, Acceptance criteria checked, API contract version / impact, Changed files, Commands + actual exit codes, Handoff to B / Next step for A, Known issues and blockers, Skipped checks & reasons (+27 more)

### Community 35 - "design-system.test.tsx"
Cohesion: 0.15
Nodes (33): AlbumPage(), AlbumSkeleton(), ArtistHeader(), ArtistPage(), ArtistSkeleton(), formatGroupCount(), GroupPaginationFooter(), SearchResultsSection() (+25 more)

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

### Community 40 - "S05 — Recommendations contract (`v2.1.0`, `CR-002`)"
Cohesion: 0.28
Nodes (8): Known issues (pre-existing, not caused by S05), Next, S05 — Recommendations contract (`v2.1.0`, `CR-002`), Verification (actual results), What was done, CR-002 — Listening-based track recommendations (`v2.1.0`), RecommendedTrackItemDto, RecommendationReason

### Community 41 - "playback-timer.test.tsx"
Cohesion: 0.11
Nodes (23): AuthSessionProvider(), apiClient, LocationTracker(), renderAlbum(), LocationTracker(), renderArtist(), addMockFaultRule(), clearMockFaultRules() (+15 more)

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
Cohesion: 0.18
Nodes (15): listCreatorRequests(), listTracks(), listUsers(), reviewCreatorRequest(), setRole(), setVisibility(), toAdminUserDto(), trackNotFound() (+7 more)

### Community 49 - "Melofy — Team Decisions & Contract Change Log"
Cohesion: 0.29
Nodes (6): 2. Change Request Template (For Post-S01 Contract Edits), 3. Approved Post-S01 Contract Upgrades, 3. Change Requests, CR-001 — Error codes for oversized body and unexpected server errors, CR-001 — Self-Hosted Audio, Real Play Counts & 4-Role RBAC (`v2.0.0`), Melofy — Team Decisions & Contract Change Log

### Community 50 - "tsconfig.build.json"
Cohesion: 0.29
Nodes (6): compilerOptions, noEmit, outDir, rootDir, extends, include

### Community 51 - "compilerOptions"
Cohesion: 0.29
Nodes (7): compilerOptions, jsx, lib, module, moduleResolution, noEmit, types

### Community 52 - "A02 — Design system and reusable components"
Cohesion: 0.13
Nodes (12): A02 — Design system and reusable components, Acceptance criteria checked, Commands + actual exit codes, Handoff to B / Next step for A, Known issues and blockers, Skipped checks & reasons, B07 — Album API (detail + ordered PUBLISHED tracks), Changed files (+4 more)

### Community 53 - "3. Endpoints Overview"
Cohesion: 0.17
Nodes (11): 1. Conventions, Envelopes & Security, 2. Error Codes (`ErrorCode`), 3.1 System & Authentication, 3.2 Public Catalog, Media Streaming & Play Counts, 3.2b Track Recommendations (`v2.1.0`, `CR-002`), 3.3 Playlists, Liked Tracks & Playback History (`USER+`), 3.4 Creator Upgrade Requests (`USER` -> `CREATOR`) & Creator Studio (`CREATOR | ADMIN`), 3.5 Admin Moderation & Governance (`ADMIN`) (+3 more)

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
Cohesion: 0.10
Nodes (34): albumCreate, albumPatch, artistPatch, blankToNull(), coverOf(), createStudioRouter(), missingAudio(), noChanges() (+26 more)

### Community 59 - "express"
Cohesion: 0.19
Nodes (34): API_PREFIX, createApp(), createAdminRouter(), pageQuery, requestQuery, trackQuery, SESSION_COOKIE, createCreatorRequestsRouter() (+26 more)

### Community 60 - "music.service.ts"
Cohesion: 0.14
Nodes (27): getAlbum, getArtist, getHome(), getTrack(), group(), IP_HASH_KEY, listAlbumTracks(), listArtistAlbums() (+19 more)

### Community 61 - "B22 — Backend deployment prep"
Cohesion: 0.22
Nodes (8): shutdown(), B22 — Backend deployment prep, Changed files, Handoff to S04, Known issues, Production env variables the user must provide, Verification (2026-12-10), What was done

### Community 62 - "studio.service.ts"
Cohesion: 0.15
Nodes (26): Actor, AlbumInput, ArtistInput, createAlbum(), createArtist(), deleteAlbum(), deleteArtist(), deleteTrack() (+18 more)

### Community 63 - "integration/http.ts"
Cohesion: 0.12
Nodes (20): SEED_MEDIA_DIR, db, MP3, upload(), createPlaylist(), APP_URL, as(), Method (+12 more)

### Community 64 - "usePlayerActions"
Cohesion: 0.15
Nodes (25): MiniProgressStrip(), MobileMiniPlayer(), PlayerBar(), PlayerProgressBar(), PlayerProgressBarProps, usePlayerActions(), usePlayerDispatch(), usePlayerProgress() (+17 more)

### Community 65 - "storage.test.ts"
Cohesion: 0.09
Nodes (23): AppDependencies, AppConfig, AuthControllerDeps, GoogleOidcClient, MediaContext, createStorage(), DEFAULT_UPLOAD_DIR, isManagedKey() (+15 more)

### Community 66 - "demo-catalog.test.ts"
Cohesion: 0.22
Nodes (10): getWebSharedSmokeSummary(), DEMO_ALBUMS, DEMO_ARTISTS, DEMO_HOME_FEATURED, DEMO_TRACKS, findDemoAlbumById(), findDemoArtistById(), findDemoTrackById() (+2 more)

### Community 67 - "A03 — App shell and navigation"
Cohesion: 0.29
Nodes (6): A03 — App shell and navigation, Acceptance criteria checked, Commands + actual exit codes, Handoff to B / Next step for A, Known issues and blockers, Skipped checks & reasons

### Community 68 - "music.routes.ts"
Cohesion: 0.14
Nodes (7): groupOffset, pageQuery, PLAY_RATE_LIMIT_PER_MINUTE, RECOMMENDATION_RATE_LIMIT_PER_MINUTE, SEARCH_RATE_LIMIT_PER_MINUTE, searchQuery, topQuery

### Community 69 - "recommendations.service.ts"
Cohesion: 0.15
Nodes (22): getTop(), BY_POPULARITY, byArtists(), coListened(), coListenedForUser(), coListenedWith(), fill(), forYou() (+14 more)

### Community 70 - "recommendations.test.tsx"
Cohesion: 0.12
Nodes (3): byPlays, renderQueue(), [top1, top2]

### Community 71 - "playlists.service.ts"
Cohesion: 0.16
Nodes (25): historyInclude, HistoryInput, listHistory(), loadItem(), recordPlay(), resolveExisting(), createPlaylistsRouter(), addTrack() (+17 more)

### Community 72 - "playerReducer.ts"
Cohesion: 0.19
Nodes (19): play(), activateIndex(), advanceTrack(), allocateQueueId(), buildQueueItems(), buildShuffledQueue(), clampPosition(), createDeterministicRng() (+11 more)

### Community 73 - "HomePage.tsx"
Cohesion: 0.06
Nodes (28): RecordResult, HomeHero(), HomeHeroProps, useHomeData(), UseHomeDataResult, HomePage(), HomePageProps, HomeSkeleton() (+20 more)

### Community 74 - "B05 — Search API (PostgreSQL search on PUBLISHED catalog)"
Cohesion: 0.14
Nodes (13): escapeLike(), hashIp(), B05 — Search API (PostgreSQL search on PUBLISHED catalog), Changed files, Handoff, Tests, Verification (final run, 2026-12-09, `minh_be`, PostgreSQL 17 `melofy_test` on port 5433), What was built (+5 more)

### Community 75 - "A14 — Login, OAuth result and auth guards"
Cohesion: 0.17
Nodes (11): AuthSessionContextValue, API contract version / impact, A14 — Login, OAuth result and auth guards, Acceptance criteria checked, API contract version / impact, Commands + actual exit codes, Handoff to B / Next step for A, Known issues and blockers (+3 more)

### Community 76 - "B04 — Home catalog & public Guest/User play-count tracking API"
Cohesion: 0.33
Nodes (5): B04 — Home catalog & public Guest/User play-count tracking API, Changed files, Tests, Verification (final run, 2026-12-09, `minh_be`, PostgreSQL 17 `melofy_test` on port 5433), What was built

### Community 77 - "B20 — Admin Moderation & RBAC API"
Cohesion: 0.33
Nodes (5): B20 — Admin Moderation & RBAC API, Changed files, Handoff, Tests, Verification (final run, 2026-12-09, `minh_be`, PostgreSQL 17 `melofy_test` on port 5433)

### Community 78 - "music.test.ts"
Cohesion: 0.26
Nodes (9): createAlbum(), createArtist(), createCatalog(), createTrack(), db, seedCatalog(), seedCatalog(), db (+1 more)

### Community 79 - "PlayerRuntime.tsx"
Cohesion: 0.36
Nodes (8): isJsdomEnvironment(), monotonicNow(), PlayerRuntime(), monotonicNow(), nextRuntimeUuid(), PLAYBACK_TICK_INTERVAL_MS, usePlaybackTimer(), clampVolume()

### Community 80 - "usePlaybackSessionTracker.ts"
Cohesion: 0.38
Nodes (10): HISTORY_RETRY_DELAY_MS, isRetryableTrackingError(), MAX_HISTORY_RETRIES, usePlaybackSessionTracker(), GuestPlayCreatePayload, HistoryCreatePayload, recordGuestTrackPlay(), recordPlaybackHistory() (+2 more)

### Community 81 - "3. Fixed Tech Stack & Architecture"
Cohesion: 0.50
Nodes (4): 3.1 Approved Stack (No Substitutions), 3.2 Target Directory Structure, 3.3 Data Flow & Layering, 3. Fixed Tech Stack & Architecture

### Community 82 - "Backend QA — Melofy API v2.0.0 (B21)"
Cohesion: 0.20
Nodes (9): Backend QA — Melofy API v2.0.0 (B21), Dead code removed in B21, Gate results, Integration tests per file, Known issues / follow-ups, Live smoke run (built server, `node dist/server.js`, port 3001, `melofy_dev`), `npm audit`, OpenAPI v2.0.0 reconciliation (+1 more)

### Community 83 - "top.service.ts"
Cohesion: 0.26
Nodes (11): rankArtists(), Ranked, rankTracks(), recentPlays(), TopQuery, WINDOW_DAYS, ApiPaginated, TopArtistItemDto (+3 more)

### Community 84 - "api/package.json"
Cohesion: 0.18
Nodes (10): @aws-sdk/client-s3@^3.1187.0, @melofy/shared@1.0.0, @prisma/adapter-pg@^7.10.1, @melofy/shared, name, private, type, version (+2 more)

### Community 85 - "A06 — Home page"
Cohesion: 0.25
Nodes (7): A06 — Home page, Acceptance criteria checked, API contract version / impact, Commands + actual exit codes, Handoff to B / Next step for A, Known issues and blockers, Skipped checks & reasons

### Community 86 - "A08 — Artist detail page"
Cohesion: 0.25
Nodes (7): A08 — Artist detail page, Acceptance criteria checked, API contract version / impact, Commands + actual exit codes, Handoff to B / Next step for A, Known issues and blockers, Skipped checks & reasons

### Community 87 - "A09 — Album detail page"
Cohesion: 0.25
Nodes (7): A09 — Album detail page, Acceptance criteria checked, API contract version / impact, Commands + actual exit codes, Handoff to B / Next step for A, Known issues and blockers, Skipped checks & reasons

### Community 88 - "users.test.ts"
Cohesion: 0.25
Nodes (7): db, requestFrom(), createFakeStorage(), Actor, db, submit(), validRequest

### Community 89 - "recommendations.test.ts"
Cohesion: 0.22
Nodes (6): createUser(), signIn(), db, Item, listener(), Res

### Community 90 - "A07 — Search page and debounce"
Cohesion: 0.29
Nodes (6): A07 — Search page and debounce, Acceptance criteria checked, API contract version / impact, Commands + actual exit codes, Known issues and blockers, Skipped checks & reasons

### Community 91 - "catalog.repository.ts"
Cohesion: 0.22
Nodes (8): ALBUM_ORDER, albumInclude, AlbumRow, ArtistRow, creditSelect, PUBLIC_ALBUM, Slice, TrackRow

### Community 92 - "B06 — Artist API (detail + albums + PUBLISHED tracks)"
Cohesion: 0.29
Nodes (6): B06 — Artist API (detail + albums + PUBLISHED tracks), Changed files, Handoff, Tests, Verification (final run, 2026-12-09, `minh_be`, PostgreSQL 17 `melofy_test` on port 5433), What was built

### Community 93 - "B09B — Backend cleanup Spotify, schema v2.0.0, RBAC & CC0 seed"
Cohesion: 0.29
Nodes (6): B09B — Backend cleanup Spotify, schema v2.0.0, RBAC & CC0 seed, Changed files, Handoff, Tests, Verification (final run, 2026-12-09, `minh_be`, PostgreSQL 17 `melofy_test` on port 5433), What was built

### Community 94 - "S02B — Cleanup Spotify & upgrade contract/schema to v2.0.0"
Cohesion: 0.29
Nodes (6): 1. `apps/web` (`npm run typecheck -w @melofy/web` — awaits **`A14B`**), 2. `apps/api` (awaits **`B09B`**), Contract `v2.0.0` Summary (`CR-001`), Expected Temporary Typecheck Breakages (`apps/web` & `apps/api`), S02B — Cleanup Spotify & upgrade contract/schema to v2.0.0, Verification Commands & Actual Results

### Community 95 - "B11 — Account profile, Creator request submit & account deletion"
Cohesion: 0.29
Nodes (6): B11 — Account profile, Creator request submit & account deletion, Changed files, Handoff, Tests, Verification (final run, 2026-12-09, `minh_be`, PostgreSQL 17 `melofy_test` on port 5433), What was built

### Community 96 - "B12 — Playlist list and create API"
Cohesion: 0.22
Nodes (8): B12 — Playlist list and create API, Changed files, Handoff, Tests, Verification (final run, 2026-12-09, `minh_be`, PostgreSQL 17 `melofy_test` on port 5433), What was built, 1. Approved Baseline & S01 Frozen Decisions, PlaylistDetailDto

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

### Community 101 - "usePlayAlbum.ts"
Cohesion: 0.50
Nodes (3): MelofyToasterProps, notify, api

### Community 102 - "B23 — Recommendations backend"
Cohesion: 0.40
Nodes (4): B23 — Recommendations backend, Known issues, Verification (actual results), What was done

### Community 103 - "B16 — Recently Played & transactional playCount API"
Cohesion: 0.29
Nodes (6): B16 — Recently Played & transactional playCount API, Changed files, Handoff, Tests, Verification (final run, 2026-12-09, `minh_be`, PostgreSQL 17 `melofy_test` on port 5433), What was built

### Community 104 - "B18 — Top Tracks & Top Artists API (real play counts)"
Cohesion: 0.20
Nodes (9): playCount(), Cross-feature flow (`e2e-rbac.test.ts`, real PostgreSQL + real `LocalStorage` in a temp dir), B18 — Top Tracks & Top Artists API (real play counts), Changed files, Handoff, Tests, Verification (final run, 2026-12-09, `minh_be`, PostgreSQL 17 `melofy_test` on port 5433), What was built (+1 more)

### Community 105 - "B19 — Creator Studio API (Artist/Album CRUD & MP3 upload, immediately PUBLISHED)"
Cohesion: 0.33
Nodes (5): B19 — Creator Studio API (Artist/Album CRUD & MP3 upload, immediately PUBLISHED), Changed files, Handoff, Tests, Verification (final run, 2026-12-09, `minh_be`, PostgreSQL 17 `melofy_test` on port 5433)

### Community 106 - "A14B — Frontend cleanup Spotify, real `<audio>` player, playCount & RoleGuard"
Cohesion: 0.40
Nodes (4): A14B — Frontend cleanup Spotify, real `<audio>` player, playCount & RoleGuard, Handoff, Key Files Updated, Verification & Checks

## Knowledge Gaps
- **3 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `vitest` connect `schema-constraints.test.ts` to `src/index.ts`, `auth.controller.ts`, `web/package.json`, `integration/http.ts`, `contract.test.ts`, `package.json`, `services/index.ts`, `router.tsx`, `google-oauth.test.ts`, `Changed files`, `design-system.test.tsx`, `playback-timer.test.tsx`, `integration/http.ts`, `usePlayerActions`, `demo-catalog.test.ts`, `recommendations.test.tsx`, `playerReducer.ts`, `music.test.ts`, `users.test.ts`, `recommendations.test.ts`?**
  _High betweenness centrality (0.081) - this node is a cross-community bridge._
- **Are the 2 inferred relationships involving `AppError` (e.g. with `Changed files` and `Changed files`) actually correct?**
  _`AppError` has 2 INFERRED edges - model-reasoned connections that need verification._
- **Should `components/index.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.09114183307731695 - nodes in this community are weakly interconnected._
- **Why does `TrackDto` connect `TrackDto` to `components/index.ts`, `useArtistDetail.ts`, `PlayerContext.tsx`, `design-system.test.tsx`, `demo-catalog.test.ts`, `usePlayAlbum.ts`, `usePlayerActions`, `dtos.ts`, `playerReducer.ts`, `playback-timer.test.tsx`, `useSearchCatalog.ts`, `prisma.ts`, `Melofy — Team Decisions & Contract Change Log`, `TrackStatus`, `S02B — Cleanup Spotify & upgrade contract/schema to v2.0.0`, `catalog.repository.ts`, `music.service.ts`, `studio.service.ts`?**
  _High betweenness centrality (0.035) - this node is a cross-community bridge._
- **Are the 5 inferred relationships involving `TrackDto` (e.g. with `API contract version / impact` and `API contract version / impact`) actually correct?**
  _`TrackDto` has 5 INFERRED edges - model-reasoned connections that need verification._
- **Should `src/index.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.0975177304964539 - nodes in this community are weakly interconnected._
- **Why does `UserRole` connect `Badge` to `dtos.ts`, `src/index.ts`, `auth.controller.ts`, `contracts.ts`, `installMockApiRoutes.ts`, `A14 — Login, OAuth result and auth guards`, `prisma.ts`, `TrackStatus`, `users.test.ts`, `S02B — Cleanup Spotify & upgrade contract/schema to v2.0.0`, `schema-constraints.test.ts`, `express`, `B09B — Backend cleanup Spotify, schema v2.0.0, RBAC & CC0 seed`, `studio.service.ts`, `integration/http.ts`?**
  _High betweenness centrality (0.031) - this node is a cross-community bridge._