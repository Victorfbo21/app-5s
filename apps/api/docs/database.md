# Modelagem de Banco de Dados — `apps/api`

Especificação da modelagem relacional em **SQL Server 2019/2022 + Prisma ORM** (isolada no schema dedicado **`[5s]`**), evoluída a partir do schema inicial de [`docs/spec.md`](../../../docs/spec.md) para atender todas as decisões de produto e arquitetura (Microsoft Entra ID, perfil `EXECUTIVE`, faixas de classificação parametrizáveis, reabertura auditável de planos de ação e trilha de auditoria administrativa).

---

## 1. Evoluções em Relação ao Schema Inicial e Adaptações para SQL Server

### 1.1. Evoluções de Produto (PRDs)

| Mudança                                        | Motivo / PRD                                                                                  |
| ---------------------------------------------- | --------------------------------------------------------------------------------------------- |
| Perfil `EXECUTIVE` em `users.role`             | PRD 01: perfil corporativo/diretoria com leitura ampla sem risco de escrita                   |
| `User.externalId` (nullable + índice filtrado) | PRD 01: vínculo imutável ao `oid` do Microsoft Entra ID no primeiro login                     |
| `Criterion.displayOrder`                       | PRD 02: ordenação controlada dos 34+ critérios dentro de cada senso                           |
| `ScoringConfig` (nova tabela)                  | PRD 01 e PRD 03: parametrização de faixas (`EXCELENCIA`, `MUITO_BOM`, `BOM`) sem código       |
| `AuditSenseScore.score` nullable               | PRD 03: representar explicitamente senso 100% `N.A.` (`applicableItemsCount = 0`)             |
| `Audit.downgradeReasonsJson` (`NVarChar(Max)`) | PRD 03: armazenar lista JSON estruturada de violações além do texto consolidado `downgradeReason` |
| `Evidence.actionPlanId` (opcional)             | PRD 04: suportar fotos `AFTER` vinculadas diretamente ao plano de ação e histórico            |
| `Evidence.blobPath` + `mimeType` + `sizeBytes` | PRD 02/04: armazenar caminho no Azure Blob (SAS gerada sob demanda, nunca URL fixa expirável) |
| `ActionPlan.completionNotes`                   | PRD 04: observação opcional na baixa do plano de ação                                         |
| `ActionPlanEvent` (nova tabela)                | PRD 04: trilha imutável de criação, andamento, conclusão e reabertura com justificativa       |
| `AuditLog` (nova tabela)                       | PRD 01: trilha de auditoria de cadastros e parâmetros administrativos                         |

### 1.2. Decisões Específicas para SQL Server 2019/2022 + Prisma

| Aspecto                    | Decisão adotada                                                                                                                                     |
| -------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Schema isolado**         | Todas as tabelas vivem no schema dedicado **`[5s]`**, configurado na `DATABASE_URL` via `;schema=5s`. Em qualquer T-SQL, usar sempre colchetes (`[5s]`), pois o nome inicia com dígito. |
| **Enums (7 domínios)**     | Prisma não suporta `enum` em `sqlserver`: colunas modeladas como `String @db.VarChar(30)` com **`CHECK` constraints** na migration SQL e union types em `@qualidade5s/shared`. |
| **`UNIQUE` em `NULL`**     | No SQL Server, `UNIQUE` padrão permite apenas um `NULL` por tabela. `users.external_id` e `audit_items.previous_nc_item_id` usam **Filtered Unique Indexes** (`WHERE col IS NOT NULL`); `audits.client_offline_id` passa a ser `NOT NULL` com `@unique` nativo. |
| **Arrays e JSON**          | Prisma não suporta `String[]` nem `Json` em `sqlserver`: `audits.downgrade_reasons_json`, `audit_logs.before_json` e `audit_logs.after_json` usam `@db.NVarChar(Max)` com `CHECK (ISJSON(...) = 1)`. |
| **Tipos nativos**          | UUIDs usam `@db.UniqueIdentifier`; textos livres/PT-BR usam `@db.NVarChar(...)` e `@db.NVarChar(Max)` (substituindo `@db.Text`, obsoleto); códigos ASCII/enums usam `@db.VarChar(...)`; `evidences.blob_path` usa `@db.NVarChar(450)` para suportar índice `UNIQUE`; timestamps usam `DATETIME2` em UTC (`DateTime`) e datas puras `@db.Date`. |
| **Erro 1785 (Cascatas)**   | Todas as FKs definem **`onUpdate: NoAction`**. `onDelete: Cascade` fica restrito à árvore hierárquica da auditoria (`Audit → AuditSenseScore/AuditItem → Evidence/ActionPlan → ActionPlanEvent`), com **`Evidence.actionPlan` em `onDelete: NoAction`** (evitando caminho duplo de cascata) e todos os cadastros (`Unit`, `Area`, `User`, `Sense`, `Criterion`, `previousNcItem`) em `onDelete: NoAction`. |

