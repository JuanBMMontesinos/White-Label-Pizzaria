import type { IPaymentGateway, PaymentDetails } from './payment-gateway.interface.js';
import type {
  CreateOfflineChargeParams,
  OfflineChargeResult,
  CreatePixChargeParams,
  PixChargeResult,
  CreateCardChargeParams,
  CardChargeResult,
} from '../domain/payment-types.js';
import { BadRequestError } from '../../../lib/errors.js';

export class OfflinePaymentGateway implements IPaymentGateway {
  public readonly gatewayName = 'offline' as const;

  public async createPixCharge(_params: CreatePixChargeParams): Promise<PixChargeResult> {
    throw new BadRequestError(
      'Pagamento via Pix não é processado pelo canal offline.',
      'INVALID_GATEWAY_METHOD',
    );
  }

  public async createCardCharge(_params: CreateCardChargeParams): Promise<CardChargeResult> {
    throw new BadRequestError(
      'Pagamento online por cartão não é suportado pelo canal offline.',
      'INVALID_GATEWAY_METHOD',
    );
  }

  /**
   * Registra cobrança offline presencial (dinheiro com troco ou cartão na maquininha POS)
   * Sem split bancário instantâneo, gerando faturamento/contas a receber para cobrança posterior do SaaS.
   */
  public async createOfflineCharge(
    params: CreateOfflineChargeParams,
  ): Promise<OfflineChargeResult> {
    const { orderId, paymentMethod, paymentMethodDetail, changeFor, amount } = params;

    const detail =
      paymentMethodDetail ?? (paymentMethod === 'cash' ? 'cash_change' : 'pos_machine');

    if (paymentMethod === 'cash' && changeFor !== undefined && changeFor !== null) {
      if (changeFor < amount) {
        throw new BadRequestError(
          `O valor para troco (R$ ${changeFor.toFixed(2)}) não pode ser inferior ao valor do pedido (R$ ${amount.toFixed(2)}).`,
          'INVALID_CHANGE_AMOUNT',
        );
      }
    }

    return {
      gateway: 'offline',
      externalReference: `offline_${orderId}`,
      status: 'pending', // Ficará pendente até o entregador confirmar o recebimento
      paymentMethodDetail: detail,
      changeFor: changeFor ?? null,
    };
  }

  public async getPaymentStatus(params: { externalReference: string }): Promise<PaymentDetails> {
    return {
      externalReference: params.externalReference,
      gateway: 'offline',
      status: 'pending',
      amount: 0,
    };
  }
}
