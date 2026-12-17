# Melofy API — production deployment guide (B22)

This guide prepares the backend (`apps/api`) for production. It deploys nothing by itself.
A real deployment, migration or DNS change happens only in `S04`, with the team's explicit approval.

Target stack:

- **API host:** Render or Railway, running the Docker image from `apps/api/Dockerfile`.
- **Database:** Neon or Supabase PostgreSQL.
- **Media storage:** Cloudflare R2 (S3-compatible). AWS S3 and Supabase Storage work the same way.
- **Sign-in:** Google OAuth (OIDC).

## 1. How the pieces fit

```text
Browser ──https──> web host (e.g. Vercel)      serves apps/web
                     └─ rewrite /api/* ──────> API service (Render/Railway, Docker)
                                                 ├─ PostgreSQL (Neon/Supabase)
                                                 └─ R2 bucket (uploads); browser loads media
                                                    from MEDIA_PUBLIC_BASE_URL
```

**The web app and the API must share one origin.** The browser has to see both on the same https host,
so the web host must rewrite `/api/*` to the API service. Here is why:

- The session cookie is host-only (no `Domain`), `HttpOnly`, `SameSite=Lax`, and `Secure` in production.
- The API serves no CORS headers.
- Authenticated mutations require `Origin` (or `Referer`) to equal `APP_URL`, plus the `X-CSRF-Token`
  header.

The web-side rewrite (Vercel config) is part of `S04` and owned by A. Leave `VITE_API_BASE_URL` at its
same-origin default.

## 2. The Docker image

Build from the **repository root**, because the API depends on the `@melofy/shared` workspace:

```bash
docker build -f apps/api/Dockerfile -t melofy-api .
```

What the image does:

- **Build stage:** runs `npm ci` for `@melofy/shared` and `@melofy/api` only. `prisma generate` runs as
  the API's `prebuild`. Then it runs `tsc` for both packages.
- **Runtime stage:**
  - Base: `node:24.18.0-bookworm-slim`, matching `.nvmrc`.
  - Runs as the non-root `node` user, with `NODE_ENV=production`, `HOST=0.0.0.0` and `PORT=3001`.
  - Ships the seed audio under `apps/api/storage/seed`, which the API streams with Range `206` for the
    seeded catalog.
- **Start command:** `prisma migrate deploy && exec node dist/server.js`. Pending migrations are applied
  on every start; if none are pending, this does nothing. `exec` makes Node PID 1, so the platform's
  `SIGTERM` closes the HTTP server and disconnects Prisma cleanly (exit code 0).
- **Health check:** `GET /api/v1/health`, using Node's `fetch` (the image has no curl).
- **No secrets in the image:** `apps/api/Dockerfile.dockerignore` keeps `.env*` (except `.env.example`),
  `node_modules`, `dist`, uploads, tests, docs and `.git` out of the build context.

Known limit: the image is about 1 GB. Dev dependencies are kept because the Prisma CLI (needed for
`migrate deploy`) is a devDependency. To shrink it, move `prisma` to `dependencies` and add
`npm prune --omit=dev`. That is a lockfile change, so it needs a joint review.

To check the image locally against a throwaway database:

```bash
docker network create melofy-try
docker run -d --name pg-try --network melofy-try \
  -e POSTGRES_USER=try -e POSTGRES_PASSWORD=try_only -e POSTGRES_DB=melofy postgres:17-alpine
docker run --rm --network melofy-try -p 127.0.0.1:3901:3001 \
  -e DATABASE_URL=postgresql://try:try_only@pg-try:5432/melofy \
  -e APP_URL=https://melofy.example.com melofy-api
# in another shell: curl http://127.0.0.1:3901/api/v1/health
docker rm -f pg-try && docker network rm melofy-try
```

## 3. Environment variables

Set these in the platform's environment settings. Never commit them, and never bake them into the image.
`apps/api/.env.example` lists every variable with safe placeholders.

