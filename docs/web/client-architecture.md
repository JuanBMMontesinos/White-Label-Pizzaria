# Arquitetura do Web-Client (`apps/web-client`)

## 1. Visão Geral e Propósito

O `apps/web-client` é a aplicação de vitrine (_storefront_) e autoatendimento voltada ao consumidor final da plataforma White-Label Pizzaria SaaS. Desenvolvida sobre o **Next.js 15 (App Router)** com **React 18** e **TypeScript**, a aplicação foi projetada para entregar:

1. **Desempenho Extremo:** Carregamento inicial ultrarrápido com Server Components (RSC) e hidratação seletiva para garantir Core Web Vitals excelentes no mobile (LCP < 1.8s, CLS < 0.05).
2. **Multi-Tenancy Dinâmico:** Uma única base de código serve centenas de pizzarias franqueadas ou clientes independentes, identificando o estabelecimento via subdomínio (`bella-napoli.delivery.com`), domínio personalizado (`pizzariabellanapoli.com.br`) ou cabeçalhos injetados por reverse proxies (`x-tenant-slug`).
3. **Engenharia Culinária Fracionada:** Montador avançado de pizzas de múltiplos sabores (até 4 frações), bordas recheadas e regras de precificação configuráveis por tenant (Preço do Maior Sabor vs Média Ponderada).
4. **Checkout Otimizado com Pix Instantâneo:** Geração de BRCode EMV padrão Banco Central com chave Pix, QR Code em Canvas/SVG e monitoramento de pagamento em tempo real via WebSockets (Supabase Realtime).
5. **Rastreamento em Tempo Real:** Telemetria ponta a ponta com barra de progresso viva de 4 etapas (Confirmado, No Forno/Em Preparo, A Caminho/Pronto e Entregue) sem necessidade de recarregar a página (_Zero-F5_).

---

## 2. Estrutura de Diretórios e Componentes

```text
apps/web-client/
├── public/                     # Favicons, manifest e assets públicos estáticos
├── src/
│   ├── app/                    # Next.js App Router (Páginas, Layouts e Middlewares)
│   │   ├── api/                # Rotas internas de API (Backend for Frontend - BFF)
│   │   │   ├── cep/
│   │   │   │   └── route.ts    # Proxy interno de consulta ViaCEP com cache HTTP e proteção CSP
│   │   │   ├── customer-profile/
│   │   │   │   └── route.ts    # BFF (GET/PUT) para leitura e persistência de dados do cliente em public.tenant_customers
│   │   │   └── orders/
│   │   │       └── route.ts    # BFF Server-Side (Service Role) para criação de pedidos, vínculo customer_profile_id e consulta
│   │   ├── auth/
│   │   │   └── callback/
│   │   │       └── route.ts    # Rota de callback OAuth 2.0 PKCE (exchangeCodeForSession do Google Login)
│   │   ├── checkout/           # Fluxo de finalização de compra, login Google e endereço
│   │   │   └── page.tsx        # Formulário de entrega, cálculo de frete, login OAuth e pagamento
│   │   ├── order/[id]/         # Rotas dinâmicas de acompanhamento do pedido
│   │   │   ├── payment/        # Tela de pagamento Pix com QR Code e Copia-e-Cola
│   │   │   │   └── page.tsx
│   │   │   └── tracking/       # Acompanhamento do pedido ao vivo e dados do entregador
│   │   │       └── page.tsx
│   │   ├── globals.css         # Importações de design tokens e Tailwind CSS
│   │   ├── layout.tsx          # Layout raiz com fontes otimizadas e tema
│   │   └── page.tsx            # Landing page dinâmica renderizada no servidor (RSC)
│   ├── components/             # Componentes de interface do usuário
│   │   ├── CartDrawer.tsx      # Gaveta lateral interativa do carrinho de compras
│   │   ├── CustomerAccountModal.tsx # Modal "Minha Conta" (Login Google, Meus Dados/Endereço e Histórico por Pizzaria)
│   │   ├── PizzaBuilderModal.tsx # Modal interativo para montagem de pizza fracionada
│   │   └── StorefrontClient.tsx  # Vitrine de produtos com busca, filtros e acesso à conta do cliente
│   ├── lib/                    # Camada de lógica de domínio, serviços e integrações
│   │   ├── catalog.ts          # Resolução do catálogo do tenant (Supabase + fallback)
│   │   ├── customer-profile-service.ts # Serviço de sincronização do perfil/endereço do cliente com Supabase
│   │   ├── dynamic-pricing-client.ts # Funções puras de precificação dinâmica, floor price e normalização
│   │   ├── order-service.ts    # Lógica de criação de pedido, ViaCEP e gerador de Pix EMV
│   │   ├── tenant.ts           # Resolução de subdomínio, normalização de slugs, cabeçalhos e query params
│   │   ├── types.ts            # Tipagens do cardápio, produtos, dynamic pricing e tamanhos
│   │   ├── useOrderRealtime.ts # Hook de telemetria e sincronização WebSocket
│   │   ├── store/
│   │   │   └── useCartStore.ts # Gerenciador de estado do carrinho via Zustand (Persist)
│   │   └── supabase/           # Clientes SSR e Browser do Supabase (cookie sb-customer-auth-token)
│   └── middleware.ts           # Middleware de segurança, CSP e resolução de tenant
├── next.config.js              # Configurações de compilação, imagens e CSP
├── postcss.config.js           # Pipeline de transformação CSS
├── tailwind.config.ts          # Tokens de design do ecossistema @pizzaria/design-tokens
└── tsconfig.json               # Configurações estritas do TypeScript
```

---

## 3. Resolução Multi-Tenant e DevSecOps no Middleware

