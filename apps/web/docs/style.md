---
version: "1.0.0"
name: "Multi-Company Design System"
description: "Design system corporativo multiempresa com tokens compartilhados e identidade visual configurável por empresa."
format: "STYLE.md"
---

# Multi-Company Design System

## 1. Objetivo

Este documento define as diretrizes visuais para um Design System corporativo utilizado por aplicações de diferentes empresas do grupo.

A arquitetura deve separar:

- **Fundação visual compartilhada:** tipografia, espaçamentos, bordas, raios, componentes e comportamento.
- **Identidade visual por empresa:** cores de marca e suas variações para temas claro e escuro.
- **Tokens semânticos:** nomes estáveis consumidos pelos componentes, independentemente da empresa ativa.

O objetivo é permitir que uma mesma aplicação ou biblioteca de componentes assuma a identidade visual de diferentes empresas sem duplicar componentes ou regras de interface.

## 2. Princípios

1. **Uma única fundação:** componentes e padrões de interface são compartilhados entre todas as empresas.
2. **Tema selecionável por empresa:** a empresa ativa determina os valores dos tokens de marca.
3. **Componentes não conhecem empresas:** componentes devem consumir tokens semânticos, nunca códigos hexadecimais específicos de uma empresa.
4. **Compatibilidade entre temas:** cada empresa deve oferecer, no mínimo, paleta para tema claro e escuro.
5. **Consistência sem perder identidade:** cores institucionais podem variar; hierarquia, espaçamento, tipografia e comportamento permanecem consistentes.
6. **Sem valores arbitrários nos componentes:** cores devem vir dos tokens definidos neste documento.

## 3. Arquitetura de temas multiempresa

A empresa ativa deve ser representada por um identificador estável, aplicado como atributo no elemento raiz da aplicação.

```html
<html data-theme-preset="naturagua">
```

Para o tema escuro, a aplicação também aplica a classe `dark`:

```html
<html class="dark" data-theme-preset="naturagua">
```

O valor de `data-theme-preset` deve corresponder a um dos presets cadastrados:

| Empresa | Identificador |
|---|---|
| Naturagua | `naturagua` |
| Agro Paulo | `agropaulo` |
| Natucoco | `natucoco` |
| Santelisa | `santelisa` |
| YPetro | `ypetro` |
| YPlastic | `yplastic` |

A seleção do preset deve acontecer em um único ponto da aplicação, preferencialmente no provider ou serviço responsável pelas preferências visuais. Não espalhar condicionais de empresa pelos componentes.

### 3.1. Contrato dos tokens de empresa

Cada preset deve declarar os mesmos tokens semânticos:

- `--primary`
- `--primary-foreground`
- `--secondary`
- `--secondary-foreground`
- `--muted`
- `--muted-foreground`
- `--chart-1` até `--chart-5`

Variações opcionais, quando definidas para a empresa:

- `--primary-hover`
- `--secondary-hover`
- `--accent`
- `--accent-foreground`
- `--accent-hover`
- `--border`
- `--ring`

Os componentes devem depender dos nomes semânticos, e não dos valores específicos de cada preset.

## 4. Paletas institucionais

Os valores abaixo foram extraídos das folhas CSS fornecidas. Os códigos são preservados. Quando um token não foi definido originalmente para uma empresa, ele não deve ser inventado nesta etapa: deve herdar o valor-base global do tema ou ser definido em uma evolução posterior.

### 4.1. Naturagua

**Preset:** `naturagua`

