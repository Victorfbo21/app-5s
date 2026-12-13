# PRD 06 — Dashboard Consolidado, Ranking de Áreas e Exportação

**Status:** Aprovado para implementação (MVP — Fase 1)  
**Origem:** [`docs/spec.md`](../spec.md) (RF06, US10, US11)  
**Roadmap:** Fase 5 (Dashboard, Ranking e Exportação) — Sprint 2  
**Apps impactados:** `packages/shared`, `apps/api`, `apps/web`

---

## 1. Contexto e Objetivo

Após a digitalização das auditorias e planos de ação, o valor gerencial imediato para a Coordenação de Qualidade e Diretoria da Yplastic é **visibilidade em tempo real**, eliminando horas de consolidação manual de planilhas no fim do mês.

Este PRD define o **Ranking Automático das Áreas**, o **Dashboard Consolidado de Indicadores (KPIs)** e a **Exportação de Relatórios (Excel e PDF)**, atualizados automaticamente a cada auditoria sincronizada.

---

## 2. Escopo

### Dentro do escopo (MVP)

- **Ranking de Áreas** ordenado da maior para a menor nota, consolidado por padrão pela **última auditoria concluída de cada área no período**, com opção de alternar para **média do período**.
- Exibição de variação (delta positivo/negativo) em relação à auditoria imediatamente anterior da área e alerta visual explícito quando houve **rebaixamento pela Trava de Excelência** (com tooltip/detalhe do motivo).
- **Dashboard de KPIs** com cards consolidados: Média Geral, Total de Auditorias no período, Áreas em Excelência (% e contagem), Planos de Ação Pendentes/Atrasados e Taxa de Conclusão no Prazo (SLA).
- Gráficos interativos: **Desempenho Médio por Senso (1S a 5S)**, **Distribuição por Classificação** e **Evolução Histórica da Média Geral** ao longo dos meses.
- Lista rápida de **Planos de Ação Críticos / Atrasados** e **Últimas Auditorias Sincronizadas** com link direto para o relatório detalhado.
- **Filtros combináveis:** Período (mês atual, últimos 30/90 dias, trimestre, intervalo customizado), Unidade, Área e Tipo de Departamento.
- **Exportação:**
  - **Excel (`.xlsx`)** gerado na API com abas estruturadas (Resumo/Ranking, Auditorias, Notas por Senso e Planos de Ação).
  - **PDF** gerado na API (relatório executivo formatado com KPIs, ranking e lista de NCs pendentes) + layout de impressão limpa no navegador para detalhe de auditoria individual.

### Fora do escopo (MVP)

- Comparativo lado a lado multi-unidades / benchmarking corporativo avançado (coberto no PRD 07 — Fase 2).
- Alertas de reincidência no dashboard (coberto no PRD 07 — Fase 2).
- Envio automático agendado de relatórios por e-mail.

---

## 3. Regras de Negócio Detalhadas

### RN01 — Consolidação do Ranking de Áreas

- **Modo padrão (`LATEST` — Última auditoria do período):**
  - Para cada área ativa que possua pelo menos uma auditoria `SYNCED` dentro do período filtrado, considera-se a auditoria com maior `auditedAt`.
  - Áreas ativas sem auditoria no período aparecem em seção separada "Áreas sem auditoria no período" (não distorcem a média nem ocupam posição fictícia no ranking).
- **Modo alternativo (`AVERAGE` — Média do período):**
  - Calcula a média aritmética de `totalScore` das auditorias `SYNCED` daquela área no período e exibe a quantidade de auditorias consideradas (ex.: `3 auditorias`).
- **Critérios de desempate no Ranking:**
  1. Maior `totalScore`;
  2. Ausência de rebaixamento pela Trava de Excelência (`excellenceDowngraded = false` fica acima de `true`);
  3. Menor quantidade de NCs na auditoria (ou no período);
  4. Ordem alfabética do nome da área.
- **Delta de evolução:** no modo `LATEST`, compara a nota exibida com a auditoria `SYNCED` imediatamente anterior da mesma área (mesmo que anterior ao início do período filtrado), exibindo ex.: `+4,2 pts`, `-1,5 pts` ou `—` (primeira auditoria).

### RN02 — Definição dos KPIs do Dashboard

Todos os KPIs respeitam os filtros ativos (período, unidade, área, tipo de departamento) e consideram apenas auditorias com status `SYNCED`:

| KPI                        | Definição                                                                                       |
| -------------------------- | ----------------------------------------------------------------------------------------------- |
| Média Geral                | Média das notas no recorte (alinhada ao modo `LATEST` por área ou média de todas as auditorias) |
| Total de Auditorias        | Quantidade de auditorias `SYNCED` no período                                                    |
| Áreas em Excelência        | Contagem e % de áreas cuja classificação vigente no período é `EXCELENCIA` (sem trava acionada) |
| Desempenho por Senso       | Média de `audit_sense_scores.score` por senso (`1S` a `5S`), ignorando registros com `score = null` |
| Planos Pendentes/Atrasados | Contagem de `action_plans` abertos (`PENDING` + `IN_PROGRESS`), destacando quantos estão `OVERDUE` |
| SLA de Resolução           | % de planos concluídos no período cuja `completedAt <= dueDate` (fim do dia local)              |

