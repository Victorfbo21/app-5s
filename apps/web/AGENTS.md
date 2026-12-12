# AGENTS.md — `apps/web` (`@qualidade5s/web`)

Frontend em **React 19 + Vite + TypeScript + React Router 7**, gerado como arquivos estáticos e servido por nginx. Leia antes o [`AGENTS.md` da raiz](../../AGENTS.md).

## Comandos

Rode da raiz com `-w @qualidade5s/web`, ou dentro desta pasta:

| Script              | O que faz                               |
| ------------------- | --------------------------------------- |
| `npm run dev`       | Vite em http://localhost:5173           |
| `npm test`          | Vitest + Testing Library (jsdom)        |
| `npm run typecheck` | `tsc -b`                                |
| `npm run lint`      | ESLint (inclui regras de hooks)         |
| `npm run build`     | `tsc -b && vite build` → `dist/`        |
| `npm run preview`   | Serve o `dist/` localmente (porta 4173) |

## Arquitetura (organizada por funcionalidade)

```text
src/
├── features/<feature>/  # tudo de uma funcionalidade: componentes, hooks, testes e index.ts público
├── routes/              # router.tsx (createBrowserRouter) e componentes de página
├── layouts/             # layouts com <Outlet /> (RootLayout)
├── components/          # componentes de UI genéricos, reutilizados por várias features
├── hooks/               # hooks genéricos (não ligados a uma feature)
├── services/            # cliente HTTP (api.ts): único lugar que chama fetch
├── lib/                 # infraestrutura: env.ts (zod)
├── styles/              # CSS global
├── types/               # tipos globais do front
├── assets/              # imagens e fontes importadas pelo código
└── test/setup.ts        # setup do Vitest (jest-dom + cleanup)
```

## Regras

- **Features:** cada feature expõe a sua API pública por um `index.ts`. De fora, importe `@/features/<feature>`, nunca arquivos internos dela. Uma feature não importa internos de outra feature.
- **Alias:** use `@/` para `src/` (`import { env } from '@/lib/env'`). Evite `../../`.
- **Rotas:** registre páginas em `routes/router.tsx`. A página só compõe features: a lógica fica na feature.
- **Chamadas HTTP:** sempre via `services/api.ts` (`apiGet` etc.), nunca `fetch` direto em componentes. A URL base vem de `env.apiUrl`.
- **Env:** leia variáveis só por `src/lib/env.ts`, nunca `import.meta.env` espalhado pelo código. Ao criar uma variável, ela precisa começar com `VITE_`, entrar no schema zod, em `src/vite-env.d.ts`, no `.env.example`, no README e, se for usada no build, no `ARG` do Dockerfile.
- **Segredos:** nada de segredos no front. Toda variável `VITE_*` acaba no bundle público.
- **Contratos com a API:** os tipos de resposta vêm de `@qualidade5s/shared` (sempre com `import type`). Nunca importe nada de `apps/api`.
- **Estados assíncronos:** trate loading, sucesso e erro de forma explícita (veja `features/health/useHealth.ts`) e cancele as requisições com `AbortController` no cleanup.
- **Acessibilidade:** use HTML semântico, `role="alert"` para erros e textos visíveis em português.
- **Estilos:** CSS simples em `styles/`. Não adicione framework de CSS, biblioteca de estado ou de data fetching sem combinar antes.

## Testes

- Os testes ficam ao lado do código (`*.test.tsx`), com Vitest + Testing Library.
- Teste o comportamento visível (texto, roles), não detalhes de implementação.
- Mocke a rede com `vi.stubGlobal('fetch', ...)`. Nenhum teste chama a API real. `VITE_API_URL` já é definido em `vite.config.ts` para os testes.

## Build e Docker

- `VITE_API_URL` é embutida no **build**. Na imagem, ela é passada com `--build-arg` (no Coolify, como Build Variable), e o build falha se ela faltar. Trocar a URL exige um rebuild.
- Imagem: `.docker/web/Dockerfile` → `nginx-unprivileged` na porta 8080, com fallback de SPA, cache longo em `/assets/`, `index.html` sem cache e health check em `/healthz`.
- Uma rota nova do React Router funciona em produção sem mudar o nginx (o fallback cobre). Não crie rotas de front que comecem com `/assets/` ou `/healthz`.
- Arquivos fora de `apps/web/` e `packages/shared/` não entram no contexto: veja `.docker/web/Dockerfile.dockerignore`.
