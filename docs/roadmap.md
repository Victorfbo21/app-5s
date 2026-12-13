# Roadmap de Construção — Plataforma Digital de Auditoria 5S

Guia passo a passo para construção incremental do produto (MVP Yplastic + Evolução Grupo Telles), estruturado em **8 Marcos Técnicos (Fases 0 a 7)** mapeados às Sprints de [`docs/spec.md`](./spec.md) e aos PRDs em [`docs/prds/`](./prds/).

---

## 1. Mapa Geral da Documentação

| Documento                                                                                | Papel                                                                 |
| ---------------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| [`docs/spec.md`](./spec.md)                                                              | Visão inicial do produto e escopo original                            |
| [`docs/prds/01-identidade-e-cadastros.md`](./prds/01-identidade-e-cadastros.md)          | SSO Microsoft Entra ID, RBAC (4 perfis) e Cadastros (US01.1, US01.2, US09) |
| [`docs/prds/02-auditoria-e-evidencias.md`](./prds/02-auditoria-e-evidencias.md)          | Execução tátil do checklist 5S e trava de foto (US01, US02, US04)     |
| [`docs/prds/03-motor-pontuacao-e-excelencia.md`](./prds/03-motor-pontuacao-e-excelencia.md) | Motor proporcional N.A. e Trava de Excelência (US07, US08)         |
| [`docs/prds/04-planos-de-acao.md`](./prds/04-planos-de-acao.md)                          | Abertura 5W2H, acompanhamento, baixa com foto `AFTER` e reabertura (US05, US06) |
| [`docs/prds/05-offline-e-sincronizacao.md`](./prds/05-offline-e-sincronizacao.md)        | PWA, IndexedDB (Dexie.js), sessão offline e sync idempotente (US03)   |
| [`docs/prds/06-dashboard-e-ranking.md`](./prds/06-dashboard-e-ranking.md)                | Ranking de áreas, Dashboard de KPIs e exportação Excel/PDF (US10, US11) |
| [`docs/prds/07-evolucao-reincidencia-e-benchmarking.md`](./prds/07-evolucao-reincidencia-e-benchmarking.md) | Fase 2: Reincidência de NC e Benchmarking Multi-Unidades (US12, US13) |
| [`apps/api/docs/architecture.md`](../apps/api/docs/architecture.md)                      | Arquitetura em camadas da API, Entra ID, Azure Blob Storage e relatórios |
| [`apps/api/docs/database.md`](../apps/api/docs/database.md)                              | Modelagem Prisma/SQL Server (`[5s]`), índices, migrações e seed       |
| [`apps/api/docs/api-contracts.md`](../apps/api/docs/api-contracts.md)                    | Contratos REST e estrutura de tipos em `@qualidade5s/shared`          |
| [`apps/web/docs/architecture.md`](../apps/web/docs/architecture.md)                      | Arquitetura feature-based React, rotas RBAC, MSAL e design system     |
| [`apps/web/docs/offline-sync.md`](../apps/web/docs/offline-sync.md)                      | Arquitetura PWA, schema Dexie.js e máquina de estados da fila de sync |

---

## 2. Visão de Dependências entre Fases

```mermaid
flowchart TD
    F0["Fase 0: Fundação, Prisma e Ambiente (Sprint 1)"]
    F1["Fase 1: Auth Microsoft Entra ID e RBAC (Sprint 1)"]
    F2["Fase 2: Cadastros e Parametrização Admin (Sprint 1)"]
    F3["Fase 3: Checklist 5S, Fotos Azure Blob e Motor de Nota (Sprint 2)"]
    F4["Fase 4: Planos de Ação e Baixa com Foto AFTER (Sprint 2)"]
    F5["Fase 5: Dashboard, Ranking e Exportação Excel/PDF (Sprint 2)"]
    F6["Fase 6: PWA, Offline-First e Homologação em Campo (Sprint 3)"]
    F7["Fase 7: Evolução — Reincidência e Benchmarking (Sprint 4)"]

    F0 --> F1
    F1 --> F2
    F2 --> F3
    F3 --> F4
    F3 --> F5
    F4 --> F5
    F3 --> F6
    F4 --> F6
    F5 --> F7
    F6 --> F7
```

---

## 3. Regra de Ouro para Execução de Qualquer Fase