### RN03 — Atualização Imediata

- Todas as consultas de ranking e dashboard leem diretamente dos dados consolidados no PostgreSQL (com índices compostos em `(unit_id, area_id, audited_at)` e `(status, due_date)`), garantindo reflexo imediato assim que `POST /api/v1/audits/sync` ou a baixa de um plano de ação for concluída.

### RN04 — Permissões e Exportação

- **Visualização de Dashboard e Ranking:** liberada para todos os 4 perfis (`AUDITOR`, `AREA_LEADER`, `EXECUTIVE`, `ADMIN`) para fomentar cultura de transparência e gestão à vista na planta.
- **Exportação Excel/PDF:** disponível para `ADMIN`, `EXECUTIVE` e `AREA_LEADER` (para `AREA_LEADER`, restrita às suas áreas ou à sua unidade conforme filtro).
- Os arquivos exportados trazem no cabeçalho os filtros aplicados, data/hora de geração e autor da exportação.

---

## 4. User Stories

### US10 — Ranking Automático das Áreas

- **Como** Gestor / Diretor / Coordenador de Qualidade,
- **quero** visualizar um ranking atualizado das áreas ordenadas pela nota com indicação da classificação, evolução e status de trava,
- **para** acompanhar o desempenho competitivo entre setores em tempo real.

**Critérios de Aceite:**

1. O ranking lista áreas ordenadas da maior para a menor nota (seguindo os critérios de desempate da RN01).
2. Cada linha exibe: Posição (`#1`, `#2`, ...), Área, Departamento, Unidade, Nota (0–100), Delta vs. anterior, Badge de Classificação (`Excelência`, `Muito Bom`, `Bom`, `Atenção`) e **ícone/badge de alerta** caso `excellenceDowngraded = true` (exibindo o `downgradeReason` ao clicar/passar o mouse).
3. Permite alternar entre "Última auditoria do período" (padrão) e "Média do período".
4. Clicar em uma área abre o detalhe da auditoria mais recente ou o histórico de auditorias daquela área.
5. Exibe seção colapsável/abaixo listando áreas ativas que ainda não foram auditadas no período selecionado.

**Cenários de borda:**

- Nenhuma auditoria sincronizada no período → exibe estado vazio claro com opção de ajustar o filtro de período.
- Duas áreas com mesma nota (`92,00`), mas uma rebaixada por NC crítica → área sem trava ocupa a posição superior.

---

### US11 — Dashboard Consolidado de Indicadores (KPIs)

- **Como** Coordenador de Qualidade / Diretor,
- **quero** visualizar indicadores consolidados (média geral, total de auditorias, áreas excelentes, planos pendentes/atrasados e gráfico por senso) com filtros e exportação,
- **para** tomar decisões baseadas em dados em tempo real.

**Critérios de Aceite:**

1. Exibe os cards de KPI (Média Geral, Total de Auditorias, Áreas em Excelência, Planos Abertos/Atrasados e SLA de Resolução) atualizados imediatamente após novas auditorias ou baixas de planos.
2. Exibe gráfico de barras/radar com o desempenho médio por Senso (`1S` a `5S`) evidenciando visualmente a linha de corte de Excelência (`80%`).
3. Exibe gráfico de tendência mensal da média geral e tabela resumida de planos de ação atrasados com atalho direto para o plano.
4. Permite filtrar por Período, Unidade, Área e Tipo de Departamento, refletindo todos os filtros nos KPIs, gráficos e no ranking.
5. Disponibiliza botões "Exportar Excel (.xlsx)" e "Exportar PDF" respeitando exatamente os filtros ativos na tela e as regras de permissão RBAC.

**Cenários de borda:**

- Exportação em período sem dados → botão desabilitado ou retorno claro informando que não há registros para exportar no filtro atual.
- Muitos registros no período (ex.: 1 ano inteiro) → consultas agregadas no banco via SQL/Prisma sem carregar todas as linhas em memória no Node.js.

---

## 5. Requisitos Não Funcionais

- **Performance:** resposta dos endpoints de dashboard e ranking em $< 500\text{ms}$ para 1 ano de histórico da planta (índices adequados em PostgreSQL).
- **Identidade visual:** usar os tokens da marca definidos em `apps/web/AGENTS.md` (`primary` #003B8E, `cta` #2CC4E5, `eco` #18A84B para Excelência/sucesso, e tokens semânticos claros para Atenção/Atrasado).
- **Responsividade:** layout fluido em desktop (widescreen para gestão à vista / TV na fábrica), tablet e smartphone.

---

## 6. Referências Técnicas

- Agregações SQL/Prisma e geração de Excel/PDF na API: [`apps/api/docs/architecture.md`](../../apps/api/docs/architecture.md)
- Índices analíticos no banco: [`apps/api/docs/database.md`](../../apps/api/docs/database.md)
- Endpoints de dashboard, ranking e exportação: [`apps/api/docs/api-contracts.md`](../../apps/api/docs/api-contracts.md)
- Features `dashboard` e `ranking` no frontend: [`apps/web/docs/architecture.md`](../../apps/web/docs/architecture.md)
