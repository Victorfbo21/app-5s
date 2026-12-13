---
name: penpot-frontend
description: >-
  Use esta skill quando o usuário pedir para prototipar telas ou fluxos no Penpot,
  editar ou inspecionar protótipos existentes no Penpot, ou codificar interfaces do
  frontend (apps/web) a partir de um design no Penpot usando o MCP do Penpot.
---

# Prototipação e Codificação Frontend com Penpot MCP

Esta skill define o fluxo padronizado para trabalhar no **Penpot** (via MCP) e implementar interfaces no frontend (`apps/web`) do projeto **Qualidade 5S**, mantendo consistência com os PRDs, o design system e as regras de arquitetura.

## 1. Pré-requisitos e verificação de conexão

Antes de começar, confirme que as ferramentas MCP do servidor `penpot` (como `high_level_overview`, `penpot_api_info`, `execute_code` e `export_shape`) estão disponíveis e respondendo.

- Chame `high_level_overview` primeiro para validar a conexão com o servidor Penpot MCP.
- Se a chamada falhar por servidor não configurado ou sessão desconectada, **pare e oriente o usuário** a verificar:
  1. Se o **Penpot Cloud MCP** (`https://design.penpot.app/mcp/stream?userToken=<SEU_TOKEN>`) está configurado globalmente no harness em uso (fora do Git, nunca em arquivos versionados do repositório);
  2. Se a aba do [Penpot](https://design.penpot.app) está aberta no navegador com a conexão MCP ativa;
  3. Manter a aba do Penpot ativa durante a sessão para evitar suspensão pelo navegador.

## 2. Referências obrigatórias do projeto

Antes de prototipar ou codificar qualquer tela, leia:

- Requisitos de produto relevantes em `docs/prds/` e `docs/roadmap.md`;
- Arquitetura e rotas em `apps/web/docs/architecture.md`;
- Regras do frontend em `apps/web/AGENTS.md`;
- Tokens oficiais de tema em `apps/web/src/styles/global.css`.

### Tokens oficiais da marca (tema único claro)

| Token / Uso | Valor | Aplicação |
| --- | --- | --- |
| `background` / `card` | `#FFFFFF` | Fundo principal e superfície de cards |
| `foreground` | `#333333` | Texto principal |
| `primary` / `primary-foreground` | `#003B8E` / `#FFFFFF` | Cabeçalhos, navegação ativa, identidade institucional |
| `secondary` / `secondary-foreground` | `#C8DDF0` / `#003B8E` | Azul Gelo: realces suaves e cards de destaque |
| `muted` / `muted-foreground` | `#F4F7FA` / `#5F6B7A` | Separação de blocos e textos secundários |
| `accent` / `accent-foreground` | `#E6EEF8` / `#003B8E` | Hover de menus e itens selecionáveis |
| `cta` / `cta-foreground` | `#2CC4E5` / `#003B8E` | Botões de ação principal (**nunca** texto branco sobre `#2CC4E5`) |
| `eco` / `eco-foreground` | `#18A84B` / `#FFFFFF` | Status positivo, selo Excelência, item Conforme |
| `destructive` / `destructive-foreground` | `#C62828` / `#FFFFFF` | NC, erros, alertas críticos e trava acionada |
| `border` / `input` | `#DBE3EC` | Bordas e divisores |
| `radius` | `10px` (`0.625rem`) | Raio padrão de cards e controles (`sm`: 6px, `md`: 8px, `lg`: 10px) |

## 3. Fluxo 1 — Prototipação no Penpot

1. **Explorar o arquivo atual:** execute `high_level_overview` para conhecer páginas, boards, componentes e tokens já presentes no arquivo aberto.
2. **Consultar a API sem adivinhar:** use `penpot_api_info` quando precisar conferir métodos ou propriedades de shapes, textos, Flex/Grid layout ou tokens antes de chamar `execute_code`.
3. **Definir viewports conforme o perfil e uso:**
   - **Mobile-first (`390×844`):** obrigatório para fluxos de chão de fábrica (auditoria 5S, câmera/evidência, sincronização offline, barra inferior fixa com até 4 atalhos).
   - **Desktop (`1440×900`):** para dashboards, ranking, gestão à vista, cadastros administrativos e shell `RootLayout` com sidebar recolhível.
4. **Boas práticas de construção no canvas (`execute_code`):**
   - Use **Flex Layout** (e Grid quando apropriado) para facilitar o mapeamento 1:1 para Tailwind CSS.
   - Nomeie boards e camadas de forma clara e hierárquica (ex.: `AuditExecution/Mobile/Checklist`, `Header`, `StatusBadge`).
   - Garanta alvos táteis de pelo menos **`48px`** de altura em controles móveis de avaliação (`Conforme`, `Parcial`, `NC`, `N.A.`), sempre combinando ícone + rótulo legível (nunca depender apenas de cor).
   - Escreva todos os rótulos, placeholders e mensagens em **português do Brasil com acentuação correta**.
   - Quando a feature tiver estados críticos (vazio, erro, trava de foto obrigatória, offline/sincronizando), crie frames ou variações representando esses estados.
5. **Validação visual obrigatória (loop fechado):**
   - Após criar ou alterar elementos via `execute_code`, chame `export_shape` no board ou componente modificado.
   - Revise a imagem exportada verificando sobreposições, texto cortado, contraste, alinhamento, espaçamento e fidelidade aos tokens. Corrija e re-exporte até o resultado ficar limpo.

## 4. Fluxo 2 — Codificação a partir do Penpot (`Penpot → apps/web`)

1. **Inspecionar o design:**
   - Use `high_level_overview` para localizar a página e o board alvo.
   - Use `execute_code` para extrair a árvore de camadas, textos exatos, dimensões, espaçamentos, raios e cores.
   - Use `export_shape` para obter a referência visual do board antes de escrever o código.
2. **Mapear para a arquitetura de `apps/web`:**
   - Coloque a lógica, componentes, hooks, API e store local em `apps/web/src/features/<feature>/`, expondo apenas a API pública em `index.ts`.
   - Crie páginas finas em `apps/web/src/pages/` e registre rotas em `apps/web/src/routes/router.tsx` (nunca crie rotas começando com `/assets/` ou `/healthz`).
   - Respeite a direção de dependências validada pelo ESLint: `pages/`, `layouts/`, `routes/` → `features/` → código genérico (`components/`, `hooks/`, `lib/`, `services/`, `stores/`, `types/`).
3. **Reutilizar componentes e tokens:**
   - Priorize os componentes já existentes em `apps/web/src/components/ui/` (`Alert`, `Badge`, `Button` com variante `cta`, `Card`, `Input`, `Label`, `Separator`).
   - Se precisar de um novo componente shadcn/ui, instale rodando `npx shadcn@latest add <componente>` **dentro de `apps/web`** e valide os pontos de `apps/web/AGENTS.md` (sem lockfile interno, versões exatas, imports `@/lib/utils`).
   - **Nunca** escreva cores hex soltas (`bg-[#003B8E]`) nem paleta genérica do Tailwind (`bg-blue-700`). Mapeie sempre para os tokens semânticos (`bg-primary`, `bg-cta text-cta-foreground`, `bg-eco`, `bg-muted`, `border-border`).
   - Se o protótipo exigir um novo token semântico (ex.: `warning`), declare-o primeiro em `apps/web/src/styles/global.css` (`:root` e `@theme inline`).
4. **Acessibilidade, dados e estados:**
   - Use HTML semântico, `role="alert"` para erros e `role="status"` para mensagens informativas/loading.
   - Trate explicitamente `loading`, `sucesso`, `erro` e estado vazio, cancelando requisições com `AbortController`.
   - Toda chamada HTTP deve passar por `apps/web/src/services/api.ts`, usando contratos via `import type` de `@qualidade5s/shared`.
   - Todo store Zustand novo precisa ser resetado no `afterEach` de `apps/web/src/test/setup.ts`.
5. **Testes e validação final:**
   - Crie testes de comportamento (`*.test.tsx`) ao lado dos componentes/páginas (Vitest + Testing Library), testando textos visíveis e papéis ARIA.
   - Ao concluir, execute na raiz e confirme que tudo passa:
     ```bash
     npm run typecheck && npm run lint && npm test && npm run format:check
     ```
