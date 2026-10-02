import type { IPaymentRepository } from '../repositories/payment.repository.js';
import { paymentRepository } from '../repositories/payment.repository.js';
import type { IRealtimeEventsService } from './realtime-events.service.js';
import { realtimeEventsService } from './realtime-events.service.js';
import { FeeCalculator } from '../domain/fee-calculator.js';
import { PaymentGatewayFactory } from '../gateways/gateway.factory.js';
import type {
  PaymentGatewayType,
  SplitBreakdown,
  TenantPaymentConfig,
} from '../domain/payment-types.js';
import type { PaymentMethod, PaymentStatus } from '@pizzaria/database';
import { NotFoundError, BadRequestError } from '../../../lib/errors.js';
import { logger } from '../../../lib/logger.js';

export interface CreateChargeInput {
  tenantId: string;
  orderId: string;
  paymentMethod: PaymentMethod;
  gateway?: PaymentGatewayType;
  cardToken?: string;
  cardBrand?: string;
  cardLast4?: string;
  installments?: number;
  changeFor?: number;
  payer?: {
    name?: string;
    email?: string;
    cpf?: string;
    phone?: string;
  };
}

export interface PaymentChargeResponse {
  paymentId: string;
  orderId: string;
  tenantId: string;
  gateway: PaymentGatewayType;
  paymentMethod: PaymentMethod;
  paymentMethodDetail?: string;
  status: PaymentStatus;
  amount: number;
  split: SplitBreakdown;
  pix?: {
    qrCode: string;
    qrCodeBase64: string;
    ticketUrl?: string | null;
    expiresAt: string;
  };
  card?: {
    cardBrand?: string;
    cardLast4?: string;
    paidAt?: string;
  };
  offline?: {
    changeFor?: number | null;
    instructions: string;
  };
  createdAt: string;
}

export class PaymentService {
  private repository: IPaymentRepository;
  private realtimeEvents: IRealtimeEventsService;

  constructor(
    repository: IPaymentRepository = paymentRepository,
    realtimeEvents: IRealtimeEventsService = realtimeEventsService,
  ) {
    this.repository = repository;
    this.realtimeEvents = realtimeEvents;
  }

