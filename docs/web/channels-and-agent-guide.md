# Manual de Operação de Canais de Atendimento & Transbordo Humano

> **Status:** Concluído e Validado em Produção  
> **Versão:** 4.0 (Fase 4 - Gestão Multi-Tenant de Canais, Live Chat & Transbordo)  
> **Framework:** Next.js 15 (App Router), React 18, TypeScript 5, Tailwind CSS, Web Audio API

---

## 📱 1. Visão Geral do Módulo de Canais (`/canais`)

O módulo **Canais & Atendente IA** consolida o atendimento multicanal da pizzaria parceira diretamente no portal do restaurante (`apps/web-pizzaria`). Cada pizzaria possui canais isolados (WhatsApp com Evolution API v2 e Telegram com Bot dedicado), garantindo total privacidade, identidade visual e independência operacional.

```mermaid
graph TD
    subgraph Clientes ["Canais de Entrada do Cliente"]
        WA["WhatsApp (Evolution API v2)"]
        TG["Telegram (Bot Dedicado)"]
    end

    subgraph Agente ["Motor Agêntico Autônomo"]
        Luigi["Agente IA 'Luigi'<br>• LangGraph StateGraph<br>• RAG Semântico Cardápio & FAQs<br>• Submissão de Pedidos (KDS)"]
    end

    subgraph Painel ["Portal do Restaurante (apps/web-pizzaria /canais)"]
        Cards["ChannelConnectionCards<br>• Conexão QR Code WhatsApp<br>• Token Bot Telegram<br>• Persona & Tom de Voz"]
        LiveChat["LiveChatPanel<br>• Lista de Conversas em Tempo Real<br>• Alerta Sonoro Web Audio API<br>• Transbordo Humano Instantâneo<br>• Envio Manual de Mensagens"]
    end

    WA <--> Luigi
    TG <--> Luigi
    Luigi -- "Transbordo (waiting_human)" --> LiveChat
    LiveChat -- "Assumir (human_active)" --> WA
    LiveChat -- "Assumir (human_active)" --> TG
```

---

## 🛠️ 2. Conexão e Configuração de Canais

O componente `ChannelConnectionCards` permite aos administradores e atendentes configurar e monitorar a saúde dos canais de comunicação da pizzaria.

### 2.1 WhatsApp (Evolution API v2)

- **Instância Dedicada por Tenant:** Cada estabelecimento tem uma instância isolada nomeada `pizzaria_<tenant-slug>`.
- **Conexão via QR Code:** O operador clica em **"Conectar / Gerar QR Code"**, que aciona a Evolution API (ou biblioteca de renderização com matriz PNG scannable de contingência) gerando um QR Code Base64 padronizado em formato `data:image/png;base64,...`. O card possui sincronização reativa, auto-refresh periódico de 20s durante o pareamento e decodificador resiliente de URIs.
- **Desconexão Segura:** O botão **"Desconectar"** executa logout da sessão na Evolution API e marca a instância como desconectada.
- **Webhook de Eventos:** Eventos de conexão (`CONNECTION_UPDATE`, `QRCODE_UPDATED`) atualizam o status automaticamente no banco `tenant_channel_settings`.

### 2.2 Telegram Bot

- **Bot Token Próprio:** A pizzaria cria seu bot via `@BotFather` no Telegram e insere o token no campo correspondente.
- **Ativação e Webhook:** Ao salvar, o webhook do Telegram é registrado na rota `/api/v1/channels/telegram/webhook/:tenantId`.
- **Status do Bot:** Permite pausar ou reativar o bot instantaneamente através de interruptor (toggle).

### 2.3 Personalização do Agente Luigi

- **Nome do Robô:** Permite customizar o nome (ex.: "Luigi", "Bella", "Chef Mario").
- **Tom de Voz:**
  - `cordial_e_agil`: Rápido, acolhedor e focado em converter o pedido.
  - `descontraido`: Informal, alegre e entusiasmado.
  - `formal`: Clássico, polido e respeitoso.
