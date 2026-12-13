# Documentação Técnica — Plataforma Digital de Auditoria 5S (MVP & Evolução)

**Projeto:** Plataforma Digital de Auditoria 5S — Yplastic / Grupo Telles  
**Objetivo:** Substituição integral de controles legados em papel e planilhas eletrônicas por uma solução corporativa integrada, *mobile-first*, *offline-first* e auditável.

---

## 1. Product Requirements Document (PRD)

### 1.1. Visão Geral e Escopo
* **Escopo Inicial (MVP):** Planta industrial da Yplastic (100% das áreas: produção, almoxarifados, manutenção e administrativo).
* **Público-Alvo:** Auditores de campo, líderes/responsáveis por áreas, coordenadores de Qualidade e diretoria executiva.

### 1.2. Requisitos Funcionais — MVP (Fase 1)

#### RF01 — Identificação e Contexto da Auditoria
* Permitir autenticação do usuário e início de inspeção selecionando **Unidade**, **Área/Setor**, **Auditor** (preenchido pelo login) e **Data/Hora**.
* Exibir guia rápido/assistente de critérios para orientar o auditor durante a avaliação e reduzir subjetividade.

#### RF02 — Execução do Checklist 5S
* Estruturar o checklist pelos **5 Sensos** (*Utilização, Organização, Limpeza, Padronização e Disciplina*), suportando critérios configuráveis (ex.: 34 itens oficiais).
* Disponibilizar opções táteis de resposta rápida por item: **Conforme**, **Parcial**, **Não Conforme (NC)** e **Não Aplicável (N.A.)**.

#### RF03 — Trava de Evidência Fotográfica e Plano de Ação (5W2H)
* **Obrigatoriedade de Foto:** Ao marcar um item como **NC**, bloquear o avanço/conclusão caso não seja anexada uma **foto/evidência** capturada na hora pela câmera nativa do dispositivo.
* **Plano Corretivo Imediato:** Exigir o preenchimento mínimo do plano de ação na abertura da NC contendo: **Descrição da NC**, **Ação Corretiva (O quê/Como)**, **Responsável (Quem)** e **Prazo (Quando)**.

#### RF04 — Motor de Cálculo de Nota e Regra de Excelência
* Calcular automaticamente a nota final (0 a 100) da auditoria com base nos fatores definidos (*Conforme = 100%*, *Parcial = 50%*, *NC = 0%*).
* Aplicar **cálculo proporcional** automático descontando itens marcados como *Não Aplicável (N.A.)* do denominador.
* **Trava de Excelência:** Classificar a área automaticamente (*Excelência*, *Muito Bom*, *Bom*, *Atenção*), aplicando rebaixamento automático caso algum critério de excelência seja violado (ex.: nota global $< 90$, algum senso $< 80\%$ ou presença de NC crítica).

#### RF05 — Operação Offline-First
* Permitir a realização completa do checklist, captura de fotos e abertura de planos de ação sem conexão com a internet no chão de fábrica.
* Armazenar dados localmente e realizar sincronização automática em segundo plano assim que a conectividade for restabelecida, garantindo idempotência.

#### RF06 — Módulo Administrativo e Ranking de Áreas
* **Cadastros e Parametrização:** Interface web para gestão de unidades, setores, usuários/perfis, critérios 5S, pesos por senso e critérios críticos.
* **Dashboard e Ranking:** Consolidação automática das notas por área, exibição de ranking atualizado, desempenho médio por senso e listagem de ações corretivas pendentes/atrasadas.

### 1.3. Requisitos Funcionais — Evolução do Produto (Fase 2 / Roadmap)

#### RF07 — Detecção de Reincidência de Não Conformidades
* Cruzar automaticamente novas NCs registradas com o histórico de auditorias anteriores da mesma área e mesmo critério.
* Sinalizar visualmente no app e no dashboard quando uma NC for **reincidente**, exibindo o histórico de ocorrências anteriores e destacando o agravamento para tratamento prioritário.

#### RF08 — Comparativo Multi-Unidades (Benchmarking Corporativo)
* Habilitar visão consolidada entre múltiplas plantas do grupo (ex.: Yplastic, Santelisa, Naturágua).
* Permitir filtragem e comparação lado a lado de **média geral**, **desempenho por senso**, **taxa de reincidência**, **SLA de resolução de planos de ação** e **ranking unificado/por planta**.

### 1.4. Requisitos Não Funcionais & Restrições
* **Usabilidade:** Interface responsiva e otimizada para uso tátil em smartphones/tablets em ambiente industrial.
* **Auditabilidade:** Registro imutável de autor, data/hora de criação e alteração nas auditorias e planos de ação.
* **Fora de Escopo (MVP):** Alterações diretas em tabelas nativas de ERP (Datasul), auditorias ISO não relacionadas a 5S e fluxos de aprovação orçamentária de compras.

