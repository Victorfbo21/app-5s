# Arquitetura da API — `apps/api` (`@qualidade5s/api`)

Documento de referência arquitetural do backend da Plataforma Digital de Auditoria 5S. Deve ser lido em conjunto com [`apps/api/AGENTS.md`](../AGENTS.md), [`database.md`](./database.md) e [`api-contracts.md`](./api-contracts.md).

---

## 1. Visão Geral e Stack

| Camada / Responsabilidade | Tecnologia / Padrão                                                                    |
| ------------------------- | -------------------------------------------------------------------------------------- |
| Runtime e linguagem       | Node.js 22 (ESM com `NodeNext`) + TypeScript (`strict`, `noUncheckedIndexedAccess`)    |
| Servidor HTTP             | Express 5 (`createApp()` isolado de `server.ts`)                                       |
| Validação de entrada/env  | Zod v4 (`src/schemas/` e `src/config/env.ts`)                                          |
| Banco de dados e ORM      | SQL Server 2019/2022 (schema `[5s]`) + Prisma ORM (`apps/api/prisma/`)                 |
| Autenticação corporativa  | Microsoft Entra ID — validação de JWT OIDC via JWKS (`jose`, previsto na Fase 1)       |
| Storage de evidências     | Azure Blob Storage (`@azure/storage-blob`, previsto na Fase 3) com interface abstrata  |
| Exportação de relatórios  | Excel `.xlsx` (`exceljs`) e PDF (`pdfkit`), previstos na Fase 5                        |
| Testes                    | Vitest + Supertest contra `createApp()` (sem abrir porta de rede)                      |
| Deploy                    | Docker multi-stage (`.docker/api/Dockerfile`), usuário `node`, porta `3000`, Coolify   |

> **Regra do monorepo:** `apps/api` nunca importa nada de `apps/web`. Contratos compartilhados ficam exclusivamente em `@qualidade5s/shared` via `import type`.

---

## 2. Estrutura de Diretórios Planejada

Alinhada às convenções de [`apps/api/AGENTS.md`](../AGENTS.md), expandindo as pastas reservadas conforme os módulos entram no roadmap:

```text
apps/api/
├── docs/                          # Documentação arquitetural da API
│   ├── architecture.md
│   ├── database.md
│   └── api-contracts.md
├── prisma/                        # (Fase 0) Schema, migrações e seed SQL Server ([5s])
│   ├── schema.prisma
│   ├── migrations/
│   └── seed.ts
├── src/
│   ├── config/
│   │   ├── env.ts                 # Único ponto de leitura de process.env (zod)
│   │   └── prisma.ts              # (Fase 0) Instância PrismaClient + shutdown limpo
│   ├── middlewares/
│   │   ├── request-id.ts          # Propaga/gera X-Request-Id
│   │   ├── auth.ts                # (Fase 1) Validação JWT Entra ID + vínculo usuário interno
│   │   ├── rbac.ts                # (Fase 1) requireRoles(...) e checagem de escopo
│   │   ├── validate.ts            # (Fase 1) Helper de validação zod (body, query, params)
│   │   ├── not-found.ts           # 404 padronizado
│   │   └── error-handler.ts       # Tratamento global de HttpError, ZodError e Prisma
│   ├── routes/                    # Routers por recurso (plural, kebab-case)
│   │   ├── index.ts               # Agrega /health e /api/v1/*
│   │   ├── health.routes.ts
│   │   ├── auth.routes.ts         # /api/v1/auth
│   │   ├── units.routes.ts        # /api/v1/units
│   │   ├── areas.routes.ts        # /api/v1/areas
│   │   ├── users.routes.ts        # /api/v1/users
│   │   ├── senses.routes.ts       # /api/v1/senses
│   │   ├── criteria.routes.ts     # /api/v1/criteria
│   │   ├── scoring-config.routes.ts # /api/v1/scoring-config
│   │   ├── audits.routes.ts       # /api/v1/audits (inclui /sync)
│   │   ├── evidences.routes.ts    # /api/v1/evidences (SAS upload/download)
│   │   ├── action-plans.routes.ts # /api/v1/action-plans
│   │   ├── sync.routes.ts         # /api/v1/sync/catalog
│   │   ├── dashboard.routes.ts    # /api/v1/dashboard, /ranking, /exports
│   │   └── benchmarking.routes.ts # (Fase 2) /api/v1/benchmarking
│   ├── controllers/               # Tradução HTTP ⇄ Service (sem regra de negócio)
│   ├── services/                  # Regras de negócio puras e orquestração transacional
│   │   ├── scoring.engine.ts      # Módulo puro de cálculo 5S e Trava de Excelência
│   │   ├── recurrence.service.ts  # (Fase 2) Encadeamento de NCs reincidentes
│   │   ├── storage/               # Interface StorageProvider + AzureBlob + Fake/Local
│   │   └── reports/               # Geradores Excel (.xlsx) e PDF
│   ├── repositories/              # Acesso a dados via Prisma (sem req/res)
│   ├── schemas/                   # Schemas Zod de entrada (body, query, params)
│   ├── utils/                     # HttpError, datas/fuso da planta, paginação
│   ├── types/                     # Augmentations do Express (req.id, req.user)
│   ├── app.ts                     # createApp(): composição pura sem efeitos colaterais
│   └── server.ts                  # Boot HTTP + graceful shutdown (HTTP + Prisma)
└── tests/
    ├── unit/                      # Testes puros (scoring.engine, recurrence, schemas)
    └── integration/               # Testes HTTP com Supertest + mocks/banco de teste
```

