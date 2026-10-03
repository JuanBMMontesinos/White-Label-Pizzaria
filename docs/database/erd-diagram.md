# 📊 Diagrama Entidade-Relacionamento (ERD) & Arquitetura de Dados

> **Classificação**: Documentação Técnica de Banco de Dados e Engenharia de Dados  
> **Sistema**: White-Label Multi-Tenant Pizzaria Platform  
> **SGBD**: PostgreSQL 15+ (Supabase Managed Engine)  
> **Versão**: 1.0 (Fase 1 - Baseline de Produção)

---

## 📑 Sumário

1. [Visão Geral da Camada de Persistência](#1-visão-geral-da-camada-de-persistência)
2. [Tipos Customizados (Enums PostgreSQL)](#2-tipos-customizados-enums-postgresql)
3. [Diagrama Entidade-Relacionamento Completo (Mermaid ERD)](#3-diagrama-entidade-relacionamento-completo-mermaid-erd)
4. [Dicionário Estruturado de Entidades e Relacionamentos](#4-dicionário-estruturado-de-entidades-e-relacionamentos)
   - 4.1 [Núcleo de Organização & Inquilinos (Tenancy Core)](#41-núcleo-de-organização--inquilinos-tenancy-core)
   - 4.2 [Catálogo de Produtos & Pizzaria (Menu & Customization)](#42-catálogo-de-produtos--pizzaria-menu--customization)
   - 4.3 [Pedidos, Itens e Ciclo de Vida (Orders & KDS)](#43-pedidos-itens-e-ciclo-de-vida-orders--kds)
   - 4.4 [Auditoria e Conformidade LGPD (Compliance & Audit)](#44-auditoria-e-conformidade-lgpd-compliance--audit)
5. [Estratégia de Índices e Otimização para RLS](#5-estratégia-de-índices-e-otimização-para-rls)
6. [Regras de Integridade Referencial e Comportamento ON DELETE](#6-regras-de-integridade-referencial-e-comportamento-on-delete)
7. [Automação de Triggers e Procedimentos Armazenados](#7-automação-de-triggers-e-procedimentos-armazenados)

---

## 1. Visão Geral da Camada de Persistência

A arquitetura de dados da plataforma Pizzaria White-Label utiliza o modelo **Single-Database, Shared-Schema Multi-Tenancy**. Todas as pizzarias parceiras compartilham a mesma instância do PostgreSQL 15, garantindo eficiência de custos, manutenibilidade unificada e escalabilidade horizontal.

O isolamento absoluto entre inquilinos é imposto pelo **PostgreSQL Row Level Security (RLS)** ativo no nível do kernel em 100% das tabelas operacionais. Nenhuma query na aplicação trafega dados de outro tenant sem passar por checagens criptográficas do token JWT e do identificador `tenant_id`.

---

## 2. Tipos Customizados (Enums PostgreSQL)

Para assegurar tipagem estrita e validação direta no banco de dados, quatro tipos enumerados são declarados:

```sql
-- Papéis funcionais de usuários do sistema
CREATE TYPE user_role AS ENUM (
  'superadmin',    -- Administrador global da plataforma SaaS
  'tenant_admin',  -- Proprietário/Gerente da pizzaria contratante
  'kitchen',       -- Operador de cozinha / KDS (visualiza forno e bancada)
  'attendant',     -- Atendente de balcão e recepcionista de pedidos
  'courier',       -- Entregador / Motoboy
  'customer'       -- Consumidor final
);

-- Máquina de estados finita do ciclo de vida de pedidos
CREATE TYPE order_status AS ENUM (
  'received',      -- Pedido recebido e registrado
  'preparing',     -- Em preparação / montagem / forno
  'in_transit',    -- Despachado com entregador em rota
  'completed',     -- Entregue com sucesso ao consumidor
  'canceled'       -- Cancelado com motivo registrado
);

-- Formas de pagamento suportadas
CREATE TYPE payment_method AS ENUM (
  'credit_card',   -- Cartão de crédito online ou maquininha
  'debit_card',    -- Cartão de débito na entrega
  'pix',           -- Pagamento instantâneo via QR Code Pix
  'cash'           -- Dinheiro em espécie (com troco opcional)
);

-- Estados da liquidação financeira
CREATE TYPE payment_status AS ENUM (
  'pending',       -- Aguardando liquidação ou pagamento na entrega
  'authorized',    -- Limite retido na adquirente
  'paid',          -- Liquidado com sucesso
  'failed',        -- Recusado pelo gateway ou operadora
  'refunded'       -- Estornado ao consumidor
);
```

---

## 3. Diagrama Entidade-Relacionamento Completo (Mermaid ERD)

```mermaid
erDiagram
    auth_users ||--|| profiles : "1:1 vinculação de identidade (id)"
    tenants ||--|| tenant_settings : "1:1 configurações de branding (tenant_id)"
    tenants ||--o{ profiles : "1:N usuários e colaboradores (tenant_id)"
    tenants ||--o{ categories : "1:N categorias do cardápio (tenant_id)"
    tenants ||--o{ products : "1:N produtos e pizzas (tenant_id)"
    tenants ||--o{ pizza_sizes : "1:N tamanhos suportados (tenant_id)"
    tenants ||--o{ pizza_flavors : "1:N regras de sabores (tenant_id)"
    tenants ||--o{ orders : "1:N pedidos recebidos (tenant_id)"
    tenants ||--o{ order_items : "1:N itens individuais (tenant_id)"
    tenants ||--o{ order_status_history : "1:N histórico de transições (tenant_id)"
    tenants ||--o{ payments : "1:N transações financeiras e split (tenant_id)"
    tenants ||--o{ audit_logs : "1:N logs de auditoria LGPD (tenant_id)"

    categories ||--o{ products : "1:N agrupa produtos (category_id)"
    products ||--o| pizza_flavors : "1:1 define preço adicional de sabor (product_id)"

    profiles ||--o{ orders : "1:N histórico de compras do cliente (customer_profile_id)"
    profiles ||--o{ order_status_history : "0:N ator da transição de status (changed_by)"
    profiles ||--o{ audit_logs : "0:N autor da ação auditada (actor_id)"

    orders ||--o{ order_items : "1:N composição do pedido (order_id)"
    orders ||--o{ order_status_history : "1:N trilha cronológica do pedido (order_id)"
    orders ||--o{ payments : "1:N cobranças e liquidação (order_id)"

    products ||--o{ order_items : "1:N produto base do item (product_id)"
    pizza_sizes ||--o{ order_items : "0:N tamanho da pizza (size_id)"

    auth_users {
        uuid id PK "Chave universal Supabase Auth"
        text email "E-mail de login"
        jsonb raw_user_meta_data "Metadados de cadastro"
        timestamptz created_at
    }

    tenants {
        uuid id PK "Identificador único do restaurante"
        text slug UK "Identificador de subdomínio/URL"
        text business_name "Razão Social ou Nome Fantasia"
        text cnpj_hash "Hash HMAC-SHA256 (Blind Index)"
        boolean active "Status de operação (true=ativo)"
        text plan "Plano contratado (starter, pro...)"
        timestamptz created_at "Data de provisionamento"
        timestamptz updated_at "Data da última alteração"
    }

    tenant_settings {
        uuid tenant_id PK,FK "Referência 1:1 ao Tenant"
        text primary_color "Cor primária em Hex (ex: #E63946)"
        text secondary_color "Cor secundária em Hex (ex: #1D3557)"
        text logo_url "URL do logotipo no Storage"
        numeric delivery_fee_base "Taxa de entrega base padrão"
        jsonb open_hours_json "Grade semanal de horários"
        timestamptz created_at
        timestamptz updated_at
    }

    profiles {
        uuid id PK,FK "ID sincronizado com auth.users"
        uuid tenant_id FK "Tenant do usuário (nulo só p/ superadmin)"
        text full_name "Nome completo do titular"
        text phone_hash "Hash SHA-256 (Blind Index LGPD)"
        user_role role "Papel no sistema (RBAC)"
        timestamptz created_at
        timestamptz updated_at
    }

    categories {
        uuid id PK "Identificador da categoria"
        uuid tenant_id FK "Tenant proprietário"
        text name "Nome da categoria (Pizzas, Bebidas...)"
        int sort_order "Posição ordinal na vitrine"
        boolean active "Status de visibilidade pública"
        timestamptz created_at
        timestamptz updated_at
    }

    products {
        uuid id PK "Identificador único do produto"
        uuid tenant_id FK "Tenant proprietário"
        uuid category_id FK "Categoria pertencente"
        text name "Nome comercial do item"
        text description "Ingredientes e descrição"
        text image_url "URL da fotografia do prato"
        boolean is_pizza "Identifica se aceita multi-sabores"
        boolean active "Disponibilidade para venda"
        timestamptz created_at
        timestamptz updated_at
    }

    pizza_sizes {
        uuid id PK "Identificador do tamanho"
        uuid tenant_id FK "Tenant proprietário"
        text name "Broto, Média, Grande, Gigante"
        int slices "Número de fatias"
        int max_flavors "Qtd máxima de divisões de sabor"
        numeric base_price "Preço base cobrado pela massa/tamanho"
        boolean active "Disponibilidade operacional"
        timestamptz created_at
        timestamptz updated_at
    }

    pizza_flavors {
        uuid id PK "Identificador do sabor"
        uuid tenant_id FK "Tenant proprietário"
        uuid product_id FK,UK "Produto que representa o sabor"
        numeric additional_price "Adicional para sabores nobres/gourmet"
        boolean active "Disponibilidade do sabor na cozinha"
        timestamptz created_at
        timestamptz updated_at
    }

    orders {
        uuid id PK "Identificador único do pedido"
        uuid tenant_id FK "Tenant destinatário da compra"
        uuid customer_profile_id FK "Consumidor titular da compra"
        order_status status "Estado atual na esteira KDS"
        numeric total_amount "Valor final líquido (itens + frete)"
        numeric delivery_fee "Custo de frete computado"
        payment_method payment_method "Forma de pagamento escolhida"
        payment_status payment_status "Situação perante adquirente/caixa"
        jsonb delivery_address_json "Endereço sanitizado e higienizado"
        timestamptz created_at "Momento da submissão do pedido"
        timestamptz updated_at "Última alteração de estado"
    }

    order_items {
        uuid id PK "Identificador do item de pedido"
        uuid order_id FK "Pedido pai associado"
        uuid tenant_id FK "Tenant isolado"
        uuid product_id FK "Produto associado"
        uuid size_id FK "Tamanho selecionado (nulo se bebida)"
        jsonb flavors_json "Composição de sabores fracionados"
        int quantity "Quantidade solicitada"
        numeric unit_price "Preço unitário final apurado"
        numeric subtotal "Subtotal (quantity * unit_price)"
        timestamptz created_at
    }

    order_status_history {
        uuid id PK "Identificador da transição"
        uuid order_id FK "Pedido auditado"
        uuid tenant_id FK "Tenant proprietário"
        order_status from_status "Status anterior (null na criação)"
        order_status to_status "Novo status assumido"
        uuid changed_by FK "Usuário/sistema autor da transição"
        timestamptz created_at "Carimbo temporal do evento"
    }

    audit_logs {
        uuid id PK "Identificador único do log"
        uuid tenant_id FK "Tenant associado (null se global)"
        uuid actor_id FK "Usuário executor da ação"
        text action "Ação realizada (LOGIN, UPDATE_STATUS...)"
        text resource "Recurso auditado (orders, profiles...)"
        jsonb details_json "Payload sanitizado sem segredos"
        text ip_address "Endereço IP de origem"
        timestamptz timestamp "Carimbo temporal imutável"
    }

    payments {
        uuid id PK "Identificador único da transação"
        uuid tenant_id FK "Tenant beneficiário"
        uuid order_id FK "Pedido faturado"
        text gateway "mercadopago, stripe, offline"
        text external_reference "ID no adquirente"
        payment_method payment_method "pix, credit_card..."
        payment_status status "pending, paid, failed..."
        numeric amount "Valor bruto total"
        numeric saas_fee_amount "Taxa de split do SaaS"
        numeric net_merchant_amount "Líquido do restaurante"
        text split_type "fixed, percentage, hybrid"
        text qr_code "Pix copia-e-cola"
        varchar card_last4 "Últimos 4 dígitos PCI-DSS"
        timestamptz paid_at "Data da aprovação"
    }

    processed_events {
        uuid id PK "Identificador universal do evento"
        text event_id "ID do evento no gateway"
        text gateway "mercadopago, stripe"
        text event_type "Tipo de notificação"
        text payload_hash "Hash SHA-256 de verificação"
        timestamptz processed_at "Processamento único"
    }
```

---

## 4. Dicionário Estruturado de Entidades e Relacionamentos

### 4.1 Núcleo de Organização & Inquilinos (Tenancy Core)

#### Tabela `public.tenants`

Armazena a raiz de cada pizzaria contratante no ecossistema white-label.

- **`id`** (`UUID`, PK): Identificador universal gerado via `gen_random_uuid()`.
- **`slug`** (`TEXT`, UNIQUE, NOT NULL): Subdomínio ou chave de rota (ex: `bella-napoli`).
- **`business_name`** (`TEXT`, NOT NULL): Razão Social ou Nome Fantasia.
- **`cnpj_hash`** (`TEXT`, NOT NULL): Hash criptográfico HMAC-SHA256 para indexação e busca sem expor o documento em texto puro.
- **`active`** (`BOOLEAN`, NOT NULL, DEFAULT `true`): Flag de bloqueio comercial ou suspensão operacional.
- **`plan`** (`TEXT`, NOT NULL, DEFAULT `'standard'`): Nível de serviço contratado (`starter`, `professional`, `enterprise`).

#### Tabela `public.tenant_settings`

Configurações de identidade visual, taxas de entrega e regras operacionais.

- **`tenant_id`** (`UUID`, PK, FK -> `tenants(id)` ON DELETE CASCADE): Vínculo 1:1.
- **`primary_color`** (`TEXT`, NOT NULL, DEFAULT `'#E63946'`): Código hexadecimal da cor primária.
- **`secondary_color`** (`TEXT`, NOT NULL, DEFAULT `'#1D3557'`): Código hexadecimal da cor secundária.
- **`logo_url`** (`TEXT`, NULL): Link público para a imagem da logomarca no bucket CDN.
- **`delivery_fee_base`** (`NUMERIC(10,2)`, CHECK `>= 0`): Taxa de entrega base padrão.
- **`open_hours_json`** (`JSONB`, NOT NULL): Grade semanal de horários de abertura e fechamento.

#### Tabela `public.profiles`

Tabela de perfis sincronizada automaticamente com o `auth.users` do Supabase via trigger.

- **`id`** (`UUID`, PK, FK -> `auth.users(id)` ON DELETE CASCADE): Identificador do usuário.
- **`tenant_id`** (`UUID`, FK -> `tenants(id)` ON DELETE CASCADE): Inquilino ao qual o colaborador pertence. É nulo exclusivamente para usuários com role `'superadmin'`.
- **`full_name`** (`TEXT`, NOT NULL): Nome completo informado no cadastro.
- **`phone_hash`** (`TEXT`, NULL): Hash SHA-256 para busca indexada sem violação da LGPD.
- **`role`** (`user_role`, NOT NULL, DEFAULT `'customer'`): Papel funcional de acesso (RBAC).
- **Constraint**: `CONSTRAINT chk_profile_tenant CHECK (role = 'superadmin' OR tenant_id IS NOT NULL)`

---

### 4.2 Catálogo de Produtos & Pizzaria (Menu & Customization)

#### Tabela `public.categories`

Categorização das seções da vitrine pública.

- **`id`** (`UUID`, PK): Identificador da categoria.
- **`tenant_id`** (`UUID`, FK -> `tenants(id)` ON DELETE CASCADE): Isolamento do restaurante.
- **`name`** (`TEXT`, NOT NULL): Ex: "Pizzas Tradicionais", "Pizzas Doces", "Bebidas".
- **`sort_order`** (`INT`, NOT NULL, DEFAULT `0`): Ordem visual de exibição na interface.
- **`active`** (`BOOLEAN`, NOT NULL, DEFAULT `true`): Visibilidade na vitrine.
- **Constraint**: `CONSTRAINT uq_categories_tenant_name UNIQUE (tenant_id, name)`

#### Tabela `public.products`

Produtos comercializáveis no cardápio.

- **`id`** (`UUID`, PK): Identificador universal do produto.
- **`tenant_id`** (`UUID`, FK -> `tenants(id)` ON DELETE CASCADE): Inquilino proprietário.
- **`category_id`** (`UUID`, FK -> `categories(id)` ON DELETE RESTRICT): Categoria associada.
- **`name`** (`TEXT`, NOT NULL): Nome comercial (ex: "Calabresa Especial").
- **`description`** (`TEXT`, NULL): Ingredientes detalhados e notas alérgenicas.
- **`image_url`** (`TEXT`, NULL): URL da imagem do produto no CDN.
- **`is_pizza`** (`BOOLEAN`, NOT NULL, DEFAULT `false`): Define se o produto aceita regras de montagem multi-sabores e tamanhos fracionados.
- **`active`** (`BOOLEAN`, NOT NULL, DEFAULT `true`): Disponibilidade imediata para venda.
- **Constraint**: `CONSTRAINT uq_products_tenant_name UNIQUE (tenant_id, name)`

#### Tabela `public.pizza_sizes`

Tamanhos de massa e limites operacionais de montagem.

- **`id`** (`UUID`, PK): Identificador do tamanho.
- **`tenant_id`** (`UUID`, FK -> `tenants(id)` ON DELETE CASCADE): Inquilino proprietário.
- **`name`** (`TEXT`, NOT NULL): Ex: "Broto", "Média", "Grande", "Gigante".
- **`slices`** (`INT`, NOT NULL, CHECK `slices > 0`): Quantidade de pedaços.
- **`max_flavors`** (`INT`, NOT NULL, CHECK `max_flavors > 0`): Limite de divisões de sabor simultâneas.
- **`base_price`** (`NUMERIC(10,2)`, NOT NULL, CHECK `base_price >= 0`): Preço base da massa.
- **`active`** (`BOOLEAN`, NOT NULL, DEFAULT `true`): Disponibilidade no cardápio.
- **Constraint**: `CONSTRAINT uq_pizza_sizes_tenant_name UNIQUE (tenant_id, name)`

#### Tabela `public.pizza_flavors`

Vínculo entre o produto e a regra de precificação fracionada de sabor.

- **`id`** (`UUID`, PK): Identificador do sabor.
- **`tenant_id`** (`UUID`, FK -> `tenants(id)` ON DELETE CASCADE): Inquilino proprietário.
- **`product_id`** (`UUID`, FK -> `products(id)` ON DELETE CASCADE): Produto base associado.
- **`additional_price`** (`NUMERIC(10,2)`, NOT NULL, DEFAULT `0.00`, CHECK `>= 0`): Adicional cobrado por sabores nobres ou especiais.
- **`active`** (`BOOLEAN`, NOT NULL, DEFAULT `true`): Status do sabor na bancada da cozinha.
- **Constraint**: `CONSTRAINT uq_pizza_flavors_tenant_product UNIQUE (tenant_id, product_id)`

---

### 4.3 Pedidos, Itens e Ciclo de Vida (Orders & KDS)

#### Tabela `public.orders`

Registro mestre de faturamento, despacho e entrega de pedidos.

- **`id`** (`UUID`, PK): Identificador único do pedido.
- **`tenant_id`** (`UUID`, FK -> `tenants(id)` ON DELETE CASCADE): Inquilino destinatário.
- **`customer_profile_id`** (`UUID`, FK -> `profiles(id)` ON DELETE RESTRICT): Consumidor titular.
- **`status`** (`order_status`, NOT NULL, DEFAULT `'received'`): Estado na esteira operacional.
- **`total_amount`** (`NUMERIC(10,2)`, NOT NULL, CHECK `>= 0`): Total líquido cobrado.
- **`delivery_fee`** (`NUMERIC(10,2)`, NOT NULL, CHECK `>= 0`): Taxa de frete computada.
- **`payment_method`** (`payment_method`, NOT NULL): Modalidade de pagamento.
- **`payment_status`** (`payment_status`, NOT NULL, DEFAULT `'pending'`): Status perante adquirente.
- **`delivery_address_json`** (`JSONB`, NOT NULL): Endereço higienizado e estruturado (rua, número, bairro, cidade, CEP, coordenadas).

#### Tabela `public.order_items`

Itens individuais que compõem o pedido.

- **`id`** (`UUID`, PK): Identificador do item.
- **`order_id`** (`UUID`, FK -> `orders(id)` ON DELETE CASCADE): Pedido pai associado.
- **`tenant_id`** (`UUID`, FK -> `tenants(id)` ON DELETE CASCADE): Inquilino isolado.
- **`product_id`** (`UUID`, FK -> `products(id)` ON DELETE RESTRICT): Produto base comercializado.
- **`size_id`** (`UUID`, NULL, FK -> `pizza_sizes(id)` ON DELETE SET NULL): Dimensão da pizza.
- **`flavors_json`** (`JSONB`, NULL): Array estruturado com a fração e sabores selecionados (ex: `[{"flavor_id": "...", "fraction": 0.5}]`).
- **`quantity`** (`INT`, NOT NULL, CHECK `quantity > 0`): Quantidade de unidades.
- **`unit_price`** (`NUMERIC(10,2)`, NOT NULL, CHECK `>= 0`): Preço unitário final apurado.
- **`subtotal`** (`NUMERIC(10,2)`, NOT NULL, CHECK `>= 0`): Subtotal líquido (`quantity * unit_price`).

#### Tabela `public.order_status_history`

Trilha de auditoria das transições de status do pedido (preenchida automaticamente via trigger).

- **`id`** (`UUID`, PK): Identificador do registro histórico.
- **`order_id`** (`UUID`, FK -> `orders(id)` ON DELETE CASCADE): Pedido auditado.
- **`tenant_id`** (`UUID`, FK -> `tenants(id)` ON DELETE CASCADE): Inquilino proprietário.
- **`from_status`** (`order_status`, NULL): Estado anterior (`NULL` no momento da criação).
- **`to_status`** (`order_status`, NOT NULL): Novo estado assumido.
- **`changed_by`** (`UUID`, NULL, FK -> `profiles(id)` ON DELETE SET NULL): Usuário autor da alteração.
- **`created_at`** (`TIMESTAMPTZ`, NOT NULL): Carimbo temporal do evento.

---

### 4.4 Auditoria e Conformidade LGPD (Compliance & Audit)

#### Tabela `public.audit_logs`

Tabela protegida por trigger de imutabilidade física contra alterações e deleções.

- **`id`** (`UUID`, PK): Identificador único do log.
- **`tenant_id`** (`UUID`, NULL, FK -> `tenants(id)` ON DELETE SET NULL): Inquilino auditado.
- **`actor_id`** (`UUID`, NULL, FK -> `profiles(id)` ON DELETE SET NULL): Usuário responsável pela ação.
- **`action`** (`TEXT`, NOT NULL): Ação executada (ex: `LOGIN`, `UPDATE_SETTINGS`, `ORDER_CANCEL`).
- **`resource`** (`TEXT`, NOT NULL): Entidade auditada (`orders`, `profiles`, `tenant_settings`).
- **`details_json`** (`JSONB`, NOT NULL): Payload sanitizado sem senhas ou dados financeiros brutos.
- **`ip_address`** (`TEXT`, NULL): Endereço IP do requisitante.
- **`timestamp`** (`TIMESTAMPTZ`, NOT NULL): Registro temporal do evento.

---

### 4.5 Transações e Split Financeiro (Payments & Idempotency)

#### Tabela `public.payments`

Armazena as liquidações financeiras e divisão de comissões (Split BACEN) em conformidade com PCI-DSS.

- **`id`** (`UUID`, PK): Identificador universal da transação.
- **`tenant_id`** (`UUID`, NOT NULL, FK -> `tenants(id)` ON DELETE CASCADE): Organização beneficiária.
- **`order_id`** (`UUID`, NOT NULL, FK -> `orders(id)` ON DELETE CASCADE): Pedido comercial associado.
- **`gateway`** (`TEXT`, NOT NULL): Gateway de liquidação (`mercadopago`, `stripe`, `offline`).
- **`external_reference`** (`TEXT`, NULL): Identificador da cobrança no gateway parceiro.
- **`payment_method`** (`payment_method`, NOT NULL): Enum de modalidade de pagamento.
- **`status`** (`payment_status`, NOT NULL): Estado atual da cobrança (`pending`, `paid`, `refunded`, etc.).
- **`amount`** (`NUMERIC(10,2)`, NOT NULL): Valor total transacionado na comanda.
- **`saas_fee_amount`** (`NUMERIC(10,2)`, NOT NULL): Montante retido pelo software no split.
- **`net_merchant_amount`** (`NUMERIC(10,2)`, NOT NULL): Valor líquido repassado à pizzaria.
- **`split_type`** (`TEXT`, NOT NULL): Tipo de split aplicado (`fixed`, `percentage`, `hybrid`).
- **`qr_code`** (`TEXT`, NULL): Código Pix Copia-e-Cola (TLV padrão Banco Central).
- **`card_last4`** (`VARCHAR(4)`, NULL): Últimos 4 dígitos do cartão para auditoria PCI-DSS.
- **`card_brand`** (`TEXT`, NULL): Bandeira do cartão (`Visa`, `Mastercard`, `Elo`).
- **`paid_at`** (`TIMESTAMPTZ`, NULL): Registro da aprovação bancária.

#### Tabela `public.processed_events`

Tabela de controle de idempotência e defesa contra ataques de repetição em webhooks.

- **`id`** (`UUID`, PK): Identificador único do evento registrado.
- **`event_id`** (`TEXT`, NOT NULL): Identificador único do evento no gateway emissor.
- **`gateway`** (`TEXT`, NOT NULL): Gateway remetente (`mercadopago`, `stripe`).
- **`event_type`** (`TEXT`, NOT NULL): Tipo do evento (ex: `payment.created`, `charge.succeeded`).
- **`payload_hash`** (`TEXT`, NOT NULL): Hash criptográfico SHA-256 do corpo HTTP da requisição.
- **`processed_at`** (`TIMESTAMPTZ`, NOT NULL): Carimbo de conclusão do processamento.

---

## 5. Estratégia de Índices e Otimização para RLS

No modelo de banco compartilhado com Row Level Security (RLS), **toda consulta SQL executada pelo PostgreSQL inclui implicitamente a cláusula `WHERE tenant_id = current_user_tenant_id()`**.

Se as tabelas não possuírem índices compostos iniciando por `tenant_id`, o otimizador de consultas do PostgreSQL (Planner) será forçado a realizar varreduras completas de tabela (**Sequential Scans**), degradando severamente a performance conforme o volume cresce.

A tabela a seguir consolida todos os índices implementados e suas justificativas técnicas:

| Nome do Índice                   | Tabela                        | Colunas Indexadas                        | Tipo            | Finalidade Arquitetural                                                                 |
| :------------------------------- | :---------------------------- | :--------------------------------------- | :-------------- | :-------------------------------------------------------------------------------------- |
| `idx_tenants_slug`               | `public.tenants`              | `(slug)`                                 | B-Tree          | Resolução ultra-rápida de tenant no Edge Middleware via subdomínio/URL.                 |
| `idx_profiles_tenant_role`       | `public.profiles`             | `(tenant_id, role)`                      | B-Tree Composto | Filtragem imediata de colaboradores por cargo (ex: listar pizzaiolos da cozinha).       |
| `idx_categories_tenant_sort`     | `public.categories`           | `(tenant_id, sort_order)`                | B-Tree Composto | Ordenação eficiente das seções da vitrine do cardápio sem custo de sort em memória.     |
| `idx_products_tenant_cat`        | `public.products`             | `(tenant_id, category_id, active)`       | B-Tree Composto | Consulta principal do cardápio público: filtra itens ativos de cada seção da loja.      |
| `idx_pizza_sizes_tenant`         | `public.pizza_sizes`          | `(tenant_id, active)`                    | B-Tree Composto | Listagem rápida de tamanhos habilitados durante a montagem da pizza no modal.           |
| `idx_pizza_flavors_tenant`       | `public.pizza_flavors`        | `(tenant_id, product_id)`                | B-Tree Composto | Associação rápida entre o produto escolhido e sua precificação adicional de sabor.      |
| `idx_orders_tenant_status`       | `public.orders`               | `(tenant_id, status)`                    | B-Tree Composto | Alimentação da tela do KDS de Cozinha (pedidos em fila `received` e forno `preparing`). |
| `idx_orders_customer`            | `public.orders`               | `(customer_profile_id, created_at DESC)` | B-Tree Composto | Consulta da aba "Meus Pedidos" do cliente consumidor em ordem cronológica decrescente.  |
| `idx_order_items_order`          | `public.order_items`          | `(order_id)`                             | B-Tree          | Junção rápida (JOIN) entre cabeçalho de pedido e itens no detalhamento do checkout/KDS. |
| `idx_order_items_tenant`         | `public.order_items`          | `(tenant_id)`                            | B-Tree          | Suporte ao predicado RLS obrigatório para consultas diretas na tabela de itens.         |
| `idx_order_status_history_order` | `public.order_status_history` | `(order_id)`                             | B-Tree          | Renderização da linha do tempo do pedido na tela de acompanhamento do cliente.          |
| `idx_payments_tenant_order`      | `public.payments`             | `(tenant_id, order_id)`                  | B-Tree Composto | Consulta de transações financeiras vinculadas ao pedido do estabelecimento.             |
| `idx_payments_gateway_external`  | `public.payments`             | `(gateway, external_reference)`          | B-Tree Composto | Conciliação ultra-rápida de webhooks de pagamento por referência externa.               |
| `idx_payments_status`            | `public.payments`             | `(tenant_id, status)`                    | B-Tree Composto | Filtragem de relatórios financeiros por status de liquidação.                           |
| `idx_processed_events_lookup`    | `public.processed_events`     | `(gateway, event_id)`                    | B-Tree Único    | Verificação instantânea de idempotência para evitar duplo processamento de webhooks.    |
| `idx_audit_logs_tenant_ts`       | `public.audit_logs`           | `(tenant_id, timestamp DESC)`            | B-Tree Composto | Consultas de auditoria e segurança filtradas por loja em ordem temporal reversa.        |
| `idx_audit_logs_actor`           | `public.audit_logs`           | `(actor_id)`                             | B-Tree          | Rastreamento forense de todas as operações realizadas por uma conta específica.         |

---

## 6. Regras de Integridade Referencial e Comportamento ON DELETE

A arquitetura adota estratégias deliberadas para deleções com o objetivo de equilibrar limpeza de dados com compliance fiscal e regulatório:

```mermaid
graph TD
    classDef cascade fill:#f4a261,stroke:#333,stroke-width:1px;
    classDef restrict fill:#e63946,stroke:#fff,stroke-width:2px,color:#fff;
    classDef setnull fill:#2a9d8f,stroke:#fff,stroke-width:1px,color:#fff;

    Tenants["tenants"]
    Settings["tenant_settings"]:::cascade
    Profiles["profiles"]:::cascade
    Categories["categories"]:::cascade
    Products["products"]:::cascade
    Orders["orders"]:::cascade
    OrderItems["order_items"]:::cascade
    History["order_status_history"]:::cascade
    Payments["payments"]:::cascade
    Events["processed_events"]
    Audit["audit_logs"]:::setnull

    Tenants -->|ON DELETE CASCADE| Settings
    Tenants -->|ON DELETE CASCADE| Profiles
    Tenants -->|ON DELETE CASCADE| Categories
    Tenants -->|ON DELETE CASCADE| Products
    Tenants -->|ON DELETE CASCADE| Orders
    Tenants -->|ON DELETE CASCADE| OrderItems
    Tenants -->|ON DELETE CASCADE| History
    Tenants -->|ON DELETE SET NULL| Audit

    Categories -->|ON DELETE RESTRICT| Products
    Products -->|ON DELETE RESTRICT| OrderItems
    Profiles -->|ON DELETE RESTRICT (Fiscal 5 anos)| Orders
    Profiles -->|ON DELETE SET NULL| History
    Profiles -->|ON DELETE SET NULL| Audit
```

1. **Exclusão de Tenants (`CASCADE`)**:
   - Se uma organização é desligada definitivamente, todas as configurações, cardápios e pedidos associados são eliminados em cascata.
   - Os registros da tabela `audit_logs` **não são excluídos**: o campo `tenant_id` assume `NULL` (`ON DELETE SET NULL`), preservando o histórico forense global.
2. **Exclusão de Clientes Titulares (`RESTRICT` em Orders)**:
   - Se um cliente consumidor solicita a exclusão da sua conta (`Direito ao Esquecimento`), a chave estrangeira em `public.orders` impede a deleção física imediata (`ON DELETE RESTRICT`).
   - Isso ocorre para atender ao **Art. 16, I da LGPD c/c Art. 173 do Código Tributário Nacional (CTN)**, que exige a guarda de registros fiscais e contábeis de vendas por **5 anos**. Os dados cadastrais nominais são então anonimizados de forma irreversível.
3. **Exclusão de Produtos (`RESTRICT` em OrderItems)**:
   - Um produto que já foi vendido em pedidos passados não pode ser deletado fisicamente do banco de dados, protegendo a integridade contábil dos pedidos já emitidos. Deve-se apenas alterar sua flag para `active = false`.

---

## 7. Automação de Triggers e Procedimentos Armazenados

O banco de dados gerencia comportamentos críticos através de quatro triggers nativos:

### 7.1 `handle_new_user()`

- **Evento**: `AFTER INSERT ON auth.users`
- **Função**: Lê os metadados cadastrais (`raw_user_meta_data`), computa o hash criptográfico SHA-256 do telefone celular (se fornecido) e cria/atualiza o registro correspondente na tabela `public.profiles` com o papel (`role`) e `tenant_id` atribuídos.

### 7.2 `handle_updated_at()`

- **Evento**: `BEFORE UPDATE` em todas as tabelas com coluna `updated_at`.
- **Função**: Atualiza automaticamente a coluna para o carimbo de tempo atual UTC (`timezone('utc'::text, now())`), eliminando a necessidade de tratamento manual na camada de aplicação.

### 7.3 `handle_order_status_change()`

- **Evento**: `AFTER INSERT OR UPDATE OF status ON public.orders`
- **Função**: Cria uma entrada automática e imutável na tabela `public.order_status_history`, gravando o status de origem (`from_status`), o novo status (`to_status`), a data/hora e o ID do usuário executor (`changed_by = auth.uid()`).

### 7.4 `prevent_audit_log_modification()`

- **Evento**: `BEFORE UPDATE OR DELETE ON public.audit_logs`
- **Função**: Dispara imediatamente uma exceção (`RAISE EXCEPTION`), abortando qualquer tentativa de alteração ou eliminação de registros de auditoria. Isso garante a conformidade com as diretrizes forenses e os princípios de integridade da LGPD.
