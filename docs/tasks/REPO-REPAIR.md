# REPO-REPAIR: Restore CI and frontend integration

## Problem and repair

- Main failed Prettier on render.yaml. Commit 6a4f9e9 formats that file without changing deployment values.
- Cleanup commit b46bede removed CI, Docker setup, tests, seed media, fixtures, public exports and backend test dependency injection. Reverted that commit in 1c43d63, retaining all preceding frontend and backend feature work.
- Merged the repaired main into the frontend branch without conflicts. This preserves ADMIN_EMAILS and current deployment configuration.
- Formatted AlbumModerationTab.tsx, the remaining Prettier failure on the frontend branch.
- No production database migration was run.

## Validation on the repaired frontend branch

Environment: Windows, Node 24.18.0, npm 11.16.0.

- npm ci: passed with existing dependency audit warnings; dependency versions were not changed.
- npm run build: passed for shared, API and web.
- npm run typecheck: passed, including restored API, web and shared test sources.
- npm run lint: passed.
- npm run format:check: passed for the full repository after formatting the component.
- npm test: passed, 281 tests total (12 shared, 109 API, 160 web).
- npx --no-install playwright test tests/e2e/app-shell.spec.ts tests/e2e/follow.spec.ts --workers=2 (apps/web): 6 passed in Chromium. Covers desktop/tablet/mobile navigation and follow/unfollow behavior using the existing mock API routes. This does not establish real backend or production media acceptance.
- Local PostgreSQL integration tests were not run because the Docker daemon is unavailable. GitHub Actions runs the restored integration job against disposable PostgreSQL; its result must be checked separately.
- Main GitHub Actions run 50107738302: verify passed; integration was still running when this evidence was written.

## Repository references

The referenced MASTER_PROMPT.md, MELOFY_Design_Report.pdf, TEAM_WORKFLOW.md and TASK_INDEX.md are absent from the current tracked repository. The repair follows AGENTS.md and existing scripts without changing the stack or contracts.