O arquivo [middleware.ts](file:///d:/IAProjects/Pizzaria/apps/web-client/src/middleware.ts) intercepta todas as requisições HTTP antes da renderização no Next.js. O fluxo de execução segue as melhores práticas de segurança corporativa OWASP e Multi-Tenancy:

```mermaid
flowchart TD
    Req[Requisição HTTP do Usuário] --> SecMid[Security Middleware: Rate-Limit & CSP Nonce]
    SecMid --> CheckBlocked{IP ou Rota Bloqueada?}
    CheckBlocked -- Sim --> ResBlocked[HTTP 429 / 403 Forbidden]
    CheckBlocked -- Não --> ResTenant[Resolve Tenant: Subdomínio / Header / Query]
    ResTenant --> InjectHeaders[Injeta x-tenant-slug e x-tenant-id nos Headers]
    InjectHeaders --> SyncAuth[Sincroniza Sessão Supabase SSR via Cookies Seguros]
    SyncAuth --> ForwardNext[Encaminha para Server Component RSC]
```

### 3.1 Resolução de Tenant Hierárquica (`resolveTenant`) e Normalização de Slugs (`normalizeTenantSlug`)

A resolução de tenant em [tenant.ts](file:///d:/IAProjects/Pizzaria/apps/web-client/src/lib/tenant.ts) suporta os três domínios oficiais em produção na Vercel e garante retrocompatibilidade automática com slugs legados através de `normalizeTenantSlug`:

| Estabelecimento                                   | Domínio de Produção (Vercel)                | Slug Oficial no Supabase | UUID do Tenant                         | Alias Legado Normalizado |
| :------------------------------------------------ | :------------------------------------------ | :----------------------- | :------------------------------------- | :----------------------- |
| **Pizzaria Teste \| Pedidos Online**              | `https://pizzaria-teste-online.vercel.app/` | `pizzaria-teste-online`  | `33333333-3333-3333-3333-333333333333` | `pizzaria-teste`         |
| **Forneria Napoletana Artesanal LTDA \| Pedidos** | `https://forneria-napoletana.vercel.app/`   | `forneria-napoletana`    | `11111111-1111-1111-1111-111111111111` | —                        |
| **Don Corleone Pizzaria Gourmet ME \| Pedidos**   | `https://don-corleone-pizzaria.vercel.app/` | `don-corleone-pizzaria`  | `22222222-2222-2222-2222-222222222222` | `don-corleone`           |

Ordem de precedência na resolução:

1. **Cabeçalho Explícito (`x-tenant-slug`):** Injetado por CDNs ou proxies reversos (ex: Cloudflare, Traefik, Kong).
2. **Parâmetro de Consulta (`?tenant=pizzaria-teste-online`):** Utilizado para ambientes de preview, testes de homologação e validações E2E automatizadas.
3. **Subdomínio Dinâmico:** Extrai o identificador do host (ex: `pizzaria-teste-online.vercel.app`, `forneria-napoletana.vercel.app` ou `don-corleone-pizzaria.vercel.app`). Subdomínios de sistema reservados como `www`, `admin`, `api` e `kds` são automaticamente ignorados.
4. **Cookie de Contexto (`pizzaria_tenant_slug`):** Mantém a continuidade do tenant durante redirecionamentos OAuth (`/auth/callback`) e rotas internas (`/checkout`).
5. **Fallback Padrão:** Assume a configuração do tenant modelo (`DEFAULT_TENANT_SLUG = 'bella-napoli'`), permitindo inicialização limpa em desenvolvimento.

### 3.2 Cabeçalhos de Segurança Injetados

- **Content-Security-Policy (CSP):** Criptograficamente protegido por _nonce_ randômico a cada requisição, restringindo a execução de scripts e prevenindo vetores de XSS.
- **Isolamento de Frames:** `X-Frame-Options: DENY` para evitar ataques de _clickjacking_.
- **MIME Sniffing:** `X-Content-Type-Options: nosniff`.
- **HSTS:** Força HTTPS estrito em ambientes de produção com preloading (`max-age=63072000; includeSubDomains; preload`).

### 3.3 Isolamento Criptográfico de Sessões e Cookies (`sb-customer-auth-token`)

A plataforma implementa segregação estrita de armazenamento de credenciais de autenticação entre os diferentes portais do monorepo, impedindo que a sessão de um colaborador autenticado no painel administrativo (`backoffice-admin`) ou de operações de cozinha/caixa (`web-pizzaria`) seja herdada na vitrine do consumidor (`web-client`):

| Aplicação                   | Cookie & Chave de Storage | Finalidade                                                       |
| :-------------------------- | :------------------------ | :--------------------------------------------------------------- |
| **`apps/web-client`**       | `sb-customer-auth-token`  | Sessões de clientes e autoatendimento na vitrine (OAuth/PKCE)    |
| **`apps/web-pizzaria`**     | `sb-pizzaria-auth-token`  | Sessões operacionais de gestores, atendentes, cozinha e motoboys |
| **`apps/backoffice-admin`** | `sb-admin-auth-token`     | Sessões privilegiadas de superadministradores do SaaS            |

No `apps/web-client`, os adaptadores SSR ([server.ts](file:///d:/IAProjects/Pizzaria/apps/web-client/src/lib/supabase/server.ts) e [middleware.ts](file:///d:/IAProjects/Pizzaria/apps/web-client/src/lib/supabase/middleware.ts)) preservam as opções de cookie nativas do `@supabase/ssr` (sem forçar `httpOnly: true` sobre `sb-customer-auth-token`), permitindo que o `createBrowserClient` no cliente hidrate imediatamente a sessão após o `exchangeCodeForSession` do fluxo Google OAuth 2.0 PKCE.

---

## 4. Estratégia de SEO Local e Rich Snippets

Para garantir que cada pizzaria do SaaS ranqueie nas primeiras posições do Google em pesquisas geolocalizadas (ex: _"melhor pizza artesanal em Moema"_, _"delivery pizza forneria"_), a aplicação implementa SEO estruturado automatizado:

### 4.1 Metatags Dinâmicas e OpenGraph

Cada tenant renderiza metadados personalizados com base em suas configurações no banco de dados:

- **Title Tag Dinâmica:** `<title>{tenant.businessName} • Pizzas Artesanais no Forno a Lenha</title>`
- **Meta Description:** Descrição detalhada dos ingredientes, tempo estimado de entrega e raio de atendimento.
- **Canonical URLs:** Apontando para o domínio próprio configurado ou subdomínio oficial do tenant.

### 4.2 Schema.org (JSON-LD) para Gastronomia e Restaurantes

A aplicação injeta JSON-LD estruturado na tag `<head>` no padrão `Restaurant` do Schema.org:

```json
{
  "@context": "https://schema.org",
  "@type": "Restaurant",
  "name": "Pizzaria Bella Napoli",
  "image": "https://images.unsplash.com/photo-1513104890138-7c749659a591",
  "servesCuisine": ["Pizza", "Italiana", "Artesanal"],
  "priceRange": "$$",
  "paymentAccepted": "Pix, Cartão de Crédito, Dinheiro",
  "currenciesAccepted": "BRL",
  "hasMenu": {
    "@type": "Menu",
    "name": "Cardápio Principal de Pizzas Artesanais",
    "hasMenuSection": [
      {
        "@type": "MenuSection",
        "name": "Pizzas Salgadas Tradicionais"
      }
    ]
  },
  "openingHoursSpecification": [
    {
      "@type": "OpeningHoursSpecification",
      "dayOfWeek": ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"],
      "opens": "18:00",
      "closes": "23:30"
    }
  ]
}
```

---

## 5. Montador de Pizza Fracionada (`PizzaBuilderModal`)

O componente [PizzaBuilderModal.tsx](file:///d:/IAProjects/Pizzaria/apps/web-client/src/components/PizzaBuilderModal.tsx) é o coração da experiência do usuário no cardápio de pizzarias. Ele resolve um problema complexo do e-commerce gastronômico brasileiro: a divisão de pizzas em frações com cálculo de preço transparente.

### 5.1 O Wizard em 3 Passos

1. **Passo 1 (Tamanho Dinâmico do Supabase):** O cliente seleciona entre os tamanhos ativos cadastrados pelo estabelecimento na tabela `public.pizza_sizes` (ex: `Broto`, `Média`, `Grande`, `Gigante`, `Família`). Cada tamanho define a quantidade de fatias (`slices`), o limite de frações (`max_flavors`) e o preço base da massa (`base_price`).
2. **Passo 2 (Sabores e Fatiamento Gráfico):**
   - O cliente define o número de sabores desejados (1 até o `max_flavors` do tamanho selecionado).
   - Um gráfico vetorial **SVG interativo** divide dinamicamente o disco da pizza em setores proporcionais (180° para 2 sabores, 120° para 3 sabores, 90° para 4 sabores).
   - O cliente clica no setor desejado no SVG ou na lista de frações e escolhe o sabor no catálogo com pesquisa por texto integrada.
   - O sistema valida visualmente os sabores selecionados e impede o avanço se houver frações pendentes.
3. **Passo 3 (Borda Recheada Dinâmica & Observações Específicas):**
   - Escolha da borda premium carregada dinamicamente da tabela `public.pizza_crusts` do tenant (com valores adicionais e seleção padrão configurados no Admin, mantendo `DEFAULT_CRUST_OPTIONS` apenas como fallback offline de resiliência).
   - Campo de observação individual por fração (ex: _"Sem cebola na metade Calabresa"_ e _"Massa bem assada"_), garantindo que a comanda da cozinha receba as especificações sem ambiguidades.

### 5.2 Modelos Matemáticos de Precificação Fracionada

Cada tenant pode operar sob um de dois modelos de precificação estabelecidos no mercado brasileiro:

#### Modelo A: Preço pelo Sabor de Maior Valor (`highest`)

O adicional da pizza é definido exclusivamente pelo sabor de maior valor agregado entre as frações selecionadas.
$$\text{Preço Final} = \text{Preço Base}(Tamanho) + \max(\text{Adicional}(Sabor_1), \dots, \text{Adicional}(Sabor_n)) + \text{Preço}(Borda)$$

_Exemplo:_

- Pizza Média (Base = R\$ 54,00)
- 1/2 Calabresa (Adicional = R\$ 0,00)
- 1/2 Quatro Queijos (Adicional = R\$ 5,00)
- Borda Catupiry (R\$ 10,00)
- **Total:** R\$ 54,00 + R\$ 5,00 + R\$ 10,00 = **R\$ 69,00**

#### Modelo B: Média Ponderada Proporcional (`weighted_average`)

O adicional é proporcional à fração ocupada por cada sabor:
$$\text{Preço Final} = \text{Preço Base}(Tamanho) + \sum_{i=1}^{n} \left(\text{Adicional}(Sabor_i) \times \text{Fração}_i\right) + \text{Preço}(Borda)$$

_Exemplo:_

- Pizza Média (Base = R\$ 54,00)
- 1/2 Calabresa (0,50 × R\$ 0,00 = R\$ 0,00)
- 1/2 Quatro Queijos (0,50 × R\$ 5,00 = R\$ 2,50)
- Borda Catupiry (R\$ 10,00)
- **Total:** R\$ 54,00 + R\$ 2,50 + R\$ 10,00 = **R\$ 66,50**

A interface exibe em tempo real um _banner_ explicativo da regra ativa do estabelecimento, evitando contestações e surpresas no checkout.

---

## 6. Fluxo de Checkout, Pagamento Pix e Rastreamento ao Vivo

### 6.1 Carrinho Reativo Multi-Tenant (`useCartStore`)

O gerenciamento de estado do carrinho adota arquitetura particionada por estabelecimento para garantir isolamento absoluto de pedidos entre franquias e pizzarias parceiras:

- **Particionamento por Tenant (`cartsByTenant: Record<string, CartItem[]>`):**
  - O estado do carrinho não utiliza uma lista global plana. Os itens são agrupados e indexados pela chave canônica do tenant (`cleanSlug`).
  - Ao alternar entre lojas (ex.: de `?tenant=pizzaria-teste` para `?tenant=forneria-napoletana`), o método `setActiveTenant(slug, id, name)` comuta o ponteiro para o sub-carrinho específico daquele estabelecimento.
  - Cada item adicionado ao carrinho recebe metadados obrigatórios de rastreabilidade (`tenantId` e `tenantSlug`).
  - As ações do Zustand (`items`, `subtotal`, `totalItems`, `addItem`, `removeItem`, `updateQuantity` e `clearCart`) operam estritamente no escopo do tenant ativo, impedindo que pizzas de diferentes pizzarias coexistam no mesmo carrinho ou sejam submetidas juntas no checkout.
- **Gaveta Lateral (`CartDrawer`):**
  - Exibe no topo a identificação visual da pizzaria ativa (`activeTenantName`).
  - Preserva o parâmetro de URL ao transitar para o checkout (`/checkout?tenant=${activeTenantSlug}`).
- **Persistência Segura:**
  - Baseado em **Zustand** com middleware `persist` no `localStorage` sob a chave `pizzaria_cart_storage`.
  - Hook `useCartHydrated` para evitar _hydration mismatch_ entre a renderização SSR e o cliente.

### 6.2 Isolamento de Dados Pessoais do Checkout e LGPD

- **Perfil do Consumidor e Endereço de Entrega Segregados por Tenant:**
  - O formulário de checkout persiste tanto a identificação do cliente (Nome, Telefone/WhatsApp e E-mail) quanto o endereço completo de entrega (`cep`, `street`, `number`, `neighborhood`, `city`, `state`, `complement`, `referencePoint`) no `localStorage` sob chave exclusiva por tenant: `pizzaria_customer_profile_${cleanTenantSlug}`.
  - **Auto-preenchimento Inteligente (Zero Redigitação):** Ao revisitar o checkout do mesmo estabelecimento, o formulário restaura automaticamente todos os campos de entrega e contato salvos, permitindo que clientes recorrentes concluam pedidos rapidamente sem precisar redigitar seus dados residenciais.
  - **Segregação Rigorosa e LGPD:** As informações salvas para uma pizzaria (Controlador A) nunca são compartilhadas ou pré-carregadas ao navegar pela vitrine de outra pizzaria da plataforma (Controlador B), cumprindo os requisitos de finalidade, não discriminação e limitação do tratamento.
- **Resolução Dinâmica e Síncrona do Tenant no Checkout:**
  - A rota `/checkout` lê o parâmetro de tenant (`?tenant=`), o `localStorage` (`pizzaria_active_tenant_slug`) ou o estado ativo do carrinho (`activeTenantSlug`), aplicando **imediatamente de forma síncrona** o fallback local em `tenantDetails` antes mesmo da conclusão da query assíncrona ao Supabase. Isso elimina janelas de dessincronização entre `tenantDetails.slug` e a partição ativa do `useCartStore`.
  - Estados de carrinho vazio ou botões de retorno ao cardápio preservam a navegação sob o mesmo tenant (`?tenant=...`).
- **Transmissão Direta para a Cozinha (KDS):**
  - A função de criação do pedido em [order-service.ts](file:///d:/IAProjects/Pizzaria/apps/web-client/src/lib/order-service.ts) emite broadcasts WebSocket no canal Supabase Realtime associado especificamente ao `tenant_id` do pedido, eliminando transmissões redundantes para identificadores fixos/mockados.

### 6.3 Validação de CEP, Preenchimento Automático e Arquitetura BFF

A busca e autocompletar de endereço operam sob uma arquitetura resiliente em camadas, garantindo compatibilidade com regras estritas de Content-Security-Policy (CSP) e alta responsividade de interface:

1. **Proxy Interno Server-Side (BFF - `/api/cep`):**
   - Implementado em [apps/web-client/src/app/api/cep/route.ts](file:///d:/IAProjects/Pizzaria/apps/web-client/src/app/api/cep/route.ts).
   - O navegador faz a requisição para a rota interna da própria aplicação (`/api/cep?cep=00000000`), evitando bloqueios de extensões de navegador (AdBlockers/Brave Shields), restrições de CORS e violações de CSP (`connect-src`).
   - O servidor Next.js valida o CEP (8 dígitos numéricos), executa a requisição ao serviço ViaCEP com timeout de segurança (6s via `AbortController`) e injeta cabeçalhos de cache:
     `Cache-Control: public, s-maxage=86400, stale-while-revalidate=43200`.
   - CEPs consultados recentemente são servidos instantaneamente pelo cache de borda.

2. **Resiliência e Fallback Duplo ([order-service.ts](file:///d:/IAProjects/Pizzaria/apps/web-client/src/lib/order-service.ts)):**
   - A função `fetchAddressByCep` tenta primeiramente a rota interna `/api/cep`. Se houver qualquer falha ou indisponibilidade pontual do endpoint interno, há um fallback automático direto para a API pública do ViaCEP.
   - A política de CSP configurada em [packages/security/src/headers.ts](file:///d:/IAProjects/Pizzaria/packages/security/src/headers.ts) e repassada pelo [apps/web-client/src/middleware.ts](file:///d:/IAProjects/Pizzaria/apps/web-client/src/middleware.ts) inclui explicitamente `https://viacep.com.br` na diretiva `connect-src`, permitindo que o fallback direto funcione sem bloqueios de segurança no browser.

3. **UX Aprimorada do Botão e Input ([checkout/page.tsx](file:///d:/IAProjects/Pizzaria/apps/web-client/src/app/checkout/page.tsx)):**
   - **Busca Automática no 8º Dígito:** Ao terminar de digitar os 8 dígitos do CEP, a busca é disparada automaticamente sem exigir cliques.
   - **Ação Dedicada do Botão "Buscar CEP":** A função `handleSearchCep` opera de forma independente do evento de digitação (`onChange`). Se o usuário clicar no botão com o campo vazio ou menos de 8 dígitos, o botão não fica inerte: exibe uma mensagem amigável no formulário (_"Por favor, digite um CEP válido com 8 dígitos."_) e transfere o foco de digitação para o campo.
   - **Prevenção de Submissão Precoce (<kbd>Enter</kbd>):** O campo de CEP conta com tratamento do evento `onKeyDown`, interceptando a tecla `Enter` com `e.preventDefault()` para acionar a busca de CEP em vez de submeter o formulário de pedido inteiro prematuramente.
   - **Feedback Visual de Estado:** Durante a busca, o botão assume estado de carregamento com spinner circular animado, rótulo alterado para _"Buscando..."_ e cursor de espera (`disabled:cursor-wait disabled:opacity-50`). Ao encontrar o endereço, preenche logradouro, bairro, cidade e estado, movendo automaticamente o foco para o campo "Número".

4. **Cálculo de Frete Dinâmico:**
   - Com o endereço confirmado, a função `calculateDeliveryFreight` recalcula o frete em tempo real, aplicando frete grátis para pedidos com subtotal a partir de R$ 120,00 ou estimativa de tempo e taxa com base na faixa de CEP.

### 6.4 Matriz de Modalidades de Pedido e Pagamento (Delivery vs. Retirada no Balcão)

O fluxo de checkout ([apps/web-client/src/app/checkout/page.tsx](file:///d:/IAProjects/Pizzaria/apps/web-client/src/app/checkout/page.tsx)) opera sob uma matriz dinâmica de regras de negócio que vincula o **Tipo de Pedido** (`deliveryType`) às **Formas de Pagamento Permitidas** (`paymentMethod`):

| Modalidade de Pedido (`deliveryType`) | Formas de Pagamento Habilitadas                                                                                     | Comportamento de Interface e Validação                                                                                                                                                                                                                                                                                                                      |
| :------------------------------------ | :------------------------------------------------------------------------------------------------------------------ | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Entrega (`delivery`)**              | • Pix Instantâneo (Online)<br>• Cartão de Crédito Online (Tokenizado)<br>• Na Entrega (`cash` / `card_on_delivery`) | Exibe as 3 opções no grid de pagamento. Ao selecionar "Na Entrega", habilita o submenu presencial (Maquininha de Cartão levada pelo motoboy ou Dinheiro em Espécie com cálculo de troco). Exige endereço e CEP válidos.                                                                                                                                     |
| **Retirar na Loja (`takeaway`)**      | • Pix Instantâneo (Online)<br>• Cartão de Crédito Online (Tokenizado)                                               | **Restrição Antifraude/Desperdício:** A opção presencial "Na Entrega" é estritamente ocultada da interface. O grid se autoajusta para 2 colunas e renderiza um aviso informativo contextual:<br>_“Para pedidos com retirada no balcão, o pagamento é realizado online (Pix ou Cartão) para agilizar e garantir o início imediato do preparo da sua pizza.”_ |

#### Mecanismos de Blindagem e Consistência de Estado (Zero Glitch):

1. **Fallback Automático via Efeito Reativo:** Se o consumidor estiver com a forma de pagamento presencial selecionada na aba Delivery e alternar para a aba "Retirar na Loja", um `useEffect` reverte imediatamente o estado `paymentMethod` para `'pix'`.
2. **Validação Estrita de Formulário (`isPaymentValid`):** A flag de submissão do formulário verifica `deliveryType === 'delivery' || paymentMethod !== 'cash'`, impedindo qualquer tentativa de submeter pedidos takeaway com pagamento presencial.
3. **Proteção no Handler de Submissão (`handleConfirmOrder`):** Na montagem da carga útil enviada para a API, qualquer tentativa anômala de submeter `cash` associado a `takeaway` é convertida com segurança para `'pix'`.
4. **Alinhamento na Telemetria e Tracking ([apps/web-client/src/app/order/[id]/tracking/page.tsx](file:///d:/IAProjects/Pizzaria/apps/web-client/src/app/order/%5Bid%5D/tracking/page.tsx)):** A tela de rastreamento do pedido reflete terminologias coerentes com o contexto ("Pendente na Retirada" ou "Pago", sem referências a motoboy ou entrega residencial).
5. **Blindagem de Transição Pós-Submissão (`redirectingOrder` vs `clearCart`):** Ao concluir `createOrder(...)` em `handleConfirmOrder`, o estado `redirectingOrder` é registrado **antes** da chamada síncrona `clearCart(resolvedTenantSlug)`. Como o Zustand zera `items` sincronamente enquanto o `router.push(...)` do Next.js App Router realiza a transição de rota de forma assíncrona, a guarda `if (redirectingOrder || (isSubmitting && items.length === 0))` intercepta a re-renderização antes de `if (items.length === 0)`, exibindo uma tela dedicada de transição (_"Gerando seu QR Code Pix..."_ / _"Confirmando seu pedido..."_ com botão de fallback direto) e impedindo que o card de _"Seu carrinho está vazio"_ apareça após o clique em pagar.
6. **Recuperação Automática de Pedido Pendente ou em Andamento ao Reabrir `/checkout`:** Caso o usuário recarregue ou reabra diretamente o link `/checkout` após o carrinho já ter sido esvaziado pela confirmação do pedido, o estado de carrinho vazio consulta `getLatestOrderId(tenantId)` e `getOrderFromStorage()`. Se existir um pedido Pix com `status === 'pending_payment'`, a tela apresenta o botão _"Abrir QR Code Pix do Pedido #..."_; se o pedido já estiver em produção ou entrega (`confirmed`, `preparing`, `ready_for_pickup`, `in_transit`), exibe o botão _"Acompanhar Pedido #... ao Vivo"_.

### 6.5 Geração de Pix EMV Compatível com BACEN

A função `generatePixBrCode` em [order-service.ts](file:///d:/IAProjects/Pizzaria/apps/web-client/src/lib/order-service.ts) implementa a especificação completa de TLV (Tag-Length-Value) do Banco Central com checksum CRC16-CCITT:

1. `Payload Format Indicator` (Tag 00 = "01")
2. `Merchant Account Information` (Tag 26 com GUI "BR.GOV.BCB.PIX" e chave Pix)
3. `Merchant Category Code` (Tag 52 = "0000")
4. `Transaction Currency` (Tag 53 = "986" - BRL)
5. `Transaction Amount` (Tag 54 com valor formatado)
6. `Country Code` (Tag 58 = "BR")
7. `Merchant Name` e `City` (Tags 59 e 60, sem acentuação)
8. `Additional Data Field / TxID` (Tag 62 com número do pedido)
9. `CRC16 Checksum` (Tag 6304 calculada com polinômio 0x1021)

O código gerado é renderizado simultaneamente como imagem QR Code via biblioteca `qrcode` e disponibilizado em campo de texto com botão de "Copiar Código Pix" com retorno tátil (_vibration_) e visual.

### 6.6 Persistência BFF Server-Side e Telemetria em Tempo Real (Sem Painéis de Simulação no Cliente)

Para garantir separação estrita de responsabilidades entre a vitrine do consumidor (`apps/web-client`) e a operação administrativa da pizzaria (`apps/web-pizzaria`), as telas do cliente ([payment/page.tsx](file:///d:/IAProjects/Pizzaria/apps/web-client/src/app/order/%5Bid%5D/payment/page.tsx) e [tracking/page.tsx](file:///d:/IAProjects/Pizzaria/apps/web-client/src/app/order/%5Bid%5D/tracking/page.tsx)) **não expõem nenhum painel ou botão de simulação de webhook ou avanço de status**. Toda confirmação de pagamento Pix (ou simulação de webhook em homologação) e progressão de etapas ocorre exclusivamente no painel da pizzaria (`/kds` e `/caixa`).

1. **Persistência Server-Side de Pedidos Guest (`/api/orders`):**
   - Implementada em [apps/web-client/src/app/api/orders/route.ts](file:///d:/IAProjects/Pizzaria/apps/web-client/src/app/api/orders/route.ts) utilizando `SUPABASE_SERVICE_ROLE_KEY` no servidor Next.js.
   - Permite que clientes em autoatendimento sem login prévio (_guest checkout_) gravem pedidos diretamente em `public.orders` com `order_number`, `status` (`pending_payment` para Pix ou `confirmed` para demais modalidades), metadados completos de itens (`_orderItems`), payload Pix (`_pix`) e itens serializados para o KDS (`_kdsItems`), contornando com segurança as restrições de RLS anônimo.
2. **Sincronização Híbrida Tripla (`useOrderRealtime`):**
   - O hook [useOrderRealtime.ts](file:///d:/IAProjects/Pizzaria/apps/web-client/src/lib/useOrderRealtime.ts) mantém a tela do cliente sincronizada em tempo real através de três canais complementares:
     - **Supabase Realtime Broadcast:** Escuta eventos `STATUS_CHANGED`, `PIX_PAID` e `COURIER_ASSIGNED` no canal `order:{orderId}:tracking`.
     - **Supabase Postgres Changes:** Escuta `UPDATE` diretamente na linha correspondente de `public.orders`.
     - **Polling Leve via BFF (`GET /api/orders?id=...`):** Verifica alterações de `status`, `payment_status` e dados do entregador a cada 2 segundos e sincroniza imediatamente o `localStorage` do cliente (`saveOrderToStorage`). Caso o `localStorage` esteja vazio (ex.: cliente abriu o link em outro navegador), reconstrói automaticamente o pedido via `hydrateOrderFromDbRow`.
3. **Transição Automática da Tela Pix para o Rastreamento:**
   - Assim que o operador da pizzaria confirma o pagamento Pix no **KDS** (`/kds`) ou no **Caixa** (`/caixa`) — ou quando o webhook bancário liquida a cobrança —, a tela `/order/[id]/payment` do cliente detecta `paymentStatus = 'paid'` / `status = 'confirmed'`, exibe o banner de aprovação e redireciona automaticamente o consumidor para `/order/[id]/tracking`.
4. **Etapas da Timeline no Rastreamento ao Vivo:**
   - **Etapa 1: Confirmado** (Pagamento aprovado e pedido na fila da cozinha)
   - **Etapa 2: No Forno / Em Preparo** (Pizzaiolo clicou em _"Aceitar e Preparar"_ no KDS)
   - **Etapa 3: A Caminho / Pronto** (Pedido pronto ou despachado com dados do entregador/veículo)
   - **Etapa 4: Entregue** (Operador confirmou a entrega final no KDS)

### 6.7 Recuperação de QR Code Pix e Rastreamento quando o Cliente Fecha a Janela (Fluxo WhatsApp Sem Login)

Como as compras realizadas pelo link do WhatsApp ocorrem sem criação de conta ou senha (_guest checkout_), a vitrine ([StorefrontClient.tsx](file:///d:/IAProjects/Pizzaria/apps/web-client/src/components/StorefrontClient.tsx)) e o BFF ([/api/orders](file:///d:/IAProjects/Pizzaria/apps/web-client/src/app/api/orders/route.ts)) contam com três mecanismos integrados para que o cliente nunca perca o acesso ao QR Code Pix ou ao rastreamento caso feche a aba do navegador:

1. **Barra Automática de Pedido em Andamento no Topo do Cardápio (`data-testid="active-order-recovery-banner"`):**
   - Ao clicar novamente no link do cardápio no WhatsApp (`/?tenant=...`), o componente `StorefrontClient` verifica automaticamente `getLatestOrderForTenant(tenant.id)` (ou consulta o telefone salvo em `pizzaria_customer_profile_${slug}`) e sincroniza o status em tempo real com `GET /api/orders`:
     - Se o pedido estiver com **`status === 'pending_payment'`**, exibe uma barra âmbar em destaque logo abaixo do cabeçalho com o botão **"📱 Abrir QR Code Pix"** (`data-testid="recover-pix-qrcode-btn"`), levando de volta a `/order/[id]/payment`.
     - Se o pedido estiver em andamento (**`received`**, **`confirmed`**, **`preparing`**, **`ready_for_pickup`**, **`in_transit`**), exibe uma barra verde com o status atualizado ao vivo e o botão **"🛵 Acompanhar Pedido ao Vivo"** (`data-testid="recover-order-tracking-btn"`), levando a `/order/[id]/tracking`.
2. **Botão e Modal `"📦 Acompanhar Pedido"` por WhatsApp/Telefone ou Nº do Pedido (`data-testid="open-order-lookup-btn"`):**
   - Disponível permanentemente no cabeçalho da vitrine (ao lado do botão do Carrinho).
   - Caso o cliente tenha trocado de navegador/celular ou o WebView do WhatsApp tenha limpado o `localStorage`, basta digitar o **número de WhatsApp/Telefone** informado na compra (ex: `(11) 98765-4321`) ou o **número do pedido** (ex: `#1045`).
   - A função `lookupCustomerOrders` consulta `GET /api/orders?tenantId=...&phone=...&orderNumber=...`, reconstrói o pedido completo a partir do banco de dados via `hydrateOrderFromDbRow` (incluindo QR Code Pix, Copia-e-Cola, itens e endereço) e permite abrir imediatamente o QR Code Pix ou o Rastreamento ao Vivo.
3. **Hidratação Server-Side Transparente (`hydrateOrderFromDbRow`):**
   - Mesmo que o cliente abra diretamente `/order/[id]/payment` ou `/order/[id]/tracking` em um dispositivo sem `localStorage` prévio, o hook `useOrderRealtime` hidrata todos os dados do pedido diretamente da resposta do endpoint `/api/orders?id=...`.

### 6.8 Canal Direto de Suporte e Pós-Venda (WhatsApp Dinâmico)

Na tela de rastreamento `/order/[id]/tracking`, o botão de suporte via WhatsApp resolve dinamicamente as informações do estabelecimento responsável pelo pedido (`tenant.business_name` e `tenant.phone`), gerando um link direto `https://wa.me/...` com mensagem pré-formatada referenciando o número do pedido em questão. Isso substitui textos estáticos genéricos por um canal oficial e personalizado de cada pizzaria parceira.

---

## 7. Autenticação Google OAuth 2.0 (PKCE), Persistência em Banco e Área "Minha Conta" Isolada por Pizzaria

### 7.1 Arquitetura Multi-Domínio OAuth 2.0 (Google Cloud & Supabase Auth)

Para suportar o login social com Google nos três domínios de produção simultaneamente sem perda de contexto do estabelecimento:

1. **Google Cloud Console (`APIs & Services > Credentials > OAuth 2.0 Client ID`):**
   - **Authorized JavaScript origins:**
     - `https://pizzaria-teste-online.vercel.app`
     - `https://forneria-napoletana.vercel.app`
     - `https://don-corleone-pizzaria.vercel.app`
     - `http://localhost:3000` (desenvolvimento local)
   - **Authorized redirect URIs:**
     - `https://ggzswfbptadqtmfhcwgs.supabase.co/auth/v1/callback`
2. **Supabase Dashboard (`Authentication > URL Configuration`):**
   - **Site URL:** `https://forneria-napoletana.vercel.app` (URL base padrão quando nenhum `redirectTo` é especificado).
   - **Redirect URLs (Allowlist com Wildcards para PKCE):**
     - `https://pizzaria-teste-online.vercel.app/**`
     - `https://forneria-napoletana.vercel.app/**`
     - `https://don-corleone-pizzaria.vercel.app/**`
     - `http://localhost:3000/**`

### 7.2 Fluxo de Callback OAuth 2.0 PKCE (`/auth/callback/route.ts`)

1. Ao clicar em **"Continuar com Google"** no checkout ([checkout/page.tsx](file:///d:/IAProjects/Pizzaria/apps/web-client/src/app/checkout/page.tsx)) ou no modal **"Minha Conta"** ([CustomerAccountModal.tsx](file:///d:/IAProjects/Pizzaria/apps/web-client/src/components/CustomerAccountModal.tsx)), o cliente invoca `supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo } })` passando dinamicamente `window.location.origin + '/auth/callback?next=...'`.
2. Após a autenticação no Google, o Supabase redireciona para a rota [apps/web-client/src/app/auth/callback/route.ts](file:///d:/IAProjects/Pizzaria/apps/web-client/src/app/auth/callback/route.ts) no mesmo domínio de origem da pizzaria.
3. A rota executa `supabase.auth.exchangeCodeForSession(code)`, grava os cookies de sessão sob a chave isolada `sb-customer-auth-token` e redireciona o usuário de volta ao destino seguro (`next=/checkout` ou `next=/`).
4. Caso ocorra qualquer erro ou cancelamento no provedor OAuth, a rota redireciona de forma resiliente anexando `?auth_error=...`, exibindo um alerta amigável na interface.

### 7.3 Persistência de Dados do Cliente no Supabase (`public.tenant_customers`)

Os dados cadastrais e de entrega do cliente autenticado são persistidos no banco de dados PostgreSQL do Supabase com **isolamento rigoroso por pizzaria (`tenant_id`)**:

- **Tabela `public.tenant_customers` (Migração `00009_tenant_customers_and_oauth_fix.sql`):**
  - Chave única composta `UNIQUE (tenant_id, user_id)`: o mesmo usuário Google (`auth.users.id`) possui um registro independente para cada pizzaria em que se cadastrar ou comprar.
  - Armazena `full_name`, `email`, `phone` e o endereço completo de entrega (`cep`, `street`, `number`, `complement`, `neighborhood`, `city`, `state`, `reference_point`).
- **API BFF `/api/customer-profile` ([route.ts](file:///d:/IAProjects/Pizzaria/apps/web-client/src/app/api/customer-profile/route.ts)) e Serviço ([customer-profile-service.ts](file:///d:/IAProjects/Pizzaria/apps/web-client/src/lib/customer-profile-service.ts)):**
  - `GET /api/customer-profile?tenantId=...`: Valida a sessão autenticada do cliente (`supabase.auth.getUser()`), busca o perfil correspondente em `public.tenant_customers` para aquele `tenant_id` e faz fallback inicial para os metadados do Google (`full_name`, `email`) no primeiro acesso.
  - `PUT /api/customer-profile`: Executa `UPSERT` atômico em `public.profiles` e em `public.tenant_customers` (chave `tenant_id, user_id`).
- **Sincronização Automática no Checkout e nos Pedidos:**
  - Ao logar com Google no `/checkout`, os dados salvos no Supabase para aquela pizzaria preenchem automaticamente Nome, Celular/WhatsApp, E-mail e Endereço de Entrega (calculando o frete imediatamente).
  - Alterações nos campos durante o checkout (com debounce) e a confirmação do pedido (`POST /api/orders`) atualizam automaticamente `public.tenant_customers` e vinculam `customer_profile_id = authUser.id` na tabela `public.orders`.

### 7.4 Área do Cliente na Vitrine ("Minha Conta" — `CustomerAccountModal.tsx`)

O cabeçalho da vitrine ([StorefrontClient.tsx](file:///d:/IAProjects/Pizzaria/apps/web-client/src/components/StorefrontClient.tsx)) disponibiliza o botão **"Entrar / Conta"** (`data-testid="open-customer-account-btn"`), que exibe **"Olá, [Primeiro Nome]"** quando o cliente está autenticado e abre o modal [CustomerAccountModal.tsx](file:///d:/IAProjects/Pizzaria/apps/web-client/src/components/CustomerAccountModal.tsx):

1. **Autenticação Integrada por Pizzaria:**
   - Permite entrar com Google (`signInWithOAuth`) ou encerrar a sessão (`signOut`) diretamente da página inicial do cardápio, exibindo claramente um aviso de que os dados e o histórico pertencem exclusivamente à pizzaria ativa (`tenant.name`).
2. **Aba 1 — "Meus Dados & Endereço":**
   - Permite visualizar e editar Nome Completo, WhatsApp/Telefone, E-mail e Endereço de Entrega completo (com busca automática ViaCEP ao digitar 8 dígitos).
   - Ao clicar em **"Salvar Dados na Pizzaria"**, grava os dados em `public.tenant_customers` no Supabase e sincroniza o cache local (`pizzaria_customer_profile_${tenant.slug}`).
3. **Aba 2 — "Histórico de Compras":**
   - Consulta `GET /api/orders?tenantId=${tenant.id}&customerProfileId=${user.id}` (complementado por pedidos locais do mesmo tenant), listando exclusivamente os pedidos realizados naquela pizzaria em ordem cronológica reversa.
   - Exibe número do pedido, data/hora, badge de status em tempo real, resumo dos itens, endereço/retirada e valor total.
   - Oferece ações diretas para **"Abrir QR Code Pix"** (pedidos pendentes), **"Rastrear ao Vivo"** (pedidos em preparo/trânsito) e **"Pedir Novamente"** (re-adiciona os itens ao carrinho da pizzaria e abre a gaveta para finalização rápida).

---

## 8. Precificação Dinâmica e Modulação de Picos em Tempo Real na Vitrine

A vitrine do consumidor final (`apps/web-client`) é totalmente integrada ao motor de precificação dinâmica da plataforma (`@pizzaria/ai-engine/dynamic-pricing`). A interface reage de forma autônoma a promoções relâmpago de ociosidade (`FLASH_SALE_IDLE`) e modulações defensivas de alta demanda (`PEAK_MODULATION`).

### 8.1 Ingestão e Resolução de Estado Promocional no Storefront

A resolução do estado promocional ocorre no carregamento inicial da página e em tempo real:

1. **Consulta Server-Side (`getTenantCatalog` em `lib/catalog.ts`)**:
   - Durante a renderização do cardápio pelo Server Component (`page.tsx`), a função consulta `public.dynamic_pricing_events` buscando eventos com `tenant_id = ?`, `status = 'ACTIVE'` e `expires_at > now()`.
   - Se houver múltiplos eventos ativos, prioriza `FLASH_SALE_IDLE` sobre `PEAK_MODULATION`.
   - Popula a propriedade `activeDynamicPricing` no objeto `TenantInfo` repassado à vitrine.
2. **Resiliência e Fallbacks**:
   - Caso o banco Supabase esteja temporariamente inacessível ou o tenant utilize catálogo mockado de desenvolvimento, o sistema degrada graciosamente mantendo os preços padrão sem quebrar a vitrine.

### 8.2 Motor de Cálculo de Preço e Floor Price Guardrail (`lib/dynamic-pricing-client.ts`)

A biblioteca contém funções puras testadas unitariamente para aplicar os descontos e salvaguardar a margem de lucro do lojista:

1. **Correspondência de Sabores com Normalização Fonética (`isItemTargetedByPromotion`)**:
   - Avalia se o nome do produto ou seu sabor adicional corresponde a algum item da lista promocional (`idle_target_flavors`).
   - A função `normalizeFlavorToken` trata variações ortográficas e diacríticas comuns no mercado de pizzarias (ex: `Marguerita` vs `Margherita` vs `Margarita`, `Calabresa Acebolada` vs `Calabresa`), assegurando que pizzas cadastradas com grafias distintas recebam o desconto corretamente.
2. **Floor Price Guardrail (`enforceFloorPrice`)**:
   - Aplica a fórmula de desconto: $\text{precoComDesconto} = \text{basePrice} \times (1 - \text{discountPercent} / 100)$.
   - Impõe o piso inegociável de custo: $\text{precoFinal} = \max(\text{minCostPrice}, \text{precoComDesconto})$.
   - Se o preço com desconto ficar abaixo do custo mínimo registrado (`min_cost_price`), o preço final é travado no custo exato e a flag `floorPriceEnforced: true` é sinalizada.
3. **Enriquecimento do Catálogo (`applyDynamicPricingToCatalog`)**:
   - Cada produto afetado recebe:
     - `originalPrice`: Preço integral de tabela.
     - `discountPercent`: Percentual real aplicado após travamento do piso.
     - `savingsAmount`: Valor absoluto economizado pelo cliente em Reais (`R$`).
     - `floorPriceEnforced`: Indicador de atuação do guardrail de custo.
     - `isFlashSale: true`: Flag de ativação de microinterações visuais.

### 8.3 Banners Inteligentes e Componentes Visuais (`StorefrontClient.tsx`)

1. **Banner de Oferta Relâmpago (`FLASH_SALE_IDLE`)**:
   - Posicionado no topo da vitrine com gradiente vibrante (`from-amber-500 via-orange-500 to-red-500`).
   - **Cronômetro Regressivo ao Vivo (TTL Countdown)**: Calcula a diferença entre `expiresAt` e o relógio local do cliente, exibindo um contador animado em formato `MM:SS` (com atualização a cada segundo).
   - **Chips de Sabores Promocionais**: Lista visual dos sabores em destaque na promoção.
   - **Auto-Expiração Sem F5**: Ao atingir `00:00`, o banner se recolhe automaticamente e a vitrine invoca `router.refresh()`, restaurando instantaneamente os preços normais.
2. **Banner de Modulação de Pico (`PEAK_MODULATION`)**:
   - Gradiente índigo/roxo elegante com ícone de fogo e aviso de alta demanda:
     _“Nossos fornos estão a todo vapor! Para manter a excelência da sua pizza artesanal, o tempo de entrega pode ser ligeiramente estendido nesta noite.”_
3. **Cards de Produto (`ProductCard`)**:
   - Badge flutuante `⚡ -{discountPercent}% OFF • Relâmpago`.
   - Bloco de preço De/Por com preço original tachado (`line-through`) e novo preço em negrito.
   - Tag verde com a economia calculada: `⚡ Economize R$ X,XX`.

### 8.4 Integração no Montador de Pizza Fracionada (`PizzaBuilderModal.tsx`)

1. **Desconto Fracionário Proporcional**:
   - Ao selecionar múltiplos sabores (ex: 1/2 Calabresa em promoção e 1/2 Quatro Queijos em preço normal), o modal calcula o desconto fracionário exato correspondente à fração promocional:
     $$\text{Desconto} = \sum_{i=1}^{n} \left(\text{savingsAmount}(Sabor_i) \times \text{Fração}_i\right)$$
2. **Seletores de Sabores com Badge Promocional**:
   - Cada sabor contemplado na promoção exibe o selo `⚡ -{discountPercent}%` diretamente no card de seleção.
3. **Barra de Rodapé Interativa**:
   - Mostra o valor total de tabela riscado e o valor com desconto em destaque, acompanhado do aviso _"⚡ Economize R$ X,XX nesta pizza!"_.
4. **Preservação de Metadados no `CartItem`**:
   - O item inserido no carrinho armazena `isFlashSale: true`, `originalUnitPrice` e `savingsAmount` para transparência nas etapas seguintes.

### 8.5 Gaveta do Carrinho (`CartDrawer.tsx`) e Checkout (`/checkout`)

1. **Carrinho Transparente**:
   - Itens promocionais exibem a etiqueta `⚡ Oferta Relâmpago` e o preço original riscado ao lado do subtotal.
   - Durante eventos de pico com sobretaxa (`delivery_surcharge`), o bloco de entrega exibe explicitamente `Taxa de Pico (+R$ 2,00)` junto ao valor base de frete riscado.
2. **Página de Checkout**:
   - A rota `/checkout` carrega o estado ativo de precificação do tenant.
   - Se houver sobretaxa de entrega ativa, incorpora o valor automaticamente no cálculo do frete via `calculateDeliveryFreight(subtotal, cep, baseFee, peakSurcharge)` e renderiza um card informativo discreto de alta demanda.
   - O resumo financeiro exibe o desconto de oferta relâmpago total acumulado.

### 8.6 Sincronização em Tempo Real (Zero-F5) via Supabase Realtime

A vitrine assina o canal WebSocket `catalog:${tenant.id}:updates`:

- **Eventos Monitorados**:
  - `PRICING_STATE_UPDATED`: Disparado sempre que um evento de precificação dinâmica é ativado, aprovado, resolvido ou expirado no painel da pizzaria.
  - `ITEM_UPDATED`: Disparado quando produtos ou categorias sofrem alterações cadastrais.
- **Ação de Atualização**:
  - O hook invoca `router.refresh()` do Next.js App Router.
  - Os Server Components re-executam as consultas ao banco no servidor e re-hidratam os nós de interface afetados, sem provocar recarregamento da página inteira e preservando o estado do carrinho do cliente.

---

## 9. Atendimento Omnichannel e Pedidos via IA (`FloatingChannelsFab.tsx`)

O `apps/web-client` integra pontos de contato direto com o atendente virtual autônomo Luigi via WhatsApp (Evolution API v2) e Telegram (Bot dedicado):

### 9.1 Botão Flutuante Omnichannel (`FloatingChannelsFab.tsx`)

- **Posicionamento Responsivo & Elevação Dinâmica**:
  - Fixado no canto inferior direito (`fixed bottom-6 right-6 md:bottom-8 md:right-8 z-40`).
  - Eleva-se automaticamente para `bottom-20` no mobile quando a barra de carrinho inferior (`totalCartItems > 0`) estiver visível, eliminando sobreposições.
- **Card Suspenso Interativo (Popover Retrátil)**:
  - Cabeçalho com avatar robótico, nome do agente ("Luigi"), badge verde pulsante de status online em tempo real e mensagem de saudação da pizzaria.
  - **Pedir pelo WhatsApp**: Link com protocolo universal `https://wa.me/<numero_higienizado>?text=...`, abrindo a conversa com o número exclusivo da pizzaria e saudação contextualizada.
  - **Pedir pelo Telegram**: Link direto para `https://t.me/<bot_username>`, iniciando interação direta com o robô daquele restaurante.
  - Nota de rodapé informando integração com a cozinha: _"⚡ Pedidos enviados diretamente para a cozinha (KDS)"_.

### 9.2 Pontos de Acesso Complementares no Storefront

- **Barra de Navegação Superior (Header)**:
  - Botão com badge pulsante para abertura do WhatsApp diretamente ao lado de _"Acompanhar Pedido"_.
- **Rodapé da Vitrine (Footer)**:
  - Card estilizado informando que o cliente pode realizar pedidos por voz ou texto através do WhatsApp e Telegram com o agente virtual.
