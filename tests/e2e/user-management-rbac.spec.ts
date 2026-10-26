import { test, expect } from '@playwright/test';

/**
 * End-to-End (E2E) Test Suite: User Management & Role-Based Access Control (RBAC 2.0)
 *
 * Covers:
 * 1. Multi-Tenant Subdomain & Route RBAC Guards (admin allowed, kitchen restricted).
 * 2. Dashboard Navigation & RBAC Module Card Visibility.
 * 3. Deactivated Account Rejection & Notification (/login?error=account_deactivated).
 * 4. User Management Operational Interface (/usuarios): Form Modal & Audit Logs Modal.
 * 5. Granular Permissions Integration in Pedidos (/pedidos) and Clientes (/clientes).
 */

const BASE_URL_PIZZARIA = 'http://localhost:3001';

test.describe('Controle de Acessos Granular & Gestão de Usuários (RBAC)', () => {
  test('1. Dashboard: Card de Equipe & RBAC visível para Gestor e oculto para Cozinha', async ({
    browser,
  }) => {
    // Contexto 1: Administrador / Gestor
    const adminContext = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      extraHTTPHeaders: {
        'x-e2e-test': 'true',
        'x-user-role': 'tenant_admin',
      },
    });
    const adminPage = await adminContext.newPage();

    await test.step('1.1 Gestor visualiza card de Equipe, Usuários & Acessos no Dashboard', async () => {
      await adminPage.goto(`${BASE_URL_PIZZARIA}/?tenant=pizzaria-teste&role=tenant_admin`, {
        waitUntil: 'domcontentloaded',
      });

      const tenantTitle = adminPage.locator('[data-testid="dashboard-tenant-title"]');
      await expect(tenantTitle).toContainText(/Pizzaria Teste/i);

      const usuariosCard = adminPage.locator('[data-testid="dashboard-card-usuarios"]');
      await expect(usuariosCard).toBeVisible();
      await expect(usuariosCard).toContainText(/Equipe, Usuários & Acessos/i);
    });

    await adminContext.close();

    // Contexto 2: Cozinha / Pizzaiolo (sem permissão administrativa)
    const kitchenContext = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      extraHTTPHeaders: {
        'x-e2e-test': 'true',
        'x-user-role': 'kitchen',
      },
    });
    const kitchenPage = await kitchenContext.newPage();

    await test.step('1.2 Operador de Cozinha não vê o card de Equipe & RBAC no Dashboard', async () => {
      await kitchenPage.goto(`${BASE_URL_PIZZARIA}/?tenant=pizzaria-teste&role=kitchen`, {
        waitUntil: 'domcontentloaded',
      });

      const usuariosCard = kitchenPage.locator('[data-testid="dashboard-card-usuarios"]');
      await expect(usuariosCard).not.toBeVisible();
    });

    await kitchenContext.close();
  });

  test('2. Proteção de Rota: Middleware bloqueia acesso direto de Cozinha a /usuarios e redireciona', async ({
    browser,
  }) => {
    const kitchenContext = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      extraHTTPHeaders: {
        'x-e2e-test': 'true',
        'x-user-role': 'kitchen',
      },
    });
    const page = await kitchenContext.newPage();

    await test.step('2.1 Usuário com cargo de cozinha tenta acessar /usuarios diretamente', async () => {
      await page.goto(`${BASE_URL_PIZZARIA}/usuarios?tenant=pizzaria-teste&role=kitchen`, {
        waitUntil: 'domcontentloaded',
      });

      // RBAC middleware redireciona a cozinha para o seu destino padrão (/kds)
      await expect(page).toHaveURL(/.*\/kds.*/i);
    });

    await kitchenContext.close();
  });

  test('3. Bloqueio de Conta Desativada: Notificação explícita na tela de login', async ({
    browser,
  }) => {
    const context = await browser.newContext({
      viewport: { width: 1280, height: 800 },
    });
    const page = await context.newPage();

    await test.step('3.1 Acessa login com indicador de conta inativa/desativada', async () => {
      await page.goto(
        `${BASE_URL_PIZZARIA}/login?error=account_deactivated&tenant=pizzaria-teste`,
        {
          waitUntil: 'domcontentloaded',
        },
      );

      // Valida que o alerta explicativo sob desativação é apresentado
      const alert = page.locator('text=Sua conta de colaborador foi desativada pelo administrador');
      await expect(alert).toBeVisible();
    });

    await context.close();
  });

  test('4. Gestão de Usuários (/usuarios): Abertura do Modal de Novo Colaborador e Auditoria LGPD', async ({
    browser,
  }) => {
    const adminContext = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      extraHTTPHeaders: {
        'x-e2e-test': 'true',
        'x-user-role': 'tenant_admin',
      },
    });
    const page = await adminContext.newPage();

    await test.step('4.1 Gestor acessa tela de /usuarios', async () => {
      await page.goto(`${BASE_URL_PIZZARIA}/usuarios?tenant=pizzaria-teste&role=tenant_admin`, {
        waitUntil: 'domcontentloaded',
      });

      const heading = page.locator('h1');
      await expect(heading).toContainText(/Equipe & Gestão de Acessos/i);
    });

    await test.step('4.2 Abre modal de cadastro de novo colaborador', async () => {
      const newUserBtn = page.locator('[data-testid="new-user-button"]');
      await expect(newUserBtn).toBeVisible();
      await newUserBtn.click();

      const modal = page.locator('[data-testid="user-form-modal"]');
      await expect(modal).toBeVisible();
      await expect(modal).toContainText(/Novo Colaborador/i);

      // Fecha o modal
      const closeBtn = modal.getByRole('button', { name: /Fechar/i }).first();
      await closeBtn.click();
      await expect(modal).not.toBeVisible();
    });

    await test.step('4.3 Abre modal de histórico de auditoria LGPD', async () => {
      const auditBtn = page.locator('[data-testid="audit-logs-button"]');
      await expect(auditBtn).toBeVisible();
      await auditBtn.click();

      const auditModal = page.locator('[data-testid="audit-logs-modal"]');
      await expect(auditModal).toBeVisible();
      await expect(auditModal).toContainText(/Histórico de Auditoria/i);

      // Fecha o modal
      const closeBtn = auditModal.getByRole('button', { name: /Fechar/i }).first();
      await closeBtn.click();
      await expect(auditModal).not.toBeVisible();
    });

    await adminContext.close();
  });

  test('5. Controles Granulares: Módulos de Pedidos (/pedidos) e Clientes (/clientes)', async ({
    browser,
  }) => {
    const adminContext = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      extraHTTPHeaders: {
        'x-e2e-test': 'true',
        'x-user-role': 'tenant_admin',
      },
    });
    const page = await adminContext.newPage();

    await test.step('5.1 Gestor acessa /pedidos e valida permissões de exportação e ações', async () => {
      await page.goto(`${BASE_URL_PIZZARIA}/pedidos?tenant=pizzaria-teste&role=tenant_admin`, {
        waitUntil: 'domcontentloaded',
      });

      const pageHeading = page.locator('h1');
      await expect(pageHeading).toContainText(/Consulta & Histórico de Pedidos/i);

      // Botão de Exportar CSV presente para quem tem permissão orders.export_csv
      const exportBtn = page.getByRole('button', { name: /Exportar CSV/i }).first();
      await expect(exportBtn).toBeVisible();
    });

    await test.step('5.2 Gestor acessa /clientes e valida botão de novo cliente', async () => {
      await page.goto(`${BASE_URL_PIZZARIA}/clientes?tenant=pizzaria-teste&role=tenant_admin`, {
        waitUntil: 'domcontentloaded',
      });

      const pageHeading = page.locator('h1');
      await expect(pageHeading).toContainText(/Base de Clientes da Unidade/i);

      const novoClienteBtn = page.locator('#btn-novo-cliente');
      await expect(novoClienteBtn).toBeVisible();
      await novoClienteBtn.click();

      const modalDialog = page.locator('[data-testid="customer-form-modal"]');
      await expect(modalDialog).toBeVisible();
    });

    await adminContext.close();
  });
});
