# AGENTS.md — `apps/api` (`@qualidade5s/api`)

API em **Node.js 22 + Express 5 + TypeScript (ESM)**. Leia antes o [`AGENTS.md` da raiz](../../AGENTS.md).

## Documentação da API (`docs/`)

Consulte a especificação arquitetural antes de criar rotas, serviços ou alterar o banco:

- [`docs/architecture.md`](docs/architecture.md): camadas, autenticação Microsoft Entra ID (JWKS), RBAC, Azure Blob Storage (SAS), motor de cálculo 5S, sincronização idempotente e relatórios.
- [`docs/database.md`](docs/database.md): modelagem SQL Server (schema `[5s]`) + Prisma, evolução do schema, índices filtrados, `CHECK` constraints, migrações e seed inicial.
- [`docs/api-contracts.md`](docs/api-contracts.md): convenções REST, catálogo completo de endpoints `/api/v1/*` e contratos em `@qualidade5s/shared`.

## Comandos

Rode da raiz com `-w @qualidade5s/api`, ou dentro desta pasta:

| Script              | O que faz                                           |
| ------------------- | --------------------------------------------------- |
| `npm run dev`       | `tsx watch`, carrega `.env` se existir (porta 3000) |
| `npm test`          | Vitest (`tests/**/*.test.ts`)                       |
| `npm run typecheck` | `tsc --noEmit` (src + tests)                        |
| `npm run lint`      | ESLint                                              |
| `npm run build`     | `tsc -p tsconfig.build.json` → `dist/`              |
| `npm start`         | `node dist/server.js`                               |

## Arquitetura

```text
src/
├── config/env.ts        # único ponto de leitura de process.env (zod)
├── app.ts               # createApp(): monta middlewares e rotas — NÃO abre porta
├── server.ts            # listen + graceful shutdown — único arquivo que sobe o servidor
├── routes/              # Routers do Express; routes/index.ts agrega tudo
├── controllers/         # traduzem HTTP ⇄ chamada de serviço; sem regra de negócio
├── services/            # regras de negócio (sem req/res)
├── repositories/        # acesso a dados (banco, APIs externas)
├── schemas/             # schemas zod de entrada (body, params, query)
├── middlewares/         # request-id, not-found, error-handler
├── utils/               # HttpError e helpers puros
└── types/               # augmentations (ex.: Request.id)
```

Fluxo de uma requisição: `route → controller → service → repository`. Crie as camadas só quando forem necessárias: uma rota simples pode ter apenas route + controller (como `/health`).

## Regras

- **ESM com `NodeNext`:** imports relativos levam a extensão **`.js`** (`import { x } from './foo.js'`), mesmo o arquivo sendo `.ts`.
- **Env:** nunca leia `process.env` fora de `src/config/env.ts`. Ao criar uma variável, adicione ao schema, ao `.env.example` e à tabela do README. Em `production`, uma variável inválida derruba o boot, e é para ser assim.
- **`app.ts` x `server.ts`:** `app.ts` precisa continuar importável sem efeitos colaterais (os testes usam `createApp()` direto). Não chame `listen` nem crie timers ou conexões no import de `app.ts`.
- **Novas rotas:** crie `routes/<recurso>.routes.ts` e registre em `routes/index.ts`. Use nomes no plural e em kebab-case (`/inspection-items`).
- **Erros:** para erros esperados, lance `new HttpError(status, mensagem)` (ou passe a `next`). O Express 5 já encaminha erros de handlers `async`, então não envolva handlers em try/catch só para chamar `next`. Nunca responda com stack trace: o `error-handler` esconde detalhes de erros 5xx e sempre devolve o `requestId`.
- **Formato de erro:** `{ "error": { "message": string, "requestId": string } }`. Mantenha esse formato.
- **Validação de entrada:** valide body, params e query com zod (em `schemas/`) antes de chegar no service. Uma entrada inválida deve virar um erro 400.
- **Logs:** use `console.*` sempre com `req.id` no prefixo (`[${req.id}] ...`). Não logue segredos nem dados pessoais. Ainda não há lib de log: proponha antes de adicionar uma.
- **Request ID:** o header `X-Request-Id` é reaproveitado se for válido, ou então gerado, e é sempre devolvido na resposta. Não remova esse comportamento.
- **CORS:** as origens vêm só de `CORS_ORIGIN`. Nunca use `origin: '*'`.
- **Contratos com o web:** os tipos de resposta consumidos pelo front ficam em `@qualidade5s/shared` (sempre com `import type`). Nunca exporte nada desta pasta para o web.

## Testes

- Ficam em `tests/`, com Vitest e supertest contra `createApp()`, sem subir servidor nem abrir porta.
- Toda rota nova precisa de testes do caminho feliz e dos erros principais (400/404).
- `NODE_ENV=test` é definido em `vitest.config.ts`.

## Docker

- Imagem: `.docker/api/Dockerfile`, em multi-stage. A imagem final tem só `node_modules` de produção e `dist/`, roda com o usuário `node` e tem `HEALTHCHECK` em `/health`.
- Uma dependência usada em runtime precisa estar em `dependencies` (não em `devDependencies`), senão ela some da imagem final.
- Arquivos fora de `apps/api/` e `packages/shared/` não entram no contexto: veja `.docker/api/Dockerfile.dockerignore`.
