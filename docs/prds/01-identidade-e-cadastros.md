# PRD 01 — Identidade, Controle de Acesso (RBAC) e Cadastros Administrativos

**Status:** Aprovado para implementação (MVP — Fase 1)  
**Origem:** [`docs/spec.md`](../spec.md) (RF01, RF06, US09)  
**Roadmap:** Fase 1 (Autenticação/RBAC) e Fase 2 (Cadastros e Parametrização) — Sprint 1  
**Apps impactados:** `packages/shared`, `apps/api`, `apps/web`

---

## 1. Contexto e Objetivo

Para substituir as planilhas legadas na planta da Yplastic e preparar a expansão para outras unidades do Grupo Telles, a plataforma precisa garantir:

1. **Identidade corporativa única:** autenticação federada via **Microsoft Entra ID (OAuth2 / OIDC)** desde o MVP, eliminando gestão local de senhas.
2. **Segregação de permissões (RBAC):** controle claro do que cada perfil pode visualizar, executar ou administrar.
3. **Autonomia da Qualidade:** painel web para parametrizar unidades, áreas, usuários, sensos, critérios do checklist e regras de classificação sem intervenção da equipe de desenvolvimento.

---

## 2. Escopo

### Dentro do escopo (MVP)

- Login corporativo com Microsoft Entra ID (OIDC + PKCE no web; validação de JWT via JWKS na API).
- Gestão de usuários com vínculo por e-mail corporativo e `externalId` (OID do Entra ID), com 4 perfis: `AUDITOR`, `AREA_LEADER`, `EXECUTIVE`, `ADMIN`.
- CRUD completo de **Unidades** (`units`), **Áreas/Setores** (`areas`), **Usuários** (`users`), **Sensos** (`senses` — edição de pesos e mínimos) e **Critérios 5S** (`criteria`).
- Parametrização das **Faixas de Classificação** e regras globais de excelência.
- Ativação e inativação lógica (`active = false`) preservando 100% do histórico de auditorias anteriores.
- Seed inicial da planta piloto (Yplastic), dos 5 Sensos oficiais e do primeiro usuário `ADMIN`.

### Fora do escopo (MVP)

- Autenticação por usuário/senha local ou recuperação de senha própria.
- Sincronização automática de grupos/roles diretamente do Entra ID (SCIM / App Roles) — o vínculo de perfil permanece administrado no painel do sistema.
- Integração com cadastros de funcionários ou centros de custo do ERP (Datasul).

---

## 3. Perfis de Acesso e Matriz RBAC

| Capacidade / Módulo                           | `AUDITOR` | `AREA_LEADER` | `EXECUTIVE` | `ADMIN` |
| --------------------------------------------- | :-------: | :-----------: | :---------: | :-----: |
| Autenticar via Microsoft Entra ID             |    Sim    |      Sim      |     Sim     |   Sim   |
| Executar auditorias 5S (online/offline)       |    Sim    |      Não      |     Não     |   Sim   |
| Visualizar auditorias concluídas              | Próprias  |  Da sua área  |    Todas    |  Todas  |
| Abrir planos de ação (durante auditoria)      |    Sim    |      Não      |     Não     |   Sim   |
| Visualizar e baixar planos de ação            | Próprios  |  Da sua área  |   Leitura   |  Todos  |
| Reabrir plano de ação concluído               |    Não    |      Não      |     Não     |   Sim   |
| Visualizar Ranking e Dashboard de KPIs        |  Leitura  |    Leitura    |   Leitura   | Leitura |
| Exportar relatórios (Excel/PDF)               |    Não    |  Da sua área  |     Sim     |   Sim   |
| Gerenciar Unidades, Áreas, Usuários, Critérios |    Não    |      Não      |     Não     |   Sim   |
| Configurar pesos dos sensos e faixas de nota  |    Não    |      Não      |     Não     |   Sim   |

> **Nota:** O papel de **Coordenador de Qualidade** opera com perfil `ADMIN`. O papel de **Diretor / Gestor Corporativo** opera com perfil `EXECUTIVE` (leitura ampla sem risco de alteração acidental de cadastros).

---

## 4. Regras de Negócio Detalhadas

### RN01 — Provisionamento e Vínculo com Microsoft Entra ID

