# Melofy v2.0.0 — Production Deployment Blueprint (`S04`)

- **Document ID:** `docs/deployment.md`
- **Task:** `S04 — Release readiness and deployment`
- **Complements:** [`docs/backend-deploy.md`](./backend-deploy.md) (`B22`) and [`docs/frontend-qa.md`](./frontend-qa.md) (`A25`)
- **Cloud Status:** Deployment artifacts and instructions are ready; **no live cloud resources or secrets have been deployed automatically** until explicit operator sign-off and production credentials are supplied.

---

## 1. Production Architecture & Reverse-Proxy Topology

```text
Browser ──HTTPS──> Vercel / Cloudflare Pages (apps/web static build)
                     ├─ /* (SPA fallback -> /index.html)
                     └─ /api/v1/:path* (same-origin reverse-proxy rewrite)
                              │
                              ▼
                     Render / Railway / Fly.io (apps/api Docker container)
                       ├─ PostgreSQL (Neon / Supabase: pooled DATABASE_URL + direct DIRECT_URL)
                       └─ Cloudflare R2 / Supabase Storage (STORAGE_DRIVER=s3)
                              ▲
Browser <──HTTPS Range 206────┴── Direct audio & cover delivery via MEDIA_PUBLIC_BASE_URL
```

### Why Same-Origin `/api/v1/*` Rewrite Matters

- **Host-only session cookies:** Melofy sets opaque session cookies with `HttpOnly; SameSite=Lax; Secure` in production (`NODE_ENV=production`) without setting `Domain`.
- **CSRF & strict `Origin` check:** Authenticated mutations verify both `X-CSRF-Token` and `Origin` (or `Referer`) against `APP_URL` (`https://<public-web-domain>`).
- **Zero CORS exposure needed:** Rewriting `/api/v1/:path*` on the web host keeps `VITE_API_BASE_URL=/api/v1` first-party relative to the web origin.

---

## 2. Step-by-Step Deployment Guide

### 2.1 PostgreSQL Database (Neon or Supabase)

1. Provision a PostgreSQL 17 database (e.g., `melofy`).
2. Obtain two connection strings (both requiring `?sslmode=require`):
   - `DATABASE_URL`: Pooled runtime URL (Neon `-pooler` host / Supabase transaction pooler port `6543`).
   - `DIRECT_URL`: Non-pooled direct connection URL (port `5432`) used automatically by `apps/api/prisma.config.ts` during `prisma migrate deploy`.
3. Container startup (`apps/api/Dockerfile` `CMD`) executes `prisma migrate deploy && exec node dist/server.js` automatically; do not run `prisma migrate reset` or destructive commands in production.
4. _(Optional initial demo catalog)_ If the team approves seeding initial royalty-free tracks on an empty production DB, run once from an operator machine against the **direct** URL:
   ```bash
   DATABASE_URL="<DIRECT_URL>" npm run db:seed -w @melofy/api
   ```

### 2.2 Media Object Storage (Cloudflare R2 or Supabase Storage S3)

Container filesystems on Render/Railway/Fly.io are ephemeral; **`STORAGE_DRIVER=s3` is mandatory in production**.

1. Create a bucket (e.g., `melofy-media`).
2. Expose public read HTTPS access via a custom domain (e.g., `https://media.<your-domain>`) or public CDN endpoint (`MEDIA_PUBLIC_BASE_URL=https://...`).
3. Create an API token scoped to that bucket (**Object Read & Write**) for `S3_ACCESS_KEY_ID` and `S3_SECRET_ACCESS_KEY`.
4. Set `S3_ENDPOINT` (`https://<account-id>.r2.cloudflarestorage.com` for R2, or Supabase S3 endpoint) and `S3_REGION=auto`.
5. Configure bucket CORS allowing `GET` and `HEAD` (with `Range` header) from `https://<public-web-domain>` if browser fetch/diagnostics are used; standard `<audio>` playback streams Range `206` directly over HTTPS.

### 2.3 Google OAuth Production Checklist

In **Google Cloud Console → APIs & Services**:

1. **OAuth consent screen:** Switch publishing status from `Testing` to **`Published`** (scopes: `openid`, `email`, `profile`).
2. **Authorized JavaScript origins:** `https://<public-web-domain>` (zero `http://localhost` or `127.0.0.1`).
3. **Authorized redirect URIs:** Exact HTTPS match:
   ```text
   https://<public-web-domain>/api/v1/auth/google/callback
   ```
4. Configure matching `ENABLE_GOOGLE_AUTH=true`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, and `GOOGLE_REDIRECT_URI` on the backend service.

### 2.4 Backend Service (`apps/api` on Render / Railway / Fly.io)

