# ── Build stage: install deps and build the Next.js app ────────────────
FROM node:22-alpine AS build
WORKDIR /app

# Enable libc compatibility and corepack for pnpm
RUN apk add --no-cache libc6-compat
RUN corepack enable

# Install workspace dependencies from the lockfile
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json ./
COPY apps/web/package.json apps/web/
COPY packages/core/package.json packages/core/
COPY packages/db/package.json packages/db/
COPY tooling/tsconfig/package.json tooling/tsconfig/
RUN pnpm install --frozen-lockfile

# Copy sources and build the Next.js app
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
RUN pnpm --filter @news/web build

# ── Runtime stage: minimal image running the Next.js server ───────────
FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME="0.0.0.0"

# Install tools needed for health checks and corepack
RUN apk add --no-cache libc6-compat wget curl
RUN corepack enable

# Copy workspace configuration and dependencies
COPY --from=build --chown=node:node /app/package.json ./package.json
COPY --from=build --chown=node:node /app/pnpm-workspace.yaml ./pnpm-workspace.yaml
COPY --from=build --chown=node:node /app/pnpm-lock.yaml ./pnpm-lock.yaml
COPY --from=build --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/apps/web/.next ./apps/web/.next
COPY --from=build --chown=node:node /app/apps/web/public ./apps/web/public
COPY --from=build --chown=node:node /app/apps/web/package.json ./apps/web/package.json
COPY --from=build --chown=node:node /app/packages ./packages
COPY --from=build --chown=node:node /app/tooling ./tooling

# Switch to non-root user
USER node

EXPOSE 3000

# Container healthcheck targeting the Next.js health endpoint
HEALTHCHECK --interval=15s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3000/api/health || exit 1

CMD ["pnpm", "--filter", "@news/web", "start"]
