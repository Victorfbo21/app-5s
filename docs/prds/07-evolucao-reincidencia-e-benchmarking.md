# PRD 07 — Evolução do Produto: Reincidência de NCs e Benchmarking Multi-Unidades (Fase 2)

**Status:** Planejado para Fase 2 (Pós-MVP / Go-Live Yplastic)  
**Origem:** [`docs/spec.md`](../spec.md) (RF07, RF08, US12, US13)  
**Roadmap:** Fase 7 (Evolução Corporativa) — Sprint 4  
**Apps impactados:** `packages/shared`, `apps/api`, `apps/web`

---

## 1. Contexto e Objetivo

Após a estabilização do MVP na planta piloto da Yplastic, a plataforma evolui de um sistema de digitalização de auditorias para uma **ferramenta de inteligência de Qualidade corporativa** para todo o Grupo Telles (ex.: Yplastic, Santelisa, Naturágua).

Este PRD especifica duas capacidades estratégicas já preparadas na modelagem de dados desde o dia 1 (`AuditItem.isRecurrent`, `AuditItem.previousNcItemId` e arquitetura multi-unidade `Unit`):

1. **Detecção automática de Reincidência de Não Conformidades** — expor desvios crônicos que voltam a ocorrer mesmo após planos de ação anteriores.
2. **Comparativo Multi-Unidades (Benchmarking Corporativo)** — permitir à diretoria comparar plantas lado a lado em nota, sensos, reincidência e SLA.

---

## 2. Escopo

### Dentro do escopo (Fase 2)

- Detecção automática de NC reincidente no backend (durante a finalização/sincronização) e alerta preventivo no app durante o preenchimento do checklist (com base no histórico em cache da área).
- Encadeamento cronológico de ocorrências (`previousNcItemId`) formando uma linha do tempo completa de quantas vezes consecutivas ou acumuladas aquele critério falhou naquela área.
- Tag visual destacada **"NC Reincidente (Nx)"** no checklist, no detalhe da auditoria, no plano de ação e no dashboard.
- Painel executivo de **Benchmarking Multi-Unidades** com filtro de seleção múltipla de unidades (`unitIds[]`), comparando lado a lado: Média Geral, Desempenho por Senso, Taxa de Reincidência, SLA de Planos de Ação e Ranking Unificado vs. por Planta.
- Exportação comparativa corporativa (Excel e PDF).

### Fora do escopo (Fase 2)

- Penalização automática adicional na nota por reincidência (no primeiro momento, a reincidência é um **indicador de agravamento visual e gerencial**; eventual impacto na Trava de Excelência pode ser habilitado posteriormente por parâmetro).
- Integração com módulos de manutenção (PCM) ou ERP externo.

---

## 3. Regras de Negócio Detalhadas

### RN01 — Critério de Definição de Reincidência

Ao finalizar/sincronizar uma auditoria $A$ da área $X$, para cada item $i$ avaliado como `NC` no critério $C$:

1. A API busca a auditoria `SYNCED` imediatamente anterior $A_{\text{prev}}$ da **mesma área $X$** com `auditedAt < A.auditedAt` (excluindo a própria auditoria).
2. Verifica o item correspondente ao mesmo critério $C$ em $A_{\text{prev}}$:
   - Se em $A_{\text{prev}}$ o item também foi `NC`:
     - Marca `i.isRecurrent = true`;
     - Vincula `i.previousNcItemId = itemPrev.id`;
     - Calcula a sequência consecutiva (`recurrenceStreak`, ex.: 2ª vez seguida, 3ª vez seguida).
   - Se em $A_{\text{prev}}$ o item foi `NA`, o algoritmo pode opcionalmente olhar a última auditoria em que o critério foi aplicável (regra padrão: olhar a **última auditoria imediatamente anterior** da área; se o critério foi `NA`, não conta como quebra nem como confirmação — olhar a última avaliação aplicável dentro de uma janela configurável, padrão últimos 180 dias).
3. Caso o item na auditoria anterior tenha sido `CONFORME` ou `PARCIAL`, `isRecurrent = false` e `previousNcItemId = null`.
4. **Restrição de integridade do banco:** como `previousNcItemId` possui índice único filtrado no SQL Server (`WHERE [previous_nc_item_id] IS NOT NULL`, garantindo cadeia ligada 1:1 mesmo com múltiplos registros `NULL`), apenas a próxima auditoria cronologicamente posterior aponta para a anterior. Se uma auditoria atrasada offline for sincronizada fora de ordem cronológica, o serviço recalcula o encadeamento daquele critério naquela área em transação para manter a cadeia cronológica consistente.

### RN02 — Alerta Antecipado durante a Auditoria (Online e Offline)

- O bundle de catálogo/contexto sincronizado para o dispositivo (`GET /api/v1/sync/catalog`) passa a incluir, para cada área ativa, a lista leve de `criterionId` que foram `NC` na última auditoria daquela área (com data e resumo curto).
- Durante a inspeção no chão de fábrica, ao abrir um critério que teve NC na auditoria anterior, o auditor já vê um aviso informativo **"NC na auditoria anterior (DD/MM/AAAA)"** para verificar se a ação corretiva realmente se sustentou. Se marcar `NC` novamente, o app exibe a tag **"NC Reincidente"** de imediato.