1. **Ordem de construção por camada:** `packages/shared` (contratos puros) → `apps/api` (schema/repo/service/route + testes) → `apps/web` (api/feature/page/router + testes) → Infra/Docker/README (quando houver novas envs ou dependências).
2. **Qualidade obrigatória ao fechar cada marco:**
   ```bash
   npm run typecheck && npm run lint && npm test && npm run format:check
   ```
3. **Validação de imagens Docker:** sempre que uma fase mexer em `package.json`, `packages/shared`, Prisma ou `.docker/*`, construir as imagens afetadas:
   ```bash
   docker build -f .docker/api/Dockerfile -t project-api .
   docker build -f .docker/web/Dockerfile --build-arg VITE_API_URL=http://localhost:3000 -t project-web .
   ```

---

## Fase 0 — Fundação Técnica, SQL Server e Prisma (Sprint 1)

**Objetivo:** preparar o banco de dados SQL Server 2019/2022 (schema `[5s]`), o Prisma ORM, o seed inicial e os contratos base compartilhados sem quebrar a independência entre `apps/api` e `apps/web`.  
**PRDs relacionados:** Infraestrutura base para todos os PRDs.  
**Dependências previstas:** `prisma` (dev), `@prisma/client` (runtime) em `@qualidade5s/api`.

### Passo a passo

- [ ] **Contratos (`packages/shared`):** criar `common.ts` com `ApiErrorResponse`, `PaginatedResponse<T>` e enums/unions (`UserRole`, `AuditStatus`, `AuditClassification`, `ItemEvaluation`, `EvidenceType`, `ActionPlanStatus`, `ActionPlanEventType`) exportados em `packages/shared/src/index.ts`.
- [ ] **API — Prisma e Banco (`apps/api`):**
  - [ ] Instalar `prisma` (dev) e `@prisma/client` (runtime) em `@qualidade5s/api` (da raiz, com `-w @qualidade5s/api`).
  - [ ] Criar `apps/api/prisma/schema.prisma` conforme [`apps/api/docs/database.md`](../apps/api/docs/database.md).
  - [ ] Garantir a criação do schema `[5s]`, gerar a migração inicial pelo Prisma (`migrations/`, complementada com `CHECK` constraints e índices únicos filtrados) e configurar `apps/api/prisma/seed.ts` (5 Sensos, `ScoringConfig`, unidade `YPL` e admin inicial).
  - [ ] Criar `apps/api/src/config/prisma.ts` e integrar desconexão limpa no graceful shutdown de `apps/api/src/server.ts`.
  - [ ] Adicionar `DATABASE_URL` e `APP_TIMEZONE` em `apps/api/src/config/env.ts`, `apps/api/.env.example` e `README.md`.
  - [ ] Expandir `HttpError` e `error-handler.ts` para tratar `ZodError` (`400`) e erros Prisma conhecidos (`P2002` → `409`, `P2025` → `404`), mantendo `{ error: { message, requestId } }`.
  - [ ] Criar helper `src/middlewares/validate.ts` para validação Zod de `body`, `query` e `params`.
- [ ] **Docker/Coolify:** atualizar `.docker/api/Dockerfile` para executar `npx prisma generate` no build e incluir o client gerado na imagem final.

### Critérios de Pronto (DoD)

- [ ] Migração (com schema `[5s]`, `CHECK` constraints e índices únicos filtrados) e seed rodam de forma idempotente em SQL Server 2019/2022.
- [ ] `GET /health` e testes existentes continuam passando sem efeitos colaterais em `app.ts`.
- [ ] Build Docker da API conclui com sucesso e container sobe sem root (`node`).

---

## Fase 1 — Autenticação Corporativa (Microsoft Entra ID) e RBAC (Sprint 1)

**Objetivo:** habilitar login federado via Microsoft Entra ID, vínculo automático por `externalId` (OID) / e-mail e controle de acesso por perfil (`AUDITOR`, `AREA_LEADER`, `EXECUTIVE`, `ADMIN`).  
**PRDs / User Stories:** [PRD 01](./prds/01-identidade-e-cadastros.md) (`US01.1`, `US01.2`).  
**Pré-requisitos externos:** App Registration do frontend (SPA) e da API no tenant Microsoft Entra ID do Grupo Telles.  
**Dependências previstas:** `jose` em `@qualidade5s/api`; `@azure/msal-browser` em `@qualidade5s/web`.

### Passo a passo