| Token | Tema claro | Tema escuro |
|---|---|---|
| `--primary` | `#1E5FA8` | `#1E5FA8` |
| `--primary-foreground` | `#FFFFFF` | `#EAF4FB` |
| `--primary-hover` | — | `#3B79C5` |
| `--secondary` | `#2F7CD3` | `#2F7CD3` |
| `--secondary-foreground` | `#FFFFFF` | `#EAF4FB` |
| `--secondary-hover` | — | `#5A9DE4` |
| `--muted` | `#EAF4FB` | `#112437` |
| `--muted-foreground` | `#1E3D56` | `#D9EEF8` |
| `--chart-1` | `#1E5FA8` | `#1E5FA8` |
| `--chart-2` | `#2F7CD3` | `#2F7CD3` |
| `--chart-3` | `#6EC1E4` | `#6EC1E4` |
| `--chart-4` | `#3F8F4E` | `#3F8F4E` |
| `--chart-5` | `#F39C42` | `#F39C42` |

### 4.2. Agro Paulo

**Preset:** `agropaulo`

| Token | Tema claro | Tema escuro |
|---|---|---|
| `--primary` | `#6B2E00` | `#6B2E00` |
| `--primary-foreground` | `#F7EFE7` | `#F1E9DE` |
| `--primary-hover` | — | `#8A4B1C` |
| `--secondary` | `#8A4B1C` | `#8A4B1C` |
| `--secondary-foreground` | `#F7EFE7` | `#F1E9DE` |
| `--secondary-hover` | — | `#A36B45` |
| `--muted` | `#F7EFE7` | `#2F2115` |
| `--muted-foreground` | `#5A4532` | `#E7DACD` |
| `--chart-1` | `#6B2E00` | `#6B2E00` |
| `--chart-2` | `#8A4B1C` | `#8A4B1C` |
| `--chart-3` | `#4A8F3C` | `#4A8F3C` |
| `--chart-4` | `#A77D58` | `#A77D58` |
| `--chart-5` | `#D8B18C` | `#D8B18C` |

### 4.3. Natucoco

**Preset:** `natucoco`

| Token | Tema claro | Tema escuro |
|---|---|---|
| `--primary` | `#3BAA4E` | `#3BAA4E` |
| `--primary-foreground` | `#FFFFFF` | `#F1F7F1` |
| `--primary-hover` | — | `#58C06A` |
| `--secondary` | `#2F7C3A` | `#2F7C3A` |
| `--secondary-foreground` | `#FFFFFF` | `#EAF6EA` |
| `--secondary-hover` | — | `#4A8F55` |
| `--muted` | `#FFFFFF` | `#112017` |
| `--muted-foreground` | `#2F543D` | `#D9EFE0` |
| `--chart-1` | `#3BAA4E` | `#3BAA4E` |
| `--chart-2` | `#2F7C3A` | `#2F7C3A` |
| `--chart-3` | `#7EDC8A` | `#7EDC8A` |
| `--chart-4` | `#6ECFEF` | `#6ECFEF` |
| `--chart-5` | `#F05A6E` | `#F05A6E` |

### 4.4. Santelisa

**Preset:** `santelisa`

| Token | Tema claro | Tema escuro |
|---|---|---|
| `--primary` | `#4A2F1F` | `#4A2F1F` |
| `--primary-foreground` | `#F6EFE7` | `#F3ECE1` |
| `--primary-hover` | — | `#6B4D3F` |
| `--secondary` | `#7A4E2E` | `#7A4E2E` |
| `--secondary-foreground` | `#F6EFE7` | `#F3ECE1` |
| `--secondary-hover` | — | `#9A6A56` |
| `--muted` | `#EDE3D6` | `#2F2118` |
| `--muted-foreground` | `#4A2F1F` | `#E9DED3` |
| `--chart-1` | `#4A2F1F` | `#4A2F1F` |
| `--chart-2` | `#7A4E2E` | `#7A4E2E` |
| `--chart-3` | `#C49A6C` | `#C49A6C` |
| `--chart-4` | `#6FAE7B` | `#6FAE7B` |
| `--chart-5` | `#2F6B3F` | `#2F6B3F` |

### 4.5. YPetro

**Preset:** `ypetro`

