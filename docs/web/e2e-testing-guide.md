# Guia de Testes End-to-End (E2E) com Playwright

## 1. Visão Geral da Suite E2E

A suite de testes **End-to-End (E2E)** da plataforma White-Label Pizzaria SaaS foi desenvolvida sobre o framework **Playwright**, garantindo a validação automatizada e determinística do ciclo de vida completo de um pedido gastronômico através de múltiplas aplicações web integradas:

```mermaid
sequenceDiagram
    autonumber
    actor Playwright as Playwright Test Runner
    participant WebClient as web-client (Port 3000)
    participant Supabase as Supabase (DB + Realtime WS)
    participant WebPizzaria as web-pizzaria / KDS (Port 3001)

    Playwright->>WebClient: 1. Acessa landing page do tenant (?tenant=pizzaria-teste)
    Playwright->>WebClient: 2. Abre modal e monta Pizza Média (1/2 Calabresa + 1/2 4 Queijos + Catupiry)
    Playwright->>WebClient: 3. Adiciona ao carrinho e avança para o Checkout
    Playwright->>WebClient: 4. Preenche entrega e escolhe pagamento Pix
    WebClient->>Supabase: 5. Cria pedido via BFF /api/orders (status: pending_payment)
    WebClient->>Playwright: 6. Exibe QR Code Pix e Copia-e-Cola (BRCode TLV)
    Supabase-->>WebPizzaria: 7. Pedido surge em "Novos Pedidos" no KDS com badge AGUARDANDO PIX (Zero-F5)
    Playwright->>WebPizzaria: 8. Operador clica em "Confirmar Pagamento Pix" no card do KDS
    WebPizzaria->>Supabase: 9. Atualiza via BFF /api/orders (status: confirmed, payment_status: paid)
    Supabase-->>WebClient: 10. Notifica tela do cliente e redireciona para /order/[id]/tracking
    Playwright->>WebPizzaria: 11. Operador clica em "Aceitar e Preparar"
    WebPizzaria->>Supabase: 12. Atualiza status para 'preparing'
    Supabase-->>WebClient: 13. Dispara atualização em tempo real (status: preparing)
    Playwright->>WebClient: 14. Valida timeline atualizada para "Em Preparo / No Forno"
```

---

## 2. Cenários de Teste Implementados (`tests/e2e/order-lifecycle.spec.ts`)

