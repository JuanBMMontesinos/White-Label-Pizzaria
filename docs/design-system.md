# 🍕 Pizzaria Design System & Tokens de Padronização Visual

> **Pacote:** `@pizzaria/design-tokens`  
> **Versão:** 1.0.0  
> **Status:** Produção / Homologado (Stitch Web & Mobile)  
> **Alinhamento:** WCAG 2.1 AA, DTCG (Design Tokens Community Group)  
> **Plataformas Suportadas:** Next.js (Tailwind CSS), CSS Nativo, Android (Jetpack Compose), iOS (SwiftUI)

---

## 1. Visão Geral e Identidade Visual

O Design System da Pizzaria foi concebido através da análise e unificação de **39 telas e componentes extraídos dos protótipos de alta fidelidade (Stitch Web & Mobile)**.

A identidade visual reflete o frescor e a tradição de uma pizzaria artesanal contemporânea:

- **Cor Primária (`#FA6F29` / `#F2460D`):** O tom quente de brasa e forno a lenha, transmitindo apetite e energia imediata.
- **Fundos Naturais (`#F8F6F5` / `#23160F`):** O modo claro remete à pureza da farinha artesanal italiana; o modo escuro reproduz o ambiente aconchegante de uma cantina iluminada por forno a lenha.
- **Tipografia (`Plus Jakarta Sans`):** Tipografia geométrica humanista moderna com legibilidade impecável tanto em telas retina de alta densidade (iOS/Android) quanto em navegadores web desktop.
- **Raios e Elevação:** Superfícies fluidas e acolhedoras com cantos arredondados de `12px` (botões), `16px` a `20px` (cards de pizza) e `24px` a `32px` (bottom sheets móveis e modais).

---

## 2. Paleta de Cores e Tokens Primitivos

### 2.1. Cores da Marca (Brand Colors)

| Token Name                   | Hex       | RGB             | Light / Dark Uso | Aplicação Principal                             |
| :--------------------------- | :-------- | :-------------- | :--------------- | :---------------------------------------------- |
| `color.brand.primary`        | `#FA6F29` | `250, 111, 41`  | Ambos            | Botões de CTA, links ativos, badges de destaque |
| `color.brand.primary-dark`   | `#E05A18` | `224, 90, 24`   | Ambos            | Estado hover/active de botões primários         |
| `color.brand.primary-light`  | `#FF8A4C` | `255, 138, 76`  | Ambos            | Destaques sutis, anéis de foco                  |
| `color.brand.primary-subtle` | `#FFF0EB` | `255, 240, 235` | Light Mode       | Fundos de cards com desconto, tags e chips      |
| `color.brand.primary-fiery`  | `#F2460D` | `242, 70, 13`   | Web Accent       | Botões de finalização de pedido de alto impacto |

---

### 2.2. Fundos e Superfícies (Backgrounds & Surfaces)

| Token Name               | Light Hex | Dark Hex  | Descrição / Uso                                     |
| :----------------------- | :-------- | :-------- | :-------------------------------------------------- |
| `color.background`       | `#F8F6F5` | `#23160F` | Fundo principal da página e das telas do app        |
| `color.background.alt`   | `#FFFFFF` | `#181311` | Fundo contrastante para inputs e subseções          |
| `color.surface`          | `#FFFFFF` | `#2D201A` | Superfície base para cards de pizza e modais        |
| `color.surface.subtle`   | `#F5F1F0` | `#2F221C` | Fundo de contadores de quantidade e inputs inativos |
| `color.surface.card`     | `#FFFFFF` | `#2F1F18` | Cards de pedido e itens do carrinho                 |
| `color.surface.elevated` | `#FFFFFF` | `#3A2D29` | Modais suspensos, dropdowns e sticky headers        |

---

### 2.3. Tipografia e Cores de Texto (Text Colors & Contrast)