| Token | Tema claro | Tema escuro |
|---|---|---|
| `--primary` | `#0F3D2E` | `#0F3D2E` |
| `--primary-foreground` | `#F5F9F5` | `#E9F3ED` |
| `--primary-hover` | — | `#2A6A54` |
| `--secondary` | `#1F6B4A` | `#1F6B4A` |
| `--secondary-foreground` | `#F5F9F5` | `#E9F3ED` |
| `--secondary-hover` | — | `#3A8A67` |
| `--accent` | — | `#3CA77A` |
| `--accent-foreground` | — | `#0F3D2E` |
| `--accent-hover` | — | `#57B78E` |
| `--muted` | `#E9F3ED` | `#112A20` |
| `--muted-foreground` | `#1F4F3F` | `#D8E7DC` |
| `--border` | — | `rgba(255 255 255 / 0.16)` |
| `--ring` | — | `#2E6A51` |
| `--chart-1` | `#0F3D2E` | `#0F3D2E` |
| `--chart-2` | `#1F6B4A` | `#1F6B4A` |
| `--chart-3` | `#3CA77A` | `#3CA77A` |
| `--chart-4` | `#6BBF98` | `#57B78E` |
| `--chart-5` | `#A4D9C4` | `#8BCDAF` |

### 4.6. YPlastic

**Preset:** `yplastic`

| Token | Tema claro | Tema escuro |
|---|---|---|
| `--primary` | `#1E6FB7` | `#1E6FB7` |
| `--primary-foreground` | `#FFFFFF` | `#E8F4FF` |
| `--primary-hover` | — | `#4A8FD9` |
| `--secondary` | `#3C8ED8` | `#3C8ED8` |
| `--secondary-foreground` | `#FFFFFF` | `#E8F4FF` |
| `--secondary-hover` | — | `#6CADEB` |
| `--muted` | `#EDF6FB` | `#142833` |
| `--muted-foreground` | `#26425F` | `#D4E9F6` |
| `--chart-1` | `#1E6FB7` | `#1E6FB7` |
| `--chart-2` | `#3C8ED8` | `#3C8ED8` |
| `--chart-3` | `#8EC5F4` | `#8EC5F4` |
| `--chart-4` | `#5FBF6A` | `#5FBF6A` |
| `--chart-5` | `#4A4A4A` | `#4A4A4A` |

## 5. Exemplo de implementação CSS

Cada empresa deve possuir seu próprio bloco de tokens. O bloco claro define os valores-base; o seletor `.dark` sobrescreve somente os valores específicos do tema escuro.

```css
:root[data-theme-preset="naturagua"] {
  --primary: #1E5FA8;
  --primary-foreground: #ffffff;
  --secondary: #2F7CD3;
  --secondary-foreground: #ffffff;
  --muted: #EAF4FB;
  --muted-foreground: #1E3D56;
  --chart-1: #1E5FA8;
  --chart-2: #2F7CD3;
  --chart-3: #6EC1E4;
  --chart-4: #3F8F4E;
  --chart-5: #F39C42;
}

.dark:root[data-theme-preset="naturagua"] {
  --primary: #1E5FA8;
  --primary-foreground: #EAF4FB;
  --primary-hover: #3B79C5;
  --secondary: #2F7CD3;
  --secondary-foreground: #EAF4FB;
  --secondary-hover: #5A9DE4;
  --muted: #112437;
  --muted-foreground: #D9EEF8;
}
```

O exemplo é ilustrativo. Os demais presets devem seguir o mesmo contrato, utilizando os valores da seção 4.

## 6. Tokens globais compartilhados

Os tokens abaixo são independentes da empresa e devem ser definidos uma única vez na fundação do Design System. Eles não devem ser repetidos nos arquivos de preset.

### 6.1. Superfícies e estrutura

A referência fornecida descreve uma escala de superfícies para hierarquia visual em interfaces escuras:

