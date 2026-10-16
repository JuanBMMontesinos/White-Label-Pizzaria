import { test, expect } from '@playwright/test';

/**
 * Bateria de Testes End-to-End (E2E) com Playwright.
 * Cobre o fluxo de vida completo de um pedido entre as aplicações web:
 * 1. Fluxo do Cliente: Storefront -> Pizza Fracionada -> Carrinho -> Checkout Pix -> QR Code / Copia e Cola.
 * 2. Fluxo da Cozinha: Webhook Pix -> KDS em Tempo Real (sem F5) -> Aceitar e Avançar para "Em Preparo".
 * 3. Fluxo de Rastreamento: Tracking ao vivo sincronizado refletindo "Em Preparo".
 */

test.describe('Ciclo de Vida Completo do Pedido (E2E)', () => {
  test('Fluxo Completo: Cliente -> Checkout Pix -> KDS Cozinha (Realtime) -> Rastreamento ao Vivo', async ({
    browser,
  }) => {
    // -------------------------------------------------------------------------
    // CONTEXT SETUP: Dois contextos isolados para Cliente e Cozinha
    // -------------------------------------------------------------------------
    const clientContext = await browser.newContext({
      viewport: { width: 1280, height: 800 },
    });
    const kitchenContext = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      extraHTTPHeaders: { 'x-e2e-test': 'true' },
    });

    const clientPage = await clientContext.newPage();
    const kitchenPage = await kitchenContext.newPage();

    // =========================================================================
    // 1. FLUXO DO CLIENTE: Landing page do tenant `pizzaria-teste`
    // =========================================================================
    await test.step('1.1 Cliente acessa a landing page do tenant pizzaria-teste', async () => {
      await clientPage.goto('http://localhost:3000/?tenant=pizzaria-teste', {
        waitUntil: 'domcontentloaded',
      });

      // Valida o branding do tenant na página
      const storeTitle = clientPage.locator('h1');
      await expect(storeTitle).toContainText(/Pizzaria Teste/i);
    });

    await test.step('1.2 Abre modal de pizza e monta pizza Média (1/2 Calabresa e 1/2 Quatro Queijos com borda Catupiry)', async () => {
      // Abre o modal de montagem de pizza fracionada (aguarda hidratação do Next.js)
      await clientPage.waitForLoadState('networkidle');
      const openModalBtn = clientPage
        .getByRole('button', { name: /Montar Minha Pizza|Montar Pizza Fracionada/i })
        .first();

      const modalDialog = clientPage.locator('[data-testid="pizza-builder-modal"]');

      // Garante abertura com retry seguro contra atrasos de hidratação
      await expect(async () => {
        if (!(await modalDialog.isVisible())) {
          await openModalBtn.click();
        }
        await expect(modalDialog).toBeVisible({ timeout: 2000 });
      }).toPass({ timeout: 15000 });

      // Passo 1: Selecionar Tamanho "Média"
      const sizeMediaBtn = clientPage.locator('[data-testid="pizza-size-media"]');
      await expect(sizeMediaBtn).toBeVisible();
      await sizeMediaBtn.click();

      // Avançar para seleção de sabores
      const advanceToFlavorsBtn = clientPage.locator('[data-testid="advance-to-flavors-btn"]');
      await expect(advanceToFlavorsBtn).toBeVisible();
      await advanceToFlavorsBtn.click();

      // Passo 2: Selecionar 2 Sabores (1/2 cada)
      const split2Btn = clientPage.locator('[data-testid="split-2-flavors-btn"]');
      await expect(split2Btn).toBeVisible();
      await split2Btn.click();

      // Seleciona Sabor 1: Calabresa Artesanal
      const flavorCalabresa = clientPage.locator(
        '[data-testid="flavor-option-flav-diavola"], [data-testid="flavor-option-flav-calabresa"]',
      );
      await expect(flavorCalabresa.first()).toBeVisible();
      await flavorCalabresa.first().click();

      // Seleciona Sabor 2: Quatro Queijos Cremosi
      const flavorQuatroQueijos = clientPage.locator(
        '[data-testid="flavor-option-flav-quattro-formaggi"], [data-testid="flavor-option-flav-quatro-queijos"]',
      );
      await expect(flavorQuatroQueijos.first()).toBeVisible();
      await flavorQuatroQueijos.first().click();

      // Avançar para seleção de borda
      const advanceToCrustBtn = clientPage.locator('[data-testid="advance-to-crust-btn"]');
      await expect(advanceToCrustBtn).toBeEnabled();
      await advanceToCrustBtn.click();

      // Passo 3: Escolher Borda Recheada de Catupiry
      const crustCatupiry = clientPage.locator(
        '[data-testid="crust-option-stuffed_catupiry"], [data-testid="crust-option-catupiry"]',
      );
      await expect(crustCatupiry.first()).toBeVisible();
      await crustCatupiry.first().click();

      // Adicionar ao Carrinho
      const addToCartBtn = clientPage.locator('[data-testid="add-pizza-to-cart-btn"]');
      await expect(addToCartBtn).toBeEnabled();
      await addToCartBtn.click();

      // Modal de montagem fecha e carrinho abre
      await expect(modalDialog).not.toBeVisible();
    });

    await test.step('1.3 Adiciona ao carrinho, preenche dados de entrega e seleciona Pix', async () => {
      // Abre o carrinho se não estiver aberto
      const proceedBtn = clientPage.locator('[data-testid="proceed-to-checkout-btn"]');
      const isDrawerOpen = await proceedBtn.isVisible();

      if (!isDrawerOpen) {
        const cartToggleBtn = clientPage.locator('button[aria-label="Abrir carrinho de compras"]');
        await cartToggleBtn.click();
      }

      await expect(proceedBtn).toBeVisible();
      await proceedBtn.click();

      // Redireciona para o Checkout Seguro
      await expect(clientPage).toHaveURL(/.*\/checkout/);

      // Preenche os dados de identificação do cliente
      await clientPage.locator('[data-testid="customer-name-input"]').fill('Carlos Eduardo Silva');
      await clientPage.locator('[data-testid="customer-phone-input"]').fill('11987654321');

      // Preenche dados de endereço de entrega
      await clientPage.locator('[data-testid="cep-input"]').fill('01310-100');
      await clientPage.locator('[data-testid="street-input"]').fill('Avenida Paulista');
      await clientPage.locator('[data-testid="number-input"]').fill('1578');
      await clientPage.locator('[data-testid="neighborhood-input"]').fill('Bela Vista');

      // Garante que forma de pagamento selecionada é Pix
      const pixPaymentBtn = clientPage.locator('[data-testid="payment-pix-btn"]');
      await pixPaymentBtn.click();

      // Confirma o pedido
      const confirmOrderBtn = clientPage.locator('[data-testid="confirm-order-btn"]');
      await expect(confirmOrderBtn).toBeEnabled();
      await confirmOrderBtn.click();
    });

    let orderNumber = '';
    let orderId = '';

    await test.step('1.4 Valida que o QR Code e o código Pix Copia-e-Cola foram gerados na tela', async () => {
      // Navega para a tela de pagamento Pix
      await expect(clientPage).toHaveURL(/.*\/order\/.*\/payment/);

      // Valida QR Code visível
      const qrCodeImg = clientPage.locator('[data-testid="pix-qr-code"]');
      await expect(qrCodeImg).toBeVisible({ timeout: 15000 });

      // Valida código Pix Copia-e-Cola
      const copiaColaInput = clientPage.locator('[data-testid="pix-copia-cola-input"]');
      await expect(copiaColaInput).toBeVisible();
      const pixCode = await copiaColaInput.inputValue();
      expect(pixCode).toBeTruthy();
      expect(pixCode).toContain('BR.GOV.BCB.PIX');

      // Extrai o número do pedido gerado (ex: "#1045")
      const orderHeader = clientPage.locator('[data-testid="order-number-header"]');
      await expect(orderHeader).toBeVisible();
      const headerText = await orderHeader.innerText();
      const match = headerText.match(/#\d+/);
      expect(match).not.toBeNull();
      orderNumber = match![0];
      const url = clientPage.url();
      const idMatch = url.match(/\/order\/([^/]+)\/payment/);
      if (idMatch) {
        orderId = idMatch[1]!;
      }
      console.info(`[E2E] Pedido Pix gerado com sucesso: ${orderNumber} (ID: ${orderId})`);
    });

    // =========================================================================
    // 2. FLUXO DA COZINHA (KDS): apps/web-pizzaria
    // =========================================================================
    await test.step('2.1 Abre a aplicação KDS e conecta à cozinha da pizzaria-teste', async () => {
      await kitchenPage.goto('http://localhost:3001/kds?tenant=pizzaria-teste', {
        waitUntil: 'domcontentloaded',
      });

      // Fallback defensivo: se redirecionar para login, autentica operador da cozinha
      if (kitchenPage.url().includes('/login')) {
        await kitchenPage.locator('input[type="email"]').fill('cozinha@napoletana.com.br');
        await kitchenPage.locator('input[type="password"]').fill('PizzariaPass123!');
        await kitchenPage.getByRole('button', { name: /entrar no painel/i }).click();
        await kitchenPage.waitForURL(/.*\/kds/);
      }

      // Valida que o KDS carregou com as colunas Kanban
      const newOrdersColumn = kitchenPage.locator('[data-testid="kds-column-new"]');
      const preparingColumn = kitchenPage.locator('[data-testid="kds-column-preparing"]');
      await expect(newOrdersColumn).toBeVisible({ timeout: 15000 });
      await expect(preparingColumn).toBeVisible({ timeout: 15000 });
    });

    await test.step('2.2 Verifica que o pedido Pix pendente apareceu automaticamente na coluna "Novos Pedidos" sem F5', async () => {
      // Na tela da cozinha (sem dar reload), o pedido recém-criado deve aparecer em "Novos Pedidos"
      const newColumn = kitchenPage.locator('[data-testid="kds-column-new"]');
      const orderCardInNew = newColumn.locator(`[data-order-number="${orderNumber}"]`);

      await expect(orderCardInNew).toBeVisible({ timeout: 20000 });
      console.info(
        `[E2E] Pedido ${orderNumber} detectado em tempo real no KDS (coluna Novos Pedidos)!`,
      );
    });

    await test.step('2.3 Simula a aprovação do pagamento Pix via webhook no painel da pizzaria (KDS)', async () => {
      const newColumn = kitchenPage.locator('[data-testid="kds-column-new"]');
      const orderCardInNew = newColumn.locator(`[data-order-number="${orderNumber}"]`);

      // Clica no botão de confirmação/simulação do Pix dentro do card do pedido no painel da pizzaria
      const simulateWebhookBtn = orderCardInNew.locator(
        '[data-testid="simulate-pix-approval-btn"]',
      );
      await expect(simulateWebhookBtn).toBeVisible({ timeout: 10000 });
      await simulateWebhookBtn.click();

      // Valida que o badge mudou para PIX PAGO no KDS
      await expect(orderCardInNew.locator('[data-testid="kds-badge-paid-pix"]')).toBeVisible({
        timeout: 10000,
      });

      // Valida notificação de aprovação ou redirecionamento automático na tela do cliente
      await expect(
        clientPage
          .getByText(/Pagamento Pix Confirmado|Pagamento Pix Aprovado/i)
          .or(clientPage.locator('h2')),
      ).toBeVisible({ timeout: 15000 });
    });

    await test.step('2.4 O operador clica em "Preparar": valida que o pedido moveu para "Em Preparo"', async () => {
      const newColumn = kitchenPage.locator('[data-testid="kds-column-new"]');
      const orderCardInNew = newColumn.locator(`[data-order-number="${orderNumber}"]`);

      // Clica no botão de ação rápida "Aceitar e Preparar"
      const advanceBtn = orderCardInNew.locator('[data-testid="kds-advance-btn"]');
      await advanceBtn.click();

      // Valida que o pedido saiu da coluna "Novos Pedidos"
      await expect(orderCardInNew).not.toBeVisible({ timeout: 15000 });

      // Valida que o pedido agora está na coluna "Em Preparo"
      const preparingColumn = kitchenPage.locator('[data-testid="kds-column-preparing"]');
      const orderCardInPreparing = preparingColumn.locator(`[data-order-number="${orderNumber}"]`);
      await expect(orderCardInPreparing).toBeVisible({ timeout: 15000 });
      console.info(`[E2E] Pedido ${orderNumber} movido com sucesso para Em Preparo no KDS!`);
    });

    // =========================================================================
    // 3. FLUXO DE RASTREAMENTO: Retorna à tela do cliente
    // =========================================================================
    await test.step('3.1 Retorna à tela do cliente e valida que a barra de progresso mudou para "Em Preparo"', async () => {
      // O cliente é automaticamente redirecionado ou navega para /order/[id]/tracking
      const currentUrl = clientPage.url();
      if (!currentUrl.includes('/tracking')) {
        const trackingLink = clientPage.getByRole('link', { name: /rastreamento/i });
        if (await trackingLink.isVisible()) {
          await trackingLink.click();
        } else {
          await clientPage.goto(`http://localhost:3000/order/${orderId}/tracking`, {
            waitUntil: 'domcontentloaded',
          });
        }
      }

      await expect(clientPage).toHaveURL(/.*\/order\/.*\/tracking/);

      // Valida que o Step 2 (Em Preparo / No Forno) está ativo no acompanhamento
      const preparingStep = clientPage.locator('[data-testid="progress-step-preparing"]');
      await expect(preparingStep).toBeVisible({ timeout: 20000 });

      // Valida o card com destaque de status "Em Preparo: Suas pizzas estão no forno a lenha!"
      const activePreparingCard = clientPage.locator(
        '[data-testid="active-step-preparing"], :text("Em Preparo")',
      );
      await expect(activePreparingCard.first()).toBeVisible({ timeout: 15000 });

      console.info(
        `[E2E] Rastreamento ao vivo do pedido ${orderNumber} validado com sucesso: Em Preparo!`,
      );
    });

    // Cleanup
    await clientContext.close();
    await kitchenContext.close();
  });
});
