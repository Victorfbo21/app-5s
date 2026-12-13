# PRD 03 — Motor de Cálculo de Nota e Trava de Excelência

**Status:** Aprovado para implementação (MVP — Fase 1)  
**Origem:** [`docs/spec.md`](../spec.md) (RF04, US07, US08)  
**Roadmap:** Fase 3 (Motor de Pontuação integrado à finalização da auditoria) — Sprint 2  
**Apps impactados:** `packages/shared`, `apps/api`, `apps/web`

---

## 1. Contexto e Objetivo

Uma das principais fontes de retrabalho e contestação no controle legado em planilhas era o cálculo manual da nota 5S, especialmente quando critérios eram marcados como **Não Aplicável (N.A.)** ou quando a regra de **Trava de Excelência** precisava ser conferida manualmente.

Este PRD especifica o motor determinístico de pontuação e classificação, garantindo **100% de fidelidade à regra da Qualidade**, transparência total sobre eventuais rebaixamentos e consistência entre o resumo exibido ao auditor (inclusive offline) e o cálculo oficial gravado na API.

---

## 2. Escopo

### Dentro do escopo (MVP)

- Cálculo de nota individual por Senso (`0.00` a `100.00`), excluindo itens `N.A.` do denominador.
- Cálculo de nota global ponderada (`0.00` a `100.00`) pelos pesos configurados dos 5 Sensos, com **redistribuição proporcional de peso** caso um senso inteiro seja `N.A.`.
- Classificação automática nas 4 faixas parametrizáveis (`EXCELENCIA`, `MUITO_BOM`, `BOM`, `ATENCAO`).
- Aplicação automática da **Trava de Excelência** (nota global, nota mínima por senso e zero NCs críticas), com registro explícito de **todos os motivos de rebaixamento**.
- Persistência das notas por senso (`audit_sense_scores`) e do resultado consolidado na tabela `audits`.
- Tela de resumo imediato pós-auditoria exibindo nota global, gráfico/barras por senso, classificação e eventual alerta de trava acionada.

### Fora do escopo (MVP)

- Pesos diferentes por critério dentro de um mesmo senso (todos os critérios aplicáveis de um senso têm peso igual dentro daquele senso).
- Recálculo retroativo automático de auditorias já concluídas quando o Admin alterar pesos ou faixas no futuro.

---

## 3. Fórmulas e Regras de Negócio Detalhadas

### RN01 — Fatores de Pontuação por Avaliação

Cada item avaliado recebe um `scoreFactor`:

| Avaliação  | `scoreFactor` | Entra no denominador? |
| ---------- | :-----------: | :-------------------: |
| `CONFORME` |    `1.00`     |          Sim          |
| `PARCIAL`  |    `0.50`     |          Sim          |
| `NC`       |    `0.00`     |          Sim          |
| `NA`       |    `null`     |          Não          |

### RN02 — Nota por Senso (Proporcional)

Para cada senso $s \in \{1S, 2S, 3S, 4S, 5S\}$:

- Seja $N_s$ a quantidade de itens do senso $s$ com avaliação $\neq \text{NA}$ (`applicableItemsCount`).
- Se $N_s > 0$:
  $$\text{Nota}_s = \frac{\sum_{i \in s,\; \text{eval}_i \neq \text{NA}} \text{scoreFactor}_i}{N_s} \times 100$$
- Se $N_s = 0$ (todos os itens daquele senso foram marcados como `NA`):
  - O senso fica marcado com `applicableItemsCount = 0` e `score = null` (não aplicável).
  - Esse senso **não** conta como violação do mínimo de 80% na Trava de Excelência.

### RN03 — Nota Global Ponderada e Redistribuição de Peso

- Seja $S_{\text{ap}}$ o conjunto de sensos com $N_s > 0$ e $W_{\text{total}} = \sum_{s \in S_{\text{ap}}} \text{weight}_s$.
- Deve haver pelo menos um senso aplicável ($W_{\text{total}} > 0$); caso contrário, a auditoria é inválida.
- O peso efetivo de cada senso aplicável é redistribuído proporcionalmente:
  $$\text{NotaGlobal} = \frac{\sum_{s \in S_{\text{ap}}} \left(\text{Nota}_s \times \text{weight}_s\right)}{W_{\text{total}}}$$
- **Precisão e arredondamento:** cálculos intermediários com precisão decimal segura (evitando erros de ponto flutuante binário), arredondamento final com 2 casas decimais (`HALF_UP` — ex.: `89.995` $\rightarrow$ `90.00`) para `Nota_s` e `NotaGlobal`.

### RN04 — Faixas de Classificação Base

Com base na `NotaGlobal` arredondada e na configuração ativa (`scoring_configs`):

| Classificação | Faixa padrão (`NotaGlobal`) |
| ------------- | --------------------------- |
| `EXCELENCIA`  | $\ge 90{,}00$               |
| `MUITO_BOM`   | $80{,}00 \le x < 90{,}00$   |
| `BOM`         | $70{,}00 \le x < 80{,}00$   |
| `ATENCAO`     | $< 70{,}00$                 |

### RN05 — Regra e Trava de Excelência

Uma área só recebe a classificação final `EXCELENCIA` se **todas** as condições abaixo forem satisfeitas simultaneamente:

1. `NotaGlobal >= excelenciaMin` (padrão `90.00`);
2. Para **todo** senso aplicável ($N_s > 0$), `Nota_s >= sense.minExcellenceScore` (padrão `80.00`);
3. **Zero** itens avaliados como `NC` cujo critério possua `isCritical = true`.

**Comportamento ao violar a trava:**

