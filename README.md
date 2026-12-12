# Qualidade 5S

Monorepo com **npm Workspaces** contendo duas aplicações independentes:

| App                             | Stack                                                                           | Porta dev | Porta container |
| ------------------------------- | ------------------------------------------------------------------------------- | --------- | --------------- |
| `apps/web` (`@qualidade5s/web`) | React 19 + Vite + TypeScript + React Router + Tailwind v4 + shadcn/ui + Zustand | 5173      | 8080 (nginx)    |
| `apps/api` (`@qualidade5s/api`) | Node.js 22 + Express 5 + TypeScript (ESM)                                       | 3000      | 3000            |

## Visão geral da arquitetura

- **Um repositório, duas aplicações.** Web e API têm `package.json`, scripts, variáveis de ambiente, Dockerfile e deploy próprios. Nenhuma das duas precisa da outra para compilar, testar ou gerar imagem.
- **Um único `package-lock.json`** na raiz resolve todas as dependências. Não crie lockfiles dentro dos workspaces.
- **Comunicação só por HTTP.** O web chama a API pela URL pública (`VITE_API_URL`) e a API libera a origem do web via CORS (`CORS_ORIGIN`).
- **`packages/shared`** contém apenas contratos puros (tipos/constantes). Hoje só exporta `HealthResponse`. Ele não tem build: os apps importam o source com `import type`, que some na compilação e não vai para o runtime.
- **Deploy independente:** cada Dockerfile envia ao build somente os arquivos do seu app (`Dockerfile.dockerignore`), e no Coolify cada recurso tem _Watch Paths_ próprios.

## Estrutura de diretórios

```text
.
├── apps/
│   ├── web/                    # React + Vite
│   │   ├── public/
│   │   ├── src/
│   │   │   ├── features/       # código por funcionalidade (components/ hooks/ store/ api/ + index.ts)
│   │   │   ├── pages/          # páginas finas que compõem features
│   │   │   ├── routes/         # definição de rotas (router.tsx)
│   │   │   ├── layouts/        # layouts de página (RootLayout)
│   │   │   ├── components/ui/  # componentes do shadcn/ui
│   │   │   ├── stores/         # stores Zustand globais
│   │   │   ├── lib/            # infraestrutura (env.ts, utils.ts)
│   │   │   ├── services/       # cliente HTTP da API
│   │   │   ├── styles/         # Tailwind + tokens do tema
│   │   │   ├── assets/  hooks/  types/
│   │   │   ├── test/           # setup do Vitest
│   │   │   ├── App.tsx
│   │   │   └── main.tsx
│   │   ├── components.json     # configuração do CLI do shadcn/ui
│   │   ├── .env.example
│   │   ├── eslint.config.js
│   │   ├── index.html
│   │   ├── package.json
│   │   ├── tsconfig*.json
│   │   └── vite.config.ts
│   └── api/                    # Express
│       ├── src/
│       │   ├── config/         # env.ts (validação com zod)
│       │   ├── controllers/  routes/  middlewares/
│       │   ├── services/  repositories/  schemas/   # reservados para regras de negócio
│       │   ├── utils/  types/
│       │   ├── app.ts          # compõe a aplicação Express (sem abrir porta)
│       │   └── server.ts       # sobe o servidor e faz graceful shutdown
│       ├── tests/
│       ├── .env.example
│       ├── eslint.config.js
│       ├── package.json
│       ├── tsconfig.json       # typecheck (src + tests)
│       ├── tsconfig.build.json # build de produção (src → dist)
│       └── vitest.config.ts
├── packages/
│   └── shared/                 # contratos TypeScript compartilhados
├── .docker/
│   ├── web/  Dockerfile, Dockerfile.dockerignore, nginx.conf, security-headers.conf
│   └── api/  Dockerfile, Dockerfile.dockerignore
├── .npmrc  .nvmrc  .prettierrc  tsconfig.base.json
├── package.json  package-lock.json
└── README.md
```

> Pastas com `.gitkeep` estão vazias de propósito: elas marcam a convenção. Remova o `.gitkeep` ao adicionar o primeiro arquivo.