---

## 2. Schema Prisma de Referência (`apps/api/prisma/schema.prisma`)

```prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "sqlserver"
  url      = env("DATABASE_URL")
}

// Valores válidos de domínio (reforçados por CHECK constraints na migration SQL
// e tipados via union types em @qualidade5s/shared + validação Zod):
// - User.role:                  AUDITOR | AREA_LEADER | EXECUTIVE | ADMIN
// - Audit.status:               DRAFT | SYNCED
// - Audit.classification:       EXCELENCIA | MUITO_BOM | BOM | ATENCAO
// - AuditItem.evaluation:       CONFORME | PARCIAL | NC | NA
// - Evidence.evidenceType:      BEFORE | AFTER
// - ActionPlan.status:          PENDING | IN_PROGRESS | COMPLETED (OVERDUE é derivado na consulta)
// - ActionPlanEvent.eventType:  CREATED | STARTED | COMPLETED | REOPENED

model Unit {
  id        String   @id @default(uuid()) @db.UniqueIdentifier
  name      String   @db.NVarChar(100)
  code      String   @unique @db.VarChar(20)
  active    Boolean  @default(true)
  createdAt DateTime @default(now()) @map("created_at")
  updatedAt DateTime @updatedAt @map("updated_at")

  areas  Area[]
  users  User[]
  audits Audit[]

  @@map("units")
}

model Area {
  id             String   @id @default(uuid()) @db.UniqueIdentifier
  unitId         String   @map("unit_id") @db.UniqueIdentifier
  leaderId       String?  @map("leader_id") @db.UniqueIdentifier
  name           String   @db.NVarChar(100)
  departmentType String?  @map("department_type") @db.NVarChar(50)
  active         Boolean  @default(true)
  createdAt      DateTime @default(now()) @map("created_at")
  updatedAt      DateTime @updatedAt @map("updated_at")

  unit   Unit    @relation(fields: [unitId], references: [id], onDelete: NoAction, onUpdate: NoAction)
  leader User?   @relation("AreaLeader", fields: [leaderId], references: [id], onDelete: NoAction, onUpdate: NoAction)
  audits Audit[]

  @@unique([unitId, name])
  @@index([unitId, active])
  @@index([leaderId])
  @@map("areas")
}

model User {
  id         String   @id @default(uuid()) @db.UniqueIdentifier
  // Unicidade garantida por Filtered Unique Index (WHERE external_id IS NOT NULL)
  externalId String?  @map("external_id") @db.NVarChar(128)
  unitId     String?  @map("unit_id") @db.UniqueIdentifier
  name       String   @db.NVarChar(120)
  email      String   @unique @db.NVarChar(150)
  role       String   @default("AUDITOR") @db.VarChar(30)
  active     Boolean  @default(true)
  createdAt  DateTime @default(now()) @map("created_at")
  updatedAt  DateTime @updatedAt @map("updated_at")

  unit                Unit?             @relation(fields: [unitId], references: [id], onDelete: NoAction, onUpdate: NoAction)
  ledAreas            Area[]            @relation("AreaLeader")
  auditsPerformed     Audit[]           @relation("AuditAuditor")
  assignedActionPlans ActionPlan[]      @relation("ActionPlanResponsible")
  completedPlans      ActionPlan[]      @relation("ActionPlanCompletedBy")
  actionPlanEvents    ActionPlanEvent[]
  auditLogs           AuditLog[]

  @@index([unitId, active])
  @@index([role, active])
  @@map("users")
}

model Sense {
  id                 Int     @id @default(autoincrement())
  code               String  @unique @db.VarChar(5)
  name               String  @db.NVarChar(50)
  weight             Decimal @default(20.00) @db.Decimal(5, 2)
  minExcellenceScore Decimal @default(80.00) @map("min_excellence_score") @db.Decimal(5, 2)

  criteria    Criterion[]
  senseScores AuditSenseScore[]

  @@map("senses")
}

model Criterion {
  id              String   @id @default(uuid()) @db.UniqueIdentifier
  senseId         Int      @map("sense_id")
  code            String   @unique @db.VarChar(15)
  description     String   @db.NVarChar(Max)
  evaluationGuide String?  @map("evaluation_guide") @db.NVarChar(Max)
  isCritical      Boolean  @default(false) @map("is_critical")
  displayOrder    Int      @default(0) @map("display_order")
  active          Boolean  @default(true)
  createdAt       DateTime @default(now()) @map("created_at")
  updatedAt       DateTime @updatedAt @map("updated_at")

  sense      Sense       @relation(fields: [senseId], references: [id], onDelete: NoAction, onUpdate: NoAction)
  auditItems AuditItem[]

  @@index([senseId, active, displayOrder])
  @@map("criteria")
}

model ScoringConfig {
  id            Int      @id @default(1)
  excelenciaMin Decimal  @default(90.00) @map("excelencia_min") @db.Decimal(5, 2)
  muitoBomMin   Decimal  @default(80.00) @map("muito_bom_min") @db.Decimal(5, 2)
  bomMin        Decimal  @default(70.00) @map("bom_min") @db.Decimal(5, 2)
  updatedAt     DateTime @updatedAt @map("updated_at")

  @@map("scoring_configs")
}

model Audit {
  id                   String    @id @default(uuid()) @db.UniqueIdentifier
  clientOfflineId      String    @unique @map("client_offline_id") @db.UniqueIdentifier
  unitId               String    @map("unit_id") @db.UniqueIdentifier
  areaId               String    @map("area_id") @db.UniqueIdentifier
  auditorId            String    @map("auditor_id") @db.UniqueIdentifier
  auditedAt            DateTime  @map("audited_at")
  status               String    @default("DRAFT") @db.VarChar(30)
  totalScore           Decimal?  @map("total_score") @db.Decimal(5, 2)
  classification       String?   @db.VarChar(30)
  excellenceDowngraded Boolean   @default(false) @map("excellence_downgraded")
  downgradeReason      String?   @map("downgrade_reason") @db.NVarChar(500)
  downgradeReasonsJson String?   @map("downgrade_reasons_json") @db.NVarChar(Max)
  syncedAt             DateTime? @map("synced_at")
  createdAt            DateTime  @default(now()) @map("created_at")

  unit        Unit              @relation(fields: [unitId], references: [id], onDelete: NoAction, onUpdate: NoAction)
  area        Area              @relation(fields: [areaId], references: [id], onDelete: NoAction, onUpdate: NoAction)
  auditor     User              @relation("AuditAuditor", fields: [auditorId], references: [id], onDelete: NoAction, onUpdate: NoAction)
  senseScores AuditSenseScore[]
  items       AuditItem[]

  @@index([unitId, areaId, auditedAt(sort: Desc)])
  @@index([areaId, status, auditedAt(sort: Desc)])
  @@index([auditorId, auditedAt(sort: Desc)])
  @@map("audits")
}

model AuditSenseScore {
  id                   String   @id @default(uuid()) @db.UniqueIdentifier
  auditId              String   @map("audit_id") @db.UniqueIdentifier
  senseId              Int      @map("sense_id")
  score                Decimal? @db.Decimal(5, 2)
  applicableItemsCount Int      @map("applicable_items_count")

  audit Audit @relation(fields: [auditId], references: [id], onDelete: Cascade, onUpdate: NoAction)
  sense Sense @relation(fields: [senseId], references: [id], onDelete: NoAction, onUpdate: NoAction)

  @@unique([auditId, senseId])
  @@index([senseId])
  @@map("audit_sense_scores")
}

model AuditItem {
  id               String   @id @default(uuid()) @db.UniqueIdentifier
  auditId          String   @map("audit_id") @db.UniqueIdentifier
  criterionId      String   @map("criterion_id") @db.UniqueIdentifier
  evaluation       String   @db.VarChar(30)
  scoreFactor      Decimal? @map("score_factor") @db.Decimal(3, 2)
  isRecurrent      Boolean  @default(false) @map("is_recurrent")
  // Cadeia 1:1 garantida por Filtered Unique Index (WHERE previous_nc_item_id IS NOT NULL)
  previousNcItemId String?  @map("previous_nc_item_id") @db.UniqueIdentifier
  notes            String?  @db.NVarChar(Max)

  audit          Audit       @relation(fields: [auditId], references: [id], onDelete: Cascade, onUpdate: NoAction)
  criterion      Criterion   @relation(fields: [criterionId], references: [id], onDelete: NoAction, onUpdate: NoAction)
  previousNcItem AuditItem?  @relation("NcRecurrence", fields: [previousNcItemId], references: [id], onDelete: NoAction, onUpdate: NoAction)
  nextNcItems    AuditItem[] @relation("NcRecurrence")
  evidences      Evidence[]
  actionPlan     ActionPlan?

  @@unique([auditId, criterionId])
  @@index([criterionId, isRecurrent])
  @@index([auditId, evaluation])
  @@map("audit_items")
}

model Evidence {
  id           String   @id @default(uuid()) @db.UniqueIdentifier
  auditItemId  String   @map("audit_item_id") @db.UniqueIdentifier
  actionPlanId String?  @map("action_plan_id") @db.UniqueIdentifier
  blobPath     String   @unique @map("blob_path") @db.NVarChar(450)
  fileName     String?  @map("file_name") @db.NVarChar(150)
  mimeType     String   @map("mime_type") @db.VarChar(50)
  sizeBytes    Int      @map("size_bytes")
  evidenceType String   @default("BEFORE") @map("evidence_type") @db.VarChar(30)
  capturedAt   DateTime @map("captured_at")
  createdAt    DateTime @default(now()) @map("created_at")

  auditItem  AuditItem   @relation(fields: [auditItemId], references: [id], onDelete: Cascade, onUpdate: NoAction)
  // NoAction evita Erro 1785 (caminho duplo de cascata AuditItem -> ActionPlan -> Evidence)
  actionPlan ActionPlan? @relation(fields: [actionPlanId], references: [id], onDelete: NoAction, onUpdate: NoAction)

  @@index([auditItemId, evidenceType])
  @@index([actionPlanId, evidenceType])
  @@map("evidences")
}

model ActionPlan {
  id               String    @id @default(uuid()) @db.UniqueIdentifier
  auditItemId      String    @unique @map("audit_item_id") @db.UniqueIdentifier
  responsibleId    String    @map("responsible_id") @db.UniqueIdentifier
  ncDescription    String    @map("nc_description") @db.NVarChar(Max)
  correctiveAction String    @map("corrective_action") @db.NVarChar(Max)
  dueDate          DateTime  @map("due_date") @db.Date
  status           String    @default("PENDING") @db.VarChar(30)
  completedAt      DateTime? @map("completed_at")
  completedById    String?   @map("completed_by_id") @db.UniqueIdentifier
  completionNotes  String?   @map("completion_notes") @db.NVarChar(Max)
  createdAt        DateTime  @default(now()) @map("created_at")
  updatedAt        DateTime  @updatedAt @map("updated_at")

  auditItem   AuditItem         @relation(fields: [auditItemId], references: [id], onDelete: Cascade, onUpdate: NoAction)
  responsible User              @relation("ActionPlanResponsible", fields: [responsibleId], references: [id], onDelete: NoAction, onUpdate: NoAction)
  completedBy User?             @relation("ActionPlanCompletedBy", fields: [completedById], references: [id], onDelete: NoAction, onUpdate: NoAction)
  evidences   Evidence[]
  events      ActionPlanEvent[]

  @@index([responsibleId, status, dueDate])
  @@index([status, dueDate])
  @@map("action_plans")
}

model ActionPlanEvent {
  id           String    @id @default(uuid()) @db.UniqueIdentifier
  actionPlanId String    @map("action_plan_id") @db.UniqueIdentifier
  actorId      String    @map("actor_id") @db.UniqueIdentifier
  eventType    String    @map("event_type") @db.VarChar(30)
  reason       String?   @db.NVarChar(Max)
  dueDateAfter DateTime? @map("due_date_after") @db.Date
  createdAt    DateTime  @default(now()) @map("created_at")

  actionPlan ActionPlan @relation(fields: [actionPlanId], references: [id], onDelete: Cascade, onUpdate: NoAction)
  actor      User       @relation(fields: [actorId], references: [id], onDelete: NoAction, onUpdate: NoAction)

  @@index([actionPlanId, createdAt])
  @@map("action_plan_events")
}

model AuditLog {
  id         String   @id @default(uuid()) @db.UniqueIdentifier
  actorId    String   @map("actor_id") @db.UniqueIdentifier
  entityType String   @map("entity_type") @db.VarChar(50)
  entityId   String   @map("entity_id") @db.VarChar(64)
  action     String   @db.VarChar(30)
  beforeJson String?  @map("before_json") @db.NVarChar(Max)
  afterJson  String?  @map("after_json") @db.NVarChar(Max)
  createdAt  DateTime @default(now()) @map("created_at")

  actor User @relation(fields: [actorId], references: [id], onDelete: NoAction, onUpdate: NoAction)

  @@index([entityType, entityId])
  @@index([actorId, createdAt(sort: Desc)])
  @@map("audit_logs")
}
```

