# Dicionário de Dados e Arquitetura de Segurança Supabase/PostgreSQL

## Sistema White-Label Multi-Tenant — Pizzaria Platform

Este documento é a especificação técnica oficial do esquema de banco de dados, matriz de controle de acesso (Row Level Security - RLS), modelo de isolamento multi-inquilino e conformidade com a LGPD (Lei Geral de Proteção de Dados, Lei nº 13.709/2018) da plataforma Pizzaria.

---

## 1. Visão Geral da Arquitetura Multi-Tenant

A plataforma opera sob um modelo de **Single-Database, Shared-Schema Multi-Tenancy** (Banco único com esquema compartilhado e isolamento lógico rígido):

- **Isolamento de Tenant**: Todo registro operacional pertence obrigatoriamente a uma organização (`tenants`), referenciada pela coluna de chave estrangeira:
  ```sql
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE
  ```
- **Zero Trust & RLS Mandatório**: Nenhuma consulta na camada de aplicação confia exclusivamente em filtros `WHERE tenant_id = ?`. O PostgreSQL impõe o isolamento no nível do kernel através de **Row Level Security (RLS)** ativo em 100% das tabelas.
- **Hierarquia de Papéis (RBAC)**: O acesso é concedido de acordo com a função do usuário autenticado (`user_role`), restringindo a visão da Cozinha (KDS), Entregadores, Atendentes, Gestores e Clientes.

---

## 2. Diagrama de Entidade-Relacionamento (ERD)

```mermaid
erDiagram
    auth_users ||--|| profiles : "id = id"
    tenants ||--o| tenant_settings : "1:1 configurações"
    tenants ||--o{ profiles : "1:N usuários"
    tenants ||--o{ categories : "1:N categorias"
    tenants ||--o{ products : "1:N cardápio"
    tenants ||--o{ pizza_sizes : "1:N tamanhos"
    tenants ||--o{ pizza_flavors : "1:N sabores"
    tenants ||--o{ pizza_crusts : "1:N bordas recheadas"
    tenants ||--o{ orders : "1:N pedidos"
    tenants ||--o{ order_items : "1:N itens"
    tenants ||--o{ order_status_history : "1:N histórico"
    tenants ||--o{ payments : "1:N pagamentos e split"
    tenants ||--o{ audit_logs : "1:N auditoria LGPD"
    tenants ||--o{ user_devices : "1:N dispositivos mobile (Fase 4)"
    tenants ||--o{ notification_logs : "1:N auditoria push (Fase 4)"
    tenants ||--o{ inventory_items : "1:N insumos BOM (Fase 5)"
    tenants ||--o{ inventory_movements : "1:N livro-razão movimentações de estoque"
    tenants ||--o{ nfe_imports : "1:N importações fiscais NF-e"
    tenants ||--o{ stock_prediction_reports : "1:N relatórios estoque IA (Fase 5)"
    tenants ||--o{ dynamic_pricing_events : "1:N eventos flash sale/pico (Fase 5)"
    tenants ||--o{ tenant_customers : "1:N clientes isolados por pizzaria"
    tenants ||--o{ user_permissions : "1:N permissões customizadas por loja (Fase 7)"
    tenants ||--o| tenant_channel_settings : "1:1 canais WhatsApp e Telegram"
    tenants ||--o{ ai_agent_conversations : "1:N sessões de atendimento IA"
    tenants ||--o{ ai_knowledge_base : "1:N base RAG pgvector"
    ai_agent_conversations ||--o{ ai_agent_messages : "1:N histórico mensagens"
    ai_agent_conversations ||--o| orders : "1:1 origina pedido"

    categories ||--o{ products : "contém"
    products ||--o| pizza_flavors : "define sabor adicional"

    profiles ||--o{ orders : "realiza pedidos"
    profiles ||--o{ tenant_customers : "1:N perfil por pizzaria"
    profiles ||--o{ user_permissions : "1:N overrides de permissões granulares"
    profiles ||--o{ user_permissions : "0:N gestor autor do override (updated_by)"
    profiles ||--o{ user_devices : "registra dispositivos"
    profiles ||--o{ notification_logs : "recebe notificações"
    orders ||--o{ order_items : "contém"
    orders ||--o{ order_status_history : "rastreia ciclo de vida"
    orders ||--o{ payments : "1:N transações financeiras"
    orders ||--o{ notification_logs : "associa notificações"

    products ||--o{ order_items : "referência"
    pizza_sizes ||--o{ order_items : "especifica dimensão"

    tenants {
        uuid id PK
        text slug UK "Subdomínio / URL"
        text business_name "Razão Social"
        text cnpj "CNPJ formatado"
        text cnpj_hash "Hash SHA-256 do CNPJ"
        text phone "WhatsApp comercial"
        text owner_name "Responsável legal"
        text owner_email "E-mail do proprietário"
        boolean active "Status operacional"
        text plan "Tier (starter/standard/enterprise)"
        text plan_type "Modelo SaaS (fixed/order_fee/hybrid)"
        numeric saas_monthly_fee "Mensalidade fixa SaaS (R$)"
        text subscription_status "active/trial/past_due/suspended"
        date renewal_date "Próximo vencimento SaaS"
        text suspension_reason "Motivo de bloqueio (1-Click)"
        timestamptz suspended_at "Data/hora da suspensão"
        timestamptz created_at
        timestamptz updated_at
    }

    tenant_settings {
        uuid tenant_id PK,FK
        text primary_color "Branding primário"
        text secondary_color "Branding secundário"
        text logo_url "URL do logotipo"
        numeric delivery_fee_base "Taxa base de entrega"
        jsonb open_hours_json "Grade semanal de horários"
        timestamptz updated_at
    }

    profiles {
        uuid id PK,FK "auth.users"
        uuid tenant_id FK "Nullable p/ superadmin e customer (OAuth)"
        text full_name "Nome do usuário"
        text email "E-mail de login/contato"
        text phone "Telefone/WhatsApp operacional"
        text phone_hash "Hash SHA-256 (LGPD)"
        user_role role "Papel no tenant"
        boolean is_active "Status ativo/inativo (Bloqueio Imediato)"
        timestamptz last_login_at "Último login operacional"
        timestamptz created_at
        timestamptz updated_at
    }

    role_permissions {
        user_role role PK "Papel operacional base"
        text permission_key PK "Chave da permissão granular"
        text module_group "Módulo operacional (11 domínios)"
        text description "Descrição funcional da permissão"
        timestamptz created_at
    }

    user_permissions {
        uuid user_id PK,FK "public.profiles(id)"
        text permission_key PK "Chave da permissão granular"
        uuid tenant_id FK "public.tenants(id)"
        boolean granted "true=concedida(+), false=revogada(-)"
        uuid updated_by FK "public.profiles(id)"
        timestamptz updated_at
    }

    tenant_customers {
        uuid id PK
        uuid tenant_id FK
        uuid user_id FK
        text full_name "Nome do cliente na pizzaria"
        text email "E-mail do cliente"
        text phone "Telefone/WhatsApp"
        text cep "CEP de entrega"
        text street "Logradouro"
        text number "Número"
        text complement "Complemento"
        text neighborhood "Bairro"
        text city "Cidade"
        text state "UF"
        text reference_point "Ponto de referência"
        timestamptz created_at
        timestamptz updated_at
    }

    categories {
        uuid id PK
        uuid tenant_id FK
        text name "Nome da categoria"
        int sort_order "Ordem de exibição"
        boolean active
    }

    products {
        uuid id PK
        uuid tenant_id FK
        uuid category_id FK
        text name "Nome do produto"
        text description "Ingredientes / Detalhes"
        text image_url
        boolean is_pizza "Identifica item customizável"
        boolean active
    }

    pizza_sizes {
        uuid id PK
        uuid tenant_id FK
        text name "Broto, Média, Grande, Gigante"
        int slices "Número de fatias"
        int max_flavors "Qtd máxima de sabores"
        numeric base_price "Preço base do tamanho"
        boolean active
    }

    pizza_flavors {
        uuid id PK
        uuid tenant_id FK
        uuid product_id FK,UK
        numeric additional_price "Adicional por sabor nobre"
        boolean active
    }

    pizza_crusts {
        uuid id PK
        uuid tenant_id FK
        text slug "traditional, stuffed_catupiry..."
        text name "Borda Recheada Catupiry Original"
        numeric additional_price "Preço adicional da borda"
        boolean is_default "Borda padrão da casa"
        int sort_order "Ordem de exibição"
        boolean active
    }

    orders {
        uuid id PK
        uuid tenant_id FK
        uuid customer_profile_id FK
        order_status status "received, preparing, in_transit..."
        numeric total_amount "Valor final do pedido"
        numeric delivery_fee "Taxa cobrada"
        payment_method payment_method "credit_card, pix..."
        payment_status payment_status "pending, paid..."
        jsonb delivery_address_json "Endereço estruturado e sanitizado"
        timestamptz created_at
    }

    order_items {
        uuid id PK
        uuid order_id FK
        uuid tenant_id FK
        uuid product_id FK
        uuid size_id FK "Opcional (apenas para pizzas)"
        jsonb flavors_json "Composição de sabores selecionados"
        int quantity
        numeric unit_price
        numeric subtotal
    }

    order_status_history {
        uuid id PK
        uuid order_id FK
        uuid tenant_id FK
        order_status from_status
        order_status to_status
        uuid changed_by FK
        timestamptz created_at
    }

    audit_logs {
        uuid id PK
        uuid tenant_id FK "Nullable p/ ações globais"
        uuid actor_id FK "Usuário autor"
        text action "Ação realizada"
        text resource "Recurso auditado"
        jsonb details_json "Payload sanitizado"
        text ip_address "IP de origem"
        timestamptz timestamp "Imutável"
    }

    payments {
        uuid id PK
        uuid tenant_id FK
        uuid order_id FK
        text gateway "mercadopago, stripe, offline"
        text external_reference "ID no gateway"
        payment_method payment_method "pix, credit_card, debit_card, cash"
        payment_status status "pending, paid, failed..."
        numeric amount "Valor total da cobrança"
        numeric saas_fee_amount "Taxa retida pela plataforma"
        numeric net_merchant_amount "Valor líquido da pizzaria"
        text split_type "fixed, percentage, hybrid, deferred"
        text qr_code "Pix Copia-e-Cola"
        varchar card_last4 "Últimos 4 dígitos PCI-DSS"
        timestamptz paid_at
    }

    processed_events {
        uuid id PK
        text event_id "ID do evento no gateway"
        text gateway "mercadopago, stripe"
        text event_type "payment.created, charge.succeeded"
        text payload_hash "Hash SHA-256 do payload"
        timestamptz processed_at
    }
```

---

## 3. Tipos Customizados (Enums PostgreSQL)

### 3.1 `user_role`

Define os níveis de privilégio e responsabilidade dentro do sistema:

- `superadmin`: Administrador global da plataforma (SaaS provider). Acesso para faturamento, billing e auditoria global.
- `tenant_admin`: Administrador/Dono da pizzaria contratante. Gestão total do tenant (cardápio, equipe, configurações, relatórios).
- `kitchen`: Equipe de produção / Sistema de Cozinha (KDS). Visualiza pedidos nos estados de fila e preparação.
- `attendant`: Atendentes de balcão e telefone. Recepção e atualização de pedidos do tenant.
- `courier`: Entregador / Motoboy. Acesso aos pedidos despachados e em rota.
- `customer`: Consumidor final. Acesso público ao cardápio e privado aos seus próprios pedidos.

### 3.2 `order_status`

Máquina de estados finita do ciclo de vida de um pedido:

- `received`: Pedido recebido e aguardando confirmação/início do preparo.
- `preparing`: Pedido no forno/bancada de montagem.
- `in_transit`: Pedido despachado com entregador em rota.
- `completed`: Pedido entregue ao cliente e finalizado com sucesso.
- `canceled`: Pedido cancelado (por cliente, loja ou recusa de pagamento).

### 3.3 `payment_method`

- `credit_card`: Cartão de crédito (online ou máquina móvel).
- `debit_card`: Cartão de débito na entrega.
- `pix`: Pagamento instantâneo via chave/QR Code Pix.
- `cash`: Pagamento em dinheiro vivo com ou sem troco.

### 3.4 `payment_status`

- `pending`: Aguardando confirmação do gateway ou acerto na entrega.
- `authorized`: Limite retido na operadora de cartão.
- `paid`: Pagamento liquidado com sucesso.
- `failed`: Pagamento recusado ou cancelado pelo gateway.
- `refunded`: Estorno integral do valor pago.

---

## 4. Dicionário de Dados das Tabelas

### 4.1 Tabela `public.tenants`

Armazena os inquilinos (pizzarias) que contratam a plataforma white-label.

