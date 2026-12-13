# PRD 05 — Operação Offline-First e Sincronização Resiliente

**Status:** Aprovado para implementação (MVP — Fase 1)  
**Origem:** [`docs/spec.md`](../spec.md) (RF05, US03)  
**Roadmap:** Fase 6 (PWA, Offline-First e Homologação em Campo) — Sprint 3  
**Apps impactados:** `packages/shared`, `apps/api`, `apps/web`

---

## 1. Contexto e Objetivo

Ambientes fabris como áreas de extrusão, sopro, manutenção e almoxarifados frequentemente possuem zonas de sombra de Wi-Fi e sinal celular instável. Se a plataforma depender de conectividade contínua, o auditor abandona o app e volta para o papel.

Este PRD define a arquitetura de produto **offline-first** como **PWA instalável** (`vite-plugin-pwa` + IndexedDB via `Dexie.js`), permitindo executar **múltiplas auditorias completas** — incluindo fotos e planos de ação — sem conexão, com sincronização automática, segura e idempotente ao reconectar.

---

## 2. Escopo

### Dentro do escopo (MVP)

- Instalação como PWA no smartphone/tablet (ícone na tela inicial, app shell em cache via Service Worker).
- Sincronização proativa e cache local (IndexedDB) do **catálogo de referência**: unidades ativas, áreas ativas, 5 sensos (pesos/mínimos), critérios ativos (com guias de avaliação), faixas de pontuação e usuários ativos (para atribuição de responsável em planos de ação).
- Preservação de **sessão local em cache** quando o dispositivo ficar offline (mesmo se o access token do Microsoft Entra ID expirar durante a ronda), evitando bloqueio no chão de fábrica.
- Persistência local imediata de rascunhos de auditorias, respostas, planos de ação e **blobs de fotos comprimidas**.
- Fila de sincronização em segundo plano com **idempotência garantida por `clientOfflineId`**, envio sequencial resiliente de fotos para o Azure Blob Storage e finalização atômica na API.
- Indicador permanente de conectividade e tela/painel "Central de Sincronização" com status por auditoria, progresso de upload e retentativa manual/automática.

### Fora do escopo (MVP)

- Edição offline colaborativa (dois auditores editando a mesma auditoria simultaneamente).
- Baixa offline de planos de ação pelo Líder de Área no MVP (foco offline do MVP é o fluxo completo do auditor; pode ser estendido na Fase 2 reutilizando a mesma fila).
- Sincronização de histórico completo de anos anteriores para consulta offline (apenas catálogo + auditorias criadas no próprio dispositivo).

---

## 3. Regras de Negócio Detalhadas

### RN01 — Preparação e Cache do Catálogo

- Sempre que o usuário estiver online e autenticado, o app sincroniza o **bundle de catálogo** (`GET /api/v1/sync/catalog`) e salva no IndexedDB com `catalogVersion` / `syncedAt`.
- A barra/painel de status exibe "Catálogo atualizado há X min/h" e um botão manual "Preparar para uso offline" para o auditor atualizar antes de entrar em áreas sem sinal.
- O auditor pode iniciar novas auditorias offline desde que exista um catálogo válido previamente baixado no dispositivo.

### RN02 — Sessão Offline com Microsoft Entra ID

- Enquanto o dispositivo estiver offline (`navigator.onLine === false` ou falha de rede), o app **não redireciona para o login** nem descarta a sessão local; ele mantém o perfil (`user`, `role`, `unitId`) em cache para permitir a continuidade integral das inspeções.
- Ao reconectar à internet:
  1. O motor de sincronização solicita um token válido via MSAL (`acquireTokenSilent`).
  2. Se a renovação silenciosa falhar (ex.: sessão corporativa expirada/revogada no Entra ID), a sincronização entra no estado `PAUSED_AUTH_REQUIRED`, exibindo um banner claro **"Reconecte sua conta Microsoft para enviar X auditoria(s) pendente(s)"**.
  3. **Regra crítica de segurança de dados:** em hipótese alguma o logout ou expiração de token pode apagar rascunhos ou a fila pendente de sincronização no IndexedDB. Após reautenticar com o mesmo usuário, a fila retoma automaticamente.
- Se o auditor tentar clicar manualmente em "Sair" havendo itens pendentes na fila, o app exibe alerta de confirmação avisando que existem auditorias não enviadas.

### RN03 — Persistência Local e Limites de Armazenamento

- Cada resposta marcada, foto capturada ou campo de plano de ação é gravado no IndexedDB imediatamente (debounce curto para texto, imediato para toque/foto).
- As fotos ficam salvas como `Blob` comprimido no IndexedDB (`150 KB` a `400 KB` cada), mantendo um consumo típico de `< 3 MB` por auditoria mesmo com várias NCs.
- O app consulta `navigator.storage.estimate()` e alerta preventivamente se o espaço disponível do navegador estiver crítico (`< 50 MB`).
- Após confirmação de sincronização bem-sucedida (`SYNCED`) pela API, os blobs locais daquela auditoria são removidos do IndexedDB após período curto ou imediatamente (mantendo apenas o resumo leve), liberando espaço no dispositivo.

### RN04 — Sincronização Idempotente e Upload em Etapas

Para evitar payloads gigantes e perda de progresso em redes móveis instáveis, a sincronização de cada auditoria pendente segue um pipeline idempotente em 3 passos:

