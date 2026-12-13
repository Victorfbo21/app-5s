# Contratos de API (REST e `@qualidade5s/shared`) — `apps/api`

Especificação dos endpoints HTTP, convenções de payload/erro e tipos compartilhados entre `apps/api` e `apps/web`.

---

## 1. Convenções Gerais

- **Prefixo versionado:** todas as rotas de negócio ficam sob `/api/v1/*`. A rota de infraestrutura `/health` permanece na raiz (usada pelo `HEALTHCHECK` do Docker/Coolify).
- **Nomenclatura:** recursos no plural em `kebab-case` (ex.: `/api/v1/action-plans`, `/api/v1/scoring-config`).
- **Autenticação:** todas as rotas `/api/v1/*` exigem `Authorization: Bearer <jwt_entra_id>`.
- **Headers padrão:**
  - Requisição: `X-Request-Id` (opcional, propagado se válido), `Content-Type: application/json`.
  - Resposta: `X-Request-Id` sempre devolvido.
- **Datas e horas:**
  - Timestamps completos em **ISO 8601 UTC** (`2026-05-12T17:30:00.000Z`).
  - Datas civis (`dueDate`, filtros `from`/`to`) em `YYYY-MM-DD`.
- **Números decimais:** notas e pesos serializados como `number` com até 2 casas decimais (nunca `Prisma.Decimal` cru).
- **Paginação padrão** (para listagens extensas como auditorias e planos de ação):
  - Query: `?page=1&pageSize=20` (`pageSize` máx. `100`).
  - Envelope:
    ```json
    {
      "data": [],
      "meta": {
        "page": 1,
        "pageSize": 20,
        "total": 142,
        "totalPages": 8
      }
    }
    ```
- **Formato de erro padrão:**
  ```json
  {
    "error": {
      "message": "Descrição legível em português do Brasil.",
      "code": "OPTIONAL_ERROR_CODE",
      "requestId": "req-uuid",
      "details": [{ "path": "dueDate", "message": "O prazo não pode ser anterior à data da auditoria." }]
    }
  }
  ```

---

## 2. Catálogo de Endpoints por Módulo

### 2.1. Saúde e Identidade (PRD 01)

| Método | Rota              | Perfis         | Descrição                                                       |
| ------ | ----------------- | -------------- | --------------------------------------------------------------- |
| `GET`  | `/health`         | Público        | Liveness check (`HealthResponse`)                               |
| `GET`  | `/api/v1/auth/me` | Autenticado    | Retorna perfil interno (`id`, `name`, `email`, `role`, `unit`)  |

### 2.2. Cadastros e Parametrização (PRD 01)

| Método  | Rota                     | Perfis              | Descrição                                                        |
| ------- | ------------------------ | ------------------- | ---------------------------------------------------------------- |
| `GET`   | `/api/v1/units`          | Todos autenticados  | Lista unidades (query: `active`, `search`)                       |
| `POST`  | `/api/v1/units`          | `ADMIN`             | Cria unidade (`name`, `code`)                                    |
| `PATCH` | `/api/v1/units/:id`      | `ADMIN`             | Edita ou ativa/inativa unidade                                   |
| `GET`   | `/api/v1/areas`          | Todos autenticados  | Lista áreas (query: `unitId`, `active`, `departmentType`, `search`) |
| `POST`  | `/api/v1/areas`          | `ADMIN`             | Cria área vinculada a unidade e líder opcional                   |
| `PATCH` | `/api/v1/areas/:id`      | `ADMIN`             | Edita área, troca líder ou ativa/inativa                         |
| `GET`   | `/api/v1/users`          | `ADMIN`, `AUDITOR`, `AREA_LEADER`, `EXECUTIVE` | Lista usuários ativos (para atribuição de planos e gestão; campos sensíveis filtrados para não-Admin) |
| `POST`  | `/api/v1/users`          | `ADMIN`             | Pré-cadastra usuário por e-mail corporativo e perfil             |
| `PATCH` | `/api/v1/users/:id`      | `ADMIN`             | Edita perfil, unidade ou ativa/inativa (protege último `ADMIN`)  |
| `GET`   | `/api/v1/senses`         | Todos autenticados  | Lista os 5 Sensos com pesos e nota mínima de excelência          |
| `PUT`   | `/api/v1/senses`         | `ADMIN`             | Atualiza os 5 Sensos em lote (exige soma de `weight === 100.00`) |
| `GET`   | `/api/v1/criteria`       | Todos autenticados  | Lista critérios (query: `senseId`, `active`, `isCritical`)       |
| `POST`  | `/api/v1/criteria`       | `ADMIN`             | Cria critério 5S                                                 |
| `PATCH` | `/api/v1/criteria/:id`   | `ADMIN`             | Edita ou ativa/inativa critério                                  |
| `GET`   | `/api/v1/scoring-config` | Todos autenticados  | Retorna faixas de classificação atuais                           |
| `PUT`   | `/api/v1/scoring-config` | `ADMIN`             | Atualiza faixas (`bomMin < muitoBomMin < excelenciaMin <= 100`)  |