### Fluxo Padrão de uma Requisição

```text
HTTP Request
  → request-id → cors → json parser
  → auth middleware (JWT Entra ID → req.user)
  → rbac middleware (requireRoles)
  → validate middleware (Zod → 400 se inválido)
  → controller (extrai dados tipados, chama service, devolve status/JSON)
  → service (regras de negócio, transações, storage, audit log)
  → repository (Prisma ORM)
  → error-handler (converte HttpError / erros Prisma / 5xx com requestId)
```

---

## 3. Arquitetura de Autenticação e RBAC (Microsoft Entra ID)

### Fluxo de Validação de Token

1. O frontend autentica o colaborador via **MSAL (OIDC + PKCE)** contra o tenant do Microsoft Entra ID e envia `Authorization: Bearer <access_token>` para a API.
2. O middleware `auth.ts` valida o JWT localmente usando as chaves públicas **JWKS** do Entra ID (com cache em memória e rotação automática suportada pela biblioteca `jose`):
   - Verifica assinatura RS256;
   - Verifica `iss` (`https://login.microsoftonline.com/<ENTRA_TENANT_ID>/v2.0`);
   - Verifica `aud` (`ENTRA_API_AUDIENCE` / Client ID da API registrada no Entra ID);
   - Verifica `exp` e `nbf`.
3. Com os claims validados (`oid`, `preferred_username` / `email`):
   - Busca o usuário interno por `externalId = oid`.
   - Se não encontrar por `externalId`, busca por `email` (case-insensitive) e, se existir e estiver ativo, vincula `externalId = oid` (primeiro login).
   - Se não existir → `HttpError(403, 'Usuário não habilitado na plataforma...', 'USER_NOT_PROVISIONED')`.
   - Se `active === false` → `HttpError(403, 'Usuário inativo...', 'USER_INACTIVE')`.
4. Anexa `req.user = { id, email, name, role, unitId }` à requisição.

### Estratégia para Testes Automatizados

- A verificação de token é injetada via interface `TokenVerifier` em `createApp(deps?)`, permitindo que testes de integração (Vitest + Supertest) injetem um verificador determinístico sem acesso à internet ou dependência do tenant real da Microsoft.
- **Nunca** habilitar bypass de autenticação em `NODE_ENV=production`.

### Autorização em Duas Camadas

1. **Middleware `requireRoles(...roles)`:** bloqueia por perfil na entrada da rota (`403 Forbidden`).
2. **Escopo no Service:** regras contextuais (ex.: `AREA_LEADER` só conclui planos de ação em que é `responsibleId` ou líder da área; `AUDITOR` só sincroniza auditorias em seu próprio `auditorId`).

---

## 4. Armazenamento de Evidências (Azure Blob Storage)

### Abstração `StorageProvider`

Para manter testabilidade local e independência de SDK espalhado no código, toda interação com mídia passa por uma interface em `src/services/storage/storage-provider.ts`:

```ts
export interface StorageProvider {
  createUploadUrl(input: {
    blobPath: string;
    contentType: 'image/webp' | 'image/jpeg' | 'image/png';
    maxBytes: number;
    expiresInSeconds: number;
  }): Promise<{ uploadUrl: string; expiresAt: string }>;

  createReadUrl(input: {
    blobPath: string;
    expiresInSeconds: number;
  }): Promise<{ readUrl: string; expiresAt: string }>;

  exists(blobPath: string): Promise<{ exists: boolean; contentLength?: number; contentType?: number | string }>;
  delete(blobPath: string): Promise<void>;
}
```

