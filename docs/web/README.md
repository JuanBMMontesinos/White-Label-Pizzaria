# Fase 3 — Ecossistema de Interfaces Web e Testes E2E

> **Status:** Concluído e Validado em Produção  
> **Versão:** 3.0 (Fase 3 - Frontends Web, KDS, PDV, Backoffice & Automação E2E)  
> **Framework:** Next.js 15 (App Router), React 18, TypeScript 5, Tailwind CSS, Playwright

---

## 🏛️ 1. Visão Geral da Fase 3

A **Fase 3** do projeto consolida toda a camada de apresentação e interação humana da plataforma White-Label Pizzaria SaaS. Ela abrange três aplicações web independentes operando no mesmo monorepo Turborepo, integradas a um backend centralizado e validadas por uma suite de testes End-to-End (E2E) com Playwright:

```mermaid
graph TD
    subgraph Consumidor ["1. Experiência do Cliente"]
        WebClient["apps/web-client (Port 3000)<br>• Storefront do Restaurante<br>• Montador Fracionado de Pizzas<br>• Carrinho & Checkout Pix BACEN<br>• Rastreamento ao Vivo (Zero-F5)"]
    end

    subgraph Operacional ["2. Operação do Restaurante"]
        WebPizzariaKDS["apps/web-pizzaria (Port 3001)<br>• KDS Kanban Cozinha & Forno<br>• Alertas Sonoros Web Audio API<br>• Impressão Térmica ESC/POS"]
        WebPizzariaPDV["apps/web-pizzaria (Port 3001)<br>• PDV Balcão & Teleatendimento<br>• Fechamento Cego de Caixa<br>• Pausa de Itens em Tempo Real"]
        WebPizzariaPedidos["apps/web-pizzaria (Port 3001)<br>• Central de Consulta de Pedidos & Auditoria<br>• Raio-X, Reimpressão 80mm/58mm & CSV"]
        WebPizzariaClientes["apps/web-pizzaria (Port 3001)<br>• Gestão de Clientes & CRM Integrado<br>• Provisionamento Transparente & 1-Click PDV"]
        WebPizzariaUsuarios["apps/web-pizzaria (Port 3001)<br>• Gestão de Equipe & Usuários (/usuarios)<br>• Matriz RBAC Granular (36 Permissões)<br>• Bloqueio Imediato & Auditoria LGPD"]
        WebPizzariaCanais["apps/web-pizzaria (Port 3001)<br>• Canais & Atendente IA (/canais)<br>• Conexão QR Code WhatsApp & Telegram<br>• Live Chat & Transbordo Humano com Web Audio"]
    end

    subgraph SaaS ["3. Gestão SaaS B2B"]
        BackofficeAdmin["apps/backoffice-admin (Port 3002)<br>• Onboarding & Gestão de Tenants<br>• Planos de Assinatura & Faturamento<br>• Motor de Split de Pagamentos BACEN<br>• Painel Executivo de GMV & BI"]
    end

    subgraph Qualidade ["4. Garantia de Qualidade (QA)"]
        PlaywrightE2E["tests/e2e/order-lifecycle.spec.ts<br>• Testes E2E de Ciclo Completo<br>• Simulação Webhook Bancário<br>• Telemetria Realtime WebSocket"]
    end

    WebClient <--> WebPizzariaKDS
    WebPizzariaPDV --> WebPizzariaKDS
    WebPizzariaPedidos --> WebPizzariaKDS
    WebPizzariaClientes --> WebPizzariaPDV
    WebPizzariaUsuarios --> WebPizzariaPDV
    BackofficeAdmin --> WebClient
    BackofficeAdmin --> WebPizzariaKDS
    PlaywrightE2E --> WebClient
    PlaywrightE2E --> WebPizzariaKDS
```

---

## 📚 2. Índice da Documentação Técnica da Fase 3

A documentação desta fase foi dividida em guias especializados para atender diferentes perfis de engenharia e operação:

| Documento                                                                                 | Público-Alvo                          | Descrição e Principais Tópicos                                                                                                                                                                                                                                                                                                                                                    |
| :---------------------------------------------------------------------------------------- | :------------------------------------ | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Guia de Arquitetura do Web-Client](client-architecture.md)                               | Engenheiros Frontend, Tech Leads      | Arquitetura Next.js 15 RSC, resolução multi-tenant por subdomínio/query, SEO estruturado Schema.org, modelo matemático de pizzas fracionadas (`highest` vs `weighted_average`), matriz de checkout (Delivery vs Retirada no Balcão), geração de Pix TLV/CRC16 e telemetria WebSocket.                                                                                             |
| [Manual Operacional da Cozinha e Caixa](kds-operator-manual.md)                           | Gerentes de Loja, Pizzaiolos, Caixas  | Manual completo de uso do KDS (Kanban 3 etapas, SLA cromático, sintetizador de áudio Web Audio), impressão térmica ESC/POS 80mm/58mm, operação rápida do PDV de Balcão com atalhos (<kbd>F2</kbd>-<kbd>F8</kbd>), sangrias, suprimentos, fechamento cego de caixa e pausa rápida de insumos.                                                                                      |
| [Guia da Central de Pedidos e Histórico](orders-management-guide.md)                      | Gestores de Loja, Atendimento, Caixas | Central de consulta e histórico de pedidos (`/pedidos`), Raio-X minucioso de comandas com pizzas fracionadas e observações culinárias, reimpressão térmica ESC/POS (80mm/58mm), fluxo de cancelamento seguro com justificativa obrigatória no histórico e auditoria, atalhos operacionais (<kbd>F8</kbd>/<kbd>ESC</kbd>) e exportação de relatórios em CSV compatíveis com Excel. |
| [Manual de Gestão de Clientes e CRM](customers-management.md)                             | Gestores de Loja, Atendentes, Caixas  | Gestão completa de clientes (`/clientes`), busca em tempo real com debounce (WhatsApp/Nome/E-mail), filtros por bairro e completude de endereço, inclusão com auto-preenchimento de CEP (ViaCEP com cache 24h), provisionamento transparente de identidade via Service Role, histórico de pedidos (LTV), contato rápido via WhatsApp Web e lançamento em 1 clique no PDV Balcão.  |
| [Manual de Gestão de Usuários e Controle de Acessos (RBAC)](users-and-rbac-management.md) | Gestores de Loja, Administradores     | Gestão completa de colaboradores e equipe (`/usuarios`), provisionamento autônomo de contas, geração de senhas temporárias, matriz interativa RBAC com 36 permissões em 12 domínios operacionais, customização individual (+/-), bloqueio imediato (`is_active = false`) via middleware e auditoria imutável LGPD (`audit_logs`).                                                 |
| [Manual de Canais de Atendimento & Transbordo Humano](channels-and-agent-guide.md)        | Gestores de Loja, Atendentes          | Gestão de canais (`/canais`), conexão de instâncias dedicadas de WhatsApp (Evolution API v2 via QR Code), bot do Telegram, personalização do agente IA Luigi, Live Chat com mensagens em tempo real, alerta sonoro Web Audio API e transbordo humano instantâneo.                                                                                                                 |
| [Guia do Backoffice Administrativo SaaS](backoffice-guide.md)                             | Gestores de SaaS, Suporte, Finanças   | Governança RBAC (`superadmin` vs franquias), esteira de onboarding de novos estabelecimentos, planos recorrentes, motor de split homologado pelo BACEN (take-rate 2% a 5% + R$ 0,75 fixo) e dashboards executivos de GMV.                                                                                                                                                         |
| [Gestão de Cardápio & Fotos com IA](cardapio-crud.md)                                     | Gestores de Loja, Administradores     | CRUD completo de produtos, validação estrita de exclusão apenas para itens nunca vendidos (checagem de vendas em `order_items`), fotos gastronômicas por IA (Google GenAI / Imagen 3), filtros avançados, busca, ordenação e paginação.                                                                                                                                           |
| [Guia de Testes E2E com Playwright](e2e-testing-guide.md)                                 | Engenheiros de QA, DevOps             | Especificação da suite de testes de ciclo de vida completo (`order-lifecycle.spec.ts`), emulação multi-janela, simulação de webhooks bancários, estratégias anti-flakiness e comandos de execução headless e UI.                                                                                                                                                                  |

