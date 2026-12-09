# Graph Report - Melofy  (2026-12-09)

## Corpus Check
- 283 files · ~126,427 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 9 file(s) not represented in the graph (top: (none) 4, .example 2, .toml 1)

## Summary
- 1782 nodes · 5155 edges · 108 communities (107 shown, 1 thin omitted)
- Extraction: 95% EXTRACTED · 5% INFERRED · 0% AMBIGUOUS · INFERRED: 258 edges (avg confidence: 0.94)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `98971831`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- components/index.ts
- player/index.ts
- UserRole
- src/index.ts
- auth.controller.ts
- web/package.json
- app.ts
- contracts.ts
- react-router-dom
- useArtistDetail.ts
- installMockApiRoutes.ts
- package.json
- AuthContext.tsx
- services/index.ts
- react-router-dom
- useSearchCatalog.ts
- google.service.ts
- src/index.ts
- B01 — Express API scaffold
- repository.test.ts
- api/package.json
- postgres
- schema-constraints.test.ts
- A14 — Login, OAuth result and auth guards
- scripts
- steps
- google-oauth.test.ts
- contractMockAdapter.ts
- shared/package.json
- compilerOptions
- integration/auth.test.ts
- Melofy — Implementation Plan
- devDependencies
- storage.service.ts
- S01 — Freeze API contract and data model
- router.tsx
- S00 — Workspace audit and implementation plan
- tsconfig.base.json
- Melofy — Your music. Your mood.
- web/tsconfig.json
- 5. Master Task Breakdown & Dependency Plan
- A01 — Frontend scaffold
- A03 — App shell and navigation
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
- auth.ts
- express
- music.service.ts
- app.ts
- studio.service.ts
- integration/http.ts
- usePlayerActions
- StorageService
- factories.ts
- AuthGuard.tsx
- dtos.ts
- normalizeAxiosError
- MobileLayout.tsx
- playlists.service.ts
- playerReducer.ts
- useHomeData.ts
- B05 — Search API (PostgreSQL search on PUBLISHED catalog)
- artist-page.test.tsx
- music.routes.ts
- dependencies
- lucide-react
- PlayerRuntime.tsx
- usePlaybackSessionTracker.ts
- design-system.test.tsx
- Backend QA — Melofy API v2.0.0 (B21)
- QueuePage.tsx
- scripts
- A06 — Home page
- A08 — Artist detail page
- A09 — Album detail page
- B04 — Home catalog & public Guest/User play-count tracking API
- vitest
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
- B20 — Admin Moderation & RBAC API
- playCount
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
9. `lucide-react` - 33 edges
10. `AlbumDto` - 33 edges

## Surprising Connections (you probably didn't know these)
- `Changed files` --references--> `googleOAuthConfig()`  [INFERRED]
  docs/tasks/B09.md → apps/api/src/config/env.ts
- `Changed files` --references--> `deleteTrack()`  [INFERRED]
  docs/tasks/B20.md → apps/api/src/features/creator/studio.service.ts
- `Known issues` --references--> `DatabaseProbe`  [INFERRED]
  docs/tasks/B01.md → apps/api/src/features/health/health.service.ts
- `Tests` --references--> `parseUpload()`  [INFERRED]
  docs/tasks/B10.md → apps/api/src/features/storage/upload.ts
- `What was built` --references--> `toPage()`  [INFERRED]
  docs/tasks/B04.md → apps/api/src/lib/http.ts

## Import Cycles
- None detected.

## Communities (108 total, 1 thin omitted)

### Community 0 - "components/index.ts"
Cohesion: 0.10
Nodes (36): BadgeProps, BadgeTone, TONE_CLASSES, ButtonProps, ButtonSize, ButtonVariant, SIZE_CLASSES, VARIANT_CLASSES (+28 more)

### Community 1 - "player/index.ts"
Cohesion: 0.16
Nodes (24): NowPlayingPanelProps, PlayerProgressBarProps, generateRuntimeId(), PlayerActions, PlayerDispatchContext, PlayerDispatchValue, PlayerMetaState, PlayerProgressContext (+16 more)