1. Build using root repository context `.` and [`apps/api/Dockerfile`](../apps/api/Dockerfile) (built-in multi-stage compile + non-root `node` user + `HEALTHCHECK` on `/api/v1/health`).
   - Example Render: **Runtime = Docker**, **Dockerfile Path = `apps/api/Dockerfile`**, **Build Context = `.`**, **Health Check Path = `/api/v1/health`**.
   - Example Railway: `RAILWAY_DOCKERFILE_PATH=apps/api/Dockerfile`, Root Directory `.`, Healthcheck `/api/v1/health`.
2. Configure environment variables in platform secret store:

| Variable                | Required Production Value                                                 |
| ----------------------- | ------------------------------------------------------------------------- |
| `NODE_ENV`              | `production` (image default)                                              |
| `HOST`                  | `0.0.0.0` (image default)                                                 |
| `PORT`                  | Platform injected (`3001` default)                                        |
| `APP_URL`               | `https://<public-web-domain>`                                             |
| `DATABASE_URL`          | Pooled PostgreSQL URL (`?sslmode=require`)                                |
| `DIRECT_URL`            | Direct PostgreSQL URL (`?sslmode=require`)                                |
| `DEV_DEMO_AUTH`         | `false` _(startup exits code `1` if `true`)_                              |
| `ENABLE_GOOGLE_AUTH`    | `true`                                                                    |
| `GOOGLE_CLIENT_ID`      | Google Web Client ID (secret)                                             |
| `GOOGLE_CLIENT_SECRET`  | Google Web Client Secret (secret)                                         |
| `GOOGLE_REDIRECT_URI`   | `https://<public-web-domain>/api/v1/auth/google/callback`                 |
| `STORAGE_DRIVER`        | `s3`                                                                      |
| `S3_ENDPOINT`           | `https://<account-id>.r2.cloudflarestorage.com`                           |
| `S3_REGION`             | `auto`                                                                    |
| `S3_BUCKET`             | `<bucket-name>`                                                           |
| `S3_ACCESS_KEY_ID`      | S3/R2 Access Key ID (secret)                                              |
| `S3_SECRET_ACCESS_KEY`  | S3/R2 Secret Access Key (secret)                                          |
| `MEDIA_PUBLIC_BASE_URL` | `https://media.<your-domain>`                                             |
| `TRUST_PROXY`           | **`2`** when Web Host rewrites to Backend; **`1`** if direct single proxy |
| `JSON_BODY_LIMIT`       | `100kb` (optional)                                                        |

> **Important (`TRUST_PROXY` & Rate Limit):** Set `TRUST_PROXY=2` behind Vercel/Cloudflare rewrite -> Render/Railway so `req.ip` accurately resolves the client IP without trusting spoofed headers. Run a single API instance unless adding a shared Redis rate-limit store later.

### 2.5 Frontend Hosting (`apps/web` on Vercel / Cloudflare Pages)

1. Root / Project settings:
   - **Install command:** `npm ci`
   - **Build command:** `npm run build -w @melofy/shared && npm run build -w @melofy/web`
   - **Output directory:** `apps/web/dist`
   - **Environment variable:** `VITE_API_BASE_URL=/api/v1`
2. Prepend the live backend origin rewrite to [`apps/web/vercel.json`](../apps/web/vercel.json) before the SPA catch-all rule:

```json
{
  "$schema": "https://openapi.vercel.sh/vercel.json",
  "rewrites": [
    {
      "source": "/api/v1/:path*",
      "destination": "https://<YOUR_RENDER_OR_RAILWAY_HOST>/api/v1/:path*"
    },
    {
      "source": "/((?!api/v1/|assets/).*)",
      "destination": "/index.html"
    }
  ],
  "headers": [
    {
      "source": "/assets/(.*)",
      "headers": [
        {
          "key": "Cache-Control",
          "value": "public, max-age=31536000, immutable"
        }
      ]
    }
  ]
}
```

### 2.6 First Admin Account Bootstrap

1. Sign in once on the live site using Google OAuth (creates initial user with `role = 'USER'`).
2. Promote that account once in PostgreSQL (`psql` or Neon/Supabase SQL editor):
   ```sql
   UPDATE users SET role = 'ADMIN' WHERE id = '<your-user-uuid>';
   ```
3. Subsequent Creator approvals and user role changes can be managed directly in `/admin`.

---

## 3. Rollback & Incident Procedures

- **Code rollback:** Redeploy the previous known-good Docker image tag or Vercel deployment; never run `prisma migrate reset` in production.
- **Database safety:** Create a Neon branch or Supabase snapshot before deploying any release with new Prisma migrations.
- **Secret leak:** Immediately rotate Google Client Secret, R2 API Token, and PostgreSQL password, then redeploy; active DB sessions can be cleared via `DELETE FROM sessions;` if compromised.