---

## 🚀 3. Matriz de Aplicações, Subdomínios Locais e Produção (Vercel)

| Aplicação              | Diretório               | Subdomínios Locais (Desenvolvimento — Wildcard `*.localhost`)                                                                                                                   | Domínios em Produção (Vercel)                                                                                                                             | Usuário Alvo                              | Tecnologias Principais                         |
| :--------------------- | :---------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | :-------------------------------------------------------------------------------------------------------------------------------------------------------- | :---------------------------------------- | :--------------------------------------------- |
| **`web-client`**       | `apps/web-client`       | `http://pizzaria-teste-online.localhost:3000`<br>`http://forneria-napoletana.localhost:3000`<br>`http://don-corleone-pizzaria.localhost:3000`<br>`http://<slug>.localhost:3000` | `https://pizzaria-teste-online.vercel.app`<br>`https://forneria-napoletana.vercel.app`<br>`https://don-corleone-pizzaria.vercel.app`                      | Consumidor Final                          | Next.js 15, Zustand, Supabase Realtime, QRCode |
| **`web-pizzaria`**     | `apps/web-pizzaria`     | `http://pizzaria-teste-online.localhost:3001`<br>`http://forneria-napoletana.localhost:3001`<br>`http://don-corleone-pizzaria.localhost:3001`<br>`http://<slug>.localhost:3001` | `https://pizzaria-teste-online-gestao.vercel.app`<br>`https://forneria-napoletana-gestao.vercel.app`<br>`https://don-corleone-pizzaria-gestao.vercel.app` | Gestor, Atendimento, Cozinha e Entregador | Next.js 15, RBAC Multi-Tenant, Web Audio API   |
| **`backoffice-admin`** | `apps/backoffice-admin` | `http://localhost:3002`                                                                                                                                                         | `https://pizzaria-backoffice-admin.vercel.app`                                                                                                            | Dono do SaaS (`superadmin`)               | Next.js 15, Recharts, Supabase Auth/RLS        |

---

## 🌐 4. Publicação Multi-Tenant do `web-pizzaria` na Vercel

