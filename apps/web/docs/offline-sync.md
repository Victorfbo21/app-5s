# Arquitetura Offline-First e Sincronização (PWA) — `apps/web`

Especificação técnica da operação offline-first do frontend para atender o [PRD 05](../../../docs/prds/05-offline-e-sincronizacao.md) (US03) usando **PWA (`vite-plugin-pwa`)**, **IndexedDB (`Dexie.js`)** e **Microsoft Entra ID (MSAL)**.

---

## 1. Princípios Arquiteturais

1. **Offline como cidadão de primeira classe no fluxo do auditor:** toda auditoria (mesmo quando iniciada online) é persistida primeiro no IndexedDB com um `clientOfflineId` (UUID v4) e enviada à API pelo mesmo pipeline idempotente de sincronização. Isso elimina código duplicado ("caminho online" vs. "caminho offline").
2. **Zero perda de dados:** fechar a aba, perder bateria, cair o Wi-Fi no meio de um upload ou expirar o token do Entra ID **nunca** pode descartar rascunhos, fotos ou itens da fila.
3. **Upload resiliente por arquivo:** fotos são comprimidas localmente e enviadas uma a uma direto ao Azure Blob Storage via SAS URL, retomando de onde parou em caso de queda de rede.

---

## 2. PWA e Service Worker (`vite-plugin-pwa`)

- **Modo de registro:** `registerType: 'prompt'` (avisa o usuário quando há nova versão disponível sem recarregar abruptamente no meio de uma auditoria em andamento).
- **Web App Manifest:**
  - `name`: `"Qualidade 5S — Grupo Telles"`
  - `short_name`: `"Qualidade 5S"`
  - `display`: `"standalone"`
  - `theme_color`: `"#003B8E"`
  - `background_color`: `"#F4F7FA"`
  - Ícones `192x192`, `512x512` e `maskable` em `apps/web/public/`.
- **Estratégias Workbox:**
  - **App Shell e assets estáticos (`/assets/*`, `index.html`, fontes, ícones):** `Precache` (gerado no build do Vite), garantindo abertura instantânea em modo avião.
  - **Chamadas à API (`/api/v1/*`) e SAS URLs do Azure Blob:** `NetworkOnly` no Service Worker — o cache de dados de negócio e a fila de escrita ficam sob controle explícito do **IndexedDB (`Dexie.js`)**, evitando estados inconsistentes de cache HTTP.
- **Nginx (`.docker/web/nginx.conf`):** garantir que `sw.js` e `manifest.webmanifest` sejam servidos com `Cache-Control: no-cache` (assim como `index.html`), para que atualizações do PWA propaguem corretamente.

---

## 3. Modelagem do IndexedDB (`src/lib/offline-db.ts` — Dexie.js)

Banco local `qualidade5s-offline` (versionado via `db.version(1).stores(...)`):

| Tabela (`ObjectStore`) | Chave primária e índices                                      | Conteúdo armazenado                                                                 |
| ---------------------- | ------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| `sessionCache`         | `key` (`'current'`)                                           | `{ userId, name, email, role, unitId, cachedAt }` para operação offline             |
| `catalogCache`         | `key` (`'latest'`)                                            | Snapshot de `GET /api/v1/sync/catalog`: `units`, `areas`, `senses`, `criteria`, `scoringConfig`, `responsibleUsers`, `previousAreaNcs` (Fase 2), `syncedAt` |
| `auditDrafts`          | `clientOfflineId`, `status`, `updatedAt`, `[unitId+areaId]`   | Rascunho completo da auditoria: metadados, `itemsByCriterionId`, planos de ação, `preliminaryScore`, `status` (`DRAFT` \| `READY_TO_SYNC` \| `SYNCING` \| `SYNCED` \| `FAILED`) |
| `localEvidences`       | `localEvidenceId`, `clientOfflineId`, `criterionId`, `uploadStatus` | `{ localEvidenceId, clientOfflineId, criterionId, blob, fileName, mimeType, sizeBytes, capturedAt, uploadStatus ('PENDING' \| 'UPLOADED' \| 'FAILED'), remoteBlobPath? }` |
| `syncQueue`            | `clientOfflineId`, `state`, `nextRetryAt`, `createdAt`        | Metadados de orquestração: `state`, `attempts`, `nextRetryAt`, `lastError`, `lastErrorCode`, `uploadedEvidencesCount`, `totalEvidencesCount` |

### Limpeza e Quota de Armazenamento

- Após a API confirmar `201 Created` ou `200 OK` em `POST /api/v1/audits/sync`:
  1. Os registros correspondentes em `localEvidences` (que contêm os `Blob`s de imagem) são **removidos imediatamente** para liberar espaço.
  2. O registro em `auditDrafts` é atualizado para `SYNCED` com o `serverAuditId` e a nota oficial, podendo ser podado automaticamente após 7 dias (mantendo apenas o resumo leve).
- Monitoramento de quota via `navigator.storage.estimate()`: exibe aviso preventivo na Central de Sincronização se o espaço livre cair abaixo de `50 MB`.

---