- **Mensagem de Boas-Vindas:** Mensagem padrão de saudação personalizada para clientes que iniciam conversa.
- **Tempo Limite para Transbordo Automático:** Tempo em minutos de inatividade antes de direcionar a conversa para um atendente humano.
- **Permitir Pedidos por IA:** Habilita ou desabilita se o agente tem autorização para criar pedidos diretamente no banco/KDS.

---

## 💬 3. Painel de Live Chat & Transbordo Humano (`LiveChatPanel`)

O painel de chat ao vivo permite que atendentes monitorem todas as conversas em andamento e intervenham quando o cliente precisar de atendimento humano.

### 3.1 Lista de Conversas e Filtros

- **Filtro por Canal:** Todas, WhatsApp ou Telegram.
- **Filtro por Status de Transbordo:**
  - `Todos`: Todas as conversas registradas.
  - `waiting_human` (Aguardando Atendente): Clientes que solicitaram falar com um atendente ou tiveram dúvidas complexas. Destacado em **âmbar/amarelo pulsante**.
  - `human_active` (Atendimento Humano): Conversas onde um operador humano já assumiu o controle. Destacado em **verde**.
  - `bot` (Robô Atendendo): Conversas gerenciadas autonomamente pelo agente IA.

### 3.2 Alerta Sonoro de Transbordo (Zero-Latency Web Audio API)

Quando um cliente entra no status `waiting_human`, o painel emite automaticamente um sinal sonoro de dois tons (_chime_ suave em 587.33 Hz e 880.00 Hz) sintetizado via `AudioContext` nativo do navegador, sem dependência de arquivos externos ou problemas de carregamento de áudio.

### 3.3 Ações de Transbordo

- **Assumir Atendimento:** Transiciona o status da conversa de `waiting_human` ou `bot` para `human_active`. A partir desse momento, as respostas automáticas do agente IA são pausadas para esse cliente.
- **Devolver para o Robô:** Retorna a conversa para o status `bot`, permitindo que o agente Luigi volte a responder perguntas sobre o cardápio e status de pedidos.
- **Encerrar Conversa:** Marca a conversa como `resolved`.

### 3.4 Envio de Mensagens Manuais

- O atendente digita no campo de texto inferior e clica em **"Enviar"** ou pressiona <kbd>Enter</kbd>.
- A mensagem é despachada para o canal de origem do cliente (WhatsApp ou Telegram) e gravada na tabela `ai_agent_messages` com `role = 'operator'` e o ID do atendente autenticado.

---

## 🔒 4. Controle de Acesso e Permissões (RBAC)

O acesso à rota `/canais` é protegido pelas seguintes permissões no catálogo do sistema:

| Permissão                    | Chave Técnica     | Cargos Padrão com Acesso    | Finalidade                                                                                         |
| :--------------------------- | :---------------- | :-------------------------- | :------------------------------------------------------------------------------------------------- |
| **Visualizar Canais & Chat** | `channels.view`   | `tenant_admin`, `attendant` | Permite visualizar a tela `/canais`, ler conversas e mensagens.                                    |
| **Gerenciar Conexões e IA**  | `channels.manage` | `tenant_admin`, `attendant` | Permite conectar/desconectar WhatsApp, alterar configurações do agente e enviar mensagens manuais. |

---

## 🧪 5. Validação e Testes Automatizados

O módulo possui testes unitários e de integração cobrindo:

1. `apps/backend-api/tests/unit/channels.test.ts`: Validação de serviços de canais, mapeamento de configurações, listagem de conversas e transbordo.
2. `apps/web-pizzaria/src/lib/channels-service.test.ts`: Verificação dos métodos de comunicação com Supabase e Evolution API.
3. `apps/web-pizzaria/src/lib/rbac.test.ts`: Validação de acesso à rota `/canais` e consistência do catálogo de 36 permissões.