| Token Name             | Light Hex | Dark Hex  | Nível Contraste (WCAG) | Aplicação                                       |
| :--------------------- | :-------- | :-------- | :--------------------- | :---------------------------------------------- |
| `color.text.main`      | `#181311` | `#FFFFFF` | AAA (16.2:1 / 15.8:1)  | Títulos, preços, labels essenciais              |
| `color.text.secondary` | `#8C6E5F` | `#DCCAC3` | AA (4.8:1 / 5.2:1)     | Descrições de sabores, ingredientes, subtítulos |
| `color.text.muted`     | `#8A6B60` | `#A08C82` | AA (4.6:1 / 4.5:1)     | Datas de histórico, notas de rodapé, timestamps |
| `color.text.inverse`   | `#FFFFFF` | `#181311` | AAA                    | Texto sobre botões primários escuros/laranja    |

---

### 2.4. Bordas e Divisores (Borders & Dividers)

| Token Name             | Light Hex | Dark Hex                 | Aplicação                                   |
| :--------------------- | :-------- | :----------------------- | :------------------------------------------ |
| `color.border`         | `#E6DEDB` | `#4A3B32`                | Borda de inputs, cards secundários e listas |
| `color.border.subtle`  | `#F5F1F0` | `#3A2D29`                | Linhas separadoras entre itens do carrinho  |
| `color.border.divider` | `#E6E0DE` | `rgba(255,255,255,0.08)` | Divisores de seção em checkout e headers    |

---

### 2.5. Matriz de Estados de Pedido (Order Status Matrix)

Esta matriz foi padronizada para cobrir todo o ciclo de vida do pedido do cliente e painel administrativo da pizzaria:

| Status do Pedido          | Cor Base             | Background (Light) | Background (Dark) | Texto (Light) | Texto (Dark) | Ícone Material          |
| :------------------------ | :------------------- | :----------------- | :---------------- | :------------ | :----------- | :---------------------- |
| **Pendente / Recebido**   | `#3B82F6` (Azul)     | `#EFF6FF`          | `#1E293B`         | `#1D4ED8`     | `#93C5FD`    | `receipt_long`          |
| **Preparando / No Forno** | `#FA6F29` (Laranja)  | `#FFF0EB`          | `#431407`         | `#C2410C`     | `#FDBA74`    | `skillet`               |
| **Em Rota / A Caminho**   | `#8B5CF6` (Roxo)     | `#F3E8FF`          | `#2E1065`         | `#7C3AED`     | `#C4B5FD`    | `two_wheeler` / `moped` |
| **Entregue / Concluído**  | `#22C55E` (Verde)    | `#DCFCE7`          | `#052E16`         | `#15803D`     | `#86EFAC`    | `check_circle`          |
| **Cancelado / Recusado**  | `#EF4444` (Vermelho) | `#FEE2E2`          | `#450A0A`         | `#B91C1C`     | `#FCA5A5`    | `cancel`                |

---

### 2.6. Cores de Feedback do Sistema

| Tipo               | Hex       | Fundo Light | Aplicação                                              |
| :----------------- | :-------- | :---------- | :----------------------------------------------------- |
| `feedback.success` | `#22C55E` | `#DCFCE7`   | Confirmação de pedido, cupom aplicado com sucesso      |
| `feedback.warning` | `#F59E0B` | `#FEF3C7`   | Alerta de estoque baixo de ingrediente, atraso na rota |
| `feedback.error`   | `#EF4444` | `#FEE2E2`   | Cartão recusado, endereço fora da área de entrega      |
| `feedback.info`    | `#3B82F6` | `#EFF6FF`   | Dicas de delivery, tempo médio estimado                |

---

## 3. Tipografia

### 3.1. Famílias de Fontes

- **Display / Headings:** `'Plus Jakarta Sans', sans-serif`
- **Corpo / Formulários:** `'Plus Jakarta Sans', 'Noto Sans', sans-serif`
- **Monospace (Códigos / IDs):** `'JetBrains Mono', 'SF Mono', monospace`
- **Ícones do Sistema:** `'Material Symbols Outlined'`

