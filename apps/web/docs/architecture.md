# Arquitetura do Frontend — `apps/web` (`@qualidade5s/web`)

Documento de referência arquitetural do frontend web/PWA da Plataforma Digital de Auditoria 5S. Deve ser lido em conjunto com [`apps/web/AGENTS.md`](../AGENTS.md) e [`offline-sync.md`](./offline-sync.md).

---

## 1. Visão Geral e Stack

| Camada / Responsabilidade | Tecnologia / Padrão                                                                    |
| ------------------------- | -------------------------------------------------------------------------------------- |
| Base                      | React 19 + Vite + TypeScript (`strict`, `noUncheckedIndexedAccess`)                    |
| Roteamento                | React Router 7 (`createBrowserRouter`)                                                 |
| Estilização e UI          | Tailwind CSS v4 (`styles/global.css`) + shadcn/ui (`components/ui/`) + `lucide-react`  |
| Estado de cliente/UI      | Zustand (`stores/` global e `features/<f>/store/` local)                               |
| Autenticação corporativa  | Microsoft Entra ID via `@azure/msal-browser` (OIDC + PKCE, previsto na Fase 1)         |
| Persistência Offline/PWA  | `vite-plugin-pwa` (Workbox) + `dexie` (IndexedDB), previstos na Fase 6                 |
| Gráficos (Dashboard)      | `recharts` (ou gráficos leves com tokens do tema, previsto na Fase 5)                  |
| Testes                    | Vitest + Testing Library (`jsdom`), testes ao lado do código (`*.test.tsx`)            |
| Build e Deploy            | SPA estática servida por `nginx-unprivileged` na porta `8080` (`.docker/web/Dockerfile`) |

> **Regras críticas de `apps/web/AGENTS.md`:**
> - Contratos com a API vêm sempre de `@qualidade5s/shared` com `import type`.
> - Toda chamada HTTP passa por `src/services/api.ts` (nunca `fetch` direto em componentes).
> - Direção de dependências (validada pelo ESLint): `pages/`, `layouts/`, `routes/` → `features/` → código genérico (`components/`, `hooks/`, `lib/`, `services/`, `stores/`, `types/`).
> - Nunca criar rotas iniciadas com `/assets/` ou `/healthz` (reservadas pelo nginx).

---

## 2. Mapa de Features e Estrutura de Diretórios

```text
apps/web/
├── docs/                          # Documentação arquitetural do frontend
│   ├── architecture.md
│   └── offline-sync.md
└── src/
    ├── features/
    │   ├── health/                # (Atual) Referência de estrutura de feature
    │   ├── auth/                  # (Fase 1) Login Entra ID, sessão/perfil, guardas RBAC
    │   ├── admin/                 # (Fase 2) Cadastros: unidades, áreas, usuários, sensos, critérios, faixas
    │   ├── audit-execution/       # (Fase 3) Nova auditoria, checklist 5S, guia rápido, câmera/foto, resumo
    │   ├── action-plans/          # (Fase 4) Listagem, filtros, detalhe, baixa com foto AFTER, reabertura
    │   ├── dashboard/             # (Fase 5) KPIs, gráficos por senso/evolução, filtros, exportação
    │   ├── ranking/               # (Fase 5) Ranking de áreas (LATEST/AVERAGE), delta, alerta de trava
    │   ├── offline-sync/          # (Fase 6) Central de sincronização, banner de status, preparo offline
    │   └── benchmarking/          # (Fase 7) Comparativo multi-unidades e linha do tempo de reincidência
    ├── pages/                     # Páginas finas registradas no router (apenas compõem features)
    ├── routes/
    │   └── router.tsx             # createBrowserRouter + guardas de autenticação e perfil
    ├── layouts/
    │   ├── RootLayout.tsx         # Shell autenticado: header com status offline/sync, sidebar desktop + navegação mobile
    │   └── AuthLayout.tsx         # Layout limpo para /login e /acesso-negado
    ├── components/
    │   ├── ui/                    # Componentes shadcn/ui (editáveis)
    │   └── ...                    # Componentes reutilizáveis entre features (ex.: ClassificationBadge, ImageLightbox)
    ├── services/
    │   ├── api.ts                 # Cliente HTTP base (apiGet, apiPost, apiPut, apiPatch, apiDownloadBlob)
    │   ├── auth-token.ts          # Provedor de Bearer token (MSAL silent refresh + tratamento offline)
    │   └── blob-upload.ts         # Upload direto (PUT) de imagem comprimida para SAS URL do Azure Blob
    ├── lib/
    │   ├── env.ts                 # Único ponto de leitura de import.meta.env (zod)
    │   ├── utils.ts               # cn() e utilitários puros
    │   ├── image-compression.ts   # Redimensionamento + compressão WebP/JPEG via Canvas
    │   ├── scoring-preview.ts     # Espelho puro do motor 5S para prévia imediata offline
    │   └── offline-db.ts          # (Fase 6) Schema Dexie.js (IndexedDB)
    ├── stores/
    │   ├── uiStore.ts             # Preferências de UI (sidebar, etc.)
    │   └── sessionStore.ts        # Estado de sessão do usuário logado (e cache offline)
    └── styles/
        └── global.css             # Tailwind v4 + tokens oficiais da marca (tema claro)
```