### Community 2 - "UserRole"
Cohesion: 0.07
Nodes (41): Actor, TrackOverrides, AuthContextValue, OAuthIntent, 1. Core Architectural Rules, 2. Enum Types, 3. Entity-Relationship Overview, 4.1 Identity, Sessions & Preferences (+33 more)

### Community 3 - "src/index.ts"
Cohesion: 0.10
Nodes (38): AppProvidersProps, THEME_OPTIONS, ThemeSegmentedControl(), THEME_LABELS, ThemeToggle(), THEME_CYCLE_ORDER, ThemeContext, ThemeContextValue (+30 more)

### Community 4 - "auth.controller.ts"
Cohesion: 0.10
Nodes (36): googleOAuthConfig(), AuthControllerDeps, createAuthController(), devDemoBodySchema, OAUTH_BINDING_COOKIE, oauthResultCode(), ok(), resultUrl() (+28 more)

### Community 5 - "web/package.json"
Cohesion: 0.11
Nodes (22): devDependencies, jsdom@^31.0.1, @playwright/test@^1.65.2, tailwindcss@^4.3.5, @tailwindcss/vite@^4.3.5, @testing-library/jest-dom@^8.0.0, @types/react@^19.3.3, @types/react-dom@^19.3.0 (+14 more)

### Community 6 - "app.ts"
Cohesion: 0.10
Nodes (31): createApp(), booleanFlag, envSchema, loadConfig(), adapterErrorKind(), mapDatabaseError(), UNAVAILABLE_CODES, UNAVAILABLE_KINDS (+23 more)

### Community 7 - "contracts.ts"
Cohesion: 0.09
Nodes (37): AdminTrackVisibilitySchema, AdminUserRolePatchSchema, AlbumDtoSchema, ArtistDtoSchema, AuthProviderSchema, CreatorAlbumUpsertSchema, CreatorArtistUpsertSchema, CreatorRequestCreateSchema (+29 more)

### Community 8 - "react-router-dom"
Cohesion: 0.21
Nodes (17): AuthSessionContextValue, addMockFaultRule(), clearMockFaultRules(), cloneTracks(), createInitialPlaylists(), createInitialState(), getMockState(), MockApiState (+9 more)

### Community 9 - "useArtistDetail.ts"
Cohesion: 0.15
Nodes (29): AlbumHeaderProps, mergeUniqueTracks(), useAlbumDetail(), UseAlbumDetailResult, AlbumPageProps, DEFAULT_ALBUM_TRACKS_LIMIT, fetchAlbumDetail(), fetchAlbumTracks() (+21 more)

### Community 10 - "installMockApiRoutes.ts"
Cohesion: 0.08
Nodes (32): main(), SEED_DIR, seedDurationMs(), DEV_DEMO_ADMIN, DEV_DEMO_CREATOR, DEV_DEMO_SECONDARY_USER, DEV_DEMO_USER, DEV_DEMO_USERS (+24 more)

### Community 11 - "package.json"
Cohesion: 0.06
Nodes (36): devDependencies, eslint@^10.16.0, @eslint/js@^10.0.1, prettier@^3.7.4, @types/node@^24.10.1, typescript@^5.9.3, typescript-eslint@^8.74.0, vitest@^4.0.18 (+28 more)

### Community 12 - "AuthContext.tsx"
Cohesion: 0.17
Nodes (27): AuthContext, AuthProvider(), AuthProviderProps, useAuth(), useOptionalAuth(), GoogleMark(), LoginPage(), OAuthResultPage() (+19 more)

### Community 13 - "services/index.ts"
Cohesion: 0.22
Nodes (18): axios, AxiosRequestConfig, createApiClient(), CreateApiClientOptions, createTypedApiHelpers(), isAuthProbeUrl(), MelofyRequestConfig, MUTATION_METHODS (+10 more)

### Community 14 - "react-router-dom"
Cohesion: 0.18
Nodes (16): App(), AppProviders(), ThemedToaster(), AppRoutes(), NotFoundPage(), rootElement, MelofyToaster(), AuthSessionProvider() (+8 more)

