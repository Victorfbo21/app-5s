# AGENTS.md — `apps/web` (`@qualidade5s/web`)

Frontend em **React 19 + Vite + TypeScript + React Router 7**, com **Tailwind CSS v4 + shadcn/ui** e **Zustand**, gerado como arquivos estáticos e servido por nginx. Leia antes o [`AGENTS.md` da raiz](../../AGENTS.md).

## Documentação do Frontend (`docs/`)

Consulte a especificação arquitetural antes de criar features, rotas ou fluxos offline:

- [`docs/architecture.md`](docs/architecture.md): mapa de features e rotas RBAC, autenticação Microsoft Entra ID (MSAL), cliente HTTP, design system mobile-first e compressão de imagens.
- [`docs/offline-sync.md`](docs/offline-sync.md): PWA (`vite-plugin-pwa`), modelagem IndexedDB (`Dexie.js`), gestão de sessão offline e máquina de estados da fila de sincronização.
- Skill [`.agents/skills/penpot-frontend/SKILL.md`](../../.agents/skills/penpot-frontend/SKILL.md): fluxo de prototipação no Penpot e codificação de interfaces via MCP.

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
├── features/<feature>/  # tudo de uma funcionalidade, com index.ts público (veja abaixo)
├── pages/               # páginas finas registradas no router: só compõem features
├── routes/              # router.tsx (createBrowserRouter)
├── layouts/             # layouts com <Outlet /> (RootLayout: header + sidebar recolhível)
├── components/ui/       # componentes do shadcn/ui (gerados pelo CLI, editáveis)
├── components/          # outros componentes genéricos, reutilizados por várias features
├── stores/              # stores Zustand globais (ex.: uiStore: preferências de interface)
├── hooks/               # hooks genéricos (não ligados a uma feature)
├── services/            # cliente HTTP (api.ts): único lugar que chama fetch
├── lib/                 # infraestrutura: env.ts (zod), utils.ts (cn)
├── styles/global.css    # entrada do Tailwind + tokens do tema
├── types/               # tipos globais do front
├── assets/              # imagens e fontes importadas pelo código
└── test/setup.ts        # setup do Vitest (jest-dom, cleanup, reset de stores e localStorage)
```

### Estrutura de uma feature

```text
features/<feature>/
├── components/   # componentes da feature (+ *.test.tsx ao lado)
├── hooks/        # hooks da feature (ex.: busca de dados com loading/erro)
├── store/        # store Zustand local da feature
├── api/          # funções que chamam services/api.ts para os endpoints da feature
├── types.ts      # tipos internos da feature
└── index.ts      # API pública: só o que outras camadas podem usar
```

Crie cada subpasta **só quando precisar** dela. `features/health` é a referência.

### Direção das dependências

`pages/`, `layouts/` e `routes/` → `features/` → código genérico (`components/`, `hooks/`, `lib/`, `services/`, `stores/`, `types/`). O ESLint (`no-restricted-imports`) bloqueia:

- importar arquivos internos de uma feature (`@/features/x/components/...`): use `@/features/x`;
- código genérico importar `@/features`, `@/pages`, `@/layouts` ou `@/routes`.

## Regras

- **Features:** cada feature expõe a sua API pública por um `index.ts`. De fora, importe `@/features/<feature>`, nunca arquivos internos dela. Dentro da feature, use caminhos relativos. Evite que uma feature dependa de outra: quem junta features é a página.
- **Alias:** use `@/` para `src/` (`import { env } from '@/lib/env'`). Evite `../../`.
- **Rotas e páginas:** crie a página em `pages/` e registre-a em `routes/router.tsx`. A página só compõe features: a lógica fica na feature.
- **Chamadas HTTP:** sempre via `services/api.ts` (`apiGet` etc.), nunca `fetch` direto em componentes. A URL base vem de `env.apiUrl`.
- **Env:** leia variáveis só por `src/lib/env.ts`, nunca `import.meta.env` espalhado pelo código. Ao criar uma variável, ela precisa começar com `VITE_`, entrar no schema zod, em `src/vite-env.d.ts`, no `.env.example`, no README e, se for usada no build, no `ARG` do Dockerfile.
- **Segredos:** nada de segredos no front. Toda variável `VITE_*` acaba no bundle público.
- **Contratos com a API:** os tipos de resposta vêm de `@qualidade5s/shared` (sempre com `import type`). Nunca importe nada de `apps/api`.
- **Estados assíncronos:** trate loading, sucesso e erro de forma explícita (veja `features/health/hooks/useHealth.ts`) e cancele as requisições com `AbortController` no cleanup.
- **Acessibilidade:** use HTML semântico, `role="alert"` para erros e textos visíveis em português. O `Alert` do shadcn já vem com `role="alert"`: em mensagens que não são erro (loading, sucesso), passe `role="status"`.
- **Estado (Zustand):** só para estado de cliente/UI (filtros, seleção, rascunhos, preferências). Dados da API ficam em hooks da feature, não em store. Store de uma feature fica em `features/<f>/store/`; em `stores/` só fica o que é realmente global. Tipe o store (`create<State>()(...)`), leia com seletores (`useUiStore((s) => s.sidebarOpen)`) e use `persist` só para preferências do usuário. Todo store novo precisa ser resetado no `afterEach` de `test/setup.ts`.
- **Estilos (Tailwind v4):** use utilitários Tailwind nos componentes e `cn()` (`@/lib/utils`) para classes condicionais. Não há `tailwind.config.js`: o tema fica em `styles/global.css` (`:root` + `@theme inline`). Não crie CSS por componente nem cores soltas (`#hex`, `bg-blue-700`): use os tokens. A ordem das classes é ajustada pelo `prettier-plugin-tailwindcss` (`npm run format`).
- **Tokens da marca:** `primary` (#003B8E), `secondary` (#C8DDF0, Azul Gelo), `muted` (#F4F7FA), `foreground` (#333333), `cta` (#2CC4E5, botões de ação, sempre com `text-cta-foreground` azul-escuro, porque texto branco reprova no contraste) e `eco` (#18A84B, ESG/meio ambiente/sucesso). Só tema claro.
- **shadcn/ui:** os componentes ficam em `components/ui/` e podem ser editados (ex.: a variante `cta` do `Button`). Para adicionar um novo, rode **dentro de `apps/web`** `npx shadcn@latest add <componente>` e depois confira: nenhum `package-lock.json` criado em `apps/web`, versões exatas no `package.json` e imports de `@/lib/utils` (o CLI já gerou `from "cn"` por engano; nesse caso corrija o import e desinstale o pacote `cn`). Não instale outra biblioteca de componentes.
- **Novas bibliotecas:** não adicione outra biblioteca de CSS, de estado ou de data fetching sem combinar antes.

## Testes

- Os testes ficam ao lado do código (`*.test.tsx`), com Vitest + Testing Library.
- Teste o comportamento visível (texto, roles), não detalhes de implementação.
- Os stores Zustand e o `localStorage` são resetados entre os testes em `test/setup.ts`.
- Mocke a rede com `vi.stubGlobal('fetch', ...)`. Nenhum teste chama a API real. `VITE_API_URL` já é definido em `vite.config.ts` para os testes.

## Build e Docker

- `VITE_API_URL` é embutida no **build**. Na imagem, ela é passada com `--build-arg` (no Coolify, como Build Variable), e o build falha se ela faltar. Trocar a URL exige um rebuild.
- Imagem: `.docker/web/Dockerfile` → `nginx-unprivileged` na porta 8080, com fallback de SPA, cache longo em `/assets/`, `index.html` sem cache e health check em `/healthz`.
- Uma rota nova do React Router funciona em produção sem mudar o nginx (o fallback cobre). Não crie rotas de front que comecem com `/assets/` ou `/healthz`.
- Arquivos fora de `apps/web/` e `packages/shared/` não entram no contexto: veja `.docker/web/Dockerfile.dockerignore`.