| Variable                | Production value                                   | Notes                                                                                                                                               |
| ----------------------- | -------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| `NODE_ENV`              | `production`                                       | Already set in the image.                                                                                                                           |
| `HOST`                  | `0.0.0.0`                                          | Already set in the image.                                                                                                                           |
| `PORT`                  | Injected by the platform                           | Render and Railway set it; the image defaults to `3001`.                                                                                            |
| `APP_URL`               | `https://<web-domain>`                             | **Required, must be https.** Used for the `Origin` check.                                                                                           |
| `DATABASE_URL`          | Pooled URL with `?sslmode=require`                 | **Required.** The app's runtime connection.                                                                                                         |
| `DIRECT_URL`            | Non-pooled URL                                     | Optional. Only `prisma migrate deploy` uses it; it falls back to `DATABASE_URL`.                                                                    |
| `ENABLE_GOOGLE_AUTH`    | `true`                                             | Sign-in stays off unless this is `true` **and** all three `GOOGLE_*` values are set.                                                                |
| `GOOGLE_CLIENT_ID`      | From Google Cloud                                  | Secret store.                                                                                                                                       |
| `GOOGLE_CLIENT_SECRET`  | From Google Cloud                                  | Secret store.                                                                                                                                       |
| `GOOGLE_REDIRECT_URI`   | `https://<web-domain>/api/v1/auth/google/callback` | Must exactly match the URI registered in Google.                                                                                                    |
| `ADMIN_EMAILS`          | `you@gmail.com,other@gmail.com`                    | Optional. Google accounts with these _verified_ emails become `ADMIN` on their next sign-in. Emails are never stored; removing one does not demote. |
| `DEV_DEMO_AUTH`         | `false`                                            | `true` is **rejected at startup** in production.                                                                                                    |
| `STORAGE_DRIVER`        | `s3`                                               | The container filesystem is not persistent, so do not use `local`.                                                                                  |
| `S3_ENDPOINT`           | `https://<account-id>.r2.cloudflarestorage.com`    | Leave empty for AWS S3.                                                                                                                             |
| `S3_REGION`             | `auto`                                             | R2 uses `auto`.                                                                                                                                     |
| `S3_BUCKET`             | e.g. `melofy-media`                                |                                                                                                                                                     |
| `S3_ACCESS_KEY_ID`      | R2 API token key ID                                | Secret store.                                                                                                                                       |
| `S3_SECRET_ACCESS_KEY`  | R2 API token secret                                | Secret store.                                                                                                                                       |
| `MEDIA_PUBLIC_BASE_URL` | `https://media.<domain>` or `https://pub-….r2.dev` | Must be https. Uploaded media URLs point here.                                                                                                      |
| `TRUST_PROXY`           | `1` or `2`                                         | See §4.                                                                                                                                             |
| `JSON_BODY_LIMIT`       | `100kb`                                            | Optional.                                                                                                                                           |

When `NODE_ENV=production`, the API exits with code 1 before it starts listening if any of these hold:

- `DEV_DEMO_AUTH=true`
- `APP_URL` is not https
- `DATABASE_URL` is missing
- `STORAGE_DRIVER=s3` and any of `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` or
  `MEDIA_PUBLIC_BASE_URL` is missing

The error log names only the variables, never their values.

## 4. Reverse proxy (`TRUST_PROXY`)

`TRUST_PROXY` is the number of proxies in front of the API. Express trusts exactly that many hops of
`X-Forwarded-For` and `X-Forwarded-Proto`. Two things depend on it:

- `req.ip` must be the real client. It keys the in-memory rate limits (search and play) and the guest
  play deduplication.
- `req.protocol` must report `https`.

| Setup                                                      | `TRUST_PROXY` |
| ---------------------------------------------------------- | ------------- |
| Local development                                          | `0` (default) |
| Browser → Render/Railway (or one Nginx) → API              | `1`           |
| Browser → web host rewrite (Vercel) → Render/Railway → API | `2`           |

Do not set a higher value than the real number of hops. Each extra trusted hop lets a client spoof its IP
with its own `X-Forwarded-For` header. After the first deploy, confirm the value: repeated searches from
one browser must hit `429` at the limit, while other clients stay unaffected.

The `Secure` flag on the session cookie depends only on `NODE_ENV=production`, so HTTPS has to end at the
platform's proxy. Render and Railway always serve https.

The rate limiter keeps its state in memory, per process. Run **one instance**, or accept per-instance
limits. A shared store (Redis) is the upgrade path if the service is scaled out.

## 5. Step by step

### 5.1 PostgreSQL

**Neon:**

1. Create a project (Postgres 17) and a database named `melofy`.
2. Copy the **pooled** connection string (host contains `-pooler`) into `DATABASE_URL`, and the
   **direct** connection string into `DIRECT_URL`. Both need `?sslmode=require`.

**Supabase:**