---

## 3. Notas de Modelagem e Integridade

1. **Schema `[5s]` e delimitadores T-SQL:** sempre configurar `;schema=5s` na `DATABASE_URL` para que todas as tabelas (inclusive `_prisma_migrations`) fiquem isoladas em `[5s]`. Em consultas `$queryRaw` e migrations SQL, sempre delimitar o schema com colchetes (`[5s].[tabela]`).
2. **Nunca armazenar SAS URLs temporárias em `evidences`:** a coluna `blob_path` (`NVARCHAR(450)`) armazena apenas o caminho lógico no container privado do Azure Blob Storage. A API assina URLs temporárias de leitura sob demanda ao serializar a resposta.
3. **Idempotência de sincronização:** `audits.client_offline_id` é `NOT NULL` com índice `UNIQUE` (`UNIQUEIDENTIFIER`), impedindo duplicidade de auditorias mesmo em retentativas concorrentes de rede e permitindo `prisma.audit.findUnique({ where: { clientOfflineId } })`.
4. **Vínculo Entra ID (`users.external_id`):** como a unicidade é garantida pelo índice filtrado `[ux_users_external_id]` (sem `@unique` no Prisma), a busca na camada de repositório usa `prisma.user.findFirst({ where: { externalId } })` — o otimizador do SQL Server utiliza o índice filtrado diretamente.
5. **E-mails normalizados:** sempre persistir `users.email` em minúsculas (`trim().toLowerCase()`) para evitar duplicidade independente da collation configurada no SQL Server.
6. **Status `OVERDUE` nos planos de ação:** o banco persiste apenas `PENDING`, `IN_PROGRESS` ou `COMPLETED` (reforçado por `[ck_action_plans_status]`), e as consultas/DTOs derivam o status efetivo `OVERDUE` sempre que `status !== 'COMPLETED'` e `dueDate < dataAtualNaPlanta` (`America/Fortaleza`).
7. **Reincidência em cadeia (`previous_nc_item_id`):** o índice único filtrado `[ux_audit_items_previous_nc_item_id]` garante no banco uma lista ligada cronológica 1:1 limpa por `(areaId, criterionId)`, mesmo que no Prisma a relação inversa `nextNcItems` seja tipada como array por ausência de `@unique` em coluna anulável. Em caso de sincronização fora de ordem cronológica (PRD 07), o serviço reencadeia os itens afetados dentro da mesma transação.
8. **Serialização de JSON na fronteira do repositório:** `Audit.downgradeReasonsJson` e `AuditLog.beforeJson` / `afterJson` são serializados/desserializados na camada de repositório/serviço, mantendo os contratos HTTP (`downgradeReasons: string[]`) intactos em `@qualidade5s/shared`.