> **Regra de isolamento entre features:** cada `features/<nome>/` expõe sua API pública por `index.ts`. Uma feature nunca importa arquivos internos de outra feature; a composição acontece nas `pages/` ou via utilitários genéricos em `lib/` e `components/`.

---

## 3. Mapa de Rotas e Proteção RBAC

| Rota                              | Página / Composição                       | Perfis Permitidos                          |
| --------------------------------- | ----------------------------------------- | ------------------------------------------ |
| `/login`                          | `LoginPage` (`features/auth`)             | Público                                    |
| `/acesso-negado`                  | `AccessDeniedPage` (`features/auth`)      | Autenticado (sem perfil ou não provisionado) |
| `/`                               | Redireciona conforme perfil (`AUDITOR` → `/auditorias/nova`, demais → `/dashboard`) | Todos autenticados |
| `/dashboard`                      | `DashboardPage` (`dashboard` + `ranking`) | Todos autenticados                         |
| `/ranking`                        | `RankingPage` (`ranking`)                 | Todos autenticados                         |
| `/auditorias`                     | `AuditsListPage` (`audit-execution`)      | Todos autenticados (escopo RBAC na API)    |
| `/auditorias/nova`                | `NewAuditPage` (`audit-execution`)        | `AUDITOR`, `ADMIN`                         |
| `/auditorias/rascunho/:offlineId` | `AuditExecutionPage` (`audit-execution`)  | `AUDITOR`, `ADMIN`                         |
| `/auditorias/:id`                 | `AuditDetailPage` (`audit-execution`)     | Todos autenticados (escopo RBAC na API)    |
| `/planos-de-acao`                 | `ActionPlansPage` (`action-plans`)        | Todos autenticados                         |
| `/planos-de-acao/:id`             | `ActionPlanDetailPage` (`action-plans`)   | Todos autenticados (escopo RBAC na API)    |
| `/sincronizacao`                  | `SyncCenterPage` (`offline-sync`)         | `AUDITOR`, `ADMIN`                         |
| `/admin/*`                        | `Admin*Pages` (`admin`)                   | `ADMIN`                                    |
| `/benchmarking` *(Fase 2)*        | `BenchmarkingPage` (`benchmarking`)       | `EXECUTIVE`, `ADMIN`                       |

---

## 4. Fluxo de Autenticação (Microsoft Entra ID / MSAL)

1. `features/auth` inicializa `PublicClientApplication` (`@azure/msal-browser`) usando `VITE_ENTRA_CLIENT_ID`, `VITE_ENTRA_TENANT_ID` e `VITE_ENTRA_API_SCOPE` validados em `src/lib/env.ts`.
2. **Online:**
   - Login usa **redirect flow** (mais confiável em navegadores mobile/PWA do que popups).
   - Após retorno do redirect, `services/api.ts` injeta `Authorization: Bearer <token>` obtido via `acquireTokenSilent` e consulta `GET /api/v1/auth/me`.
   - O perfil interno retornado (`id`, `name`, `email`, `role`, `unit`) é salvo em `sessionStore` e espelhado no IndexedDB (`sessionCache`) para uso offline.
   - Se a API responder `403` (`USER_NOT_PROVISIONED` ou `USER_INACTIVE`), o usuário é levado a `/acesso-negado` com instrução clara e botão de logout.
3. **Offline:**
   - Veja detalhamento completo em [`offline-sync.md`](./offline-sync.md): a guarda de rota aceita `sessionCache` quando o aparelho está sem conexão para nunca travar o auditor no chão de fábrica.

---

## 5. Cliente HTTP (`src/services/api.ts`)

Extensão do cliente HTTP existente mantendo o padrão de cancelamento com `AbortController` e tratamento explícito de erros:

- **Funções:** `apiGet`, `apiPost`, `apiPut`, `apiPatch`, `apiDelete`, `apiDownloadBlob` (para Excel/PDF).
- **Cabeçalhos automáticos:** `Authorization: Bearer <token>` (quando autenticado) e `X-Request-Id` opcional para rastreabilidade.
- **Classe `ApiError`:** encapsula `status`, `message`, `code`, `requestId` e `details` vindos do envelope padrão da API.
- **Tratamento de `401`:** tenta 1 renovação silenciosa do token MSAL e repete a requisição; se falhar estando online, sinaliza necessidade de reautenticação (sem apagar dados offline).

