# PRD 04 — Gestão e Baixa de Planos de Ação Corretiva (5W2H)

**Status:** Aprovado para implementação (MVP — Fase 1)  
**Origem:** [`docs/spec.md`](../spec.md) (RF03, US05, US06)  
**Roadmap:** Fase 4 (Planos de Ação e Fluxo de Baixa) — Sprint 2  
**Apps impactados:** `packages/shared`, `apps/api`, `apps/web`

---

## 1. Contexto e Objetivo

Uma auditoria 5S só gera melhoria contínua quando cada desvio encontrado vira uma ação rastreável com dono e prazo. Este PRD cobre o ciclo de vida completo dos **Planos de Ação Corretiva**, desde a abertura obrigatória no momento da marcação de uma Não Conformidade (`NC`) até a comprovação fotográfica de conclusão ("Depois") pelo Líder de Área e eventual verificação/reabertura pela Coordenação de Qualidade.

---

## 2. Escopo

### Dentro do escopo (MVP)

- Abertura obrigatória de 1 Plano de Ação simplificado (5W2H essencial) para cada item marcado como `NC` na auditoria.
- Listagem e filtros de planos de ação por **status** (`PENDING`, `IN_PROGRESS`, `OVERDUE`, `COMPLETED`), **unidade**, **área**, **responsável**, **senso** e **período/prazo**.
- Visualização detalhada do plano contendo critério violado, descrição da NC, ação corretiva, responsável, prazo, fotos de evidência "Antes" (`BEFORE`) e histórico de transições.
- Atualização de andamento (`PENDING` $\rightarrow$ `IN_PROGRESS`) e **baixa/conclusão** (`COMPLETED`) pelo Responsável ou Líder de Área mediante **foto de comprovação "Depois" (`AFTER`) obrigatória** e observação opcional.
- Possibilidade de **reabertura** de plano concluído pelo `ADMIN` (Coordenador de Qualidade) com justificativa obrigatória, caso a verificação visual da foto "Depois" reprove a correção.

### Fora do escopo (MVP)

- Fluxo de aprovação orçamentária ou requisição de compras para ações corretivas.
- Envio de notificações push/e-mail/WhatsApp automáticas de cobrança de prazo (pode ser adicionado como evolução futura sem quebrar o modelo).
- Múltiplos planos de ação independentes para o mesmo item `NC` de uma mesma auditoria (relação `1:1` entre `AuditItem` NC e `ActionPlan`).

---

## 3. Regras de Negócio Detalhadas

### RN01 — Abertura Obrigatória na NC (Campos Mínimos 5W2H)

Ao marcar um item do checklist como `NC`, o auditor deve preencher obrigatoriamente:

| Campo              | Coluna Prisma       | Validação                                                                  |
| ------------------ | ------------------- | -------------------------------------------------------------------------- |
| Descrição da NC    | `ncDescription`     | Obrigatório, mínimo 10 caracteres (o quê foi encontrado de errado)         |
| Ação Corretiva     | `correctiveAction`  | Obrigatório, mínimo 10 caracteres (o quê/como será corrigido)              |
| Responsável (Quem) | `responsibleId`     | Obrigatório; usuário ativo (`AREA_LEADER` ou `ADMIN` ou usuário da unidade). Padrão pré-sugerido: `area.leaderId`, se existir |
| Prazo (Quando)     | `dueDate`           | Obrigatório; data no formato `YYYY-MM-DD`, obrigatoriamente $\ge$ data da auditoria (`auditedAt` no fuso da planta) |

- Sem todos os campos válidos preenchidos, o item `NC` permanece incompleto e a finalização da auditoria fica bloqueada (tanto no frontend quanto na API).

### RN02 — Cálculo e Exibição de Status (`OVERDUE`)

Os status do ciclo de vida de um plano de ação são:

- `PENDING`: recém-aberto, ainda não iniciado e dentro do prazo (`dueDate >= hoje`).
- `IN_PROGRESS`: em execução pelo responsável e dentro do prazo (`dueDate >= hoje`).
- `OVERDUE`: **atrasado** — qualquer plano que não esteja `COMPLETED` cujo `dueDate < hoje` (data local da planta, `America/Fortaleza`).
- `COMPLETED`: concluído com foto de comprovação `AFTER` anexada.

> **Decisão técnica:** `OVERDUE` é **derivado dinamicamente** nas consultas da API (evitando dependência frágil de cron job para manter o status correto na virada da meia-noite), além de poder ser persistido/sincronizado se necessário. Um plano `PENDING` ou `IN_PROGRESS` vencido aparece com status efetivo `OVERDUE` e destaque visual imediato.

### RN03 — Fluxo de Baixa (Conclusão) e Foto "Depois" Obrigatória

- Podem alterar o status para `IN_PROGRESS` ou concluir (`COMPLETED`):
  - o usuário definido em `responsibleId`;
  - o líder atual da área da auditoria (`area.leaderId`);
  - qualquer usuário `ADMIN`.
- Para concluir o plano (`COMPLETED`), é **obrigatório**:
  1. Anexar ao menos **1 foto** de evidência do tipo `AFTER` (armazenada no Azure Blob Storage, com compressão client-side e suporte a câmera ou galeria, até 3 fotos).
  2. Registrar `completedAt` (timestamp servidor), `completedById` (usuário autenticado) e opcionalmente `completionNotes` (observação de fechamento).
