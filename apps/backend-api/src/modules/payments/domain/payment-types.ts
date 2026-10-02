import type { PaymentMethod, PaymentStatus } from '@pizzaria/database';

export type PaymentGatewayType = 'mercadopago' | 'stripe' | 'offline';

export type SaasFeeType = 'fixed' | 'percentage' | 'hybrid';

export interface TenantPaymentConfig {
  tenantId: string;
  saasFeeType: SaasFeeType;
  saasFeeFixed: number; // e.g. 0.75 (R$ 0,75)
  saasFeePercent: number; // e.g. 0.02 (2%)
  mpAccessToken?: string | null;
  mpPublicKey?: string | null;
  stripeAccountId?: string | null;
  paymentGatewayPreferred: PaymentGatewayType;
  gatewaySettingsJson?: Record<string, unknown>;
}

export interface SplitBreakdown {
  totalAmount: number;
  saasFeeAmount: number;
  netMerchantAmount: number;
  splitType: 'fixed' | 'percentage' | 'hybrid' | 'deferred_invoice' | 'none';
  splitRate: number;
  splitFixedFee: number;
}

export interface PayerInfo {
  name: string;
  email: string;
  cpf?: string | null;
  phone?: string | null;
}

export interface CreatePixChargeParams {
  tenantId: string;
  orderId: string;
  orderNumber?: string;
  amount: number;
  split: SplitBreakdown;
  payer: PayerInfo;
  tenantConfig: TenantPaymentConfig;
  expiresInMinutes?: number;
}

export interface PixChargeResult {
  gateway: PaymentGatewayType;
  externalReference: string;
  qrCode: string; // Pix Copia e Cola
  qrCodeBase64: string; // QR code image encoded in base64
  ticketUrl?: string | null;
  expiresAt: string; // ISO 8601
  status: PaymentStatus;
}

export interface CreateCardChargeParams {
  tenantId: string;
  orderId: string;
  orderNumber?: string;
  amount: number;
  cardToken: string; // Token gerado com segurança no front-end SDK
  installments?: number;
  split: SplitBreakdown;
  payer: PayerInfo;
  tenantConfig: TenantPaymentConfig;
  cardBrand?: string;
  cardLast4?: string;
}

export interface CardChargeResult {
  gateway: PaymentGatewayType;
  externalReference: string;
  status: PaymentStatus;
  cardBrand?: string;
  cardLast4?: string;
  authorizationCode?: string;
  threeDSecureStatus?: string;
  paidAt?: string;
}

export interface CreateOfflineChargeParams {
  tenantId: string;
  orderId: string;
  amount: number;
  paymentMethod: 'cash' | 'credit_card' | 'debit_card';
  paymentMethodDetail?: 'cash_change' | 'pos_machine';
  changeFor?: number | null;
  split: SplitBreakdown;
  tenantConfig: TenantPaymentConfig;
}

export interface OfflineChargeResult {
  gateway: 'offline';
  externalReference: string;
  status: PaymentStatus;
  paymentMethodDetail: string;
  changeFor?: number | null;
}

export interface WebhookVerificationResult {
  isValid: boolean;
  gateway: PaymentGatewayType;
  timestamp: number;
  eventId: string;
  eventType: string;
  orderId?: string;
  externalReference?: string;
  status?: PaymentStatus;
  amount?: number;
  rawPayload: string;
}

export interface KitchenOrderEvent {
  event: 'order.payment_approved' | 'order.created_cash';
  tenantId: string;
  orderId: string;
  orderNumber?: string | null;
  totalAmount: number;
  paymentMethod: PaymentMethod;
  status: 'received';
  timestamp: string;
}