1. **Solicitação de sessão/URLs de upload (ou envio das evidências):** para cada foto pendente (`localEvidenceId`), a API gera URL SAS de upload no Azure Blob Storage (vinculada ao `clientOfflineId` + `localEvidenceId`, idempotente) e o cliente envia cada foto individualmente com retentativa por arquivo (se a foto 3 de 5 falhar, as fotos 1 e 2 não precisam ser reenviadas).
2. **Submissão atômica da auditoria (`POST /api/v1/audits/sync`):** envia o payload completo (metadados, `clientOfflineId`, itens avaliados, planos de ação e referências das evidências já carregadas no Blob).
3. **Idempotência no servidor:**
   - A API verifica se já existe uma `Audit` com o mesmo `clientOfflineId` pertencente ao mesmo auditor.
   - Se já existir com status `SYNCED`, a API **não duplica** registros e retorna `200 OK` com a auditoria já processada (permitindo ao cliente marcar o item da fila como concluído mesmo se a resposta original tiver se perdido por queda de conexão).
   - Se não existir, a API valida todas as travas (completude, foto em NC, plano de ação válido, existência real dos blobs no Azure), calcula a nota oficial e a Trava de Excelência dentro de uma transação de banco, grava tudo e retorna `201 Created`.

### RN05 — Tratamento de Conflitos e Erros de Sincronização

- **Erro transitório (rede, timeout, 5xx, 429):** entra em backoff exponencial (`5s`, `15s`, `45s`, `2min`, `5min`) e retenta automaticamente ao detectar evento `online`.
- **Erro de autenticação (401):** pausa a fila com status `PAUSED_AUTH_REQUIRED` sem descartar dados.
- **Erro de validação definitiva (400/422 — ex.: critério inativado?):**
  - Critérios que estavam ativos no momento da auditoria offline, mesmo se inativados posteriormente pelo Admin, **devem ser aceitos na sincronização** (pois eram válidos quando o catálogo foi baixado), desde que existam na tabela `criteria`.
  - Caso haja outro erro definitivo inesperado, o item da fila é marcado como `FAILED` com mensagem detalhada e opção de revisão/reenvio pelo usuário, sem travar a sincronização das demais auditorias da fila.

---

## 4. User Stories

### US03 — Coleta Offline-First e Sincronização

- **Como** Auditor de Qualidade,
- **quero** executar auditorias completas, tirar fotos e salvar planos de ação mesmo sem sinal de Wi-Fi/internet,
- **para** não interromper a inspeção nem perder evidências no chão de fábrica.

**Critérios de Aceite:**

1. O app pode ser instalado na tela inicial do celular/tablet (PWA) e abre normalmente mesmo em modo avião após o primeiro acesso.
2. Em modo offline, o auditor consegue iniciar uma ou mais auditorias, responder todo o checklist, consultar guias rápidos, tirar fotos de NCs, preencher planos de ação e clicar em "Finalizar Auditoria".
3. Ao finalizar offline, o app exibe imediatamente o resumo com **nota preliminar** e coloca a auditoria na fila com badge "Pendente de sincronização".
4. O cabeçalho exibe de forma discreta e clara o estado atual (`Online`, `Offline`, `Sincronizando X/Y`, `X pendente(s)`, `Reautenticação necessária`).
5. Assim que a conexão retorna, o app sincroniza automaticamente em segundo plano sem intervenção manual, atualizando o status para `Sincronizada` com a nota oficial da API.
6. Mesmo se a rede cair exatamente no meio do envio ou o auditor clicar em "Sincronizar agora" duas vezes, o backend garante que **nenhuma auditoria, foto ou plano de ação seja duplicado** (`clientOfflineId`).
7. Se o usuário fechar o navegador ou reiniciar o celular no meio de uma auditoria offline, o rascunho e todas as fotos já tiradas continuam intactos ao reabrir o app.

**Cenários de borda:**

- Auditoria finalizada offline às 14h, sincronizada só no dia seguinte às 08h → a validação de `dueDate >= auditedAt` usa a data original da auditoria (`auditedAt`), não a data de sincronização, evitando rejeição injusta de planos com prazo para o próprio dia da ronda.
- Critério foi inativado pelo Admin enquanto o auditor estava offline → a sincronização aceita o critério existente e preserva a auditoria sem erro.
- Token Entra ID expirou durante 3 horas offline → ao reconectar, o app renova silenciosamente ou solicita login mantendo toda a fila local preservada.

---

## 5. Requisitos Não Funcionais

- **Resiliência:** zero perda de dados após confirmação local de gravação no IndexedDB.
- **Eficiência de banda:** compressão client-side obrigatória e retomada por arquivo de foto individual.
- **Transparência:** o auditor nunca deve ficar em dúvida se a auditoria foi realmente enviada ao servidor ou se ainda está apenas no aparelho.

---

## 6. Referências Técnicas

- Arquitetura detalhada do PWA, schema Dexie.js e máquina de estados de sync: [`apps/web/docs/offline-sync.md`](../../apps/web/docs/offline-sync.md)
- Endpoint idempotente `POST /api/v1/audits/sync` e SAS upload: [`apps/api/docs/api-contracts.md`](../../apps/api/docs/api-contracts.md)
- Fluxo de validação e transação na API: [`apps/api/docs/architecture.md`](../../apps/api/docs/architecture.md)
