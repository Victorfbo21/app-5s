# PRD 02 — Execução de Auditoria 5S e Evidências Fotográficas

**Status:** Aprovado para implementação (MVP — Fase 1)  
**Origem:** [`docs/spec.md`](../spec.md) (RF01, RF02, RF03, US01, US02, US04)  
**Roadmap:** Fase 3 (Execução do Checklist e Evidências) — Sprint 2  
**Apps impactados:** `packages/shared`, `apps/api`, `apps/web`

---

## 1. Contexto e Objetivo

No chão de fábrica da Yplastic, as auditorias 5S acontecem em pé, caminhando por setores produtivos, almoxarifados, manutenção e áreas administrativas. O fluxo de coleta precisa ser **rápido, tátil (mobile-first), padronizado e à prova de omissões**, garantindo que:

1. Todo item do checklist oficial seja avaliado com critério claro (guia rápido embutido).
2. Nenhuma **Não Conformidade (NC)** avance ou seja finalizada sem **evidência fotográfica capturada no ato** e sem abertura do respectivo plano de ação (PRD 04).

---

## 2. Escopo

### Dentro do escopo (MVP)

- Abertura de nova auditoria selecionando **Unidade** e **Área/Setor** ativos, com preenchimento automático de **Auditor** e **Data/Hora**.
- Execução interativa do checklist agrupado pelos **5 Sensos** (`1S` a `5S`) com barra de progresso geral e por senso.
- Botões táteis de avaliação por critério: `CONFORME`, `PARCIAL`, `NC` (Não Conforme) e `NA` (Não Aplicável).
- Guia rápido de avaliação (`evaluationGuide`) expansível/modal em cada critério e indicador visual para critérios críticos (`isCritical`).
- Captura nativa de foto pela câmera do dispositivo ao marcar `NC`, com compressão client-side (WebP/JPEG), pré-visualização, substituição e suporte a múltiplas fotos por item (mínimo 1 obrigatória).
- Upload seguro de evidências para o **Azure Blob Storage** (ou armazenamento local temporário quando offline — ver PRD 05).
- Retomada de auditoria em rascunho (`DRAFT`) e bloqueio de finalização se houver itens sem resposta ou NCs sem foto/plano de ação.

### Fora do escopo (MVP)

- Gravação de vídeo ou áudio como evidência.
- Marcação/desenho (anotação gráfica) sobre a foto capturada.
- Agendamento/calendário obrigatório de auditorias (o auditor inicia sob demanda).

---

## 3. Regras de Negócio Detalhadas

### RN01 — Contexto Inicial da Auditoria

- Apenas **Unidades ativas** e **Áreas ativas** vinculadas à unidade selecionada podem ser escolhidas.
- Se o auditor estiver vinculado a uma unidade padrão (`user.unitId`), ela já vem pré-selecionada (podendo ser alterada caso tenha permissão multi-unidade).
- `auditorId` é preenchido automaticamente a partir do usuário autenticado e não é editável pelo auditor.
- `auditedAt` é preenchido automaticamente com a data/hora atual do dispositivo no início da auditoria (armazenada em ISO 8601 UTC).
- Cada auditoria recebe um `clientOfflineId` (UUID v4 gerado no cliente no momento da criação) para garantir idempotência de ponta a ponta (tanto online quanto offline).

### RN02 — Snapshot do Checklist e Completude

- Ao iniciar uma auditoria, o checklist carrega todos os critérios com `active = true`, ordenados por `sense.id` e `criterion.displayOrder`.
- Todos os critérios carregados na auditoria devem possuir uma avaliação (`CONFORME`, `PARCIAL`, `NC` ou `NA`) antes da finalização.
- **Regra de guarda para `N.A.`:** não é permitido finalizar uma auditoria em que **100% dos critérios de todos os sensos** tenham sido marcados como `NA` (exige ao menos 1 critério aplicável para cálculo válido).
- Campo `notes` (observação livre) é opcional para `CONFORME`, `PARCIAL` e `NA`, e complementa a evidência quando o auditor desejar registrar detalhes adicionais.