O teste mestre [order-lifecycle.spec.ts](file:///d:/IAProjects/Pizzaria/tests/e2e/order-lifecycle.spec.ts) é dividido em 3 grandes etapas funcionais:

### 2.1 Etapa 1: Fluxo do Cliente (`apps/web-client`)

1. **Acesso ao Storefront:**
   - Navegação para `http://localhost:3000/?tenant=pizzaria-teste`.
   - Espera pela hidratação completa da aplicação (`waitForLoadState('networkidle')`).
2. **Montagem de Pizza Fracionada (`PizzaBuilderModal`):**
   - Abertura do modal clicando no produto ou no botão "Montar Pizza".
   - Seleção do tamanho **Média (6 Fatias, até 2 sabores)**.
   - Ativação da divisão fracionada de 2 sabores:
     - Sabor 1: **Calabresa Artesanal** (fração 1/2).
     - Sabor 2: **Quatro Queijos Cremosi** (fração 1/2).
   - Seleção de borda recheada premium: **Catupiry Original**.
   - Adição de observações específicas de forno: _"Massa bem assada e sem cebola na metade de calabresa"_.
3. **Carrinho de Compras (`CartDrawer`):**
   - Validação da abertura automática do carrinho lateral com o resumo do item customizado.
   - Validação dos valores parciais e clique em "Avançar para Entrega".
4. **Checkout e Endereço (`/checkout`):**
   - Preenchimento do formulário de identificação e entrega (Nome, Telefone, CEP com autocompletar ViaCEP, Logradouro, Número, Bairro, Cidade, Estado).
   - Seleção da forma de pagamento **Pix**.
   - Submissão do pedido via BFF (`POST /api/orders`) e geração do identificador único `#xxxx`.
5. **Tela de Pagamento Pix (`/order/[id]/payment`):**
   - Validação da renderização do elemento visual do **QR Code Pix**.
   - Validação da presença do código **Pix Copia-e-Cola** (BRCode padrão EMVCo do Banco Central).

### 2.2 Etapa 2: Fluxo da Cozinha e KDS (`apps/web-pizzaria`)

1. **Conexão ao Painel KDS:**
   - Abertura de uma nova aba/contexto isolado de navegador apontando para `http://localhost:3001/kds?tenant=pizzaria-teste`.
   - Autenticação e conexão ao canal Supabase Realtime / sincronização BFF da cozinha.
2. **Chegada do Pedido Pix Pendente em Tempo Real (Zero-F5):**
   - O teste valida que o card do pedido `#xxxx` recém-gerado surge **automaticamente** na coluna **"Novos Pedidos"** com o badge **`⏳ AGUARDANDO PIX`** sem nenhum recarregamento manual da página (`expect(card).toBeVisible({ timeout: 20000 })`).
3. **Confirmação Administrativa / Simulação do Webhook Pix no KDS:**
   - O operador da pizzaria clica no botão **"⚡ Confirmar Pagamento Pix"** (`[data-testid="simulate-pix-approval-btn"]`) diretamente dentro do card do pedido no KDS.
   - O teste valida que o badge muda para **`✅ PIX PAGO`** (`[data-testid="kds-badge-paid-pix"]`) no KDS e que a tela do cliente (`clientPage`) reage automaticamente exibindo o aviso de pagamento confirmado e redirecionando para o rastreamento.
4. **Transição Operacional do Pizzaiolo:**
   - O operador clica no botão de ação rápida **"Aceitar e Preparar"** (`[data-testid="kds-advance-btn"]`).
   - O teste valida que o pedido desaparece da coluna "Novos Pedidos" e é renderizado com sucesso na coluna **"Em Preparo"**.

### 2.3 Etapa 3: Fluxo de Rastreamento ao Vivo

1. **Retorno à Tela do Consumidor:**
   - O cliente navega para a página de acompanhamento `/order/[id]/tracking`.
2. **Atualização da Timeline via WebSocket:**
   - Sem recarregar a tela, a barra de progresso reativa detecta a transição de status para `preparing`.
   - O teste valida que o **Passo 2 ("Em Preparo / No Forno")** é ativado visualmente com animação e badge de status confirmado.

---

## 3. Comandos de Execução dos Testes E2E

### 3.1 Execução Padrão (Headless)

Executa a suite completa em modo silencioso no terminal:

```bash
pnpm test:e2e
```

### 3.2 Execução com Interface Interativa (Playwright UI Mode)

Abre o painel visual do Playwright para inspeção de passos, visualização do DOM em tempo real e timeline de rede:

```bash
pnpm test:e2e:ui
```

### 3.3 Execução com Navegador Visível (Headed) e Depuração

Para acompanhar visualmente a abertura das janelas e a execução dos cliques:

```bash
pnpm test:e2e --headed
```

Para pausar a execução em cada passo com o Playwright Inspector:

```bash
pnpm test:e2e --debug
```

### 3.4 Gerar Relatório HTML de Execução

Após a execução, abra o relatório visual detalhado contendo screenshots e traces de cada requisição:

```bash
pnpm exec playwright show-report
```

---

## 4. Configuração do Playwright (`playwright.config.ts`)

A configuração está centralizada na raiz do monorepo:

```typescript
export default defineConfig({
  testDir: './tests/e2e',
  timeout: 120_000,
  expect: {
    timeout: 20_000,
  },
  fullyParallel: false,
  workers: 1, // Execução sequencial para evitar concorrência em portas e sockets locais
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: 'http://localhost:3000',
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
    extraHTTPHeaders: {
      'x-e2e-test': 'true',
    },
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
});
```

---

## 5. Boas Práticas e Resolução de Problemas (Troubleshooting)

### 5.1 Conflito de Modais (`getByRole('dialog')`)

Ao adicionar um item ao carrinho a partir do `PizzaBuilderModal`, o `useCartStore` abre automaticamente o `CartDrawer`. Como ambos são modais acessíveis (`role="dialog"`), seletores genéricos causam ambiguidade no Playwright.

- **Solução Adotada:** Identificadores inequívocos via atributos de teste: `data-testid="pizza-builder-modal"` e `data-testid="cart-drawer"`.

### 5.2 Hidratação Tardia no Next.js (SSR)

Em conexões mais lentas ou inicializações de compilação, o botão de abrir modal pode ser clicado antes que os manipuladores de evento React sejam anexados ao DOM.

- **Solução Adotada:** Uso de `waitForLoadState('networkidle')` combinado com asserção com retentativa:
  ```typescript
  await expect(async () => {
    await clientPage.locator('[data-testid="open-pizza-builder-btn"]').first().click();
    await expect(clientPage.locator('[data-testid="pizza-builder-modal"]')).toBeVisible({
      timeout: 2000,
    });
  }).toPass({ timeout: 15000 });
  ```

### 5.3 Conexão Supabase Realtime em Ambiente de Teste

Para garantir que os canais de WebSocket (`order:*:tracking`) recebam eventos de forma determinística sem depender de conexão com nuvem externa:

- O backend local e o cliente SSR compartilham o mesmo `anon_key` e `url` do Supabase Local (`http://127.0.0.1:54321`), assegurando latência inferior a 10ms na entrega de mensagens pub/sub.
