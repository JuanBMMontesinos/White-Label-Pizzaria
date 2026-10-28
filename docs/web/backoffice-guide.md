# Guia Administrativo do Backoffice SaaS B2B (`apps/backoffice-admin`)

## 1. Visão Geral e Arquitetura

O **Backoffice Administrativo** (`apps/backoffice-admin`) é a torre de controle executiva da plataforma White-Label Pizzaria SaaS. Desenvolvido com **Next.js 15**, **Recharts** e **Supabase**, ele permite ao dono do SaaS (Superadmin) e aos gestores de rede de franquias administrar centenas de pizzarias com isolamento estrito de dados, auditoria de ações e governança financeira automatizada.

```mermaid
graph TD
    Superadmin[Superadmin SaaS] --> Backoffice[Painel Backoffice Admin]
    Backoffice --> TenantMgmt[Gestão de Tenants & Onboarding]
    Backoffice --> Subscriptions[Assinaturas & Planos Recorrentes]
    Backoffice --> SplitEngine[Motor de Split de Pagamentos BACEN]
    Backoffice --> ExecutiveBI[Dashboards Executivos & GMV]

    SplitEngine --> CustSub[Subconta Bancária da Pizzaria: 97.5%]
    SplitEngine --> SaaSAccount[Conta Matriz do SaaS: 2.5% + Taxa Fixa]
```

---

## 2. Controle de Acesso e Segurança (RBAC)

A segurança do backoffice é regida pelo modelo **Role-Based Access Control (RBAC)** em conjunto com o **Row Level Security (RLS)** do PostgreSQL:

| Papel (_Role_)    | Escopo de Acesso                     | Permissões                                                                                                                                |
| :---------------- | :----------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------- |
| `superadmin`      | Global (Toda a plataforma SaaS)      | Criar/suspender tenants, configurar split bancário, alterar planos de assinatura, visualizar GMV global e acessar logs de auditoria LGPD. |
| `franchise_admin` | Multi-Tenant (Cluster de franquia)   | Gerenciar filiais autorizadas, cardápio unificado da rede e relatórios consolidados da franquia.                                          |
| `tenant_admin`    | Específico da Pizzaria (`tenant_id`) | Restrito à sua própria loja (acesso via `apps/web-pizzaria`). Não acessa o Backoffice SaaS.                                               |