- O sistema opera em modelo de **pré-cadastro administrativo** (allowlist): somente usuários previamente cadastrados e com `active = true` têm acesso à plataforma.
- No primeiro login bem-sucedido no Entra ID, a API localiza o usuário pelo `email` corporativo (case-insensitive) e persiste o `externalId` (claim `oid` do token).
- Nos logins subsequentes, a identificação prioritária ocorre por `externalId`, garantindo resiliência caso o e-mail do colaborador seja alterado no diretório corporativo.
- Se o token do Entra ID for válido, mas o usuário não existir ou estiver `active = false`, a API responde `403 Forbidden` com código padronizado (`USER_NOT_PROVISIONED` ou `USER_INACTIVE`), e o frontend exibe uma tela orientando o contato com a Coordenação de Qualidade.

### RN02 — Integridade de Cadastros e Exclusão Lógica

- **Unidades, Áreas, Usuários e Critérios** não devem ser excluídos fisicamente após possuírem vínculos históricos (auditorias, itens avaliados ou planos de ação). A descontinuação ocorre via `active = false`.
- **Unidade:** `code` é único (ex.: `YPL`), normalizado em maiúsculas; inativar uma unidade impede novas auditorias nela, mas preserva relatórios históricos.
- **Área:** vinculada obrigatoriamente a uma `Unit` ativa; possui um `leaderId` opcional (usuário ativo com perfil `AREA_LEADER` ou `ADMIN`) e `departmentType` (ex.: `Produção`, `Almoxarifado`, `Manutenção`, `Administrativo`).
- **Critério 5S:** vinculado a um dos 5 Sensos (`1S` a `5S`), com `code` único (ex.: `1S-01`), `description`, `evaluationGuide` (guia rápido exibido ao auditor), `isCritical` (flag que aciona a Trava de Excelência) e `displayOrder` (ordem de exibição no checklist).
- **Alteração de critérios:** editar `description` ou `evaluationGuide` afeta novas auditorias; auditorias já finalizadas preservam o resultado histórico calculado (snapshot de pontuação e critérios aplicados).

### RN03 — Parametrização dos 5 Sensos e Faixas

- Os 5 Sensos (`1S — Utilização`, `2S — Organização`, `3S — Limpeza`, `4S — Padronização`, `5S — Disciplina`) são fixos em quantidade (5), permitindo edição de `name`, `weight` e `minExcellenceScore`.
- **Validação de pesos:** a soma de `weight` dos 5 Sensos deve ser obrigatoriamente igual a `100.00` (padrão inicial: `20.00` cada). A API rejeita qualquer atualização cuja soma seja diferente de `100.00`.
- **Faixas de classificação parametrizáveis:** tabela de configuração global com valores padrão:
  - `EXCELENCIA`: $\ge 90{,}00$
  - `MUITO_BOM`: $80{,}00$ a $89{,}99$
  - `BOM`: $70{,}00$ a $79{,}99$
  - `ATENCAO`: $< 70{,}00$
- A API valida que os limiares sejam estritamente crescentes (`bomMin < muitoBomMin < excelenciaMin <= 100`).

### RN04 — Auditabilidade de Cadastros

- Toda criação, edição ou ativação/inativação de registros administrativos grava evento em trilha de auditoria (`audit_logs`) com `actorId`, `entityType`, `entityId`, `action`, `beforeJson`, `afterJson` e `createdAt`.

---

## 5. User Stories

### US01.1 — Autenticação Corporativa via Microsoft Entra ID

- **Como** usuário da plataforma (Auditor, Líder de Área, Executivo ou Administrador),
- **quero** fazer login utilizando minha conta corporativa Microsoft do Grupo Telles,
- **para** acessar a plataforma com segurança sem precisar criar ou memorizar outra senha.

**Critérios de Aceite:**

1. Ao acessar qualquer rota protegida sem sessão ativa, o sistema redireciona para a tela de login com o botão "Entrar com Microsoft".
2. O fluxo OAuth2/OIDC com PKCE autentica no tenant configurado do Microsoft Entra ID e retorna o usuário à rota original.
3. Após autenticação, o frontend consulta `GET /api/v1/auth/me` e carrega perfil (`role`), unidade vinculada (`unitId`) e permissões de navegação.
4. No primeiro login de um usuário pré-cadastrado, a API vincula automaticamente o `oid` do Entra ID ao registro interno.
5. Se o usuário autenticado no Entra ID não estiver pré-cadastrado ou estiver inativo, é exibida mensagem clara em português informando acesso não habilitado e botão para sair da conta Microsoft.
6. O botão "Sair" encerra a sessão local (limpando tokens e estado em memória) e opcionalmente faz logout do Entra ID, respeitando eventuais pendências offline (ver PRD 05).