| Coluna          | Tipo          | Nulo | Padrão                   | Restrições / Chaves | Descrição                                                        | Classificação LGPD  |
| :-------------- | :------------ | :--: | :----------------------- | :------------------ | :--------------------------------------------------------------- | :------------------ |
| `id`            | `UUID`        | Não  | `gen_random_uuid()`      | PK                  | Identificador único universal do tenant.                         | Dados Operacionais  |
| `slug`          | `TEXT`        | Não  | —                        | UNIQUE, NOT NULL    | Identificador de URL e subdomínio (ex: `bella-napoli`).          | Dados Públicos      |
| `business_name` | `TEXT`        | Não  | —                        | NOT NULL            | Razão social ou nome fantasia da pizzaria.                       | Dados Cadastrais    |
| `cnpj_hash`     | `TEXT`        | Não  | —                        | NOT NULL            | Hash criptográfico SHA-256 do CNPJ para indexação e integridade. | Dado Pseudonimizado |
| `active`        | `BOOLEAN`     | Não  | `true`                   | NOT NULL            | Indica se a pizzaria está ativa no ecossistema SaaS.             | Operacional         |
| `plan`          | `TEXT`        | Não  | `'standard'`             | NOT NULL            | Plano de assinatura contratado (ex: `standard`, `premium`).      | Comercial           |
| `created_at`    | `TIMESTAMPTZ` | Não  | `timezone('utc', now())` | NOT NULL            | Registro de criação.                                             | Auditoria           |
| `updated_at`    | `TIMESTAMPTZ` | Não  | `timezone('utc', now())` | NOT NULL            | Atualizado via trigger `handle_updated_at()`.                    | Auditoria           |

---

### 4.2 Tabela `public.tenant_settings`

Configurações visuais, taxas de frete e horários de operação específicas de cada tenant.

| Coluna                      | Tipo            | Nulo | Padrão                   | Restrições / Chaves                       | Descrição                                                            | Classificação LGPD |
| :-------------------------- | :-------------- | :--: | :----------------------- | :---------------------------------------- | :------------------------------------------------------------------- | :----------------- |
| `tenant_id`                 | `UUID`          | Não  | —                        | PK, FK -> `tenants(id)` ON DELETE CASCADE | Vínculo 1:1 com a organização dona.                                  | Operacional        |
| `primary_color`             | `TEXT`          | Não  | `'#E63946'`              | NOT NULL                                  | Cor primária para theming da loja web do cliente.                    | Dados de Estilo    |
| `secondary_color`           | `TEXT`          | Não  | `'#1D3557'`              | NOT NULL                                  | Cor secundária / contraste da interface.                             | Dados de Estilo    |
| `logo_url`                  | `TEXT`          | Sim  | `NULL`                   | —                                         | URL da imagem do logotipo da loja.                                   | Conteúdo Público   |
| `delivery_fee_base`         | `NUMERIC(10,2)` | Não  | `0.00`                   | CHECK (`delivery_fee_base >= 0`)          | Taxa base de entrega cobrada pelo restaurante.                       | Comercial          |
| `open_hours_json`           | `JSONB`         | Não  | `'{}'::jsonb`            | NOT NULL                                  | Configuração semanal de horários de abertura e fechamento.           | Operacional        |
| `saas_fee_type`             | `TEXT`          | Não  | `'fixed'`                | CHECK (`saas_fee_type IN ('fixed', ...)`) | Modalidade de split da plataforma (`fixed`, `percentage`, `hybrid`). | Financeiro SaaS    |
| `saas_fee_fixed`            | `NUMERIC(10,2)` | Não  | `0.75`                   | CHECK (`saas_fee_fixed >= 0`)             | Taxa fixa cobrada pelo SaaS por pedido aprovado (ex: R$ 0,75).       | Financeiro SaaS    |
| `saas_fee_percent`          | `NUMERIC(5,4)`  | Não  | `0.0200`                 | CHECK (`saas_fee_percent >= 0`)           | Taxa percentual sobre o total do pedido (ex: 2,00%).                 | Financeiro SaaS    |
| `mp_access_token_encrypted` | `TEXT`          | Sim  | `NULL`                   | Criptografia AES-256-GCM                  | Token de acesso OAuth do lojista no Mercado Pago criptografado.      | Segredo Bancário   |
| `mp_public_key`             | `TEXT`          | Sim  | `NULL`                   | —                                         | Chave pública do lojista no Mercado Pago para tokenização de cartão. | Credencial Pública |
| `stripe_account_id`         | `TEXT`          | Sim  | `NULL`                   | —                                         | Identificador da conta conectada Stripe Express (`acct_...`).        | Identificador Fin. |
| `payment_gateway_preferred` | `TEXT`          | Não  | `'mercadopago'`          | NOT NULL                                  | Gateway primário configurado (`mercadopago`, `stripe`).              | Operacional        |
| `gateway_settings_json`     | `JSONB`         | Não  | `'{}'::jsonb`            | NOT NULL                                  | Parâmetros auxiliares de adquirentes e opções de parcelamento.       | Operacional        |
| `created_at`                | `TIMESTAMPTZ`   | Não  | `timezone('utc', now())` | NOT NULL                                  | Registro de criação.                                                 | Auditoria          |
| `updated_at`                | `TIMESTAMPTZ`   | Não  | `timezone('utc', now())` | NOT NULL                                  | Atualizado via trigger `handle_updated_at()`.                        | Auditoria          |

---

### 4.3 Tabela `public.profiles`

Extensão de perfil dos usuários do sistema, sincronizada com o provedor de autenticação (`auth.users`). Evoluída na **Migração 00016** com campos essenciais de contato, controle de bloqueio imediato (`is_active`) e auditoria de login.

| Coluna          | Tipo          | Nulo | Padrão                   | Restrições / Chaves                          | Descrição                                                                          | Classificação LGPD      |
| :-------------- | :------------ | :--: | :----------------------- | :------------------------------------------- | :--------------------------------------------------------------------------------- | :---------------------- |
| `id`            | `UUID`        | Não  | —                        | PK, FK -> `auth.users(id)` ON DELETE CASCADE | ID do usuário autenticado.                                                         | Identificador Auth      |
| `tenant_id`     | `UUID`        | Sim  | `NULL`                   | FK -> `tenants(id)` ON DELETE CASCADE        | Tenant ao qual o colaborador pertence (nulo para `superadmin` e `customer` OAuth). | Isolamento Multi-Tenant |
| `full_name`     | `TEXT`        | Não  | —                        | NOT NULL                                     | Nome completo cadastrado.                                                          | Dado Pessoal (PII)      |
| `email`         | `TEXT`        | Sim  | `NULL`                   | —                                            | E-mail corporativo ou de contato sincronizado com `auth.users`.                    | Dado Pessoal (PII)      |
| `phone`         | `TEXT`        | Sim  | `NULL`                   | —                                            | Telefone / WhatsApp do colaborador para teleatendimento e contato operacional.     | Dado Pessoal (PII)      |
| `phone_hash`    | `TEXT`        | Sim  | `NULL`                   | —                                            | Hash SHA-256 do telefone para verificação sem exposição em claro.                  | Pseudonimizado (LGPD)   |
| `role`          | `user_role`   | Não  | `'customer'`             | NOT NULL                                     | Papel funcional do usuário no tenant (`tenant_admin`, `attendant`, etc.).          | Controle de Acesso      |
| `is_active`     | `BOOLEAN`     | Não  | `true`                   | NOT NULL                                     | Status da conta (permite desativação e bloqueio imediato no middleware).           | Operacional / Segurança |
| `last_login_at` | `TIMESTAMPTZ` | Sim  | `NULL`                   | —                                            | Registro de data e hora do último acesso operacional ao sistema.                   | Auditoria               |
| `created_at`    | `TIMESTAMPTZ` | Não  | `timezone('utc', now())` | NOT NULL                                     | Registro de criação.                                                               | Auditoria               |
| `updated_at`    | `TIMESTAMPTZ` | Não  | `timezone('utc', now())` | NOT NULL                                     | Atualizado via trigger `handle_updated_at()`.                                      | Auditoria               |

> **Constraint de Segurança**:
> `CONSTRAINT chk_profile_tenant CHECK (role IN ('superadmin', 'customer') OR tenant_id IS NOT NULL)`
> Garante que todos os colaboradores operacionais (`tenant_admin`, `kitchen`, `attendant`, `courier`) estejam vinculados a um `tenant_id`, enquanto consumidores finais (`customer` autenticados via Google OAuth) utilizam `public.tenant_customers` para isolamento individual por pizzaria.

> **Índices de Performance (Migração 00016)**:
>
> - `idx_profiles_tenant_active_role ON public.profiles (tenant_id, is_active, role)`: Acelera consultas de colaboradores ativos, cálculo de métricas de equipe e filtragem por cargo.
> - `idx_profiles_tenant_email ON public.profiles (tenant_id, email)`: Otimiza resolução e verificação de duplicidade de e-mail por organização.

---

### 4.4 Tabela `public.categories`

Categorização de produtos do cardápio (ex: Pizzas Salgadas, Doces, Bebidas, Calzones).

| Coluna       | Tipo          | Nulo | Padrão                   | Restrições / Chaves                   | Descrição                               |
| :----------- | :------------ | :--: | :----------------------- | :------------------------------------ | :-------------------------------------- |
| `id`         | `UUID`        | Não  | `gen_random_uuid()`      | PK                                    | Identificador da categoria.             |
| `tenant_id`  | `UUID`        | Não  | —                        | FK -> `tenants(id)` ON DELETE CASCADE | Tenant proprietário da categoria.       |
| `name`       | `TEXT`        | Não  | —                        | NOT NULL                              | Nome da categoria no cardápio.          |
| `sort_order` | `INT`         | Não  | `0`                      | NOT NULL                              | Posição ordinal de apresentação visual. |
| `active`     | `BOOLEAN`     | Não  | `true`                   | NOT NULL                              | Status de exibição no cardápio público. |
| `created_at` | `TIMESTAMPTZ` | Não  | `timezone('utc', now())` | NOT NULL                              | Registro de criação.                    |
| `updated_at` | `TIMESTAMPTZ` | Não  | `timezone('utc', now())` | NOT NULL                              | Atualizado via trigger.                 |

> **Constraint**: `CONSTRAINT uq_categories_tenant_name UNIQUE (tenant_id, name)`

---

### 4.5 Tabela `public.products`

Produtos disponíveis no cardápio (pizzas, bebidas, sobremesas).

| Coluna           | Tipo            | Nulo | Padrão                   | Restrições / Chaves                       | Descrição                                                                           |
| :--------------- | :-------------- | :--: | :----------------------- | :---------------------------------------- | :---------------------------------------------------------------------------------- |
| `id`             | `UUID`          | Não  | `gen_random_uuid()`      | PK                                        | Identificador único do produto.                                                     |
| `tenant_id`      | `UUID`          | Não  | —                        | FK -> `tenants(id)` ON DELETE CASCADE     | Tenant proprietário.                                                                |
| `category_id`    | `UUID`          | Não  | —                        | FK -> `categories(id)` ON DELETE RESTRICT | Categoria associada.                                                                |
| `name`           | `TEXT`          | Não  | —                        | NOT NULL                                  | Nome comercial do produto.                                                          |
| `description`    | `TEXT`          | Sim  | `NULL`                   | —                                         | Descrição de ingredientes e modo de preparo.                                        |
| `image_url`      | `TEXT`          | Sim  | `NULL`                   | —                                         | Fotografia em alta resolução do produto.                                            |
| `is_pizza`       | `BOOLEAN`       | Não  | `false`                  | NOT NULL                                  | Define se segue regras de montagem (tamanho/sabores).                               |
| `min_cost_price` | `NUMERIC(10,2)` | Não  | `0.00`                   | NOT NULL, CHECK (`min_cost_price >= 0`)   | Preço de custo mínimo para proteção contra margem negativa (Floor Price Guardrail). |
| `active`         | `BOOLEAN`       | Não  | `true`                   | NOT NULL                                  | Se o item está ativo para vendas.                                                   |
| `created_at`     | `TIMESTAMPTZ`   | Não  | `timezone('utc', now())` | NOT NULL                                  | Registro de criação.                                                                |
| `updated_at`     | `TIMESTAMPTZ`   | Não  | `timezone('utc', now())` | NOT NULL                                  | Atualizado via trigger.                                                             |

> **Constraint**: `CONSTRAINT uq_products_tenant_name UNIQUE (tenant_id, name)`

---

### 4.6 Tabela `public.pizza_sizes`

Definição dos tamanhos disponíveis e regras de fatiamento e sabores suportados.

