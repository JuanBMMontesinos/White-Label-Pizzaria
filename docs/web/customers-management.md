# 👥 Manual da Gestão de Clientes e CRM Integrado

> **Status:** Concluído e Validado em Produção  
> **Aplicações:** [`apps/web-pizzaria`](file:///d:/IAProjects/Pizzaria/apps/web-pizzaria) (Portal Operacional da Pizzaria) & [`apps/web-client`](file:///d:/IAProjects/Pizzaria/apps/web-client) (Storefront do Cliente)  
> **Rota no Painel:** `/clientes`  
> **Perfis de Acesso:** `tenant_admin` (Gestor da Loja), `attendant` (Atendente / Caixa) e `superadmin` (Administrador Global SaaS)

---

## 🏛️ 1. Visão Geral do Módulo de Gestão de Clientes

O módulo de **Gestão de Clientes e CRM Operacional** foi projetado para transformar o cadastro de clientes da pizzaria em uma ferramenta ágil de atendimento no balcão, teleatendimento e fidelização pós-venda.

Ele atua como a ponte de dados unificada entre o ecossistema de autoatendimento online ([`apps/web-client`](file:///d:/IAProjects/Pizzaria/apps/web-client)) e a operação física de atendimento da loja ([`apps/web-pizzaria`](file:///d:/IAProjects/Pizzaria/apps/web-pizzaria)):

```mermaid
graph TD
    subgraph Storefront ["1. Portal do Cliente (apps/web-client)"]
        CustomerSelf["Consumidor Final<br>• Login Google OAuth 2.0 / E-mail<br>• Gestão de Endereços ('Minha Conta')<br>• Submissão de Pedidos (/checkout)"]
    end

    subgraph Operacional ["2. Portal Operacional (apps/web-pizzaria)"]
        ClientesPage["/clientes (ClientesPage)<br>• Busca Textual em Tempo Real<br>• Filtros de Bairro, Data e Endereço<br>• Métricas de LTV & Total de Pedidos"]
        ClientModals["Modais de Operação<br>• Cadastro Rápido com Busca de CEP<br>• Edição Cadastral em Tempo Real<br>• Raio-X & Histórico de 10 Pedidos"]
        PdvFlow["Frente de Caixa (/caixa/pdv)<br>• Lançamento com 1-Click<br>• Auto-preenchimento via sessionStorage"]
    end

    subgraph BackendAPI ["3. Camada de Serviços & BFF (Next.js 15)"]
        CustomerAPI["API /api/v1/customers<br>• Listagem, Filtros & Paginação<br>• Validação RBAC de Operadores<br>• Lookup de CEP (ViaCEP com Cache 24h)"]
        Provisioning["Customer Service (Service Role)<br>• Criação Automática em auth.users<br>• Sincronização em public.profiles<br>• Isolamento em public.tenant_customers"]
    end

    subgraph Database ["4. Supabase PostgreSQL 15"]
        AuthUsers[("auth.users<br>Identidade Global Supabase")]
        ProfilesTable[("public.profiles<br>Papel 'customer' + Metadados")]
        TenantCustomersTable[("public.tenant_customers<br>UNIQUE (tenant_id, user_id)<br>Endereço e Contato por Loja")]
        OrdersTable[("public.orders<br>Histórico de Compras por Loja")]
    end

    CustomerSelf -->|Upsert Perfil & Endereço| TenantCustomersTable
    CustomerSelf -->|Cria Pedido| OrdersTable
    ClientesPage --> CustomerAPI
    ClientModals --> CustomerAPI
    CustomerAPI --> Provisioning
    Provisioning --> AuthUsers
    Provisioning --> ProfilesTable
    Provisioning --> TenantCustomersTable
    CustomerAPI --> OrdersTable
    ClientesPage -->|1-Click 'Iniciar Pedido'| PdvFlow
```

### Principais Objetivos e Capacidades

- **Diretório Centralizado de Clientes**: Visão consolidada de todos os clientes que já realizaram pedidos ou foram cadastrados presencialmente na unidade.
- **Provisionamento Transparente de Identidade**: Criação de contas sem atrito — o atendente digita apenas os dados básicos no balcão e a plataforma gera credenciais seguras no Supabase Auth em segundo plano.
- **Histórico Completo de Consumo (LTV)**: Visualização instantânea do total de pedidos realizados, valor vitalício faturado (Lifetime Value) e os 10 últimos pedidos com detalhamento de itens e sabores fracionados.
- **Conexão Direta com PDV Balcão**: Botão de atalho que transfere o cliente e seus dados de entrega diretamente para a tela de lançamento de pedidos no caixa sem necessidade de redigitação.
- **Comunicação 1-Click via WhatsApp**: Abertura instantânea de conversa personalizada no WhatsApp Web com saudação pré-formatada.

---

## 🔒 2. Arquitetura de Isolamento Multi-Tenant

A plataforma opera no modelo **Single-Database, Shared-Schema**. Para proteger os dados pessoais sensíveis dos clientes de cada restaurante contratante, o isolamento é aplicado em nível lógico e garantido pelo **Row Level Security (RLS)** do PostgreSQL:

```mermaid
erDiagram
    tenants ||--o{ tenant_customers : "1:N Diretório de Clientes da Pizzaria"
    auth_users ||--o{ tenant_customers : "1:N Vínculos por Estabelecimento"
    profiles ||--o{ tenant_customers : "1:N Metadados de Identidade"
    tenants ||--o{ orders : "1:N Pedidos Faturados"
    tenant_customers ||--o{ orders : "1:N Histórico do Cliente na Loja"

    tenant_customers {
        uuid id PK "Identificador único do registro"
        uuid tenant_id FK "ID da pizzaria proprietária"
        uuid user_id FK "ID do usuário no auth.users"
        text full_name "Nome do cliente na pizzaria"
        text email "E-mail de contato"
        text phone "WhatsApp / Celular"
        text cep "CEP de entrega (8 dígitos)"
        text street "Logradouro"
        text number "Número predial"
        text complement "Complemento"
        text neighborhood "Bairro"
        text city "Cidade padrão (São Paulo)"
        text state "Estado (SP)"
        text reference_point "Ponto de referência"
        timestamptz created_at "Data do primeiro contato"
        timestamptz updated_at "Data da última edição"
    }
```

### 2.1 Restrição de Unicidade Multi-Tenant

A tabela [`public.tenant_customers`](file:///d:/IAProjects/Pizzaria/packages/database/supabase/migrations/00009_tenant_customers_and_oauth_fix.sql#L120-L138) possui a restrição:

```sql
CONSTRAINT uq_tenant_customers_tenant_user UNIQUE (tenant_id, user_id)
```

Essa modelagem traz duas vantagens fundamentais:

1. **Independência de Endereços por Pizzaria**: Um cliente que pede na unidade de Moema pode ter seu endereço residencial cadastrado, enquanto na unidade do Centro pode possuir seu endereço comercial. Cada estabelecimento mantém seus próprios dados de entrega.
2. **Segregação Estrita de Contato e Histórico**: Uma pizzaria concorrente nunca tem visibilidade sobre quais clientes compram em outros estabelecimentos do ecossistema SaaS.

### 2.2 Políticas RLS no Banco de Dados (Migração 00015)

As políticas RLS de [`public.tenant_customers`](file:///d:/IAProjects/Pizzaria/packages/database/supabase/migrations/00015_tenant_customers_management_and_search.sql#L36-L93) garantem proteção no nível de banco:

- **`tenant_customers_select_policy`**:
  - Clientes finais (`auth.uid() = user_id`) leem apenas seus próprios registros.
  - Colaboradores operacionais (`tenant_admin` e `attendant`) leem todos os clientes vinculados ao seu `tenant_id`.
  - `superadmin` possui visão global irrestrita.
- **`tenant_customers_insert_policy` & `tenant_customers_update_policy`**:
  - Clientes finais podem criar e atualizar seus próprios dados de entrega.
  - Atendentes (`attendant`) e Gerentes (`tenant_admin`) podem incluir e atualizar clientes pertencentes à sua própria pizzaria.
- **`tenant_customers_delete_policy`**:
  - Exclusão bloqueada para atendentes e gerentes. Restrita unicamente a rotinas de anonimização LGPD executadas pelo `superadmin`.

> [!IMPORTANT]
> **Índices de Alta Performance (Migração 00015)**:  
> As buscas textuais e operacionais são aceleradas por 4 novos índices compostos prefixados por `tenant_id`:
>
> - `idx_tenant_customers_tenant_phone`: Localização rápida em teleatendimento por número do WhatsApp.
> - `idx_tenant_customers_tenant_full_name`: Busca textual por nome do cliente.
> - `idx_tenant_customers_tenant_email`: Busca por e-mail para faturamento e suporte.
> - `idx_tenant_customers_tenant_neighborhood`: Filtro logístico de entregas por bairro.

---

## ⚙️ 3. Geração Automática de `user_id` (Provisionamento Transparente)

Quando um cliente telefona para a pizzaria ou comparece ao balcão, ele não possui cadastro prévio no portal web nem senha definida. Exigir que o atendente crie uma senha ou peça confirmação por e-mail inviabilizaria o fluxo de caixa.

Para resolver esse gargalo, o módulo implementa o **provisionamento transparente** via Supabase Admin Client (`service_role`):

```mermaid
sequenceDiagram
    autonumber
    actor Operador as Atendente / Gestor
    participant WebUI as Painel /clientes
    participant API as POST /api/v1/customers
    participant Svc as CustomerService (Node.js)
    participant Auth as Supabase Auth (auth.admin)
    participant DB as PostgreSQL (public)

    Operador->>WebUI: Preenche Nome, WhatsApp e Endereço
    WebUI->>API: POST /api/v1/customers (Payload com tenantId)
    API->>Svc: createTenantCustomer(tenantId, payload)

    alt E-mail não informado pelo operador
        Svc->>Svc: Gera e-mail sintético:<br>cliente_[digitosTelefone]@pizzaria.internal
    end

    Svc->>Svc: Gera senha criptográfica aleatória (32 bytes hex + specials)

    Svc->>Auth: auth.admin.createUser({ email, password, email_confirm: true, metadata })

    alt Usuário já existia no Auth com esse e-mail
        Auth-->>Svc: Erro 422 (User already exists)
        Svc->>Auth: auth.admin.listUsers() -> Localiza userId existente
    else Usuário novo
        Auth-->>Svc: Sucesso -> Retorna novo userId
    end

    Svc->>DB: UPSERT public.profiles (id=userId, role='customer')
    Svc->>DB: INSERT / UPDATE public.tenant_customers (tenant_id, user_id, dados...)
    DB-->>Svc: Registro de cliente persistido
    Svc-->>API: TenantCustomer formatado com total de pedidos
    API-->>WebUI: 201 Created + Feedback visual (Toast)
    WebUI-->>Operador: Cliente disponível na lista para iniciar pedido
```

### Detalhes Técnicos do Fluxo

1. **E-mail Sintético Determinístico**: Se o cliente não informar um e-mail tradicional, o sistema utiliza o padrão:
   ```text
   cliente_11999998888@pizzaria.internal
   ```
2. **Confirmação Pré-Aprovada**: O parâmetro `email_confirm: true` garante que o usuário seja criado imediatamente no status ativo, sem envio de e-mails de validação nem bloqueios no checkout.
3. **Reutilização Inteligente de Identidade**: Se o cliente já se cadastrou previamente em outra loja da rede com o mesmo e-mail, o sistema captura seu `user_id` existente e cria o vínculo em `public.tenant_customers` para a loja atual, sem duplicar identidades no `auth.users`.

> [!TIP]
> Caso o cliente venha posteriormente a acessar o portal web [`apps/web-client`](file:///d:/IAProjects/Pizzaria/apps/web-client) utilizando o login social Google OAuth com o mesmo e-mail, o Supabase unifica a identidade automaticamente e o histórico de compras em todas as unidades é preservado.

---

## 🖥️ 4. Manual de Operação do Atendente / Gestor

A interface foi concebida para atender à dinâmica acelerada do balcão e do telefone. Todas as ações essenciais podem ser concluídas em poucos cliques.

### 4.1 Guia de Busca Textual Inteligente

- **Localização do Campo:** Barra superior com o ícone de lupa `🔍` e atalho visual.
- **Tempo de Debounce:** `300ms` para evitar sobrecarga no banco de dados enquanto o operador digita.
- **Critérios de Busca Simultâneos:**
  - **Por WhatsApp / Telefone:** O operador pode digitar os dígitos puros (`11999998888`) ou o formato com máscara (`(11) 99999-8888`). A rotina [`extractCleanDigits`](file:///d:/IAProjects/Pizzaria/apps/web-pizzaria/src/lib/customer-service.ts#L217-L220) extrai os numerais e busca em ambas as formatações.
  - **Por Nome Completo ou Parcial:** Busca insensível a maiúsculas/minúsculas (`ILIKE %termo%`).
  - **Por E-mail:** Localização de cadastros institucionais ou corporativos.
- **Sanitização contra Injection:** O termo de busca é higienizado contra caracteres de controle do PostgREST (`[,()%"'\\]`), prevenindo falhas de sintaxe SQL em filtros combinados (`.or()`).

### 4.2 Filtros Avançados

O operador dispõe de 3 conjuntos de filtros rápidos:

1. **Filtro de Bairro (`neighborhood`)**:
   - Um dropdown dinâmico que detecta automaticamente todos os bairros presentes na base de clientes cadastrada no tenant (ex: _Pinheiros_, _Moema_, _Jardins_).
   - Ideal para campanhas de entrega, verificação de taxa de entrega ou loteamento de pedidos para entregadores.
2. **Filtro de Período de Cadastro (`startDate` e `endDate`)**:
   - Permite filtrar clientes cadastrados em um intervalo de datas específico.
3. **Filtro de Completude de Endereço**:
   - `Todos`: Exibe a base integral.
   - `Com Endereço Completo`: Apenas clientes aptos para entrega imediata em domicílio (delivery).
   - `Apenas Balcão / Telefone`: Clientes que possuem apenas nome e telefone, ideais para prospecção de completude de cadastro.

### 4.3 Procedimento de Inclusão Manual com Auto-Preenchimento de CEP

Para cadastrar um novo cliente:

1. Clique no botão superior direito **"+ Novo Cliente"**.
2. Digite o **Nome Completo** (obrigatório) e o **WhatsApp / Telefone** (obrigatório, mínimo de 8 dígitos).
3. No campo **CEP**, digite os 8 números do código postal:
   - O sistema aciona automaticamente a rota `/api/v1/customers/cep?cep=01310100`.
   - A consulta utiliza cache em memória de 24 horas no servidor e timeout de 5 segundos contra o serviço ViaCEP.
   - O **Logradouro**, **Bairro**, **Cidade** e **Estado** são preenchidos instantaneamente.
4. Preencha o **Número**, **Complemento** (ex: _Apto 42, Bloco B_) e o **Ponto de Referência** (ex: _Portão branco ao lado da farmácia_).
5. Clique em **"Cadastrar Cliente"**. O registro é persistido e a listagem atualiza sem recarregar a página.

```text
┌─────────────────────────────────────────────────────────────┐
│ ➕ Cadastrar Novo Cliente                               [X] │
├─────────────────────────────────────────────────────────────┤
│ Nome Completo: [ Maria de Lourdes Oliveira               ]  │
│ WhatsApp / Celular: [ (11) 98765-4321                    ]  │
│ E-mail (Opcional):  [ maria.lourdes@gmail.com            ]  │
│                                                             │
│ CEP: [ 01310-100 ] ⚡ Buscando nos Correios...               │
│ Rua: [ Avenida Paulista                 ] Nº: [ 1000    ]  │
│ Compl: [ Conjunto 14B ] Bairro: [ Bela Vista            ]  │
│ Cidade: [ São Paulo ]   UF: [ SP ]                          │
│ Ponto de Referência: [ Em frente à Estação Trianon Masp ]  │
├─────────────────────────────────────────────────────────────┤
│ [ Cancelar ]                             [ Salvar Cliente ] │
└─────────────────────────────────────────────────────────────┘
```

### 4.4 Procedimento de Edição Cadastral

1. Na linha do cliente desejado, clique no botão **"Editar"** (ícone de lápis) ou selecione a opção no menu de ações.
2. O formulário abre com todos os dados atuais pré-carregados.
3. Altere as informações necessárias (ex: novo telefone ou atualização de endereço).
4. Ao salvar, a API atualiza a tabela `public.tenant_customers` e propaga automaticamente o nome atualizado para `public.profiles`.

### 4.5 Ação de Contato Rápido via WhatsApp Web

Ao lado do telefone de cada cliente na tabela ou no card de detalhes, há um botão verde com o ícone do **WhatsApp**:

- Ao clicar, o sistema abre uma nova aba diretamente no **WhatsApp Web** (`https://wa.me/55...`).
- O número de telefone é higienizado com código DDI `55` do Brasil.
- A mensagem de saudação é gerada automaticamente com o nome do cliente e o nome da pizzaria autenticada:
  > _"Olá Maria de Lourdes, tudo bem? Aqui é da Forneria Napoletana!"_

### 4.6 Fluxo de Lançamento de Pedidos (1-Click PDV)

Para registrar um pedido para um cliente já cadastrado:

1. Localize o cliente na tabela ou abra sua ficha completa.
2. Clique no botão de destaque **"Iniciar Pedido"** (ícone de sacola/carrinho).
3. O sistema executa as seguintes etapas automaticamente:
   - Salva os dados cadastrais e o endereço de entrega completo no `sessionStorage` do navegador sob a chave `pdv_prefill_customer`.
   - Redireciona o navegador para a tela do caixa: `/caixa/pdv?customerId=UUID&phone=NUMERO&name=NOME`.
   - A tela de Frente de Caixa ([`apps/web-pizzaria/src/app/caixa/pdv/page.tsx`](file:///d:/IAProjects/Pizzaria/apps/web-pizzaria/src/app/caixa/pdv/page.tsx)) detecta os parâmetros, hidrata o cliente e seleciona a modalidade de entrega com o endereço já preenchido.
4. O operador seleciona as pizzas e bebidas no PDV e finaliza a comanda em segundos.

### 4.7 Ficha de Raio-X & Histórico de Pedidos

Ao clicar no nome do cliente ou no botão **"Ver Detalhes"**:

- Abre o modal [`CustomerDetailsModal`](file:///d:/IAProjects/Pizzaria/apps/web-pizzaria/src/components/customers/CustomerDetailsModal.tsx).
- **Cartões de Indicadores (KPIs)**:
  - **Total de Pedidos Realizados**: Quantidade histórica de compras nesta loja.
  - **Faturamento Vitalício (LTV)**: Somatório financeiro de todos os pedidos concluídos.
  - **Ticket Médio**: Média gasta por pedido pelo cliente.
- **Histórico dos Últimos 10 Pedidos**:
  - Número da comanda, data e horário legíveis em formato brasileiro (`DD/MM/AAAA às HH:mm`).
  - Lista de itens discriminados com quantidade e sabores (ex: _1x Pizza Meia Calabresa Especial / Meia Quatro Queijos, 1x Coca-Cola 2L_).
  - Forma de pagamento e status de liquidação.
  - Endereço e observações cadastradas no momento da compra.

---

## 🛡️ 5. Matriz de Permissões RBAC

O controle de acesso baseado em papéis (Role-Based Access Control) do módulo de clientes é rigoroso:

| Funcionalidade / Operação              | `tenant_admin` | `attendant`  | `superadmin` | `kitchen` | `courier` | `customer` |
| :------------------------------------- | :------------: | :----------: | :----------: | :-------: | :-------: | :--------: |
| **Acessar a página `/clientes`**       |  ✅ Permitido  | ✅ Permitido | ✅ Permitido | ❌ Negado | ❌ Negado | ❌ Negado  |
| **Consultar clientes da loja (GET)**   |  ✅ Permitido  | ✅ Permitido | ✅ Permitido | ❌ Negado | ❌ Negado | ❌ Negado  |
| **Cadastrar novo cliente (POST)**      |  ✅ Permitido  | ✅ Permitido | ✅ Permitido | ❌ Negado | ❌ Negado | ❌ Negado  |
| **Editar dados de cliente (PUT)**      |  ✅ Permitido  | ✅ Permitido | ✅ Permitido | ❌ Negado | ❌ Negado | ❌ Negado  |
| **Consultar CEP ViaCEP (GET /cep)**    |  ✅ Permitido  | ✅ Permitido | ✅ Permitido | ❌ Negado | ❌ Negado | ❌ Negado  |
| **Lançar pedido no PDV com cliente**   |  ✅ Permitido  | ✅ Permitido | ✅ Permitido | ❌ Negado | ❌ Negado | ❌ Negado  |
| **Excluir cadastro / Anonimizar LGPD** |   ❌ Negado    |  ❌ Negado   | ✅ Permitido | ❌ Negado | ❌ Negado | ❌ Negado  |
| **Acessar dados de outra pizzaria**    |   ❌ Negado    |  ❌ Negado   | ✅ Permitido | ❌ Negado | ❌ Negado | ❌ Negado  |

> [!NOTE]
> Os operadores com papéis de produção (`kitchen`) e logística (`courier`) não possuem autorização de acesso ao módulo de clientes por questões de privacidade e segurança da informação (princípio do menor privilégio).

---

## 🔌 6. Referência dos Endpoints da API

Todas as rotas exigem sessão autenticada com cookies operacionais ou cabeçalho de autenticação do Supabase.

| Método | Endpoint                 | Descrição                                                     | Papéis Permitidos                         |
| :----- | :----------------------- | :------------------------------------------------------------ | :---------------------------------------- |
| `GET`  | `/api/v1/customers`      | Lista clientes da pizzaria com filtros, ordenação e contagem  | `tenant_admin`, `attendant`, `superadmin` |
| `POST` | `/api/v1/customers`      | Cadastra cliente com provisionamento automático de identidade | `tenant_admin`, `attendant`, `superadmin` |
| `GET`  | `/api/v1/customers/{id}` | Retorna ficha completa do cliente e histórico de 10 pedidos   | `tenant_admin`, `attendant`, `superadmin` |
| `PUT`  | `/api/v1/customers/{id}` | Atualiza dados pessoais, telefone e endereço de entrega       | `tenant_admin`, `attendant`, `superadmin` |
| `GET`  | `/api/v1/customers/cep`  | Consulta código postal (ViaCEP com cache 24h e timeout 5s)    | `tenant_admin`, `attendant`, `superadmin` |

Consulte a especificação formal de esquemas, payloads e respostas na documentação OpenAPI em [`docs/openapi.yaml`](file:///d:/IAProjects/Pizzaria/docs/openapi.yaml).
