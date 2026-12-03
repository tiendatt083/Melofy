# Melofy — Local Setup & Monorepo Guide

## 1. Prerequisites

- **Node.js:** `24.18.0` (pinned in [`.nvmrc`](../.nvmrc))
- **npm:** `11.x` (supports npm workspaces + lockfile v3)
- **Docker Desktop + Docker Compose:** Required starting from `B02` / `B03` / `S03` for isolated local & test PostgreSQL (`melofy_dev`, `melofy_test`). Not required for `S02` or frontend mock development (`A01`–`A21`).

## 2. Workspaces & Ownership

- `packages/shared` (`@melofy/shared`) — Frozen DTOs, enums, Zod contract schemas, business limits, and deterministic demo catalog (`6` artists, `8` albums, `28` tracks).
- `apps/web` (`@melofy/web`) — Owned by **Member A**.
- `apps/api` (`@melofy/api`) — Owned by **Member B** (**Member B** is also the designated root/shared/lockfile writer; **Member A** reviews root/shared changes before merge).

## 3. Initial Install & Verification Commands

```bash
npm ci
npm run build
npm run lint
npm run format:check
npm run typecheck
npm test
```

Root scripts reserved for upcoming tasks:

- `npm run dev:web` / `npm run dev:api` / `npm run dev`
- `npm run test:integration` (`B03`+)
- `npm run test:e2e` (`A01`/`S03`+)
- `npm run db:migrate` / `npm run db:seed` (`B02`+)

## 4. Demo Cover Asset Mapping (`DEC-014`)

All canonical demo tracks and albums map to original static SVG artwork under `apps/web/public/assets/covers/`:

| Asset Path                     | Album ID         | Album Title    |
| ------------------------------ | ---------------- | -------------- |
| `/assets/covers/melofy-01.svg` | `demo-album-001` | Velvet Nights  |
| `/assets/covers/melofy-02.svg` | `demo-album-002` | Soft Echoes    |
| `/assets/covers/melofy-03.svg` | `demo-album-003` | Daydream       |
| `/assets/covers/melofy-04.svg` | `demo-album-004` | Afterglow      |
| `/assets/covers/melofy-05.svg` | `demo-album-005` | Silver Horizon |
| `/assets/covers/melofy-06.svg` | `demo-album-006` | Neon Drift     |
| `/assets/covers/melofy-07.svg` | `demo-album-007` | Quiet Pulse    |
| `/assets/covers/melofy-08.svg` | `demo-album-008` | Glass Tide     |

## 5. Secrets & Environment Rules

- Never commit `.env` files, OAuth secrets, or tokens.
- Frontend `.env.example` (`A01`) only exposes `VITE_API_BASE_URL=/api/v1`.
- Optional Google/Spotify auth and Spotify catalog remain disabled (`false`) by default until credentials and allowlist verification are provided.