| Token de referência | Valor |
|---|---|
| `canvas` | `#010102` |
| `surface-1` | `#0f1011` |
| `surface-2` | `#141516` |
| `surface-3` | `#18191a` |
| `surface-4` | `#191a1b` |
| `hairline` | `#23252a` |
| `hairline-strong` | `#34343a` |
| `hairline-tertiary` | `#3e3e44` |

Esses valores são referências do sistema visual Linear presentes no material-base. Para este Design System multiempresa, devem ser tratados como valores iniciais de referência, não como cores institucionais das empresas. A definição final dos tokens de superfície claro/escuro deve ser validada na implementação.

### 6.2. Tipografia

A referência utiliza três famílias: display, texto e monoespaçada. Como as famílias Linear são proprietárias, utilizar uma alternativa disponível no projeto, mantendo a escala e a hierarquia abaixo.

| Token | Família | Tamanho | Peso | Line-height | Letter-spacing |
|---|---|---:|---:|---:|---:|
| `display-xl` | Display | 80px | 600 | 1.05 | -3.0px |
| `display-lg` | Display | 56px | 600 | 1.10 | -1.8px |
| `display-md` | Display | 40px | 600 | 1.15 | -1.0px |
| `headline` | Display | 28px | 600 | 1.20 | -0.6px |
| `card-title` | Display | 22px | 500 | 1.25 | -0.4px |
| `subhead` | Display | 20px | 400 | 1.40 | -0.2px |
| `body-lg` | Text | 18px | 400 | 1.50 | -0.1px |
| `body` | Text | 16px | 400 | 1.50 | -0.05px |
| `body-sm` | Text | 14px | 400 | 1.50 | 0 |
| `caption` | Text | 12px | 400 | 1.40 | 0 |
| `button` | Text | 14px | 500 | 1.20 | 0 |
| `eyebrow` | Text | 13px | 500 | 1.30 | 0.4px |
| `mono` | Mono | 13px | 400 | 1.50 | 0 |

Sugestões de substituição para as famílias proprietárias da referência: Inter ou Geist Sans para display/texto; JetBrains Mono ou Geist Mono para código.

### 6.3. Raios

| Token | Valor |
|---|---:|
| `xs` | 4px |
| `sm` | 6px |
| `md` | 8px |
| `lg` | 12px |
| `xl` | 16px |
| `xxl` | 24px |
| `pill` | 9999px |
| `full` | 9999px |

### 6.4. Espaçamento

Escala baseada em múltiplos de 4px:

| Token | Valor |
|---|---:|
| `xxs` | 4px |
| `xs` | 8px |
| `sm` | 12px |
| `md` | 16px |
| `lg` | 24px |
| `xl` | 32px |
| `xxl` | 48px |
| `section` | 96px |

## 7. Diretrizes para componentes

Os componentes devem utilizar os tokens semânticos e globais. Não criar versões diferentes de um mesmo componente para cada empresa.

| Componente | Fundo | Texto | Raio | Diretriz |
|---|---|---|---|---|
| Botão primário | `primary` | `primary-foreground` | `md` | Ação principal; hover usa `primary-hover` quando disponível. |
| Botão secundário | `surface-1` | texto principal | `md` | Ação de apoio, sem competir com a primária. |
| Botão terciário | transparente | texto principal | `md` | Ação de baixa ênfase. |
| Card | `surface-1` | texto principal | `lg` | Conteúdo agrupado com hierarquia discreta. |
| Card destacado | `surface-2` | texto principal | `lg` | Destacar conteúdo sem criar outra identidade visual. |
| Campo de texto | `surface-1` | texto principal | `md` | Foco deve utilizar o token `ring`. |
| Badge de status | `surface-2` | texto secundário | `pill` | Cores semânticas de status devem ser independentes da marca. |
| Navegação superior | superfície global | texto principal | `xs` | Não codificar a cor de uma empresa. |
| Sidebar | superfície global | tokens de navegação | — | Estados hover e ativo devem manter contraste e consistência. |

### 7.1. Sidebar

Os itens de navegação devem ter transição suave para fundo, texto e sombra. O estado ativo pode utilizar a cor primária da empresa como indicador visual.

