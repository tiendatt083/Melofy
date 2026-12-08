# Graph Report - Melofy  (2026-12-08)

## Corpus Check
- 227 files · ~95,286 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 10 file(s) not represented in the graph (top: (none) 4, .example 2, .toml 1)

## Summary
- 1354 nodes · 3791 edges · 59 communities (58 shown, 1 thin omitted)
- Extraction: 95% EXTRACTED · 5% INFERRED · 0% AMBIGUOUS · INFERRED: 204 edges (avg confidence: 0.95)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `265aca19`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- components/index.ts
- player/index.ts
- dtos.ts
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
- router.tsx
- useSearchCatalog.ts
- google.service.ts
- prisma.ts
- express
- repository.test.ts
- api/package.json
- postgres
- schema-constraints.test.ts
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
- MELOFY_LIMITS
- S01 — Freeze API contract and data model
- README.md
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
- S02 — Monorepo foundation and shared fixtures
- Melofy — Team Decisions & Contract Change Log
- tsconfig.build.json
- compilerOptions
- A02 — Design system and reusable components
- 3. Endpoints Overview
- Melofy — Local Setup & Monorepo Guide
- compilerOptions
- .prettierrc.json
- api/tsconfig.json
- Melofy workspace rules

## God Nodes (most connected - your core abstractions)
1. `react` - 46 edges
2. `TrackDto` - 45 edges
3. `cn()` - 41 edges
4. `react-router-dom` - 37 edges
5. `Badge()` - 36 edges
6. `vitest` - 36 edges
7. `lucide-react` - 33 edges
8. `AlbumDto` - 30 edges
9. `contractMockAdapter()` - 28 edges
10. `AppRoutes()` - 27 edges

## Surprising Connections (you probably didn't know these)
- `Known issues` --references--> `DatabaseProbe`  [INFERRED]
  docs/tasks/B01.md → apps/api/src/features/health/health.service.ts
- `6.1 Testing & Quality Gates` --references--> `playerReducer()`  [INFERRED]
  docs/implementation-plan.md → apps/web/src/features/player/reducer/playerReducer.ts
- `Wave 3 — Simulation Player & Auth/Security Backbone` --references--> `playerReducer()`  [INFERRED]
  docs/implementation-plan.md → apps/web/src/features/player/reducer/playerReducer.ts
- `Acceptance criteria checked` --references--> `ApiClientError`  [INFERRED]
  docs/tasks/A05.md → apps/web/src/shared/services/apiError.ts
- `Skipped checks & reasons` --references--> `contractMockAdapter()`  [INFERRED]
  docs/tasks/A06.md → apps/web/tests/helpers/mocks/contractMockAdapter.ts

## Import Cycles
- None detected.

## Communities (59 total, 1 thin omitted)

### Community 0 - "components/index.ts"
Cohesion: 0.05
Nodes (115): AlbumHeader(), AlbumHeaderProps, formatAlbumTotalDuration(), AlbumPage(), AlbumPageProps, AlbumSkeleton(), ArtistHeader(), ArtistHeaderProps (+107 more)

### Community 1 - "player/index.ts"
Cohesion: 0.06
Nodes (86): MiniProgressStrip(), MobileMiniPlayer(), NowPlayingPanel(), NowPlayingPanelProps, PlayerBar(), PlayerProgressBar(), PlayerProgressBarProps, isJsdomEnvironment() (+78 more)

### Community 2 - "dtos.ts"
Cohesion: 0.06
Nodes (52): HomeHero(), HomeHeroProps, useHomeData(), UseHomeDataResult, fetchHomeCatalog(), fetchRecentHomeHistory(), RoleGuardProps, 1. Core Architectural Rules (+44 more)

### Community 3 - "src/index.ts"
Cohesion: 0.09
Nodes (42): AppProvidersProps, ThemedToaster(), THEME_OPTIONS, ThemeSegmentedControl(), THEME_LABELS, ThemeToggle(), THEME_CYCLE_ORDER, ThemeContext (+34 more)