### Community 15 - "useSearchCatalog.ts"
Cohesion: 0.17
Nodes (21): SearchQuery, SearchResultsSectionProps, createOfflineError(), EMPTY_GROUP_ERRORS, EMPTY_GROUP_LOADING, GROUP_TO_SEARCH_TYPE, GroupLoadMoreState, isOfflineBrowser() (+13 more)

### Community 16 - "google.service.ts"
Cohesion: 0.11
Nodes (25): jose@^6.3.0, GoogleOAuthConfig, isUniqueViolation(), createGoogleOidcClient(), GOOGLE_AUTHORIZATION_ENDPOINT, tokenResponseSchema, asRandomToken(), bindingKey() (+17 more)

### Community 17 - "src/index.ts"
Cohesion: 0.14
Nodes (25): albumCreate, albumPatch, artistPatch, blankToNull(), coverOf(), createStudioRouter(), missingAudio(), noChanges() (+17 more)

### Community 18 - "B01 — Express API scaffold"
Cohesion: 0.22
Nodes (8): Acceptance criteria checked, API contract version / impact, B01 — Express API scaffold, Commands + actual exit codes, Handoff to A, Known issues, Sanitized sample responses, Skipped checks & reasons

### Community 19 - "repository.test.ts"
Cohesion: 0.18
Nodes (15): requireOwned(), ensureUser(), findUserById(), createTestDb(), createUser(), resetDb(), db, Acceptance criteria checked (+7 more)

### Community 20 - "api/package.json"
Cohesion: 0.11
Nodes (24): dependencies, @aws-sdk/client-s3@^3.1187.0, express@^5.3.0, helmet@^8.3.0, @melofy/shared@1.0.0, multer@^2.5.0, music-metadata@^13.2.0, pg@^8.23.1 (+16 more)

### Community 21 - "postgres"
Cohesion: 0.11
Nodes (17): POSTGRES_DB, POSTGRES_PASSWORD, POSTGRES_USER, interval, retries, test, timeout, name (+9 more)

### Community 22 - "schema-constraints.test.ts"
Cohesion: 0.17
Nodes (6): assertSafeTestDatabaseUrl(), LOCAL_HOSTS, setup(), createTestPool(), sqlState(), truncateAll()

### Community 23 - "A14 — Login, OAuth result and auth guards"
Cohesion: 0.29
Nodes (6): A14 — Login, OAuth result and auth guards, Acceptance criteria checked, Commands + actual exit codes, Handoff to B / Next step for A, Known issues and blockers, Skipped checks & reasons

### Community 24 - "scripts"
Cohesion: 0.12
Nodes (17): scripts, build, db:deploy, db:down, db:generate, db:migrate, db:seed, db:up (+9 more)

### Community 25 - "steps"
Cohesion: 0.12
Nodes (16): jobs, verify, name, on, pull_request, push, branches, branches (+8 more)

### Community 26 - "google-oauth.test.ts"
Cohesion: 0.23
Nodes (10): callback(), config, cookieValue(), db, KeyPair, loginAs(), setCookies(), signIdToken() (+2 more)

### Community 27 - "contractMockAdapter.ts"
Cohesion: 0.19
Nodes (19): buildErrorResponse(), buildSuccessResponse(), contractMockAdapter(), getQueryParams(), nextMockUuid(), nextRequestId(), normalizePath(), paginate() (+11 more)

### Community 28 - "shared/package.json"
Cohesion: 0.14
Nodes (14): dependencies, zod@^4.6.7, exports, zod, main, name, private, scripts (+6 more)

### Community 29 - "compilerOptions"
Cohesion: 0.13
Nodes (15): compilerOptions, esModuleInterop, forceConsistentCasingInFileNames, isolatedModules, lib, module, moduleResolution, noFallthroughCasesInSwitch (+7 more)

### Community 30 - "integration/auth.test.ts"
Cohesion: 0.38
Nodes (5): config, db, login(), sessionCookie(), tokenOf()