- [ ] **Contratos (`packages/shared`):** criar `auth.ts` (`AuthMeResponse`) e exportar no `index.ts`.
- [ ] **API (`apps/api`):**
  - [ ] Instalar `jose` em `@qualidade5s/api`.
  - [ ] Adicionar `ENTRA_TENANT_ID` e `ENTRA_API_AUDIENCE` em `env.ts`, `.env.example` e `README.md`.
  - [ ] Implementar verificador JWKS injetável em `createApp(deps?)` para permitir testes determinísticos sem rede.
  - [ ] Implementar `middlewares/auth.ts` (validação JWT + lookup por `externalId`/e-mail + vinculação automática no 1º login + bloqueio `403` para não provisionado/inativo) e `middlewares/rbac.ts` (`requireRoles`).
  - [ ] Implementar `GET /api/v1/auth/me` e testes de integração (token válido, expirado, 1º login com vínculo OID, usuário inativo, não provisionado e RBAC `403`).
- [ ] **Web (`apps/web`):**
  - [ ] Instalar `@azure/msal-browser` em `@qualidade5s/web`.
  - [ ] Adicionar `VITE_ENTRA_CLIENT_ID`, `VITE_ENTRA_TENANT_ID` e `VITE_ENTRA_API_SCOPE` em `lib/env.ts`, `vite-env.d.ts`, `.env.example`, `README.md` e `ARG` do `.docker/web/Dockerfile`.
  - [ ] Estender `services/api.ts` com injeção automática de Bearer token, `ApiError` e helpers `apiPost`/`apiPut`/`apiPatch`/`apiDelete`.
  - [ ] Criar `stores/sessionStore.ts` (resetado em `test/setup.ts`) e `features/auth/` (`LoginCard`, `AccessDeniedState`, `AuthGuard`, `RoleGuard`, `useSession`).
  - [ ] Configurar rotas `/login`, `/acesso-negado` e redirecionamento inicial por perfil em `routes/router.tsx`.
  - [ ] Adaptar `RootLayout.tsx` para menu filtrado por perfil + navegação mobile inferior.

### Critérios de Pronto (DoD)

- [ ] Fluxo completo de login Entra ID → `/api/v1/auth/me` → redirecionamento por perfil funciona ponta a ponta.
- [ ] Usuário não pré-cadastrado recebe tela clara de acesso negado com opção de logout.
- [ ] Testes unitários e de integração de auth/RBAC verdes em `api` e `web`.

---

## Fase 2 — Cadastros Administrativos e Parametrização 5S (Sprint 1)

**Objetivo:** entregar autonomia total ao `ADMIN` / Coordenador de Qualidade para gerenciar unidades, áreas, usuários, sensos, critérios e faixas de classificação com trilha de auditoria.  
**PRDs / User Stories:** [PRD 01](./prds/01-identidade-e-cadastros.md) (`US09`).  
**Pré-requisitos:** Fase 1 concluída.

### Passo a passo

- [ ] **Contratos (`packages/shared`):** criar `catalog.ts` (`UnitDto`, `AreaDto`, `UserSummaryDto`, `SenseDto`, `CriterionDto`, `ScoringConfigDto`, payloads de criação/edição e `SyncCatalogResponse`).
- [ ] **API (`apps/api`):**
  - [ ] Implementar serviço helper `audit-log.service.ts` para gravação automática em `audit_logs`.
  - [ ] Implementar módulos completos (route → controller → service → repository → schema Zod + testes):
    - [ ] `units` (`GET`, `POST`, `PATCH /:id`);
    - [ ] `areas` (`GET`, `POST`, `PATCH /:id` com vínculo de `leaderId` e `departmentType`);
    - [ ] `users` (`GET`, `POST`, `PATCH /:id` com proteção contra inativação do último `ADMIN` e normalização de e-mail);
    - [ ] `senses` (`GET`, `PUT` em lote validando soma exata `100.00`);
    - [ ] `criteria` (`GET`, `POST`, `PATCH /:id` com `evaluationGuide`, `isCritical`, `displayOrder` e ativação lógica);
    - [ ] `scoring-config` (`GET`, `PUT` validando `bomMin < muitoBomMin < excelenciaMin <= 100`).
  - [ ] Implementar `GET /api/v1/sync/catalog` retornando o snapshot consolidado para o cliente.
