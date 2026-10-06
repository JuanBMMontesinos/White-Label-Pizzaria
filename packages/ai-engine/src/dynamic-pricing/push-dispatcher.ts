import type { PushCampaignPayload, FlashSalePromotion } from './types.js';

export interface DispatchPushNotificationResult {
  campaignId: string;
  dispatchedAt: string;
  targetRadiusKm: number;
  devicesTargetedEstimate: number;
  title: string;
  body: string;
  channelId: string;
  payload: PushCampaignPayload;
}

/**
 * Builds and prepares the push notification dispatch record for nearby customers within 3km.
 *
 * @param promotion Active or proposed flash sale promotion
 * @param options Target radius or simulation parameters
 */
export function prepareFlashSalePushCampaign(
  promotion: FlashSalePromotion,
  options?: { estimatedNearbyDevices?: number },
): DispatchPushNotificationResult {
  return {
    campaignId: promotion.id,
    dispatchedAt: new Date().toISOString(),
    targetRadiusKm: promotion.targetRadiusKm,
    devicesTargetedEstimate: options?.estimatedNearbyDevices ?? 142,
    title: promotion.pushNotification.title,
    body: promotion.pushNotification.body,
    channelId: promotion.pushNotification.channelId,
    payload: promotion.pushNotification,
  };
}
