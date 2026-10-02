import type { TenantPaymentConfig, SplitBreakdown } from './payment-types.js';
import { BadRequestError } from '../../../lib/errors.js';

export class FeeCalculator {
  /**
   * Calculates the automatic split deduction between the SaaS Platform and the Tenant Restaurant.
   *
   * Formas de Cobrança da Plataforma:
   * 1. 'fixed': Taxa fixa por transação (ex: R$ 0,75 por pedido concluído).
   * 2. 'percentage': Taxa percentual sobre o volume bruto (ex: 2.0% do valor do pedido).
   * 3. 'hybrid': Combinação de valor fixo + percentual (ex: R$ 0,50 + 1.5%).
   * 4. 'deferred_invoice': Para pagamentos na entrega (dinheiro / maquininha POS presencial),
   *    onde não há split bancário instantâneo, gerando uma fatura a pagar posterior do SaaS.
   */
  public static calculateSplit(params: {
    totalAmount: number;
    tenantConfig: TenantPaymentConfig;
    isOffline?: boolean;
  }): SplitBreakdown {
    const { totalAmount, tenantConfig, isOffline = false } = params;

    if (totalAmount < 0) {
      throw new BadRequestError(
        'O valor total do pedido não pode ser negativo para cálculo de split.',
        'INVALID_PAYMENT_AMOUNT',
      );
    }

    const { saasFeeType = 'fixed', saasFeeFixed = 0.75, saasFeePercent = 0.02 } = tenantConfig;

    let saasFee = 0;
    const splitType = isOffline ? 'deferred_invoice' : saasFeeType;

    switch (saasFeeType) {
      case 'fixed':
        saasFee = Number(saasFeeFixed);
        break;

      case 'percentage':
        saasFee = Math.round(totalAmount * Number(saasFeePercent) * 100) / 100;
        break;

      case 'hybrid':
        saasFee =
          Math.round((Number(saasFeeFixed) + totalAmount * Number(saasFeePercent)) * 100) / 100;
        break;

      default:
        saasFee = Number(saasFeeFixed);
        break;
    }

    // A taxa do SaaS não pode ultrapassar o valor total do pedido
    const finalSaasFee = Math.min(saasFee, totalAmount);
    const finalNetMerchant = Math.max(0, Math.round((totalAmount - finalSaasFee) * 100) / 100);

    return {
      totalAmount: Math.round(totalAmount * 100) / 100,
      saasFeeAmount: finalSaasFee,
      netMerchantAmount: finalNetMerchant,
      splitType,
      splitRate: Number(saasFeePercent),
      splitFixedFee: Number(saasFeeFixed),
    };
  }
}
