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
    auth_users ||--o{ tenant_customers : "1:N credencial global e provisionamento (user_id)"
    tenants ||--|| tenant_settings : "1:1 configurações de branding (tenant_id)"
    tenants ||--o{ profiles : "1:N usuários e colaboradores (tenant_id)"
    tenants ||--o{ categories : "1:N categorias do cardápio (tenant_id)"
    tenants ||--o{ products : "1:N produtos e pizzas (tenant_id)"
    tenants ||--o{ pizza_sizes : "1:N tamanhos suportados (tenant_id)"
    tenants ||--o{ pizza_flavors : "1:N regras de sabores (tenant_id)"
    tenants ||--o{ pizza_crusts : "1:N bordas recheadas suportadas (tenant_id)"
    tenants ||--o{ orders : "1:N pedidos recebidos no estabelecimento (tenant_id)"
    tenants ||--o{ order_items : "1:N itens individuais (tenant_id)"
    tenants ||--o{ order_status_history : "1:N histórico de transições (tenant_id)"
    tenants ||--o{ payments : "1:N transações financeiras e split (tenant_id)"
    tenants ||--o{ audit_logs : "1:N logs de auditoria LGPD (tenant_id)"
    tenants ||--o{ user_devices : "1:N dispositivos móveis cadastrados (tenant_id)"
    tenants ||--o{ notification_logs : "1:N auditoria de notificações push (tenant_id)"
    tenants ||--o{ inventory_items : "1:N insumos cadastrados BOM (tenant_id)"
    tenants ||--o{ inventory_movements : "1:N livro-razão movimentações (tenant_id)"
    tenants ||--o{ nfe_imports : "1:N notas fiscais importadas (tenant_id)"
    tenants ||--o{ stock_prediction_reports : "1:N relatórios preditivos semanais (tenant_id)"
    tenants ||--o| dynamic_pricing_configs : "1:1 parâmetros de precificação dinâmica (tenant_id)"
    tenants ||--o{ dynamic_pricing_events : "1:N eventos de promoção e picos (tenant_id)"
    tenants ||--o{ tenant_customers : "1:N diretório isolado de clientes da loja (tenant_id)"
    tenants ||--o{ user_permissions : "1:N permissões customizadas por loja (tenant_id)"
    tenants ||--o| tenant_channel_settings : "1:1 canais WhatsApp e Telegram (tenant_id)"
    tenants ||--o{ ai_agent_conversations : "1:N sessões de atendimento IA (tenant_id)"
    tenants ||--o{ ai_knowledge_base : "1:N base RAG pgvector (tenant_id)"
    ai_agent_conversations ||--o{ ai_agent_messages : "1:N histórico de mensagens (conversation_id)"
    ai_agent_conversations ||--o| orders : "1:1 origina pedido oficial (ai_conversation_id)"

    categories ||--o{ products : "1:N agrupa produtos (category_id)"
    products ||--o| pizza_flavors : "1:1 define preço adicional de sabor (product_id)"

    profiles ||--o{ orders : "1:N histórico de compras do cliente (customer_profile_id)"
    profiles ||--o{ tenant_customers : "1:N dados cadastrais e de entrega por pizzaria (user_id)"
    tenant_customers ||--o{ orders : "1:N histórico e endereço de entrega na loja (tenant_id + user_id)"
    profiles ||--o{ user_permissions : "1:N overrides de permissões granulares (user_id)"
    profiles ||--o{ user_permissions : "0:N gestor autor do override (updated_by)"
    profiles ||--o{ order_status_history : "0:N ator da transição de status (changed_by)"
    profiles ||--o{ audit_logs : "0:N autor da ação auditada (actor_id)"
    profiles ||--o{ user_devices : "1:N dispositivos cadastrados (user_id)"
    profiles ||--o{ notification_logs : "1:N destinatário de notificações (user_id)"

    orders ||--o{ order_items : "1:N composição do pedido (order_id)"
    orders ||--o{ order_status_history : "1:N trilha cronológica do pedido (order_id)"
    orders ||--o{ payments : "1:N cobranças e liquidação (order_id)"
    orders ||--o{ notification_logs : "0:N notificações emitidas para o pedido (order_id)"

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
        text cnpj "CNPJ formatado"
        text cnpj_hash "Hash HMAC-SHA256 (Blind Index)"
        text phone "WhatsApp comercial"
        text owner_name "Responsável legal"
        text owner_email "E-mail do proprietário"
        boolean active "Status de operação (true=ativo)"
        text plan "Tier (starter, standard, enterprise)"
        text plan_type "Modelo SaaS (fixed, order_fee, hybrid)"
        numeric saas_monthly_fee "Mensalidade fixa SaaS (R$)"
        text subscription_status "active, trial, past_due, suspended"
        date renewal_date "Próximo vencimento SaaS"
        text suspension_reason "Motivo de bloqueio (1-Click)"
        timestamptz suspended_at "Data/hora da suspensão"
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
        uuid tenant_id FK "Tenant do usuário (nulo p/ superadmin e customer)"
        text full_name "Nome completo do titular"
        text email "E-mail corporativo / login"
        text phone "Telefone / WhatsApp operacional"
        text phone_hash "Hash SHA-256 (Blind Index LGPD)"
        user_role role "Papel no sistema (RBAC)"
        boolean is_active "Status operacional (Bloqueio Imediato)"
        timestamptz last_login_at "Último login operacional"
        timestamptz created_at
        timestamptz updated_at
    }

    role_permissions {
        user_role role PK "Papel operacional base"
        text permission_key PK "Chave da permissão granular"
        text module_group "Módulo operacional (11 domínios)"
        text description "Descrição funcional da capacidade"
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
        uuid id PK "Identificador único do vínculo"
        uuid tenant_id FK "Pizzaria associada"
        uuid user_id FK "Usuário autenticado (auth.users)"
        text full_name "Nome do cliente na pizzaria"
        text email "E-mail do cliente"
        text phone "Celular/WhatsApp"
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
        numeric min_cost_price "Preço de custo mínimo p/ guardrail"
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

    pizza_crusts {
        uuid id PK "Identificador único da opção de borda"
        uuid tenant_id FK "Tenant proprietário"
        text slug "Slug identificador (traditional, stuffed_catupiry)"
        text name "Nome comercial da borda recheada"
        numeric additional_price "Valor adicional cobrado pela borda"
        boolean is_default "Opção padrão da casa"
        int sort_order "Posição ordinal na vitrine"
        boolean active "Disponibilidade imediata"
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

    user_devices {
        uuid id PK "Identificador do aparelho"
        uuid user_id FK "Usuário titular"
        uuid tenant_id FK "Tenant contextual"
        text platform "android, ios, web"
        text fcm_token "Token Firebase FCM"
        text apns_token "Device token Apple APNs"
        text device_name "Nome do dispositivo"
        boolean is_active "Status de recepção de push"
        timestamptz last_active_at "Última atividade"
    }

    notification_logs {
        uuid id PK "Identificador da notificação"
        uuid tenant_id FK "Tenant emissor"
        uuid order_id FK "Pedido correlacionado"
        uuid user_id FK "Destinatário"
        text platform "android, ios"
        text title "Título da mensagem"
        text body "Corpo do push"
        text status "sent, failed, delivered"
        timestamptz created_at "Horário do disparo"
    }

    inventory_items {
        uuid id PK "Identificador do insumo"
        uuid tenant_id FK "Tenant proprietário"
        text key "Chave técnica no motor BOM"
        text name "Nome do insumo (Farinha, Queijo...)"
        text unit "kg, litros, unidades"
        numeric current_stock "Estoque físico atual"
        numeric minimum_stock "Ponto de pedido mínimo"
        numeric cost_per_unit "Custo unitário"
        timestamptz updated_at
    }

    inventory_movements {
        uuid id PK "Identificador da movimentação"
        uuid tenant_id FK "Tenant proprietário"
        text item_key "Chave técnica do insumo"
        text movement_type "PURCHASE_IN, MANUAL_ENTRY, LOSS, etc"
        numeric quantity "Qtd movimentada"
        numeric previous_stock "Saldo anterior"
        numeric new_stock "Saldo resultante"
        numeric cost_per_unit "Custo unitário"
        text notes "Observação / Fornecedor"
        varchar nfe_key "Chave 44 dígitos NF-e"
        varchar invoice_number "Número da NF-e"
        text created_by "Usuário / Rotina"
        timestamptz created_at
    }

    nfe_imports {
        uuid id PK "Identificador da importação"
        uuid tenant_id FK "Tenant proprietário"
        varchar nfe_key UK "Chave única 44 dígitos SEFAZ"
        varchar invoice_number "Número da NF-e"
        text supplier_name "Razão Social Fornecedor"
        varchar supplier_cnpj "CNPJ emitente"
        timestamptz issued_at "Data emissão"
        numeric total_amount "Valor total nota"
        int items_count "Qtd insumos importados"
        text imported_by "Usuário aprovador"
        timestamptz created_at
    }

    stock_prediction_reports {
        uuid id PK "Identificador do relatório"
        uuid tenant_id FK "Tenant analisado"
        date period_start "Data início do fim de semana"
        date period_end "Data término do fim de semana"
        int projected_pizzas "Pizzas projetadas"
        jsonb forecast_details_json "Métricas dia a dia"
        jsonb comparison_items_json "Lista de compras e déficit"
        text executive_summary "Parecer da IA"
        text whatsapp_status "Status envio WhatsApp"
        timestamptz created_at
    }

    dynamic_pricing_configs {
        uuid id PK "Identificador da config"
        uuid tenant_id FK,UK "Tenant proprietário"
        int nominal_capacity_per_hour "Capacidade nominal pizzas/hora"
        numeric idle_capacity_threshold "Limiar ocioso (0.20 = 20%)"
        numeric idle_discount_percent "Desconto Flash Sale (%)"
        int idle_duration_minutes "Duração do desconto (minutos)"
        int peak_oven_threshold "Gatilho de pico no forno"
        int peak_wait_minutes_threshold "Fila de espera de pico (minutos)"
        numeric peak_delivery_surcharge "Sobretaxa de entrega no pico"
        text promotion_mode "AUTOMATIC ou MANAGER_APPROVAL"
    }

    dynamic_pricing_events {
        uuid id PK "Identificador do evento"
        uuid tenant_id FK "Tenant associado"
        text event_type "FLASH_SALE_IDLE, PEAK_MODULATION..."
        text status "ACTIVE, EXPIRED, RESOLVED..."
        jsonb metrics_snapshot_json "Métricas da cozinha"
        numeric discount_percent "Desconto praticado"
        numeric delivery_surcharge "Sobretaxa praticada"
        timestamptz activated_at "Momento de ativação"
        timestamptz expires_at "Expiração do evento"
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

Tabela de perfis sincronizada automaticamente com o `auth.users` do Supabase via trigger e evoluída na **Migração 00016** para suporte completo a gestão de equipe e RBAC granular.

- **`id`** (`UUID`, PK, FK -> `auth.users(id)` ON DELETE CASCADE): Identificador do usuário.
- **`tenant_id`** (`UUID`, FK -> `tenants(id)` ON DELETE CASCADE): Inquilino ao qual o colaborador pertence. É nulo para usuários com role `'superadmin'` e para clientes finais `'customer'` autenticados via OAuth (cujo isolamento por pizzaria é gerenciado em `public.tenant_customers`).
- **`full_name`** (`TEXT`, NOT NULL): Nome completo informado no cadastro.
- **`email`** (`TEXT`, NULL): E-mail corporativo ou de contato sincronizado com `auth.users`.
- **`phone`** (`TEXT`, NULL): Telefone / WhatsApp do colaborador para teleatendimento e contato operacional.
- **`phone_hash`** (`TEXT`, NULL): Hash SHA-256 para busca indexada sem violação da LGPD.
- **`role`** (`user_role`, NOT NULL, DEFAULT `'customer'`): Papel funcional de acesso (`tenant_admin`, `attendant`, `kitchen`, `courier`).
- **`is_active`** (`BOOLEAN`, NOT NULL, DEFAULT `true`): Flag de status ativo/inativo que permite revogação e bloqueio imediato no middleware.
- **`last_login_at`** (`TIMESTAMPTZ`, NULL): Registro de data e hora do último login operacional.
- **`created_at`, `updated_at`** (`TIMESTAMPTZ`, NOT NULL): Carimbos temporais de auditoria com trigger `handle_updated_at()`.
- **Constraint**: `CONSTRAINT chk_profile_tenant CHECK (role IN ('superadmin', 'customer') OR tenant_id IS NOT NULL)`

#### Tabela `public.role_permissions` (Catálogo Padrão de Permissões por Cargo - Fase 7)

Catálogo mestre que define as permissões padrão para cada papel funcional operacional do sistema, cobrindo as **34 permissões granulares** em **11 domínios operacionais**.

- **`role`** (`user_role`, PK): Cargo operacional associado (`tenant_admin`, `attendant`, `kitchen`, `courier`).
- **`permission_key`** (`TEXT`, PK): Chave canônica unívoca da permissão (ex: `orders.cancel`, `customers.create`).
- **`module_group`** (`TEXT`, NOT NULL): Agrupamento operacional da permissão (Painel, PDV, Caixa, Pedidos, Clientes, KDS, Expedição, Cardápio & IA, Estoque & NFe, Precificação IA, Equipe & Acessos).
- **`description`** (`TEXT`, NOT NULL): Descrição funcional clara da ação permitida.
- **`created_at`** (`TIMESTAMPTZ`, NOT NULL): Registro de criação.
- **Chave Primária Composta**: `PRIMARY KEY (role, permission_key)`.

#### Tabela `public.user_permissions` (Overrides Granulares por Colaborador - Fase 7)

Armazena as permissões customizadas de um colaborador específico, gravando unicamente as discrepâncias em relação ao seu papel operacional padrão (concessões adicionais `granted = true` ou revogações explícitas `granted = false`).

- **`user_id`** (`UUID`, PK, FK -> `public.profiles(id)` ON DELETE CASCADE): Colaborador titular do override.
- **`permission_key`** (`TEXT`, PK): Chave da permissão customizada.
- **`tenant_id`** (`UUID`, NOT NULL, FK -> `public.tenants(id)` ON DELETE CASCADE): Estabelecimento onde vigora a permissão (Isolamento Multi-Tenant).
- **`granted`** (`BOOLEAN`, NOT NULL): `true` para concessão manual extraordinária (+); `false` para revogação explícita (-).
- **`updated_by`** (`UUID`, NULL, FK -> `public.profiles(id)` ON DELETE SET NULL): Gestor que concedeu/revogou a permissão (Trilha LGPD).
- **`updated_at`** (`TIMESTAMPTZ`, NOT NULL): Data e hora da customização via trigger `trg_user_permissions_updated_at`.
- **Chave Primária Composta**: `PRIMARY KEY (user_id, permission_key)`.

##### 🔗 Arquitetura de Relacionamentos do Módulo de Equipe & RBAC:

1. **`public.profiles` -> `public.user_permissions` (1:N)**: Cada colaborador pode possuir 0 ou mais overrides granulares de permissão. Se o usuário for excluído, seus overrides são eliminados em cascata (`CASCADE`).
2. **`public.tenants` -> `public.user_permissions` (1:N)**: Todos os overrides estão atrelados ao estabelecimento da pizzaria, garantindo isolamento total por RLS.
3. **`public.profiles` (como autor) -> `public.user_permissions` (0:N)**: O gestor que configurou a permissão é registrado em `updated_by`. Se o gestor for removido, a referência é mantida como `NULL` (`SET NULL`).

#### Tabela `public.tenant_customers` (Perfis e Endereços Isolados por Pizzaria)

Tabela de perfis cadastrais e endereços de entrega dos clientes finais isolada estritamente por pizzaria (`UNIQUE (tenant_id, user_id)`).

- **`id`** (`UUID`, PK): Identificador único gerado via `gen_random_uuid()`.
- **`tenant_id`** (`UUID`, NOT NULL, FK -> `tenants(id)` ON DELETE CASCADE): Pizzaria à qual o cadastro pertence.
- **`user_id`** (`UUID`, NOT NULL, FK -> `auth.users(id)` ON DELETE CASCADE): Usuário autenticado no Supabase Auth.
- **`full_name`** (`TEXT`, NOT NULL): Nome completo do cliente na pizzaria.
- **`email`** (`TEXT`, NULL): E-mail de contato do cliente (ou sintético `cliente_[cleanDigits]@pizzaria.internal`).
- **`phone`** (`TEXT`, NULL): Celular / WhatsApp do cliente.
- **`cep`, `street`, `number`, `complement`, `neighborhood`, `city`, `state`, `reference_point`** (`TEXT`, NULL): Endereço completo de entrega persistido por pizzaria.
- **`created_at`, `updated_at`** (`TIMESTAMPTZ`, NOT NULL): Carimbos temporais de auditoria com trigger `handle_updated_at()`.
- **Constraint de Unicidade**: `CONSTRAINT uq_tenant_customers_tenant_user UNIQUE (tenant_id, user_id)`

##### 🔗 Arquitetura de Relacionamentos do Módulo de Clientes:

1. **`public.tenants` -> `public.tenant_customers` (1:N)**: Cada restaurante opera um diretório de clientes exclusivo e particionado. Se o tenant for desprovisionado, os cadastros locais são removidos em cascata (`CASCADE`).
2. **`auth.users` -> `public.tenant_customers` (1:N)**: A conta de autenticação global do consumidor vincula-se a múltiplos estabelecimentos sem redundância de credenciais. A remoção da conta em `auth.users` remove os vínculos locais (`CASCADE`).
3. **`public.profiles` -> `public.tenant_customers` (1:N)**: A entidade de perfil universal compartilha a chave `id` com `auth.users(id)`. Alterações nominais no portal operacional sincronizam o campo `full_name` em `profiles`.
4. **`public.tenant_customers` -> `public.orders` (1:N Conceitual)**: As compras do cliente no estabelecimento são registradas em `public.orders` com `tenant_id` e `customer_profile_id = user_id`. Esse vínculo possibilita a agregação imediata de histórico de pedidos, LTV (Lifetime Value) e faturamento vitalício na ficha do cliente no painel da pizzaria.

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

#### Tabela `public.pizza_crusts`

Opções de massas e bordas recheadas configuráveis por pizzaria.

- **`id`** (`UUID`, PK): Identificador universal da opção de borda.
- **`tenant_id`** (`UUID`, FK -> `tenants(id)` ON DELETE CASCADE): Inquilino proprietário.
- **`slug`** (`TEXT`, NOT NULL): Slug identificador da opção (ex: `traditional`, `stuffed_catupiry`).
- **`name`** (`TEXT`, NOT NULL): Nome da opção (ex: "Borda Recheada Catupiry Original").
- **`additional_price`** (`NUMERIC(10,2)`, NOT NULL, DEFAULT `0.00`, CHECK `>= 0`): Preço adicional cobrado na comanda.
- **`is_default`** (`BOOLEAN`, NOT NULL, DEFAULT `false`): Indica se é a opção selecionada por padrão.
- **`sort_order`** (`INT`, NOT NULL, DEFAULT `0`): Posição ordinal no seletor de bordas.
- **`active`** (`BOOLEAN`, NOT NULL, DEFAULT `true`): Disponibilidade imediata na vitrine e PDV.
- **Constraint**: `CONSTRAINT uq_pizza_crusts_tenant_name UNIQUE (tenant_id, name)`
- **Índices**: `idx_pizza_crusts_tenant_sort (tenant_id, sort_order)`, `idx_pizza_crusts_active (tenant_id, active)`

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

### 4.6 Dispositivos Nativos e Mensageria Push (Mobile & Notifications - Fase 4)

#### Tabela `public.user_devices`

Armazena os tokens de push notification de dispositivos móveis Android (FCM) e iOS (APNs) dos usuários e operadores.

- **`id`** (`UUID`, PK): Identificador único universal do dispositivo.
- **`user_id`** (`UUID`, NOT NULL, FK -> `auth.users(id)` ON DELETE CASCADE): Usuário dono do dispositivo.
- **`tenant_id`** (`UUID`, NOT NULL, FK -> `tenants(id)` ON DELETE CASCADE): Organização onde o app está conectado.
- **`platform`** (`TEXT`, NOT NULL): Sistema operacional (`android`, `ios`, `web`).
- **`fcm_token`** (`TEXT`, NULL): Token de registro do Firebase Cloud Messaging (Android).
- **`apns_token`** (`TEXT`, NULL): Token de registro do Apple Push Notification service (iOS).
- **`device_name`** (`TEXT`, NULL): Nome de apresentação do aparelho.
- **`is_active`** (`BOOLEAN`, NOT NULL): Indica se o aparelho está apto a receber alertas push.
- **`last_active_at`** (`TIMESTAMPTZ`, NOT NULL): Momento da última requisição do aparelho.

#### Tabela `public.notification_logs`

Auditoria e log de envio de notificações móveis aos clientes.

- **`id`** (`UUID`, PK): Identificador da notificação emitida.
- **`tenant_id`** (`UUID`, NOT NULL, FK -> `tenants(id)` ON DELETE CASCADE): Loja emissora.
- **`order_id`** (`UUID`, NULL, FK -> `orders(id)` ON DELETE SET NULL): Pedido correlacionado.
- **`user_id`** (`UUID`, NULL, FK -> `auth.users(id)` ON DELETE CASCADE): Usuário notificado.
- **`platform`** (`TEXT`, NOT NULL): Plataforma de destino (`android`, `ios`, `web`).
- **`title`** (`TEXT`, NOT NULL): Título exibido no alerta push.
- **`body`** (`TEXT`, NOT NULL): Conteúdo textual do alerta.
- **`status`** (`TEXT`, NOT NULL): Situação do disparo (`sent`, `failed`, `delivered`).

---

### 4.7 Estoque Preditivo, Precificação Dinâmica e IA (AI Layer - Fase 5)

#### Tabela `public.inventory_items`

Cadastro de estoque físico e insumos gastronômicos da lista técnica de materiais (BOM).

- **`id`** (`UUID`, PK): Identificador do insumo.
- **`tenant_id`** (`UUID`, NOT NULL, FK -> `tenants(id)` ON DELETE CASCADE): Tenant proprietário.
- **`key`** (`TEXT`, NOT NULL): Chave técnica para o motor BOM (`cheese`, `flour`, `sauce`, etc.).
- **`name`** (`TEXT`, NOT NULL): Descrição amigável do insumo.
- **`unit`** (`TEXT`, NOT NULL): Unidade métrica (`kg`, `litros`, `unidades`).
- **`current_stock`** (`NUMERIC(10,2)`, NOT NULL): Estoque atual em prateleira.
- **`minimum_stock`** (`NUMERIC(10,2)`, NOT NULL): Limiar de segurança do estoque.
- **`cost_per_unit`** (`NUMERIC(10,2)`, NOT NULL): Custo unitário de aquisição.

#### Tabela `public.inventory_movements`

Livro-razão (_ledger_) de auditoria de cada variação de saldo dos insumos (compras, entradas manuais, perdas, contagens de balanço físico e consumo por vendas).

- **`id`** (`UUID`, PK): Identificador da movimentação.
- **`tenant_id`** (`UUID`, NOT NULL, FK -> `tenants(id)` ON DELETE CASCADE): Tenant proprietário.
- **`item_key`** (`TEXT`, NOT NULL): Chave técnica do insumo.
- **`movement_type`** (`TEXT`, NOT NULL): Tipo do movimento (`PURCHASE_IN`, `MANUAL_ENTRY`, `LOSS`, `INVENTORY_COUNT`, `SALE_DEDUCTION`).
- **`quantity`** (`NUMERIC(10,2)`, NOT NULL): Quantidade movimentada (positiva para entradas, negativa para saídas).
- **`previous_stock`** (`NUMERIC(10,2)`, NOT NULL): Saldo antes do evento.
- **`new_stock`** (`NUMERIC(10,2)`, NOT NULL): Saldo resultante após o evento.
- **`cost_per_unit`** (`NUMERIC(10,2)`): Custo unitário de aquisição na movimentação.
- **`notes`** (`TEXT`): Fornecedor, motivo de ajuste ou observações.
- **`nfe_key`** (`VARCHAR(44)`): Chave de acesso da NF-e vinculada.
- **`invoice_number`** (`VARCHAR(20)`): Número da nota fiscal emitida pelo distribuidor.
- **`created_by`** (`TEXT`): Usuário responsável pelo lançamento.

#### Tabela `public.nfe_imports`

Rastreabilidade fiscal de faturas eletrônicas (Modelo 55 ou 65 SEFAZ) importadas para impedir lançamentos duplicados e auditar compras com distribuidores.

- **`id`** (`UUID`, PK): Identificador da importação.
- **`tenant_id`** (`UUID`, NOT NULL, FK -> `tenants(id)` ON DELETE CASCADE): Tenant proprietário.
- **`nfe_key`** (`VARCHAR(44)`, NOT NULL, UNIQUE com tenant_id): Chave de acesso de 44 dígitos da SEFAZ.
- **`invoice_number`** (`VARCHAR(20)`, NOT NULL): Número impresso da Nota Fiscal.
- **`supplier_name`** (`TEXT`, NOT NULL): Razão Social ou nome fantasia do fornecedor.
- **`supplier_cnpj`** (`VARCHAR(20)`): CNPJ cadastral da empresa emitente.
- **`issued_at`** (`TIMESTAMPTZ`): Data e hora oficial de emissão da nota fiscal.
- **`total_amount`** (`NUMERIC(10,2)`, NOT NULL): Valor total faturado no documento fiscal.
- **`items_count`** (`INTEGER`, NOT NULL): Quantidade de insumos confirmados na importação.
- **`imported_by`** (`TEXT`): Usuário responsável pela aprovação da nota.

#### Tabela `public.stock_prediction_reports`

Relatórios de compras e previsões semanais de estoque calculadas pelo motor de IA.

- **`id`** (`UUID`, PK): Identificador único do relatório.
- **`tenant_id`** (`UUID`, NOT NULL, FK -> `tenants(id)` ON DELETE CASCADE): Tenant analisado.
- **`period_start`** e **`period_end`** (`DATE`, NOT NULL): Datas de cobertura da previsão.
- **`projected_pizzas`** (`INTEGER`, NOT NULL): Demanda de pizzas projetada no período.
- **`forecast_details_json`** (`JSONB`, NOT NULL): Projeções diárias com multiplicadores exógenos.
- **`comparison_items_json`** (`JSONB`, NOT NULL): Itens analisados com déficits e urgências.
- **`executive_summary`** (`TEXT`, NOT NULL): Síntese executiva formatada pela IA.
- **`whatsapp_status`** (`TEXT`, NOT NULL): Status de despacho do relatório para mensageria.

#### Tabela `public.dynamic_pricing_configs`

Configurações de capacidade operacional e parâmetros de precificação dinâmica por tenant.

- **`id`** (`UUID`, PK): Identificador da configuração.
- **`tenant_id`** (`UUID`, NOT NULL, FK -> `tenants(id)` ON DELETE CASCADE, UK): Organização dona.
- **`nominal_capacity_per_hour`** (`INTEGER`, NOT NULL): Capacidade nominal em pizzas/hora.
- **`idle_capacity_threshold`** (`NUMERIC(4,2)`, NOT NULL): Limiar de ociosidade (padrão 0.20 = 20%).
- **`idle_discount_percent`** (`NUMERIC(5,2)`, NOT NULL): Desconto das promoções relâmpago.
- **`peak_oven_threshold`** (`INTEGER`, NOT NULL): Quantidade de pizzas no forno para disparo de pico.
- **`peak_wait_minutes_threshold`** (`INTEGER`, NOT NULL): Fila em minutos para ativação de pico.
- **`peak_delivery_surcharge`** (`NUMERIC(10,2)`, NOT NULL): Sobretaxa temporária de frete no pico.
- **`promotion_mode`** (`TEXT`, NOT NULL): Modo de operação (`AUTOMATIC` ou `MANAGER_APPROVAL`).

#### Tabela `public.dynamic_pricing_events`

Histórico de auditoria e controle de ciclo de vida de promoções relâmpago e modulações de pico.

- **`id`** (`UUID`, PK): Identificador único do evento.
- **`tenant_id`** (`UUID`, NOT NULL, FK -> `tenants(id)` ON DELETE CASCADE): Tenant do evento.
- **`event_type`** (`TEXT`, NOT NULL): Tipo do evento (`FLASH_SALE_IDLE`, `PEAK_MODULATION`, etc.).
- **`status`** (`TEXT`, NOT NULL): Estado (`ACTIVE`, `PENDING_APPROVAL`, `EXPIRED`, `RESOLVED`).
- **`metrics_snapshot_json`** (`JSONB`, NOT NULL): Fotografia das métricas da cozinha na ativação.
- **`discount_percent`** (`NUMERIC(5,2)`, NULL): Desconto efetivo praticado.
- **`delivery_surcharge`** (`NUMERIC(10,2)`, NULL): Sobretaxa praticada no frete.
- **`activated_at`** e **`expires_at`** (`TIMESTAMPTZ`): Janela de vigência do evento dinâmico.

---

## 5. Estratégia de Índices e Otimização para RLS

No modelo de banco compartilhado com Row Level Security (RLS), **toda consulta SQL executada pelo PostgreSQL inclui implicitamente a cláusula `WHERE tenant_id = current_user_tenant_id()`**.

Se as tabelas não possuírem índices compostos iniciando por `tenant_id`, o otimizador de consultas do PostgreSQL (Planner) será forçado a realizar varreduras completas de tabela (**Sequential Scans**), degradando severamente a performance conforme o volume cresce.

A tabela a seguir consolida todos os índices implementados e suas justificativas técnicas:

| Nome do Índice                             | Tabela                            | Colunas Indexadas                        | Tipo            | Finalidade Arquitetural                                                                      |
| :----------------------------------------- | :-------------------------------- | :--------------------------------------- | :-------------- | :------------------------------------------------------------------------------------------- |
| `idx_tenants_slug`                         | `public.tenants`                  | `(slug)`                                 | B-Tree          | Resolução ultra-rápida de tenant no Edge Middleware via subdomínio/URL.                      |
| `idx_profiles_tenant_role`                 | `public.profiles`                 | `(tenant_id, role)`                      | B-Tree Composto | Filtragem imediata de colaboradores por cargo (ex: listar pizzaiolos da cozinha).            |
| `idx_categories_tenant_sort`               | `public.categories`               | `(tenant_id, sort_order)`                | B-Tree Composto | Ordenação eficiente das seções da vitrine do cardápio sem custo de sort em memória.          |
| `idx_products_tenant_cat`                  | `public.products`                 | `(tenant_id, category_id, active)`       | B-Tree Composto | Consulta principal do cardápio público: filtra itens ativos de cada seção da loja.           |
| `idx_pizza_sizes_tenant`                   | `public.pizza_sizes`              | `(tenant_id, active)`                    | B-Tree Composto | Listagem rápida de tamanhos habilitados durante a montagem da pizza no modal.                |
| `idx_pizza_flavors_tenant`                 | `public.pizza_flavors`            | `(tenant_id, product_id)`                | B-Tree Composto | Associação rápida entre o produto escolhido e sua precificação adicional de sabor.           |
| `idx_orders_tenant_status`                 | `public.orders`                   | `(tenant_id, status)`                    | B-Tree Composto | Alimentação da tela do KDS de Cozinha (pedidos em fila `received` e forno `preparing`).      |
| `idx_orders_customer`                      | `public.orders`                   | `(customer_profile_id, created_at DESC)` | B-Tree Composto | Consulta da aba "Meus Pedidos" do cliente consumidor em ordem cronológica decrescente.       |
| `idx_order_items_order`                    | `public.order_items`              | `(order_id)`                             | B-Tree          | Junção rápida (JOIN) entre cabeçalho de pedido e itens no detalhamento do checkout/KDS.      |
| `idx_order_items_tenant`                   | `public.order_items`              | `(tenant_id)`                            | B-Tree          | Suporte ao predicado RLS obrigatório para consultas diretas na tabela de itens.              |
| `idx_order_status_history_order`           | `public.order_status_history`     | `(order_id)`                             | B-Tree          | Renderização da linha do tempo do pedido na tela de acompanhamento do cliente.               |
| `idx_payments_tenant_order`                | `public.payments`                 | `(tenant_id, order_id)`                  | B-Tree Composto | Consulta de transações financeiras vinculadas ao pedido do estabelecimento.                  |
| `idx_payments_gateway_external`            | `public.payments`                 | `(gateway, external_reference)`          | B-Tree Composto | Conciliação ultra-rápida de webhooks de pagamento por referência externa.                    |
| `idx_payments_status`                      | `public.payments`                 | `(tenant_id, status)`                    | B-Tree Composto | Filtragem de relatórios financeiros por status de liquidação.                                |
| `idx_processed_events_lookup`              | `public.processed_events`         | `(gateway, event_id)`                    | B-Tree Único    | Verificação instantânea de idempotência para evitar duplo processamento de webhooks.         |
| `idx_audit_logs_tenant_ts`                 | `public.audit_logs`               | `(tenant_id, timestamp DESC)`            | B-Tree Composto | Consultas de auditoria e segurança filtradas por loja em ordem temporal reversa.             |
| `idx_audit_logs_actor`                     | `public.audit_logs`               | `(actor_id)`                             | B-Tree          | Rastreamento forense de todas as operações realizadas por uma conta específica.              |
| `idx_user_devices_user_tenant`             | `public.user_devices`             | `(tenant_id, user_id, is_active)`        | B-Tree Composto | Localização imediata de tokens push ativos para despacho de notificações móveis.             |
| `idx_user_devices_fcm_token`               | `public.user_devices`             | `(tenant_id, user_id, fcm_token)`        | B-Tree Único    | Prevenção de duplicidade de registro de tokens Firebase Android.                             |
| `idx_user_devices_apns_token`              | `public.user_devices`             | `(tenant_id, user_id, apns_token)`       | B-Tree Único    | Prevenção de duplicidade de registro de tokens Apple APNs iOS.                               |
| `idx_notification_logs_tenant_order`       | `public.notification_logs`        | `(tenant_id, order_id)`                  | B-Tree Composto | Auditoria de push notifications disparados por pedido.                                       |
| `idx_inventory_items_tenant`               | `public.inventory_items`          | `(tenant_id)`                            | B-Tree          | Consulta e cálculo em lote de insumos físicos para reconciliação BOM.                        |
| `idx_stock_reports_tenant_created`         | `public.stock_prediction_reports` | `(tenant_id, created_at DESC)`           | B-Tree Composto | Listagem dos relatórios preditivos gerados para o tenant em ordem cronológica.               |
| `idx_dynamic_pricing_configs_tenant`       | `public.dynamic_pricing_configs`  | `(tenant_id)`                            | B-Tree          | Resolução das regras de capacidade e precificação dinâmica da loja.                          |
| `idx_dynamic_pricing_events_tenant_active` | `public.dynamic_pricing_events`   | `(tenant_id, status)`                    | B-Tree Composto | Verificação em tempo real de promoções relâmpago ativas e modulações de pico.                |
| `idx_tenant_customers_tenant_user`         | `public.tenant_customers`         | `(tenant_id, user_id)`                   | B-Tree Composto | Busca instantânea dos dados e endereço de entrega do cliente logado na pizzaria ativa.       |
| `idx_tenant_customers_user`                | `public.tenant_customers`         | `(user_id)`                              | B-Tree          | Suporte às políticas RLS de leitura/atualização pelo próprio titular autenticado.            |
| `idx_tenant_customers_tenant_phone`        | `public.tenant_customers`         | `(tenant_id, phone)`                     | B-Tree Composto | _(Migração 00015)_ Busca ultrarrápida por WhatsApp/telefone em teleatendimento e balcão.     |
| `idx_tenant_customers_tenant_full_name`    | `public.tenant_customers`         | `(tenant_id, full_name)`                 | B-Tree Composto | _(Migração 00015)_ Aceleração de busca textual por nome do cliente no portal da loja.        |
| `idx_tenant_customers_tenant_email`        | `public.tenant_customers`         | `(tenant_id, email)`                     | B-Tree Composto | _(Migração 00015)_ Localização por e-mail para faturamento, suporte e conciliação.           |
| `idx_tenant_customers_tenant_neighborhood` | `public.tenant_customers`         | `(tenant_id, neighborhood)`              | B-Tree Composto | _(Migração 00015)_ Filtro logístico de entregas e cálculo de taxa de entrega por bairro.     |
| `idx_profiles_tenant_active_role`          | `public.profiles`                 | `(tenant_id, is_active, role)`           | B-Tree Composto | _(Migração 00016)_ Filtragem rápida de colaboradores ativos e cálculo de métricas de equipe. |
| `idx_profiles_tenant_email`                | `public.profiles`                 | `(tenant_id, email)`                     | B-Tree Composto | _(Migração 00016)_ Localização de colaborador e prevenção de duplicidade por organização.    |
| `idx_role_permissions_role`                | `public.role_permissions`         | `(role)`                                 | B-Tree          | _(Migração 00016)_ Carregamento imediato das permissões padrão do cargo no catálogo base.    |
| `idx_user_permissions_tenant_user`         | `public.user_permissions`         | `(tenant_id, user_id)`                   | B-Tree Composto | _(Migração 00016)_ Resolução instantânea de overrides de permissão no login e middleware.    |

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
    UserPerms["user_permissions"]:::cascade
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
    Tenants -->|ON DELETE CASCADE| UserPerms
    Tenants -->|ON DELETE CASCADE| Categories
    Tenants -->|ON DELETE CASCADE| Products
    Tenants -->|ON DELETE CASCADE| Orders
    Tenants -->|ON DELETE CASCADE| OrderItems
    Tenants -->|ON DELETE CASCADE| History
    Tenants -->|ON DELETE SET NULL| Audit

    Profiles -->|ON DELETE CASCADE| UserPerms
    Profiles -.->|ON DELETE SET NULL (updated_by)| UserPerms
    Categories -->|ON DELETE RESTRICT| Products
    Products -->|ON DELETE RESTRICT| OrderItems
    Profiles -->|ON DELETE RESTRICT (Fiscal 5 anos)| Orders
    Profiles -->|ON DELETE SET NULL| History
    Profiles -->|ON DELETE SET NULL| Audit
```

1. **Exclusão de Tenants (`CASCADE`)**:
   - Se uma organização é desligada definitivamente, todas as configurações, cardápios, pedidos e permissões customizadas (`user_permissions`) associados são eliminados em cascata.
   - Os registros da tabela `audit_logs` **não são excluídos**: o campo `tenant_id` assume `NULL` (`ON DELETE SET NULL`), preservando o histórico forense global.
2. **Exclusão de Colaboradores e Overrides (`CASCADE` e `SET NULL`)**:
   - A exclusão de um perfil de usuário (`profiles`) remove automaticamente todos os seus overrides individuais em `public.user_permissions` via `ON DELETE CASCADE`.
   - Se o colaborador deletado foi o gestor autor de uma concessão para outro membro (`updated_by`), o vínculo é higienizado para `NULL` (`ON DELETE SET NULL`), preservando o override e a trilha de auditoria.
3. **Exclusão de Clientes Titulares (`RESTRICT` em Orders)**:
   - Se um cliente consumidor solicita a exclusão da sua conta (`Direito ao Esquecimento`), a chave estrangeira em `public.orders` impede a deleção física imediata (`ON DELETE RESTRICT`).
   - Isso ocorre para atender ao **Art. 16, I da LGPD c/c Art. 173 do Código Tributário Nacional (CTN)**, que exige a guarda de registros fiscais e contábeis de vendas por **5 anos**. Os dados cadastrais nominais são então anonimizados de forma irreversível.
4. **Exclusão de Produtos (`RESTRICT` em OrderItems)**:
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

### 7.5 `sync_pizza_flavor_from_product()` (Sincronização Automática de Sabor ao Salvar Produto)

- **Evento**: `AFTER INSERT OR UPDATE OF base_price, is_pizza, active ON public.products`
- **Função**: Quando uma pizza é cadastrada ou tem seu preço inicial alterado no Admin, calcula deterministicamente o adicional do sabor com base no menor tamanho ativo do tenant (`MIN(pizza_sizes.base_price)`), efetuando o `UPSERT` em `public.pizza_flavors` e garantindo que o `products.base_price` reflita exatamente o menor preço exibido na vitrine.

### 7.6 `sync_product_price_from_flavor()` (Sincronização Reversa de Sabores Especiais)

- **Evento**: `AFTER INSERT OR UPDATE OF additional_price, active ON public.pizza_flavors`
- **Função**: Propaga instantaneamente alterações nos adicionais de sabores nobres para o preço inicial `"A partir de"` do produto base na tabela `public.products`.

### 7.7 `sync_product_prices_from_size()` (Sincronização em Lote de Reajustes de Tamanhos)

- **Evento**: `AFTER INSERT OR UPDATE OF base_price, active OR DELETE ON public.pizza_sizes`
- **Função**: Quando um tamanho de pizza tem seu preço base reajustado (ou é ativado/desativado), recalcula em lote os preços iniciais de todas as pizzas ativas do estabelecimento, mantendo sincronia perfeita sem necessidade de recadastrar pizzas uma a uma.
