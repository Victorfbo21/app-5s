# AGENTS.md — Raiz do monorepo

Instruções para agentes de IA (e pessoas) que trabalham neste repositório. Cada app tem o seu próprio `AGENTS.md` com regras específicas:

- [`apps/web/AGENTS.md`](apps/web/AGENTS.md): frontend React + Vite
- [`apps/api/AGENTS.md`](apps/api/AGENTS.md): API Express

Leia também o [`README.md`](README.md) (arquitetura, Docker e Coolify).

## Documentação do produto e arquitetura

Antes de planejar ou implementar qualquer funcionalidade, consulte a documentação de produto na raiz e a arquitetura específica de cada app:

- [`docs/roadmap.md`](docs/roadmap.md): passo a passo de construção do produto (Fases 0 a 7) e critérios de pronto por marco.
- [`docs/spec.md`](docs/spec.md): especificação inicial e visão geral do produto.
- PRDs detalhados (com User Stories e regras de negócio) em `docs/prds/`:
  - [`01-identidade-e-cadastros.md`](docs/prds/01-identidade-e-cadastros.md): Microsoft Entra ID, RBAC e cadastros administrativos.
  - [`02-auditoria-e-evidencias.md`](docs/prds/02-auditoria-e-evidencias.md): execução do checklist 5S e trava de foto obrigatória.
  - [`03-motor-pontuacao-e-excelencia.md`](docs/prds/03-motor-pontuacao-e-excelencia.md): cálculo proporcional (N.A.) e Trava de Excelência.
  - [`04-planos-de-acao.md`](docs/prds/04-planos-de-acao.md): planos 5W2H, baixa com foto "Depois" e reabertura.
  - [`05-offline-e-sincronizacao.md`](docs/prds/05-offline-e-sincronizacao.md): PWA, IndexedDB e sincronização idempotente.
  - [`06-dashboard-e-ranking.md`](docs/prds/06-dashboard-e-ranking.md): ranking de áreas, KPIs e exportação Excel/PDF.
  - [`07-evolucao-reincidencia-e-benchmarking.md`](docs/prds/07-evolucao-reincidencia-e-benchmarking.md): Fase 2 — reincidência de NCs e comparativo multi-unidades.
- Arquitetura da API: [`apps/api/docs/architecture.md`](apps/api/docs/architecture.md), [`apps/api/docs/database.md`](apps/api/docs/database.md) e [`apps/api/docs/api-contracts.md`](apps/api/docs/api-contracts.md).
- Arquitetura do frontend: [`apps/web/docs/architecture.md`](apps/web/docs/architecture.md) e [`apps/web/docs/offline-sync.md`](apps/web/docs/offline-sync.md).
- Prototipação e codificação com Penpot MCP: skill [`.agents/skills/penpot-frontend/SKILL.md`](.agents/skills/penpot-frontend/SKILL.md).

## Idioma

- Textos para o usuário, comentários, mensagens de erro e documentação: **português do Brasil**, com acentuação correta.
- Identificadores de código (variáveis, funções, arquivos): **inglês**.

## Princípio número 1: independência entre os apps

`apps/web` e `apps/api` são aplicações independentes que só dividem o repositório. Nunca:

- importe um app a partir do outro (nem por caminho relativo, nem por alias);
- faça o build, os testes ou a imagem Docker de um app depender do outro;
- compartilhe variáveis de ambiente entre os apps;
- junte os dois em um único container ou processo.

A comunicação entre eles é **somente HTTP**: o web chama `VITE_API_URL` e a API libera a origem via `CORS_ORIGIN`.

## Gerenciador de pacotes

- Use **apenas npm** (Node 22, veja `.nvmrc`). Nada de pnpm, Yarn, Bun, Turborepo ou Nx.
- Existe **um único `package-lock.json`**, na raiz. Nunca crie lockfiles dentro dos workspaces.
- Instale dependências sempre da raiz, apontando o workspace:
  ```bash
  npm install <pkg> -w @qualidade5s/api        # dependência de runtime
  npm install -D <pkg> -w @qualidade5s/web     # dependência de desenvolvimento
  ```