1. Create a project.
2. Under Database settings, copy the **transaction pooler** URL (port `6543`) into `DATABASE_URL`, and the
   **session/direct** URL (port `5432`) into `DIRECT_URL`. Both need `?sslmode=require`.

**Both:**

- You do not need to run migrations by hand. The container runs `prisma migrate deploy` on start.
- To load the demo catalog once, run the seed from a developer machine against the **direct** URL. The seed
  needs the TypeScript sources, which are not in the image. Run it only after the team agrees, because it
  writes demo data.

  ```bash
  DATABASE_URL='<direct url>' npm run db:seed -w @melofy/api
  ```

### 5.2 Cloudflare R2

1. In R2, create a bucket, for example `melofy-media`.
2. Make it publicly readable. Either connect a **custom domain** (recommended), such as
   `media.<domain>`, or enable the `r2.dev` public URL for testing only. That https base is
   `MEDIA_PUBLIC_BASE_URL`.
3. Under **Manage R2 API Tokens**, create a token with **Object Read & Write** scoped to that bucket only.
   Its Access Key ID and Secret Access Key go into `S3_ACCESS_KEY_ID` and `S3_SECRET_ACCESS_KEY`.
4. Set `S3_ENDPOINT=https://<account-id>.r2.cloudflarestorage.com` and `S3_REGION=auto`.
5. Optional: add a bucket CORS rule allowing `GET` from `APP_URL`. This is needed only if the web app reads
   media with `fetch`/Web Audio. A plain `<audio src>` does not need it.

Uploads are stored with `Cache-Control: public, max-age=31536000, immutable`. When a Creator or Admin
deletes a track, the API deletes the object.

### 5.3 Google OAuth

1. In Google Cloud Console, open **APIs & Services → OAuth consent screen**. Configure it for an External
   app with scopes `openid`, `email` and `profile`, and publish it (or add test users).
2. Under **Credentials → Create OAuth client ID**, choose type **Web application**.
   - Authorised JavaScript origin: `https://<web-domain>`
   - Authorised redirect URI: `https://<web-domain>/api/v1/auth/google/callback`
3. Put the client ID and secret into `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`. Set
   `GOOGLE_REDIRECT_URI` to the same redirect URI, and `ENABLE_GOOGLE_AUTH=true`.

The flow uses state, PKCE and nonce, checked server-side. A session is an opaque database row and the
cookie is HttpOnly.

### 5.4 Render

1. Choose **New → Web Service**, connect the repository and pick the release branch.
2. Set **Runtime** to **Docker**, **Dockerfile path** to `apps/api/Dockerfile`, and **Docker build
   context** to `.` (repository root).
3. Set **Health check path** to `/api/v1/health`.
4. Add every variable from §3 (`TRUST_PROXY=1`, or `2` behind the web host's rewrite). Mark the secrets as
   secret.
5. Deploy. In the logs, look for `All migrations have been successfully applied.` (or
   `No pending migrations`), then the `server.listening` line with `"nodeEnv":"production"`.

### 5.5 Railway

1. Choose **New project → Deploy from GitHub repo**.
2. Add the service variable `RAILWAY_DOCKERFILE_PATH=apps/api/Dockerfile`, and keep the root directory as
   the repository root.
3. Under **Settings → Deploy**, set the health check path to `/api/v1/health`.
4. Add the variables from §3. Railway injects `PORT`.
5. Generate a domain, or attach the API domain that the web host will rewrite to.

### 5.6 Smoke test after deploy

```bash
curl -s https://<api-or-web-domain>/api/v1/health      # status ok, database ready
curl -s https://<web-domain>/api/v1/auth/providers     # googleEnabled true, devDemoAuthEnabled false
curl -s -o /dev/null -w '%{http_code}\n' -H 'Range: bytes=0-99' \
  https://<web-domain>/api/v1/media/seed/demo-track-001.mp3   # 206
```

Then check in a browser:

1. Sign in with Google.
2. Create a playlist. This exercises CSRF and `Origin`.
3. Have a Creator upload a track, and confirm that its `audioUrl` is on `MEDIA_PUBLIC_BASE_URL`.

## 6. Rollback and safety

- Migrations only move forward. Before a release that contains a new migration, take a Neon branch or
  snapshot, or a Supabase backup.
- To roll back the code, redeploy the previous image or commit. Do not run `prisma migrate reset` or any
  destructive command against production.
- If a secret leaks, rotate it: Google client secret, R2 token, database password.