| Coluna        | Tipo            | Nulo | Padrão                   | Restrições / Chaves                   | Descrição                                          |
| :------------ | :-------------- | :--: | :----------------------- | :------------------------------------ | :------------------------------------------------- |
| `id`          | `UUID`          | Não  | `gen_random_uuid()`      | PK                                    | Identificador do tamanho.                          |
| `tenant_id`   | `UUID`          | Não  | —                        | FK -> `tenants(id)` ON DELETE CASCADE | Tenant proprietário.                               |
| `name`        | `TEXT`          | Não  | —                        | NOT NULL                              | Ex: `Broto`, `Média`, `Grande`, `Gigante`.         |
| `slices`      | `INT`           | Não  | —                        | CHECK (`slices > 0`)                  | Quantidade de pedaços/fatias.                      |
| `max_flavors` | `INT`           | Não  | —                        | CHECK (`max_flavors > 0`)             | Limite de sabores simultâneos (ex: até 4 sabores). |
| `base_price`  | `NUMERIC(10,2)` | Não  | `0.00`                   | CHECK (`base_price >= 0`)             | Preço base cobrado para a massa/tamanho.           |
| `active`      | `BOOLEAN`       | Não  | `true`                   | NOT NULL                              | Disponibilidade para pedidos.                      |
| `created_at`  | `TIMESTAMPTZ`   | Não  | `timezone('utc', now())` | NOT NULL                              | Registro de criação.                               |
| `updated_at`  | `TIMESTAMPTZ`   | Não  | `timezone('utc', now())` | NOT NULL                              | Atualizado via trigger.                            |

> **Constraint**: `CONSTRAINT uq_pizza_sizes_tenant_name UNIQUE (tenant_id, name)`

---

### 4.7 Tabela `public.pizza_flavors`

Vínculo entre o produto pizza e suas regras de precificação por sabor (adicionais).

| Coluna             | Tipo            | Nulo | Padrão                   | Restrições / Chaves                    | Descrição                                    |
| :----------------- | :-------------- | :--: | :----------------------- | :------------------------------------- | :------------------------------------------- |
| `id`               | `UUID`          | Não  | `gen_random_uuid()`      | PK                                     | Identificador do sabor.                      |
| `tenant_id`        | `UUID`          | Não  | —                        | FK -> `tenants(id)` ON DELETE CASCADE  | Tenant proprietário.                         |
| `product_id`       | `UUID`          | Não  | —                        | FK -> `products(id)` ON DELETE CASCADE | Produto associado que representa o sabor.    |
| `additional_price` | `NUMERIC(10,2)` | Não  | `0.00`                   | CHECK (`additional_price >= 0`)        | Valor adicional para sabores nobres/gourmet. |
| `active`           | `BOOLEAN`       | Não  | `true`                   | NOT NULL                               | Disponibilidade do sabor na cozinha.         |
| `created_at`       | `TIMESTAMPTZ`   | Não  | `timezone('utc', now())` | NOT NULL                               | Registro de criação.                         |
| `updated_at`       | `TIMESTAMPTZ`   | Não  | `timezone('utc', now())` | NOT NULL                               | Atualizado via trigger.                      |

> **Constraint**: `CONSTRAINT uq_pizza_flavors_tenant_product UNIQUE (tenant_id, product_id)`

---

### 4.8 Tabela `public.pizza_crusts`

Definição das opções de massas e bordas recheadas customizáveis pelo painel administrativo da pizzaria para a vitrine online e PDV.

| Coluna             | Tipo            | Nulo | Padrão                   | Restrições / Chaves                   | Descrição                                                      |
| :----------------- | :-------------- | :--: | :----------------------- | :------------------------------------ | :------------------------------------------------------------- |
| `id`               | `UUID`          | Não  | `gen_random_uuid()`      | PK                                    | Identificador único da opção de borda.                         |
| `tenant_id`        | `UUID`          | Não  | —                        | FK -> `tenants(id)` ON DELETE CASCADE | Tenant proprietário.                                           |
| `slug`             | `TEXT`          | Não  | —                        | NOT NULL                              | Slug identificador (ex: `traditional`, `stuffed_catupiry`).    |
| `name`             | `TEXT`          | Não  | —                        | NOT NULL                              | Nome da borda (ex: `Borda Recheada Catupiry Original`).        |
| `additional_price` | `NUMERIC(10,2)` | Não  | `0.00`                   | CHECK (`additional_price >= 0`)       | Valor adicional cobrado pela borda recheada.                   |
| `is_default`       | `BOOLEAN`       | Não  | `false`                  | NOT NULL                              | Indica se é a seleção padrão da casa (ex: tradicional grátis). |
| `sort_order`       | `INT`           | Não  | `0`                      | NOT NULL                              | Ordem de apresentação nos seletores da vitrine e PDV.          |
| `active`           | `BOOLEAN`       | Não  | `true`                   | NOT NULL                              | Disponibilidade imediata para pedidos.                         |
| `created_at`       | `TIMESTAMPTZ`   | Não  | `timezone('utc', now())` | NOT NULL                              | Registro de criação.                                           |
| `updated_at`       | `TIMESTAMPTZ`   | Não  | `timezone('utc', now())` | NOT NULL                              | Atualizado via trigger.                                        |

> **Constraint**: `CONSTRAINT uq_pizza_crusts_tenant_name UNIQUE (tenant_id, name)`  
> **Índices**: `idx_pizza_crusts_tenant_sort ON public.pizza_crusts (tenant_id, sort_order)`, `idx_pizza_crusts_active ON public.pizza_crusts (tenant_id, active)`

---

### 4.9 Tabela `public.orders`

Cabeçalho do pedido contendo informações de faturamento, entrega, pagamento e status.

| Coluna                  | Tipo             | Nulo | Padrão                   | Restrições / Chaves                     | Descrição                            | Classificação LGPD  |
| :---------------------- | :--------------- | :--: | :----------------------- | :-------------------------------------- | :----------------------------------- | :------------------ |
| `id`                    | `UUID`           | Não  | `gen_random_uuid()`      | PK                                      | Código único universal do pedido.    | Operacional         |
| `tenant_id`             | `UUID`           | Não  | —                        | FK -> `tenants(id)` ON DELETE CASCADE   | Tenant destinatário do pedido.       | Isolamento          |
| `customer_profile_id`   | `UUID`           | Não  | —                        | FK -> `profiles(id)` ON DELETE RESTRICT | Cliente comprador.                   | PII / LGPD          |
| `status`                | `order_status`   | Não  | `'received'`             | NOT NULL                                | Estado no fluxo operacional.         | Operacional         |
| `total_amount`          | `NUMERIC(10,2)`  | Não  | `0.00`                   | CHECK (`total_amount >= 0`)             | Valor total líquido (itens + frete). | Financeiro          |
| `delivery_fee`          | `NUMERIC(10,2)`  | Não  | `0.00`                   | CHECK (`delivery_fee >= 0`)             | Custo da entrega computado.          | Financeiro          |
| `payment_method`        | `payment_method` | Não  | —                        | NOT NULL                                | Forma escolhida pelo cliente.        | Financeiro          |
| `payment_status`        | `payment_status` | Não  | `'pending'`              | NOT NULL                                | Status perante adquirente/caixa.     | Financeiro          |
| `delivery_address_json` | `JSONB`          | Não  | `'{}'::jsonb`            | NOT NULL                                | Endereço higienizado e estruturado.  | Dado Pessoal (LGPD) |
| `created_at`            | `TIMESTAMPTZ`    | Não  | `timezone('utc', now())` | NOT NULL                                | Momento em que o pedido foi feito.   | Auditoria           |
| `updated_at`            | `TIMESTAMPTZ`    | Não  | `timezone('utc', now())` | NOT NULL                                | Atualizado via trigger.              | Auditoria           |

---

### 4.9 Tabela `public.order_items`

Itens individuais de um pedido, permitindo registro de pizzas com múltiplos sabores ou produtos prontos.

| Coluna         | Tipo            | Nulo | Padrão                   | Restrições / Chaves                        | Descrição                                   |
| :------------- | :-------------- | :--: | :----------------------- | :----------------------------------------- | :------------------------------------------ |
| `id`           | `UUID`          | Não  | `gen_random_uuid()`      | PK                                         | Identificador do item.                      |
| `order_id`     | `UUID`          | Não  | —                        | FK -> `orders(id)` ON DELETE CASCADE       | Pedido pai.                                 |
| `tenant_id`    | `UUID`          | Não  | —                        | FK -> `tenants(id)` ON DELETE CASCADE      | Tenant isolado.                             |
| `product_id`   | `UUID`          | Não  | —                        | FK -> `products(id)` ON DELETE RESTRICT    | Produto base.                               |
| `size_id`      | `UUID`          | Sim  | `NULL`                   | FK -> `pizza_sizes(id)` ON DELETE SET NULL | Tamanho (se pizza).                         |
| `flavors_json` | `JSONB`         | Sim  | `NULL`                   | —                                          | Array com sabores fracionados e adicionais. |
| `quantity`     | `INT`           | Não  | —                        | CHECK (`quantity > 0`)                     | Quantidade de unidades do item.             |
| `unit_price`   | `NUMERIC(10,2)` | Não  | —                        | CHECK (`unit_price >= 0`)                  | Preço unitário final apurado.               |
| `subtotal`     | `NUMERIC(10,2)` | Não  | —                        | CHECK (`subtotal >= 0`)                    | `quantity * unit_price`.                    |
| `created_at`   | `TIMESTAMPTZ`   | Não  | `timezone('utc', now())` | NOT NULL                                   | Timestamp de criação.                       |

---

### 4.10 Tabela `public.order_status_history`

Trilha de auditoria cronológica das alterações de estado do pedido (preenchida automaticamente via trigger).

| Coluna        | Tipo           | Nulo | Padrão                   | Restrições / Chaves                     | Descrição                            |
| :------------ | :------------- | :--: | :----------------------- | :-------------------------------------- | :----------------------------------- |
| `id`          | `UUID`         | Não  | `gen_random_uuid()`      | PK                                      | Identificador do registro histórico. |
| `order_id`    | `UUID`         | Não  | —                        | FK -> `orders(id)` ON DELETE CASCADE    | Pedido auditado.                     |
| `tenant_id`   | `UUID`         | Não  | —                        | FK -> `tenants(id)` ON DELETE CASCADE   | Tenant proprietário.                 |
| `from_status` | `order_status` | Sim  | `NULL`                   | —                                       | Status anterior (`NULL` na criação). |
| `to_status`   | `order_status` | Não  | —                        | NOT NULL                                | Novo status assumido.                |
| `changed_by`  | `UUID`         | Sim  | `NULL`                   | FK -> `profiles(id)` ON DELETE SET NULL | Usuário que realizou a alteração.    |
| `created_at`  | `TIMESTAMPTZ`  | Não  | `timezone('utc', now())` | NOT NULL                                | Carimbo de data/hora do evento.      |

---

### 4.11 Tabela `public.audit_logs` (Conformidade LGPD)

Tabela para registro de logs de segurança, acesso e operações sensíveis.

| Coluna         | Tipo          | Nulo | Padrão                   | Restrições / Chaves                     | Descrição                                   | Classificação LGPD  |
| :------------- | :------------ | :--: | :----------------------- | :-------------------------------------- | :------------------------------------------ | :------------------ |
| `id`           | `UUID`        | Não  | `gen_random_uuid()`      | PK                                      | Identificador do log.                       | Segurança           |
| `tenant_id`    | `UUID`        | Sim  | `NULL`                   | FK -> `tenants(id)` ON DELETE SET NULL  | Tenant associado (nulo para evento global). | Isolamento          |
| `actor_id`     | `UUID`        | Sim  | `NULL`                   | FK -> `profiles(id)` ON DELETE SET NULL | Usuário que executou a ação.                | Rastreabilidade     |
| `action`       | `TEXT`        | Não  | —                        | NOT NULL                                | Ex: `LOGIN`, `UPDATE_SETTINGS`, `DISPATCH`. | Trilha de Auditoria |
| `resource`     | `TEXT`        | Não  | —                        | NOT NULL                                | Entidade afetada (`orders`, `profiles`).    | Trilha de Auditoria |
| `details_json` | `JSONB`       | Não  | `'{}'::jsonb`            | NOT NULL                                | Payload sanitizado sem senhas/cartões.      | Evidência Forense   |
| `ip_address`   | `TEXT`        | Sim  | `NULL`                   | —                                       | Endereço IP do requisitante.                | Dado de Segurança   |
| `timestamp`    | `TIMESTAMPTZ` | Não  | `timezone('utc', now())` | NOT NULL                                | Data e hora exata do evento.                | Registro Temporal   |

> **Regra de Ouro da LGPD (Imutabilidade Física)**:
> Esta tabela **não possui políticas nem permissão de UPDATE ou DELETE**. Qualquer tentativa é interceptada e abortada pelo trigger `trg_audit_logs_immutable`, garantindo que os logs sejam imutáveis contra fraudes ou adulterações.

---

### 4.12 Tabela `public.payments` (Transações Financeiras e Split)

Armazena as cobranças, liquidações e cálculo de divisão de valores (Split) entre a plataforma SaaS e o restaurante, em conformidade estrita com PCI-DSS.