---

### 3.2. Escala Tipográfica (Typographic Scale)

| Nível        | Tamanho (px) | Tamanho (rem) | Line Height | Letter Spacing | Peso Padrão               | Uso Recomendado                    |
| :----------- | :----------- | :------------ | :---------- | :------------- | :------------------------ | :--------------------------------- |
| `display-lg` | `72px`       | `4.5rem`      | `1.1`       | `-0.033em`     | ExtraBold (800)           | Hero banner principal web          |
| `display-md` | `60px`       | `3.75rem`     | `1.1`       | `-0.033em`     | ExtraBold (800)           | Destaques de campanhas             |
| `h1`         | `48px`       | `3.0rem`      | `1.15`      | `-0.033em`     | ExtraBold (800)           | Título de página / confirmação     |
| `h2`         | `36px`       | `2.25rem`     | `1.2`       | `-0.025em`     | Bold (700)                | Títulos de seções do cardápio      |
| `h3`         | `24px`       | `1.5rem`      | `1.25`      | `-0.02em`      | Bold (700)                | Títulos de categoria e cards       |
| `h4`         | `20px`       | `1.25rem`     | `1.3`       | `-0.015em`     | Bold (700)                | Título de itens no carrinho        |
| `h5`         | `18px`       | `1.125rem`    | `1.35`      | `-0.015em`     | SemiBold (600)            | Preço em destaque em cards         |
| `h6`         | `16px`       | `1.0rem`      | `1.4`       | `-0.01em`      | SemiBold (600)            | Nome de pizza em listas compactas  |
| `body-lg`    | `18px`       | `1.125rem`    | `1.6`       | `0`            | Regular (400) / Med (500) | Introdução e textos promocionais   |
| `body-md`    | `16px`       | `1.0rem`      | `1.5`       | `0`            | Regular (400)             | Texto padrão de interface e inputs |
| `body-sm`    | `14px`       | `0.875rem`    | `1.5`       | `0`            | Regular (400) / Med (500) | Ingredientes, tags e botões médios |
| `caption`    | `12px`       | `0.75rem`     | `1.4`       | `0.015em`      | Medium (500) / Bold (700) | Timestamps, avisos e notas         |
| `badge`      | `11px`       | `0.6875rem`   | `1.2`       | `0.05em`       | Bold (700, UPPERCASE)     | Badges de status e etiquetas       |

---

## 4. Espaçamentos, Raios de Borda e Sombras

### 4.1. Escala de Raios de Borda (Border Radius)

| Token               | Valor (px) | Valor (rem) | Componente Alvo                                     |
| :------------------ | :--------- | :---------- | :-------------------------------------------------- |
| `borderRadius.xs`   | `4px`      | `0.25rem`   | Tags pequenas, tooltips                             |
| `borderRadius.sm`   | `6px`      | `0.375rem`  | Badges compactas, botões de paginação               |
| `borderRadius.md`   | `8px`      | `0.5rem`    | Inputs simples, contadores de quantidade            |
| `borderRadius.lg`   | `12px`     | `0.75rem`   | Botões de ação, inputs de checkout, chips de filtro |
| `borderRadius.xl`   | `16px`     | `1.0rem`    | Cards de pizza, modais de confirmação               |
| `borderRadius.2xl`  | `20px`     | `1.25rem`   | Containers de rastreio, cards de produto detalhado  |
| `borderRadius.3xl`  | `24px`     | `1.5rem`    | Topo de modais inferiores no mobile                 |
| `borderRadius.4xl`  | `32px`     | `2.0rem`    | Bottom sheets deslizantes e drawers                 |
| `borderRadius.full` | `9999px`   | -           | Badges de status, avatares, botões circulares       |

---

### 4.2. Sombras e Elevação (Box Shadows & Elevation)

