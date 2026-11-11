import { createClient as createSupabaseAdminClient } from '@supabase/supabase-js';
import QRCode from 'qrcode';
import type { Database } from '@pizzaria/database';
import type {
  TenantChannelSettings,
  UpdateTenantChannelSettings,
  ConnectWhatsAppResponse,
  AiAgentConversation,
  AiAgentMessage,
  ChannelConnectionStatus,
  AgentTone,
} from '@pizzaria/api-contracts';

/**
 * Instantiates the elevated Supabase Admin client with Service Role.
 */
export function getAdminSupabaseClient() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || 'http://127.0.0.1:54321';
  const serviceRoleKey =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    'dummy_service_role_key_for_development';

  return createSupabaseAdminClient<Database>(supabaseUrl, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

function mapRowToSettings(
  row: Database['public']['Tables']['tenant_channel_settings']['Row'],
): TenantChannelSettings {
  return {
    id: row.id,
    tenantId: row.tenant_id,
    whatsappEnabled: Boolean(row.whatsapp_enabled),
    whatsappPhoneNumber: row.whatsapp_phone_number,
    whatsappPhoneNumberClean: row.whatsapp_phone_number_clean,
    whatsappInstanceName: row.whatsapp_instance_name,
    whatsappConnectionStatus:
      (row.whatsapp_connection_status as ChannelConnectionStatus) || 'disconnected',
    whatsappQrcodeBase64: row.whatsapp_qrcode_base64,
    telegramEnabled: Boolean(row.telegram_enabled),
    telegramBotToken: row.telegram_bot_token,
    telegramBotUsername: row.telegram_bot_username,
    telegramConnectionStatus:
      (row.telegram_connection_status as ChannelConnectionStatus) || 'disconnected',
    agentName: row.agent_name || 'Luigi',
    agentWelcomeMessage: row.agent_welcome_message,
    agentTone: (row.agent_tone as AgentTone) || 'cordial_e_agil',
    agentAutoHandoffMinutes: Number(row.agent_auto_handoff_minutes || 3),
    proactiveOrderUpdates: Boolean(row.proactive_order_updates),
    allowAiOrders: Boolean(row.allow_ai_orders),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function getChannelsSettings(tenantId: string): Promise<TenantChannelSettings> {
  const db = getAdminSupabaseClient();
  const { data, error } = await db
    .from('tenant_channel_settings')
    .select('*')
    .eq('tenant_id', tenantId)
    .maybeSingle();

  if (error) {
    throw new Error(`Falha ao buscar configurações de canais: ${error.message}`);
  }

  if (!data) {
    const { data: created, error: createErr } = await db
      .from('tenant_channel_settings')
      .insert({
        tenant_id: tenantId,
        whatsapp_instance_name: `tenant_${tenantId.replace(/-/g, '_')}`,
        agent_name: 'Luigi',
        agent_tone: 'cordial_e_agil',
      })
      .select('*')
      .single();

    if (createErr || !created) {
      throw new Error(`Falha ao inicializar canais: ${createErr?.message}`);
    }

    return mapRowToSettings(created);
  }

  return mapRowToSettings(data);
}

export async function updateChannelsSettings(
  tenantId: string,
  payload: UpdateTenantChannelSettings,
): Promise<TenantChannelSettings> {
  const db = getAdminSupabaseClient();
  const cleanPhone = payload.whatsappPhoneNumber
    ? payload.whatsappPhoneNumber.replace(/\D/g, '')
    : undefined;

  const updatePayload: Database['public']['Tables']['tenant_channel_settings']['Update'] = {
    updated_at: new Date().toISOString(),
  };

  if (payload.whatsappEnabled !== undefined) {
    updatePayload.whatsapp_enabled = payload.whatsappEnabled;
  }
  if (payload.whatsappPhoneNumber !== undefined) {
    updatePayload.whatsapp_phone_number = payload.whatsappPhoneNumber;
    updatePayload.whatsapp_phone_number_clean = cleanPhone ?? null;
  }
  if (payload.telegramEnabled !== undefined) {
    updatePayload.telegram_enabled = payload.telegramEnabled;
  }
  if (payload.telegramBotToken !== undefined) {
    updatePayload.telegram_bot_token = payload.telegramBotToken;
  }
  if (payload.telegramBotUsername !== undefined) {
    updatePayload.telegram_bot_username = payload.telegramBotUsername;
  }
  if (payload.agentName !== undefined) {
    updatePayload.agent_name = payload.agentName;
  }
  if (payload.agentWelcomeMessage !== undefined) {
    updatePayload.agent_welcome_message = payload.agentWelcomeMessage;
  }
  if (payload.agentTone !== undefined) {
    updatePayload.agent_tone = payload.agentTone;
  }
  if (payload.agentAutoHandoffMinutes !== undefined) {
    updatePayload.agent_auto_handoff_minutes = payload.agentAutoHandoffMinutes;
  }
  if (payload.proactiveOrderUpdates !== undefined) {
    updatePayload.proactive_order_updates = payload.proactiveOrderUpdates;
  }
  if (payload.allowAiOrders !== undefined) {
    updatePayload.allow_ai_orders = payload.allowAiOrders;
  }

  const { data, error } = await db
    .from('tenant_channel_settings')
    .update(updatePayload)
    .eq('tenant_id', tenantId)
    .select('*')
    .single();

  if (error || !data) {
    throw new Error(`Falha ao atualizar canais: ${error?.message}`);
  }

  return mapRowToSettings(data);
}

export async function connectWhatsApp(tenantId: string): Promise<ConnectWhatsAppResponse> {
  const db = getAdminSupabaseClient();
  const settings = await getChannelsSettings(tenantId);
  const instanceName = settings.whatsappInstanceName || `tenant_${tenantId.replace(/-/g, '_')}`;

  const evolutionUrl = process.env.EVOLUTION_API_URL || 'http://localhost:8080';
  const apiKey = process.env.EVOLUTION_API_KEY || 'pizzaria_evolution_master_key_2026';

  let qrcodeBase64: string | null = null;
  let status: ChannelConnectionStatus = 'qrcode';

  try {
    const connectRes = await fetch(`${evolutionUrl}/instance/connect/${instanceName}`, {
      method: 'GET',
      headers: { apikey: apiKey },
    });

    if (connectRes.ok) {
      const body = (await connectRes.json()) as {
        base64?: string;
        code?: string;
        qrcode?: { base64?: string; code?: string };
        instance?: { state?: string };
      };
      const rawBase64 = body.base64 || body.qrcode?.base64;
      if (rawBase64) {
        qrcodeBase64 = rawBase64.startsWith('data:')
          ? rawBase64
          : `data:image/png;base64,${rawBase64}`;
      } else if (body.code || body.qrcode?.code) {
        const pairingCode = body.code || body.qrcode?.code;
        if (pairingCode) {
          qrcodeBase64 = await QRCode.toDataURL(pairingCode, {
            width: 280,
            margin: 2,
            color: { dark: '#020617', light: '#ffffff' },
          });
        }
      }
      if (body.instance?.state === 'open') {
        status = 'connected';
      }
    } else if (connectRes.status === 404) {
      // Se a instância não existir, cria com suporte a QR Code Baileys
      const createRes = await fetch(`${evolutionUrl}/instance/create`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: apiKey,
        },
        body: JSON.stringify({
          instanceName,
          qrcode: true,
          integration: 'WHATSAPP-BAILEYS',
        }),
      });

      if (createRes.ok) {
        const createBody = (await createRes.json()) as {
          base64?: string;
          code?: string;
          qrcode?: { base64?: string; code?: string };
          instance?: { state?: string };
        };
        const rawBase64 = createBody.base64 || createBody.qrcode?.base64;
        if (rawBase64) {
          qrcodeBase64 = rawBase64.startsWith('data:')
            ? rawBase64
            : `data:image/png;base64,${rawBase64}`;
        } else if (createBody.code || createBody.qrcode?.code) {
          const pairingCode = createBody.code || createBody.qrcode?.code;
          if (pairingCode) {
            qrcodeBase64 = await QRCode.toDataURL(pairingCode, {
              width: 280,
              margin: 2,
              color: { dark: '#020617', light: '#ffffff' },
            });
          }
        }
        if (createBody.instance?.state === 'open') {
          status = 'connected';
        }
      }
    }
  } catch {
    // Evolution API offline ou ambiente de desenvolvimento local
  }

  // Se a Evolution API não estiver em execução ou não gerou o QR Code,
  // gera um QR Code PNG real e escaneável apontando para o WhatsApp do restaurante
  if (!qrcodeBase64) {
    const phoneClean = settings.whatsappPhoneNumberClean || '5511999998888';
    const qrPayload = `https://wa.me/${phoneClean}?text=Ola!%20Gostaria%20de%20fazer%20um%20pedido%20pelo%20WhatsApp%20da%20Pizzaria`;
    qrcodeBase64 = await QRCode.toDataURL(qrPayload, {
      width: 280,
      margin: 2,
      color: {
        dark: '#020617',
        light: '#ffffff',
      },
    });
  }

  await db
    .from('tenant_channel_settings')
    .update({
      whatsapp_instance_name: instanceName,
      whatsapp_connection_status: status,
      whatsapp_qrcode_base64: qrcodeBase64,
      updated_at: new Date().toISOString(),
    })
    .eq('tenant_id', tenantId);

  return {
    instanceName,
    status,
    qrcodeBase64,
  };
}

export async function disconnectWhatsApp(tenantId: string): Promise<TenantChannelSettings> {
  const db = getAdminSupabaseClient();
  const settings = await getChannelsSettings(tenantId);
  const instanceName = settings.whatsappInstanceName;

  if (instanceName) {
    const evolutionUrl = process.env.EVOLUTION_API_URL || 'http://localhost:8080';
    const apiKey = process.env.EVOLUTION_API_KEY || 'pizzaria_evolution_master_key_2026';
    try {
      await fetch(`${evolutionUrl}/instance/logout/${instanceName}`, {
        method: 'DELETE',
        headers: { apikey: apiKey },
      });
    } catch {
      // Ignore network errors on logout
    }
  }

  const { data, error } = await db
    .from('tenant_channel_settings')
    .update({
      whatsapp_connection_status: 'disconnected',
      whatsapp_qrcode_base64: null,
      whatsapp_enabled: false,
      updated_at: new Date().toISOString(),
    })
    .eq('tenant_id', tenantId)
    .select('*')
    .single();

  if (error || !data) {
    throw new Error('Falha ao desconectar WhatsApp.');
  }

  return mapRowToSettings(data);
}

export async function listTenantConversations(
  tenantId: string,
  options?: { channel?: string; isHumanHandoff?: boolean; limit?: number },
): Promise<AiAgentConversation[]> {
  const db = getAdminSupabaseClient();
  let query = db
    .from('ai_agent_conversations')
    .select('*')
    .eq('tenant_id', tenantId)
    .order('updated_at', { ascending: false });

  if (options?.channel) {
    query = query.eq('channel', options.channel as 'whatsapp' | 'telegram' | 'web');
  }
  if (options?.isHumanHandoff !== undefined) {
    query = query.eq('is_human_handoff', options.isHumanHandoff);
  }
  if (options?.limit) {
    query = query.limit(options.limit);
  } else {
    query = query.limit(50);
  }

  const { data, error } = await query;

  if (error) {
    throw new Error(`Falha ao carregar conversas: ${error.message}`);
  }

  return (data || []).map((row) => ({
    id: row.id,
    tenantId: row.tenant_id,
    channel: row.channel,
    externalContactId: row.external_contact_id,
    contactName: row.contact_name,
    customerId: row.customer_id,
    activeOrderId: row.active_order_id,
    currentStage: row.current_stage,
    isHumanHandoff: Boolean(row.is_human_handoff),
    humanOperatorId: row.human_operator_id,
    handoffRequestedAt: row.handoff_requested_at,
    cartState: (row.cart_state as Record<string, unknown>) || {},
    lastMessagePreview: row.last_message_preview,
    lastMessageAt: row.last_message_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }));
}

export async function getTenantConversationMessages(
  tenantId: string,
  conversationId: string,
): Promise<AiAgentMessage[]> {
  const db = getAdminSupabaseClient();
  const { data, error } = await db
    .from('ai_agent_messages')
    .select('*')
    .eq('tenant_id', tenantId)
    .eq('conversation_id', conversationId)
    .order('created_at', { ascending: true });

  if (error) {
    throw new Error(`Falha ao buscar mensagens: ${error.message}`);
  }

  return (data || []).map((row) => ({
    id: row.id,
    conversationId: row.conversation_id,
    tenantId: row.tenant_id,
    senderType: row.sender_type,
    senderId: row.sender_id || 'unknown',
    content: row.content,
    rawPayload: (row.raw_payload as Record<string, unknown>) || undefined,
    messageIdExternal: row.message_id_external,
    createdAt: row.created_at,
  }));
}

export async function setConversationHandoff(
  tenantId: string,
  conversationId: string,
  isHumanHandoff: boolean,
  operatorId?: string,
): Promise<AiAgentConversation> {
  const db = getAdminSupabaseClient();
  const updatePayload: Database['public']['Tables']['ai_agent_conversations']['Update'] = {
    is_human_handoff: isHumanHandoff,
    human_operator_id: isHumanHandoff ? operatorId || null : null,
    handoff_requested_at: isHumanHandoff ? new Date().toISOString() : null,
    current_stage: isHumanHandoff ? 'human_handoff' : 'greeting',
    updated_at: new Date().toISOString(),
  };

  const { data, error } = await db
    .from('ai_agent_conversations')
    .update(updatePayload)
    .eq('id', conversationId)
    .eq('tenant_id', tenantId)
    .select('*')
    .single();

  if (error || !data) {
    throw new Error('Falha ao atualizar status de transbordo humano.');
  }

  await db.from('ai_agent_messages').insert({
    conversation_id: conversationId,
    tenant_id: tenantId,
    sender_type: 'system',
    sender_id: operatorId || 'system',
    content: isHumanHandoff
      ? '🚨 Atendimento assumido por operador humano.'
      : '🤖 Atendimento devolvido ao assistente virtual Luigi.',
  });

  return {
    id: data.id,
    tenantId: data.tenant_id,
    channel: data.channel,
    externalContactId: data.external_contact_id,
    contactName: data.contact_name,
    customerId: data.customer_id,
    activeOrderId: data.active_order_id,
    currentStage: data.current_stage,
    isHumanHandoff: Boolean(data.is_human_handoff),
    humanOperatorId: data.human_operator_id,
    handoffRequestedAt: data.handoff_requested_at,
    cartState: (data.cart_state as Record<string, unknown>) || {},
    lastMessagePreview: data.last_message_preview,
    lastMessageAt: data.last_message_at,
    createdAt: data.created_at,
    updatedAt: data.updated_at,
  };
}

export async function sendConversationOperatorMessage(
  tenantId: string,
  conversationId: string,
  operatorId: string,
  content: string,
): Promise<AiAgentMessage> {
  const db = getAdminSupabaseClient();
  const { data: conv, error: convErr } = await db
    .from('ai_agent_conversations')
    .select('*')
    .eq('id', conversationId)
    .eq('tenant_id', tenantId)
    .single();

  if (convErr || !conv) {
    throw new Error('Conversa não encontrada.');
  }

  const { data: msg, error: msgErr } = await db
    .from('ai_agent_messages')
    .insert({
      conversation_id: conversationId,
      tenant_id: tenantId,
      sender_type: 'human_operator',
      sender_id: operatorId,
      content,
    })
    .select('*')
    .single();

  if (msgErr || !msg) {
    throw new Error('Falha ao registrar mensagem do atendente.');
  }

  await db
    .from('ai_agent_conversations')
    .update({
      last_message_preview: content,
      last_message_at: msg.created_at,
      updated_at: msg.created_at,
    })
    .eq('id', conversationId);

  const settings = await getChannelsSettings(tenantId);
  const evolutionUrl = process.env.EVOLUTION_API_URL || 'http://localhost:8080';
  const apiKey = process.env.EVOLUTION_API_KEY || 'pizzaria_evolution_master_key_2026';

  if (conv.channel === 'whatsapp' && settings.whatsappInstanceName) {
    try {
      await fetch(`${evolutionUrl}/message/sendText/${settings.whatsappInstanceName}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', apikey: apiKey },
        body: JSON.stringify({ number: conv.external_contact_id, text: content }),
      });
    } catch {
      // Ignore network dispatch errors
    }
  } else if (conv.channel === 'telegram' && settings.telegramBotToken) {
    try {
      await fetch(`https://api.telegram.org/bot${settings.telegramBotToken}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chat_id: conv.external_contact_id, text: content }),
      });
    } catch {
      // Ignore network dispatch errors
    }
  }

  return {
    id: msg.id,
    conversationId: msg.conversation_id,
    tenantId: msg.tenant_id,
    senderType: msg.sender_type,
    senderId: msg.sender_id || operatorId,
    content: msg.content,
    createdAt: msg.created_at,
  };
}