```css
[data-slot="sidebar-menu-button"],
[data-slot="sidebar-menu-sub-button"] {
  transition:
    background-color 0.18s ease,
    color 0.18s ease,
    box-shadow 0.18s ease;
}

[data-slot="sidebar-menu-button"]:hover,
[data-slot="sidebar-menu-sub-button"]:hover {
  background: var(--sidebar-hover);
  color: var(--sidebar-accent-foreground);
}

[data-slot="sidebar-menu-button"][data-active="true"],
[data-slot="sidebar-menu-sub-button"][data-active="true"] {
  background: var(--sidebar-active);
  color: var(--sidebar-active-foreground);
  font-weight: 600;
  box-shadow: inset 3px 0 0 0 var(--primary);
}
```

Os tokens `--sidebar-hover`, `--sidebar-accent-foreground`, `--sidebar-active` e `--sidebar-active-foreground` devem ser definidos pela fundação do tema. O preset da empresa fornece a cor `--primary` usada no indicador ativo.

## 8. Regras de uso das cores

- `primary`: identidade principal da empresa e ações de maior prioridade.
- `primary-foreground`: texto ou ícone sobre a cor primária.
- `secondary`: ações ou elementos de apoio associados à marca.
- `secondary-foreground`: texto ou ícone sobre a cor secundária.
- `muted`: superfícies discretas, fundos de apoio e áreas de baixa ênfase.
- `muted-foreground`: texto sobre superfícies discretas.
- `chart-1` a `chart-5`: sequência de cores para gráficos e visualizações de dados.

Cores de sucesso, alerta, erro e informação devem pertencer a uma camada semântica global, separada da paleta institucional. As cores dos gráficos não devem ser usadas automaticamente como cores de status.

Sempre verificar contraste entre texto e fundo, especialmente para botões, badges, campos e navegação. Não presumir que uma combinação é acessível apenas por ser a combinação original da marca.

## 9. Organização sugerida dos arquivos

```text
src/
└── styles/
    ├── index.css
    ├── tokens/
    │   ├── typography.css
    │   ├── spacing.css
    │   ├── radius.css
    │   ├── surfaces.css
    │   └── semantic.css
    └── themes/
        ├── naturagua.css
        ├── agropaulo.css
        ├── natucoco.css
        ├── santelisa.css
        ├── ypetro.css
        └── yplastic.css
```

Responsabilidades:

- `tokens/`: fundação compartilhada e independente de empresa.
- `themes/`: somente os valores institucionais de cada empresa e suas variações de tema.
- `index.css`: importa a fundação e todos os presets.

## 10. Critérios para adicionar uma empresa

Ao adicionar uma nova empresa:

1. Definir um identificador curto, estável e sem espaços para `data-theme-preset`.
2. Registrar a razão/nome de exibição da empresa.
3. Definir `primary`, `primary-foreground`, `secondary`, `secondary-foreground`, `muted` e `muted-foreground`.
4. Definir cinco cores de gráfico (`chart-1` a `chart-5`).
5. Definir os valores equivalentes para o tema escuro.
6. Validar contraste das combinações principais.
7. Criar o arquivo CSS do preset sem duplicar tokens globais.
8. Testar componentes compartilhados nos temas claro e escuro.

## 11. Pontos ainda não definidos

Os itens abaixo não estão completamente especificados pelas folhas CSS e devem ser definidos em uma etapa posterior:

- Paletas globais de sucesso, alerta, erro e informação.
- Tokens completos de superfície para tema claro e escuro.
- Cores de sidebar para todas as empresas.
- Estados hover/focus para tema claro.
- Escalas de contraste e acessibilidade formalmente validadas.
- Logos, ícones e regras de uso de marca de cada empresa.

Até que esses pontos sejam definidos, não criar valores específicos por empresa por inferência. Manter a fundação centralizada e registrar novas decisões neste documento.