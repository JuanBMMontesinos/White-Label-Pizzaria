# 🛡️ Arquitetura de Segurança, DevSecOps, WAF e Conformidade LGPD

> **Classificação**: Documento Técnico e Normativo Estratégico de Segurança da Informação  
> **Plataforma**: White-Label Multi-Tenant Pizzaria Platform  
> **Normas de Referência**: OWASP Top 10 (2021/2025), LGPD (Lei nº 13.709/2018), NIST SP 800-61 Rev. 2, Resolução CD/ANPD nº 15/2024, PCI-DSS v4.0 (Scope Reduction), CIS Benchmarks.

---

## 📑 Sumário

1. [Visão Geral e Princípios Zero-Trust](#1-visão-geral-e-princípios-zero-trust)
2. [Arquitetura de Segurança em Camadas (Defense-in-Depth)](#2-arquitetura-de-segurança-em-camadas-defense-in-depth)
3. [Matriz de Mitigação OWASP Top 10](#3-matriz-de-mitigação-owasp-top-10)
4. [Mapeamento de Fluxo de Dados e Conformidade LGPD (ROPA)](#4-mapeamento-de-fluxo-de-dados-e-conformidade-lgpd-ropa)
5. [Plano de Resposta a Incidentes de Segurança (CSIRP)](#5-plano-de-resposta-a-incidentes-de-segurança-csirp)
6. [Diretrizes de Infraestrutura e Regras de Firewall (Cloudflare WAF)](#6-diretrizes-de-infraestrutura-e-regras-de-firewall-cloudflare-waf)
7. [Guia de Operações e Monitoramento Contínuo](#7-guia-de-operações-e-monitoramento-contínuo)

---

## 1. Visão Geral e Princípios Zero-Trust

A plataforma de pizzarias artesanais adota a filosofia **Zero-Trust** ("Nunca confie, sempre verifique"), operando sob a premissa de que qualquer rede, dispositivo ou agente pode estar potencialmente comprometido. A segurança não é um estágio final de validação, mas um elemento estrutural incorporado ao ciclo de vida de desenvolvimento de software (**Shift-Left DevSecOps**).

### 1.1 Princípios Arquiteturais Cardeais

```mermaid
flowchart LR
    A["Shift-Left DevSecOps<br>(CI/CD SAST + Linter)"] --> B["Borda & WAF<br>(Cloudflare Zero-Trust)"]
    B --> C["Middlewares Seguros<br>(CSP estrito + Nonce)"]
    C --> D["Contratos Zod & Idempotência<br>(Sanitização & Validação)"]
    D --> E["PostgreSQL RLS Zero-Trust<br>(Isolamento por Tenant)"]
    E --> F["Auditoria Imutável<br>(Conformidade LGPD)"]
```

1. **Defesa em Profundidade (Defense-in-Depth)**: Controles de segurança redundantes em todas as camadas (Borda CDN, Middlewares Next.js, Schemas Zod, Kernel PostgreSQL e Triggers imutáveis).
2. **Isolamento Lógico Rígido (Multi-Tenancy Segregado)**: Separação de dados garantida no nível do PostgreSQL via **Row Level Security (RLS)** ativo em 100% das tabelas operacionais através de `tenant_id`. Nenhuma instrução da aplicação pode consultar dados de múltiplos inquilinos sem autorização explícita do kernel do banco de dados.
3. **Privilégio Mínimo (Principle of Least Privilege - PoLP)**:
   - Funções no banco utilizam papéis dedicados (`authenticated`, `anon`, `service_role`).
   - Usuários do sistema possuem perfis restritos (`customer`, `kitchen`, `courier`, `attendant`, `tenant_admin`, `superadmin`).
4. **Minimização e Pseudonimização de Dados (LGPD Art. 6º, III)**: Apenas os dados estritamente necessários para a entrega e emissão de notas são coletados. Identificadores como telefones e CNPJs são pseudonimizados com hashes criptográficos (Blind Indexing) e dados de pagamento são mantidos fora do perímetro da aplicação (PCI-DSS Scope Reduction).
5. **Idempotência Transacional**: Proteção contra submissões repetidas de formulários, duplo débito de cartões e geração de pedidos duplicados em falhas de rede transitórias.

---

## 2. Arquitetura de Segurança em Camadas (Defense-in-Depth)

A proteção do ecossistema é distribuída em 5 anéis de segurança:

```mermaid
graph TD
    subgraph Camada1 ["Camada 1: Borda Global & WAF (Cloudflare Edge)"]
        CF_DDoS["Mitigação DDoS L3/L4/L7"]
        CF_WAF["Cloudflare Managed OWASP Ruleset"]
        CF_EdgeRL["Rate Limiting de Borda (Checkout & Auth)"]
        CF_Turnstile["Cloudflare Turnstile (Anti-Bot Privacy First)"]
        CF_TLS["TLS 1.3 Obrigatório + HSTS Preload"]
    end

    subgraph Camada2 ["Camada 2: Aplicações Next.js & Middlewares Seguros"]
        MW_Nonce["Injeção de Nonce Criptográfico Dinâmico (128-bit)"]
        MW_CSP["Strict Content-Security-Policy (CSP)"]
        MW_Headers["X-Frame-Options DENY + nosniff + Referrer-Policy"]
        MW_RL["Rate Limiting por IP e Tenant (Sliding Window)"]
    end

    subgraph Camada3 ["Camada 3: Validação de Contratos & Lógica de Aplicação"]
        Sec_Sanitize["Sanitizador Profundo (XSS, SQLi & NoSQLi)"]
        Sec_Idempotency["Validador de Idempotência (Idempotency-Key SHA-256)"]
        Contracts_Zod["@pizzaria/api-contracts (Zod Schemas Estritos)"]
        Sec_Masking["Mascaramento Automático de PII (LGPD / Logs)"]
    end

    subgraph Camada4 ["Camada 4: Banco de Dados & RLS (Supabase PostgreSQL)"]
        DB_RLS["Row Level Security 100% Mandatório"]
        DB_TenantIsolation["Função current_user_tenant_id()"]
        DB_BlindIndex["Blind Indexing HMAC-SHA256 (phone_hash, cnpj_hash)"]
        DB_Audit["Triggers de Auditoria Imutável (audit_logs)"]
        DB_AES["Criptografia AES-256-GCM para Dados Sensíveis"]
    end

    subgraph Camada5 ["Camada 5: Pipeline DevSecOps & CI/CD"]
        CI_Gitleaks["Gitleaks (Detecção de Secrets e Chaves Privadas)"]
        CI_Trivy["Trivy (Scanner de Vulnerabilidades de FS e Deps)"]
        CI_CodeQL["GitHub CodeQL (SAST de Vulnerabilidades Semânticas)"]
        CI_Audit["pnpm audit (Vulnerabilidades de Dependências)"]
        CI_Lint["ESLint Security Rules (detect-object-injection, etc.)"]
    end

    Camada1 --> Camada2
    Camada2 --> Camada3
    Camada3 --> Camada4
    Camada5 -.->|"Valida Código & PRs"| Camada2
    Camada5 -.->|"Valida Código & PRs"| Camada3
```

### 2.1 Controle de Acesso Granular (RBAC), Bloqueio Imediato e Prevenção DevSecOps

Para elevar o nível de proteção do painel de operações (`apps/web-pizzaria`), a Fase 7 integrou controles avançados de identidade, autorização e integridade de código:

1. **Verificação de Conta Ativa (`is_active`) e Estabelecimento Ativo (`tenants.active`) no Middleware de Borda**:
   - O middleware de autenticação (`apps/web-pizzaria/src/middleware.ts`) intercepta todas as requisições autenticadas para rotas protegidas (`/dashboard`, `/pedidos`, `/clientes`, `/usuarios`, etc.) e valida tanto o campo `public.profiles.is_active` associado ao `user.id` quanto o status contratual `public.tenants.active` da pizzaria.
   - Caso um colaborador tenha sido desligado (`is_active === false`), sua sessão é invalidada imediatamente e redirecionada para `/login?error=account_deactivated`. Caso a pizzaria tenha sido suspensa em 1 clique pelo Superadmin (`tenants.active === false`), a sessão é encerrada e redirecionada para `/login?error=tenant_suspended`, além de bloquear novos pedidos em `POST /api/orders` com HTTP `403 Forbidden`.
   - Essa abordagem erradica a vulnerabilidade comum de tokens JWT persistirem ativos até a expiração natural após o desligamento do funcionário ou suspensão contratual da loja.

2. **Prevenção a Injeção de Propriedades de Objeto (`security/detect-object-injection`)**:
   - Em conformidade estrita com o `GEMINI.md` e as regras de segurança ESLint do repositório (`--max-warnings=0`), todo o motor de resolução de permissões (`permissions.ts` e serviços auxiliares) elimina completamente o acesso dinâmico computado (`RECORD[variable]` ou `MAP[key]`).
   - A avaliação de permissões utiliza conjuntos tipados imutáveis `Set<PermissionKey>` com busca em tempo constante $O(1)$ (`userPermissions.has(permission)`), estruturas `Map` tipadas e blocos `switch (key)` exaustivos, eliminando riscos de **Prototype Pollution** e **Object Injection Sinks**.

3. **Trilha de Auditoria LGPD para Ciclo de Vida de Usuários (`public.audit_logs`)**:
   - Todas as ações executadas pelo gestor na gestão de equipe são registradas com payload imutável, carimbo de data/hora, IP de origem, User-Agent e diff de alterações:
     - `USER_CREATED`: Provisionamento de novo colaborador em `auth.users` e `public.profiles`.
     - `USER_UPDATED`: Atualização de informações cadastrais (nome, telefone, cargo).
     - `USER_STATUS_CHANGED`: Ativação ou bloqueio imediato da conta (`is_active = true|false`).
     - `USER_PASSWORD_RESET`: Redefinição administrativa de senha com geração de credencial temporária.
     - `USER_PERMISSIONS_UPDATED`: Concessão individual (`+`), revogação individual (`-`) ou restauração do cargo padrão na matriz de 34 permissões.

4. **Isolamento de Tenants e Prevenção de Enumeração de Clientes no Login (`apps/web-pizzaria`)**:
   - Para prevenir **Information Exposure / Tenant Enumeration (CWE-200 / OWASP A01)**, o diretório de seleção de pizzarias na tela de login (`DevPortalDirectory`) é **estritamente desativado em produção e em deployments da Vercel** (`return null`).
   - Cada pizzaria opera sob subdomínio isolado (ex: `forneria-napoletana-gestao.vercel.app` ou domínio customizado). Em desenvolvimento local (`*.localhost`), o diretório consulta dinamicamente o banco de dados via `fetchDynamicPortalTenants()`, refletindo novas pizzarias cadastradas no Backoffice instantaneamente para fins de teste e produtividade de engenharia.

---

## 3. Matriz de Mitigação OWASP Top 10

A plataforma implementa defesas específicas contra todas as vulnerabilidades do catálogo OWASP Top 10:

| Código       | Categoria OWASP                            | Vetor de Risco na Pizzaria                                                                                        | Mecanismo de Mitigação Implementado                                                                                                                                                                                                                                                                                                                                                                                                                               | Localização no Código                                                            |
| :----------- | :----------------------------------------- | :---------------------------------------------------------------------------------------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------- |
| **A01:2021** | **Broken Access Control**                  | Usuário de um restaurante acessar pedidos de outra pizzaria (IDOR / Multi-tenant leak).                           | PostgreSQL **Row Level Security (RLS)** em 100% das tabelas. Função `current_user_tenant_id()` amarrada ao token JWT. Middleware de validação de tenant e **verificação ativa de conta (`is_active = false`) com revogação imediata**. Matriz híbrida de RBAC com 34 permissões granulares (`role_permissions` + `user_permissions`). Particionamento de estado de carrinho (`cartsByTenant`) e perfil do consumidor (`pizzaria_customer_profile_${tenantSlug}`). | `/packages/database/supabase/migrations/` e `/docs/web/client-architecture.md`   |
| **A02:2021** | **Cryptographic Failures**                 | Vazamento de senhas, chaves de API ou telefones em claro na base.                                                 | Blind Indexing HMAC-SHA256 para busca exata, AES-256-GCM para dados em repouso, TLS 1.3 obrigatório em trânsito, tokens aleatórios de alta entropia (`randomBytes`).                                                                                                                                                                                                                                                                                              | `/packages/security/src/crypto.ts` e `/packages/security/src/mask.ts`            |
| **A03:2021** | **Injection**                              | Ataques XSS em campos de observação de pizza; SQLi em filtros; NoSQLi em payloads JSON.                           | `sanitizeString()` com escape de HTML e remoção de tags de script/eventos; detecção ativa de SQLi/NoSQLi; schemas estritos Zod em `@pizzaria/api-contracts`; consultas parametrizadas no Supabase. Motor de permissões blindado contra Object Injection (`Set<PermissionKey>` sem dynamic object keys).                                                                                                                                                           | `/packages/security/src/sanitize.ts` e `@pizzaria/api-contracts`                 |
| **A04:2021** | **Insecure Design**                        | Submissão duplicada no checkout gerando cobrança em duplicidade; spam de pedidos falsos.                          | **Validador de Idempotência** (`IdempotencyValidator`) com lock transacional e hash SHA-256 do payload; Rate Limiting de 10 req/min no checkout.                                                                                                                                                                                                                                                                                                                  | `/packages/security/src/idempotency.ts` e `/packages/security/src/rate-limit.ts` |
| **A05:2021** | **Security Misconfiguration**              | Headers HTTP ausentes permitindo clickjacking ou carregamento de scripts externos não autorizados.                | Middleware Next.js injetando **Strict CSP com Nonce dinâmico e compatibilidade de hidratação Next.js (`allowInlineScripts: true`)**, `X-Frame-Options: DENY`, `HSTS preload (2 anos)`, `X-Content-Type-Options: nosniff`; `connect-src` com whitelist rigorosa (Supabase, Stripe, Mercado Pago e ViaCEP); tráfego de CEP encapsulado via proxy interno BFF (`/api/cep`) blindado contra bypasses de cliente.                                                      | `/packages/security/src/headers.ts` e `/packages/security/src/middleware.ts`     |
| **A06:2021** | **Vulnerable Components**                  | Dependências NPM vulneráveis ou comprometidas.                                                                    | `pnpm audit --audit-level=high` nos workflows CI/CD; scanner Trivy no GitHub Actions; travamento estrito em `pnpm-lock.yaml`.                                                                                                                                                                                                                                                                                                                                     | `/.github/workflows/security-scan.yml` e `/package.json`                         |
| **A07:2021** | **Identification & Auth Failures**         | Ataques de força bruta no login ou reset de senha; roubo de sessão ou contaminação de papéis (admin x cliente).   | Supabase Auth com suporte a MFA; Rate Limiting de 5 req/min no endpoint de auth; isolamento rígido de cookies e storage keys por portal (`sb-client-auth-token`, `sb-tenant-auth-token`, `sb-admin-auth-token`) impedindo que logins administrativos contaminem a vitrine do cliente; senhas temporárias de alta entropia (12+ chars com símbolos); `safeEqual`.                                                                                                  | `/packages/security/src/rate-limit.ts` e `/apps/web-client/src/lib/`             |
| **A08:2021** | **Software & Data Integrity Failures**     | Adulteração de webhooks de pagamento (Stripe / Mercado Pago) ou bibliotecas externas via CDN.                     | Verificação de integridade HMAC-SHA256 com verificação timing-safe (`verifyHmacSignature`); CSP restringindo carregamento de scripts externos.                                                                                                                                                                                                                                                                                                                    | `/packages/security/src/crypto.ts` e `/packages/security/src/headers.ts`         |
| **A09:2021** | **Security Logging & Monitoring Failures** | Ações de administradores sem rastro; logs contendo dados de cartão ou senhas de usuários.                         | Tabela `audit_logs` **fisicamente imutável** (trigger aborta `UPDATE`/`DELETE`); função `maskObjectPii` que remove PII e credenciais antes de emitir logs. **Auditoria LGPD abrangente de equipe** (`USER_CREATED`, `USER_UPDATED`, `USER_STATUS_CHANGED`, `USER_PASSWORD_RESET`, `USER_PERMISSIONS_UPDATED`) com diffs e identificação de operador.                                                                                                              | `/packages/security/src/audit.ts` e `/packages/security/src/mask.ts`             |
| **A10:2021** | **Server-Side Request Forgery (SSRF)**     | Requisições arbitrárias do servidor a URLs internas da infraestrutura (ex: metadados de nuvem `169.254.169.254`). | Validação estrita de URLs permitidas para webhooks com whitelist; bloqueio de endereços IP privados/loopback nas chamadas de saída.                                                                                                                                                                                                                                                                                                                               | `/packages/security/src/headers.ts` e `@pizzaria/api-contracts`                  |

---

## 4. Mapeamento de Fluxo de Dados e Conformidade LGPD (ROPA)

Em conformidade com a **Lei Geral de Proteção de Dados Pessoais (Lei nº 13.709/2018)**, a plataforma implementa salvaguardas de **Privacy by Design** e **Privacy by Default**.

### 4.1 Enquadramento dos Agentes de Tratamento

- **Controlador dos Dados Pessoais**: A **Pizzaria contratante** (o Tenant), responsável direta pela relação de consumo, faturamento, atendimento ao cliente e entrega.
- **Operador dos Dados Pessoais**: A **Plataforma SaaS Pizzaria (White-Label)**, responsável pelo fornecimento seguro da infraestrutura técnica, hospedagem, processamento automatizado, proteção cibernética e manutenção da disponibilidade do software.

### 4.2 Diagrama do Fluxo de Dados Pessoais (PII Lifecycle)

```mermaid
sequenceDiagram
    autonumber
    actor Cliente as Consumidor Final
    participant App as Next.js Web Client (Borda)
    participant Sec as @pizzaria/security
    participant Gate as Gateway de Pagamento (PCI-DSS)
    participant DB as PostgreSQL (Supabase)
    participant KDS as Cozinha & Forno (KDS)
    participant Motoboy as Entregador / Courier

    Cliente->>App: Preenche dados de pedido (Nome, Tel, CEP, Cartão)
    App->>Gate: Tokenização direta do cartão (Sem trânsito no backend)
    Gate-->>App: Retorna payment_token
    App->>Sec: Sanitiza entrada e mascara dados sensíveis
    Sec->>Sec: Gera phone_hash via HMAC-SHA256 (Blind Index)
    Sec->>DB: Grava pedido e perfil com phone_hash e delivery_address_json
    Note over DB: Dados de cartão NUNCA são gravados no banco
    DB-->>KDS: Exibe apenas Primeiro Nome + Itens do Pedido (RLS Cozinha)
    DB-->>Motoboy: Exibe Endereço + Telefone Mascarado (RLS Courier)
    App-->>Cliente: Exibe confirmação com Mascaramento: (11) 9****-1234
```

### 4.3 Tabela ROPA - Registro das Operações de Tratamento (Art. 37 LGPD)

| Operação / Finalidade | Categorias de Dados Pessoais | Base Legal (Art. 7º LGPD) | Categorias de Titulares | Medidas de Salvaguarda | Período de Retenção | Hipótese de Descarte / Término |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Criação de Conta e Autenticação** | Nome completo, e-mail, senha criptografada (hash Argon2/Bcrypt no Supabase Auth), hash de telefone. | Execução de Contrato (Art. 7º, V) | Clientes, Atendentes, Gestores | Senhas com salting forte, e-mail mascarado em logs, rate limiting contra força bruta. | Enquanto durar a relação contratual ou conta ativa. | Exclusão a pedido do titular (Art. 18, VI) com propagação em cascata. |
| **Processamento do Pedido e Pagamento** | Nome, CPF (para emissão de NFC-e), token de pagamento gerado pelo gateway, valor total. | Execução de Contrato (Art. 7º, V) e Cumprimento de Obrigação Legal (Art. 7º, II) | Consumidores | Tokenização direta PCI-DSS (dados de cartão não tocam o banco); CPF mascarado (`***.***.789-**`) em telas públicas. | **5 anos** para dados contábeis/fiscais (Art. 173 do Código Tributário Nacional). | Anonimização irreversível após decurso do prazo prescricional fiscal. |
| **Roteirização e Entrega da Pizza** | Endereço higienizado (`delivery_address_json`), telefone para contato, instruções de entrega. | Execução de Contrato (Art. 7º, V) | Consumidores | Telefone mascarado para `(11) 9****-1234` na interface do despachante; RLS restringe visão de endereço apenas a pedidos `in_transit`. | Durante a vigência da entrega + histórico de pedidos na conta. | Descarte ou anonimização cadastral a pedido do cliente (preservando registro fiscal desidentificado). |
| **Monitoramento de Segurança e Trilha de Auditoria** | Endereço IP do requisitante, User-Agent, ID do ator, ação executada, timestamp. | Cumprimento de Obrigação Legal (Art. 7º, II - Marco Civil da Internet) e Legítimo Interesse (Art. 7º, IX) | Todos os usuários | Tabela `audit_logs` **imutável**; campos sensíveis em `details_json` mascarados via `maskObjectPii`. | **6 meses** para logs de conexão (Art. 15, Lei 12.965/2014) e até 1 ano para eventos de auditoria crítica. | Expurgo automático e seguro por rotina de ciclo de vida. |

### 4.4 Procedimento para Exercício dos Direitos dos Titulares (Art. 18 LGPD)

A plataforma disponibiliza fluxos automatizados e procedimentos administrativos para atender às requisições dos titulares em até **15 dias** (conforme Art. 19, II da LGPD):

1. **Confirmação e Acesso aos Dados (Art. 18, I e II)**: O cliente tem acesso em tempo real ao seu perfil e histórico de pedidos diretamente na aplicação `web-client`.
2. **Correção de Dados Incompletos ou Inexatos (Art. 18, III)**: Atualização direta pela interface do perfil do cliente.
3. **Anonimização, Bloqueio ou Eliminação (Art. 18, IV e VI)**:
   - Ao solicitar a eliminação, a conta no Supabase Auth é excluída (`ON DELETE CASCADE` para `profiles`).
   - Os registros da tabela `orders` utilizam `ON DELETE RESTRICT` para assegurar o cumprimento da obrigação fiscal de 5 anos (Art. 16, I da LGPD). Os dados pessoais vinculados aos pedidos históricos são anonimizados via função de pseudonimização (`pseudonymize()`), desvinculando o nome e o telefone do registro financeiro.
4. **Portabilidade dos Dados (Art. 18, V)**: Exportação estruturada dos pedidos em formato JSON/CSV via API autenticada.
5. **Canal Oficial do Encarregado de Proteção de Dados (DPO)**:
   - E-mail institucional de contato: `privacidade@pizzaria.com.br` / `dpo@pizzaria.com.br`.

---

## 5. Plano de Resposta a Incidentes de Segurança (CSIRP)

Este plano estabelece os procedimentos formais operacionais a serem executados em caso de violação de segurança, vazamento de dados, negação de serviço ou comprometimento de credenciais, em estrita conformidade com o **NIST SP 800-61 Rev. 2** e com a **Resolução CD/ANPD nº 15/2024**.

### 5.1 Comitê de Resposta a Incidentes de Segurança (CSIRT)

| Papel                                       | Responsabilidade Principal                                                                       | Agente Designado                     |
| :------------------------------------------ | :----------------------------------------------------------------------------------------------- | :----------------------------------- |
| **Incident Commander (Líder do Incidente)** | Lidera e orquestra todas as ações técnicas de contenção e tomada de decisão.                     | Tech Lead / Head de Engenharia       |
| **DevSecOps & Cloud Security Specialist**   | Conduz a análise forense, bloqueios no Cloudflare WAF, isolamento de contêineres e banco.        | Engenheiro de Segurança / DevSecOps  |
| **DPO / Encarregado de Dados**              | Avalia o impacto regulatório sob a LGPD, elabora e submete a comunicação à ANPD e aos titulares. | DPO / Assessoria Jurídica            |
| **Comunicação & Atendimento**               | Centraliza a comunicação transparente com os restaurantes parceiros e clientes finais.           | Líder de Suporte / Relações Públicas |

### 5.2 Matriz de Severidade do Incidente

```mermaid
graph TD
    classDef p1 fill:#e63946,stroke:#fff,stroke-width:2px,color:#fff;
    classDef p2 fill:#f4a261,stroke:#fff,stroke-width:2px,color:#fff;
    classDef p3 fill:#e9c46a,stroke:#fff,stroke-width:2px,color:#000;
    classDef p4 fill:#2a9d8f,stroke:#fff,stroke-width:2px,color:#fff;

    P1["P1 - Crítico (Vazamento de PII em massa, RCE, Injeção com exfiltração)<br>Tempo de Resposta: Imediato (&lt; 15 min)"]:::p1
    P2["P2 - Alto (DDoS derrubando checkout, falha parcial de RLS multi-tenant)<br>Tempo de Resposta: &lt; 1 hora"]:::p2
    P3["P3 - Médio (Burlar rate limit em leitura pública, scanner suspeito)<br>Tempo de Resposta: &lt; 4 horas"]:::p3
    P4["P4 - Baixo (Tentativas isoladas bloqueadas pelo WAF sem impacto)<br>Tempo de Resposta: &lt; 24 horas"]:::p4
```

### 5.3 Fases Operacionais de Resposta

#### Fase 1: Detecção e Notificação Inicial

- Acionamento imediato por alertas do SIEM, monitoramento de integridade do Supabase, alertas do Cloudflare WAF ou relato de usuário.
- Registro do evento no canal seguro de incidentes (`#security-incident-war-room`).

#### Fase 2: Triagem e Análise Forense

- Preservação da integridade de evidências (cópias forenses da tabela `audit_logs`, logs de borda da Cloudflare e dump de tráfego).
- Determinação da causa raiz, escopo dos dados acessados e vetor de intrusão.

#### Fase 3: Contenção

- **Contenção Imediata de Borda**:
  - Inserção de regras de bloqueio emergencial de IP/ASN ou desafio no Cloudflare WAF.
  - Ativação do modo "Under Attack" na Cloudflare caso seja ataque volumétrico.
- **Contenção de Aplicação & Identidade**:
  - Revogação imediata de tokens JWT e sessões ativas de credenciais suspeitas no Supabase Auth.
  - Se um tenant específico foi comprometido, suspender o acesso alterando `active = false` na tabela `tenants`.
  - Rotação emergencial de secrets (`SUPABASE_SERVICE_ROLE_KEY`, `PII_PEPPER_SECRET`, chaves de API).

#### Fase 4: Erradicação e Correção

- Correção definitiva da vulnerabilidade no código-fonte via Hotfix emergencial.
- Validação no pipeline CI/CD com suíte de testes de regressão de segurança (`pnpm test`, `supabase db lint`).
- Deploy assistido com validação contínua de integridade.

#### Fase 5: Recuperação

- Restauração assistida de dados a partir de backups imutáveis point-in-time (PITR) se houver adulteração.
- Validação da operação normal dos serviços em ambiente de produção com monitoramento ampliado.

#### Fase 6: Comunicação Obrigatória à ANPD e aos Titulares (Art. 48 LGPD)

> **⚠️ REQUISITO LEGAL MANDATÓRIO (Resolução CD/ANPD nº 15/2024)**:
> Havendo incidente de segurança que possa acarretar risco ou dano relevante aos titulares de dados pessoais (ex: exfiltração de dados cadastrais, vazamento de senhas, exposição de CPFs ou documentos), **a comunicação à ANPD e aos titulares deve ser realizada em até 3 (três) dias úteis**, contados a partir da ciência da ocorrência pelo controlador.

**Conteúdo Obrigatório da Comunicação à ANPD**:

1. Descrição clara da natureza dos dados pessoais afetados.
2. Informações sobre os titulares envolvidos (número estimado e perfil).
3. Indicação das medidas técnicas e de segurança utilizadas para a proteção dos dados (mencionando o uso de hashing HMAC-SHA256, mascaramento e isolamento RLS).
4. Riscos relacionados ao incidente para os titulares.
5. Motivos de eventual demora na comunicação, se for o caso.
6. Medidas tomadas ou propostas para mitigar os efeitos da violação.
7. Dados de contato do Encarregado de Dados (DPO).

#### Fase 7: Lições Aprendidas e Relatório Post-Mortem

- Realização de reunião de Post-Mortem em até 5 dias úteis após a resolução.
- Elaboração do Relatório Oficial de Incidente contendo cronologia detalhada, análise de causa raiz (5 Porquês) e plano de ação preventivo para evitar reincidência.

---

## 6. Diretrizes de Infraestrutura e Regras de Firewall (Cloudflare WAF)

A infraestrutura de borda é configurada com a Cloudflare na frente dos serviços Next.js e Supabase, formando uma barreira perimetral de alto desempenho.

### 6.1 Configurações Globais de Borda

1. **Protocolo TLS Seguro**:
   - **Mínimo**: TLS 1.2 ativado.
   - **Recomendado/Padrão**: TLS 1.3 habilitado com 0-RTT habilitado com segurança.
   - **HSTS (Strict-Transport-Security)**: `max-age=63072000; includeSubDomains; preload` configurado na borda.
   - **Automatic HTTPS Rewrites**: Ativado para eliminar tráfego em texto puro (HTTP).
2. **Proteção Anti-DDoS**:
   - Cloudflare Unmetered DDoS Protection ativado em camadas L3/L4 e L7.
3. **Proteção Anti-Bot & Captcha Amigável à Privacidade**:
   - **Cloudflare Turnstile**: Substituição integral de reCAPTCHAs tradicionais por Turnstile não invasivo, sem coleta de cookies de terceiros, atendendo aos preceitos da LGPD.

### 6.2 Regras Gerenciadas (Cloudflare Managed Rulesets)

- **Cloudflare Managed Ruleset**: Habilitado em modo `BLOCK` para regras de alta confiança (SQLi, XSS, RCE, Shellshock).
- **OWASP ModSecurity Core Ruleset (CRS)**:
  - **Paranoia Level**: Level 2 (adequado para mitigar payloads complexos de injeção mantendo baixo índice de falsos positivos).
  - **Anomaly Score Threshold**: Score `>= 25` aciona `Managed Challenge`; Score `>= 40` aciona `Block`.

### 6.3 Regras Customizadas do Firewall (WAF Custom Rules)

As expressões abaixo representam as regras de filtragem obrigatórias no painel da Cloudflare:

#### Regra 1: Proteção de Checkout e Criação de Pedidos (Anti-Card Testing e Anti-Spam)

- **Objetivo**: Proibir robôs automatizados de realizar ataques de card-testing (testagem de cartões roubados) e submissão de pedidos fantasmas.
- **Expressão de Filtro**:
  ```text
  (http.request.uri.path contains "/checkout" or http.request.uri.path contains "/api/orders")
  and (http.request.method eq "POST")
  and (
    cf.threat_score gt 10
    or cf.client.bot
    or not ip.geoip.country in {"BR"}
  )
  ```
- **Ação**: `Managed Challenge` (Desafio Turnstile invisível para bots ou tráfego de fora do Brasil).

#### Regra 2: Proteção de Endpoints de Autenticação (Anti-Credential Stuffing)

- **Objetivo**: Bloquear tentativas de força bruta contra senhas e sequestro de contas administrativas.
- **Expressão de Filtro**:
  ```text
  (http.request.uri.path contains "/api/auth" or http.request.uri.path contains "/login")
  and (http.request.method eq "POST")
  and (cf.threat_score gt 15 or cf.bot_management.score lt 30)
  ```
- **Ação**: `Managed Challenge`.

#### Regra 3: Bloqueio Imediato de Scanners e Ferramentas Maliciosas

- **Objetivo**: Eliminar tráfego automatizado de varreduras agressivas de vulnerabilidades.
- **Expressão de Filtro**:
  ```text
  http.user_agent contains "sqlmap"
  or http.user_agent contains "nikto"
  or http.user_agent contains "gobuster"
  or http.user_agent contains "burpcollaborator"
  or http.user_agent contains "masscan"
  or http.user_agent contains "nmap"
  or http.user_agent contains "wpscan"
  ```
- **Ação**: `Block`.

#### Regra 4: Sanitização de Cabeçalhos e Requisições Malformadas

- **Objetivo**: Impedir requisições HTTP inválidas, injeções em cabeçalhos e métodos não autorizados.
- **Expressão de Filtro**:
  ```text
  not http.request.method in {"GET" "POST" "PUT" "PATCH" "DELETE" "HEAD" "OPTIONS"}
  or http.request.version eq "HTTP/1.0"
  ```
- **Ação**: `Block`.

### 6.4 Regras de Rate Limiting na Borda (Edge Rate Limiting)

Para impedir exaustão de recursos antes que a requisição atinja o Node.js/Next.js:

| Rota / Endpoint              | Método HTTP |    Limite Máximo    | Janela de Tempo |         Ação após Limite          | Mitigação de Risco                            |
| :--------------------------- | :---------: | :-----------------: | :-------------: | :-------------------------------: | :-------------------------------------------- |
| `/api/orders` ou `/checkout` |   `POST`    | **10 requisições**  |    1 minuto     | `Block (HTTP 429)` por 5 minutos  | Spam de pedidos e fraude de cartão de crédito |
| `/api/auth/*` ou `/login`    |   `POST`    |  **5 requisições**  |    1 minuto     | `Block (HTTP 429)` por 15 minutos | Ataques de força bruta e credential stuffing  |
| `/api/*`                     |  Qualquer   | **60 requisições**  |    1 minuto     |        `Managed Challenge`        | Scraping de cardápio e sobrecarga de CPU      |
| Rotas públicas (`/*`)        |    `GET`    | **120 requisições** |    1 minuto     |        `Managed Challenge`        | Negação de serviço da interface web           |

---

## 7. Guia de Operações e Monitoramento Contínuo

### 7.1 Execução de Auditorias e Testes de Segurança

```bash
# 1. Executar a suíte de testes unitários do pacote de segurança
pnpm --filter @pizzaria/security test

# 2. Executar type-check estrito em todas as aplicações
pnpm type-check

# 3. Executar o linter de segurança em todo o monorepo
pnpm lint

# 4. Executar auditoria de dependências com pnpm audit
pnpm security:audit
```

### 7.2 Checklist de Liberação para Produção (Go-Live DevSecOps)

- [x] Pacote `@pizzaria/security` construído com suporte a Mascaramento LGPD, Idempotência e Sanitização.
- [x] Middlewares Next.js instalados em `apps/web-client`, `apps/web-pizzaria` e `apps/backoffice-admin`.
- [x] Content-Security-Policy estrito com injeção de Nonce por requisição ativado.
- [x] Políticas de Row Level Security (RLS) validadas e ativas em 100% das tabelas do Supabase.
- [x] Tabela `audit_logs` imutável com trigger anti-modificação ativado.
- [x] Regras de WAF da Cloudflare e Rate Limiting de borda configurados.
- [x] Procedimento de resposta a incidentes alinhado ao prazo regulatório de 3 dias úteis da ANPD.
- [x] Termos de Privacidade e canal do DPO configurados conforme LGPD Art. 18 e Art. 41.

---

> **Aprovado por**: Comitê de DevSecOps & Segurança da Informação  
> **Revisão Periódica**: Semestral ou mediante alteração na legislação/arquitetura técnica.