- [ ] **Web (`apps/web`):**
  - [ ] Adicionar componentes shadcn/ui necessários em `apps/web` (`table`, `dialog`, `select`, `input`, `textarea`, `switch`, `badge`, `tabs`) verificando regras de `apps/web/AGENTS.md`.
  - [ ] Construir `features/admin/` com sub-visões para Unidades, Áreas, Usuários/Perfis, Critérios 5S (agrupados por senso) e Parâmetros de Pontuação (pesos + faixas com soma ao vivo).
  - [ ] Registrar rotas `/admin/*` protegidas exclusivamente para `ADMIN`.

### Critérios de Pronto (DoD)

- [ ] Admin consegue cadastrar 100% da estrutura da Yplastic (áreas, líderes, auditores e os 34 critérios oficiais) sem tocar em código ou banco.
- [ ] Inativar um critério ou área não remove dados históricos.
- [ ] Todas as alterações administrativas gravam `audit_logs` e possuem testes na API e no web.

---

## Fase 3 — Execução de Auditoria 5S, Evidências (Azure Blob) e Motor de Nota (Sprint 2)

**Objetivo:** entregar o fluxo principal de inspeção mobile-first no chão de fábrica com trava de foto obrigatória, armazenamento seguro no Azure Blob Storage e cálculo oficial de nota com Trava de Excelência.  
**PRDs / User Stories:** [PRD 02](./prds/02-auditoria-e-evidencias.md) (`US01`, `US02`, `US04`) e [PRD 03](./prds/03-motor-pontuacao-e-excelencia.md) (`US07`, `US08`).  
**Pré-requisitos:** Fase 2 concluída; conta Azure Blob Storage configurada (e Azurite/local para dev).  
**Dependências previstas:** `@azure/storage-blob` em `@qualidade5s/api`.

### Passo a passo

- [ ] **Contratos (`packages/shared`):** criar `audits.ts` (`UploadUrlRequest/Response`, `AuditSyncRequest`, `AuditSummaryDto`, `AuditDetailDto`, `AuditSenseScoreDto`, `EvidenceDto`).
- [ ] **API (`apps/api`):**
  - [ ] Implementar **`services/scoring.engine.ts`** (módulo 100% puro) com bateria completa de testes unitários: `CONFORME`/`PARCIAL`/`NC`/`NA`, arredondamento, senso 100% `N.A.`, pesos customizados, faixas parametrizáveis e todos os cenários da Trava de Excelência.
  - [ ] Instalar `@azure/storage-blob` em `@qualidade5s/api` e atualizar `env.ts`, `.env.example` e `README.md` (`STORAGE_PROVIDER`, `AZURE_STORAGE_CONNECTION_STRING`, `AZURE_STORAGE_CONTAINER`).
  - [ ] Implementar `services/storage/` (`StorageProvider`, `AzureBlobStorageProvider`, `LocalDiskStorageProvider` para dev e `InMemoryStorageProvider` para testes).
  - [ ] Implementar `POST /api/v1/evidences/upload-url` (SAS `create/write` de 15 min, validação MIME e teto `5 MB`).
  - [ ] Implementar `POST /api/v1/audits/sync` (idempotente por `clientOfflineId`, valida completude, existência de blobs, plano de ação obrigatório na NC, calcula pontuação e persiste em transação).
  - [ ] Implementar `GET /api/v1/audits` e `GET /api/v1/audits/:id` (com geração sob demanda de SAS URLs de leitura de 30 min e filtros RBAC).
- [ ] **Web (`apps/web`):**
  - [ ] Implementar `lib/image-compression.ts` (redimensionamento `1600px` + WebP/JPEG + testes unitários) e `services/blob-upload.ts` (`PUT` direto na SAS URL).
  - [ ] Implementar `lib/scoring-preview.ts` espelhando exatamente as regras do `scoring.engine.ts` da API (com os mesmos cenários de teste).
  - [ ] Construir `features/audit-execution/`:
    - [ ] Seleção de contexto (`NewAuditForm` — US01);
    - [ ] Checklist tátil por abas `1S`–`5S`, contador de progresso, guia rápido e badge de critério crítico (US02);
    - [ ] Captura nativa de foto na NC (`capture="environment"`), pré-visualização, lightbox e trava visual de foto obrigatória (US04);
    - [ ] Formulário embutido de Plano de Ação na NC (integra `US05` do PRD 04);
    - [ ] Revisão final e tela de **Resumo da Auditoria** com nota global, notas por senso e alerta explícito da Trava de Excelência (US07, US08);
    - [ ] Lista e detalhe de auditorias concluídas (`/auditorias` e `/auditorias/:id`).