- Após a baixa, a tela de detalhes exibe comparação lado a lado: **Antes (`BEFORE`) vs. Depois (`AFTER`)**.

### RN04 — Reabertura pela Coordenação de Qualidade

- Caso o Coordenador de Qualidade (`ADMIN`) identifique, pela foto `AFTER` ou em vistoria, que a correção foi insuficiente, ele pode **Reabrir** o plano:
  - Exige motivo/justificativa obrigatória (`reopenReason`, mínimo 10 caracteres) e opção de definir novo prazo (`dueDate >= hoje`) ou manter o original.
  - O plano retorna ao status `IN_PROGRESS` (ou `OVERDUE` se o prazo estiver vencido), limpa `completedAt`/`completedById` do estado atual e preserva **todo o histórico** da conclusão anterior, fotos anteriores e motivo da reabertura na tabela `action_plan_events`.

### RN05 — Escopo de Visibilidade (RBAC)

- `ADMIN` e `EXECUTIVE`: visualizam todos os planos (com filtro por unidade/área). `EXECUTIVE` apenas leitura.
- `AREA_LEADER`: visualiza por padrão os planos atribuídos a si ou às áreas que lidera, podendo dar andamento e concluir.
- `AUDITOR`: visualiza os planos oriundos de auditorias que realizou (somente leitura, salvo se também for o `responsibleId`).

---

## 4. User Stories

### US05 — Abertura Obrigatória de Plano de Ação Corretiva

- **Como** Auditor de Qualidade,
- **quero** registrar a descrição da NC, a ação corretiva, o responsável e o prazo diretamente no item marcado como *NC*,
- **para** que toda não conformidade já saia da auditoria com tratamento atribuído.

**Critérios de Aceite:**

1. Ao marcar um item como `NC`, o formulário de Plano de Ação é exibido diretamente no item com o líder da área pré-selecionado como responsável padrão (quando houver).
2. O campo Prazo impede seleção de datas anteriores à data da auditoria e valida novamente na API.
3. Não é possível concluir a auditoria com qualquer campo obrigatório vazio ou abaixo do tamanho mínimo.
4. O preenchimento funciona integralmente offline (usando a lista de usuários ativos em cache) e é sincronizado junto com a auditoria (PRD 05).

**Cenários de borda:**

- Área sem `leaderId` definido → campo Responsável inicia vazio e obriga o auditor a selecionar um usuário ativo da lista.
- Prazo igual à data de hoje (ação imediata no mesmo dia) → permitido (`dueDate >= data da auditoria`).

---

### US06 — Acompanhamento e Baixa de Planos de Ação

- **Como** Líder/Responsável de Área,
- **quero** visualizar as NCs atribuídas à minha área com foto, prazo e status, e registrar a conclusão da ação corretiva com foto de comprovação,
- **para** manter o cronograma de adequação em dia e comprovar visualmente a correção.

**Critérios de Aceite:**

1. A tela "Planos de Ação" exibe contadores rápidos por status (`Pendentes`, `Em andamento`, `Atrasados`, `Concluídos`) e permite filtrar por status, área, responsável e busca textual.
2. Planos vencidos (`OVERDUE`) são destacados visualmente (badge vermelho + indicação de "Atrasado há X dias") e podem ser ordenados pelos mais urgentes primeiro.
3. Ao abrir um plano, o líder vê os dados completos da NC, o critério 5S violado, as fotos "Antes" (`BEFORE`) e pode marcar "Iniciar execução" (`IN_PROGRESS`) ou "Concluir ação" (`COMPLETED`).
4. Ao clicar em "Concluir ação", o sistema exige o anexo de pelo menos 1 foto "Depois" (`AFTER`) e permite adicionar uma observação opcional.
5. Após concluir, a data/hora, o responsável pela baixa e o comparativo "Antes vs. Depois" ficam visíveis no detalhe do plano.
6. Um usuário `ADMIN` visualiza o botão "Reabrir plano" em planos concluídos, exigindo justificativa obrigatória e registrando o evento na linha do tempo do plano.

**Cenários de borda:**

- Tentar concluir um plano sem anexar foto `AFTER` → bloqueado no formulário e rejeitado pela API com `400 Bad Request`.
- Líder tentando baixar um plano de outra área na qual não é responsável → API retorna `403 Forbidden`.

---

## 5. Requisitos Não Funcionais

- **Auditabilidade:** todas as transições de status (`CREATED`, `STARTED`, `COMPLETED`, `REOPENED`) são imutáveis na linha do tempo (`action_plan_events`) com autor e timestamp.
- **Usabilidade:** telas de acompanhamento e baixa otimizadas tanto para smartphone (líder no chão de fábrica tirando a foto "Depois") quanto para desktop (coordenação acompanhando pendências).

---

## 6. Referências Técnicas

- Fluxo de upload `AFTER` e serviço de planos: [`apps/api/docs/architecture.md`](../../apps/api/docs/architecture.md)
- Tabelas `action_plans`, `action_plan_events` e `evidences`: [`apps/api/docs/database.md`](../../apps/api/docs/database.md)
- Endpoints de planos de ação: [`apps/api/docs/api-contracts.md`](../../apps/api/docs/api-contracts.md)
- Feature `action-plans` no frontend: [`apps/web/docs/architecture.md`](../../apps/web/docs/architecture.md)