**Cenários de borda:**

- Token expirado durante o uso online → renovação silenciosa via MSAL sem perder o preenchimento da tela atual.
- Token com assinatura inválida, `aud` ou `iss` divergentes → API retorna `401 Unauthorized`.

---

### US01.2 — Controle de Acesso por Perfil (RBAC)

- **Como** Administrador de Qualidade,
- **quero** que cada perfil veja apenas os menus, ações e dados compatíveis com sua função,
- **para** proteger configurações sensíveis e simplificar a experiência de cada público.

**Critérios de Aceite:**

1. O menu lateral/inferior exibe apenas módulos permitidos ao perfil do usuário autenticado.
2. Tentativa de acesso direto via URL a uma rota sem permissão redireciona para tela de "Acesso não permitido" (403).
3. Todas as rotas da API validam autenticação e autorização no servidor (middleware RBAC), nunca confiando apenas no ocultamento do frontend.
4. Um `AREA_LEADER` só consegue editar/baixar planos de ação atribuídos a si ou às áreas em que é líder; um `EXECUTIVE` não consegue executar ações de escrita (POST/PUT/PATCH/DELETE).

---

### US09 — Parametrização Administrativa do Sistema (Base de Cadastros)

- **Como** Administrador do Sistema / Coordenador de Qualidade,
- **quero** cadastrar, editar e ativar/inativar unidades, áreas, usuários/perfis, critérios dos 5 Sensos, pesos e flags de criticidade via painel web,
- **para** manter a plataforma atualizada sem depender de alterações em código.

**Critérios de Aceite:**

1. **Unidades:** listar com busca/filtro por status, criar (nome, código único) e editar/inativar.
2. **Áreas:** listar filtrando por unidade e status, criar/editar vinculando unidade, tipo de departamento e líder responsável (`AREA_LEADER` ou `ADMIN`), e ativar/inativar.
3. **Usuários:** listar com filtro por unidade, perfil e status; pré-cadastrar usuário informando nome, e-mail corporativo único, perfil (`AUDITOR`, `AREA_LEADER`, `EXECUTIVE`, `ADMIN`) e unidade padrão; editar perfil/unidade e ativar/inativar (inativar bloqueia acesso nas próximas chamadas à API).
4. **Critérios 5S:** listar agrupados por Senso (`1S` a `5S`), criar/editar informando código único, senso, descrição, guia de avaliação, ordem de exibição e flag `isCritical`; permitir ativar/inativar sem apagar histórico de auditorias passadas.
5. **Sensos e Parâmetros de Pontuação:** editar pesos e nota mínima de excelência por senso (com validação imediata de soma dos pesos = `100%`) e faixas de classificação global.
6. Todas as alterações críticas exibem feedback visual claro (toast/alerta acessível) e registram log de auditoria no banco.

**Cenários de borda:**

- Tentar salvar pesos dos 5 Sensos somando `95%` ou `105%` → bloqueado no formulário e rejeitado pela API com erro `400`.
- Tentar inativar o último usuário `ADMIN` ativo → API bloqueia com `409 Conflict` ("Deve existir pelo menos um administrador ativo").
- Tentar cadastrar e-mail corporativo ou código de critério já existente → erro `409 Conflict` com mensagem clara no campo.

---

## 6. Requisitos Não Funcionais e Restrições

- **Segurança:** validação estrita de JWT contra JWKS do Microsoft Entra ID (`iss`, `aud`, `exp`, `nbf`); nenhum segredo em variáveis `VITE_*`.
- **Auditabilidade:** todas as operações administrativas registram ator e timestamp em UTC.
- **Usabilidade:** formulários administrativos responsivos (uso principal em desktop/tablet, mas funcionais em mobile), com textos e mensagens de erro em português do Brasil.

---

## 7. Referências Técnicas

- Arquitetura da API e middleware Entra ID/RBAC: [`apps/api/docs/architecture.md`](../../apps/api/docs/architecture.md)
- Modelagem das tabelas `units`, `areas`, `users`, `senses`, `criteria`, `scoring_configs` e `audit_logs`: [`apps/api/docs/database.md`](../../apps/api/docs/database.md)
- Endpoints de autenticação e cadastros: [`apps/api/docs/api-contracts.md`](../../apps/api/docs/api-contracts.md)
- Fluxo MSAL e guardas de rota no frontend: [`apps/web/docs/architecture.md`](../../apps/web/docs/architecture.md)