## Pré-requisitos

- **Node.js 22** (veja `.nvmrc`; `nvm use`). O `.npmrc` tem `engine-strict=true`.
- **npm 10+**. Não use pnpm, Yarn ou Bun.
- **Docker** (BuildKit, padrão no Docker atual), só para gerar as imagens.

## Instalação

```bash
npm install
cp apps/web/.env.example apps/web/.env
cp apps/api/.env.example apps/api/.env
```

## Desenvolvimento

```bash
npm run dev        # web + api juntos (concurrently)
npm run dev:web    # somente o web  → http://localhost:5173
npm run dev:api    # somente a api  → http://localhost:3000/health
```

A página inicial do web chama `GET /health` da API e mostra o status. Isso confirma que env, CORS e os tipos compartilhados estão funcionando.

## Scripts disponíveis

### Raiz

| Script                              | O que faz                     |
| ----------------------------------- | ----------------------------- |
| `dev` / `dev:web` / `dev:api`       | Desenvolvimento               |
| `build` / `build:web` / `build:api` | Build (todos ou um app)       |
| `test` / `test:web` / `test:api`    | Testes com Vitest             |
| `typecheck`                         | `tsc` em todos os workspaces  |
| `lint`                              | ESLint em todos os workspaces |
| `format` / `format:check`           | Prettier                      |

Para rodar qualquer script de um workspace: `npm run <script> -w @qualidade5s/<app>`.

### `apps/web`

`dev`, `build` (`tsc -b && vite build` → `dist/`), `preview`, `test`, `test:watch`, `typecheck`, `lint`.

### `apps/api`

`dev` (`tsx watch`, carrega `.env` se existir), `build` (`tsc` → `dist/`), `start` (`node dist/server.js`), `test`, `test:watch`, `typecheck`, `lint`.

## Configuração de ambiente

Cada app tem o seu `.env.example`. Os arquivos `.env` **não são versionados** e nada é compartilhado automaticamente entre os apps.

### Web (`apps/web/.env`)

| Variável       | Obrigatória | Descrição                                                                                                                                      |
| -------------- | ----------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `VITE_API_URL` | sim         | URL pública da API. É **embutida no bundle no momento do build**, então é pública por definição: nunca coloque segredos em variáveis `VITE_*`. |

A validação fica em `src/lib/env.ts` (zod). O app falha ao iniciar se a URL for inválida.

### API (`apps/api/.env`)

| Variável      | Obrigatória       | Padrão                  | Descrição                                 |
| ------------- | ----------------- | ----------------------- | ----------------------------------------- |
| `NODE_ENV`    | não               | `development`           | `development`, `test` ou `production`     |
| `PORT`        | não               | `3000`                  | Porta HTTP                                |
| `CORS_ORIGIN` | **em production** | `http://localhost:5173` | Origens permitidas, separadas por vírgula |

A validação fica em `src/config/env.ts` (zod). O processo encerra no boot com a lista de erros se algo estiver inválido.

## Build independente

```bash
npm run build:web   # gera apps/web/dist (não precisa da API)
npm run build:api   # gera apps/api/dist
npm start -w @qualidade5s/api
```

## Imagens Docker

O contexto de build é sempre a **raiz do repositório** (para usar o `package-lock.json` e os manifests dos workspaces). Cada Dockerfile tem um `Dockerfile.dockerignore` ao lado, que envia só os arquivos do próprio app, então mudanças em um app não invalidam o cache do outro.

```bash
# API: multi-stage, só dependências de produção, usuário "node", HEALTHCHECK em /health
docker build -f .docker/api/Dockerfile -t project-api .
docker run --rm -p 3000:3000 -e CORS_ORIGIN=http://localhost:8080 project-api

# Web: build do Vite + nginx-unprivileged (sem root), porta 8080, HEALTHCHECK em /healthz
docker build -f .docker/web/Dockerfile --build-arg VITE_API_URL=http://localhost:3000 -t project-web .
docker run --rm -p 8080:8080 project-web
```

O build do web **falha de propósito** se `VITE_API_URL` não for informado.

## Deploy no Coolify

