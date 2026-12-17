# Melofy API production image. Build from the repository root (npm workspaces):
#   docker build -f apps/api/Dockerfile -t melofy-api .
# Runtime config comes from the platform's environment (see apps/api/.env.example);
# no .env file or secret is copied into the image.

ARG NODE_VERSION=24.18.0

# ---- build: install workspace deps, compile @melofy/shared + @melofy/api ----
FROM node:${NODE_VERSION}-bookworm-slim AS build
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends openssl \
  && rm -rf /var/lib/apt/lists/*

COPY package.json package-lock.json tsconfig.base.json .prettierrc.json .prettierignore ./
COPY packages/shared/package.json packages/shared/
COPY apps/api/package.json apps/api/
# Only the manifest: npm ci needs every workspace listed in the lockfile to exist.
COPY apps/web/package.json apps/web/
RUN npm ci --include-workspace-root -w @melofy/shared -w @melofy/api

COPY packages/shared packages/shared
COPY apps/api apps/api
# prebuild runs `prisma generate` into src/generated, so dist/ contains the client.
RUN npm run build -w @melofy/shared && npm run build -w @melofy/api

# ---- runtime ----
FROM node:${NODE_VERSION}-bookworm-slim AS runtime
RUN apt-get update && apt-get install -y --no-install-recommends openssl \
  && rm -rf /var/lib/apt/lists/*
ENV NODE_ENV=production \
  HOST=0.0.0.0 \
  PORT=3001
WORKDIR /app

# ponytail: dev deps are kept because `prisma migrate deploy` needs the prisma CLI
# (a devDependency). Move prisma to dependencies and `npm prune --omit=dev` if image size matters.
COPY --from=build /app/node_modules node_modules
COPY --from=build /app/package.json ./
COPY --from=build /app/packages/shared/package.json packages/shared/
COPY --from=build /app/packages/shared/dist packages/shared/dist
COPY --from=build /app/apps/api/package.json /app/apps/api/prisma.config.ts apps/api/
COPY --from=build /app/apps/api/prisma apps/api/prisma
COPY --from=build /app/apps/api/dist apps/api/dist
# Royalty-free seed audio/covers, streamed by /api/v1/media for the seeded catalog.
COPY --from=build /app/apps/api/storage apps/api/storage

WORKDIR /app/apps/api
USER node
EXPOSE 3001

HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:'+(process.env.PORT||3001)+'/api/v1/health').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"]

# Apply pending migrations, then exec so node is PID 1 and receives SIGTERM for a clean DB disconnect.
CMD ["sh", "-c", "/app/node_modules/.bin/prisma migrate deploy && exec node dist/server.js"]