### Community 31 - "Melofy — Implementation Plan"
Cohesion: 0.14
Nodes (14): 1.1 Repository State, 1.2 Local Toolchain & Environment Checks, 1. Workspace & Environment Audit, 2. Product Scope, Demo-First Baseline & Hard Boundaries, 3.1 Approved Stack (No Substitutions), 3.2 Target Directory Structure, 3.3 Data Flow & Layering, 3. Fixed Tech Stack & Architecture (+6 more)

### Community 32 - "devDependencies"
Cohesion: 0.13
Nodes (14): devDependencies, prisma@^7.10.1, supertest@^7.3.2, tsx@^4.23.15, @types/express@^5.0.6, @types/multer@^2.3.0, @types/pg@^8.23.1, @types/supertest@^7.2.1 (+6 more)

### Community 33 - "storage.service.ts"
Cohesion: 0.16
Nodes (11): DEFAULT_UPLOAD_DIR, LOCAL_MEDIA_PREFIX, S3StorageOptions, SEED_MEDIA_DIR, StoredObject, db, MP3, createFakeStorage() (+3 more)

### Community 34 - "S01 — Freeze API contract and data model"
Cohesion: 0.10
Nodes (18): Acceptance criteria checked, API contract version / impact, Changed files, Commands + actual exit codes, Handoff to A + B, Known issues and blockers, S01 — Freeze API contract and data model, Skipped checks & reasons (+10 more)

### Community 35 - "router.tsx"
Cohesion: 0.16
Nodes (37): ConnectedAlbumPage(), ConnectedArtistPage(), ConnectedHomePage(), ConnectedSearchPage(), ShellRouteView(), ShellRouteViewProps, AlbumPage(), AlbumSkeleton() (+29 more)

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

### Community 42 - "A03 — App shell and navigation"
Cohesion: 0.25
Nodes (7): A03 — App shell and navigation, Acceptance criteria checked, API contract version / impact, Commands + actual exit codes, Handoff to B / Next step for A, Known issues and blockers, Skipped checks & reasons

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
Cohesion: 0.11
Nodes (33): DbClient, createAdminRouter(), listCreatorRequests(), listTracks(), listUsers(), reviewCreatorRequest(), setRole(), setVisibility() (+25 more)

### Community 49 - "Melofy — Team Decisions & Contract Change Log"
Cohesion: 0.33
Nodes (5): 1. Approved Baseline & S01 Frozen Decisions, 2. Change Request Template (For Post-S01 Contract Edits), 3. Change Requests, CR-001 — Error codes for oversized body and unexpected server errors, Melofy — Team Decisions & Contract Change Log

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

### Community 58 - "auth.ts"
Cohesion: 0.16
Nodes (20): Melofy workspace rules, Two-member task workflow (supersedes phase execution order), safeEqual(), SESSION_COOKIE, SessionContext, sessionCookieOptions(), removeMedia(), createUsersRouter() (+12 more)

### Community 59 - "express"
Cohesion: 0.19
Nodes (26): pageQuery, requestQuery, trackQuery, createCreatorRequestsRouter(), requestExists(), submitRequest(), createHistoryRouter(), pageQuery (+18 more)

### Community 60 - "music.service.ts"
Cohesion: 0.12
Nodes (31): createMusicRouter(), getAlbum, getArtist, getHome(), getTrack(), group(), hashIp(), IP_HASH_KEY (+23 more)

### Community 61 - "app.ts"
Cohesion: 0.14
Nodes (17): API_PREFIX, AppDependencies, AppConfig, createDatabaseProbe(), createHealthController(), createHealthRouter(), DatabaseProbe, getHealth() (+9 more)

### Community 62 - "studio.service.ts"
Cohesion: 0.16
Nodes (25): AlbumInput, ArtistInput, createAlbum(), createArtist(), deleteAlbum(), deleteArtist(), deleteTrack(), listAlbums() (+17 more)

### Community 63 - "integration/http.ts"
Cohesion: 0.15
Nodes (21): db, requestFrom(), upload(), createPlaylist(), Actor, APP_URL, as(), Method (+13 more)