| Coluna                  | Tipo             | Nulo | Padrão                   | Restrições / Chaves                      | Descrição                                                               | Classificação LGPD |
| :---------------------- | :--------------- | :--: | :----------------------- | :--------------------------------------- | :---------------------------------------------------------------------- | :----------------- |
| `id`                    | `UUID`           | Não  | `gen_random_uuid()`      | PK                                       | Identificador universal da transação.                                   | Dado Financeiro    |
| `tenant_id`             | `UUID`           | Não  | —                        | FK -> `tenants(id)` ON DELETE CASCADE    | Pizzaria beneficiária da liquidação.                                    | Isolamento RLS     |
| `order_id`              | `UUID`           | Não  | —                        | FK -> `orders(id)` ON DELETE CASCADE     | Pedido comercial correspondente.                                        | Rastreabilidade    |
| `gateway`               | `TEXT`           | Não  | —                        | NOT NULL (`mercadopago`, `stripe`, etc.) | Provedor de pagamento que processou a cobrança.                         | Operacional        |
| `external_reference`    | `TEXT`           | Sim  | `NULL`                   | —                                        | Identificador da cobrança no gateway (ex: `pi_...` ou ID Mercado Pago). | Integração         |
| `payment_method`        | `payment_method` | Não  | —                        | NOT NULL (`pix`, `credit_card`, ...)     | Modalidade de pagamento empregada.                                      | Dado Financeiro    |
| `payment_method_detail` | `TEXT`           | Sim  | `NULL`                   | —                                        | Bandeira ou subtipo (ex: `visa`, `mastercard`, `pix`, `cash_change`).   | Dado Financeiro    |
| `status`                | `payment_status` | Não  | `'pending'`              | NOT NULL (`pending`, `paid`, ...)        | Estado transacional da liquidação.                                      | Dado Financeiro    |
| `amount`                | `NUMERIC(10,2)`  | Não  | —                        | CHECK (`amount >= 0`)                    | Valor bruto total transacionado na comanda.                             | Dado Financeiro    |
| `saas_fee_amount`       | `NUMERIC(10,2)`  | Não  | `0.00`                   | CHECK (`saas_fee_amount >= 0`)           | Comissão de split retida automaticamente pela plataforma SaaS.          | Financeiro SaaS    |
| `net_merchant_amount`   | `NUMERIC(10,2)`  | Não  | `0.00`                   | CHECK (`net_merchant_amount >= 0`)       | Valor líquido creditado na conta bancária da pizzaria.                  | Financeiro Tenant  |
| `split_type`            | `TEXT`           | Não  | `'none'`                 | NOT NULL (`fixed`, `percentage`, etc.)   | Regra de split aplicada no momento do faturamento.                      | Financeiro SaaS    |
| `split_rate`            | `NUMERIC(5,4)`   | Sim  | `0.0000`                 | —                                        | Percentual de take-rate aplicado na transação.                          | Financeiro SaaS    |
| `split_fixed_fee`       | `NUMERIC(10,2)`  | Sim  | `0.00`                   | —                                        | Tarifa fixa por pedido aplicada na transação.                           | Financeiro SaaS    |
| `qr_code`               | `TEXT`           | Sim  | `NULL`                   | —                                        | Código Pix Copia-e-Cola (padrão EMVCo / BACEN).                         | Meio de Pagamento  |
| `qr_code_base64`        | `TEXT`           | Sim  | `NULL`                   | —                                        | Imagem visual do QR Code Pix em Base64.                                 | Meio de Pagamento  |
| `ticket_url`            | `TEXT`           | Sim  | `NULL`                   | —                                        | URL do comprovante externo bancário emitido pelo adquirente.            | Comprovante        |
| `expires_at`            | `TIMESTAMPTZ`    | Sim  | `NULL`                   | —                                        | Expiração do QR Code Pix dinâmico (TTL padrão 15 min).                  | Temporalidade      |
| `paid_at`               | `TIMESTAMPTZ`    | Sim  | `NULL`                   | —                                        | Data e hora exata da autorização bancária confirmada via webhook.       | Auditoria          |
| `change_for`            | `NUMERIC(10,2)`  | Sim  | `NULL`                   | —                                        | Valor para troco informado no caso de dinheiro em espécie.              | Caixa              |
| `card_last4`            | `VARCHAR(4)`     | Sim  | `NULL`                   | Scope PCI-DSS estrito                    | Apenas os 4 últimos dígitos do cartão (para conferência do portador).   | PCI-DSS Seguro     |
| `card_brand`            | `TEXT`           | Sim  | `NULL`                   | —                                        | Bandeira do cartão emissor (ex: `Visa`, `Mastercard`, `Elo`).           | Dado Operacional   |
| `gateway_metadata`      | `JSONB`          | Não  | `'{}'::jsonb`            | NOT NULL                                 | Resposta crua sanitizada do gateway para conciliação.                   | Auditoria Técnica  |
| `created_at`            | `TIMESTAMPTZ`    | Não  | `timezone('utc', now())` | NOT NULL                                 | Registro da criação da transação.                                       | Auditoria          |
| `updated_at`            | `TIMESTAMPTZ`    | Não  | `timezone('utc', now())` | NOT NULL                                 | Atualizado via trigger `handle_updated_at()`.                           | Auditoria          |

---

### 4.13 Tabela `public.processed_events` (Idempotência e Defesa contra Replay)

Controla o processamento único de webhooks externos de adquirentes e parceiros, impedindo duplo débito e ataques de repetição (_replay attacks_).

| Coluna         | Tipo          | Nulo | Padrão                   | Restrições / Chaves                | Descrição                                                       | Classificação LGPD |
| :------------- | :------------ | :--: | :----------------------- | :--------------------------------- | :-------------------------------------------------------------- | :----------------- |
| `id`           | `UUID`        | Não  | `gen_random_uuid()`      | PK                                 | Identificador do evento auditado.                               | Segurança          |
| `event_id`     | `TEXT`        | Não  | —                        | NOT NULL, UNIQUE com `gateway`     | Identificador único universal do evento no gateway de origem.   | Rastreabilidade    |
| `gateway`      | `TEXT`        | Não  | —                        | NOT NULL (`mercadopago`, `stripe`) | Gateway remetente do webhook.                                   | Segurança          |
| `event_type`   | `TEXT`        | Não  | —                        | NOT NULL                           | Tipo de evento (ex: `payment.created`, `charge.succeeded`).     | Operacional        |
| `payload_hash` | `TEXT`        | Não  | —                        | NOT NULL                           | Hash SHA-256 do corpo HTTP bruto para validação de integridade. | Evidência Forense  |
| `processed_at` | `TIMESTAMPTZ` | Não  | `timezone('utc', now())` | NOT NULL                           | Data e hora do processamento com sucesso.                       | Auditoria          |
| `created_at`   | `TIMESTAMPTZ` | Não  | `timezone('utc', now())` | NOT NULL                           | Data e hora do recebimento da requisição.                       | Auditoria          |

---

### 4.14 Tabela `public.user_devices` (Mobile & Push Notifications - Fase 4)

Gerencia tokens de dispositivos nativos móveis (FCM para Android e APNs para iOS) vinculados ao usuário e tenant.

| Coluna           | Tipo          | Nulo | Padrão                   | Restrições / Chaves                             | Descrição                                         | Classificação LGPD    |
| :--------------- | :------------ | :--: | :----------------------- | :---------------------------------------------- | :------------------------------------------------ | :-------------------- |
| `id`             | `UUID`        | Não  | `gen_random_uuid()`      | PK                                              | Identificador do dispositivo registrado.          | Dados Técnicos        |
| `user_id`        | `UUID`        | Não  | —                        | FK -> `auth.users(id)` ON DELETE CASCADE        | Usuário titular do smartphone/tablet.             | Identificador Pessoal |
| `tenant_id`      | `UUID`        | Não  | —                        | FK -> `tenants(id)` ON DELETE CASCADE           | Tenant no qual o app está contextualizado.        | Operacional           |
| `platform`       | `TEXT`        | Não  | —                        | CHECK (`platform IN ('android', 'ios', 'web')`) | Plataforma nativa do dispositivo.                 | Técnico               |
| `fcm_token`      | `TEXT`        | Sim  | `NULL`                   | UNIQUE com (`tenant_id`, `user_id`)             | Token do Firebase Cloud Messaging (Android).      | Comunicação Segura    |
| `apns_token`     | `TEXT`        | Sim  | `NULL`                   | UNIQUE com (`tenant_id`, `user_id`)             | Device Token Apple Push Notification service.     | Comunicação Segura    |
| `device_name`    | `TEXT`        | Sim  | `NULL`                   | —                                               | Nome amigável do aparelho (ex: "iPhone 15 Pro").  | Dado Técnico          |
| `device_model`   | `TEXT`        | Sim  | `NULL`                   | —                                               | Modelo de hardware (ex: "Pixel 8", "SM-S918B").   | Dado Técnico          |
| `os_version`     | `TEXT`        | Sim  | `NULL`                   | —                                               | Versão do sistema operacional (ex: "Android 14"). | Dado Técnico          |
| `app_version`    | `TEXT`        | Sim  | `NULL`                   | —                                               | Versão do aplicativo instalado (ex: "1.0.0").     | Dado Técnico          |
| `is_active`      | `BOOLEAN`     | Não  | `true`                   | NOT NULL                                        | Indica se o token está ativo para envios.         | Operacional           |
| `last_active_at` | `TIMESTAMPTZ` | Não  | `timezone('utc', now())` | NOT NULL                                        | Última interação registrada pelo cliente.         | Auditoria             |
| `created_at`     | `TIMESTAMPTZ` | Não  | `timezone('utc', now())` | NOT NULL                                        | Registro de primeiro cadastro.                    | Auditoria             |
| `updated_at`     | `TIMESTAMPTZ` | Não  | `timezone('utc', now())` | NOT NULL                                        | Atualizado no refresh de token.                   | Auditoria             |

> **Constraint**: `CONSTRAINT chk_device_token_presence CHECK (fcm_token IS NOT NULL OR apns_token IS NOT NULL)`

---

### 4.15 Tabela `public.notification_logs` (Auditoria de Push Notifications - Fase 4)

Histórico e auditoria de cada mensagem push transmitida via Firebase ou APNs aos clientes.

| Coluna          | Tipo          | Nulo | Padrão                    | Restrições / Chaves                                 | Descrição                                   | Classificação LGPD    |
| :-------------- | :------------ | :--: | :------------------------ | :-------------------------------------------------- | :------------------------------------------ | :-------------------- |
| `id`            | `UUID`        | Não  | `gen_random_uuid()`       | PK                                                  | Identificador da notificação disparada.     | Auditoria             |
| `tenant_id`     | `UUID`        | Não  | —                         | FK -> `tenants(id)` ON DELETE CASCADE               | Tenant emissor do alerta.                   | Operacional           |
| `order_id`      | `UUID`        | Sim  | `NULL`                    | FK -> `orders(id)` ON DELETE SET NULL               | Pedido associado ao status disparado.       | Operacional           |
| `user_id`       | `UUID`        | Sim  | `NULL`                    | FK -> `auth.users(id)` ON DELETE CASCADE            | Destinatário da notificação push.           | Identificador Pessoal |
| `platform`      | `TEXT`        | Não  | —                         | NOT NULL (`android`, `ios`, `web`)                  | Plataforma de destino.                      | Técnico               |
| `title`         | `TEXT`        | Não  | —                         | NOT NULL                                            | Título exibido no banner push.              | Comunicação           |
| `body`          | `TEXT`        | Não  | —                         | NOT NULL                                            | Mensagem resumida entregue ao cliente.      | Comunicação           |
| `channel_id`    | `TEXT`        | Não  | `'pizzaria_order_status'` | NOT NULL                                            | Canal Android NotificationChannel.          | Técnico               |
| `payload`       | `JSONB`       | Não  | `'{}'::jsonb`             | NOT NULL                                            | Metadados extras (ex: deep link, order_id). | Técnico               |
| `status`        | `TEXT`        | Não  | `'sent'`                  | CHECK (`status IN ('sent', 'failed', 'delivered')`) | Estado de entrega do push gateway.          | Auditoria             |
| `error_message` | `TEXT`        | Sim  | `NULL`                    | —                                                   | Mensagem de erro caso o envio falhe.        | Auditoria Técnica     |
| `created_at`    | `TIMESTAMPTZ` | Não  | `timezone('utc', now())`  | NOT NULL                                            | Data e hora exata do disparo.               | Auditoria             |

---

### 4.16 Tabela `public.inventory_items` (Insumos e Estoque BOM - Fase 5)

Estoque físico registrado de insumos brutos (farinha, queijo, molho, caixas e coberturas) por tenant.