  /**
   * Generates a payment charge with automatic White-Label Split (Mercado Pago / Stripe Connect)
   */
  public async createCharge(input: CreateChargeInput): Promise<PaymentChargeResponse> {
    const {
      tenantId,
      orderId,
      paymentMethod,
      gateway: requestedGateway,
      cardToken,
      cardBrand,
      cardLast4,
      installments = 1,
      changeFor,
      payer = {},
    } = input;

    // 1. Locate Order and Validate Status
    const order = await this.repository.findOrderForPayment(tenantId, orderId);
    if (!order) {
      throw new NotFoundError(
        `Pedido '${orderId}' não encontrado para este estabelecimento.`,
        'ORDER_NOT_FOUND',
      );
    }

    if (order.status !== 'pending_payment' && order.status !== 'received') {
      throw new BadRequestError(
        `O pedido '${orderId}' não está apto para pagamento (status atual: '${order.status}').`,
        'INVALID_ORDER_PAYMENT_STATE',
      );
    }

    // 2. Fetch Tenant Split & Gateway Configurations
    const tenantConfig = await this.repository.getTenantPaymentConfig(tenantId);

    // 3. Automatic Split Calculation (Saas Fee vs Merchant Net)
    const isOffline = paymentMethod === 'cash' || requestedGateway === 'offline';
    const split = FeeCalculator.calculateSplit({
      totalAmount: order.totalAmount,
      tenantConfig,
      isOffline,
    });

    // 4. Resolve Gateway Adapter
    const gatewayAdapter = PaymentGatewayFactory.resolveForMethod(
      paymentMethod,
      tenantConfig,
      requestedGateway,
    );

    // Payer info with defaults from order
    const payerInfo = {
      name: payer.name || order.customerName || 'Cliente Consumidor',
      email: payer.email || 'cliente@pizzaria.com.br',
      cpf: payer.cpf || null,
      phone: payer.phone || order.customerPhone || null,
    };

    let externalRef = '';
    let paymentStatus: PaymentStatus = 'pending';
    let qrCode: string | null = null;
    let qrCodeBase64: string | null = null;
    let ticketUrl: string | null = null;
    let expiresAt: string | null = null;
    let paidAt: string | null = null;
    let paymentMethodDetail: string | null = null;
    let finalCardBrand: string | null = null;
    let finalCardLast4: string | null = null;

    // 5. Execute Gateway Strategy according to Payment Method
    if (paymentMethod === 'pix') {
      const pixResult = await gatewayAdapter.createPixCharge({
        tenantId,
        orderId,
        amount: order.totalAmount,
        split,
        payer: payerInfo,
        tenantConfig,
        expiresInMinutes: 15,
      });

      externalRef = pixResult.externalReference;
      paymentStatus = pixResult.status;
      qrCode = pixResult.qrCode;
      qrCodeBase64 = pixResult.qrCodeBase64;
      ticketUrl = pixResult.ticketUrl ?? null;
      expiresAt = pixResult.expiresAt;
      paymentMethodDetail = 'pix';
    } else if (paymentMethod === 'credit_card' || paymentMethod === 'debit_card') {
      if (!cardToken) {
        throw new BadRequestError(
          'Token do cartão é obrigatório para processamento online (PCI-DSS tokenization).',
          'CARD_TOKEN_REQUIRED',
        );
      }

      const cardResult = await gatewayAdapter.createCardCharge({
        tenantId,
        orderId,
        amount: order.totalAmount,
        cardToken,
        installments,
        split,
        payer: payerInfo,
        tenantConfig,
        cardBrand,
        cardLast4,
      });

      externalRef = cardResult.externalReference;
      paymentStatus = cardResult.status;
      finalCardBrand = cardResult.cardBrand ?? cardBrand ?? 'cartao';
      finalCardLast4 = cardResult.cardLast4 ?? cardLast4 ?? '****';
      paidAt = cardResult.paidAt ?? null;
      paymentMethodDetail = `${paymentMethod}_${finalCardBrand}`;
    } else if (paymentMethod === 'cash') {
      if (!gatewayAdapter.createOfflineCharge) {
        throw new BadRequestError('Gateway não suporta cobrança offline.', 'GATEWAY_ERROR');
      }

      const offlineResult = await gatewayAdapter.createOfflineCharge({
        tenantId,
        orderId,
        amount: order.totalAmount,
        paymentMethod: 'cash',
        paymentMethodDetail: 'cash_change',
        changeFor,
        split,
        tenantConfig,
      });

      externalRef = offlineResult.externalReference;
      paymentStatus = offlineResult.status;
      paymentMethodDetail = offlineResult.paymentMethodDetail;
    }

    // 6. Record Payment Transaction in payments Table (PCI-DSS Strict: NO raw PAN/CVV stored)
    const paymentRecord = await this.repository.createPayment({
      tenant_id: tenantId,
      order_id: orderId,
      gateway: gatewayAdapter.gatewayName,
      external_reference: externalRef,
      payment_method: paymentMethod,
      payment_method_detail: paymentMethodDetail,
      status: paymentStatus,
      amount: order.totalAmount,
      saas_fee_amount: split.saasFeeAmount,
      net_merchant_amount: split.netMerchantAmount,
      split_type: split.splitType,
      split_rate: split.splitRate,
      split_fixed_fee: split.splitFixedFee,
      qr_code: qrCode,
      qr_code_base64: qrCodeBase64,
      ticket_url: ticketUrl,
      expires_at: expiresAt,
      paid_at: paidAt,
      change_for: changeFor ?? null,
      card_last4: finalCardLast4,
      card_brand: finalCardBrand,
      gateway_metadata: {
        installments,
        payerEmail: payerInfo.email,
      },
    });

    // 7. Post-Charge State Transitions & Realtime Events
    if (paymentStatus === 'paid') {
      // Immediate order transition for instantly approved cards
      await this.repository.transitionOrderToReceived(
        tenantId,
        orderId,
        'Pagamento com cartão aprovado online imediatamente',
      );

      // Emit WebSocket event to Kitchen
      await this.realtimeEvents.emitToKitchen({
        event: 'order.payment_approved',
        tenantId,
        orderId,
        totalAmount: order.totalAmount,
        paymentMethod,
        status: 'received',
        timestamp: new Date().toISOString(),
      });
    } else if (paymentMethod === 'cash') {
      // Cash on delivery: notify kitchen that order is received and will be paid at door
      await this.realtimeEvents.emitToKitchen({
        event: 'order.created_cash',
        tenantId,
        orderId,
        totalAmount: order.totalAmount,
        paymentMethod: 'cash',
        status: 'received',
        timestamp: new Date().toISOString(),
      });
    }

    logger.info(
      {
        paymentId: paymentRecord.id,
        orderId,
        tenantId,
        gateway: gatewayAdapter.gatewayName,
        splitFee: split.saasFeeAmount,
        netMerchant: split.netMerchantAmount,
        method: paymentMethod,
      },
      '[Payments] Cobrança gerada com sucesso e split registrado',
    );

    return {
      paymentId: paymentRecord.id,
      orderId,
      tenantId,
      gateway: gatewayAdapter.gatewayName,
      paymentMethod,
      paymentMethodDetail: paymentMethodDetail ?? undefined,
      status: paymentStatus,
      amount: order.totalAmount,
      split,
      pix:
        qrCode && qrCodeBase64
          ? { qrCode, qrCodeBase64, ticketUrl, expiresAt: expiresAt! }
          : undefined,
      card: finalCardBrand
        ? {
            cardBrand: finalCardBrand,
            cardLast4: finalCardLast4 ?? undefined,
            paidAt: paidAt ?? undefined,
          }
        : undefined,
      offline:
        paymentMethod === 'cash'
          ? {
              changeFor: changeFor ?? null,
              instructions: 'Pagamento a ser efetuado na entrega em dinheiro',
            }
          : undefined,
      createdAt: paymentRecord.created_at,
    };
  }

  public async getPaymentByOrderId(tenantId: string, orderId: string) {
    const payment = await this.repository.findPaymentByOrderId(tenantId, orderId);
    if (!payment) {
      throw new NotFoundError(
        `Nenhuma transação de pagamento encontrada para o pedido '${orderId}'.`,
        'PAYMENT_NOT_FOUND',
      );
    }
    return payment;
  }

  public async simulateFee(tenantId: string, amount: number): Promise<SplitBreakdown> {
    const config = await this.repository.getTenantPaymentConfig(tenantId);
    return FeeCalculator.calculateSplit({ totalAmount: amount, tenantConfig: config });
  }

  public async getTenantPaymentConfig(tenantId: string): Promise<TenantPaymentConfig> {
    return this.repository.getTenantPaymentConfig(tenantId);
  }

  public async updateTenantPaymentConfig(
    tenantId: string,
    config: Partial<TenantPaymentConfig>,
  ): Promise<TenantPaymentConfig> {
    await this.repository.updateTenantPaymentConfig(tenantId, config);
    return this.repository.getTenantPaymentConfig(tenantId);
  }
}

export const paymentService = new PaymentService();