### Critérios de Pronto (DoD)

- [ ] Impossível finalizar auditoria (no front e na API) com item sem resposta, 100% N.A., ou item NC sem foto `BEFORE` e sem plano de ação completo.
- [ ] Notas calculadas batem 100% com a planilha de referência da Qualidade em todos os casos de teste (incluindo N.A. e Trava de Excelência).
- [ ] Fotos sobem diretamente ao Azure Blob privado e abrem apenas por SAS URL temporária autenticada.

---

## Fase 4 — Gestão, Baixa e Reabertura de Planos de Ação (Sprint 2)

**Objetivo:** fechar o ciclo PDCA das Não Conformidades permitindo que Líderes de Área acompanhem prazos, deem baixa com foto de comprovação ("Depois") e que a Qualidade possa auditar/reabrir correções insuficientes.  
**PRDs / User Stories:** [PRD 04](./prds/04-planos-de-acao.md) (`US05`, `US06`).  
**Pré-requisitos:** Fase 3 concluída.

### Passo a passo

- [ ] **Contratos (`packages/shared`):** criar `action-plans.ts` (`ActionPlanSummaryDto`, `ActionPlanDetailDto`, `ActionPlanEventDto`, `CompleteActionPlanRequest`, `ReopenActionPlanRequest`, `ActionPlanCountersDto`).
- [ ] **API (`apps/api`):**
  - [ ] Implementar cálculo dinâmico de status efetivo `OVERDUE` usando `APP_TIMEZONE` (`America/Fortaleza`).
  - [ ] Implementar `GET /api/v1/action-plans` (paginado, filtros por status/área/unidade/responsável/senso/período + contadores rápidos + escopo RBAC).
  - [ ] Implementar `GET /api/v1/action-plans/:id` (detalhe com fotos `BEFORE` e `AFTER` via SAS URLs e linha do tempo `events[]`).
  - [ ] Implementar `PATCH /api/v1/action-plans/:id/start` (`PENDING` → `IN_PROGRESS` + evento `STARTED`).
  - [ ] Implementar `POST /api/v1/action-plans/:id/complete` (exige $\ge 1$ foto `AFTER` verificada no Azure Blob, grava `completedAt`/`completedById`/`completionNotes` + evento `COMPLETED`).
  - [ ] Implementar `POST /api/v1/action-plans/:id/reopen` (exclusivo `ADMIN`, exige justificativa, registra `REOPENED` e preserva histórico).
  - [ ] Cobrir permissões (`403` para líder de outra área ou `EXECUTIVE`) e travas (`400` sem foto `AFTER`) em testes de integração.
- [ ] **Web (`apps/web`):**
  - [ ] Construir `features/action-plans/`:
    - [ ] Tela de listagem com cards de resumo (`Pendentes`, `Em andamento`, `Atrasados`, `Concluídos`), filtros e destaque de planos vencidos;
    - [ ] Tela de detalhe com comparativo lado a lado **Antes vs. Depois**, timeline de eventos, ação "Iniciar execução", modal/fluxo "Concluir com Foto Depois" (com compressão + upload SAS) e ação "Reabrir plano" (somente `ADMIN`).
  - [ ] Registrar rotas `/planos-de-acao` e `/planos-de-acao/:id`.

### Critérios de Pronto (DoD)

- [ ] Toda NC aberta na auditoria aparece imediatamente na fila do responsável com prazo e foto `BEFORE`.
- [ ] Líder consegue concluir o plano pelo celular anexando foto `AFTER`, e o comparativo Antes/Depois fica visível.
- [ ] Admin consegue reabrir plano com justificativa mantendo 100% da trilha histórica.

---

## Fase 5 — Dashboard Consolidado, Ranking de Áreas e Exportação (Sprint 2)

**Objetivo:** entregar visibilidade executiva em tempo real, ranking automático das áreas e exportação de relatórios gerenciais em Excel (`.xlsx`) e PDF.  
**PRDs / User Stories:** [PRD 06](./prds/06-dashboard-e-ranking.md) (`US10`, `US11`).  
**Pré-requisitos:** Fases 3 e 4 concluídas.  
**Dependências previstas:** `exceljs` e `pdfkit` em `@qualidade5s/api`; `recharts` em `@qualidade5s/web`.