| Coluna          | Tipo            | Nulo | Padrão                   | Restrições / Chaves                            | Descrição                                | Classificação LGPD |
| :-------------- | :-------------- | :--: | :----------------------- | :--------------------------------------------- | :--------------------------------------- | :----------------- |
| `id`            | `UUID`          | Não  | `gen_random_uuid()`      | PK                                             | Identificador único do insumo.           | Operacional        |
| `tenant_id`     | `UUID`          | Não  | —                        | FK -> `tenants(id)` ON DELETE CASCADE          | Tenant proprietário do estoque.          | Operacional        |
| `key`           | `TEXT`          | Não  | —                        | NOT NULL (`cheese`, `flour`, `sauce`, etc.)    | Chave técnica mapeada no motor BOM.      | Operacional        |
| `name`          | `TEXT`          | Não  | —                        | NOT NULL                                       | Nome comercial do insumo.                | Operacional        |
| `unit`          | `TEXT`          | Não  | —                        | CHECK (`unit IN ('kg', 'litros', 'unidades')`) | Unidade métrica de consumo e compra.     | Operacional        |
| `current_stock` | `NUMERIC(10,2)` | Não  | `0.00`                   | NOT NULL                                       | Quantidade atual física em estoque.      | Operacional        |
| `minimum_stock` | `NUMERIC(10,2)` | Não  | `0.00`                   | NOT NULL                                       | Ponto de pedido mínimo de segurança.     | Operacional        |
| `cost_per_unit` | `NUMERIC(10,2)` | Não  | `0.00`                   | NOT NULL                                       | Custo médio de aquisição por unidade/kg. | Dado Financeiro    |
| `created_at`    | `TIMESTAMPTZ`   | Não  | `timezone('utc', now())` | NOT NULL                                       | Registro de criação.                     | Auditoria          |
| `updated_at`    | `TIMESTAMPTZ`   | Não  | `timezone('utc', now())` | NOT NULL                                       | Atualizado via trigger de inventário.    | Auditoria          |

> **Constraint**: `CONSTRAINT unq_inventory_tenant_key UNIQUE (tenant_id, key)`

---

### 4.17 Tabela `public.inventory_movements` (Livro-Razão e Auditoria de Movimentações de Estoque)

Livro-razão (_ledger_) de auditoria de cada variação de saldo dos insumos (compras, entradas manuais, perdas, contagens de balanço físico e consumo por vendas).

| Coluna           | Tipo            | Nulo | Padrão                   | Restrições / Chaves                                                                                     | Descrição                                         | Classificação LGPD |
| :--------------- | :-------------- | :--: | :----------------------- | :------------------------------------------------------------------------------------------------------ | :------------------------------------------------ | :----------------- |
| `id`             | `UUID`          | Não  | `gen_random_uuid()`      | PK                                                                                                      | Identificador único da movimentação.              | Operacional        |
| `tenant_id`      | `UUID`          | Não  | —                        | FK -> `tenants(id)` ON DELETE CASCADE                                                                   | Pizzaria proprietária da movimentação.            | Operacional        |
| `item_key`       | `TEXT`          | Não  | —                        | NOT NULL (`cheese`, `flour`, `sauce`, etc.)                                                             | Chave técnica do insumo movimentado.              | Operacional        |
| `movement_type`  | `TEXT`          | Não  | —                        | CHECK (`movement_type IN ('PURCHASE_IN', 'MANUAL_ENTRY', 'LOSS', 'INVENTORY_COUNT', 'SALE_DEDUCTION')`) | Tipo da movimentação de estoque.                  | Operacional        |
| `quantity`       | `NUMERIC(10,2)` | Não  | —                        | NOT NULL                                                                                                | Quantidade movimentada (positiva ou negativa).    | Operacional        |
| `previous_stock` | `NUMERIC(10,2)` | Não  | —                        | NOT NULL                                                                                                | Saldo físico imediatamente anterior ao evento.    | Operacional        |
| `new_stock`      | `NUMERIC(10,2)` | Não  | —                        | NOT NULL                                                                                                | Saldo físico resultante após o evento.            | Operacional        |
| `cost_per_unit`  | `NUMERIC(10,2)` | Sim  | `0.00`                   | —                                                                                                       | Custo de aquisição unitário registrado no evento. | Dado Financeiro    |
| `notes`          | `TEXT`          | Sim  | `NULL`                   | —                                                                                                       | Fornecedor, motivo de ajuste ou observações.      | Operacional        |
| `nfe_key`        | `VARCHAR(44)`   | Sim  | `NULL`                   | —                                                                                                       | Chave de acesso de 44 dígitos da NF-e vinculada.  | Fiscal             |
| `invoice_number` | `VARCHAR(20)`   | Sim  | `NULL`                   | —                                                                                                       | Número da nota fiscal emitida pelo distribuidor.  | Fiscal             |
| `created_by`     | `TEXT`          | Sim  | `'Gerência'`             | —                                                                                                       | Usuário ou rotina responsável pelo lançamento.    | Auditoria          |
| `created_at`     | `TIMESTAMPTZ`   | Não  | `timezone('utc', now())` | NOT NULL                                                                                                | Timestamp exato da gravação do movimento.         | Auditoria          |

---

### 4.18 Tabela `public.nfe_imports` (Registro Fiscal e Anti-Duplicidade de Faturas NF-e)

Rastreia faturas eletrônicas (Modelo 55 ou 65 SEFAZ) importadas via arquivo XML para impedir lançamentos duplicados e auditar compras com distribuidores.

| Coluna           | Tipo            | Nulo | Padrão                   | Restrições / Chaves                   | Descrição                                        | Classificação LGPD |
| :--------------- | :-------------- | :--: | :----------------------- | :------------------------------------ | :----------------------------------------------- | :----------------- |
| `id`             | `UUID`          | Não  | `gen_random_uuid()`      | PK                                    | Identificador único da importação.               | Operacional        |
| `tenant_id`      | `UUID`          | Não  | —                        | FK -> `tenants(id)` ON DELETE CASCADE | Inquilino que deu entrada na fatura fiscal.      | Operacional        |
| `nfe_key`        | `VARCHAR(44)`   | Não  | —                        | NOT NULL                              | Chave de acesso única de 44 dígitos da SEFAZ.    | Fiscal             |
| `invoice_number` | `VARCHAR(20)`   | Não  | —                        | NOT NULL                              | Número impresso da Nota Fiscal.                  | Fiscal             |
| `supplier_name`  | `TEXT`          | Não  | —                        | NOT NULL                              | Razão Social ou nome fantasia do fornecedor.     | Operacional        |
| `supplier_cnpj`  | `VARCHAR(20)`   | Sim  | `NULL`                   | —                                     | CNPJ cadastral da empresa emitente.              | Fiscal             |
| `issued_at`      | `TIMESTAMPTZ`   | Sim  | `NULL`                   | —                                     | Data e hora oficial de emissão da nota fiscal.   | Fiscal             |
| `total_amount`   | `NUMERIC(10,2)` | Não  | `0.00`                   | NOT NULL                              | Valor total faturado no documento fiscal.        | Financeiro         |
| `items_count`    | `INTEGER`       | Não  | `0`                      | NOT NULL                              | Quantidade de insumos confirmados na importação. | Operacional        |
| `xml_raw`        | `TEXT`          | Sim  | `NULL`                   | —                                     | Payload XML bruto persistido para auditoria.     | Técnico            |
| `imported_by`    | `TEXT`          | Sim  | `'Gerência'`             | —                                     | Usuário responsável pela aprovação da nota.      | Auditoria          |
| `created_at`     | `TIMESTAMPTZ`   | Não  | `timezone('utc', now())` | NOT NULL                              | Data e hora do processamento da importação.      | Auditoria          |

> **Constraint**: `CONSTRAINT unq_nfe_tenant_key UNIQUE (tenant_id, nfe_key)`

---

### 4.19 Tabela `public.stock_prediction_reports` (Previsão de Demanda IA - Fase 5)

Relatórios executivos gerados semanalmente pela IA com projeção de consumo de pizzas e lista de compras.

| Coluna                  | Tipo          | Nulo | Padrão                   | Restrições / Chaves                                                          | Descrição                                         | Classificação LGPD |
| :---------------------- | :------------ | :--: | :----------------------- | :--------------------------------------------------------------------------- | :------------------------------------------------ | :----------------- |
| `id`                    | `UUID`        | Não  | `gen_random_uuid()`      | PK                                                                           | Identificador único do relatório preditivo.       | Operacional        |
| `tenant_id`             | `UUID`        | Não  | —                        | FK -> `tenants(id)` ON DELETE CASCADE                                        | Tenant analisado pelo motor preditivo.            | Operacional        |
| `period_start`          | `DATE`        | Não  | —                        | NOT NULL                                                                     | Data inicial do fim de semana projetado.          | Operacional        |
| `period_end`            | `DATE`        | Não  | —                        | NOT NULL                                                                     | Data final do fim de semana projetado.            | Operacional        |
| `projected_pizzas`      | `INTEGER`     | Não  | —                        | NOT NULL                                                                     | Demanda total projetada de pizzas no período.     | Operacional        |
| `forecast_details_json` | `JSONB`       | Não  | `'{}'::jsonb`            | NOT NULL                                                                     | Decomposição diária por multiplicador e clima.    | Dados Analíticos   |
| `comparison_items_json` | `JSONB`       | Não  | `'[]'::jsonb`            | NOT NULL                                                                     | Comparativo estoque vs necessidade com urgências. | Dados Analíticos   |
| `executive_summary`     | `TEXT`        | Não  | —                        | NOT NULL                                                                     | Parecer executivo estruturado gerado pela IA.     | Operacional        |
| `whatsapp_status`       | `TEXT`        | Não  | `'pending'`              | CHECK (`whatsapp_status IN ('pending', 'sent', 'failed', 'not_configured')`) | Status de envio do relatório para o gerente.      | Operacional        |
| `whatsapp_sent_at`      | `TIMESTAMPTZ` | Sim  | `NULL`                   | —                                                                            | Timestamp do envio para WhatsApp.                 | Auditoria          |
| `created_at`            | `TIMESTAMPTZ` | Não  | `timezone('utc', now())` | NOT NULL                                                                     | Timestamp da geração do relatório.                | Auditoria          |

---

### 4.20 Tabela `public.dynamic_pricing_configs` (Parâmetros de Precificação Dinâmica - Fase 5)

Configurações de capacidade nominal, regras de ociosidade e tolerância a picos de cozinha por pizzaria.

| Coluna                         | Tipo            | Nulo | Padrão                                 | Restrições / Chaves                            | Descrição                                          | Classificação LGPD |
| :----------------------------- | :-------------- | :--: | :------------------------------------- | :--------------------------------------------- | :------------------------------------------------- | :----------------- |
| `id`                           | `UUID`          | Não  | `gen_random_uuid()`                    | PK                                             | Identificador da configuração do tenant.           | Operacional        |
| `tenant_id`                    | `UUID`          | Não  | —                                      | FK -> `tenants(id)` ON DELETE CASCADE, UNIQUE  | Inquilino proprietário da regra.                   | Operacional        |
| `nominal_capacity_per_hour`    | `INTEGER`       | Não  | `40`                                   | CHECK (`> 0`)                                  | Capacidade nominal de produção de pizzas/hora.     | Operacional        |
| `idle_capacity_threshold`      | `NUMERIC(4,2)`  | Não  | `0.20`                                 | CHECK (`> 0 AND <= 1.0`)                       | Limiar de utilização ociosa (padrão 20%).          | Operacional        |
| `idle_discount_percent`        | `NUMERIC(5,2)`  | Não  | `15.00`                                | CHECK (`>= 0 AND <= 90`)                       | Desconto percentual aplicado na Flash Sale.        | Comercial          |
| `idle_duration_minutes`        | `INTEGER`       | Não  | `45`                                   | CHECK (`> 0`)                                  | Duração da promoção relâmpago em minutos.          | Operacional        |
| `idle_target_flavors`          | `JSONB`         | Não  | `'["Calabresa", "Marguerita"]'::jsonb` | NOT NULL                                       | Sabores elegíveis para a promoção relâmpago.       | Comercial          |
| `idle_push_radius_km`          | `NUMERIC(5,2)`  | Não  | `3.00`                                 | CHECK (`> 0`)                                  | Raio máximo em km para envio de push notification. | Geográfico         |
| `peak_oven_threshold`          | `INTEGER`       | Não  | `15`                                   | CHECK (`> 0`)                                  | Número de pizzas no forno para disparo de pico.    | Operacional        |
| `peak_wait_minutes_threshold`  | `INTEGER`       | Não  | `50`                                   | CHECK (`> 0`)                                  | Fila de espera em minutos para modulação.          | Operacional        |
| `peak_delivery_surcharge`      | `NUMERIC(10,2)` | Não  | `2.00`                                 | CHECK (`>= 0`)                                 | Sobretaxa temporária de frete no pico.             | Financeiro         |
| `peak_recovery_wait_threshold` | `INTEGER`       | Não  | `25`                                   | CHECK (`> 0`)                                  | Tempo de espera para desarmar modulação de pico.   | Operacional        |
| `promotion_mode`               | `TEXT`          | Não  | `'AUTOMATIC'`                          | CHECK (`IN ('AUTOMATIC', 'MANAGER_APPROVAL')`) | Modo de ativação (Autônomo vs Gerente).            | Operacional        |
| `created_at`                   | `TIMESTAMPTZ`   | Não  | `timezone('utc', now())`               | NOT NULL                                       | Registro de criação.                               | Auditoria          |
| `updated_at`                   | `TIMESTAMPTZ`   | Não  | `timezone('utc', now())`               | NOT NULL                                       | Atualizado nas alterações de configuração.         | Auditoria          |