---

## 6. Design System, Tokens e Ergonomia Mobile-First

Seguindo estritamente `apps/web/AGENTS.md`:

- **Tema único claro** com alto contraste para leitura sob iluminação industrial (galpões e áreas externas).
- **Tokens oficiais da marca** (`src/styles/global.css`):
  - `primary` (`#003B8E`): cabeçalhos, navegação ativa, identidade institucional.
  - `secondary` (`#C8DDF0` — Azul Gelo): realces suaves, superfícies selecionadas.
  - `muted` (`#F4F7FA`): fundo de seções secundárias e cards de apoio.
  - `foreground` (`#333333`): texto principal.
  - `cta` (`#2CC4E5` com `text-cta-foreground`): ações primárias (ex.: "Nova Auditoria", "Finalizar Auditoria").
  - `eco` (`#18A84B`): status positivo, selo **Excelência**, item **Conforme**.
  - Tokens semânticos adicionais no `@theme inline` para `warning` (Parcial / Muito Bom / Bom / Pendente) e `destructive` (NC / Atenção / Atrasado / Trava acionada) — sempre sem hex solto nos componentes.
- **Navegação adaptativa:**
  - **Mobile (`< md`):** barra inferior fixa com até 4 atalhos principais do perfil (ex.: para Auditor: `Nova Auditoria`, `Auditorias`, `Sincronização`, `Dashboard`) + topo compacto com indicador de conectividade.
  - **Desktop (`>= md`):** `RootLayout` com sidebar recolhível e área ampla para tabelas, dashboards e gestão à vista.
- **Alvos táteis no checklist:** botões de avaliação (`Conforme`, `Parcial`, `NC`, `N.A.`) com altura mínima `48px` (`min-h-12`), ícones + rótulo legível (nunca depender apenas de cor para acessibilidade).

---

## 7. Captura de Câmera e Compressão no Cliente (`src/lib/image-compression.ts`)

1. Captura nativa via `<input type="file" accept="image/*" capture="environment" />` (na auditoria `BEFORE`, prioriza câmera traseira; na baixa do plano `AFTER`, permite câmera ou arquivo).
2. Processamento assíncrono em memória no navegador:
   - Decodifica via `createImageBitmap(file)` (com fallback `HTMLImageElement`) respeitando orientação EXIF.
   - Redimensiona mantendo proporção para máximo de **`1600px`** no maior lado.
   - Exporta via `<canvas>.toBlob` em `image/webp` (qualidade `0.78`) ou fallback `image/jpeg` (qualidade `0.80`) caso o navegador não suporte encode WebP.
   - Valida que o `Blob` resultante respeita o teto de `5 MB` e libera URLs de objeto (`URL.revokeObjectURL`) no cleanup dos componentes para evitar vazamento de memória em auditorias com muitas fotos.

---

## 8. Variáveis de Ambiente Previstas (`VITE_*`)

> **Lembrete:** ao implementar cada variável, atualizar `apps/web/src/lib/env.ts`, `apps/web/src/vite-env.d.ts`, `apps/web/.env.example`, `README.md` e os `ARG` de `.docker/web/Dockerfile` (e Build Variables no Coolify). **Nunca colocar segredos em `VITE_*`.**

| Variável               | Fase   | Obrigatória | Descrição                                                      |
| ---------------------- | ------ | :---------: | -------------------------------------------------------------- |
| `VITE_API_URL`         | Atual  |     Sim     | URL pública da API                                             |
| `VITE_ENTRA_CLIENT_ID` | Fase 1 |     Sim     | Client ID (público) do registro SPA no Microsoft Entra ID      |
| `VITE_ENTRA_TENANT_ID` | Fase 1 |     Sim     | Tenant ID (público) do Microsoft Entra ID                      |
| `VITE_ENTRA_API_SCOPE` | Fase 1 |     Sim     | Scope OAuth2 exposto pela API (ex.: `api://<api-id>/access`)   |

---

## 9. Estratégia de Testes no Frontend

- **Unitários:** `scoring-preview.ts` (mesmos casos de teste do motor da API), `image-compression.ts`, validadores de formulário e máquina de estados da fila offline.
- **Componentes e Fluxos (`*.test.tsx`):** Testing Library testando comportamento visível (papéis ARIA, textos em português, travas de foto/plano na NC, bloqueio de finalização incompleta, filtros de ranking/dashboard).
- **Mocks:** rede mockada via `vi.stubGlobal('fetch', ...)` e MSAL/IndexedDB (ex.: `fake-indexeddb` em testes da Fase 6) sem chamadas reais à API ou à Microsoft.
- **Reset global:** todo novo store Zustand deve ser resetado no `afterEach` de `src/test/setup.ts`.