### RN03 — Indicadores do Benchmarking Corporativo

- **Acesso:** habilitado para `EXECUTIVE` e `ADMIN` (usuários com escopo corporativo multi-unidade).
- **Métricas comparativas por Unidade no período selecionado:**
  - Média Geral da unidade (modo `LATEST` por área ou `AVERAGE` das auditorias);
  - Nota média por Senso (`1S` a `5S`) lado a lado;
  - % de Áreas em Excelência;
  - **Taxa de Reincidência:** $(\text{Total de itens NC reincidentes} \div \text{Total de itens NC}) \times 100$;
  - **SLA de Planos de Ação:** % de planos concluídos dentro do prazo + quantidade de planos vencidos (`OVERDUE`);
  - Evolução temporal comparada (gráfico de linhas multi-séries, uma linha por unidade).
- **Ranking Corporativo:** alternância entre "Ranking Consolidado de Todas as Áreas do Grupo" (exibindo coluna da Unidade) e "Ranking entre Unidades".

---

## 4. User Stories

### US12 — Alerta e Histórico de Reincidência de NC

- **Como** Auditor / Coordenador de Qualidade,
- **quero** que o sistema identifique e sinalize automaticamente quando uma NC ocorrer no mesmo critério da auditoria anterior naquela área,
- **para** atuar na causa raiz de problemas recorrentes.

**Critérios de Aceite:**

1. Ao sincronizar/finalizar uma auditoria, a API identifica automaticamente todas as NCs reincidentes, grava `isRecurrent = true` e vincula `previousNcItemId`.
2. Durante a auditoria (inclusive offline), critérios que falharam na última inspeção da área exibem indicador preventivo; se marcados como `NC`, recebem imediatamente o selo **"NC Reincidente"**.
3. No detalhe da auditoria, nos Planos de Ação e no Dashboard, NCs reincidentes aparecem destacadas com badge **"Reincidente (2ª vez / 3ª vez...)"** e botão para abrir a linha do tempo com datas, fotos e planos de ação das ocorrências anteriores.
4. O Dashboard exibe um indicador de **Taxa de Reincidência** e filtro para listar apenas planos de ação oriundos de NCs reincidentes.

**Cenários de borda:**

- Auditoria offline sincronizada fora de ordem cronológica (ex.: auditoria de segunda sincronizada depois da auditoria de quarta) → o serviço reorganiza os ponteiros `previousNcItemId` na ordem real de `auditedAt` sem violação do índice único filtrado.
- Critério avaliado pela primeira vez naquela área → `isRecurrent = false`.

---

### US13 — Comparativo de Desempenho entre Unidades (Benchmarking Corporativo)

- **Como** Diretor Executivo / Corporativo,
- **quero** comparar lado a lado notas médias, desempenho por senso, reincidência e SLA de planos entre diferentes unidades do grupo,
- **para** promover benchmarking interno e direcionar esforços corporativos.

**Critérios de Aceite:**

1. A tela "Benchmarking Corporativo" permite selecionar 2 ou mais unidades ativas (ou "Todas as unidades") e definir o período de análise.
2. Exibe tabela comparativa lado a lado por unidade: Média Geral, % Áreas Excelentes, Taxa de Reincidência, SLA de Planos de Ação, Planos Atrasados e Total de Auditorias.
3. Exibe gráfico comparativo de desempenho médio por Senso (`1S` a `5S`) entre as unidades selecionadas e gráfico de evolução mensal com uma série por unidade.
4. Permite alternar o Ranking entre "Ranking entre Unidades" e "Ranking Unificado de Áreas" com identificação visual da unidade.
5. Permite exportar o comparativo corporativo em Excel (`.xlsx`) e PDF.

**Cenários de borda:**

- Usuário sem perfil corporativo (`AUDITOR` ou `AREA_LEADER` restrito a 1 unidade) → rota protegida retorna `403 Forbidden` na API e menu não é exibido.
- Apenas 1 unidade cadastrada/ativa → tela exibe estado informativo permitindo visualizar os indicadores da unidade única e explicando que novas unidades aparecerão no comparativo ao serem cadastradas.

---

## 5. Requisitos Não Funcionais

- **Compatibilidade retroativa:** a ativação da Fase 2 não exige migração destrutiva do banco, pois os campos `isRecurrent`, `previousNcItemId` e `unitId` já existem desde o schema inicial do MVP.
- **Performance:** cálculo de reincidência protegido por índice composto `(criterion_id, is_recurrent)` e `(unit_id, area_id, audited_at)`.

---

## 6. Referências Técnicas

- Algoritmo de encadeamento de reincidência e consultas multi-unidade: [`apps/api/docs/architecture.md`](../../apps/api/docs/architecture.md)
- Schema e índices de `audit_items` e `units`: [`apps/api/docs/database.md`](../../apps/api/docs/database.md)
- Endpoints de reincidência e benchmarking: [`apps/api/docs/api-contracts.md`](../../apps/api/docs/api-contracts.md)
- Feature `benchmarking` no frontend: [`apps/web/docs/architecture.md`](../../apps/web/docs/architecture.md)