### Community 4 - "auth.controller.ts"
Cohesion: 0.11
Nodes (42): googleOAuthConfig(), DbClient, createAuthController(), devDemoBodySchema, OAUTH_BINDING_COOKIE, ok(), resultUrl(), createAuthRouter() (+34 more)

### Community 5 - "web/package.json"
Cohesion: 0.05
Nodes (43): dependencies, axios@^1.22.0, lucide-react@^1.87.0, @melofy/shared@1.0.0, react@^19.3.1, react-dom@^19.3.1, react-router-dom@^7.18.7, sonner@^2.0.8 (+35 more)

### Community 6 - "app.ts"
Cohesion: 0.10
Nodes (30): API_PREFIX, AppDependencies, createApp(), AppConfig, booleanFlag, envSchema, loadConfig(), DatabaseProbe (+22 more)

### Community 7 - "contracts.ts"
Cohesion: 0.08
Nodes (39): AdminTrackVisibilitySchema, AdminUserRolePatchSchema, AlbumDtoSchema, ArtistDtoSchema, AuthProviderSchema, CreatorAlbumUpsertSchema, CreatorArtistUpsertSchema, CreatorRequestCreateSchema (+31 more)

### Community 8 - "react-router-dom"
Cohesion: 0.15
Nodes (28): api, LocationTracker(), renderAlbum(), LocationTracker(), renderArtist(), addMockFaultRule(), clearMockFaultRules(), cloneTracks() (+20 more)

### Community 9 - "useArtistDetail.ts"
Cohesion: 0.10
Nodes (32): mergeUniqueTracks(), useAlbumDetail(), UseAlbumDetailResult, DEFAULT_ALBUM_TRACKS_LIMIT, fetchAlbumDetail(), fetchAlbumTracks(), loadTracksForAlbums(), mergeUniqueById() (+24 more)

### Community 10 - "installMockApiRoutes.ts"
Cohesion: 0.11
Nodes (24): @playwright/test@^1.65.2, __dirname, SCREENSHOTS_DIR, VIEWPORTS, __dirname, SCREENSHOTS_DIR, __dirname, SCREENSHOTS_DIR (+16 more)

### Community 11 - "package.json"
Cohesion: 0.06
Nodes (36): devDependencies, eslint@^10.16.0, @eslint/js@^10.0.1, prettier@^3.7.4, @types/node@^24.10.1, typescript@^5.9.3, typescript-eslint@^8.74.0, vitest@^4.0.18 (+28 more)

### Community 12 - "AuthContext.tsx"
Cohesion: 0.16
Nodes (30): AuthContext, AuthContextValue, AuthProvider(), AuthProviderProps, useAuth(), useOptionalAuth(), GoogleMark(), LoginPage() (+22 more)

### Community 13 - "services/index.ts"
Cohesion: 0.16
Nodes (26): useAbortController(), AsyncRequestState, useAsyncRequest(), axios, AxiosRequestConfig, createApiClient(), CreateApiClientOptions, createTypedApiHelpers() (+18 more)

### Community 14 - "router.tsx"
Cohesion: 0.14
Nodes (26): App(), AppProviders(), AppRoutes(), ConnectedAlbumPage(), ConnectedArtistPage(), ConnectedHomePage(), ConnectedSearchPage(), NotFoundPage() (+18 more)

### Community 15 - "useSearchCatalog.ts"
Cohesion: 0.13
Nodes (26): SearchResultsSectionProps, createOfflineError(), EMPTY_GROUP_ERRORS, EMPTY_GROUP_LOADING, GROUP_TO_SEARCH_TYPE, GroupLoadMoreState, isOfflineBrowser(), mergeUniqueGroup() (+18 more)

### Community 16 - "google.service.ts"
Cohesion: 0.12
Nodes (23): GoogleOAuthConfig, isUniqueViolation(), createGoogleOidcClient(), GOOGLE_AUTHORIZATION_ENDPOINT, tokenResponseSchema, asRandomToken(), bindingKey(), completeGoogleLogin() (+15 more)