Como os subdomínios base (`pizzaria-teste-online.vercel.app`, `forneria-napoletana.vercel.app`, `don-corleone-pizzaria.vercel.app`) já estão atribuídos ao projeto `web-client` na Vercel, o projeto `web-pizzaria` utiliza subdomínios com sufixo operacional (`-gestao.vercel.app`, `-admin.vercel.app` ou `-painel.vercel.app`). A função [`normalizeOperationalSlug`](file:///d:/IAProjects/Pizzaria/apps/web-pizzaria/src/lib/rbac.ts) remove automaticamente o sufixo e resolve o tenant correspondente no Supabase.

### Configuração do Projeto na Vercel (`apps/web-pizzaria`)

- **Framework Preset:** `Next.js`
- **Root Directory:** `apps/web-pizzaria`
- **Build Command:** `cd ../.. && pnpm turbo run build --filter=@pizzaria/web-pizzaria`
- **Install Command:** `pnpm install --frozen-lockfile`
- **Output Directory:** `.next`
- **Variáveis de Ambiente:** `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` e `GEMINI_API_KEY`.
- **Domínios (`Settings > Domains`):**
  - `pizzaria-teste-online-gestao.vercel.app`
  - `forneria-napoletana-gestao.vercel.app`
  - `don-corleone-pizzaria-gestao.vercel.app`
- **Supabase Auth (`Authentication > URL Configuration > Redirect URLs`):**
  - `https://pizzaria-teste-online-gestao.vercel.app/**`
  - `https://forneria-napoletana-gestao.vercel.app/**`
  - `https://don-corleone-pizzaria-gestao.vercel.app/**`

### 4.1 Identidade Visual e Favicon do `web-pizzaria`

Para assegurar uma identidade visual premium nos navegadores, abas e atalhos PWA dos operadores de caixa e KDS, o `apps/web-pizzaria` conta com um conjunto completo de assets de favicon e ícones:

- **Vector SVG (`src/app/icon.svg` e `public/icon.svg`):** Ícone vetorial em alta resolução com gradiente quente da marca (`#fa6f29` a `#c22700`), fatia de pizza detalhada com queijo derretido, pepperoni e manjericão, adaptável a telas Retina/HiDPI e modos claro/escuro.
- **Multi-Resolution ICO (`src/app/favicon.ico` e `public/favicon.ico`):** Arquivo binário ICO padrão contendo frames de 16×16, 32×32 e 48×48 para total compatibilidade com abas, barras de favoritos e atalhos de sistema operacional.
- **Apple Touch Icon (`src/app/apple-icon.png` e `public/apple-touch-icon.png`):** Ícone 180×180 para atalhos na tela de início de iPads/iPhones utilizados na expedição e atendimento.
- **Ícones PWA (`public/icon-192.png` e `public/icon-512.png`):** Resoluções 192×192 e 512×512 com suporte `maskable`.
- **Web App Manifest (`src/app/manifest.ts` e `public/site.webmanifest`):** Metadados PWA com `theme_color: #fa6f29` e `background_color: #181311`.
- **Integração no Layout (`src/app/layout.tsx`):** Declaração explícita no `generateMetadata` (`icons`, `manifest`) e tags `<link>` no `<head>` com `Viewport` definindo `themeColor: '#fa6f29'`.

### 4.2 Isolamento Estrito de Tenants no Login (`apps/web-pizzaria`)

Para atender aos mais altos requisitos de segurança multi-tenant, privacidade corporativa e conformidade B2B:

- **Em Produção (Vercel e Domínios Personalizados):**
  - O seletor/diretório de outras pizzarias no rodapé da tela de login (`DevPortalDirectory`) é **estritamente desativado** (`return null`).
  - Nenhuma lista de pizzarias clientes da plataforma é exposta publicamente. Cada estabelecimento acessa com exclusividade o seu próprio subdomínio ou domínio customizado (ex: `https://forneria-napoletana-gestao.vercel.app` ou `https://admin.fornerianapoletana.com.br`), garantindo **Zero Information Disclosure** e isolamento absoluto de marca.
- **Em Desenvolvimento Local (`localhost`, `127.0.0.1`, `*.localhost:3001`):**
  - O componente [`DevPortalDirectory`](file:///d:/IAProjects/Pizzaria/apps/web-pizzaria/src/components/auth/DevPortalDirectory.tsx) consulta dinamicamente o banco de dados Supabase via [`fetchDynamicPortalTenants()`](file:///d:/IAProjects/Pizzaria/apps/web-pizzaria/src/lib/portal-tenants.ts).
  - Todas as pizzarias ativas cadastradas são listadas em tempo real. Sempre que uma nova unidade for provisionada no Backoffice Master (`apps/backoffice-admin`), ela passa a constar automaticamente no diretório de desenvolvimento, com botão de recarga instantânea e fallback seguro para as sementes locais.

---

## 🌐 5. Publicação do Backoffice SaaS (`apps/backoffice-admin`) na Vercel

O **`apps/backoffice-admin`** é a torre de controle do Superadmin do SaaS e é publicado na Vercel mantendo o mesmo padrão de orquestração Turborepo do monorepo:

### Configuração do Projeto na Vercel (`apps/backoffice-admin`)

- **Framework Preset:** `Next.js`
- **Root Directory:** `apps/backoffice-admin`
- **Build Command:** `cd ../.. && pnpm turbo run build --filter=@pizzaria/backoffice-admin`
- **Install Command:** `pnpm install --frozen-lockfile`
- **Output Directory:** `.next`
- **Variáveis de Ambiente:**
  - `NEXT_PUBLIC_SUPABASE_URL`: Endpoint da instância Supabase
  - `NEXT_PUBLIC_SUPABASE_ANON_KEY`: Chave anônima para requisições de cliente
  - `SUPABASE_SERVICE_ROLE_KEY`: Chave de serviço necessária para provisionamento administrativo e auditoria
  - `NODE_ENV`: `production`
- **Domínios (`Settings > Domains`):**
  - `pizzaria-backoffice-admin.vercel.app` (ou domínio institucional dedicado `admin.suaplataforma.com.br`)
- **Supabase Auth (`Authentication > URL Configuration > Redirect URLs`):**
  - `https://pizzaria-backoffice-admin.vercel.app/**`
  - `https://pizzaria-backoffice-admin.vercel.app/login`

### 4.2 Arquitetura de Navegação Operacional: Sidebar Lateral Retrátil & Mobile Drawer

Para assegurar máxima usabilidade e eliminar problemas de quebra de layout ou barras de rolagem horizontais em monitores de PDV, tablets e smartphones, o `apps/web-pizzaria` adota um layout com **Sidebar Lateral Retrátil** integrada via [`OperationalNav`](file:///h:/IAProjects/Pizzaria/apps/web-pizzaria/src/components/OperationalNav.tsx):

- **Desktop (telas `>= 1024px`)**:
  - Sidebar fixa lateral à esquerda com dois estados: **Expandida** (`256px / w-64`) e **Colapsada** (`80px / w-20`).
  - Alternância instantânea via botão `<<` / `>>` ou atalho global de teclado <kbd>Ctrl+B</kbd> (ou <kbd>Cmd+B</kbd>), com persistência do estado no `localStorage` (`web_pizzaria_sidebar_collapsed`).
  - No modo colapsado, o logo da pizzaria fica centralizado sem cortes, os ícones contam com tooltips acessíveis nativos e indicadores visuais compactos de status (Live, IA, Predição, Yield, RBAC), e o rodapé exibe o avatar com iniciais e o botão de logout sem quebras ou truncamento de texto.
  - Topbar operacional superior limpa e contextual (identidade da pizzaria, status da unidade isolada, atalhos <kbd>F2</kbd>/<kbd>F8</kbd>, relógio em tempo real com pulso e logout rápido).
- **Mobile e Tablets (telas `< 1024px`)**:
  - A Topbar exibe um botão de menu hambúrguer ☰ que aciona um **Drawer Lateral Deslizante (Off-Canvas)** com backdrop escuro desfocado (`backdrop-blur-sm`).
  - Fechamento inteligente do Drawer ao tocar fora, pressionar <kbd>ESC</kbd> ou ao navegar para outra rota.
- **Agrupamento Semântico de Módulos (RBAC)**:
  - **Operação**: _KDS Cozinha (Live)_, _PDV Balcão (F2)_, _Fechamento de Caixa_, _Consulta de Pedidos (F8)_ e _Clientes_.
  - **Cardápio & Estoque**: _Cardápio Geral_ e _Pausa de Cardápio (Estoque 86)_.
  - **Inteligência Artificial**: _Canais & Live Chat (IA)_, _Estoque IA (Predição)_, _Preço Dinâmico (Yield)_ e _Importar com IA (OCR)_.
  - **Administração**: _Equipe & Acessos (RBAC)_.

---

## ⚡ 6. Comandos Rápidos de Execução

```bash
# Executar todas as aplicações em paralelo (Turborepo)
pnpm dev

# Executar a bateria de testes E2E com Playwright (Headless)
pnpm test:e2e

# Executar a bateria de testes E2E com interface interativa
pnpm test:e2e:ui

# Validar linting e tipagem estrita de todo o monorepo
pnpm lint && pnpm type-check

# Compilar todos os pacotes e bundles de produção
pnpm build
```
