import assert from 'node:assert/strict';
import type { TenantChannelsInfo, TenantInfo } from './types';

function buildWhatsAppUrl(channels: TenantChannelsInfo, tenantName: string): string {
  const cleanPhone =
    channels.whatsappPhoneNumberClean ||
    (channels.whatsappPhoneNumber ? channels.whatsappPhoneNumber.replace(/\D/g, '') : '');
  const message = encodeURIComponent(
    `Olá! Gostaria de consultar o cardápio e fazer um pedido na ${tenantName}.`,
  );
  return `https://wa.me/${cleanPhone}?text=${message}`;
}

function buildTelegramUrl(channels: TenantChannelsInfo): string {
  const user = channels.telegramBotUsername
    ? channels.telegramBotUsername.replace('@', '')
    : 'PizzariaLuigiBot';
  return `https://t.me/${user}`;
}

async function runChannelsTests() {
  console.info('=== Testing Web Client Channels & Omnichannel URLs ===');

  const defaultChannels: TenantChannelsInfo = {
    whatsappEnabled: true,
    whatsappPhoneNumber: '+55 (11) 99999-8888',
    whatsappPhoneNumberClean: '5511999998888',
    telegramEnabled: true,
    telegramBotUsername: 'PizzariaLuigiBot',
    agentName: 'Luigi',
    agentWelcomeMessage: 'Olá! Sou o Luigi, atendente virtual.',
    allowAiOrders: true,
  };

  const tenant: TenantInfo = {
    id: '11111111-1111-1111-1111-111111111111',
    slug: 'bella-napoli',
    businessName: 'Bella Napoli',
    primaryColor: '#FA6F29',
    secondaryColor: '#23160F',
    logoUrl: null,
    bannerUrl: null,
    deliveryFeeBase: 7.5,
    deliveryEstimatedTime: '30 - 45 min',
    pricingModel: 'highest',
    isOpen: true,
    operatingStatus: {
      isOpen: true,
      statusText: 'Aberto agora',
      todaySchedule: '18:00 às 23:30',
    },
    channels: defaultChannels,
  };

  // 1. Verify WhatsApp URL formatting
  const waUrl = buildWhatsAppUrl(tenant.channels!, tenant.businessName);
  assert.ok(waUrl.startsWith('https://wa.me/5511999998888'));
  assert.ok(waUrl.includes('Bella%20Napoli'));
  console.info('✅ 1. WhatsApp link generation passed');

  // 2. Verify Telegram URL formatting
  const tgUrl = buildTelegramUrl(tenant.channels!);
  assert.strictEqual(tgUrl, 'https://t.me/PizzariaLuigiBot');
  console.info('✅ 2. Telegram link generation passed');

  // 3. Test with custom bot with '@' prefix
  const customChannels: TenantChannelsInfo = {
    ...defaultChannels,
    telegramBotUsername: '@ForneriaBot',
    whatsappPhoneNumberClean: '5511988887777',
  };
  const customTgUrl = buildTelegramUrl(customChannels);
  assert.strictEqual(customTgUrl, 'https://t.me/ForneriaBot');

  const customWaUrl = buildWhatsAppUrl(customChannels, 'Forneria');
  assert.ok(customWaUrl.startsWith('https://wa.me/5511988887777'));
  console.info('✅ 3. Custom channel handles passed');

  console.info('🎉 All Web Client Channels unit tests completed successfully!');
}

runChannelsTests().catch((err) => {
  console.error('Test error:', err);
  process.exit(1);
});
