import type { IPaymentGateway } from './payment-gateway.interface.js';
import type { PaymentGatewayType, TenantPaymentConfig } from '../domain/payment-types.js';
import { MercadoPagoGateway } from './mercadopago.gateway.js';
import { StripeGateway } from './stripe.gateway.js';
import { OfflinePaymentGateway } from './offline.gateway.js';
import { BadRequestError } from '../../../lib/errors.js';

export class PaymentGatewayFactory {
  private static mercadoPagoInstance = new MercadoPagoGateway();
  private static stripeInstance = new StripeGateway();
  private static offlineInstance = new OfflinePaymentGateway();

  public static getGateway(gatewayType: PaymentGatewayType): IPaymentGateway {
    switch (gatewayType) {
      case 'mercadopago':
        return this.mercadoPagoInstance;
      case 'stripe':
        return this.stripeInstance;
      case 'offline':
        return this.offlineInstance;
      default:
        throw new BadRequestError(
          `Gateway de pagamento '${gatewayType}' não é suportado pelo sistema.`,
          'UNSUPPORTED_PAYMENT_GATEWAY',
        );
    }
  }

  /**
   * Resolves gateway based on payment method and tenant configuration
   */
  public static resolveForMethod(
    paymentMethod: 'pix' | 'credit_card' | 'debit_card' | 'cash',
    tenantConfig: TenantPaymentConfig,
    requestedGateway?: PaymentGatewayType,
  ): IPaymentGateway {
    if (paymentMethod === 'cash') {
      return this.offlineInstance;
    }

    if (requestedGateway) {
      return this.getGateway(requestedGateway);
    }

    // Default: tenant preferred gateway or Mercado Pago (Priority in Brazil)
    const preferred = tenantConfig.paymentGatewayPreferred || 'mercadopago';
    return this.getGateway(preferred);
  }
}