- O `.npmrc` usa `save-exact=true` e `engine-strict=true`. Antes de adicionar uma dependência, confira se ela suporta a versão de Node do projeto.
- Declare cada dependência no `package.json` do app que a usa. A raiz só tem ferramentas de repositório (`concurrently`, `prettier`, `prettier-plugin-tailwindcss`).

## Comandos (rode da raiz)

| Objetivo    | Comando                                                                                                                                                              |
| ----------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Instalar    | `npm install`                                                                                                                                                        |
| Desenvolver | `npm run dev` · `npm run dev:web` · `npm run dev:api`                                                                                                                |
| Testar      | `npm test` · `npm run test:web` · `npm run test:api`                                                                                                                 |
| Tipos       | `npm run typecheck`                                                                                                                                                  |
| Lint        | `npm run lint`                                                                                                                                                       |
| Formatar    | `npm run format` (verificar: `npm run format:check`)                                                                                                                 |
| Build       | `npm run build:web` · `npm run build:api`                                                                                                                            |
| Imagens     | `docker build -f .docker/api/Dockerfile -t project-api .` · `docker build -f .docker/web/Dockerfile --build-arg VITE_API_URL=http://localhost:3000 -t project-web .` |

### Antes de concluir uma tarefa

Rode e confirme que tudo passa:

```bash
npm run typecheck && npm run lint && npm test && npm run format:check
```

Se mexeu em Dockerfile, dependências ou `packages/*`, construa também a imagem do(s) app(s) afetado(s).

## `packages/shared`

- Só para **contratos puros**: tipos, interfaces, schemas de validação e constantes. Hoje exporta apenas `HealthResponse`.
- Nunca coloque ali infraestrutura, acesso a banco, serviços da API ou código que dependa de Node ou do DOM.
- Importe sempre com `import type { ... } from '@qualidade5s/shared'`. O pacote não tem build e é `devDependency` dos apps. Se ele passar a exportar código de runtime, vai precisar de um build próprio (veja o README).
- Ao alterar um contrato, atualize **os dois lados** (api e web) e os testes.

## TypeScript e estilo

- Todos os `tsconfig` estendem `tsconfig.base.json` (`strict`, `noUncheckedIndexedAccess`, `verbatimModuleSyntax`). Não afrouxe essas opções.
- Use `import type` para imports só de tipo (exigência do `verbatimModuleSyntax`).
- Evite `any`. Prefira tipos explícitos nas fronteiras (HTTP, env, contratos).
- O Prettier é a fonte da verdade da formatação. Não formate à mão contra ele.
- Não crie abstrações "para o futuro". Siga a estrutura de pastas existente. As pastas com `.gitkeep` são reservadas: remova o `.gitkeep` ao adicionar o primeiro arquivo.

## Ambiente e segredos

- Cada app tem o seu `.env.example`. Ao criar uma variável, atualize **o `.env.example`, o schema zod do app e a tabela do README**.
- Nunca versione `.env` nem escreva segredos no código, em testes ou em logs.
- Tudo que começa com `VITE_` vai para o bundle público do navegador: nunca coloque segredos nessas variáveis.

## Docker e deploy

- Os Dockerfiles ficam **somente** em `.docker/web/` e `.docker/api/`. O contexto de build é sempre a raiz.
- Cada Dockerfile tem um `Dockerfile.dockerignore` em lista de permissão (allowlist). Um arquivo novo que o build precisa (fora de `apps/<app>/`) precisa ser liberado ali.
- Ao criar um pacote em `packages/`, atualize os Dockerfiles, os `.dockerignore` e os Watch Paths do Coolify (README) dos apps que o usam.
- Os containers rodam sem root (API: usuário `node`; web: `nginx-unprivileged` na porta 8080). Mantenha assim.

## Git

- Não faça commit, push ou PR sem o usuário pedir.
- Commits pequenos e focados. Mensagens em português no imperativo (ex.: `Adiciona rota de inspeções na API`).
