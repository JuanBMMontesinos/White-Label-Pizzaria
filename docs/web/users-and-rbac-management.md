# 🛡️ Manual de Gestão de Usuários e Controle de Acessos (RBAC Granular)

> **Status:** Concluído e Validado em Produção  
> **Aplicação:** [`apps/web-pizzaria`](file:///d:/IAProjects/Pizzaria/apps/web-pizzaria) (Portal Operacional da Pizzaria)  
> **Rota no Painel:** `/usuarios`  
> **Perfis de Acesso:** `tenant_admin` (Gestor da Loja) e `superadmin` (Administrador Global SaaS)  
> **Permissões Mínimas Requeridas:** `users.view` (consulta), `users.manage` (cadastro, edição e bloqueio) e `users.permissions` (gestão da matriz RBAC)

---

## 🏛️ 1. Visão Geral e Arquitetura Multi-Tenant de Equipe & Acessos

O módulo de **Gestão de Equipe & Controle de Acessos Baseado em Papéis (RBAC Granular)** (`/usuarios`) é o centro de governança operacional e segurança do portal [`apps/web-pizzaria`](file:///d:/IAProjects/Pizzaria/apps/web-pizzaria). Ele foi arquitetado para conciliar a agilidade necessária no dia a dia da pizzaria (turnos rápidos, operadores temporários e motoboys) com o mais alto rigor de segurança defensiva, isolamento multi-tenant e conformidade com a LGPD (Lei nº 13.709/2018).

A plataforma adota o modelo **Single-Database, Shared-Schema Multi-Tenancy**, onde o isolamento absoluto entre pizzarias é imposto no nível do kernel PostgreSQL via **Row Level Security (RLS)** e complementado na camada de aplicação Next.js por um **motor híbrido de permissões**:

```mermaid
graph TD
    subgraph FrontendPortal ["1. Portal Operacional (apps/web-pizzaria /usuarios)"]
        UsersPage["Página /usuarios (UsersPage)<br>• Listagem Tabular & Cards com Debounce<br>• Filtros por Cargo (Role) e Status (Ativo/Inativo)<br>• KPIs de Equipe (Total, Ativos, Admins, RBAC Customizado)"]
        StaffModal["StaffUserModal<br>• Provisionamento com Senha Temporária<br>• Edição de Nome, E-mail, Telefone e Cargo<br>• Guardrails contra Auto-Bloqueio"]
        RbacModal["UserPermissionsModal<br>• Matriz Interativa com 36 Permissões em 12 Módulos<br>• Badges Visuais: Padrão, Concedida (+), Revogada (-)<br>• Botão 'Restaurar Padrão do Cargo'"]
        AuditModal["UserAuditHistoryModal<br>• Trilha LGPD em Tempo Real<br>• Ações, IPs, Atores e Timestamps"]
    end

    subgraph BackendBFF ["2. Camada de API & BFF (Next.js 15 App Router)"]
        UsersAPI["API /api/v1/users<br>• GET /api/v1/users (Filtros, Paginação e Métricas)<br>• POST /api/v1/users (Provisionamento Seguro)<br>• PATCH /api/v1/users/[id] (Atualização Cadastral)<br>• DELETE /api/v1/users/[id] (Bloqueio Imediato)"]
        PermsAPI["API /api/v1/users/[id]/permissions<br>• GET (Matriz Efetiva & Catálogo)<br>• PUT (Persistência Diferencial de Overrides)"]
        PassAPI["API /api/v1/users/[id]/reset-password<br>• Geração Criptográfica de Senha Temporária"]
        PermEngine["Permissions Engine (@/lib/permissions)<br>• resolveEffectivePermissions()<br>• hasPermission()<br>• Zero Object-Injection Sink (Set & Switch-Case)"]
    end

    subgraph SupabaseDB ["3. Supabase PostgreSQL 15 (Kernel RLS)"]
        AuthUsers[("auth.users<br>Identidade Global & Senhas")]
        ProfilesTable[("public.profiles<br>Vínculo tenant_id, Cargo, is_active")]
        RolePermsTable[("public.role_permissions<br>Catálogo Base por Cargo")]
        UserPermsTable[("public.user_permissions<br>Overrides Individuais (+ / -)")]
        AuditLogsTable[("public.audit_logs<br>Trilha Imutável LGPD")]
    end

    UsersPage --> UsersAPI
    StaffModal --> UsersAPI
    RbacModal --> PermsAPI
    StaffModal --> PassAPI
    UsersAPI --> PermEngine
    PermsAPI --> PermEngine
    UsersAPI --> AuthUsers
    UsersAPI --> ProfilesTable
    UsersAPI --> AuditLogsTable
    PermsAPI --> UserPermsTable
    PermsAPI --> RolePermsTable
    PassAPI --> AuthUsers
    PassAPI --> AuditLogsTable
```

### Principais Pilares do Módulo

1. **Provisionamento Transparente e Autônomo**: O gestor do restaurante cadastra colaboradores diretamente pelo painel sem necessidade de suporte técnico, gerando credenciais temporárias seguras criptografadas.
2. **Motor Híbrido de Permissões (Cargo + Overrides)**: Cada colaborador herda o conjunto de permissões do seu cargo operacional (`tenant_admin`, `attendant`, `kitchen` ou `courier`), podendo receber concessões adicionais (`+`) ou revogações explícitas (`-`) para atender às demandas de confiança do estabelecimento.
3. **Bloqueio Imediato com Propagação em Tempo Real**: Desativar um colaborador (`is_active = false`) revoga o acesso no mesmo instante através do middleware de borda, sem aguardar expiração de cookies ou tokens.
4. **Proteção Rigorosa contra Auto-Bloqueio (Self-Protection Guardrails)**: O gestor logado é estritamente impedido de desativar sua própria conta ou rebaixar seu próprio papel de administrador.
5. **Auditoria Contínua LGPD (Audit Trail)**: Cada criação, modificação de perfil, alteração de status, redefinição de senha e customização de permissões é registrada de forma imutável em `public.audit_logs` com IP e identificação do autor.

---

## 🔄 2. Fluxograma de Provisionamento e Resolução Híbrida de Permissões

### 2.1 Provisionamento Seguro de Colaboradores

O provisionamento envolve a criação transacional do usuário em `auth.users`, a sincronização em `public.profiles` e o registro de auditoria:

```mermaid
sequenceDiagram
    autonumber
    actor Gestor as Gestor (tenant_admin)
    participant UI as Painel /usuarios
    participant API as POST /api/v1/users
    participant SupaAuth as Supabase Auth (admin)
    participant DB as public.profiles
    participant Audit as public.audit_logs

    Gestor->>UI: Preenche Nome, E-mail, Cargo e WhatsApp
    UI->>API: POST /api/v1/users (Payload + TenantId)
    API->>API: Valida users.manage + Sanitiza dados
    API->>API: Gera senha temporária forte (ex: Pz!8f2a9c9#)
    API->>SupaAuth: admin.createUser(email, password, email_confirm: true, metadata)
    SupaAuth-->>API: Retorna userId (UUID)
    API->>DB: UPSERT public.profiles (id, tenant_id, full_name, email, phone, role, is_active)
    API->>Audit: INSERT public.audit_logs (action: 'USER_CREATED', details_json)
    API-->>UI: Retorna 201 Created + temporaryPassword
    UI-->>Gestor: Exibe Modal com Senha Temporária e Botão Copiar
```

### 2.2 Motor Híbrido de Resolução de Permissões

A resolução do conjunto de permissões efetivas do colaborador segue uma lógica aditiva/subtrativa estrita implementada em [`resolveEffectivePermissions`](file:///d:/IAProjects/Pizzaria/apps/web-pizzaria/src/lib/permissions.ts#L479-L499):

$$\text{Permissões Efetivas} = \left( \text{Permissões Padrão do Cargo} \cup \text{Overrides Positivos (+)} \right) \setminus \text{Overrides Negativos (-)}$$

```mermaid
flowchart TD
    Start["Início da Resolução<br>resolveEffectivePermissions(role, overrides)"] --> Step1["1. Carregar Permissões Padrão do Cargo<br>getDefaultPermissionsForRole(role)"]
    Step1 --> Step2["2. Inicializar Set Tipado em Memória<br>effective = new Set(defaults)"]
    Step2 --> CheckOverrides{"Existem Overrides<br>em public.user_permissions?"}
    CheckOverrides -- Não --> ReturnDefaults["Retornar Permissões Efetivas<br>(Padrão Puro do Cargo)"]
    CheckOverrides -- Sim --> LoopOverrides["Para cada override válido:<br>(permissionKey, granted)"]
    LoopOverrides --> IsGranted{granted == true?}
    IsGranted -- Sim (+) --> AddSet["effective.add(permissionKey)<br>Concessão Extraordinária"]
    IsGranted -- Não (-) --> RemoveSet["effective.delete(permissionKey)<br>Revogação Específica"]
    AddSet --> NextOverride{"Mais overrides?"}
    RemoveSet --> NextOverride
    NextOverride -- Sim --> LoopOverrides
    NextOverride -- Não --> Finish["Array.from(effective)<br>Conjunto Efetivo Consolidado"]
    Finish --> End["Disponibilizado no Contexto<br>TenantSessionProvider (hasPermission)"]
```

---

## 📊 3. Matriz Completa das 36 Permissões Granulares (12 Domínios)

As **36 permissões granulares** estão organizadas em **12 domínios operacionais**, catalogadas na constante [`PERMISSION_CATALOG`](file:///d:/IAProjects/Pizzaria/apps/web-pizzaria/src/lib/permissions.ts#L80-L364) e semeadas em banco na migração [`00016_user_management_and_granular_rbac.sql`](file:///d:/IAProjects/Pizzaria/packages/database/supabase/migrations/00016_user_management_and_granular_rbac.sql#L247-L355).

A tabela abaixo detalha cada permissão e a distribuição padrão entre os cargos operacionais:

|   #    | Domínio Operacional        | Chave Técnica (`key`)        | Rótulo da Permissão       | Descrição Operacional                                 | `admin` | `attendant` | `kitchen` | `courier` |
| :----: | :------------------------- | :--------------------------- | :------------------------ | :---------------------------------------------------- | :-----: | :---------: | :-------: | :-------: |
| **1**  | **Painel**                 | `dashboard.view`             | Visualizar Dashboard      | Visualizar dashboard e métricas gerais do restaurante |   ✅    |     ✅      |    ❌     |    ❌     |
| **2**  | **PDV Balcão**             | `pos.access`                 | Acesso ao PDV             | Acessar frente de caixa e PDV                         |   ✅    |     ✅      |    ❌     |    ❌     |
| **3**  | **PDV Balcão**             | `pos.create_order`           | Criar Pedidos no PDV      | Criar e lançar novos pedidos balcão/salão             |   ✅    |     ✅      |    ❌     |    ❌     |
| **4**  | **PDV Balcão**             | `pos.apply_discount`         | Aplicar Desconto          | Aplicar descontos especiais no pedido                 |   ✅    |     ✅      |    ❌     |    ❌     |
| **5**  | **Caixa & Turno**          | `cash.view`                  | Visualizar Fluxo de Caixa | Visualizar fluxo e movimentações do caixa             |   ✅    |     ✅      |    ❌     |    ❌     |
| **6**  | **Caixa & Turno**          | `cash.manage_drawer`         | Suprimento e Sangria      | Efetuar sangrias, reforços e suprimentos de caixa     |   ✅    |     ✅      |    ❌     |    ❌     |
| **7**  | **Caixa & Turno**          | `cash.close_session`         | Fechamento de Caixa       | Realizar conferência e fechamento de turno do caixa   |   ✅    |     ✅      |    ❌     |    ❌     |
| **8**  | **Consulta de Pedidos**    | `orders.view`                | Consultar Pedidos         | Consultar listagem e histórico de pedidos             |   ✅    |     ✅      |    ✅     |    ✅     |
| **9**  | **Consulta de Pedidos**    | `orders.reprint_ticket`      | Reimprimir Comandas       | Reimprimir comandas e vias de entrega                 |   ✅    |     ✅      |    ❌     |    ❌     |
| **10** | **Consulta de Pedidos**    | `orders.update_status`       | Alterar Status do Pedido  | Alterar status operacional de pedidos                 |   ✅    |     ✅      |    ❌     |    ❌     |
| **11** | **Consulta de Pedidos**    | `orders.cancel`              | Cancelar Pedidos          | Cancelar pedidos e autorizar estornos                 |   ✅    |     ❌      |    ❌     |    ❌     |
| **12** | **Consulta de Pedidos**    | `orders.export_csv`          | Exportar Relatório CSV    | Exportar relatórios de pedidos em CSV                 |   ✅    |     ❌      |    ❌     |    ❌     |
| **13** | **Base de Clientes & CRM** | `customers.view`             | Consultar Clientes        | Consultar base e histórico de clientes                |   ✅    |     ✅      |    ❌     |    ❌     |
| **14** | **Base de Clientes & CRM** | `customers.create`           | Cadastrar Cliente         | Cadastrar novos clientes                              |   ✅    |     ✅      |    ❌     |    ❌     |
| **15** | **Base de Clientes & CRM** | `customers.edit`             | Editar Cliente            | Atualizar dados e endereços de clientes               |   ✅    |     ✅      |    ❌     |    ❌     |
| **16** | **Base de Clientes & CRM** | `customers.contact_whatsapp` | Contato via WhatsApp      | Disparar mensagens ou iniciar contato via WhatsApp    |   ✅    |     ✅      |    ❌     |    ❌     |
| **17** | **Base de Clientes & CRM** | `customers.export_lgpd`      | Exportação LGPD           | Exportar dados de clientes sob diretrizes LGPD        |   ✅    |     ❌      |    ❌     |    ❌     |
| **18** | **KDS Cozinha**            | `kds.view`                   | Visualizar KDS            | Visualizar tela de produção da cozinha (KDS)          |   ✅    |     ✅      |    ✅     |    ❌     |
| **19** | **KDS Cozinha**            | `kds.advance_status`         | Avançar Preparo           | Avançar etapas de preparo dos itens                   |   ✅    |     ❌      |    ✅     |    ❌     |
| **20** | **KDS Cozinha**            | `kds.prioritize_order`       | Priorizar Pedido          | Alterar prioridade de produção no KDS                 |   ✅    |     ❌      |    ✅     |    ❌     |
| **21** | **Expedição**              | `expedition.view`            | Visualizar Expedição      | Visualizar pedidos prontos e despacho                 |   ✅    |     ✅      |    ❌     |    ✅     |
| **22** | **Expedição**              | `expedition.dispatch`        | Despachar Entrega         | Atribuir entregadores e despachar entregas            |   ✅    |     ✅      |    ❌     |    ✅     |
| **23** | **Cardápio & IA**          | `menu.view`                  | Visualizar Cardápio       | Visualizar catálogo e cardápio                        |   ✅    |     ✅      |    ✅     |    ❌     |
| **24** | **Cardápio & IA**          | `menu.pause_items`           | Pausar Itens (86)         | Pausar ou reativar produtos esgotados                 |   ✅    |     ✅      |    ✅     |    ❌     |
| **25** | **Cardápio & IA**          | `menu.manage_catalog`        | Gerenciar Catálogo        | Criar e editar produtos, categorias e sabores         |   ✅    |     ❌      |    ❌     |    ❌     |
| **26** | **Cardápio & IA**          | `menu.ai_import`             | Importar com IA           | Importar cardápio via IA (OCR / PDF)                  |   ✅    |     ❌      |    ❌     |    ❌     |
| **27** | **Estoque & NFe**          | `stock.view`                 | Consultar Estoque         | Consultar níveis de estoque e insumos                 |   ✅    |     ✅      |    ✅     |    ❌     |
| **28** | **Estoque & NFe**          | `stock.manage_entries`       | Lançar Entradas e Perdas  | Lançar entradas manuais e perdas de estoque           |   ✅    |     ❌      |    ❌     |    ❌     |
| **29** | **Estoque & NFe**          | `stock.import_nfe`           | Importar XML de NFe       | Importar insumos via arquivo XML de NFe               |   ✅    |     ❌      |    ❌     |    ❌     |
| **30** | **Precificação IA**        | `pricing.view`               | Visualizar Preço Dinâmico | Visualizar simulações e histórico de preços dinâmicos |   ✅    |     ❌      |    ❌     |    ❌     |
| **31** | **Precificação IA**        | `pricing.manage_rules`       | Gerenciar Regras de Preço | Configurar multiplicadores e regras de preço dinâmico |   ✅    |     ❌      |    ❌     |    ❌     |
| **32** | **Equipe & RBAC**          | `users.view`                 | Visualizar Equipe         | Visualizar membros da equipe e colaboradores          |   ✅    |     ❌      |    ❌     |    ❌     |
| **33** | **Equipe & RBAC**          | `users.manage`               | Gerenciar Usuários        | Convidar, ativar/desativar e editar colaboradores     |   ✅    |     ❌      |    ❌     |    ❌     |
| **34** | **Equipe & RBAC**          | `users.permissions`          | Gerenciar Permissões      | Gerenciar permissões granulares dos colaboradores     |   ✅    |     ❌      |    ❌     |    ❌     |
| **35** | **Canais & Atendente IA**  | `channels.view`              | Visualizar Canais & Chat  | Visualizar conversas ativas, canais e mensagens       |   ✅    |     ✅      |    ❌     |    ❌     |
| **36** | **Canais & Atendente IA**  | `channels.manage`            | Gerenciar Conexões e IA   | Conectar WhatsApp, Telegram e assumir transbordo      |   ✅    |     ✅      |    ❌     |    ❌     |

> [!NOTE]
> **Total de Permissões por Cargo Padrão:**
>
> - `tenant_admin`: **36/36** (Acesso total irrestrito para sua pizzaria).
> - `attendant`: **22/36** (Frente de caixa, balcão, caixa, pedidos, clientes, expedição, canais/chat e pausa de itens).
> - `kitchen`: **7/36** (Pedidos, KDS preparo/prioridade, cardápio, pausa de insumos e consulta de estoque).
> - `courier`: **3/36** (Pedidos para entrega, visualização de despacho e confirmação de entrega).

---

## 🛠️ 4. Guia Passo a Passo para o Gestor da Loja (`tenant_admin`)

### 4.1 Cadastrando um Novo Colaborador

1. Acesse o menu lateral do portal operacional e clique em **Equipe & Usuários** (`/usuarios`).
2. Clique no botão de ação principal **`+ Novo Colaborador`** no canto superior direito.
3. Preencha os campos obrigatórios:
   - **Nome Completo**: Nome de identificação (ex: _Lucas Ferreira_).
   - **E-mail Corporativo**: Usado para login e comunicação (ex: *atendimento.lucas@napoletana.com.br*).
   - **Cargo Operacional**: Selecione entre `Atendente / Caixa`, `Cozinha / Pizzaiolo`, `Entregador / Motoboy` ou `Gerente / Administrador`.
   - **WhatsApp / Telefone** _(opcional)_: Formato celular brasileiro com DDD.
4. Clique em **Salvar Colaborador**.
5. Um modal de segurança será exibido contendo a **Senha Temporária Gerada** (ex: `Pz!7a1b4e9#`).
   - Copie a senha utilizando o botão **Copiar Credencial**.
   - Entregue a credencial em mãos ou via canal seguro ao colaborador.

### 4.2 Geração e Redefinição de Senha Temporária

Caso o colaborador esqueça sua senha ou necessite de redefinição emergencial:

1. Na listagem de colaboradores em `/usuarios`, localize o membro desejado.
2. Clique no menu de opções (`•••`) da linha correspondente e selecione **Redefinir Senha**.
3. Confirme a ação no diálogo de segurança.
4. A API [`POST /api/v1/users/[id]/reset-password`](file:///d:/IAProjects/Pizzaria/apps/web-pizzaria/src/app/api/v1/users/%5Bid%5D/reset-password/route.ts) invalida a credencial antiga e gera uma nova senha forte aleatória com a função [`generateSecureTemporaryPassword()`](file:///d:/IAProjects/Pizzaria/apps/web-pizzaria/src/lib/user-management-service.ts#L211-L214).
5. O evento `USER_PASSWORD_RESET` é auditado automaticamente em `public.audit_logs`.

### 4.3 Customização Individual de Permissões (Concessão `+` e Revogação `-`)

Para flexibilizar o acesso sem alterar o cargo do colaborador:

1. Localize o colaborador na tabela e clique no botão **Permissões** (ícone de escudo/chave).
2. O modal [`UserPermissionsModal`](file:///d:/IAProjects/Pizzaria/apps/web-pizzaria/src/app/usuarios/page.tsx) exibirá as 36 permissões agrupadas pelos 12 módulos funcionais.
3. Cada permissão possui três estados visíveis:
   - **Padrão do Cargo** (Azul Claro / Neutro): Conforme definido originalmente pela role.
   - **Concessão Manual (`+`)** (Verde Esmeralda): Permissão extra concedida além do cargo padrão.
   - **Revogação Manual (`-`)** (Vermelho Rubi): Permissão que o cargo teria, mas que foi explicitamente retirada deste colaborador.
4. Alterne o interruptor da permissão desejada e clique em **Salvar Permissões Granulares**.
5. O sistema salva apenas as diferenças em `public.user_permissions`, mantendo a integridade do catálogo base.

```sql
-- Exemplo de registro gerado quando o atendente recebe 'orders.cancel'
INSERT INTO public.user_permissions (user_id, tenant_id, permission_key, granted, updated_by)
VALUES ('33333333-0000-0000-0000-000000000003', '33333333-3333-3333-3333-333333333333', 'orders.cancel', true, auth.uid());
```

### 4.4 Restauração do Padrão do Cargo

Para descartar todas as customizações individuais e alinhar o colaborador com o cargo base:

1. Abra o modal de permissões do colaborador.
2. Clique no botão secundário **`Restaurar Padrão do Cargo`**.
3. A API remove todos os registros do usuário em `public.user_permissions` e registra o evento `USER_PERMISSIONS_UPDATED` com a flag `reset_to_default: true`.

### 4.5 Bloqueio Imediato de Conta (`is_active = false`)

Em caso de desligamento de funcionário ou suspeita de comprometimento de credenciais:

1. Na tabela de colaboradores, clique no interruptor de status ativo/inativo ou selecione **Desativar Colaborador** no menu de opções.
2. A API [`DELETE /api/v1/users/[id]`](file:///d:/IAProjects/Pizzaria/apps/web-pizzaria/src/app/api/v1/users/%5Bid%5D/route.ts#L127-L180) atualiza `public.profiles.is_active = false`.
3. **Efeito Imediato**: No middleware de autenticação ([`apps/web-pizzaria/src/middleware.ts`](file:///d:/IAProjects/Pizzaria/apps/web-pizzaria/src/middleware.ts#L122-L131)), qualquer requisição subsequente daquele usuário é imediatamente interceptada e redirecionada para `/login?error=account_deactivated`.
4. **Proteção contra Auto-Bloqueio**: Se o gestor tentar desativar seu próprio ID, a requisição é rejeitada com status `400 Bad Request` e a mensagem _"Não é permitido desativar sua própria conta de gestor"_.

### 4.6 Consulta ao Histórico de Auditoria LGPD (`audit_logs`)

1. No topo da página de usuários, clique no botão **`Auditoria da Equipe`**.
2. O modal exibirá os últimos eventos auditados para o estabelecimento:
   - **`USER_CREATED`**: Criação de usuário com nome, e-mail e cargo.
   - **`USER_UPDATED`**: Edição cadastral de nome, telefone ou cargo.
   - **`USER_STATUS_CHANGED`**: Bloqueio ou desbloqueio de acesso.
   - **`USER_PASSWORD_RESET`**: Redefinição de senha com indicador de senha gerada pelo sistema.
   - **`USER_PERMISSIONS_UPDATED`**: Customização de matriz RBAC ou restauração de padrão.
3. Cada registro lista o endereço IP de origem do operador, nome do gestor autor, recurso auditado e timestamp UTC imutável.

---

## 💡 5. Casos de Uso Reais nos Módulos de Pedidos e Clientes

O motor de permissões do portal conecta-se via hook reativo [`useTenantSession().hasPermission`](file:///d:/IAProjects/Pizzaria/apps/web-pizzaria/src/components/providers/TenantSessionProvider.tsx) diretamente na renderização das telas operacionais.

### 5.1 Reflexos no Módulo de Pedidos (`/pedidos`)

No arquivo [`apps/web-pizzaria/src/app/(dashboard)/pedidos/page.tsx`](<file:///d:/IAProjects/Pizzaria/apps/web-pizzaria/src/app/(dashboard)/pedidos/page.tsx>):

```tsx
// 1. Exportação de Relatórios CSV: restrita a orders.export_csv
{
  hasPermission('orders.export_csv') && (
    <button
      onClick={handleExportCsv}
      className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900/80 px-4 py-2.5 text-xs font-semibold text-slate-200"
    >
      <FileSpreadsheet className="h-4 w-4 text-emerald-400" />
      Exportar CSV
    </button>
  );
}

// 2. Reimpressão Térmica de Comandas (80mm/58mm): restrita a orders.reprint_ticket
const handleReprintOrder = useCallback(
  (order: OrderWithRelations) => {
    if (!hasPermission('orders.reprint_ticket')) {
      showToast({
        type: 'error',
        title: 'Permissão Insuficiente',
        text: 'Seu usuário não possui permissão para reimprimir comandas (orders.reprint_ticket).',
      });
      return;
    }
    setThermalModalOrder(order);
  },
  [hasPermission],
);

// 3. Cancelamento Seguro com Estorno: restrito a orders.cancel
const handleOpenCancelModal = useCallback(
  (order: OrderWithRelations) => {
    if (!hasPermission('orders.cancel')) {
      showToast({
        type: 'error',
        title: 'Permissão Insuficiente',
        text: 'Acesso negado: seu usuário não possui permissão para cancelamento de pedidos (orders.cancel).',
      });
      return;
    }
    setOrderToCancel(order);
  },
  [hasPermission],
);
```

#### Cenário de Negócio:

_Um atendente experiente no turno da noite precisa de autorização para cancelar pedidos com erro de digitação sem chamar o gerente. O gestor acessa `/usuarios`, localiza o atendente, abre a matriz RBAC e marca `orders.cancel` como Concedida (`+`). O atendente passa imediatamente a ver e operar o modal de cancelamento._

---

### 5.2 Reflexos no Módulo de Clientes (`/clientes`)

No arquivo [`apps/web-pizzaria/src/app/clientes/page.tsx`](file:///d:/IAProjects/Pizzaria/apps/web-pizzaria/src/app/clientes/page.tsx):

```tsx
// 1. Inclusão de Novos Clientes: restrita a customers.create
const handleOpenCreateModal = useCallback(() => {
  if (!hasPermission('customers.create')) {
    showToast({
      type: 'error',
      title: 'Acesso Restrito',
      text: 'Seu usuário não possui permissão para cadastrar novos clientes (customers.create).',
    });
    return;
  }
  setIsCreateModalOpen(true);
}, [hasPermission]);

// 2. Edição de Dados Cadastrais e Endereço: restrita a customers.edit
const handleOpenEditModal = useCallback(
  (customer: TenantCustomerItem) => {
    if (!hasPermission('customers.edit')) {
      showToast({
        type: 'error',
        title: 'Acesso Restrito',
        text: 'Seu usuário não possui permissão para editar dados de clientes (customers.edit).',
      });
      return;
    }
    setSelectedCustomer(customer);
    setIsEditModalOpen(true);
  },
  [hasPermission],
);

// 3. Exportação de Relatórios Sob Diretrizes LGPD: restrita a customers.export_lgpd
const handleExportLgpd = useCallback(() => {
  if (!hasPermission('customers.export_lgpd')) {
    showToast({
      type: 'error',
      title: 'Acesso Negado',
      text: 'A exportação de dados pessoais sob a LGPD exige permissão de gestão (customers.export_lgpd).',
    });
    return;
  }
  // Executa exportação higienizada dos titulares
}, [hasPermission]);
```

#### Cenário de Negócio:

_Para cumprir com o princípio da segurança e prevenção da LGPD (Art. 6º, VII), operadores comuns de balcão podem cadastrar e atualizar dados operacionais de entrega (`customers.create` e `customers.edit`), mas o download massivo da base de clientes com telefones e e-mails (`customers.export_lgpd`) fica restrito estritamente a quem possuir a flag liberada pelo gestor da loja._

---

## 🔒 6. Conformidade com ESLint e Diretrizes `GEMINI.md`

Em estrito atendimento às diretrizes de qualidade do repositório ([`GEMINI.md`](file:///d:/IAProjects/Pizzaria/GEMINI.md)):

### 6.1 Prevenção de Object Injection Sink (`security/detect-object-injection`)

- **Proibição Absoluta**: Nunca acessar propriedades dinâmicas em objetos literais (`RECORD[variable]` ou `MAP[key]`).
- **Implementação Segura no Motor RBAC**:
  - Validação de chaves com `switch (key)` exaustivo em [`isValidPermissionKey`](file:///d:/IAProjects/Pizzaria/apps/web-pizzaria/src/lib/permissions.ts#L370-L412).
  - Cálculo de métricas da equipe através de switch-case em [`computeStaffMetrics`](file:///d:/IAProjects/Pizzaria/apps/web-pizzaria/src/lib/user-management-service.ts#L524-L573).
  - Resolução de permissões através de instâncias nativas `Set<PermissionKey>` e `Map<string, boolean>`.

```typescript
// ✅ IMPLEMENTAÇÃO EM CONFORMIDADE (Set tipado e switch exaustivo):
export function resolveEffectivePermissions(
  role: string | null | undefined,
  overrides?: ReadonlyArray<UserPermissionOverride>,
): PermissionKey[] {
  const defaults = getDefaultPermissionsForRole(role);
  const effective = new Set<PermissionKey>(defaults);

  if (overrides && overrides.length > 0) {
    for (const override of overrides) {
      if (isValidPermissionKey(override.permissionKey)) {
        if (override.granted) {
          effective.add(override.permissionKey);
        } else {
          effective.delete(override.permissionKey);
        }
      }
    }
  }

  return Array.from(effective);
}
```

### 6.2 Resiliência Local e Circuit Breaker

Para garantir que o portal de gestão funcione perfeitamente durante desenvolvimento local ou instabilidades transitórias de rede, o serviço de usuários implementa um padrão de **Circuit Breaker** com fallback em memória sincronizado e dados pré-carregados para todas as pizzarias padrão do ecossistema (`Forneria Napoletana`, `Don Corleone Pizzaria` e `Pizzaria Teste`).