### Community 17 - "prisma.ts"
Cohesion: 0.17
Nodes (12): adapterErrorKind(), mapDatabaseError(), UNAVAILABLE_CODES, UNAVAILABLE_KINDS, requireOwned(), createDatabaseProbe(), createPrismaClient(), oauthResultCode() (+4 more)

### Community 18 - "express"
Cohesion: 0.12
Nodes (18): createHealthController(), createHealthRouter(), getHealth(), isDatabaseReady(), Express, Locals, REQUEST_ID_HEADER, Acceptance criteria checked (+10 more)

### Community 19 - "repository.test.ts"
Cohesion: 0.17
Nodes (17): Database, ensureUser(), findUserById(), UserRecord, createPlaylist(), createTestDb(), createUser(), resetDb() (+9 more)

### Community 20 - "api/package.json"
Cohesion: 0.14
Nodes (18): dependencies, express@^5.3.0, helmet@^8.3.0, jose@^6.3.0, @melofy/shared@1.0.0, @prisma/adapter-pg@^7.10.1, @prisma/client@^7.10.1, zod@^4.6.7 (+10 more)

### Community 21 - "postgres"
Cohesion: 0.11
Nodes (17): POSTGRES_DB, POSTGRES_PASSWORD, POSTGRES_USER, interval, retries, test, timeout, name (+9 more)

### Community 22 - "schema-constraints.test.ts"
Cohesion: 0.18
Nodes (8): pg@^8.23.1, assertSafeTestDatabaseUrl(), LOCAL_HOSTS, setup(), createTestPool(), sqlState(), truncateAll(), pg

### Community 23 - "AuthMeDto"
Cohesion: 0.13
Nodes (16): A14 — Login, OAuth result and auth guards, Acceptance criteria checked, API contract version / impact, Commands + actual exit codes, Handoff to B / Next step for A, Known issues and blockers, Skipped checks & reasons, B09 — Google OAuth (+8 more)

### Community 24 - "scripts"
Cohesion: 0.12
Nodes (17): scripts, build, db:deploy, db:down, db:generate, db:migrate, db:seed, db:up (+9 more)

### Community 25 - "steps"
Cohesion: 0.12
Nodes (16): jobs, verify, name, on, pull_request, push, branches, branches (+8 more)

### Community 26 - "google-oauth.test.ts"
Cohesion: 0.18
Nodes (13): AuthControllerDeps, GoogleOidcClient, callback(), config, cookieValue(), db, FakeGoogle, KeyPair (+5 more)

### Community 27 - "contractMockAdapter.ts"
Cohesion: 0.27
Nodes (14): buildErrorResponse(), buildSuccessResponse(), contractMockAdapter(), getQueryParams(), nextMockUuid(), nextRequestId(), normalizePath(), paginate() (+6 more)

### Community 28 - "shared/package.json"
Cohesion: 0.14
Nodes (14): dependencies, zod@^4.6.7, exports, zod, main, name, private, scripts (+6 more)

### Community 29 - "compilerOptions"
Cohesion: 0.13
Nodes (15): compilerOptions, esModuleInterop, forceConsistentCasingInFileNames, isolatedModules, lib, module, moduleResolution, noFallthroughCasesInSwitch (+7 more)

### Community 30 - "integration/auth.test.ts"
Cohesion: 0.20
Nodes (8): DEV_DEMO_SECONDARY_USER, DEV_DEMO_USER, DEV_DEMO_USERS, config, db, login(), sessionCookie(), tokenOf()

### Community 31 - "Melofy — Implementation Plan"
Cohesion: 0.14
Nodes (14): 1.1 Repository State, 1.2 Local Toolchain & Environment Checks, 1. Workspace & Environment Audit, 2. Product Scope, Demo-First Baseline & Hard Boundaries, 3.1 Approved Stack (No Substitutions), 3.2 Target Directory Structure, 3.3 Data Flow & Layering, 3. Fixed Tech Stack & Architecture (+6 more)