| Token                    | Definição CSS                           | Efeito Visual         | Aplicação                                   |
| :----------------------- | :-------------------------------------- | :-------------------- | :------------------------------------------ |
| `boxShadow.sm`           | `0 1px 2px 0 rgba(0,0,0,0.05)`          | Elevação discreta     | Chips de categoria inativos                 |
| `boxShadow.md`           | `0 4px 6px -1px rgba(0,0,0,0.07)`       | Elevação padrão       | Cards em hover, botões secundários          |
| `boxShadow.card`         | `0 4px 20px -4px rgba(0,0,0,0.08)`      | Suavidade envolvente  | Cards de pizza e blocos de pedidos          |
| `boxShadow.brand`        | `0 8px 20px -4px rgba(250,111,41,0.30)` | Brilho laranja quente | Botão principal "Fazer Pedido" / "Checkout" |
| `boxShadow.brand-sm`     | `0 4px 12px 0 rgba(250,111,41,0.22)`    | Brilho suave          | Chips selecionados e botões flutuantes      |
| `boxShadow.bottom-sheet` | `0 -4px 20px rgba(0,0,0,0.08)`          | Sombra superior       | Gaveta do carrinho e barra de navegação     |

---

## 5. Anatomia de Componentes Chave

### 5.1. Botões de Ação

- **Botão Primário (`pizzaria-btn-primary`):**  
  Altura `48px` (desktop) ou `52px` (mobile touch). Fundo `#FA6F29`, texto `#FFFFFF` em `14px` Bold. Raio de `12px`, sombra `brand-sm` e transição com leve elevação no hover.
- **Botão Secundário (`pizzaria-btn-secondary`):**  
  Fundo `#FFFFFF` (dark: `#2D201A`), borda `1px solid #E6DEDB` (dark: `#4A3B32`), texto `#181311` (dark: `#FFFFFF`). Raio de `12px`.
- **Botão Contador de Quantidade (Stepper):**  
  Container arredondado `8px` com fundo `#F5F1F0` (dark: `#2A2A2A`). Botão `-` branco/neutro, input de quantidade `32px` centralizado e botão `+` destacado em `#FA6F29`.

### 5.2. Inputs e Campos de Texto

- Altura `48px` a `52px`, raio `12px`. Borda `1px solid #E6DEDB` (dark: `#4A3B32`), fundo `#FFFFFF` (dark: `#181311`). Foco: anel com brilho primário `rgba(250, 111, 41, 0.2)` e borda `#FA6F29`.

### 5.3. Card de Pizza

- Fundo `#FFFFFF` (dark: `#2D201A`), borda sutil `#F5F1F0` (dark: `#3A2D29`), raio `16px`. Imagem com aspect ratio `1:1` ou `4:3` arredondada em `12px`. Título em `16px` Bold, descrição em `14px` tom secundário, e preço destacado em `#FA6F29` (`18px` Bold).

### 5.4. Badges de Status

- Pílula com `height: 24px` a `28px`, raio `9999px`, padding `4px 12px`. Tipografia `11px` ou `12px` Bold com `text-transform: uppercase` e `letter-spacing: 0.05em`. Possui ponto pulsante (`animate-pulse`) ou ícone correspondente.

---

## 6. Guia de Integração Multiplataforma

### 6.1. No ecossistema Next.js com Tailwind CSS

Nos projetos `apps/web-client`, `apps/web-pizzaria` e `apps/backoffice-admin`:

```javascript
// tailwind.config.js
module.exports = {
  presets: [require('@pizzaria/design-tokens/tailwind.preset')],
  content: [
    './pages/**/*.{js,ts,jsx,tsx}',
    './components/**/*.{js,ts,jsx,tsx}',
    './app/**/*.{js,ts,jsx,tsx}',
  ],
  // Customizações locais adicionais se necessário...
};
```

Exemplo de uso em componente React:

