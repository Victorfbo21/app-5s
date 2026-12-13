# Modelagem de Banco de Dados — `apps/api`

Especificação da modelagem relacional em **PostgreSQL + Prisma ORM**, evoluída a partir do schema inicial de [`docs/spec.md`](../../../docs/spec.md) para atender todas as decisões de produto e arquitetura (Microsoft Entra ID, perfil `EXECUTIVE`, faixas de classificação parametrizáveis, reabertura auditável de planos de ação e trilha de auditoria administrativa).

---

## 1. Evoluções em Relação ao Schema Inicial (`docs/spec.md`)

| Mudança                                   | Motivo / PRD                                                                                  |
| ----------------------------------------- | --------------------------------------------------------------------------------------------- |
| `UserRole.EXECUTIVE`                      | PRD 01: perfil corporativo/diretoria com leitura ampla sem risco de escrita                   |
| `User.externalId` (`@unique`, nullable)   | PRD 01: vínculo imutável ao `oid` do Microsoft Entra ID no primeiro login                     |
| `Criterion.displayOrder`                  | PRD 02: ordenação controlada dos 34+ critérios dentro de cada senso                           |
| `ScoringConfig` (nova tabela)             | PRD 01 e PRD 03: parametrização de faixas (`EXCELENCIA`, `MUITO_BOM`, `BOM`) sem código       |
| `AuditSenseScore.score` nullable          | PRD 03: representar explicitamente senso 100% `N.A.` (`applicableItemsCount = 0`)             |
| `Audit.downgradeReasons` (`String[]`)     | PRD 03: armazenar lista estruturada de violações além do texto consolidado `downgradeReason`  |
| `Evidence.actionPlanId` (opcional)        | PRD 04: suportar fotos `AFTER` vinculadas diretamente ao plano de ação e histórico            |
| `Evidence.blobPath` + `mimeType` + `sizeBytes` | PRD 02/04: armazenar caminho no Azure Blob (SAS gerada sob demanda, nunca URL fixa expirável) |
| `ActionPlan.completionNotes`              | PRD 04: observação opcional na baixa do plano de ação                                         |
| `ActionPlanEvent` (nova tabela)           | PRD 04: trilha imutável de criação, andamento, conclusão e reabertura com justificativa       |
| `AuditLog` (nova tabela)                  | PRD 01: trilha de auditoria de cadastros e parâmetros administrativos                         |

---

## 2. Schema Prisma de Referência (`apps/api/prisma/schema.prisma`)

```prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

enum UserRole {
  AUDITOR
  AREA_LEADER
  EXECUTIVE
  ADMIN
}

enum AuditStatus {
  DRAFT
  SYNCED
}

enum AuditClassification {
  EXCELENCIA
  MUITO_BOM
  BOM
  ATENCAO
}

enum ItemEvaluation {
  CONFORME
  PARCIAL
  NC
  NA
}

enum EvidenceType {
  BEFORE
  AFTER
}

enum ActionPlanStatus {
  PENDING
  IN_PROGRESS
  OVERDUE
  COMPLETED
}

enum ActionPlanEventType {
  CREATED
  STARTED
  COMPLETED
  REOPENED
}

model Unit {
  id        String   @id @default(uuid()) @db.Uuid
  name      String   @db.VarChar(100)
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
  id             String   @id @default(uuid()) @db.Uuid
  unitId         String   @map("unit_id") @db.Uuid
  leaderId       String?  @map("leader_id") @db.Uuid
  name           String   @db.VarChar(100)
  departmentType String?  @map("department_type") @db.VarChar(50)
  active         Boolean  @default(true)
  createdAt      DateTime @default(now()) @map("created_at")
  updatedAt      DateTime @updatedAt @map("updated_at")

  unit   Unit    @relation(fields: [unitId], references: [id])
  leader User?   @relation("AreaLeader", fields: [leaderId], references: [id])
  audits Audit[]

  @@unique([unitId, name])
  @@index([unitId, active])
  @@index([leaderId])
  @@map("areas")
}

model User {
  id         String   @id @default(uuid()) @db.Uuid
  externalId String?  @unique @map("external_id") @db.VarChar(128)
  unitId     String?  @map("unit_id") @db.Uuid
  name       String   @db.VarChar(120)
  email      String   @unique @db.VarChar(150)
  role       UserRole @default(AUDITOR)
  active     Boolean  @default(true)
  createdAt  DateTime @default(now()) @map("created_at")
  updatedAt  DateTime @updatedAt @map("updated_at")

  unit                Unit?             @relation(fields: [unitId], references: [id])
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
  name               String  @db.VarChar(50)
  weight             Decimal @default(20.00) @db.Decimal(5, 2)
  minExcellenceScore Decimal @default(80.00) @map("min_excellence_score") @db.Decimal(5, 2)

  criteria    Criterion[]
  senseScores AuditSenseScore[]

  @@map("senses")
}

model Criterion {
  id              String   @id @default(uuid()) @db.Uuid
  senseId         Int      @map("sense_id")
  code            String   @unique @db.VarChar(15)
  description     String   @db.Text
  evaluationGuide String?  @map("evaluation_guide") @db.Text
  isCritical      Boolean  @default(false) @map("is_critical")
  displayOrder    Int      @default(0) @map("display_order")
  active          Boolean  @default(true)
  createdAt       DateTime @default(now()) @map("created_at")
  updatedAt       DateTime @updatedAt @map("updated_at")

  sense      Sense       @relation(fields: [senseId], references: [id])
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
  id                   String               @id @default(uuid()) @db.Uuid
  clientOfflineId      String?              @unique @map("client_offline_id") @db.Uuid
  unitId               String               @map("unit_id") @db.Uuid
  areaId               String               @map("area_id") @db.Uuid
  auditorId            String               @map("auditor_id") @db.Uuid
  auditedAt            DateTime             @map("audited_at")
  status               AuditStatus          @default(DRAFT)
  totalScore           Decimal?             @map("total_score") @db.Decimal(5, 2)
  classification       AuditClassification?
  excellenceDowngraded Boolean              @default(false) @map("excellence_downgraded")
  downgradeReason      String?              @map("downgrade_reason") @db.VarChar(500)
  downgradeReasons     String[]             @default([]) @map("downgrade_reasons")
  syncedAt             DateTime?            @map("synced_at")
  createdAt            DateTime             @default(now()) @map("created_at")

  unit        Unit              @relation(fields: [unitId], references: [id])
  area        Area              @relation(fields: [areaId], references: [id])
  auditor     User              @relation("AuditAuditor", fields: [auditorId], references: [id])
  senseScores AuditSenseScore[]
  items       AuditItem[]

  @@index([unitId, areaId, auditedAt(sort: Desc)])
  @@index([areaId, status, auditedAt(sort: Desc)])
  @@index([auditorId, auditedAt(sort: Desc)])
  @@map("audits")
}

model AuditSenseScore {
  id                   String   @id @default(uuid()) @db.Uuid
  auditId              String   @map("audit_id") @db.Uuid
  senseId              Int      @map("sense_id")
  score                Decimal? @db.Decimal(5, 2)
  applicableItemsCount Int      @map("applicable_items_count")

  audit Audit @relation(fields: [auditId], references: [id], onDelete: Cascade)
  sense Sense @relation(fields: [senseId], references: [id])

  @@unique([auditId, senseId])
  @@index([senseId])
  @@map("audit_sense_scores")
}

model AuditItem {
  id               String         @id @default(uuid()) @db.Uuid
  auditId          String         @map("audit_id") @db.Uuid
  criterionId      String         @map("criterion_id") @db.Uuid
  evaluation       ItemEvaluation
  scoreFactor      Decimal?       @map("score_factor") @db.Decimal(3, 2)
  isRecurrent      Boolean        @default(false) @map("is_recurrent")
  previousNcItemId String?        @unique @map("previous_nc_item_id") @db.Uuid
  notes            String?        @db.Text

  audit          Audit        @relation(fields: [auditId], references: [id], onDelete: Cascade)
  criterion      Criterion    @relation(fields: [criterionId], references: [id])
  previousNcItem AuditItem?   @relation("NcRecurrence", fields: [previousNcItemId], references: [id])
  nextNcItem     AuditItem?   @relation("NcRecurrence")
  evidences      Evidence[]
  actionPlan     ActionPlan?

  @@unique([auditId, criterionId])
  @@index([criterionId, isRecurrent])
  @@index([auditId, evaluation])
  @@map("audit_items")
}

model Evidence {
  id           String       @id @default(uuid()) @db.Uuid
  auditItemId  String       @map("audit_item_id") @db.Uuid
  actionPlanId String?      @map("action_plan_id") @db.Uuid
  blobPath     String       @unique @map("blob_path") @db.Text
  fileName     String?      @map("file_name") @db.VarChar(150)
  mimeType     String       @map("mime_type") @db.VarChar(50)
  sizeBytes    Int          @map("size_bytes")
  evidenceType EvidenceType @default(BEFORE) @map("evidence_type")
  capturedAt   DateTime     @map("captured_at")
  createdAt    DateTime     @default(now()) @map("created_at")

  auditItem  AuditItem   @relation(fields: [auditItemId], references: [id], onDelete: Cascade)
  actionPlan ActionPlan? @relation(fields: [actionPlanId], references: [id], onDelete: Cascade)

  @@index([auditItemId, evidenceType])
  @@index([actionPlanId, evidenceType])
  @@map("evidences")
}

model ActionPlan {
  id               String           @id @default(uuid()) @db.Uuid
  auditItemId      String           @unique @map("audit_item_id") @db.Uuid
  responsibleId    String           @map("responsible_id") @db.Uuid
  ncDescription    String           @map("nc_description") @db.Text
  correctiveAction String           @map("corrective_action") @db.Text
  dueDate          DateTime         @map("due_date") @db.Date
  status           ActionPlanStatus @default(PENDING)
  completedAt      DateTime?        @map("completed_at")
  completedById    String?          @map("completed_by_id") @db.Uuid
  completionNotes  String?          @map("completion_notes") @db.Text
  createdAt        DateTime         @default(now()) @map("created_at")
  updatedAt        DateTime         @updatedAt @map("updated_at")

  auditItem   AuditItem         @relation(fields: [auditItemId], references: [id], onDelete: Cascade)
  responsible User              @relation("ActionPlanResponsible", fields: [responsibleId], references: [id])
  completedBy User?             @relation("ActionPlanCompletedBy", fields: [completedById], references: [id])
  evidences   Evidence[]
  events      ActionPlanEvent[]

  @@index([responsibleId, status, dueDate])
  @@index([status, dueDate])
  @@map("action_plans")
}

model ActionPlanEvent {
  id           String              @id @default(uuid()) @db.Uuid
  actionPlanId String              @map("action_plan_id") @db.Uuid
  actorId      String              @map("actor_id") @db.Uuid
  eventType    ActionPlanEventType @map("event_type")
  reason       String?             @db.Text
  dueDateAfter DateTime?           @map("due_date_after") @db.Date
  createdAt    DateTime            @default(now()) @map("created_at")

  actionPlan ActionPlan @relation(fields: [actionPlanId], references: [id], onDelete: Cascade)
  actor      User       @relation(fields: [actorId], references: [id])

  @@index([actionPlanId, createdAt])
  @@map("action_plan_events")
}

model AuditLog {
  id         String   @id @default(uuid()) @db.Uuid
  actorId    String   @map("actor_id") @db.Uuid
  entityType String   @map("entity_type") @db.VarChar(50)
  entityId   String   @map("entity_id") @db.VarChar(64)
  action     String   @db.VarChar(30)
  beforeJson Json?    @map("before_json")
  afterJson  Json?    @map("after_json")
  createdAt  DateTime @default(now()) @map("created_at")

  actor User @relation(fields: [actorId], references: [id])

  @@index([entityType, entityId])
  @@index([actorId, createdAt(sort: Desc)])
  @@map("audit_logs")
}
```