### RN03 — Trava de Evidência Fotográfica na NC

- Sempre que um item for marcado como `NC`:
  - O item entra em estado pendente de evidência e plano de ação até que possua **pelo menos 1 foto** do tipo `BEFORE` e um **Plano de Ação válido** (PRD 04).
  - A interface oferece acionamento direto da câmera traseira nativa (`<input type="file" accept="image/*" capture="environment">`).
  - É permitido anexar até **3 fotos** por NC (para ângulos diferentes do mesmo desvio), visualizar em tela cheia, remover ou substituir antes da finalização da auditoria.
- **Compressão e limites de imagem:**
  - Antes do armazenamento/upload, o frontend redimensiona a foto para no máximo `1600px` no maior lado e comprime em `WebP` (fallback `JPEG`, qualidade ~`0.78`), visando arquivos de `150 KB` a `400 KB`.
  - A API impõe limite rígido de tamanho por arquivo (`5 MB`) e validação de MIME type (`image/jpeg`, `image/png`, `image/webp`).
- **Mudança de avaliação:** se o auditor marcar `NC`, tirar foto/preencher plano e depois alterar o item para `CONFORME`, `PARCIAL` ou `NA`, o sistema solicita confirmação informando que a evidência e o plano vinculados àquele item serão descartados.

### RN04 — Armazenamento Seguro de Evidências (Azure Blob Storage)

- As fotos são armazenadas em container **privado** no Azure Blob Storage, organizadas por prefixo lógico: `units/{unitId}/audits/{auditId}/items/{auditItemId}/{evidenceId}.{ext}`.
- O acesso para visualização no app/dashboard ocorre via URL temporária assinada (SAS URL de curta duração gerada pela API após checagem RBAC) ou endpoint autenticado de mídia.
- Nenhuma URL pública irrestrita de evidência industrial é exposta.

### RN05 — Finalização e Imutabilidade da Auditoria

- Ao clicar em **Finalizar Auditoria**, o sistema executa validação dupla (frontend e backend):
  1. Todos os critérios possuem avaliação.
  2. Existe ao menos 1 critério aplicável (não-`NA`).
  3. Todo item `NC` possui $\ge 1$ evidência `BEFORE` efetivamente enviada/persistida e 1 Plano de Ação completo.
- Após finalizada e sincronizada (`SYNCED`), a auditoria torna-se **imutável** (não pode ter notas, respostas ou fotos alteradas), preservando integridade auditável.

---

## 4. User Stories

### US01 — Iniciar Nova Auditoria

- **Como** Auditor de Qualidade,
- **quero** selecionar a unidade, a área/setor e confirmar a data/hora ao iniciar uma inspeção,
- **para** registrar corretamente o contexto da auditoria sem perda de tempo.

**Critérios de Aceite:**

1. A tela "Nova Auditoria" lista apenas unidades ativas e, após a escolha da unidade, apenas áreas ativas pertencentes a ela (exibindo também o nome do líder da área).
2. O campo Auditor exibe automaticamente o nome do usuário logado (somente leitura) e a Data/Hora atual.
3. Ao confirmar, a auditoria é criada em estado `DRAFT` com `clientOfflineId` único e o usuário é levado imediatamente ao primeiro Senso (`1S`).
4. Caso já exista um rascunho em andamento para a mesma área no dispositivo, o sistema avisa e oferece continuar o rascunho existente ou iniciar uma nova auditoria.

**Cenários de borda:**

- Unidade sem áreas ativas cadastradas → exibe estado vazio orientando o cadastro pelo Admin e desabilita o botão de início.

---

### US02 — Preencher Checklist dos 5 Sensos