### 1.5. Critérios de Aceite do MVP
1. Auditor consegue concluir uma auditoria completa em modo offline e sincronizar com sucesso ao reconectar.
2. O sistema impede a finalização de qualquer auditoria que possua item **NC** sem foto anexada e sem responsável/prazo definidos.
3. A nota calculada pelo sistema corresponde exatamente à regra da Qualidade, incluindo cenários com itens **N.A.** e acionamento da **Trava de Excelência**.
4. O ranking e os indicadores do dashboard são atualizados imediatamente após o envio da auditoria.

---

## 2. User Stories e Planejamento de Sprints

### Sprint 1 — Iniciação, Governança e Setup Técnico
Foco na formalização do projeto, estruturação de ambientes, acessos a dados e cadastros base.

* **US09 — Parametrização Administrativa do Sistema (Base de Cadastros)**
  * **Como** Administrador do Sistema, **quero** cadastrar e editar unidades, áreas, usuários/perfis, critérios dos 5 Sensos, pesos e flags de criticidade via painel web, **para** manter a plataforma atualizada sem depender de alterações em código.
  * **Critérios de Aceite:** CRUD completo para Unidades, Áreas, Usuários (*Auditor*, *Responsável de Área*, *Admin*) e Critérios 5S; permitir ativar/inativar critérios sem apagar o histórico de auditorias antigas.

---

### Sprint 2 — Desenvolvimento do Núcleo, Regras e Dashboard
Foco na construção do fluxo mobile de auditoria, travas de qualidade, motor de cálculo e visualização gerencial.

* **US01 — Iniciar Nova Auditoria**
  * **Como** Auditor de Qualidade, **quero** selecionar a unidade, a área/setor e confirmar a data/hora ao iniciar uma inspeção, **para** registrar corretamente o contexto da auditoria sem perda de tempo.
  * **Critérios de Aceite:** Exibir apenas unidades e áreas ativas vinculadas ao escopo; preencher automaticamente o auditor logado e a data/hora atual.

* **US02 — Preencher Checklist dos 5 Sensos**
  * **Como** Auditor de Qualidade, **quero** avaliar cada critério dividido pelos 5 Sensos utilizando botões táteis (*Conforme*, *Parcial*, *Não Conforme* e *Não Aplicável*) e consultar um guia rápido, **para** realizar a inspeção no chão de fábrica com agilidade e padrão técnico.
  * **Critérios de Aceite:** Agrupar itens por Senso (1S a 5S) com indicador de progresso; exibir guia explicativo por critério; impedir conclusão com itens sem resposta.

* **US04 — Trava de Foto Obrigatória na Não Conformidade**
  * **Como** Auditor de Qualidade, **quero** que o aplicativo acione a câmera e exija o anexo de pelo menos uma foto sempre que eu marcar um item como *NC*, **para** garantir evidência visual incontestável de cada desvio.
  * **Critérios de Aceite:** Acionar captura nativa ao marcar *NC*; bloquear gravação/finalização sem foto; permitir visualizar ou substituir a foto antes do envio.

* **US05 — Abertura Obrigatória de Plano de Ação Corretiva**
  * **Como** Auditor de Qualidade, **quero** registrar a descrição da NC, a ação corretiva, o responsável e o prazo diretamente no item marcado como *NC*, **para** que toda não conformidade já saia da auditoria com tratamento atribuído.
  * **Critérios de Aceite:** Exibir formulário obrigatório ao marcar *NC*; validar prazo $\ge$ data da auditoria; bloquear avanço com campos obrigatórios vazios.

* **US06 — Acompanhamento e Baixa de Planos de Ação**
  * **Como** Líder/Responsável de Área, **quero** visualizar as NCs atribuídas à minha área com foto, prazo e status, e registrar a conclusão da ação corretiva, **para** manter o cronograma de adequação em dia.
  * **Critérios de Aceite:** Filtrar planos por status (*Pendente*, *Em andamento*, *Atrasado*, *Concluído*); destacar planos vencidos; registrar data e responsável pela conclusão.

* **US07 — Cálculo Automático de Nota Proporcional**
  * **Como** Coordenador de Qualidade, **quero** que o sistema calcule automaticamente a nota por Senso e a nota global (0 a 100) ao finalizar a auditoria, descontando itens *N.A.*, **para** eliminar erros manuais e garantir justiça na pontuação.
  * **Critérios de Aceite:** Aplicar fatores (*Conforme = 100%*, *Parcial = 50%*, *NC = 0%*); excluir itens *N.A.* da base proporcional; exibir resumo da nota imediatamente após finalização.