- **Produção / Homologação:** `AzureBlobStorageProvider` usando `@azure/storage-blob` em container **privado** (sem acesso anônimo público).
- **Desenvolvimento local:** compatível com **Azurite** (emulador oficial do Azure Storage via Docker) ou `LocalDiskStorageProvider` apenas quando `STORAGE_PROVIDER=local` em `development`.
- **Testes automatizados:** `InMemoryStorageProvider` determinístico.

### Fluxo Seguro de Upload (Direct-to-Blob via SAS)

Evita trafegar binários pesados pela memória/CPU do container Node.js da API e facilita retentativas por arquivo no modo offline:

1. Cliente solicita URL assinada à API (`POST /api/v1/evidences/upload-url`) informando `purpose` (`AUDIT_BEFORE` ou `ACTION_PLAN_AFTER`), identificadores (`clientOfflineId`/`auditItemKey` ou `actionPlanId`), `contentType` e `sizeBytes` ($\le 5\text{ MB}$).
2. A API valida permissão, tipo MIME e tamanho, monta um `blobPath` determinístico e seguro (impedindo path traversal):
   - Antes (auditoria): `units/{unitId}/audits/{clientOfflineId}/{criterionId}/{localEvidenceId}.{ext}`
   - Depois (plano): `units/{unitId}/action-plans/{actionPlanId}/{evidenceId}.{ext}`
3. A API gera uma **SAS URL com permissão somente `create/write`**, válida por **15 minutos**, e devolve `{ blobPath, uploadUrl, expiresAt }`.
4. O cliente executa `PUT` diretamente no Azure Blob Storage com o header `x-ms-blob-type: BlockBlob`.
5. Ao finalizar/sincronizar a auditoria ou dar baixa no plano de ação, a API verifica via `storage.exists(blobPath)` que cada evidência realmente existe no container antes de confirmar a gravação no banco.
6. Para exibição no app/dashboard, a API gera **SAS URLs de leitura (`read`)** válidas por **30 minutos** sob demanda ao retornar os detalhes da auditoria/plano.

> **CORS no Azure Blob Storage:** o container/conta de storage deve liberar `PUT` a partir da origem pública do `apps/web` (mesmo domínio de `CORS_ORIGIN`).

---

## 5. Motor de Cálculo 5S e Sincronização Idempotente

### Motor de Cálculo Puro (`src/services/scoring.engine.ts`)

Função pura `calculateAuditScore(input)` sem acesso a I/O:

- Recebe: lista de `senses` (com `weight` e `minExcellenceScore`), `scoringConfig` (limiares de `EXCELENCIA`, `MUITO_BOM`, `BOM`) e lista de `items` avaliados (com `senseId`, `criterionCode`, `isCritical`, `evaluation`).
- Retorna: `senseScores[]`, `totalScore`, `baseClassification`, `finalClassification`, `excellenceDowngraded`, `downgradeReasons[]`, `downgradeReason`.
- Utiliza aritmética inteira escalada (ou precisão decimal controlada) para evitar imprecisões de ponto flutuante IEEE-754 e arredonda para 2 casas decimais (`HALF_UP`).

### Pipeline Transacional de Sincronização (`POST /api/v1/audits/sync`)

1. Valida schema Zod de entrada (incluindo `clientOfflineId` UUID v4).
2. **Checagem idempotente inicial:** busca `Audit` por `clientOfflineId`.
   - Se já existir e `audit.auditorId === req.user.id` → retorna `200 OK` com a auditoria completa (nenhuma duplicação).
   - Se já existir pertencendo a outro auditor → `409 Conflict`.
3. Carrega unidade, área, sensos, configuração ativa de pontuação e critérios referenciados (aceitando critérios que estavam ativos na coleta mesmo se inativados depois, desde que existam).
4. Executa validações de domínio:
   - Todos os critérios informados são únicos e válidos;
   - Ao menos 1 item não é `NA`;
   - Todo item `NC` possui $\ge 1$ evidência com `blobPath` verificado no `StorageProvider` e um `actionPlan` completo com `dueDate >= dataLocal(auditedAt)`.
5. Executa `calculateAuditScore(...)` no servidor.
6. (Fase 2) Executa detecção e encadeamento de reincidência (`previousNcItemId`).
7. Em uma única **`prisma.$transaction`**:
   - Cria `Audit` (`status = SYNCED`, `syncedAt = now()`);
   - Cria `AuditSenseScore[]`, `AuditItem[]`, `Evidence[]`, `ActionPlan[]` e eventos iniciais `ActionPlanEvent(CREATED)`.
   - Em caso de corrida simultânea (`P2002` na unique constraint de `client_offline_id`), captura o conflito, relê a auditoria gravada e devolve `200 OK` se for do mesmo auditor.