### Community 64 - "usePlayerActions"
Cohesion: 0.22
Nodes (19): MiniProgressStrip(), MobileMiniPlayer(), NowPlayingPanel(), PlayerBar(), PlayerProgressBar(), usePlayerActions(), usePlayerProgress(), usePlayerState() (+11 more)

### Community 65 - "StorageService"
Cohesion: 0.11
Nodes (14): MediaContext, createStorage(), isManagedKey(), LocalStorage, newKey(), S3Storage, StorageService, Cross-feature flow (`e2e-rbac.test.ts`, real PostgreSQL + real `LocalStorage` in a temp dir) (+6 more)

### Community 66 - "factories.ts"
Cohesion: 0.20
Nodes (12): createPrismaClient(), PLAY_RATE_LIMIT_PER_MINUTE, SEARCH_RATE_LIMIT_PER_MINUTE, createAlbum(), createArtist(), createCatalog(), createTrack(), TRUNCATE_ALL_SQL (+4 more)

### Community 67 - "AuthGuard.tsx"
Cohesion: 0.22
Nodes (15): SidebarLink(), AuthGuard(), AuthSessionContext, AuthSessionProviderProps, AuthStatus, DEFAULT_AUTH_STATE, RoleGuard(), RoleGuardProps (+7 more)

### Community 68 - "dtos.ts"
Cohesion: 0.18
Nodes (15): rankArtists(), Ranked, rankTracks(), recentPlays(), TopQuery, WINDOW_DAYS, ApiPaginated, PlaylistSummaryDto (+7 more)

### Community 69 - "normalizeAxiosError"
Cohesion: 0.25
Nodes (11): useAbortController(), AsyncRequestState, useAsyncRequest(), ApiClientError, ApiClientErrorInit, isAbortError(), isApiErrorEnvelope(), normalizeAxiosError() (+3 more)

### Community 70 - "MobileLayout.tsx"
Cohesion: 0.30
Nodes (13): AuthLayout(), AuthLayoutProps, MainLayout(), MainLayoutProps, MobileBottomChrome(), MobileLayout(), MobileNavDrawer(), MobileNavDrawerProps (+5 more)

### Community 71 - "playlists.service.ts"
Cohesion: 0.33
Nodes (15): createPlaylistsRouter(), addTrack(), bumpVersion(), createPlaylist(), deletePlaylist(), getPlaylist(), isUuid(), lockUser() (+7 more)

### Community 72 - "playerReducer.ts"
Cohesion: 0.25
Nodes (15): play(), activateIndex(), advanceTrack(), allocateQueueId(), buildQueueItems(), buildShuffledQueue(), clampPosition(), createDeterministicRng() (+7 more)

### Community 73 - "useHomeData.ts"
Cohesion: 0.32
Nodes (10): RecordResult, HomeHeroProps, useHomeData(), UseHomeDataResult, fetchHomeCatalog(), fetchRecentHomeHistory(), Changed files, HomeHeroDto (+2 more)

### Community 74 - "B05 — Search API (PostgreSQL search on PUBLISHED catalog)"
Cohesion: 0.15
Nodes (12): escapeLike(), B05 — Search API (PostgreSQL search on PUBLISHED catalog), Changed files, Handoff, Tests, Verification (final run, 2026-12-09, `minh_be`, PostgreSQL 17 `melofy_test` on port 5433), What was built, B21 — Backend integration, OpenAPI v2.0.0 and RBAC/security QA (+4 more)

### Community 75 - "artist-page.test.tsx"
Cohesion: 0.22
Nodes (11): @testing-library/react@^16.3.3, @testing-library/user-event@^14.6.14, api, LocationTracker(), renderAlbum(), LocationTracker(), renderArtist(), LocationTracker() (+3 more)

### Community 76 - "music.routes.ts"
Cohesion: 0.21
Nodes (10): Database, groupOffset, pageQuery, searchQuery, topQuery, createMediaRouter(), mediaNotFound(), sendMedia() (+2 more)

### Community 77 - "dependencies"
Cohesion: 0.18
Nodes (11): dependencies, axios@^1.22.0, lucide-react@^1.87.0, @melofy/shared@1.0.0, react@^19.3.1, react-dom@^19.3.1, react-router-dom@^7.18.7, sonner@^2.0.8 (+3 more)

