# syntax=docker/dockerfile:1
# Build: docker build -f .docker/web/Dockerfile --build-arg VITE_API_URL=https://api.exemplo.com -t project-web .

ARG NODE_VERSION=22

# ---------- build: instala deps do web e gera os arquivos estáticos ----------
FROM node:${NODE_VERSION}-alpine AS build
WORKDIR /app
COPY package.json package-lock.json .npmrc ./
COPY apps/web/package.json apps/web/
COPY packages/shared/package.json packages/shared/
RUN --mount=type=cache,target=/root/.npm \
    npm ci -w @qualidade5s/web --include-workspace-root=false

COPY tsconfig.base.json ./
COPY packages/shared packages/shared
COPY apps/web apps/web

# Variáveis VITE_* são embutidas no bundle durante o build.
ARG VITE_API_URL
RUN test -n "$VITE_API_URL" || (echo "ERRO: build arg VITE_API_URL é obrigatório" && exit 1)
ENV VITE_API_URL=${VITE_API_URL}
RUN npm run build -w @qualidade5s/web

# ---------- runtime: nginx sem root servindo apenas os estáticos ----------
FROM nginxinc/nginx-unprivileged:alpine AS runtime
COPY .docker/web/nginx.conf /etc/nginx/conf.d/default.conf
COPY .docker/web/security-headers.conf /etc/nginx/snippets/security-headers.conf
COPY --from=build /app/apps/web/dist /usr/share/nginx/html
EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=5s --start-period=5s --retries=3 \
  CMD wget -qO- http://127.0.0.1:8080/healthz > /dev/null || exit 1