> **Sincronização em Tempo Real e Acesso Público (Migração 00012)**:
> Esta tabela está incluída na publicação `supabase_realtime` e possui política RLS `dynamic_pricing_configs_select_policy` permitindo leitura pública para clientes da vitrine referente a estabelecimentos ativos (`t.active = true`).

---

### 4.21 Tabela `public.dynamic_pricing_events` (Eventos de Promoção e Modulação - Fase 5)

Registro histórico de ativação, métricas da cozinha e ciclo de vida de promoções relâmpago e picos.

| Coluna                  | Tipo            | Nulo | Padrão                   | Restrições / Chaves                                                                        | Descrição                                           | Classificação LGPD |
| :---------------------- | :-------------- | :--: | :----------------------- | :----------------------------------------------------------------------------------------- | :-------------------------------------------------- | :----------------- |
| `id`                    | `UUID`          | Não  | `gen_random_uuid()`      | PK                                                                                         | Identificador único do evento.                      | Operacional        |
| `tenant_id`             | `UUID`          | Não  | —                        | FK -> `tenants(id)` ON DELETE CASCADE                                                      | Tenant onde o evento ocorreu.                       | Operacional        |
| `event_type`            | `TEXT`          | Não  | —                        | CHECK (`IN ('FLASH_SALE_IDLE', 'PEAK_MODULATION', 'PEAK_RECOVERY', 'FLASH_SALE_EXPIRED')`) | Tipo de evento dinâmico.                            | Operacional        |
| `status`                | `TEXT`          | Não  | `'ACTIVE'`               | CHECK (`IN ('PENDING_APPROVAL', 'ACTIVE', 'EXPIRED', 'RESOLVED', 'REJECTED')`)             | Estado operacional do evento.                       | Operacional        |
| `metrics_snapshot_json` | `JSONB`         | Não  | `'{}'::jsonb`            | NOT NULL                                                                                   | Fotografia dos indicadores de cozinha na ativação.  | Dados Técnicos     |
| `details_json`          | `JSONB`         | Não  | `'{}'::jsonb`            | NOT NULL                                                                                   | Justificativa analítica da modulação.               | Operacional        |
| `discount_percent`      | `NUMERIC(5,2)`  | Sim  | `NULL`                   | —                                                                                          | Percentual de desconto concedido.                   | Financeiro         |
| `delivery_surcharge`    | `NUMERIC(10,2)` | Sim  | `NULL`                   | —                                                                                          | Sobretaxa de frete aplicada.                        | Financeiro         |
| `added_wait_minutes`    | `INTEGER`       | Sim  | `NULL`                   | —                                                                                          | Minutos adicionais somados à estimativa de entrega. | Operacional        |
| `activated_at`          | `TIMESTAMPTZ`   | Não  | `timezone('utc', now())` | NOT NULL                                                                                   | Momento da ativação.                                | Auditoria          |
| `expires_at`            | `TIMESTAMPTZ`   | Sim  | `NULL`                   | —                                                                                          | Expiração programada da promoção relâmpago.         | Temporalidade      |
| `created_at`            | `TIMESTAMPTZ`   | Não  | `timezone('utc', now())` | NOT NULL                                                                                   | Registro de auditoria.                              | Auditoria          |

> **Sincronização em Tempo Real e Acesso Público (Migração 00012)**:
> Esta tabela está incluída na publicação `supabase_realtime` e possui política RLS `dynamic_pricing_events_select_policy` permitindo leitura pública para clientes da vitrine para eventos com `status = 'ACTIVE'` de lojas ativas, viabilizando o ecossistema reativo Zero-F5 de promoções relâmpago e modulação de entrega. Gestores e atendentes possuem permissão `dynamic_pricing_events_staff_manage` para ativar e resolver modulações.

---

### 4.22 Tabela `public.tenant_customers` (Perfis e Endereços de Clientes Isolados por Pizzaria)

Armazena os dados cadastrais e de endereço de entrega do consumidor final isolados estritamente por pizzaria (`UNIQUE (tenant_id, user_id)`), permitindo que um cliente (autenticado via Google OAuth 2.0 ou provisionado via teleatendimento/balcão) mantenha cadastros e endereços independentes em cada estabelecimento da plataforma.

| Coluna            | Tipo          | Nulo | Padrão                   | Restrições / Chaves                      | Descrição                                                                       | Classificação LGPD      |
| :---------------- | :------------ | :--: | :----------------------- | :--------------------------------------- | :------------------------------------------------------------------------------ | :---------------------- |
| `id`              | `UUID`        | Não  | `gen_random_uuid()`      | PK                                       | Identificador único universal do vínculo cliente-pizzaria.                      | Operacional             |
| `tenant_id`       | `UUID`        | Não  | —                        | FK -> `tenants(id)` ON DELETE CASCADE    | Pizzaria à qual este cadastro de cliente pertence (Isolamento Multi-Tenant).    | Isolamento Multi-Tenant |
| `user_id`         | `UUID`        | Não  | —                        | FK -> `auth.users(id)` ON DELETE CASCADE | Identificador do usuário no Supabase Auth (`auth.users`).                       | Identificador Auth      |
| `full_name`       | `TEXT`        | Não  | `''`                     | NOT NULL                                 | Nome completo do cliente salvo nesta pizzaria.                                  | Dado Pessoal (PII)      |
| `email`           | `TEXT`        | Sim  | `NULL`                   | —                                        | Endereço de e-mail de contato, faturamento ou sintético (`@pizzaria.internal`). | Dado Pessoal (PII)      |
| `phone`           | `TEXT`        | Sim  | `NULL`                   | —                                        | Celular / WhatsApp para contato de entrega e teleatendimento.                   | Dado Pessoal (PII)      |
| `cep`             | `TEXT`        | Sim  | `NULL`                   | —                                        | CEP do endereço de entrega (8 dígitos numéricos).                               | Dado Pessoal (LGPD)     |
| `street`          | `TEXT`        | Sim  | `NULL`                   | —                                        | Logradouro / Rua / Avenida de entrega.                                          | Dado Pessoal (LGPD)     |
| `number`          | `TEXT`        | Sim  | `NULL`                   | —                                        | Número da residência ou edifício.                                               | Dado Pessoal (LGPD)     |
| `complement`      | `TEXT`        | Sim  | `NULL`                   | —                                        | Complemento (apartamento, bloco, casa).                                         | Dado Pessoal (LGPD)     |
| `neighborhood`    | `TEXT`        | Sim  | `NULL`                   | —                                        | Bairro de entrega.                                                              | Dado Pessoal (LGPD)     |
| `city`            | `TEXT`        | Sim  | `'São Paulo'`            | NOT NULL                                 | Cidade de entrega (padrão 'São Paulo').                                         | Dado Pessoal (LGPD)     |
| `state`           | `TEXT`        | Sim  | `'SP'`                   | NOT NULL                                 | Unidade Federativa (padrão 'SP').                                               | Dado Pessoal (LGPD)     |
| `reference_point` | `TEXT`        | Sim  | `NULL`                   | —                                        | Ponto de referência para orientação do entregador / motoboy.                    | Dado Pessoal (LGPD)     |
| `created_at`      | `TIMESTAMPTZ` | Não  | `timezone('utc', now())` | NOT NULL                                 | Data e hora do primeiro cadastro na pizzaria.                                   | Auditoria               |
| `updated_at`      | `TIMESTAMPTZ` | Não  | `timezone('utc', now())` | NOT NULL                                 | Atualizado automaticamente via trigger `trg_tenant_customers_updated_at`.       | Auditoria               |

> [!NOTE]
> **Integridade Referencial e Restrições de Chaves**:
>
> - `CONSTRAINT uq_tenant_customers_tenant_user UNIQUE (tenant_id, user_id)`: Garante exatamente um perfil por cliente em cada pizzaria.
> - `FOREIGN KEY (tenant_id) REFERENCES public.tenants(id) ON DELETE CASCADE`: Remove cadastros de clientes ao desprovisionar o estabelecimento.
> - `FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE`: Em conformidade com o direito ao esquecimento LGPD, a exclusão da conta em `auth.users` propaga a remoção imediata dos perfis vinculados.

> [!TIP]
> **Estratégia de Índices e Performance (Migrações 00009 e 00015)**:
>
> - `idx_tenant_customers_tenant_user ON (tenant_id, user_id)`: Acelera resolução do cliente autenticado e verificações de unicidade.
> - `idx_tenant_customers_user ON (user_id)`: Indexação reversa para consultas do cliente no Storefront e painel "Minha Conta".
> - `idx_tenant_customers_tenant_phone ON (tenant_id, phone)`: _(Migração 00015)_ Otimiza busca instantânea por telefone/WhatsApp no teleatendimento e frente de caixa.
> - `idx_tenant_customers_tenant_full_name ON (tenant_id, full_name)`: _(Migração 00015)_ Acelera buscas textuais por nome de clientes da loja.
> - `idx_tenant_customers_tenant_email ON (tenant_id, email)`: _(Migração 00015)_ Acelera localização por e-mail para faturamento e conciliação.
> - `idx_tenant_customers_tenant_neighborhood ON (tenant_id, neighborhood)`: _(Migração 00015)_ Agiliza filtros logísticos de entregas e taxas por bairro.

---

### 4.23 Tabela `public.role_permissions` (Catálogo de Permissões Padrão por Cargo - Fase 7)

Armazena a matriz de permissões padrão atribuídas a cada cargo operacional (`tenant_admin`, `attendant`, `kitchen` e `courier`), cobrindo as **34 permissões granulares** distribuídas nos **11 domínios operacionais** da plataforma.

| Coluna           | Tipo          | Nulo | Padrão                   | Restrições / Chaves | Descrição                                                            | Classificação LGPD |
| :--------------- | :------------ | :--: | :----------------------- | :------------------ | :------------------------------------------------------------------- | :----------------- |
| `role`           | `user_role`   | Não  | —                        | PK                  | Papel operacional base (`tenant_admin`, `attendant`, etc.).          | Controle de Acesso |
| `permission_key` | `TEXT`        | Não  | —                        | PK                  | Chave canônica da permissão granular (ex: `orders.cancel`).          | Controle de Acesso |
| `module_group`   | `TEXT`        | Não  | —                        | NOT NULL            | Agrupamento funcional (Painel, PDV, Caixa, Pedidos, Clientes, etc.). | Operacional        |
| `description`    | `TEXT`        | Não  | —                        | NOT NULL            | Descrição explicativa da capacidade autorizada pela chave.           | Operacional        |
| `created_at`     | `TIMESTAMPTZ` | Não  | `timezone('utc', now())` | NOT NULL            | Registro de criação.                                                 | Auditoria          |

> [!NOTE]
> **Integridade e Índices (Migração 00016)**:
>
> - `PRIMARY KEY (role, permission_key)`: Impede duplicações de permissões para o mesmo cargo.
> - `idx_role_permissions_role ON public.role_permissions (role)`: Acelera o carregamento em lote das permissões padrão do cargo.

> [!IMPORTANT]
> **Políticas de RLS**:
>
> - `role_permissions_select_policy`: Leitura pública para todos os usuários autenticados (`TO authenticated USING (true)`).
> - `role_permissions_admin_write_policy`: Mutações no catálogo base restritas exclusivamente ao `superadmin` (`USING (public.is_superadmin())`).

---

### 4.24 Tabela `public.user_permissions` (Overrides Granulares por Colaborador - Fase 7)

Armazena as concessões extraordinárias (`granted = true`, `+`) e revogações específicas (`granted = false`, `-`) atribuídas individualmente a um colaborador, permitindo flexibilidade sem necessidade de criar novos cargos no banco.