---

## 4. Conexão, Migrações e Seed Inicial

- **Formato da `DATABASE_URL` (SQL Server 2019/2022):**
  ```text
  sqlserver://HOST:1433;database=NOME_DO_BANCO;user=USUARIO;password=SENHA;schema=5s;encrypt=true;trustServerCertificate=true
  ```
  > Em produção com certificado TLS corporativo confiável, prefira `trustServerCertificate=false`.
- **Pré-requisito de banco:** o schema `[5s]` deve existir previamente no banco alvo antes da execução das migrations.
- **Desenvolvimento (`prisma migrate dev`):**
  - `npx prisma migrate dev -w @qualidade5s/api` (o Prisma gera e versiona as migrations SQL em `apps/api/prisma/migrations/`, complementadas quando necessário com `CHECK` constraints e índices únicos filtrados para SQL Server).
  - O Prisma Migrate precisa de permissão para criar um *shadow database* no SQL Server local (ou de `shadowDatabaseUrl` configurado no ambiente de dev).
- **Produção (Coolify):** `npx prisma migrate deploy` antes de subir a nova versão da API (não requer *shadow database*; exige apenas permissões de DDL no schema `[5s]`).
- **Seed idempotente (`apps/api/prisma/seed.ts`):** usa `upsert` para garantir:
  1. Os **5 Sensos** oficiais (`1S — Utilização`, `2S — Organização`, `3S — Limpeza`, `4S — Padronização`, `5S — Disciplina`), todos com `weight = 20.00` e `minExcellenceScore = 80.00`;
  2. O registro singleton `ScoringConfig` (`id = 1`: `90.00 / 80.00 / 70.00`);
  3. A unidade piloto **Yplastic** (`code = 'YPL'`);
  4. Um usuário `ADMIN` inicial configurável por variável de ambiente de bootstrap (`SEED_ADMIN_EMAIL`, somente para execução do seed).