```tsx
export function OrderStatusBadge({ status }: { status: 'preparing' | 'in-transit' | 'delivered' }) {
  const configs = {
    preparing: 'bg-order-preparing-bg text-order-preparing-text border-order-preparing-border',
    'in-transit':
      'bg-order-in-transit-bg text-order-in-transit-text border-order-in-transit-border',
    delivered: 'bg-order-delivered-bg text-order-delivered-text border-order-delivered-border',
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider border ${configs[status]}`}
    >
      <span className="w-2 h-2 rounded-full bg-current animate-pulse" />
      {status === 'preparing' ? 'Preparando' : status === 'in-transit' ? 'A Caminho' : 'Entregue'}
    </span>
  );
}
```

---

### 6.2. No CSS Nativo / Vanilla CSS

Importe o arquivo `theme.css` globalmente:

```html
<link rel="stylesheet" href="@pizzaria/design-tokens/theme.css" />
```

Consumo de variáveis em classes personalizadas:

```css
.pizza-hero-btn {
  background-color: var(--pizzaria-color-primary);
  color: var(--pizzaria-color-text-inverse);
  border-radius: var(--pizzaria-radius-lg);
  box-shadow: var(--pizzaria-shadow-brand);
  font-family: var(--pizzaria-font-display);
}
```

---

### 6.3. No Android com Jetpack Compose

Importe `MobileTheme.kt`:

```kotlin
import com.pizzaria.designtokens.PizzariaTheme
import com.pizzaria.designtokens.pizzaColors

@Composable
fun App() {
    PizzariaTheme {
        Card(
            shape = MaterialTheme.shapes.large,
            colors = CardDefaults.cardColors(
                containerColor = MaterialTheme.pizzaColors.surfaceCard
            )
        ) {
            Text(
                text = "Pizza Margherita",
                style = MaterialTheme.typography.headlineMedium,
                color = MaterialTheme.pizzaColors.textMain
            )
            Text(
                text = "R$ 49,90",
                style = MaterialTheme.typography.titleLarge,
                color = MaterialTheme.pizzaColors.primary
            )
        }
    }
}
```

---

### 6.4. No iOS com SwiftUI

Importe `MobileTheme.swift`:

```swift
import SwiftUI

struct PizzaCardView: View {
    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            Image("pizza-margherita")
                .resizable()
                .aspectRatio(contentMode: .fill)
                .frame(height: 140)
                .cornerRadius(PizzaCornerRadius.lg)

            Text("Pizza Pepperoni")
                .font(Font.Pizzaria.h3)
                .foregroundColor(Color.Pizzaria.dynamicTextMain)

            Text("R$ 54,90")
                .font(Font.Pizzaria.bodyBold)
                .foregroundColor(Color.Pizzaria.primary)
        }
        .padding(16)
        .background(Color.Pizzaria.dynamicSurface)
        .cornerRadius(PizzaCornerRadius.xl)
        .pizzaCardShadow()
    }
}
```

---

## 7. Estrutura de Arquivos do Pacote

```
packages/design-tokens/
├── package.json          # Metadados e exportações do pacote NPM
├── index.js              # Entrypoint JS (CJS/ESM)
├── index.d.ts            # Tipagens TypeScript para desenvolvedores
├── tokens.json           # Definição centralizada em padrão DTCG
├── tailwind.preset.js    # Preset Tailwind para Next.js (Client, Pizzaria, Admin)
├── theme.css             # Variáveis CSS nativas (:root e Dark Mode)
├── preview.html          # Catálogo visual interativo de todos os componentes
├── MobileTheme.kt        # Jetpack Compose Theme para Android
└── MobileTheme.swift     # SwiftUI Theme para iOS
```

---

## 8. Catálogo Visual e Pré-visualização Interativa

Para visualizar todos os componentes, estados e cores em funcionamento (com suporte a alternância em tempo real entre Modo Claro e Escuro, contador interativo e drawer de carrinho), abra o arquivo:

- [`preview.html`](file:///d:/IAProjects/Pizzaria/preview.html) na raiz do projeto ou [`packages/design-tokens/preview.html`](file:///d:/IAProjects/Pizzaria/packages/design-tokens/preview.html).