* **US08 — Aplicação da Regra e Trava de Excelência**
  * **Como** Coordenador de Qualidade, **quero** que o sistema classifique a área automaticamente e aplique rebaixamento caso os critérios de excelência não sejam atendidos, **para** assegurar rigor na atribuição do selo de Excelência.
  * **Critérios de Aceite:** Validar nota global $\ge 90$, mínimo por senso $\ge 80\%$ e zero NCs críticas; rebaixar classificação automaticamente (ex.: *Excelência* para *Muito Bom*) exibindo o motivo quando violado.

* **US10 — Ranking Automático das Áreas**
  * **Como** Gestor / Diretor, **quero** visualizar um ranking atualizado das áreas ordenadas pela nota com indicação da classificação e status de trava, **para** acompanhar o desempenho competitivo entre setores.
  * **Critérios de Aceite:** Ordenar da maior para a menor nota; exibir posição, área, unidade, nota, classificação e alerta visual de rebaixamento pela trava.

* **US11 — Dashboard Consolidado de Indicadores (KPIs)**
  * **Como** Coordenador de Qualidade / Diretor, **quero** visualizar indicadores consolidados (média geral, total de auditorias, áreas excelentes, planos pendentes/atrasados e gráfico por senso) com filtros, **para** tomar decisões baseadas em dados em tempo real.
  * **Critérios de Aceite:** Atualizar indicadores automaticamente a cada sincronização; permitir filtros por período e área; habilitar exportação (PDF/Excel).

---

### Sprint 3 — Offline-First, Homologação e Testes em Campo
Foco na resiliência no chão de fábrica, validação com *key users* na Yplastic e ajustes de usabilidade.

* **US03 — Coleta Offline-First e Sincronização**
  * **Como** Auditor de Qualidade, **quero** executar auditorias completas, tirar fotos e salvar planos de ação mesmo sem sinal de Wi-Fi/internet, **para** não interromper a inspeção nem perder evidências.
  * **Critérios de Aceite:** Persistir respostas, metadados e imagens localmente; exibir status de sincronização; sincronizar automaticamente ao reconectar sem duplicidade (`client_offline_id`).

---

### Sprint 4 — Go-Live, Operação Assistida e Evolução (Fase 2)
Foco na entrada em produção para os auditores, suporte assistido e evolução do produto.

* **US12 — Alerta e Histórico de Reincidência de NC (Evolução)**
  * **Como** Auditor / Coordenador de Qualidade, **quero** que o sistema identifique e sinalize automaticamente quando uma NC ocorrer no mesmo critério da auditoria anterior naquela área, **para** atuar na causa raiz de problemas recorrentes.
  * **Critérios de Aceite:** Verificar histórico da área para o mesmo critério; exibir tag **"NC Reincidente"** e vincular à ocorrência anterior (`previous_nc_item_id`).

* **US13 — Comparativo de Desempenho entre Unidades (Evolução)**
  * **Como** Diretor Executivo / Corporativo, **quero** comparar lado a lado notas médias, desempenho por senso, reincidência e SLA de planos entre diferentes unidades do grupo, **para** promover benchmarking interno.
  * **Critérios de Aceite:** Habilitar filtro multi-unidade no dashboard e ranking; exibir gráfico comparativo de evolução e média por senso entre plantas.

---

## 3. Modelagem Inicial do Banco de Dados (Prisma Schema)

Abaixo está o schema base em **Prisma ORM (SQL Server 2019/2022, schema `[5s]`)** contemplando o MVP e a estrutura preparada para reincidência e comparativo multi-unidades. A versão completa e evoluída (com `ScoringConfig`, `ActionPlanEvent`, `AuditLog`, `CHECK` constraints e *Filtered Unique Indexes* em T-SQL) é mantida em [`apps/api/docs/database.md`](../apps/api/docs/database.md).

```prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "sqlserver"
  url      = env("DATABASE_URL")
}

// Valores de domínio reforçados via CHECK constraints nas migrations SQL:
// - User.role:            AUDITOR | AREA_LEADER | EXECUTIVE | ADMIN
// - Audit.status:         DRAFT | SYNCED
// - Audit.classification: EXCELENCIA | MUITO_BOM | BOM | ATENCAO
// - AuditItem.evaluation: CONFORME | PARCIAL | NC | NA
// - Evidence.evidenceType: BEFORE | AFTER
// - ActionPlan.status:    PENDING | IN_PROGRESS | COMPLETED (OVERDUE derivado)

model Unit {
  id        String   @id @default(uuid()) @db.UniqueIdentifier
  name      String   @db.NVarChar(100)
  code      String   @unique @db.VarChar(20)
  active    Boolean  @default(true)
  createdAt DateTime @default(now()) @map("created_at")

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

  unit   Unit    @relation(fields: [unitId], references: [id], onDelete: NoAction, onUpdate: NoAction)
  leader User?   @relation("AreaLeader", fields: [leaderId], references: [id], onDelete: NoAction, onUpdate: NoAction)
  audits Audit[]

  @@index([unitId])
  @@map("areas")
}

model User {
  id        String   @id @default(uuid()) @db.UniqueIdentifier
  unitId    String?  @map("unit_id") @db.UniqueIdentifier
  name      String   @db.NVarChar(120)
  email     String   @unique @db.NVarChar(150)
  role      String   @default("AUDITOR") @db.VarChar(30)
  active    Boolean  @default(true)
  createdAt DateTime @default(now()) @map("created_at")

  unit                Unit?        @relation(fields: [unitId], references: [id], onDelete: NoAction, onUpdate: NoAction)
  ledAreas            Area[]       @relation("AreaLeader")
  auditsPerformed     Audit[]      @relation("AuditAuditor")
  assignedActionPlans ActionPlan[] @relation("ActionPlanResponsible")
  completedPlans      ActionPlan[] @relation("ActionPlanCompletedBy")

  @@index([unitId])
  @@map("users")
}

model Sense {
  id                 Int     @id @default(autoincrement())
  code               String  @unique @db.VarChar(5)
  name               String  @db.NVarChar(50)
  weight             Decimal @default(20.00) @db.Decimal(5, 2)
  minExcellenceScore Decimal @default(80.00) @map("min_excellence_score") @db.Decimal(5, 2)

  criteria   Criterion[]
  senseScore AuditSenseScore[]

  @@map("senses")
}

model Criterion {
  id              String   @id @default(uuid()) @db.UniqueIdentifier
  senseId         Int      @map("sense_id")
  code            String   @unique @db.VarChar(15)
  description     String   @db.NVarChar(Max)
  evaluationGuide String?  @map("evaluation_guide") @db.NVarChar(Max)
  isCritical      Boolean  @default(false) @map("is_critical")
  active          Boolean  @default(true)
  createdAt       DateTime @default(now()) @map("created_at")

  sense      Sense       @relation(fields: [senseId], references: [id], onDelete: NoAction, onUpdate: NoAction)
  auditItems AuditItem[]

  @@index([senseId])
  @@map("criteria")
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
  syncedAt             DateTime? @map("synced_at")
  createdAt            DateTime  @default(now()) @map("created_at")

  unit        Unit              @relation(fields: [unitId], references: [id], onDelete: NoAction, onUpdate: NoAction)
  area        Area              @relation(fields: [areaId], references: [id], onDelete: NoAction, onUpdate: NoAction)
  auditor     User              @relation("AuditAuditor", fields: [auditorId], references: [id], onDelete: NoAction, onUpdate: NoAction)
  senseScores AuditSenseScore[]
  items       AuditItem[]

  @@index([unitId, areaId, auditedAt])
  @@index([auditorId])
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
  @@map("audit_sense_scores")
}

model AuditItem {
  id               String   @id @default(uuid()) @db.UniqueIdentifier
  auditId          String   @map("audit_id") @db.UniqueIdentifier
  criterionId      String   @map("criterion_id") @db.UniqueIdentifier
  evaluation       String   @db.VarChar(30)
  scoreFactor      Decimal? @map("score_factor") @db.Decimal(3, 2)
  isRecurrent      Boolean  @default(false) @map("is_recurrent")
  // Unicidade 1:1 garantida por Filtered Unique Index (WHERE previous_nc_item_id IS NOT NULL)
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
  @@map("audit_items")
}

model Evidence {
  id           String   @id @default(uuid()) @db.UniqueIdentifier
  auditItemId  String   @map("audit_item_id") @db.UniqueIdentifier
  blobPath     String   @unique @map("blob_path") @db.NVarChar(450)
  fileName     String?  @map("file_name") @db.NVarChar(150)
  evidenceType String   @default("BEFORE") @map("evidence_type") @db.VarChar(30)
  capturedAt   DateTime @map("captured_at")

  auditItem AuditItem @relation(fields: [auditItemId], references: [id], onDelete: Cascade, onUpdate: NoAction)

  @@index([auditItemId])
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
  createdAt        DateTime  @default(now()) @map("created_at")

  auditItem   AuditItem @relation(fields: [auditItemId], references: [id], onDelete: Cascade, onUpdate: NoAction)
  responsible User      @relation("ActionPlanResponsible", fields: [responsibleId], references: [id], onDelete: NoAction, onUpdate: NoAction)
  completedBy User?     @relation("ActionPlanCompletedBy", fields: [completedById], references: [id], onDelete: NoAction, onUpdate: NoAction)

  @@index([responsibleId, status, dueDate])
  @@map("action_plans")
}
```