Crie **dois recursos** no mesmo projeto/ambiente, os dois apontando para o mesmo repositório Git e a mesma branch, com Build Pack **Dockerfile**.

| Campo               | Frontend (web)                                                            | Backend (api)                                                             |
| ------------------- | ------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| Base Directory      | `/`                                                                       | `/`                                                                       |
| Dockerfile Location | `/.docker/web/Dockerfile`                                                 | `/.docker/api/Dockerfile`                                                 |
| Ports Exposes       | `8080`                                                                    | `3000`                                                                    |
| Domínio             | `https://app.seudominio.com`                                              | `https://api.seudominio.com`                                              |
| Variáveis           | `VITE_API_URL=https://api.seudominio.com` marcada como **Build Variable** | `NODE_ENV=production`, `CORS_ORIGIN=https://app.seudominio.com` (runtime) |
| Health check        | `/healthz` (porta 8080)                                                   | `/health` (porta 3000)                                                    |
| Watch Paths         | ver abaixo                                                                | ver abaixo                                                                |

**Base Directory** precisa ser a raiz (`/`). Se apontar para `apps/web` ou `apps/api`, o build perde o acesso ao `package-lock.json` e ao `packages/shared`.

### Watch Paths (deploy só do que mudou)

Sem Watch Paths, todo push reimplanta os dois recursos. Configure:

**web**

```
apps/web/**
packages/shared/**
package.json
package-lock.json
.npmrc
tsconfig.base.json
.docker/web/**
```

**api**

```
apps/api/**
packages/shared/**
package.json
package-lock.json
.npmrc
tsconfig.base.json
.docker/api/**
```

Mudanças no `package-lock.json` disparam os dois, porque o lockfile é único. Isso é esperado: uma dependência pode ter mudado para qualquer um dos apps.

### Domínios e comunicação

1. Aponte os registros DNS `app.` e `api.` para o servidor do Coolify. O proxy do Coolify emite os certificados TLS.
2. No **web**, `VITE_API_URL` deve ser a URL **pública** da API, porque é o navegador do usuário que faz as chamadas, e não o container.
3. Na **API**, `CORS_ORIGIN` deve listar a(s) origem(ns) exata(s) do web, com esquema e sem barra final (ex.: `https://app.seudominio.com`). Separe várias origens com vírgula (ex.: preview + produção).
4. Trocar a URL da API exige **redeploy do web**, porque a variável fica no bundle. Trocar `CORS_ORIGIN` exige só reiniciar a API.

## Adicionando um pacote compartilhado

Use `packages/*` somente quando houver necessidade real de compartilhar algo: tipos, contratos, schemas de validação ou constantes. **Nunca** coloque ali código de infraestrutura, acesso a banco ou serviços da API, e o web nunca deve importar módulos internos de `apps/api`.

1. Crie `packages/<nome>/package.json`:
   ```json
   {
     "name": "@qualidade5s/<nome>",
     "version": "0.0.0",
     "private": true,
     "type": "module",
     "exports": { ".": "./src/index.ts" },
     "types": "./src/index.ts"
   }
   ```
2. Crie `packages/<nome>/src/index.ts` e um `tsconfig.json` que estenda `../../tsconfig.base.json` (copie o de `packages/shared`).
3. Adicione aos apps que vão usar:
   ```bash
   npm install -D @qualidade5s/<nome>@* -w @qualidade5s/web -w @qualidade5s/api
   ```
4. Importe pelo nome do pacote, nunca por caminho relativo (`import type { X } from '@qualidade5s/<nome>'`).
5. Adicione `!packages/<nome>/**` nos `Dockerfile.dockerignore` e um `COPY packages/<nome>/package.json ...` / `COPY packages/<nome> ...` nos Dockerfiles dos apps que o usam, além do caminho nos Watch Paths.

> Os pacotes ficam sem build enquanto exportarem só tipos (`import type`). Se um pacote passar a exportar **código de runtime** usado pela API, ele precisará de um passo de build (ex.: `tsc` → `dist`, com `exports` apontando para o JS) e de entrar como `dependency` (não `devDependency`), porque o Node em produção não executa `.ts`.
