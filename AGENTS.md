# Melofy workspace rules

- Read MASTER_PROMPT.md and MELOFY_Design_Report.pdf. Inspect mockups/ for UI; fictional static references, not code. Respect scope and phase gates. Record progress, commands and actual test outcomes in docs/progress.md.
- Fixed stack: React + Vite + strict TypeScript + Tailwind + React Router DOM + Context/useReducer + Axios + CSS transitions; Node LTS + Express + Prisma + PostgreSQL + Zod; npm workspaces; Vitest + Playwright. No substitution without approval.
- Demo mode is primary and silent, uses original fictional catalog. No audio streaming/downloads, scraping, Spotify Web Playback SDK, fake OAuth or unsupported claims. Spotify integration optional/gated; no simulated play, history or local playlist persistence for Spotify data, no policy bypass. Check official current Spotify docs and policy before enabling. Real API access may be blocked; demo remains functional.
- Use feature-based frontend and route/controller/service/repository backend. Validate inputs, enforce ownership and transactions, pure player reducer, clean timers, shared DTOs, accessibility and responsive UI. Never add dead buttons to completed features.
- Secrets only server env; never commit, log or expose them. OAuth state/PKCE/nonce, opaque DB sessions, HttpOnly cookies, CSRF, token encryption. No real external operation, production migration, deployment or destructive command without explicit approval. Never overwrite unrelated files.
- Run lint, typecheck, tests, build and actual browser checks per phase. Fix failures, report blockers accurately, do not fabricate results. Use mocked upstreams and disposable PostgreSQL for tests. Never test destructive operations against production.
- Final handoff in Vietnamese: explain actual results, commands, known issues, required credentials and next steps. Keep docs current. Implement one phase at a time after plan approval.

## Two-member task workflow (supersedes phase execution order)

Read TEAM_WORKFLOW.md and TASK_INDEX.md. A owns apps/web, B owns apps/api; both may write own docs/tasks evidence. S00/S01/S02 are joint prerequisite tasks; no feature begins before approved contract and shared foundation. One approved task per agent invocation, not the entire Master Prompt. Task-specific prerequisites and acceptance criteria govern sequencing in place of P0–P8 gates; all product/security constraints remain. Root/shared/lockfile edits require a designated writer and mutual review. Do not silently change contracts. Record each task separately, stop after task, never fake completed checks.