### Passo a passo

- [ ] **Contratos (`packages/shared`):** criar `dashboard.ts` (`DashboardFilters`, `DashboardSummaryResponse`, `AreaRankingResponse`, `AreaRankingItemDto`, `RankingMode`).
- [ ] **API (`apps/api`):**
  - [ ] Instalar `exceljs` e `pdfkit` (`@types/pdfkit` em dev) em `@qualidade5s/api`.
  - [ ] Implementar consultas agregadas otimizadas em SQL Server para `GET /api/v1/dashboard/summary` (KPIs, média por senso, distribuição de faixas, série mensal e SLA de planos).
  - [ ] Implementar `GET /api/v1/dashboard/ranking` suportando `mode=LATEST` (padrão) e `mode=AVERAGE`, critérios de desempate, delta vs. auditoria anterior, motivo da Trava de Excelência e lista de áreas sem auditoria no período.
  - [ ] Implementar `services/reports/excel-exporter.ts` (`GET /api/v1/exports/excel`) e `services/reports/pdf-exporter.ts` (`GET /api/v1/exports/pdf`) com checagem de permissão RBAC (`ADMIN`, `EXECUTIVE`, `AREA_LEADER`).
  - [ ] Escrever testes cobrindo desempate do ranking, delta, modo `LATEST` vs. `AVERAGE`, permissões e geração válida dos streams `.xlsx` e `.pdf`.
- [ ] **Web (`apps/web`):**
  - [ ] Instalar `recharts` em `@qualidade5s/web`.
  - [ ] Construir `features/ranking/`: tabela/cards de ranking, alternador `Última auditoria` / `Média do período`, badge de evolução, alerta interativo de rebaixamento pela trava e seção de áreas não auditadas.
  - [ ] Construir `features/dashboard/`: barra de filtros (período, unidade, área, departamento), cards de KPIs, gráfico por Senso com linha de corte em 80%, gráfico de tendência mensal, lista de planos críticos/atrasados e botões de download Excel/PDF via `apiDownloadBlob`.
  - [ ] Adicionar estilos de impressão limpa (`@media print`) para o detalhe individual de auditoria.

### Critérios de Pronto (DoD)

- [ ] Ranking e KPIs refletem novas auditorias e baixas de planos imediatamente após a requisição.
- [ ] Exportações Excel e PDF baixam arquivos válidos com os mesmos filtros ativos na tela.
- [ ] Consultas de dashboard e ranking respondem com baixa latência usando índices do banco.

---

## Fase 6 — PWA, Operação Offline-First e Homologação em Campo (Sprint 3)

**Objetivo:** tornar a aplicação instalável como PWA e 100% resiliente à falta de internet no chão de fábrica, culminando na homologação assistida com auditores *key users* na planta da Yplastic.  
**PRDs / User Stories:** [PRD 05](./prds/05-offline-e-sincronizacao.md) (`US03`).  
**Pré-requisitos:** Fases 3 e 4 concluídas (pode correr em paralelo parcial com a Fase 5).  
**Dependências previstas:** `vite-plugin-pwa` (dev), `dexie` (runtime) e `fake-indexeddb` (dev/testes) em `@qualidade5s/web`.

### Passo a passo

- [ ] **Web — PWA e Service Worker (`apps/web`):**
  - [ ] Instalar `vite-plugin-pwa` (dev) e `dexie` (runtime) em `@qualidade5s/web` (+ `fake-indexeddb` em dev para testes).
  - [ ] Configurar manifest PWA, ícones (`192`, `512`, `maskable`) e `vite-plugin-pwa` (`registerType: 'prompt'`, precache do app shell, `NetworkOnly` para API/Azure Blob).
  - [ ] Atualizar `.docker/web/nginx.conf` para garantir `Cache-Control: no-cache` em `sw.js` e `manifest.webmanifest`.