---

## 3. Notas de Modelagem e Integridade

1. **Nunca armazenar SAS URLs temporárias em `evidences`:** a coluna `blob_path` armazena apenas o caminho lógico no container privado do Azure Blob Storage. A API assina URLs temporárias de leitura sob demanda ao serializar a resposta.
2. **Idempotência de sincronização:** `audits.client_offline_id` possui índice `UNIQUE`, impedindo duplicidade de auditorias mesmo em retentativas concorrentes de rede.
3. **E-mails normalizados:** sempre persistir `users.email` em minúsculas (`trim().toLowerCase()`) para evitar duplicidade por diferença de capitalização.
4. **Status `OVERDUE` nos planos de ação:** o banco persiste `PENDING`, `IN_PROGRESS` ou `COMPLETED`, e as consultas/DTOs derivam o status efetivo `OVERDUE` sempre que `status !== 'COMPLETED'` e `dueDate < dataAtualNaPlanta` (`America/Fortaleza`).
5. **Reincidência em cadeia (`previous_nc_item_id`):** índice `@unique` garante uma lista ligada cronológica limpa por `(areaId, criterionId)`. Em caso de sincronização fora de ordem cronológica (PRD 07), o serviço reencadeia os itens afetados dentro da mesma transação.

---

## 4. Migrações e Seed Inicial

- **Desenvolvimento:** `npx prisma migrate dev -w @qualidade5s/api` (sempre versionar as migrations SQL em `apps/api/prisma/migrations/`).
- **Produção (Coolify):** `npx prisma migrate deploy` antes de subir a nova versão da API.
- **Seed idempotente (`apps/api/prisma/seed.ts`):** usa `upsert` para garantir:
  1. Os **5 Sensos** oficiais (`1S — Utilização`, `2S — Organização`, `3S — Limpeza`, `4S — Padronização`, `5S — Disciplina`), todos com `weight = 20.00` e `minExcellenceScore = 80.00`;
  2. O registro singleton `ScoringConfig` (`id = 1`: `90.00 / 80.00 / 70.00`);
  3. A unidade piloto **Yplastic** (`code = 'YPL'`);
  4. Um usuário `ADMIN` inicial configurável por variável de ambiente de bootstrap (`SEED_ADMIN_EMAIL`, somente para execução do seed).
