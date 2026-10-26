# 🛡️ Guia de Conformidade LGPD & Ciclo de Vida de Dados

> **Classificação**: Documento Técnico e Jurídico-Estratégico de Segurança da Informação  
> **Sistema**: White-Label Multi-Tenant Pizzaria Platform  
> **Legislação Aplicável**: Lei Geral de Proteção de Dados Pessoais (Lei nº 13.709/2018 - LGPD), Marco Civil da Internet (Lei nº 12.965/2014), Código de Defesa do Consumidor (Lei nº 8.078/1990) e Código Tributário Nacional (Lei nº 5.172/1966).  
> **Versão**: 1.0 (Fase 1 - Baseline de Produção)

---

## 📑 Sumário

1. [Enquadramento Legal e Agentes de Tratamento](#1-enquadramento-legal-e-agentes-de-tratamento)
2. [Princípios do Privacy by Design & Privacy by Default](#2-princípios-do-privacy-by-design--privacy-by-default)
3. [Mapeamento do Ciclo de Vida dos Dados Pessoais (Data Lifecycle)](#3-mapeamento-do-ciclo-de-vida-dos-dados-pessoais-data-lifecycle)
   - 3.1 [Fase 1: Coleta de Dados e Bases Legais](#31-fase-1-coleta-de-dados-e-bases-legais)
   - 3.2 [Fase 2: Armazenamento, Criptografia e Pseudonimização](#32-fase-2-armazenamento-criptografia-e-pseudonimização)
   - 3.3 [Fase 3: Compartilhamento e Controle de Acesso Baseado em Papéis](#33-fase-3-compartilhamento-e-controle-de-acesso-baseado-em-papéis)
   - 3.4 [Fase 4: Gestão do Consentimento e Cookies](#34-fase-4-gestão-do-consentimento-e-cookies)
   - 3.5 [Fase 5: Retenção, Descarte e o "Direito ao Esquecimento"](#35-fase-5-retenção-descarte-e-o-direito-ao-esquecimento)
4. [Tabela ROPA - Registro das Operações de Tratamento (Art. 37 LGPD)](#4-tabela-ropa---registro-das-operações-de-tratamento-art-37-lgpd)
5. [Procedimento Técnico para Atendimento aos Direitos dos Titulares (DSR)](#5-procedimento-técnico-para-atendimento-aos-direitos-dos-titulares-dsr)
6. [Plano de Notificação de Incidentes à ANPD e aos Titulares](#6-plano-de-notificação-de-incidentes-à-anpd-e-aos-titulares)

---

## 1. Enquadramento Legal e Agentes de Tratamento

Na plataforma de pizzarias white-label, a responsabilidade sob o tratamento de dados pessoais é rigorosamente delimitada entre as partes:

```mermaid
flowchart LR
    Titular["Titular dos Dados<br/>(Consumidor Final)"] -->|"Realiza pedido"| Controlador["Controlador dos Dados<br/>(Pizzaria / Tenant)"]
    Controlador -->|"Contrata infraestrutura SaaS"| Operador["Operador dos Dados<br/>(Plataforma White-Label)"]
    Operador -->|"Hospedagem & Nuvem"| Suboperadores["Suboperadores Seguros<br/>(Supabase, Stripe, Cloudflare)"]
```

- **Controlador dos Dados Pessoais**: A **Pizzaria contratante (o Tenant)**. É quem mantém o relacionamento de consumo direto com o cliente, define os preços, aceita o pedido, emite a nota fiscal do produto e realiza a entrega física da pizza.
- **Operador dos Dados Pessoais**: A **Plataforma SaaS Pizzaria (White-Label)**. Fornece a tecnologia, código, banco de dados, mecanismos de segurança, garantindo a disponibilidade e o tratamento dos dados estritamente conforme as diretrizes do Controlador e da LGPD.
- **Encarregado de Proteção de Dados (DPO)**: Canal oficial para dúvidas regulatórias, requisições de titulares e contato com a ANPD: `dpo@pizzaria.com.br` / `privacidade@pizzaria.com.br`.

---

## 2. Princípios do Privacy by Design & Privacy by Default

A arquitetura do sistema adota os sete princípios cardeais de _Privacy by Design_:

1. **Proativo e não Reativo**: As medidas de segurança são nativas ao código (CI/CD com SAST, verificação de RLS no GitHub Actions) e não adicionadas como um remendo posterior.
2. **Privacidade como Padrão (Default)**: O sistema não coleta dados desnecessários. Campos opcionais vêm desmarcados por padrão.
3. **Privacidade Incorporada ao Design**: Criptografia de ponta a ponta, isolamento multi-tenant via RLS e hashing irreversível de identificadores.
4. **Funcionalidade Total (Soma Positiva)**: Segurança e conformidade sem sacrificar a velocidade de compra do cliente ou a agilidade da cozinha.
5. **Segurança de Ponta a Ponta**: Proteção em todo o ciclo de vida da informação, desde a coleta até o descarte seguro.
6. **Visibilidade e Transparência**: Termos claros de uso, política de privacidade específica por tenant e registro imutável em `audit_logs`.
7. **Respeito pela Privacidade do Usuário**: Mecanismos automatizados e transparentes para exclusão, retificação e portabilidade de dados.

---

## 3. Mapeamento do Ciclo de Vida dos Dados Pessoais (Data Lifecycle)

O ciclo de vida dos dados pessoais percorre 5 fases contínuas e governadas:

```mermaid
graph LR
    F1["1. Coleta<br/>(Minimização & Consentimento)"] --> F2["2. Armazenamento<br/>(Criptografia & Blind Index)"]
    F2 --> F3["3. Acesso & Uso<br/>(RLS & Mascaramento de PII)"]
    F3 --> F4["4. Retenção<br/>(Prazos Regulatórios & Fiscais)"]
    F4 --> F5["5. Exclusão & Esquecimento<br/>(Anonimização Irreversível)"]
```

---

### 3.1 Fase 1: Coleta de Dados e Bases Legais

Todo dado pessoal coletado na plataforma possui uma finalidade explícita e está fundamentado em uma das hipóteses legais do Artigo 7º da LGPD:

| Dado Pessoal Coletado   | Finalidade Específica                                                  | Base Legal (Art. 7º LGPD)                                                | Necessidade              |
| :---------------------- | :--------------------------------------------------------------------- | :----------------------------------------------------------------------- | :----------------------- |
| **Nome Completo**       | Identificação do cliente e etiquetação na embalagem da pizza.          | **Execução de Contrato** (Art. 7º, V)                                    | Obrigatório              |
| **Telefone Celular**    | Contato urgente sobre o pedido e aviso do entregador na chegada.       | **Execução de Contrato** (Art. 7º, V)                                    | Obrigatório              |
| **Endereço de Entrega** | Roteirização do motoboy e cálculo do frete via CEP.                    | **Execução de Contrato** (Art. 7º, V)                                    | Obrigatório              |
| **E-mail**              | Envio de confirmação do pedido, rastreamento e recuperação de conta.   | **Execução de Contrato** (Art. 7º, V)                                    | Obrigatório              |
| **CPF (Opcional)**      | Inclusão de CPF na nota fiscal eletrônica (NFC-e) a pedido do cliente. | **Cumprimento de Obrigação Legal** (Art. 7º, II)                         | Opcional                 |
| **Dados do Cartão**     | Liquidação financeira do valor do pedido.                              | **Execução de Contrato** (Art. 7º, V)                                    | Tokenizado na Adquirente |
| **IP e Data/Hora**      | Registro de conexão de aplicações de internet.                         | **Cumprimento de Obrigação Legal** (Art. 7º, II c/c Art. 15 Marco Civil) | Obrigatório              |

> 🔒 **Regra de Ouro PCI-DSS (Redução de Escopo)**:
> Os números de cartão de crédito, datas de validade e códigos CVV **NUNCA** trafegam nem são armazenados na infraestrutura do SaaS ou no banco Supabase. O formulário utiliza o componente seguro da adquirente (Stripe Elements / iFrame PCI), retornando apenas um `payment_token` efêmero.

---

### 3.2 Fase 2: Armazenamento, Criptografia e Pseudonimização

Para proteger os dados em repouso e em trânsito contra exfiltrações e acessos indevidos:

1. **Criptografia em Trânsito**: Todas as conexões utilizam TLS 1.3 obrigatório com cipher suites modernos e cabeçalho `Strict-Transport-Security` (HSTS de 2 anos).
2. **Criptografia em Repouso**: Dados persistidos no disco do PostgreSQL utilizam criptografia nativa AES-256 no storage gerenciado.
3. **Blind Indexing (HMAC-SHA256)**:
   - Para permitir a busca de usuários por telefone ou CNPJ de pizzarias sem expor os dados em texto claro nos índices do banco de dados, utiliza-se a técnica de **Blind Indexing** (`phone_hash` e `cnpj_hash`).
   - O hash é calculado através da função criptográfica:
     $$\text{phone\_hash} = \text{HMAC-SHA256}(\text{telefone}, \text{PII\_PEPPER\_SECRET})$$
   - Isso impede que um atacante que obtenha um dump do banco consiga decodificar os números por força bruta sem a chave secreta (`PII_PEPPER_SECRET`).
4. **Mascaramento Dinâmico de PII (Data Masking)**:
   - O pacote `@pizzaria/security` implementa funções de mascaramento aplicadas nas camadas de apresentação e logs:
     - Telefone: `(11) 98765-4321` $\rightarrow$ `(11) 9****-4321` (`maskPhone`)
     - E-mail: `cliente.silva@gmail.com` $\rightarrow$ `c***a@gmail.com` (`maskEmail`)
     - CPF: `123.456.789-00` $\rightarrow$ `***.456.789-**` (`maskCpf`)
     - Logs de Erro / SIEM: A função `maskObjectPii()` varre recursivamente qualquer payload JSON antes do logging, substituindo senhas, tokens e dados sensíveis por `[REDACTED]`.

---

### 3.3 Fase 3: Compartilhamento e Controle de Acesso Baseado em Papéis

O acesso aos dados do consumidor é estritamente segregado de acordo com a função operacional (**Princípio do Privilégio Mínimo - PoLP**):

```mermaid
graph TD
    ConsumidorData["Dados do Consumidor<br/>(Nome, Telefone, Endereço, Itens)"]

    subgraph KDS_Cozinha ["Cozinha / Pizzaiolo (KDS)"]
        ViewKDS["Visualiza apenas:<br/>- Primeiro Nome (ex: João)<br/>- Itens da Pizza e Sabores<br/>- Observações de Preparo"]
    end

    subgraph Courier_Despacho ["Entregador / Motoboy"]
        ViewCourier["Visualiza apenas:<br/>- Endereço da entrega<br/>- Telefone com mascaramento<br/>- Instrução de campainha/bloco"]
    end

    subgraph Caixa_Atendente ["Caixa / Atendente"]
        ViewCaixa["Visualiza:<br/>- Histórico do pedido<br/>- Forma de pagamento e troco<br/>- Status da entrega"]
    end

    ConsumidorData -->|Filtro RLS Cozinha| ViewKDS
    ConsumidorData -->|Filtro RLS Courier| ViewCourier
    ConsumidorData -->|Filtro RLS Atendente| ViewCaixa
```

- **Isolamento entre Tenants**: O PostgreSQL RLS impede matematicamente que o atendente ou motoboy da Pizzaria "A" visualize dados de clientes ou pedidos da Pizzaria "B".
- **Vedação de Venda de Dados**: A plataforma não comercializa, não compartilha com bureaus de crédito e não monetiza listas de clientes de nenhuma pizzaria parceira.

#### 3.3.1 Matriz RBAC Granular, Bloqueio Imediato e Governança de Equipe

Em cumprimento rigoroso ao **Princípio do Privilégio Mínimo (PoLP)** e às exigências de segurança da informação da LGPD:

1. **Matriz RBAC Granular (34 Permissões em 11 Domínios)**:
   - O acesso dos colaboradores aos dados de clientes, pedidos e operações financeiras não é genérico: cada função possui uma matriz padrão e permite customizações individuais granulares de concessão (`+`) e revogação (`-`).
   - Módulos críticos como a Base de Clientes & CRM possuem permissões segregadas para visualização (`customers.view`), criação (`customers.create`), edição (`customers.edit`) e exportação de relatórios com dados pessoais (`customers.export_lgpd`).
2. **Revogação Instantânea de Acesso via Middleware (`is_active`)**:
   - Em caso de desligamento de colaborador, o gestor inativa a conta (`is_active = false`).
   - O middleware de autenticação (`apps/web-pizzaria/src/middleware.ts`) verifica a flag `is_active` em todas as requisições autenticadas para rotas operacionais. Se inativo, a sessão é encerrada sumariamente, os cookies são destruídos e o usuário é redirecionado para `/login?error=account_deactivated`, impedindo o uso residual de tokens JWT até sua expiração.
3. **Prevenção a Injeção de Propriedades de Objeto (`security/detect-object-injection`)**:
   - O motor de permissões (`permissions.ts`) foi construído com estrita observância à regra de segurança do `GEMINI.md` contra Object Injection Sinks. A resolução de permissões opera via `Set<PermissionKey>` imutável com verificação $O(1)$ (`userPermissions.has(permission)`) e switches exaustivos, eliminando o risco de vetores de exploração via chaves computadas dinamicamente.
4. **Trilha de Auditoria LGPD de Equipe (`public.audit_logs`)**:
   - Todas as operações relativas ao ciclo de vida e privilégios dos colaboradores são registradas em logs imutáveis append-only:
     - `USER_CREATED`: Provisionamento de novo colaborador em `auth.users` e `public.profiles`.
     - `USER_UPDATED`: Edição cadastral (nome, telefone corporativo, cargo).
     - `USER_STATUS_CHANGED`: Bloqueio imediato (`is_active = false`) ou reativação da conta.
     - `USER_PASSWORD_RESET`: Redefinição administrativa de credenciais e geração de senha temporária.
     - `USER_PERMISSIONS_UPDATED`: Ajuste granular de concessões (+) ou revogações (-) de permissões e restauração para padrão do cargo.

---

### 3.4 Fase 4: Gestão do Consentimento e Cookies

O storefront `web-client` implementa banner de cookies compatível com as diretrizes da ANPD:

1. **Cookies Estritamente Necessários**:
   - Sessão de autenticação Supabase com segregação estrita por portal (`sb-client-auth-token` no web-client, `sb-tenant-auth-token` no web-pizzaria, `sb-admin-auth-token` no backoffice-admin).
   - Token de proteção CSRF e Nonce de segurança da requisição.
   - Identificador efêmero de carrinho de compras particionado por tenant (`pizzaria_cart_storage`).
   - _Base Legal_: Legítimo Interesse e Execução de Contrato (dispensa opt-in formal, mas com transparência na política).
2. **Cookies Analíticos e de Marketing**:
   - Google Analytics 4, Meta Pixel ou ferramentas de medição de conversão configuradas opcionalmente pelo restaurante.
   - _Regra_: Permanecem **bloqueados por padrão** até que o consumidor clique explicitamente em "Aceitar Todos" ou configure suas preferências no banner.
3. **Registro Auditável de Consentimento**:
   - Cada aceite é registrado com carimbo de data/hora, endereço IP mascarado e a versão dos termos aceitos.
4. **Segregação de Perfis e Endereços Locais por Estabelecimento**:
   - Dados de identificação (Nome, Telefone/WhatsApp, E-mail) e endereço completo de entrega (`cep`, rua, número, bairro, complemento e ponto de referência) são gravados no armazenamento local do navegador sob chaves isoladas por tenant (`pizzaria_customer_profile_${tenantSlug}`).
   - Isso permite que o consumidor efetue compras recorrentes na mesma pizzaria com auto-preenchimento instantâneo (sem redigitação), ao mesmo tempo em que garante que nenhum dado residencial fornecido ao Estabelecimento "A" seja compartilhado com o Estabelecimento "B" (Princípios de Finalidade, Adequação e Limitação do Tratamento - Art. 6º, I e II da LGPD).

---

### 3.5 Fase 5: Retenção, Descarte e o "Direito ao Esquecimento"

#### Prazos de Retenção Regulamentares (Data Retention Schedule):

| Categoria do Dado                                  | Período de Retenção         | Fundamento Legal                                   | Destinação Final                             |
| :------------------------------------------------- | :-------------------------- | :------------------------------------------------- | :------------------------------------------- |
| **Sessões e Carrinhos Abandonados**                | 30 dias                     | Legítimo Interesse (Art. 7º, IX)                   | Expurgo automático do Redis/Cache.           |
| **Logs de Conexão IP / Port**                      | 6 meses                     | Artigo 15 da Lei nº 12.965/2014 (Marco Civil)      | Eliminação segura e permanente.              |
| **Logs de Auditoria Imutáveis (`audit_logs`)**     | 12 meses                    | Artigo 16, II da LGPD c/c Marco Civil              | Arquivamento a frio para defesa jurídica.    |
| **Dados Cadastrais do Usuário (`profiles`)**       | Durante a vigência da conta | Execução de Contrato (Art. 7º, V)                  | Eliminação sob demanda do titular.           |
| **Dados Fiscais e Histórico de Vendas (`orders`)** | **5 anos**                  | **Artigo 173 do Código Tributário Nacional (CTN)** | **Anonimização Irreversível** (veja abaixo). |

---

#### O Protocolo Técnico de "Direito ao Esquecimento" (Art. 18, VI da LGPD):

Quando um cliente consumidor formaliza a requisição de eliminação de seus dados pessoais, surge um aparente conflito de normas:

$$\text{Direito do Titular à Exclusão (LGPD Art. 18, VI)} \quad \longleftrightarrow \quad \text{Dever de Guarda Fiscal de 5 Anos (CTN Art. 173)}$$

A plataforma resolve esse conflito através do procedimento de **Anonimização Irreversível com Desidentificação Cadastral**:

```mermaid
sequenceDiagram
    autonumber
    actor Cliente as Titular dos Dados (Consumidor)
    participant Web as Painel Web do Cliente
    participant API as Endpoint /api/v1/user/delete-account
    participant Auth as Supabase Auth (auth.users)
    participant DB as PostgreSQL 15 (Supabase)
    participant Audit as public.audit_logs

    Cliente->>Web: Clica em "Excluir Minha Conta e Dados Pessoais"
    Web->>API: POST /api/v1/user/delete-account (autenticado)
    API->>API: Valida senha e solicita confirmação de segurança

    rect rgb(240, 248, 255)
    Note over API,DB: Etapa 1: Exclusão Cadastral Completa
    API->>Auth: supabase.auth.admin.deleteUser(user_id)
    Auth->>DB: Dispara ON DELETE CASCADE em public.profiles
    DB-->>DB: Exclui perfil, nome, telefone, e-mail e hash do cliente
    end

    rect rgb(255, 245, 238)
    Note over API,DB: Etapa 2: Higienização e Anonimização Fiscal em public.orders
    API->>DB: Executa rotina de anonimização nos pedidos históricos:
    DB->>DB: 1. UPDATE public.orders SET customer_profile_id = '00000000-0000-0000-0000-000000000000'
    DB->>DB: 2. UPDATE public.orders SET delivery_address_json = jsonb_build_object(<br/>  'zipCode', delivery_address_json->>'zipCode',<br/>  'city', delivery_address_json->>'city',<br/>  'state', delivery_address_json->>'state'<br/>)
    Note over DB: Remove rua, número, complemento e ponto de referência.<br/>Preserva apenas CEP/Cidade para fins fiscais e estatísticos.
    end

    API->>Audit: Registra evento 'USER_ACCOUNT_ANONYMIZED' com ID pseudonimizado
    API-->>Web: Confirmação de exclusão com comprovante de atendimento
    Web-->>Cliente: Conta excluída e sessão encerrada com sucesso!
```

---

## 4. Tabela ROPA - Registro das Operações de Tratamento (Art. 37 LGPD)

Em cumprimento ao Artigo 37 da LGPD, a tabela abaixo formaliza o **Registro das Operações de Tratamento de Dados Pessoais (ROPA)** mantido pelo Operador:

| Processo de Negócio                          | Categorias de Dados Pessoais                                                                 | Categoria de Titulares    | Finalidade Legítima                                                                            | Base Legal                                             | Compartilhamento                                         | Medidas de Segurança                                                                                                                             |
| :------------------------------------------- | :------------------------------------------------------------------------------------------- | :------------------------ | :--------------------------------------------------------------------------------------------- | :----------------------------------------------------- | :------------------------------------------------------- | :----------------------------------------------------------------------------------------------------------------------------------------------- |
| **Cadastro e Autenticação de Clientes**      | Nome, e-mail, senha criptografada (Argon2id/Bcrypt), telefone celular.                       | Consumidores              | Criação de perfil para pedidos rápidos e acesso a histórico.                                   | Execução de Contrato (Art. 7º, V)                      | Provedor de Autenticação Supabase Auth.                  | Hashing com salting de senhas, Blind Indexing de telefone, Rate limiting contra força bruta.                                                     |
| **Processamento e Checkout de Pedidos**      | Nome, itens da pizza, endereço completo, valor total, token de pagamento.                    | Consumidores              | Montagem, faturamento, produção na cozinha e entrega do pedido.                                | Execução de Contrato (Art. 7º, V)                      | Gateway de Pagamento (Stripe/Pix) e Cozinha da Pizzaria. | RLS Zero-Trust isolando por restaurante, Idempotência transacional, sanitização de inputs.                                                       |
| **Emissão de Documento Fiscal (NFC-e)**      | Nome completo, CPF, valor total da compra e discriminação dos itens.                         | Consumidores              | Emissão da nota fiscal de consumidor eletrônica.                                               | Obrigação Legal (Art. 7º, II c/c CTN)                  | Secretaria da Fazenda Estadual (SEFAZ).                  | Mascaramento de CPF em telas públicas, criptografia em trânsito TLS 1.3.                                                                         |
| **Expedição e Entrega em Domicílio**         | Endereço higienizado, instruções de entrega, telefone para contato no local.                 | Consumidores              | Roteirização e entrega física da pizza pelo motoboy.                                           | Execução de Contrato (Art. 7º, V)                      | Entregador parceiro da pizzaria.                         | RLS restringindo endereço apenas para pedidos em trânsito; telefone mascarado na interface.                                                      |
| **Gestão de Equipe & RBAC Granular**         | Nome, e-mail corporativo, telefone, cargo, status ativo (`is_active`), matriz de permissões. | Colaboradores da Pizzaria | Provisionamento de colaboradores, governança de credenciais e controle de privilégios mínimos. | Execução de Contrato (Art. 7º, V) e Legítimo Interesse | Provedor Supabase Auth.                                  | Revogação imediata via middleware (`is_active`), RBAC granular (34 permissões), auditoria imutável (`audit_logs`), prevenção a Object Injection. |
| **Trilha de Auditoria e Prevenção à Fraude** | Endereço IP, User-Agent, ID do usuário autenticado, carimbo temporal.                        | Todos os usuários         | Rastreabilidade forense de incidentes e detecção de ataques.                                   | Obrigação Legal (Marco Civil) e Legítimo Interesse     | Equipe interna de DevSecOps e DPO.                       | Tabela `audit_logs` **fisicamente imutável**; triggers que abortam `UPDATE` e `DELETE`.                                                          |

---

## 5. Procedimento Técnico para Atendimento aos Direitos dos Titulares (DSR)

A plataforma disponibiliza mecanismos para atender às requisições dos titulares dentro do prazo regulamentar da LGPD (**até 15 dias corridos** conforme Art. 19, II):

| Direito do Titular             |   Artigo LGPD    | Mecanismo de Atendimento Técnico                                                                                                                        |      Prazo       |
| :----------------------------- | :--------------: | :------------------------------------------------------------------------------------------------------------------------------------------------------ | :--------------: |
| **Confirmação e Acesso**       | Art. 18, I e II  | O titular visualiza todos os seus dados cadastrais e pedidos na tela "Minha Conta" do `web-client`.                                                     |     Imediato     |
| **Correção de Dados**          |   Art. 18, III   | O cliente edita diretamente seu nome e telefone no formulário de perfil com validação Zod.                                                              |     Imediato     |
| **Anonimização / Eliminação**  | Art. 18, IV e VI | Botão automatizado de exclusão com cascata em `auth.users` e anonimização contábil em `orders`.                                                         | Em até 48h úteis |
| **Portabilidade dos Dados**    |    Art. 18, V    | Endpoint seguro `GET /api/v1/user/export-data` que gera arquivo estruturado em formato `JSON` contendo todos os dados do perfil e histórico de compras. |    Em até 72h    |
| **Revogação do Consentimento** |   Art. 18, IX    | Central de preferências de privacidade no rodapé da página para revogar cookies analíticos a qualquer momento.                                          |     Imediato     |

---

## 6. Plano de Notificação de Incidentes à ANPD e aos Titulares

Em estrita observância ao **Artigo 48 da LGPD** e à **Resolução CD/ANPD nº 15/2024**:

> ⚠️ **PRAZO REGULATÓRIO MANDATÓRIO**:
> Havendo incidente de segurança que possa acarretar risco ou dano relevante aos titulares de dados pessoais (ex: exfiltração não autorizada de dados cadastrais, acesso indevido à base de clientes), **a comunicação à ANPD e aos titulares afetados deve ser realizada em até 3 (três) dias úteis**, contados a partir da ciência inequívoca da ocorrência.

### Conteúdo Mínimo do Comunicado Oficial à ANPD:

1. Identificação do Controlador (Pizzaria) e do Operador (Plataforma White-Label).
2. Descrição detalhada da natureza dos dados afetados (ex: nomes e endereços de entrega).
3. Número total estimado de titulares atingidos.
4. Indicação das salvaguardas técnicas utilizadas (destacando que senhas e dados de cartão estavam protegidos e fora de alcance).
5. Riscos potenciais para os titulares (ex: tentativas de phishing por e-mail).
6. Medidas técnicas tomadas para conter e erradicar o incidente (bloqueio de IPs no Cloudflare WAF, rotação emergencial de secrets e correção de código).
7. Contato do Encarregado de Proteção de Dados (DPO) responsável.