### Community 32 - "devDependencies"
Cohesion: 0.15
Nodes (12): devDependencies, prisma@^7.10.1, supertest@^7.3.2, tsx@^4.23.15, @types/express@^5.0.6, @types/pg@^8.23.1, @types/supertest@^7.2.1, prisma (+4 more)

### Community 33 - "MELOFY_LIMITS"
Cohesion: 0.22
Nodes (8): getApiSharedSmokeSummary(), MELOFY_LIMITS, DEMO_ALBUMS, DEMO_ARTISTS, DEMO_HOME_FEATURED, findDemoTrackById(), __dirname, WEB_PUBLIC_DIR

### Community 34 - "S01 — Freeze API contract and data model"
Cohesion: 0.17
Nodes (11): Acceptance criteria checked, API contract version / impact, Changed files, Commands + actual exit codes, Handoff to A + B, Known issues and blockers, S01 — Freeze API contract and data model, Skipped checks & reasons (+3 more)

### Community 35 - "README.md"
Cohesion: 0.22
Nodes (4): 1. Conventions, Envelopes & Security, 2. Error Codes (`ErrorCode`), 4. Upload & Playback Threshold Rules, Melofy — API Specification (`v2.0.0`)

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
Cohesion: 0.25
Nodes (7): A01 — Frontend scaffold, Acceptance criteria checked, API contract version / impact, Commands + actual exit codes, Handoff to B / Next step for A, Known issues and blockers, Skipped checks & reasons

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

### Community 48 - "S02 — Monorepo foundation and shared fixtures"
Cohesion: 0.25
Nodes (7): Acceptance criteria checked, API contract version / impact, Commands + actual exit codes, Handoff to A + B, Known issues and blockers, S02 — Monorepo foundation and shared fixtures, Skipped checks & reasons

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
Cohesion: 0.33
Nodes (6): 3.1 System & Authentication, 3.2 Public Catalog, Media Streaming & Play Counts, 3.3 Playlists, Liked Tracks & Playback History (`USER+`), 3.4 Creator Upgrade Requests (`USER` -> `CREATOR`) & Creator Studio (`CREATOR | ADMIN`), 3.5 Admin Moderation & Governance (`ADMIN`), 3. Endpoints Overview

### Community 54 - "Melofy — Local Setup & Monorepo Guide"
Cohesion: 0.33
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

## Knowledge Gaps
- **1 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `vitest` connect `react-router-dom` to `components/index.ts`, `MELOFY_LIMITS`, `player/index.ts`, `src/index.ts`, `web/package.json`, `app.ts`, `contracts.ts`, `package.json`, `services/index.ts`, `router.tsx`, `prisma.ts`, `repository.test.ts`, `schema-constraints.test.ts`, `google-oauth.test.ts`, `integration/auth.test.ts`?**
  _High betweenness centrality (0.090) - this node is a cross-community bridge._
- **Are the 5 inferred relationships involving `TrackDto` (e.g. with `API contract version / impact` and `API contract version / impact`) actually correct?**
  _`TrackDto` has 5 INFERRED edges - model-reasoned connections that need verification._
- **Should `components/index.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.05151358789129687 - nodes in this community are weakly interconnected._
- **Why does `TrackDto` connect `components/index.ts` to `player/index.ts`, `dtos.ts`, `src/index.ts`, `MELOFY_LIMITS`, `react-router-dom`, `useArtistDetail.ts`, `installMockApiRoutes.ts`, `useSearchCatalog.ts`, `Melofy — Team Decisions & Contract Change Log`, `contractMockAdapter.ts`?**
  _High betweenness centrality (0.053) - this node is a cross-community bridge._
- **Should `player/index.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.056043956043956046 - nodes in this community are weakly interconnected._
- **Why does `react` connect `components/index.ts` to `player/index.ts`, `dtos.ts`, `src/index.ts`, `web/package.json`, `react-router-dom`, `useArtistDetail.ts`, `AuthContext.tsx`, `services/index.ts`, `router.tsx`, `useSearchCatalog.ts`?**
  _High betweenness centrality (0.049) - this node is a cross-community bridge._
- **Should `dtos.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.05669199298655757 - nodes in this community are weakly interconnected._