### 2.3. Catálogo Offline e Sincronização (PRDs 02, 03, 05)

| Método | Rota                          | Perfis             | Descrição                                                                 |
| ------ | ----------------------------- | ------------------ | ------------------------------------------------------------------------- |
| `GET`  | `/api/v1/sync/catalog`        | Todos autenticados | Retorna bundle completo (unidades, áreas, sensos, critérios ativos, `scoringConfig`, usuários elegíveis como responsáveis e, na Fase 2, mapa de últimas NCs por área) |
| `POST` | `/api/v1/evidences/upload-url`| `AUDITOR`, `AREA_LEADER`, `ADMIN` | Gera URL SAS temporária (15 min) para upload direto no Azure Blob Storage |
| `POST` | `/api/v1/audits/sync`         | `AUDITOR`, `ADMIN` | Submissão **idempotente** de auditoria finalizada (online ou offline)     |
| `GET`  | `/api/v1/audits`              | Todos autenticados | Listagem paginada de auditorias (respeitando escopo RBAC e filtros)       |
| `GET`  | `/api/v1/audits/:id`          | Todos autenticados | Detalhe completo da auditoria (notas por senso, itens, planos e SAS URLs de leitura das fotos) |

#### Exemplo de Payload — `POST /api/v1/audits/sync`

```json
{
  "clientOfflineId": "9f2a8b10-5c11-4f4c-b41c-91a3d8d4a101",
  "unitId": "unit-uuid",
  "areaId": "area-uuid",
  "auditedAt": "2026-05-12T14:20:00.000Z",
  "items": [
    {
      "criterionId": "criterion-uuid-1",
      "evaluation": "CONFORME",
      "notes": null,
      "evidences": [],
      "actionPlan": null
    },
    {
      "criterionId": "criterion-uuid-2",
      "evaluation": "NC",
      "notes": "Ferramentas fora do quadro de sombras.",
      "evidences": [
        {
          "blobPath": "units/.../audits/9f2a8b10-.../criterion-uuid-2/ev-1.webp",
          "fileName": "nc-2s-01.webp",
          "mimeType": "image/webp",
          "sizeBytes": 248312,
          "capturedAt": "2026-05-12T14:25:10.000Z"
        }
      ],
      "actionPlan": {
        "ncDescription": "Chaves de manutenção espalhadas sobre a bancada sem identificação.",
        "correctiveAction": "Reorganizar quadro de sombras e reforçar rotina de guarda ao final do turno.",
        "responsibleId": "user-leader-uuid",
        "dueDate": "2026-05-19"
      }
    }
  ]
}
```

### 2.4. Planos de Ação (PRD 04)

