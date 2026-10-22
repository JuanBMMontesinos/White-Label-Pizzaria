# 🍕 Estratégia de Negócio & Arquitetura White-Label Multi-Tenant

> **Classificação**: Documento Estratégico de Negócio e Arquitetura de Produto  
> **Sistema**: White-Label Multi-Tenant Pizzaria Platform  
> **Versão**: 1.0 (Fase 1 - Baseline de Produção)

---

## 📑 Sumário

1. [Visão Geral da Estratégia White-Label](#1-visão-geral-da-estratégia-white-label)
2. [Arquitetura Multi-Tenant Lógica (Shared-Schema com RLS)](#2-arquitetura-multi-tenant-lógica-shared-schema-com-rls)
3. [Ciclo de Vida e Provisionamento de Novos Tenants](#3-ciclo-de-vida-e-provisionamento-de-novos-tenants)
   - 3.1 [Fluxo de Onboarding no Backoffice SaaS](#31-fluxo-de-onboarding-no-backoffice-saas)
   - 3.2 [Automação de Banco de Dados e Seed Inicial](#32-automação-de-banco-de-dados-e-seed-inicial)
4. [Estratégia de Domínios Customizados & Resolução de Tenants](#4-estratégia-de-domínios-customizados--resolução-de-tenants)
   - 4.1 [Subdomínios Automáticos vs Domínios Próprios](#41-subdomínios-automáticos-vs-domínios-próprios)
   - 4.2 [Integração com Cloudflare for SaaS (SSL/TLS Automatizado)](#42-integração-com-cloudflare-for-saas-ssltls-automatizado)
   - 4.3 [Pipeline de Resolução de Tenant no Next.js Edge Middleware](#43-pipeline-de-resolução-de-tenant-no-nextjs-edge-middleware)
   - 4.4 [Injeção Dinâmica de Theming e Design Tokens](#44-injeção-dinâmica-de-theming-e-design-tokens)
5. [Arquitetura e Engenharia de Split de Pagamentos](#5-arquitetura-e-engenharia-de-split-de-pagamentos)
   - 5.1 [O Desafio Regulatório e a Prevenção da Bitributação](#51-o-desafio-regulatório-e-a-prevenção-da-bitributação)
   - 5.2 [Fluxo de Split com Stripe Connect (Destination Charges)](#52-fluxo-de-split-com-stripe-connect-destination-charges)
   - 5.3 [Fluxo de Split para Pagamento Instantâneo Pix](#53-fluxo-de-split-para-pagamento-instantâneo-pix)
   - 5.4 [Segurança de Webhooks de Pagamento e Idempotência](#54-segurança-de-webhooks-de-pagamento-e-idempotência)
6. [Governança, Políticas de Inadimplência e Desativação](#6-governança-políticas-de-inadimplência-e-desativação)

---

## 1. Visão Geral da Estratégia White-Label

A plataforma Pizzaria White-Label foi concebida para atender redes de franquias e pizzarias artesanais independentes que desejam ter seu próprio aplicativo web e mobile de pedidos online, sem depender de agregadores terceiros (como iFood ou Rappi), evitando altas taxas de comissão e mantendo o relacionamento direto com o consumidor final.

### Pilares Fundamentais do Modelo de Negócio:

1. **Identidade Visual e Branding Próprio**: Cada pizzaria exibe seu próprio logotipo, paleta de cores primária e secundária, tipografia personalizada e regras operacionais de cardápio.
2. **Experiência de Domínio Próprio**: O cliente final acessa diretamente `pedidos.bellanapoli.com.br` ou `bellanapoli.pizzaria.com.br`, sem nenhuma menção à marca do fornecedor de tecnologia SaaS.
3. **Split Financeiro Transparente e Direto**: O valor pago pelo cliente final é liquidado diretamente na conta bancária do restaurante, enquanto a comissão da plataforma SaaS é retida na fonte de forma automática e sem bitributação.
4. **Isolamento de Dados Seguro (Zero-Trust)**: Dados operacionais, clientes, faturamento e cardápio de uma pizzaria são rigorosamente inacessíveis por qualquer outro inquilino da plataforma.

---

## 2. Arquitetura Multi-Tenant Lógica (Shared-Schema com RLS)

A plataforma opera sob o padrão **Single-Database, Shared-Schema Multi-Tenancy** potencializado pelo **PostgreSQL Row Level Security (RLS)**.

```mermaid
graph TD
    subgraph MultiTenantModel ["Modelo Shared-Database com Isolamento RLS"]
        TenantA["Tenant A: Forneria Napoletana Artesanal LTDA<br/>(slug: forneria-napoletana)"]
        TenantB["Tenant B: Don Corleone Pizzaria Gourmet ME<br/>(slug: don-corleone-pizzaria)"]
        TenantC["Tenant C: Pizzaria Teste<br/>(slug: pizzaria-teste-online)"]

        subgraph SharedDatabase ["Banco Compartilhado (PostgreSQL 15)"]
            T_Tenants["public.tenants (Organizações)"]
            T_Orders["public.orders (Filtrado por tenant_id)"]
            T_Products["public.products (Filtrado por tenant_id)"]
            T_Profiles["public.profiles (Colaboradores e Identidade Auth)"]
            T_TenantCustomers["public.tenant_customers (Clientes Isolados por tenant_id)"]
        end

        TenantA -.->|"Consultas com RLS (tenant_id = A)"| SharedDatabase
        TenantB -.->|"Consultas com RLS (tenant_id = B)"| SharedDatabase
        TenantC -.->|"Consultas com RLS (tenant_id = C)"| SharedDatabase
    end
```

### Vantagens Estratégicas vs Modelo Database-per-Tenant:

- **Custo Operacional Otimizado**: Permite rodar centenas de pequenas pizzarias em uma única infraestrutura gerenciada Supabase sem o custo fixo de provisionar centenas de instâncias RDS separadas.
- **Migrações e Atualizações Atômicas**: Novas funcionalidades e correções de segurança de schema são aplicadas em uma única transação global para todos os clientes.
- **Auditoria e BI Centralizado**: O Superadmin pode extrair relatórios globais de mercado (GMV, ticket médio, produtos mais vendidos) sem necessidade de pipelines pesados de agregação ETL entre múltiplos bancos.

---

## 3. Ciclo de Vida e Provisionamento de Novos Tenants

### 3.1 Fluxo de Onboarding no Backoffice SaaS

O provisionamento de um novo tenant é realizado através do painel corporativo `backoffice-admin` (Porta 3002) pelo Superadmin ou através de uma esteira automatizada de autoatendimento.

```mermaid
sequenceDiagram
    autonumber
    actor Admin as Superadmin SaaS
    participant Backoffice as backoffice-admin (Port 3002)
    participant API as @pizzaria/api-contracts (Zod)
    participant Sec as @pizzaria/security
    participant DB as Supabase PostgreSQL
    participant Auth as Supabase Auth (GoTrue)
    participant Stripe as Stripe Connect

    Admin->>Backoffice: Preenche formulário de novo restaurante<br/>(Nome, CNPJ, Slug, E-mail do Dono, Cores)
    Backoffice->>API: Valida payload via TenantRegistrationSchema
    API->>Sec: Gera cnpj_hash via HMAC-SHA256 (Blind Indexing)
    Backoffice->>DB: Inicia transação de provisionamento

    DB->>DB: 1. INSERT INTO public.tenants (slug, business_name, cnpj_hash, plan)
    DB->>DB: 2. INSERT INTO public.tenant_settings (primary_color, secondary_color, fee)
    DB->>DB: 3. INSERT INTO public.categories (Pizzas Tradicionais, Especiais, Bebidas)
    DB->>DB: 4. INSERT INTO public.pizza_sizes (Broto, Média, Grande, Gigante)

    Backoffice->>Auth: Cria conta de acesso do Administrador da Pizzaria
    Auth->>DB: Trigger handle_new_user() insere em public.profiles<br/>com role='tenant_admin' e tenant_id associado

    Backoffice->>Stripe: Cria Conta Conectada Stripe Express (Custom Account)
    Stripe-->>Backoffice: Retorna onboarding_url para o dono da pizzaria cadastrar dados bancários
    Backoffice-->>Admin: Tenant provisionado com sucesso!
```

### 3.2 Automação de Banco de Dados e Seed Inicial

O processo de criação é idempotente e atômico. O schema de banco de dados aplica os seguintes valores de fábrica:

1. **Categorias Padrão Criadas**:
   - `Pizzas Salgadas` (sort_order: 10)
   - `Pizzas Doces` (sort_order: 20)
   - `Bebidas & Refrigerantes` (sort_order: 30)
   - `Bordas Recheadas` (sort_order: 40)
2. **Tamanhos de Pizza Pré-configurados**:
   - `Broto`: 4 fatias, máx 1 sabor, base R$ 25,00
   - `Média`: 6 fatias, máx 2 sabores, base R$ 38,00
   - `Grande`: 8 fatias, máx 3 sabores, base R$ 52,00
   - `Gigante`: 12 fatias, máx 4 sabores, base R$ 68,00
3. **Configurações Operacionais Base**:
   - Grade semanal de funcionamento padrão: Domingo a Domingo, das 18:00 às 23:30.
   - Taxa de entrega base padrão: R$ 5,00.

---

## 4. Estratégia de Domínios Customizados & Resolução de Tenants

### 4.1 Subdomínios Automáticos vs Domínios Próprios

A plataforma suporta dois modelos de endereçamento para as pizzarias contratantes:

| Tipo                    | Formato de URL                                                                     | Complexidade de Configuração                                       | Emissão SSL                                                                  |
| :---------------------- | :--------------------------------------------------------------------------------- | :----------------------------------------------------------------- | :--------------------------------------------------------------------------- |
| **Subdomínio Nativo**   | `https://{slug}.pizzaria.com.br`<br/>_(Ex: https://bella-napoli.pizzaria.com.br)_  | Instantânea (Zero Config). Gerado imediatamente após o onboarding. | Certificado Wildcard gerenciado pela Cloudflare (`*.pizzaria.com.br`).       |
| **Domínio Customizado** | `https://pedidos.bellanapoli.com.br`<br/>_(ou https://pizzariabellanapoli.com.br)_ | Requer apontamento CNAME na zona de DNS do cliente.                | Provisionado automaticamente via **Cloudflare for SaaS (Custom Hostnames)**. |

#### Ambientes Oficiais de Produção Multi-Tenant (Vercel + Supabase):

| Pizzaria (Razão Social / Nome Fantasia) | Vitrine do Cliente (`web-client` na Vercel) | Portal Operacional (`web-pizzaria` na Vercel)      | Slug Oficial (`public.tenants.slug`) | `tenant_id` (`UUID`)                   |
| :-------------------------------------- | :------------------------------------------ | :------------------------------------------------- | :----------------------------------- | :------------------------------------- |
| **Pizzaria Teste**                      | `https://pizzaria-teste-online.vercel.app/` | `https://pizzaria-teste-online-gestao.vercel.app/` | `pizzaria-teste-online`              | `33333333-3333-3333-3333-333333333333` |
| **Forneria Napoletana Artesanal LTDA**  | `https://forneria-napoletana.vercel.app/`   | `https://forneria-napoletana-gestao.vercel.app/`   | `forneria-napoletana`                | `11111111-1111-1111-1111-111111111111` |
| **Don Corleone Pizzaria Gourmet ME**    | `https://don-corleone-pizzaria.vercel.app/` | `https://don-corleone-pizzaria-gestao.vercel.app/` | `don-corleone-pizzaria`              | `22222222-2222-2222-2222-222222222222` |

> **Resolução de Subdomínios Operacionais na Vercel (`normalizeOperationalSlug`)**: Como cada subdomínio gratuito `.vercel.app` é vinculado a um único projeto na Vercel, o projeto `web-pizzaria` utiliza sufixos operacionais (`-gestao`, `-admin`, `-painel`, `-kds` ou `-portal`). O módulo [rbac.ts](file:///d:/IAProjects/Pizzaria/apps/web-pizzaria/src/lib/rbac.ts) normaliza automaticamente esses sufixos/prefixos para o slug canônico da pizzaria no Supabase (`pizzaria-teste-online`, `forneria-napoletana`, `don-corleone-pizzaria`) e gera links dinâmicos via `buildPortalTenantUrl`.

### 4.2 Integração com Cloudflare for SaaS (SSL/TLS Automatizado)

Para permitir que uma pizzaria utilize seu próprio domínio com HTTPS garantido sem exigir certificados manuais:

```mermaid
graph LR
    subgraph ClienteDNS ["Zona de DNS da Pizzaria (GoDaddy, Registro.br, etc.)"]
        CNAME_Record["CNAME: pedidos.bellanapoli.com.br<br/>Aponta para: cname.pizzaria.com.br"]
    end

    subgraph CloudflareEdge ["Borda Global Cloudflare (SaaS Provider)"]
        CF_SaaS["Cloudflare for SaaS API<br/>(Custom Hostname Engine)"]
        SSL_Auto["Emissão Automática Let's Encrypt / DigiCert<br/>(Validação HTTP/DCV)"]
        Edge_WAF["Cloudflare WAF + DDoS Mitigation"]
    end

    subgraph AppOrigin ["Origem Next.js (Vercel / AWS ECS)"]
        NextOrigin["web-client Next.js 14<br/>Resolve Tenant via Host Header"]
    end

    CNAME_Record -->|Resolução DNS| CF_SaaS
    CF_SaaS --> SSL_Auto
    CF_SaaS --> Edge_WAF
    Edge_WAF -->|Encaminha tráfego com Host Header original| NextOrigin
```

**Passo a Passo de Configuração para a Pizzaria**:

1. No painel de administração da pizzaria, o gestor insere seu domínio: `pedidos.bellanapoli.com.br`.
2. O sistema aciona a API da Cloudflare para criar um _Custom Hostname_.
3. O gestor cria uma entrada de DNS em seu registrador:
   ```dns
   CNAME  pedidos.bellanapoli.com.br  cname.pizzaria.com.br
   ```
4. A Cloudflare valida a propagação do DNS, gera o certificado SSL TLS 1.3 automaticamente e roteia o tráfego com cabeçalhos de segurança para a nossa infraestrutura.

### 4.3 Pipeline de Resolução de Tenant no Next.js Edge Middleware

Quando uma requisição chega ao `web-client`, o middleware da aplicação executa a resolução do contexto antes de montar a página:

```mermaid
flowchart TD
    Req[Requisição HTTP no web-client] --> ReadHeaders[Lê cabeçalho Host e x-tenant-id]
    ReadHeaders --> CheckHeader{Possui x-tenant-id<br/>ou x-tenant-slug?}

    CheckHeader -- Sim --> UseHeader[Adota identificador explícito]
    CheckHeader -- Não --> ParseHost[Analisa Hostname da URL]

    ParseHost --> IsSubdomain{É subdomínio nativo?<br/>*.pizzaria.com.br}
    IsSubdomain -- Sim --> ExtractSlug[Extrai primeira parte do host como slug]
    IsSubdomain -- Não --> CheckCustomDomain[Consulta Redis: domain:{host}]

    CheckCustomDomain --> InCache{Encontrado no cache?}
    InCache -- Sim --> CachedTenant[Recupera tenant_id do Redis]
    InCache -- Não --> DbLookup[Consulta Supabase: tenants / custom_domains]

    DbLookup --> FoundDb{Existe no Banco?}
    FoundDb -- Não --> Show404[Retorna Página 404: Restaurante não encontrado]
    FoundDb -- Sim --> CacheIt[Armazena no Redis TTL 30m]
    CacheIt --> CachedTenant

    ExtractSlug --> ValidateActive
    CachedTenant --> ValidateActive
    UseHeader --> ValidateActive

    ValidateActive --> IsActive{tenant.active == true?}
    IsActive -- Não --> ShowMaintenance[Retorna Página 403: Loja em Manutenção / Bloqueada]
    IsActive -- Sim --> InjectHeaders[Injeta x-tenant-id e x-tenant-slug nos headers de requisição]
    InjectHeaders --> ServePage[Renderiza Next.js Page com Theme Tokens específicos]
```

### 4.4 Injeção Dinâmica de Theming e Design Tokens

A vitrine web do cliente é renderizada em Server-Side Rendering (SSR). Durante a renderização de `layout.tsx`, as configurações de marca armazenadas em `tenant_settings` são convertidas em variáveis CSS Custom Properties injetadas na tag `<html>`:

```html
<!-- Exemplo de injeção dinâmica em tempo de execução -->
<style id="tenant-theme-tokens">
  :root {
    --brand-primary: #e63946;
    --brand-primary-hover: #d62828;
    --brand-secondary: #1d3557;
    --brand-secondary-hover: #14213d;
    --brand-logo: url('https://cdn.pizzaria.com.br/tenants/bella-napoli/logo.webp');
  }
</style>
```

Isso garante que o Tailwind CSS e o sistema de design tokens (`@pizzaria/design-tokens`) reflitam a identidade visual completa da pizzaria sem necessidade de rebuild da aplicação.

---

## 5. Arquitetura e Engenharia de Split de Pagamentos

### 5.1 O Desafio Regulatório e a Prevenção da Bitributação

No modelo tradicional sem split automatizado, a empresa de tecnologia recebe o total do pedido (ex: R$ 100,00), desconta sua comissão (R$ 4,00) e repassa a diferença (R$ 96,00) para o restaurante:

- **Risco de Bitributação Fiscal**: A Receita Federal e as prefeituras podem considerar os R$ 100,00 como faturamento bruto da empresa de tecnologia, exigindo pagamento de tributos (PIS, COFINS, ISS) sobre o total, inviabilizando financeiramente o negócio.
- **Complexidade Regulatória (Bacen)**: Reter e custodiar recursos de terceiros pode caracterizar operação irregular de Instituição de Pagamento segundo as normas do Banco Central do Brasil.

**Solução Adotada**: **Split de Pagamentos na Origem (Stripe Connect Destination Charges & Pix Split PSP)**. Os fundos nunca ingressam no patrimônio financeiro da plataforma SaaS.

```mermaid
graph LR
    subgraph PagamentoCliente ["Pagamento do Consumidor Final (R$ 100,00)"]
        TotalPaid["R$ 100,00"]
    end

    subgraph SplitAutomático ["Gateway Adquirente (Stripe Connect / Pix PSP)"]
        SplitEngine["Mecanismo de Split Automatizado"]
    end

    subgraph DestinoA ["Conta da Plataforma SaaS"]
        PlatformFee["Comissão SaaS (Application Fee): R$ 4,00<br/>Emite NF de Serviços de Software"]
    end

    subgraph DestinoB ["Conta Bancária da Pizzaria Parceira"]
        RestaurantNet["Receita Líquida do Restaurante: R$ 96,00<br/>Emite NFC-e dos Produtos para o Cliente"]
    end

    TotalPaid --> SplitEngine
    SplitEngine -->|Repasse Direto| PlatformFee
    SplitEngine -->|Repasse Direto| RestaurantNet
```

### 5.2 Fluxo de Split com Stripe Connect (Destination Charges)

No fluxo de cartão de crédito via Stripe Connect, cada tenant possui uma conta conectada (`connected_account_id` tipo _Express_ ou _Custom_):

1. O cliente final submete o cartão no navegador utilizando o Stripe Elements (dados do cartão são enviados diretamente à Stripe, garantindo total isolamento **PCI-DSS Scope Reduction**).
2. O servidor cria uma sessão de `PaymentIntent` informando:
   - `amount`: `10000` (R$ 100,00)
   - `currency`: `brl`
   - `application_fee_amount`: `400` (R$ 4,00 - comissão da plataforma SaaS de 4%)
   - `transfer_data[destination]`: `acct_pizzaria_bella_napoli_123`
3. A Stripe processa o cartão, transfere instantaneamente R$ 96,00 para o saldo da pizzaria e credita R$ 4,00 na conta principal da plataforma SaaS.

### 5.3 Fluxo de Split para Pagamento Instantâneo Pix

Para o pagamento via Pix:

1. A API de checkout aciona o PSP parceiro (homologado no Banco Central com suporte a split).
2. O QR Code Pix dinâmico gerado contém em seu payload interno a divisão percentual e as chaves recebedoras:
   - Favorecido 1 (Plataforma): 4% da liquidação.
   - Favorecido 2 (Pizzaria): 96% da liquidação.
3. Quando o consumidor efetua o pagamento no aplicativo do seu banco:
   - A liquidação no Sistema de Pagamentos Instantâneos (SPI) do Banco Central credita instantaneamente as duas contas bancárias de forma segregada.
   - O PSP emite um webhook autenticado notificando a confirmação do pagamento.

### 5.4 Segurança de Webhooks de Pagamento e Idempotência

Os eventos de confirmação de pagamento (`payment_intent.succeeded`, `pix.received`) são recebidos na rota `/api/v1/webhooks/payments`:

1. **Validação de Assinatura Criptográfica**:
   - Todo webhook é acompanhado pelo cabeçalho `Stripe-Signature` ou `X-PSP-Signature`.
   - A função `verifyHmacSignature()` do pacote `@pizzaria/security` calcula o HMAC-SHA256 com tempo constante (`crypto.timingSafeEqual`) contra o secret `PAYMENT_WEBHOOK_SECRET` para prevenir **Timing Attacks**.
2. **Idempotência de Processamento**:
   - Cada evento possui um ID exclusivo de transação (`event_id`).
   - O sistema valida no Redis se o evento já foi processado nos últimos 7 dias. Eventos duplicados são descartados respondendo imediatamente HTTP `200 OK`.
3. **Atualização Atômica de Status**:
   - O status do pedido em `public.orders` é atualizado para `paid`.
   - A trigger `trg_order_status_history` grava a transição com autoria de sistema.
   - O motor de Realtime emite o sinal para o KDS iniciar o preparo no forno.

---

## 6. Governança, Políticas de Inadimplência e Desativação

Para gerenciar o ciclo de vida comercial das pizzarias contratantes, a plataforma disponibiliza mecanismos seguros de controle no schema de banco de dados (`public.tenants`):

```mermaid
stateDiagram-v2
    [*] --> Onboarding: Criação do Tenant
    Onboarding --> Active: Configurações e Gateway Aprovados

    Active --> Delinquent: Falha no pagamento da fatura SaaS (> 5 dias)
    Delinquent --> Active: Fatura quitada
    Delinquent --> Suspended: Inadimplência (> 15 dias)

    Active --> Maintenance: Manutenção solicitada pelo restaurante
    Maintenance --> Active: Reabertura operacional

    Suspended --> Offboarded: Rescisão contratual (> 60 dias)
    Offboarded --> [*]
```

### Regras de Comportamento do Sistema por Status:

| Status Operacional             | Vitrine do Cliente (`web-client`)                                                                          | Painel da Loja (`web-pizzaria`)                                                                                    | Backoffice Admin                                                                             |
| :----------------------------- | :--------------------------------------------------------------------------------------------------------- | :----------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------- |
| **Active (`active=true`)**     | Totalmente operacional. Pedidos liberados.                                                                 | KDS, Caixa e Cardápio totalmente operacionais.                                                                     | Leitura e Gestão.                                                                            |
| **Delinquent (Aviso)**         | Operacional com banner discreto no rodapé informando regularização pendente.                               | Alerta visual no topo do painel para o gestor liquidar a mensalidade.                                              | Notificação de cobrança pendente.                                                            |
| **Suspended (`active=false`)** | Vitrine bloqueada. Exibe página amigável: _"Restaurante temporariamente indisponível para novos pedidos"_. | Acesso bloqueado para novas vendas. Permite apenas consulta a relatórios fiscais anteriores e quitação financeira. | Bloqueio registrado em `audit_logs`.                                                         |
| **Offboarded**                 | Rota desativada (HTTP 404). Subdomínio liberado.                                                           | Acesso totalmente revogado.                                                                                        | Dados pessoais anonimizados sob a LGPD; registros fiscais retidos por 5 anos (Art. 173 CTN). |