- **Como** Auditor de Qualidade,
- **quero** avaliar cada critério dividido pelos 5 Sensos utilizando botões táteis (*Conforme*, *Parcial*, *Não Conforme* e *Não Aplicável*) e consultar um guia rápido,
- **para** realizar a inspeção no chão de fábrica com agilidade e padrão técnico.

**Critérios de Aceite:**

1. Os itens são agrupados por abas/etapas de Senso (`1S` a `5S`), com contador de progresso por senso (ex.: `5/7`) e progresso global (ex.: `18/34`).
2. Cada critério exibe código, descrição, badge visual caso seja **Critério Crítico**, botão de acesso ao **Guia Rápido** (`evaluationGuide`) e 4 botões táteis grandes (mínimo `44×44px`) para `Conforme`, `Parcial`, `NC` e `N.A.`.
3. A resposta selecionada é salva automaticamente no rascunho local imediatamente após o toque.
4. Na revisão final antes de concluir, o sistema lista eventuais itens sem resposta ou NCs incompletas com atalho direto para o item pendente.
5. O botão "Finalizar Auditoria" só é habilitado/permitido quando 100% dos itens estiverem respondidos e todas as travas de NC estiverem satisfeitas.

**Cenários de borda:**

- Critério sem `evaluationGuide` preenchido → botão de guia não aparece (evita modal vazio).
- Todos os itens marcados como `N.A.` → sistema bloqueia finalização informando que ao menos um critério precisa ser aplicável.

---

### US04 — Trava de Foto Obrigatória na Não Conformidade

- **Como** Auditor de Qualidade,
- **quero** que o aplicativo acione a câmera e exija o anexo de pelo menos uma foto sempre que eu marcar um item como *NC*,
- **para** garantir evidência visual incontestável de cada desvio.

**Critérios de Aceite:**

1. Ao selecionar `NC`, o card/gaveta da NC é expandido automaticamente destacando a seção obrigatória de **Evidência Fotográfica** com botão "Tirar Foto" que aciona a câmera nativa do dispositivo.
2. Após a captura, a imagem é comprimida no navegador, exibida em miniatura (com opção de ampliar, adicionar mais fotos até 3 ou substituir/remover) e associada ao item com timestamp `capturedAt`.
3. O item exibe selo visual de pendência ("Falta foto" / "Falta plano de ação") enquanto os requisitos obrigatórios não forem preenchidos.
4. Tanto o frontend quanto a API bloqueiam a finalização da auditoria se qualquer item `NC` estiver sem pelo menos 1 foto `BEFORE`.

**Cenários de borda:**

- Usuário nega permissão da câmera no navegador → exibe alerta acessível explicando como liberar a permissão ou selecionar captura pelo seletor nativo do sistema operacional.
- Foto original muito grande (ex.: 12 MB em celular moderno) → compressão automática reduz para $< 500\text{ KB}$ antes de persistir/enviar.

---

## 5. Requisitos Não Funcionais

- **Ergonomia mobile-first:** alvos de toque $\ge 44\text{px}$, uso confortável com uma mão, alto contraste sob iluminação industrial (tema claro com tokens da marca).
- **Performance:** troca entre sensos e registro de resposta em $< 100\text{ms}$ (persistência otimista/local).
- **Acessibilidade:** grupos de opções com semântica `radiogroup`/`radio` ou botões com `aria-pressed`, alertas de validação com `role="alert"`.

---

## 6. Referências Técnicas

- Armazenamento Azure Blob e upload de evidências: [`apps/api/docs/architecture.md`](../../apps/api/docs/architecture.md)
- Tabelas `audits`, `audit_items` e `evidences`: [`apps/api/docs/database.md`](../../apps/api/docs/database.md)
- Endpoints de auditoria e upload: [`apps/api/docs/api-contracts.md`](../../apps/api/docs/api-contracts.md)
- Compressão de imagem e captura no cliente: [`apps/web/docs/architecture.md`](../../apps/web/docs/architecture.md)
