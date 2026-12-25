# Phoenix Travel API image. Build from the repo root, because Prisma needs ../database/prisma:
#   docker build -f backend/Dockerfile -t phoenix-backend .
# At start it applies pending migrations, then runs the server as the unprivileged `node` user.

# ---- 1. Dependencies + generated Prisma client ----
FROM node:22-alpine AS deps
WORKDIR /app/backend
COPY backend/package.json backend/package-lock.json backend/prisma.config.js ./
COPY database/prisma /app/database/prisma
# Production dependencies only; the postinstall script runs `prisma generate`.
RUN npm ci --omit=dev && npm cache clean --force

# ---- 2. Runtime ----
FROM node:22-alpine AS runtime
ENV NODE_ENV=production \
    BACKEND_PORT=4000
WORKDIR /app/backend

COPY --from=deps --chown=node:node /app/backend/node_modules ./node_modules
COPY --chown=node:node database/prisma /app/database/prisma
COPY --chown=node:node backend/ ./
COPY --from=deps --chown=node:node /app/backend/src/generated ./src/generated
RUN mkdir -p uploads && chown node:node uploads

USER node
EXPOSE 4000

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD wget -qO- "http://127.0.0.1:${BACKEND_PORT}/api/v1/health" > /dev/null || exit 1

# `exec` replaces the shell with node, so docker stop's SIGTERM reaches the server directly.
CMD ["sh", "-c", "node node_modules/prisma/build/index.js migrate deploy && exec node src/server.js"]