O middleware de segurança ([middleware.ts](file:///d:/IAProjects/Pizzaria/apps/backoffice-admin/src/middleware.ts)) valida o token JWT de sessão em todas as rotas protegidas sob `/dashboard`, redirecionando usuários não autenticados para `/login` e bloqueando qualquer papel diferente de `superadmin`.

---

## 3. Gestão e Ciclo de Vida de Tenants (Pizzarias)

O módulo de Tenants permite o cadastro e manutenção completa das empresas parceiras:

### 3.1 Onboarding de um Novo Tenant (Wizard em 4 Etapas)

Ao cadastrar uma nova pizzaria em `/tenants`, o Assistente de Onboarding (`TenantOnboardingWizard.tsx`) provisiona em uma única transação no Supabase (`public.tenants` + `public.tenant_settings` + `auth.users` + `public.profiles` + catálogo base):

1. **Etapa 1 — Identificação Jurídica e Credenciais do Lojista (`:3001`):**
   - Razão Social (`business_name`) e CNPJ com hash criptográfico SHA-256 (`cnpj_hash`) para compliance com a LGPD.
   - Slug de subdomínio único (ex: `pizzasxpto`), que habilita automaticamente `http://pizzasxpto.localhost:3000` (Vitrine do Consumidor) e `http://pizzasxpto.localhost:3001` (Painel Administrativo, PDV & KDS).
   - Nome, WhatsApp, E-mail e **Senha Inicial do Lojista (`owner_password`, mín. 6 caracteres)** — cria automaticamente a conta no Supabase Auth (`auth.users` com `email_confirmed_at`) e perfil `tenant_admin` em `public.profiles`.
2. **Etapa 2 — Identidade Visual e Branding (Preview ao Vivo):**
   - Cor Primária (`primary_color`), Cor Secundária (`secondary_color`) e URL do Logotipo (`logo_url`), aplicadas dinamicamente via CSS Variables (`--color-primary`, `--color-secondary`) e badges tanto na vitrine `:3000` quanto no topo e login do painel `:3001`.
   - **Provisionamento Automático de Cardápio Base Inicial:** Cria 4 categorias (`Pizzas Tradicionais`, `Pizzas Especiais`, `Bebidas`, `Sobremesas`), 4 tamanhos (`Broto`, `Média`, `Grande`, `Família`), 4 bordas (`Tradicional`, `Catupiry Original`, `Cheddar Cremoso`, `Chocolate ao Leite`), 5 produtos iniciais editáveis e 5 insumos base no estoque (`inventory_items`).
3. **Etapa 3 — Plano SaaS & Regras de Split:**
   - Escolha entre **Mensalidade Fixa** (`fixed`: R\$ 149,00/mês, R\$ 0/pedido), **Comissão por Pedido** (`order_fee`: R\$ 0/mês + R\$ 0,75/pedido) ou **Plano Híbrido** (`hybrid`: R\$ 99,00/mês + 2,0% por pedido).
4. **Etapa 4 — Gateway Bancário & Ativação:**
   - Vinculação OAuth 2.0 (Mercado Pago Marketplace ou Stripe Connect) e ativação imediata da loja com registro imutável em `public.audit_logs`.

### 3.2 Estados do Ciclo de Vida e Bloqueio em 1 Clique

- 🟢 **Ativo (`active: true`, `subscription_status: 'active'`):** Loja operando normalmente, aceitando pedidos em `:3000` e liberando acesso operacional em `:3001`.
- 🟡 **Inadimplente (`subscription_status: 'past_due'`):** Em período de carência operacional.
- 🔴 **Suspenso (`active: false`, `subscription_status: 'suspended'`):** Acionado em 1 clique pelo Superadmin com motivo auditado (`suspension_reason`). Bloqueia imediatamente:
  - O acesso ao painel `:3001` via middleware (redireciona para `/login?error=tenant_suspended`).
  - O recebimento de pedidos na vitrine `:3000` e nos apps móveis Android/iOS (exibe banner de unidade temporariamente indisponível, desabilita o checkout e bloqueia `POST /api/orders` com HTTP `403 Forbidden`).

### 3.3 Gestão e Compilação de Aplicativos Mobile Nativos (White-Label)

No modal de Identidade White-Label (`StorePreviewModal.tsx`), acessível pelo botão **`[🏷️ White-Label & App]`** na listagem de pizzarias em `/tenants`, o Superadmin dispõe da aba **"📱 Aplicativos Mobile Nativos (White-Label)"**:

1. **Parâmetros de Identidade do App:**
   - **Nome no Ícone (Home Screen):** Nome curto exibido na tela inicial do celular (com limitador estrito de 12 caracteres para evitar truncamento em Android/iOS).
   - **Android Application ID:** Identificador exclusivo do pacote Android (ex: `br.com.fornerianapoletana.app`).
   - **iOS Bundle Identifier:** Identificador exclusivo do pacote iOS (ex: `br.com.fornerianapoletana.app`).
   - **Domínio de Deep Link / Universal Link:** Host associado à abertura direta de pedidos no aplicativo (ex: `forneria-napoletana.vercel.app`).
2. **Disparo de Compilação & CI/CD Automatizado:**
   - Seleção de plataforma (`Android`, `iOS` ou `Ambos`), formato Android (`.aab` para Google Play ou `.apk` para instalação direta) e tipo de build (`Release` ou `Debug`).
   - Opção de **publicação automática** nas lojas (`auto_publish: true`) que realiza o upload direto para o Google Play Console (trilha interna) e Apple TestFlight via Fastlane.
   - Botão **"🚀 Gerar Compilação dos Aplicativos"**, que aciona o endpoint `POST /api/admin/whitelabel/build` e dispara o workflow do GitHub Actions (`.github/workflows/mobile-whitelabel-build.yml`), gerando log de auditoria no SIEM.
3. **Histórico de Compilações & Download de Artefatos:**
   - Exibição de cards em tempo real com o status de cada versão gerada (`🟢 Concluído`, `🟡 Compilando...`, `🔴 Falha`), data/hora, link direto para o pipeline no GitHub Actions e botões de download dos pacotes compilados (`.aab`, `.apk`, `.ipa`).

### 3.4 Resolução Dinâmica de URLs e Diferenciação de Ambientes (Localhost vs. Produção Vercel)

Para evitar referências incorretas a `localhost:3000` ou `:3001` quando o Backoffice é acessado através da internet (ex: `https://pizzaria-backoffice-admin.vercel.app`), o portal integra o utilitário dinâmico [`tenant-urls.ts`](file:///d:/IAProjects/Pizzaria/apps/backoffice-admin/src/lib/utils/tenant-urls.ts):

1. **Detecção Automática do Ambiente:**
   - Inspeciona dinamicamente `window.location.hostname` no cliente e fallbacks de variáveis de ambiente (`VERCEL`, `NEXT_PUBLIC_APP_URL`).
   - Se acessado via `localhost` ou `127.0.0.1`, opera em **Modo Local (`💻 Localhost`)**.
   - Se acessado via domínio público (`*.vercel.app` ou domínio próprio), opera em **Modo Produção (`🌐 Produção Vercel`)**.
2. **Padrão de Resolução por Ambiente:**
   - **Vitrine do Cliente (`web-client`):** `http://${slug}.localhost:3000` (Local) $\leftrightarrow$ `https://${slug}.vercel.app` (Produção Web).
   - **Painel Administrativo & KDS (`web-pizzaria`):** `http://${slug}.localhost:3001` (Local) $\leftrightarrow$ `https://${slug}-gestao.vercel.app` (Produção Web).
3. **Experiência Visual nos Componentes:**
   - [`StorePreviewModal.tsx`](file:///d:/IAProjects/Pizzaria/apps/backoffice-admin/src/components/StorePreviewModal.tsx): Apresenta badge de ambiente ativo (`💻 Localhost` ou `🌐 Produção Vercel`) com links funcionais para a vitrine e painel. O botão **"Outros links ▾"** expande um painel auxiliar permitindo copiar as URLs do ambiente alternativo (ex: copiar o endereço local estando em produção ou vice-versa).
   - [`TenantListTable.tsx`](file:///d:/IAProjects/Pizzaria/apps/backoffice-admin/src/components/TenantListTable.tsx): Botões de ação rápida contextuais (`[Loja Web ↗]` / `[Admin Web ↗]` em produção vs. `[Loja :3000 ↗]` / `[Admin :3001 ↗]` em desenvolvimento local).
   - [`TenantOnboardingWizard.tsx`](file:///d:/IAProjects/Pizzaria/apps/backoffice-admin/src/components/TenantOnboardingWizard.tsx): Na Etapa 2 (Subdomínio) e Etapa 4 (Resumo), projeta os endereços web que serão ativados em produção e informa os equivalentes de depuração local.
4. **Customização de Links Remotos no Vercel (Edição 1-Click e API):**
   - No plano gratuito/padrão da Vercel, novos subdomínios gratuitos `*.vercel.app` não possuem wildcard automático, demandando inclusão manual em `Settings > Domains` ou o uso de um domínio próprio corporativo com Wildcard DNS (`*.suaplataforma.com.br`).
   - Para garantir autonomia total, o Superadmin dispõe do recurso **`[✏️ Customizar Links Vercel]`** no modal de visualização (`StorePreviewModal.tsx`) e na Etapa 2 do Onboarding (`TenantOnboardingWizard.tsx`), podendo cadastrar URLs personalizadas diretas ou com query param (ex: `https://pizzaria-web-client.vercel.app/?tenant=bella-napoli` ou domínio próprio `https://pedidos.bellanapoli.com.br`).
   - As URLs customizadas são persistidas via API `PATCH /api/tenants/[id]/urls` em `public.tenant_settings.gateway_settings_json.custom_urls`, gerando evento de auditoria SIEM (`UPDATE_TENANT_CUSTOM_URLS`).
   - O botão **`[Restaurar Padrão Vercel]`** permite retornar ao padrão automatizado a qualquer momento em 1 clique.

---

## 4. Gestão de Planos de Assinatura e Cobrança Recorrente

A plataforma suporta múltiplos modelos de monetização para as pizzarias contratantes:

### 4.1 Tabela de Planos SaaS

| Recurso / Limite      | Starter                    | Standard               | Premium (Franquias)    |
| :-------------------- | :------------------------- | :--------------------- | :--------------------- |
| **Mensalidade Base**  | R\$ 149,00 / mês           | R\$ 299,00 / mês       | R\$ 599,00 / mês       |
| **Limite de Pedidos** | Até 300 pedidos/mês        | Até 1.500 pedidos/mês  | Ilimitado              |
| **Telas de KDS**      | 1 tela                     | 3 telas simultâneas    | Telas ilimitadas       |
| **Domínio Próprio**   | Subdomínio `.delivery.com` | Sim (DNS próprio)      | Sim (com SSL dedicado) |
| **Split Automático**  | Sim                        | Sim                    | Sim (com multi-contas) |
| **Suporte**           | Horário comercial          | Prioritário 7 dias/sem | Gerente de conta 24/7  |

### 4.2 Cobrança e Régua de Inadimplência

1. **Faturamento Automático:** Geração de fatura mensal via Pix e Cartão de Crédito 7 dias antes do vencimento.
2. **Período de Carência (_Grace Period_):** Em caso de falha de pagamento, a pizzaria tem 5 dias de carência operacional com avisos discretos no painel.
3. **Bloqueio Temporário:** Após o 6º dia de inadimplência, a vitrine pública exibe aviso de _"Fechado temporariamente"_ até a liquidação da fatura.

---

## 5. Motor de Split de Pagamentos e Repasse Financeiro

Para viabilizar a operação em escala sem risco de bitributação ou retenção indevida de valores, o sistema conta com integração nativa de **Split de Pagamentos (Marketplace Split)** homologado via Mercado Pago e Stripe Connect:

### 5.1 Estrutura de Tarifas da Plataforma

Ao transacionar um pedido na loja virtual, o valor total é dividido no ato da aprovação:

1. **Tarifa Fixa SaaS:** Valor fixo por pedido processado com sucesso (ex: **R\$ 0,75** por pedido).
2. **Tarifa Percentual (_Take Rate_):** Percentual sobre o GMV da transação (ex: **2,0%** sobre o valor total do pedido).
3. **Repasse Líquido à Pizzaria:**
   $$\text{Repasse} = \text{Total do Pedido} - \text{Taxa Adquirente} - \text{Tarifa Fixa SaaS} - (\text{Total} \times \text{Tarifa Percentual})$$

### 5.2 Exemplo Prático de Split Bancário

- **Pedido:** 1x Pizza Família + Refrigerante = **R\$ 100,00** (Pago via Pix)
- **Taxa do Gateway Pix (0,99%):** R\$ 0,99
- **Tarifa Fixa do SaaS:** R\$ 0,75
- **Tarifa Percentual SaaS (2,0%):** R\$ 2,00
- **Total Retido pela Plataforma SaaS:** R\$ 2,75
- **Líquido Creditado na Conta da Pizzaria:** **R\$ 96,26**

O repasse é liquidado pelo gateway diretamente na conta bancária cadastrada pelo estabelecimento (D+0 no Pix e D+14 ou D+30 no cartão), garantindo conformidade com a Circular nº 3.952 do Banco Central do Brasil.

---

## 6. Dashboards Executivos e KPIs em Tempo Real

O painel executivo disponibiliza métricas analíticas em gráficos interativos:

- **GMV Global (Gross Merchandise Volume):** Total monetário transacionado por todas as lojas em períodos configuráveis (Hoje, 7 dias, 30 dias, Ano).
- **Receita Líquida do SaaS (MRR):** Soma das assinaturas mensais somadas às comissões de split transacional.
- **Gráfico de Volume de Pedidos por Hora:** Identificação de picos de demanda no horário nobre (19h às 22h) para dimensionamento de infraestrutura.
- **Mix de Formas de Pagamento:** Percentual de transações em Pix (em média 65-75% de preferência nacional) vs Cartão de Crédito e Pagamento na Entrega.
- **Health Score do Tenant:** Monitoramento de tempo médio de atendimento da cozinha, índice de cancelamentos e taxa de recompra dos consumidores.

---

## 7. Publicação e Deploy em Produção na Vercel

O **`apps/backoffice-admin`** segue o mesmo padrão de build monorepo Turborepo do `web-client` e `web-pizzaria`:

### 7.1 Configurações do Projeto no Dashboard da Vercel

1. **New Project**: Importe o repositório Git do monorepo.
2. **Framework Preset**: `Next.js`.
3. **Root Directory**: `apps/backoffice-admin` (marque a opção _"Include source files outside of the Root Directory in the Build Step"_).
4. **Build and Output Settings** (ative _Override_ para customizar):
   - **Build Command**:
     ```bash
     cd ../.. && pnpm turbo run build --filter=@pizzaria/backoffice-admin
     ```
   - **Install Command**:
     ```bash
     pnpm install --frozen-lockfile
     ```
   - **Output Directory**: `.next`
5. **Environment Variables**:
   - `NEXT_PUBLIC_SUPABASE_URL`: URL do projeto Supabase (ex: `https://seu-projeto.supabase.co`).
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`: Chave pública anon do Supabase.
   - `SUPABASE_SERVICE_ROLE_KEY`: Chave secreta de serviço do Supabase (necessária para provisionar administradores em `auth.users` e semear o catálogo base).
   - `NEXT_PUBLIC_STORE_BASE_DOMAIN`: Domínio base das lojas web (padrão: `vercel.app` ou domínio próprio `suaplataforma.com.br`).
   - `NEXT_PUBLIC_PIZZARIA_BASE_DOMAIN`: Domínio base dos painéis da pizzaria (padrão: `vercel.app` ou domínio próprio `suaplataforma.com.br`).
   - `NODE_ENV`: `production`.

### 7.2 Configuração de Domínio e Redirect URLs no Supabase

- **Domínio na Vercel**: `https://pizzaria-backoffice-admin.vercel.app` (ou subdomínio corporativo personalizado como `https://admin.suaplataforma.com.br`).
- **Supabase Auth (`Authentication > URL Configuration > Redirect URLs`)**:
  - `https://pizzaria-backoffice-admin.vercel.app/**`
  - `https://pizzaria-backoffice-admin.vercel.app/login`
- **Permissão de Acesso**: Apenas usuários com `role = 'superadmin'` em `public.profiles` têm permissão de acesso via middleware (`middleware.ts`). Usuários com outros papéis serão redirecionados para `/login?error=unauthorized`.