### Community 78 - "lucide-react"
Cohesion: 0.38
Nodes (6): AlbumHeader(), formatAlbumTotalDuration(), AlbumCardProps, formatPlayCount(), formatReleaseYear(), lucide-react

### Community 79 - "PlayerRuntime.tsx"
Cohesion: 0.33
Nodes (9): isJsdomEnvironment(), monotonicNow(), PlayerRuntime(), usePlayerDispatch(), monotonicNow(), nextRuntimeUuid(), PLAYBACK_TICK_INTERVAL_MS, usePlaybackTimer() (+1 more)

### Community 80 - "usePlaybackSessionTracker.ts"
Cohesion: 0.42
Nodes (8): isRetryableTrackingError(), MAX_HISTORY_RETRIES, usePlaybackSessionTracker(), HistoryCreatePayload, recordGuestTrackPlay(), recordPlaybackHistory(), Changed files, getHistoryThresholdMs()

### Community 81 - "design-system.test.tsx"
Cohesion: 0.27
Nodes (9): Input(), contrastRatio(), ControlledSearch(), ControlledTabs(), ModalHarness(), relativeLuminance(), SAMPLE_ALBUM, SAMPLE_ARTIST (+1 more)

### Community 82 - "Backend QA — Melofy API v2.0.0 (B21)"
Cohesion: 0.20
Nodes (9): Backend QA — Melofy API v2.0.0 (B21), Dead code removed in B21, Gate results, Integration tests per file, Known issues / follow-ups, Live smoke run (built server, `node dist/server.js`, port 3001, `melofy_dev`), `npm audit`, OpenAPI v2.0.0 reconciliation (+1 more)

### Community 83 - "QueuePage.tsx"
Cohesion: 0.44
Nodes (6): QueueItemRow(), QueueItemRowProps, QueuePage(), QUICK_ADD_DEMO_TRACKS, IconButton(), formatDuration()

### Community 84 - "scripts"
Cohesion: 0.25
Nodes (8): scripts, build, dev, lint, preview, test, test:e2e, typecheck

### Community 85 - "A06 — Home page"
Cohesion: 0.25
Nodes (7): A06 — Home page, Acceptance criteria checked, API contract version / impact, Commands + actual exit codes, Handoff to B / Next step for A, Known issues and blockers, Skipped checks & reasons

### Community 86 - "A08 — Artist detail page"
Cohesion: 0.25
Nodes (7): A08 — Artist detail page, Acceptance criteria checked, API contract version / impact, Commands + actual exit codes, Handoff to B / Next step for A, Known issues and blockers, Skipped checks & reasons

### Community 87 - "A09 — Album detail page"
Cohesion: 0.25
Nodes (7): A09 — Album detail page, Acceptance criteria checked, API contract version / impact, Commands + actual exit codes, Handoff to B / Next step for A, Known issues and blockers, Skipped checks & reasons

### Community 88 - "B04 — Home catalog & public Guest/User play-count tracking API"
Cohesion: 0.25
Nodes (7): B04 — Home catalog & public Guest/User play-count tracking API, Changed files, Handoff, Tests, Verification (final run, 2026-12-09, `minh_be`, PostgreSQL 17 `melofy_test` on port 5433), What was built, GuestPlayResultDto

### Community 89 - "vitest"
Cohesion: 0.33
Nodes (3): getWebSharedSmokeSummary(), DEMO_TRACKS, vitest

### Community 90 - "A07 — Search page and debounce"
Cohesion: 0.29
Nodes (6): A07 — Search page and debounce, Acceptance criteria checked, API contract version / impact, Commands + actual exit codes, Known issues and blockers, Skipped checks & reasons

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

### Community 101 - "B20 — Admin Moderation & RBAC API"
Cohesion: 0.29
Nodes (6): B20 — Admin Moderation & RBAC API, Changed files, Handoff, Tests, Verification (final run, 2026-12-09, `minh_be`, PostgreSQL 17 `melofy_test` on port 5433), What was built

