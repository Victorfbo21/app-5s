# syntax=docker/dockerfile:1
# Build: docker build -f .docker/api/Dockerfile -t project-api .   (contexto = raiz do monorepo)

ARG NODE_VERSION=22

# ---------- base: apenas os manifests necessários para a API ----------
FROM node:${NODE_VERSION}-alpine AS base
WORKDIR /app
COPY package.json package-lock.json .npmrc ./
COPY apps/api/package.json apps/api/
COPY packages/shared/package.json packages/shared/

# ---------- build: deps completas + compilação TypeScript ----------
FROM base AS build
RUN --mount=type=cache,target=/root/.npm \
    npm ci -w @qualidade5s/api --include-workspace-root=false
COPY tsconfig.base.json ./
COPY packages/shared packages/shared
COPY apps/api apps/api
RUN npm run build -w @qualidade5s/api

# ---------- prod-deps: somente dependências de produção ----------
FROM base AS prod-deps
RUN --mount=type=cache,target=/root/.npm \
    npm ci -w @qualidade5s/api --include-workspace-root=false --omit=dev

# ---------- runtime ----------
FROM node:${NODE_VERSION}-alpine AS runtime
ENV NODE_ENV=production \
    PORT=3000
WORKDIR /app

COPY --from=prod-deps --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/apps/api/package.json ./package.json
COPY --from=build --chown=node:node /app/apps/api/dist ./dist

USER node
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -qO- "http://127.0.0.1:${PORT}/health" > /dev/null || exit 1

CMD ["node", "dist/server.js"]