| Coluna           | Tipo          | Nulo | Padrão                   | Restrições / Chaves                               | Descrição                                                                 | Classificação LGPD      |
| :--------------- | :------------ | :--: | :----------------------- | :------------------------------------------------ | :------------------------------------------------------------------------ | :---------------------- |
| `user_id`        | `UUID`        | Não  | —                        | PK, FK -> `public.profiles(id)` ON DELETE CASCADE | Colaborador titular do override de permissão.                             | Identificador Auth      |
| `tenant_id`      | `UUID`        | Não  | —                        | FK -> `public.tenants(id)` ON DELETE CASCADE      | Estabelecimento onde a permissão vigora (Isolamento Multi-Tenant).        | Isolamento Multi-Tenant |
| `permission_key` | `TEXT`        | Não  | —                        | PK                                                | Chave da permissão customizada (ex: `orders.export_csv`).                 | Controle de Acesso      |
| `granted`        | `BOOLEAN`     | Não  | —                        | NOT NULL                                          | `true`: concessão manual (+); `false`: revogação explícita (-).           | Controle de Acesso      |
| `updated_by`     | `UUID`        | Sim  | `NULL`                   | FK -> `public.profiles(id)` ON DELETE SET NULL    | Gestor (`tenant_admin`) que realizou a última alteração do override.      | Auditoria LGPD          |
| `updated_at`     | `TIMESTAMPTZ` | Não  | `timezone('utc', now())` | NOT NULL                                          | Atualizado automaticamente via trigger `trg_user_permissions_updated_at`. | Auditoria               |

> [!NOTE]
> **Integridade e Índices (Migração 00016)**:
>
> - `PRIMARY KEY (user_id, permission_key)`: Garante no máximo um override por permissão para cada colaborador.
> - `idx_user_permissions_tenant_user ON public.user_permissions (tenant_id, user_id)`: Otimiza resolução rápida no login e listagem de equipe.
> - `FOREIGN KEY (tenant_id) REFERENCES public.tenants(id) ON DELETE CASCADE`: Limpeza automática em desprovisionamento.
> - `FOREIGN KEY (user_id) REFERENCES public.profiles(id) ON DELETE CASCADE`: Remoção em conformidade com o direito ao esquecimento LGPD.

> [!IMPORTANT]
> **Políticas de RLS**:
>
> - `user_permissions_select_policy`: O próprio usuário lê seus overrides (`auth.uid() = user_id`), o gestor da pizzaria lê os overrides da sua loja (`tenant_id = public.current_user_tenant_id() AND public.current_user_role() = 'tenant_admin'`) e o `superadmin` possui visão global.
> - `user_permissions_write_policy`: Mutações permitidas unicamente ao `tenant_admin` do mesmo tenant ou ao `superadmin`.

---

## 5. Matriz de Políticas RLS (Row Level Security)

Todas as políticas operam com funções auxiliares seguras (`SECURITY DEFINER` com `SET search_path = public`):

- `public.current_user_tenant_id()`: Extrai com segurança o `tenant_id` do perfil do usuário autenticado no banco.
- `public.current_user_role()`: Retorna o enum `user_role` associado à sessão atual.
- `public.is_superadmin()`: Valida se o usuário autenticado possui role de superadministrador.

### 5.1 Matriz de Acesso por Entidade e Papel

| Tabela                     |        Público / Anônimo         |                    Customer (Cliente)                     |                             Kitchen (Cozinha)                              |                                     Courier (Entregador)                                     |                      Attendant & Tenant Admin                       |                      Superadmin                       |
| :------------------------- | :------------------------------: | :-------------------------------------------------------: | :------------------------------------------------------------------------: | :------------------------------------------------------------------------------------------: | :-----------------------------------------------------------------: | :---------------------------------------------------: |
| `tenants`                  | SELECT (apenas se `active=true`) |                 SELECT (ativo ou próprio)                 |                          SELECT (próprio tenant)                           |                                   SELECT (próprio tenant)                                    |                  SELECT + UPDATE (próprio tenant)                   |      SELECT + INSERT + UPDATE + DELETE (Global)       |
| `tenant_settings`          |    SELECT (de tenants ativos)    |                SELECT (de tenants ativos)                 |                          SELECT (próprio tenant)                           |                                   SELECT (próprio tenant)                                    |                        ALL (próprio tenant)                         |                     ALL (Global)                      |
| `profiles`                 |            Bloqueado             |             SELECT + UPDATE (próprio perfil)              |                          SELECT (próprio perfil)                           |                                   SELECT (próprio perfil)                                    |                   ALL (membros do próprio tenant)                   |                     ALL (Global)                      |
| `categories`               | SELECT (ativas de lojas ativas)  |              SELECT (ativas de lojas ativas)              |                          SELECT (próprio tenant)                           |                                   SELECT (próprio tenant)                                    |                        ALL (próprio tenant)                         |                     ALL (Global)                      |
| `products`                 | SELECT (ativos de lojas ativas)  |              SELECT (ativos de lojas ativas)              |                          SELECT (próprio tenant)                           |                                   SELECT (próprio tenant)                                    |                        ALL (próprio tenant)                         |                     ALL (Global)                      |
| `pizza_sizes`              | SELECT (ativos de lojas ativas)  |              SELECT (ativos de lojas ativas)              |                          SELECT (próprio tenant)                           |                                   SELECT (próprio tenant)                                    |                        ALL (próprio tenant)                         |                     ALL (Global)                      |
| `pizza_flavors`            | SELECT (ativos de lojas ativas)  |              SELECT (ativos de lojas ativas)              |                          SELECT (próprio tenant)                           |                                   SELECT (próprio tenant)                                    |                        ALL (próprio tenant)                         |                     ALL (Global)                      |
| `pizza_crusts`             | SELECT (ativas de lojas ativas)  |              SELECT (ativas de lojas ativas)              |                          SELECT (próprio tenant)                           |                                   SELECT (próprio tenant)                                    |                        ALL (próprio tenant)                         |                     ALL (Global)                      |
| `orders`                   |            Bloqueado             |  SELECT (próprios pedidos)<br>INSERT (próprios pedidos)   | SELECT + UPDATE (apenas status `received` e `preparing` do próprio tenant) | SELECT (`in_transit`, `preparing`)<br>UPDATE (`in_transit` -> `completed`) do próprio tenant |        SELECT + UPDATE (todos os pedidos do próprio tenant)         |   SELECT (Leitura irrestrita p/ billing/auditoria)    |
| `order_items`              |            Bloqueado             |     SELECT + INSERT (itens de seus próprios pedidos)      |                   SELECT (itens dos pedidos da cozinha)                    |                             SELECT (itens do pedido em entrega)                              |              ALL (itens de pedidos do próprio tenant)               |                     ALL (Global)                      |
| `order_status_history`     |            Bloqueado             |            SELECT (histórico de seus pedidos)             |                        SELECT (histórico do tenant)                        |                                 SELECT (histórico do tenant)                                 |                SELECT + INSERT (histórico do tenant)                |                     ALL (Global)                      |
| `payments`                 |            Bloqueado             |         SELECT (transações dos próprios pedidos)          |                                 Bloqueado                                  |                                          Bloqueado                                           |        SELECT + INSERT + UPDATE (transações próprio tenant)         |                     ALL (Global)                      |
| `processed_events`         |            Bloqueado             |                         Bloqueado                         |                                 Bloqueado                                  |                                          Bloqueado                                           |                              Bloqueado                              |          ALL (Global / service_role apenas)           |
| `audit_logs`               |            Bloqueado             |                         Bloqueado                         |                                 Bloqueado                                  |                                          Bloqueado                                           |               SELECT (apenas logs do próprio tenant)                | SELECT + INSERT (Auditoria Global, sem UPDATE/DELETE) |
| `user_devices`             |            Bloqueado             | SELECT + INSERT + UPDATE + DELETE (próprios dispositivos) |                                 Bloqueado                                  |                                          Bloqueado                                           |       SELECT + UPDATE + DELETE (dispositivos próprio tenant)        |                     ALL (Global)                      |
| `notification_logs`        |            Bloqueado             |              SELECT (próprias notificações)               |                                 Bloqueado                                  |                                          Bloqueado                                           |               SELECT (logs de push do próprio tenant)               |                     ALL (Global)                      |
| `inventory_items`          |            Bloqueado             |                         Bloqueado                         |                     SELECT (insumos do próprio tenant)                     |                                          Bloqueado                                           |                        ALL (próprio tenant)                         |                     ALL (Global)                      |
| `inventory_movements`      |            Bloqueado             |                         Bloqueado                         |                  SELECT (movimentações do próprio tenant)                  |                                          Bloqueado                                           |                        ALL (próprio tenant)                         |                     ALL (Global)                      |
| `nfe_imports`              |            Bloqueado             |                         Bloqueado                         |                                 Bloqueado                                  |                                          Bloqueado                                           |                        ALL (próprio tenant)                         |                     ALL (Global)                      |
| `stock_prediction_reports` |            Bloqueado             |                         Bloqueado                         |                                 Bloqueado                                  |                                          Bloqueado                                           |                        ALL (próprio tenant)                         |                     ALL (Global)                      |
| `dynamic_pricing_configs`  |    SELECT (de tenants ativos)    |                SELECT (de tenants ativos)                 |                          SELECT (próprio tenant)                           |                                          Bloqueado                                           |                        ALL (próprio tenant)                         |                     ALL (Global)                      |
| `dynamic_pricing_events`   | SELECT (se ativo e tenant ativo) |             SELECT (se ativo e tenant ativo)              |                            ALL (próprio tenant)                            |                                          Bloqueado                                           |                        ALL (próprio tenant)                         |                     ALL (Global)                      |
| `tenant_customers`         |            Bloqueado             |   SELECT + INSERT + UPDATE (próprio `user_id` por loja)   |                                 Bloqueado                                  |                                          Bloqueado                                           | SELECT + INSERT + UPDATE (clientes do próprio tenant - Migr. 00015) |                     ALL (Global)                      |
| `role_permissions`         |            Bloqueado             |                         Bloqueado                         |                     SELECT (catálogo base do sistema)                      |                              SELECT (catálogo base do sistema)                               |           SELECT (catálogo base do sistema - Migr. 00016)           |              ALL (Global - Migr. 00016)               |
| `user_permissions`         |            Bloqueado             |                         Bloqueado                         |                        SELECT (próprios overrides)                         |                                 SELECT (próprios overrides)                                  |      ALL (overrides da equipe do próprio tenant - Migr. 00016)      |              ALL (Global - Migr. 00016)               |

---

## 6. Funções e Triggers Automatizados

### 6.1 `handle_new_user()`

Disparado pelo evento `AFTER INSERT ON auth.users` (Atualizado na **Migração 00016**):

- Mapeia automaticamente os metadados do Supabase Auth (`raw_user_meta_data`), extraindo `full_name` ou `name` (compatível com o payload do provedor Google OAuth 2.0).
- Converte o papel enviado ou adota o padrão `customer`.
- Associa o `tenant_id` apropriado para usuários operacionais ou mantém `NULL` para clientes globais autenticados via OAuth (`customer`), cujo isolamento por pizzaria ocorre na tabela `public.tenant_customers`.
- Sincroniza em texto claro as colunas `email` e `phone` para contato operacional direto, além do status ativo inicial `is_active` (padrão `true`).
- Se informado telefone, gera automaticamente o `phone_hash` via `digest(..., 'sha256')` para blind indexing e preservação da privacidade.
- Insere ou atualiza o perfil correspondente na tabela `public.profiles`.

### 6.2 `handle_updated_at()`

Disparado pelo evento `BEFORE UPDATE`:

- Atualiza a coluna `updated_at` para `timezone('utc', now())` em todas as tabelas operacionais.

### 6.3 `handle_order_status_change()`

Disparado pelo evento `AFTER INSERT OR UPDATE OF status ON public.orders`:

- Ao criar um pedido (`INSERT`), registra o status inicial (`from_status: NULL`, `to_status: NEW.status`).
- Ao atualizar o status (`UPDATE`), registra a transição exata com o ID do ator autenticado (`changed_by: auth.uid()`).

### 6.4 `prevent_audit_log_modification()`

Disparado pelo evento `BEFORE UPDATE OR DELETE ON public.audit_logs`:

- Emite exceção explícita (`RAISE EXCEPTION`), impedindo que registros de auditoria sejam adulterados ou excluídos, atendendo às exigências de conformidade forense e regulatória.

### 6.5 `sync_pizza_flavor_from_product()` (Sincronização de Preços de Pizzas)

Disparado pelo evento `AFTER INSERT OR UPDATE OF base_price, is_pizza, active ON public.products`:

- Quando um produto do tipo pizza é salvo no Painel Administrativo, extrai o menor preço de tamanho ativo do tenant (`MIN(pizza_sizes.base_price)`).
- Calcula o valor adicional do sabor: `additional_price = max(0, products.base_price - min_size_price)`.
- Executa `UPSERT` em `public.pizza_flavors`, mantendo a tabela de sabores sincronizada.
- Normaliza `products.base_price` para refletir `min_size_price + additional_price`, garantindo que o Admin e a vitrine online mostrem exatamente o mesmo valor inicial ("A partir de").
- Utiliza `pg_trigger_depth() > 1` para prevenção de loops infinitos de recursão entre triggers.

### 6.6 `sync_product_price_from_flavor()` (Sincronização ao Alterar Sabor)

Disparado pelo evento `AFTER INSERT OR UPDATE OF additional_price, active ON public.pizza_flavors`:

- Quando o preço adicional de um sabor é atualizado (via API ou backoffice), recalcula e atualiza automaticamente `public.products.base_price = min_size_price + additional_price`.

### 6.7 `sync_product_prices_from_size()` (Sincronização ao Alterar Tamanhos)

Disparado pelo evento `AFTER INSERT OR UPDATE OF base_price, active OR DELETE ON public.pizza_sizes`:

- Quando o gestor da pizzaria edita o preço base de um tamanho (ex: reajuste do tamanho Broto), adiciona um novo tamanho ou pausa um tamanho ativo, este trigger recalcula em lote o preço inicial `"A partir de"` de **todas as pizzas ativas do tenant**.
- Garante consistência imediata entre o cardápio e a vitrine sem necessidade de intervenção manual produto por produto.

---

## 7. Conformidade com a LGPD (Lei Geral de Proteção de Dados)

1. **Princípio da Necessidade e Minimização**:
   - Dados de cartão de crédito **nunca** são armazenados no banco de dados da aplicação; a integração é feita via tokenização direta com o gateway (PCI-DSS compliant).
   - O campo `phone_hash` permite busca e validação de duplicidade ou autenticação de dois fatores sem expor o número telefônico em texto puro em índices abertos.
2. **Pseudonimização de Dados Sensíveis**:
   - O CNPJ das pizzarias é gravado em hash criptográfico SHA-256 (`cnpj_hash`), impedindo vazamento em relatórios desprotegidos.
3. **Proteção do Endereço de Entrega**:
   - O campo `delivery_address_json` armazena exclusivamente os dados mínimos necessários para a rota de entrega. Acesso restrito via RLS ao cliente titular, ao despachante e ao entregador durante o trânsito do pedido.
4. **Imutabilidade e Rastreabilidade**:
   - Todos os acessos administrativos e alterações críticas são consolidados em `audit_logs`. A garantia técnica de imutabilidade bloqueia qualquer tentativa de eliminação retroativa de evidências.
5. **Direito à Anonimização e ao Esquecimento**:
   - A exclusão de um cliente em `auth.users` propaga `ON DELETE CASCADE` para o `profiles`, enquanto chaves em `orders` utilizam `ON DELETE RESTRICT` (para preservação contábil/fiscal legal de 5 anos segundo o Código Tributário Nacional), podendo ter os dados nominais anonimizados sob demanda.

---

## 8. Guia de Manutenção e Comandos Supabase

### 8.1 Aplicar Migrações e Resetar Banco Local

```bash
# Executa todas as migrações em ordem e aplica o seed.sql automaticamente
supabase db reset
```

### 8.2 Verificar Validade e Sintaxe das Políticas RLS

```bash
# Linter de segurança de schema do Supabase
supabase db lint
```

### 8.3 Gerar Tipos TypeScript Atualizados

```bash
# Gerar definições atualizadas diretamente do banco local
supabase gen types typescript --local > packages/database/src/types.ts
```

---

### 8.4 Histórico de Migrações do Banco de Dados

|  Versão   | Arquivo de Migração                                   | Escopo e Principais Alterações                                                                                                                                                                                                                                                                                                                                                                                                   |
| :-------: | :---------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **00001** | `00001_initial_schema.sql`                            | Esquema base multi-tenant: `tenants`, `tenant_settings`, `profiles`, catálogo (`categories`, `products`, `sizes`, `flavors`), `orders`, `order_items`, `payments` e RLS inicial.                                                                                                                                                                                                                                                 |
| **00002** | `00002_catalog_products_price.sql`                    | Ajustes e guardrails de precificação básica de catálogo.                                                                                                                                                                                                                                                                                                                                                                         |
| **00003** | `00003_order_engine_lifecycle.sql`                    | Máquina de estados finita de pedidos e gatilho `handle_order_status_change()`.                                                                                                                                                                                                                                                                                                                                                   |
| **00004** | `00004_payment_gateway_split.sql`                     | Estrutura de split de pagamentos BACEN, gateways Mercado Pago / Stripe e controle de webhooks.                                                                                                                                                                                                                                                                                                                                   |
| **00005** | `00005_realtime_order_events.sql`                     | Configuração de publicações no `supabase_realtime` para esteira de pedidos e KDS.                                                                                                                                                                                                                                                                                                                                                |
| **00006** | `00006_user_devices_and_push_notifications.sql`       | Registro de tokens mobile FCM/APNs (`user_devices`) e histórico de disparos push (`notification_logs`).                                                                                                                                                                                                                                                                                                                          |
| **00007** | `00007_inventory_and_stock_prediction.sql`            | Insumos, fichas técnicas BOM (`inventory_items`) e relatórios preditivos semanais WMA (`stock_prediction_reports`).                                                                                                                                                                                                                                                                                                              |
| **00008** | `00008_dynamic_pricing_and_peak_management.sql`       | Configurações de precificação dinâmica (`dynamic_pricing_configs`) e eventos relâmpago/picos (`dynamic_pricing_events`).                                                                                                                                                                                                                                                                                                         |
| **00009** | `00009_tenant_customers_and_oauth_fix.sql`            | Isolamento de clientes por loja (`tenant_customers`), compatibilidade Google OAuth e blind index de telefones.                                                                                                                                                                                                                                                                                                                   |
| **00010** | `00010_operational_rbac_and_teste_seed.sql`           | Refinamento de papéis operacionais (`kitchen`, `attendant`, `courier`) e seed multi-tenant do ambiente de testes.                                                                                                                                                                                                                                                                                                                |
| **00011** | `00011_pizza_crusts_and_pricing_sync.sql`             | Opções de bordas recheadas (`pizza_crusts`) e triggers bidirecionais de sincronização de preços base.                                                                                                                                                                                                                                                                                                                            |
| **00012** | `00012_dynamic_pricing_storefront_integration.sql`    | Exposição pública controlada de promoções ativas via RLS e realtime para a vitrine online (Zero-F5).                                                                                                                                                                                                                                                                                                                             |
| **00013** | `00013_inventory_movements_and_manual_entry.sql`      | Livro-razão de entradas manuais, perdas e estornos de estoque (`inventory_movements`).                                                                                                                                                                                                                                                                                                                                           |
| **00014** | `00014_nfe_import_and_movement_keys.sql`              | Importação de XML de Notas Fiscais Eletrônicas (`nfe_imports`) e amarração com o estoque.                                                                                                                                                                                                                                                                                                                                        |
| **00015** | `00015_tenant_customers_management_and_search.sql`    | Índices de busca por telefone, e-mail e bairro em `tenant_customers` e políticas RLS de gestão.                                                                                                                                                                                                                                                                                                                                  |
| **00016** | `00016_user_management_and_granular_rbac.sql`         | **Fase 7 — Gestão de Usuários & RBAC Granular**: Evolução de `public.profiles` (`email`, `phone`, `is_active`, `last_login_at`), criação de `public.role_permissions` (catálogo padrão de 34 permissões em 11 módulos), criação de `public.user_permissions` (overrides granulares por colaborador `+` / `-`), políticas RLS granulares, índices `idx_profiles_tenant_active_role` e atualização do trigger `handle_new_user()`. |
| **00017** | `00017_superadmin_saas_billing_and_onboarding.sql`    | **SuperAdmin SaaS Billing & Onboarding**: Gestão de planos, cobrança e suspensão 1-click.                                                                                                                                                                                                                                                                                                                                        |
| **00018** | `00018_tenant_channels_and_ai_agent.sql`              | **Fase 1 — Agente IA & Canais Multi-Tenant**: Criação de `tenant_channel_settings` (WhatsApp Evolution API + Telegram Bot), `ai_agent_conversations` e `ai_agent_messages` (sessões e deduplicação), `ai_knowledge_base` com extensão `pgvector(768)` para RAG, view segura `tenant_public_channels` e vínculo de canal em `orders`.                                                                                             |
| **00019** | `00019_enforce_tenant_customers_user_id_not_null.sql` | **Reforço de Integridade Relacional**: Garantia de que `public.tenant_customers.user_id` é estritamente **NOT NULL**. Todo cliente oriundo de WhatsApp/Telegram tem seu usuário gerado e provisionado automaticamente em `auth.users` e `profiles` pelo `CustomerProvisioningService`.                                                                                                                                           |
| **00020** | `00020_ai_knowledge_base_search_rpc.sql`              | **Fase 3 — Busca Semântica RAG pgvector (Cosine Distance)**: Criação da função RPC `match_tenant_knowledge_base` com busca por similaridade de cossenos (`1 - (embedding <=> query_embedding)`), filtro estrito por `tenant_id` e limiar configurável de similaridade.                                                                                                                                                           |

---

## 9. Módulo de Canais & Atendimento com Agente IA (Fase 1)

### 9.1 `tenant_channel_settings` (Configurações de WhatsApp & Telegram por Loja)

- `id` (UUID, PK)
- `tenant_id` (UUID, FK `tenants.id`, UNIQUE)
- `whatsapp_enabled` (BOOLEAN, default false)
- `whatsapp_phone_number` (TEXT)
- `whatsapp_phone_number_clean` (TEXT, ex: 5511999998888)
- `whatsapp_instance_name` (TEXT, UNIQUE)
- `whatsapp_instance_token` (TEXT)
- `whatsapp_connection_status` (TEXT: disconnected, qrcode, connecting, connected)
- `whatsapp_qrcode_base64` (TEXT)
- `telegram_enabled` (BOOLEAN, default false)
- `telegram_bot_token` (TEXT)
- `telegram_bot_username` (TEXT)
- `telegram_webhook_secret` (TEXT)
- `telegram_connection_status` (TEXT: disconnected, connecting, connected)
- `agent_name` (TEXT, default 'Luigi')
- `agent_welcome_message` (TEXT)
- `agent_tone` (TEXT: cordial_e_agil, tradicional_italiano, descontraido)
- `agent_auto_handoff_minutes` (INT, default 3)
- `proactive_order_updates` (BOOLEAN, default true)
- `allow_ai_orders` (BOOLEAN, default true)
- `created_at`, `updated_at` (TIMESTAMPTZ)

### 9.2 `ai_agent_conversations` (Sessões e Memória de Atendimento)

- `id` (UUID, PK)
- `tenant_id` (UUID, FK `tenants.id`)
- `channel` (TEXT: whatsapp, telegram, web)
- `external_contact_id` (TEXT, telefone ou telegram chat_id)
- `contact_name` (TEXT)
- `customer_id` (UUID, FK `tenant_customers.id`)
- `active_order_id` (UUID, FK `orders.id`)
- `current_stage` (TEXT: greeting, browsing_menu, configuring_pizza, reviewing_cart, collecting_address, calculating_delivery, selecting_payment, awaiting_payment, tracking_order, human_handoff, completed)
- `is_human_handoff` (BOOLEAN, default false)
- `human_operator_id` (UUID, FK `profiles.id`)
- `handoff_requested_at` (TIMESTAMPTZ)
- `cart_state` (JSONB)
- `last_message_preview` (TEXT)
- `last_message_at`, `created_at`, `updated_at` (TIMESTAMPTZ)

### 9.3 `ai_agent_messages` (Histórico e Deduplicação Idempotente)

- `id` (UUID, PK)
- `conversation_id` (UUID, FK `ai_agent_conversations.id`)
- `tenant_id` (UUID, FK `tenants.id`)
- `sender_type` (TEXT: customer, ai_agent, human_operator, system)
- `sender_id` (TEXT)
- `content` (TEXT)
- `raw_payload` (JSONB)
- `message_id_external` (TEXT, UNIQUE per tenant para deduplicação)
- `created_at` (TIMESTAMPTZ)

### 9.4 `ai_knowledge_base` (RAG com pgvector)

- `id` (UUID, PK)
- `tenant_id` (UUID, FK `tenants.id`)
- `category` (TEXT: alergicos, ingredientes, horarios, entregas, politicas, faq_geral)
- `title` (TEXT)
- `content` (TEXT)
- `embedding` (extensions.vector(768) com índice HNSW)
- `active` (BOOLEAN, default true)

### 9.5 Função RPC `match_tenant_knowledge_base` (Fase 3 — RAG Semântico)

Permite busca vetorial por similaridade de cossenos no PostgreSQL utilizando `pgvector`:

```sql
CREATE OR REPLACE FUNCTION public.match_tenant_knowledge_base(
    filter_tenant_id UUID,
    query_embedding extensions.vector(768),
    match_threshold FLOAT DEFAULT 0.5,
    match_count INT DEFAULT 5
)
RETURNS TABLE (
    id UUID,
    category TEXT,
    title TEXT,
    content TEXT,
    similarity FLOAT
)
```

- **Índice HNSW**: `idx_ai_knowledge_base_embedding` acelera consultas em alta dimensionalidade (768 dimensões geradas pelo Gemini `text-embedding-004`).
- **Isolamento de Segurança**: A consulta filtra estritamente por `filter_tenant_id` e respeita RLS com permissões concedidas a `authenticated` e `service_role`.