### Community 102 - "playCount"
Cohesion: 0.33
Nodes (6): playCount(), Tests, Handoff, What was built, 3. Approved Post-S01 Contract Upgrades, CR-001 — Self-Hosted Audio, Real Play Counts & 4-Role RBAC (`v2.0.0`)

### Community 103 - "B16 — Recently Played & transactional playCount API"
Cohesion: 0.33
Nodes (5): B16 — Recently Played & transactional playCount API, Changed files, Handoff, Verification (final run, 2026-12-09, `minh_be`, PostgreSQL 17 `melofy_test` on port 5433), What was built

### Community 104 - "B18 — Top Tracks & Top Artists API (real play counts)"
Cohesion: 0.33
Nodes (5): B18 — Top Tracks & Top Artists API (real play counts), Changed files, Tests, Verification (final run, 2026-12-09, `minh_be`, PostgreSQL 17 `melofy_test` on port 5433), What was built

### Community 105 - "B19 — Creator Studio API (Artist/Album CRUD & MP3 upload, immediately PUBLISHED)"
Cohesion: 0.33
Nodes (5): B19 — Creator Studio API (Artist/Album CRUD & MP3 upload, immediately PUBLISHED), Changed files, Handoff, Tests, Verification (final run, 2026-12-09, `minh_be`, PostgreSQL 17 `melofy_test` on port 5433)

### Community 106 - "A14B — Frontend cleanup Spotify, real `<audio>` player, playCount & RoleGuard"
Cohesion: 0.40
Nodes (4): A14B — Frontend cleanup Spotify, real `<audio>` player, playCount & RoleGuard, Handoff, Key Files Updated, Verification & Checks

## Knowledge Gaps
- **1 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `vitest` connect `vitest` to `player/index.ts`, `src/index.ts`, `web/package.json`, `app.ts`, `contracts.ts`, `react-router-dom`, `package.json`, `services/index.ts`, `react-router-dom`, `repository.test.ts`, `schema-constraints.test.ts`, `google-oauth.test.ts`, `contractMockAdapter.ts`, `integration/auth.test.ts`, `storage.service.ts`, `auth.ts`, `integration/http.ts`, `usePlayerActions`, `factories.ts`, `artist-page.test.tsx`, `design-system.test.tsx`?**
  _High betweenness centrality (0.092) - this node is a cross-community bridge._
- **Are the 2 inferred relationships involving `AppError` (e.g. with `Changed files` and `Changed files`) actually correct?**
  _`AppError` has 2 INFERRED edges - model-reasoned connections that need verification._
- **Should `components/index.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.0965166908563135 - nodes in this community are weakly interconnected._
- **Why does `express` connect `express` to `storage.service.ts`, `factories.ts`, `google-oauth.test.ts`, `auth.controller.ts`, `app.ts`, `music.routes.ts`, `src/index.ts`, `api/package.json`, `auth.ts`, `app.ts`, `integration/auth.test.ts`, `integration/http.ts`?**
  _High betweenness centrality (0.053) - this node is a cross-community bridge._
- **Are the 5 inferred relationships involving `TrackDto` (e.g. with `API contract version / impact` and `API contract version / impact`) actually correct?**
  _`TrackDto` has 5 INFERRED edges - model-reasoned connections that need verification._
- **Should `UserRole` be split into smaller, more focused modules?**
  _Cohesion score 0.06533776301218161 - nodes in this community are weakly interconnected._
- **Why does `TrackDto` connect `useArtistDetail.ts` to `components/index.ts`, `player/index.ts`, `UserRole`, `react-router-dom`, `installMockApiRoutes.ts`, `useSearchCatalog.ts`, `contractMockAdapter.ts`, `router.tsx`, `prisma.ts`, `music.service.ts`, `studio.service.ts`, `dtos.ts`, `normalizeAxiosError`, `playerReducer.ts`, `artist-page.test.tsx`, `lucide-react`, `design-system.test.tsx`, `vitest`, `A10 — Player reducer and playback controls`, `playCount`?**
  _High betweenness centrality (0.047) - this node is a cross-community bridge._