8. Retorna `201 Created` com a auditoria consolidada.

---

## 6. Relatórios, Exportação e Consultas Analíticas

- **Dashboard e Ranking:** agregações executadas no SQL Server (via Prisma `groupBy` / `$queryRaw` tipado com `ROW_NUMBER() OVER (PARTITION BY area_id ORDER BY audited_at DESC)` em CTE ou `CROSS APPLY` no modo `LATEST`, sempre qualificando tabelas no schema `[5s]`), garantindo resposta sub-500ms sem carregar datasets completos na memória do Node.
- **Status `OVERDUE` dinâmico:** calculado comparando `dueDate` com a data atual no fuso da planta (`APP_TIMEZONE`, padrão `America/Fortaleza`).
- **Exportação Excel (`.xlsx`):** gerada via `exceljs` em stream direto para `res` com headers `Content-Type: application/vnd.openxmlformats-officedocument.spreadsheetml.sheet` e `Content-Disposition: attachment`.
- **Exportação PDF:** gerada via `pdfkit` em stream com cabeçalho institucional, filtros aplicados, tabela de KPIs, ranking e lista de NCs pendentes.

---

## 7. Tratamento de Erros, Logs e Observabilidade

- **Formato padrão de erro** (alinhado ao `apps/api/AGENTS.md`):
  ```json
  {
    "error": {
      "message": "Mensagem clara em português para o usuário",
      "code": "OPTIONAL_MACHINE_CODE",
      "requestId": "uuid-da-requisicao",
      "details": []
    }
  }
  ```
  > `message` e `requestId` são **sempre** presentes. `code` e `details` (ex.: erros de campo Zod em respostas `400`) são opcionais. Erros `5xx` nunca vazam stack trace nem mensagens internas de banco/SDK.
- **Logs:** sempre prefixados com `[${req.id}]`, sem vazar tokens Bearer, SAS URLs assinadas, strings de conexão ou dados sensíveis.
- **Health check (`GET /health`):** mantém o contrato `HealthResponse` e pode expor opcionalmente `/health/ready` para verificação de conectividade com o SQL Server no Coolify.

---

## 8. Variáveis de Ambiente Previstas

> **Lembrete:** sempre que uma nova variável for implementada, atualizar simultaneamente `apps/api/src/config/env.ts`, `apps/api/.env.example` e `README.md`.

| Variável                         | Fase   | Obrigatória em prod | Descrição                                                              |
| -------------------------------- | ------ | :-----------------: | ---------------------------------------------------------------------- |
| `NODE_ENV`                       | Atual  |         Não         | `development`, `test` ou `production`                                  |
| `PORT`                           | Atual  |         Não         | Porta HTTP (padrão `3000`)                                             |
| `CORS_ORIGIN`                    | Atual  |         Sim         | Origens permitidas do web, separadas por vírgula                       |
| `DATABASE_URL`                   | Fase 0 |         Sim         | Connection string SQL Server para o Prisma (com `;schema=5s`)          |
| `APP_TIMEZONE`                   | Fase 0 |         Não         | Fuso horário da planta (padrão `America/Fortaleza`)                    |
| `ENTRA_TENANT_ID`                | Fase 1 |         Sim         | Tenant ID do Microsoft Entra ID                                        |
| `ENTRA_API_AUDIENCE`             | Fase 1 |         Sim         | Audience / Application ID URI esperada no JWT                          |
| `STORAGE_PROVIDER`               | Fase 3 |         Não         | `azure` (padrão em prod) ou `local` (apenas dev)                       |
| `AZURE_STORAGE_CONNECTION_STRING` | Fase 3 |   Sim (se `azure`)  | Conexão ou credencial da conta Azure Blob Storage                      |
| `AZURE_STORAGE_CONTAINER`        | Fase 3 |   Sim (se `azure`)  | Nome do container privado de evidências (ex.: `audits-evidences`)      |

---

## 9. Considerações de Docker e Deploy (Coolify)

- Ao adicionar o Prisma (Fase 0), atualizar `.docker/api/Dockerfile`:
  - Copiar `apps/api/prisma/` no estágio de build e executar `npx prisma generate` antes de `npm run build`.
  - Copiar o client gerado (e `prisma/migrations` se o deploy rodar migrações) para a imagem final sem incluir `devDependencies` desnecessárias.
  - Migrações de produção devem ser executadas explicitamente via `npx prisma migrate deploy` no hook de pré-deploy do Coolify (ou entrypoint dedicado), nunca via `db push`.
- Validar sempre que a imagem continua rodando como usuário não-root `node` e passa no `HEALTHCHECK` em `/health`.