- [ ] **Web — Banco Local e Fila Resiliente (`apps/web`):**
  - [ ] Implementar `lib/offline-db.ts` (Dexie.js: `sessionCache`, `catalogCache`, `auditDrafts`, `localEvidences`, `syncQueue`).
  - [ ] Adaptar `features/auth/` para manter sessão offline em cache e entrar em `PAUSED_AUTH_REQUIRED` sem apagar dados se o token Entra ID expirar.
  - [ ] Integrar `features/audit-execution/` para gravar toda auditoria/foto/plano primeiro no IndexedDB (`clientOfflineId`) e exibir nota preliminar via `scoring-preview.ts`.
  - [ ] Construir `features/offline-sync/`:
    - [ ] Worker de sincronização (upload SAS foto a foto com retomada + `POST /api/v1/audits/sync` idempotente + backoff exponencial + lock contra múltiplas abas);
    - [ ] Limpeza de blobs após confirmação `SYNCED` e monitoramento de quota (`navigator.storage.estimate()`);
    - [ ] Indicador permanente no header e página `/sincronizacao` ("Central de Sincronização" + botão "Atualizar catálogo para offline").
- [ ] **Testes e Homologação em Campo (Yplastic):**
  - [ ] Testes automatizados simulando modo avião, queda de rede no meio do upload de 3 fotos, retentativa idempotente sem duplicação e expiração de token offline.
  - [ ] Piloto assistido com auditores reais da Yplastic em áreas com sombra de Wi-Fi (produção, almoxarifado, manutenção) e validação final dos 4 Critérios de Aceite do MVP em `docs/spec.md`.

### Critérios de Pronto (DoD — Liberação do MVP / Go-Live Yplastic)

- [ ] Auditor instala o PWA no smartphone, completa auditorias inteiras em modo avião (com fotos e planos), fecha/reabre o app e sincroniza automaticamente ao reconectar sem duplicidade.
- [ ] Todos os 4 critérios de aceite do MVP (`docs/spec.md` §1.5) homologados em ambiente de produção/Coolify com dados reais da Yplastic.

---

## Fase 7 — Evolução Corporativa: Reincidência de NCs e Benchmarking Multi-Unidades (Sprint 4 / Fase 2)

**Objetivo:** evoluir a plataforma após o Go-Live da Yplastic para detectar desvios crônicos automaticamente e habilitar comparativo executivo entre múltiplas plantas do Grupo Telles.  
**PRDs / User Stories:** [PRD 07](./prds/07-evolucao-reincidencia-e-benchmarking.md) (`US12`, `US13`).  
**Pré-requisitos:** MVP em produção e estabilizado (Fases 0–6).

### Passo a passo

- [ ] **Contratos (`packages/shared`):** criar `benchmarking.ts` (`RecurrenceChainItemDto`, `UnitBenchmarkingResponse`) e incluir `previousAreaNcs` no `SyncCatalogResponse`.
- [ ] **API (`apps/api`):**
  - [ ] Implementar `services/recurrence.service.ts` integrado à transação de `POST /api/v1/audits/sync` (identifica NC na auditoria anterior da mesma área, grava `isRecurrent = true` + `previousNcItemId` e trata reencadeamento cronológico para auditorias sincronizadas fora de ordem).
  - [ ] Estender `GET /api/v1/sync/catalog` com mapa leve das últimas NCs por área para alerta preventivo offline.
  - [ ] Implementar `GET /api/v1/audit-items/:id/recurrence-history`.
  - [ ] Implementar `GET /api/v1/benchmarking/units` + exportações corporativas `/api/v1/benchmarking/exports/excel` e `/pdf` (restrito a `EXECUTIVE` e `ADMIN`).
  - [ ] Adicionar KPI **Taxa de Reincidência** ao `GET /api/v1/dashboard/summary` e filtro `isRecurrent=true` em `GET /api/v1/action-plans`.
- [ ] **Web (`apps/web`):**
  - [ ] Exibir aviso preventivo de NC anterior no checklist (online e offline) e badge **"NC Reincidente (Nx)"** no detalhe da auditoria, planos de ação e dashboard, com drawer/modal de linha do tempo das ocorrências anteriores.
  - [ ] Construir `features/benchmarking/` e rota `/benchmarking` (seleção múltipla de unidades, tabela comparativa lado a lado, gráfico de sensos multi-planta, evolução multi-séries, ranking corporativo unificado vs. por unidade e exportação Excel/PDF).

### Critérios de Pronto (DoD)

- [ ] Reincidência detectada automaticamente (inclusive com auditorias offline fora de ordem cronológica) e exibida com histórico completo.
- [ ] Diretoria (`EXECUTIVE` / `ADMIN`) consegue comparar múltiplas plantas lado a lado e exportar relatório corporativo.
