import { WhatsAppNotificationConfig, WhatsAppNotificationResult } from './types.js';

/**
 * Envia notificação executiva formatada para o WhatsApp do dono da pizzaria via Webhook.
 * Suporta provedores comuns (Evolution API, Z-API, Baileys, Twilio, Chatwoot ou Webhooks HTTP genéricos).
 */
export async function sendWhatsAppNotification(
  message: string,
  config: WhatsAppNotificationConfig,
): Promise<WhatsAppNotificationResult> {
  const sentAt = new Date().toISOString();
  const preview = message.slice(0, 160) + (message.length > 160 ? '...' : '');

  if (!config.webhookUrl) {
    return {
      success: false,
      messagePreview: preview,
      destinationPhone: config.phoneNumber,
      error: 'URL do Webhook de WhatsApp não configurada.',
      sentAt,
    };
  }

  const payload = {
    number: config.phoneNumber || '',
    phone: config.phoneNumber || '',
    message,
    text: message,
    body: message,
    timestamp: Date.now(),
    source: 'pizzaria_ai_engine_stock_prediction',
  };

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(config.customHeaders || {}),
  };

  if (config.apiToken) {
    headers['apikey'] = config.apiToken;
    headers['Authorization'] = `Bearer ${config.apiToken}`;
  }

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 8000); // 8 segundos de timeout

    const response = await fetch(config.webhookUrl, {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
      signal: controller.signal,
    });

    clearTimeout(timeoutId);

    if (!response.ok) {
      const errorText = await response.text().catch(() => '');
      return {
        success: false,
        statusCode: response.status,
        destinationPhone: config.phoneNumber,
        messagePreview: preview,
        payloadSent: payload,
        error: `Webhook retornou status HTTP ${response.status}: ${errorText.slice(0, 200)}`,
        sentAt,
      };
    }

    return {
      success: true,
      statusCode: response.status,
      destinationPhone: config.phoneNumber,
      messagePreview: preview,
      payloadSent: payload,
      sentAt,
    };
  } catch (err) {
    return {
      success: false,
      destinationPhone: config.phoneNumber,
      messagePreview: preview,
      payloadSent: payload,
      error: `Falha de rede ou timeout ao disparar webhook: ${(err as Error).message}`,
      sentAt,
    };
  }
}