- Se a classificação base pela `NotaGlobal` seria `EXCELENCIA` ($\ge 90{,}00$), mas **uma ou mais** das condições 2 ou 3 falharem:
  - A classificação final é rebaixada para `MUITO_BOM`.
  - `excellenceDowngraded = true`.
  - `downgradeReason` registra **todos** os motivos encontrados de forma legível em português (ex.: `"Rebaixado de Excelência para Muito Bom: 3S Limpeza abaixo do mínimo (75,00% < 80,00%); 1 NC crítica (1S-04)."`).
  - Também são armazenados os metadados estruturados (ou motivos separados) para exibição destacada no resumo, ranking e dashboard.
- Se a classificação base já for `MUITO_BOM`, `BOM` ou `ATENCAO` (`NotaGlobal < 90.00`), a classificação base é mantida (`excellenceDowngraded = false`), mas eventuais NCs críticas continuam destacadas no relatório da auditoria.

### RN06 — Autoridade do Cálculo e Prévia Offline

- **Fonte da verdade:** a API sempre executa o motor de cálculo no momento da finalização/sincronização da auditoria, ignorando qualquer nota enviada pelo cliente para evitar adulteração.
- **Prévia offline:** quando o auditor finalizar uma auditoria sem internet (PRD 05), o frontend executa exatamente a mesma fórmula com os parâmetros em cache para exibir a **prévia imediata da nota** ao auditor, sinalizando "Cálculo preliminar (aguardando sincronização)". Após sincronizar, prevalece o resultado oficial persistido pela API (que será idêntico salvo alteração simultânea de parâmetros pelo Admin).

---

## 4. User Stories

### US07 — Cálculo Automático de Nota Proporcional

- **Como** Coordenador de Qualidade,
- **quero** que o sistema calcule automaticamente a nota por Senso e a nota global (0 a 100) ao finalizar a auditoria, descontando itens *N.A.*,
- **para** eliminar erros manuais e garantir justiça na pontuação.

**Critérios de Aceite:**

1. Ao finalizar a auditoria, o sistema aplica `Conforme = 100%`, `Parcial = 50%`, `NC = 0%` e exclui itens `N.A.` do denominador do respectivo senso.
2. Quando todos os itens de um senso forem `N.A.`, seu peso é redistribuído proporcionalmente entre os sensos aplicáveis, sem penalizar a nota global.
3. O sistema grava em `audit_sense_scores` a nota e a contagem `applicableItemsCount` de cada senso e grava `totalScore` em `audits`.
4. Imediatamente após a finalização, o auditor visualiza a tela de resumo contendo: Nota Global, Classificação, nota e quantidade de itens aplicáveis/NCs de cada um dos 5 Sensos.

**Cenários de borda (devem possuir testes unitários automatizados):**

- Todos os itens `CONFORME` → `100.00`, `EXCELENCIA`.
- Mistura de `CONFORME`, `PARCIAL`, `NC` e `NA` com dízima periódica (ex.: 2 de 3 itens) → arredondamento determinístico com 2 casas decimais.
- Pesos customizados (ex.: 1S=15, 2S=20, 3S=25, 4S=20, 5S=20) com um senso 100% `NA` → soma dos pesos efetivos normalizada para 100%.
- 100% dos itens `NA` em todos os sensos → erro de validação `400`.

---

### US08 — Aplicação da Regra e Trava de Excelência

- **Como** Coordenador de Qualidade,
- **quero** que o sistema classifique a área automaticamente e aplique rebaixamento caso os critérios de excelência não sejam atendidos,
- **para** assegurar rigor na atribuição do selo de Excelência.

**Critérios de Aceite:**

1. Nota global $\ge 90$, todos os sensos aplicáveis $\ge 80\%$ e zero NCs críticas → classificação `EXCELENCIA`, `excellenceDowngraded = false`.
2. Nota global $\ge 90$, mas um senso ficou com $75\%$ → classificação rebaixada para `MUITO_BOM`, `excellenceDowngraded = true`, exibindo claramente qual senso ficou abaixo do mínimo.
3. Nota global $\ge 90$ e todos os sensos $\ge 80\%$, mas existe 1 NC em critério com `isCritical = true` → classificação rebaixada para `MUITO_BOM`, `excellenceDowngraded = true`, citando o(s) código(s) do(s) critério(s) crítico(s).
4. Nota global $\ge 90$ com **ambas** as violações (senso $< 80\%$ e NC crítica) → rebaixada para `MUITO_BOM` listando **todos** os motivos na mensagem.
5. Nota global $= 88{,}50$ com NC crítica → mantém `MUITO_BOM`, `excellenceDowngraded = false`, exibindo badge informativo de "Contém NC crítica".

---

## 5. Requisitos Não Funcionais

- **Testabilidade:** o motor de cálculo deve ser implementado como módulo de domínio **puro** (sem dependência de banco ou Express) na API, com cobertura de testes unitários de 100% das regras e casos de borda.
- **Imutabilidade histórica:** alterações futuras nos pesos dos sensos ou nos cortes das faixas não alteram `totalScore`, `classification`, `excellenceDowngraded` nem `audit_sense_scores` de auditorias já finalizadas.

---

## 6. Referências Técnicas

- Serviço de domínio do motor de cálculo: [`apps/api/docs/architecture.md`](../../apps/api/docs/architecture.md)
- Tabelas `senses`, `scoring_configs`, `audits` e `audit_sense_scores`: [`apps/api/docs/database.md`](../../apps/api/docs/database.md)
- Contrato de resposta da auditoria finalizada: [`apps/api/docs/api-contracts.md`](../../apps/api/docs/api-contracts.md)