## 4. Gestão de Sessão Entra ID Offline vs. Online

```mermaid
flowchart TD
    A["App abre / Rota protegida"] --> B{"Está online?"}
    B -- Sim --> C["MSAL acquireTokenSilent"]
    C -- Sucesso --> D["Atualiza sessionCache + libera sync"]
    C -- Falha --> E{"Há itens na syncQueue?"}
    E -- Sim --> F["Exibe banner: Reconecte Microsoft (mantém fila intacta)"]
    E -- Não --> G["Redireciona para /login"]
    B -- Não --> H{"Existe sessionCache?"}
    H -- Sim --> I["Libera uso offline com perfil em cache"]
    H -- Não --> J["Tela: Conecte-se à internet para o primeiro acesso"]
```

- **Proteção no logout manual:** se o usuário clicar em "Sair" enquanto `syncQueue` tiver itens pendentes ou houver rascunhos não enviados, exibe modal de confirmação alertando sobre as auditorias pendentes no aparelho.
- **Troca de usuário no mesmo aparelho compartilhado:** se um segundo auditor fizer login no mesmo tablet onde há auditorias pendentes do auditor anterior, a fila separa os itens por `auditorId` e impede que um auditor envie auditorias em nome de outro (sinalizando na Central de Sincronização quem precisa autenticar para escoar aqueles itens).

---

## 5. Máquina de Estados da Fila de Sincronização

```mermaid
stateDiagram-v2
    [*] --> DRAFT: Auditor inicia auditoria
    DRAFT --> READY_TO_SYNC: Auditor clica Finalizar (travas OK)
    READY_TO_SYNC --> UPLOADING_EVIDENCES: Online + Token válido
    UPLOADING_EVIDENCES --> SUBMITTING_AUDIT: Todas fotos com remoteBlobPath
    UPLOADING_EVIDENCES --> WAITING_RETRY: Erro de rede / 5xx
    UPLOADING_EVIDENCES --> PAUSED_AUTH_REQUIRED: HTTP 401
    SUBMITTING_AUDIT --> SYNCED: HTTP 201 ou 200 (idempotente)
    SUBMITTING_AUDIT --> WAITING_RETRY: Erro de rede / 5xx
    SUBMITTING_AUDIT --> PAUSED_AUTH_REQUIRED: HTTP 401
    SUBMITTING_AUDIT --> FAILED: HTTP 400 / 403 / 409 definitivo
    WAITING_RETRY --> UPLOADING_EVIDENCES: Backoff expira ou evento online
    PAUSED_AUTH_REQUIRED --> UPLOADING_EVIDENCES: Usuário reautentica
    FAILED --> UPLOADING_EVIDENCES: Usuário corrige e clica Retentar
    SYNCED --> [*]
```

### Detalhamento do Worker de Sincronização (`features/offline-sync`)

1. **Gatilhos automáticos:**
   - Finalização de uma auditoria (disparo imediato se online);
   - Evento `window.addEventListener('online', ...)`;
   - Retorno de foco da aba (`visibilitychange` → `visible`);
   - Reautenticação bem-sucedida após `PAUSED_AUTH_REQUIRED`;
   - Timer de backoff exponencial (`5s` → `15s` → `45s` → `120s` → `300s`).
2. **Concorrência controlada:** um único loop ativo por vez (lock em memória + `navigator.locks` quando disponível, evitando que duas abas abertas sincronizem a mesma auditoria simultaneamente).
3. **Retomada por foto:**
   - Para cada `localEvidence` com `uploadStatus !== 'UPLOADED'`:
     - Pede SAS URL em `POST /api/v1/evidences/upload-url`;
     - Envia o `Blob` via `PUT` direto no Azure Blob Storage;
     - Marca `uploadStatus = 'UPLOADED'` e salva `remoteBlobPath` no IndexedDB.
   - Se a rede cair após a foto 2 de 4, na próxima tentativa o worker pula as fotos 1 e 2 e continua direto da foto 3.
4. **Submissão idempotente:**
   - Com todas as fotos carregadas, envia `POST /api/v1/audits/sync` com `clientOfflineId`.
   - Recebendo `201` ou `200`, marca `SYNCED`, limpa blobs locais e invalida caches de dashboard/ranking.

---

## 6. Experiência do Usuário e Observabilidade Local

- **Badge persistente no header:**
  - Verde (`Online` / tudo sincronizado);
  - Amarelo (`Offline — salvando no aparelho`);
  - Azul animado (`Sincronizando 1 de 2 — enviando foto 2/3...`);
  - Laranja (`2 pendente(s)` ou `Reautenticação necessária`);
  - Vermelho (`1 erro de sincronização — tocar para ver`).
- **Central de Sincronização (`/sincronizacao`):**
  - Exibe data/hora do último download do catálogo e botão **"Atualizar catálogo para offline"**;
  - Lista rascunhos em aberto, auditorias na fila (com barra de progresso de fotos), auditorias com falha (com mensagem da API e botão "Tentar novamente") e auditorias sincronizadas recentes;
  - Exibe indicador simples de espaço local usado/disponível.