| Método  | Rota                              | Perfis                        | Descrição                                                            |
| ------- | --------------------------------- | ----------------------------- | -------------------------------------------------------------------- |
| `GET`   | `/api/v1/action-plans`            | Todos autenticados            | Lista paginada + contadores por status (filtros: `status`, `unitId`, `areaId`, `responsibleId`, `senseId`, `isRecurrent`, `from`, `to`) |
| `GET`   | `/api/v1/action-plans/:id`        | Todos autenticados (escopo)   | Detalhe completo com fotos `BEFORE`/`AFTER` (SAS URLs) e `events[]`  |
| `PATCH` | `/api/v1/action-plans/:id/start`  | Responsável, Líder, `ADMIN`   | Transiciona `PENDING` → `IN_PROGRESS`                                |
| `POST`  | `/api/v1/action-plans/:id/complete` | Responsável, Líder, `ADMIN` | Conclui plano exigindo $\ge 1$ `blobPath` de foto `AFTER` + `completionNotes?` |
| `POST`  | `/api/v1/action-plans/:id/reopen` | `ADMIN`                       | Reabre plano concluído exigindo `reason` e novo `dueDate?`           |

### 2.5. Dashboard, Ranking e Exportação (PRD 06)

| Método | Rota                           | Perfis                          | Descrição                                                               |
| ------ | ------------------------------ | ------------------------------- | ----------------------------------------------------------------------- |
| `GET`  | `/api/v1/dashboard/summary`    | Todos autenticados              | KPIs consolidados, média por senso, distribuição de faixas e evolução mensal |
| `GET`  | `/api/v1/dashboard/ranking`    | Todos autenticados              | Ranking de áreas (`mode=LATEST\|AVERAGE`, delta vs. anterior, áreas sem auditoria) |
| `GET`  | `/api/v1/exports/excel`        | `ADMIN`, `EXECUTIVE`, `AREA_LEADER` | Gera e faz download de `.xlsx` respeitando filtros ativos e escopo RBAC |
| `GET`  | `/api/v1/exports/pdf`          | `ADMIN`, `EXECUTIVE`, `AREA_LEADER` | Gera e faz download de relatório executivo `.pdf`                       |

### 2.6. Evolução — Reincidência e Benchmarking (PRD 07 — Fase 2)

| Método | Rota                                          | Perfis               | Descrição                                                             |
| ------ | --------------------------------------------- | -------------------- | --------------------------------------------------------------------- |
| `GET`  | `/api/v1/audit-items/:id/recurrence-history`  | Todos autenticados   | Retorna a cadeia cronológica completa de NCs anteriores daquele item  |
| `GET`  | `/api/v1/benchmarking/units`                  | `EXECUTIVE`, `ADMIN` | Comparativo lado a lado entre múltiplas unidades (`unitIds[]`, período) |
| `GET`  | `/api/v1/benchmarking/exports/excel`          | `EXECUTIVE`, `ADMIN` | Exportação `.xlsx` do comparativo corporativo                         |
| `GET`  | `/api/v1/benchmarking/exports/pdf`            | `EXECUTIVE`, `ADMIN` | Exportação `.pdf` do comparativo corporativo                          |

---

## 3. Organização de Contratos em `packages/shared`

Seguindo o `AGENTS.md` da raiz, `packages/shared` exporta **somente tipos puros** (`import type`):

```text
packages/shared/src/
├── index.ts              # Re-exporta todos os contratos (mantém HealthResponse)
├── common.ts             # ApiErrorResponse, PaginatedResponse<T>, enums/unions
├── auth.ts               # AuthMeResponse, UserRole
├── catalog.ts            # UnitDto, AreaDto, UserSummaryDto, SenseDto, CriterionDto, ScoringConfigDto, SyncCatalogResponse
├── audits.ts             # AuditSyncRequest, AuditSummaryDto, AuditDetailDto, AuditSenseScoreDto, EvidenceDto
├── action-plans.ts       # ActionPlanSummaryDto, ActionPlanDetailDto, ActionPlanEventDto, CompleteActionPlanRequest
├── dashboard.ts          # DashboardSummaryResponse, AreaRankingResponse, RankingMode
└── benchmarking.ts       # (Fase 2) UnitBenchmarkingResponse, RecurrenceChainItemDto
```

> **Regra de manutenção:** sempre que qualquer contrato em `packages/shared` mudar, atualizar `apps/api`, `apps/web` e os testes de ambos no mesmo ciclo.
