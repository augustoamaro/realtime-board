# syntax=docker/dockerfile:1

# --- build: install the workspace and bundle the sync server -----------------
FROM node:20-slim AS build
ENV PNPM_HOME=/pnpm
ENV PATH=$PNPM_HOME:$PATH
RUN corepack enable
WORKDIR /repo
COPY . .
RUN pnpm install --frozen-lockfile
RUN pnpm --filter @board/sync build
# Produce a self-contained directory with prod deps + the built bundle.
RUN pnpm --filter @board/sync --prod --legacy deploy /app

# --- runtime -----------------------------------------------------------------
FROM node:20-slim AS runtime
ENV NODE_ENV=production
ENV PORT=1234
ENV LEVELDB_DIR=/data/leveldb
WORKDIR /app
COPY --from=build /app /app
RUN mkdir -p /data
EXPOSE 1234
CMD ["node", "dist/index.js"]
