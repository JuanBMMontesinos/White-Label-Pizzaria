import type {
  CreatePixChargeParams,
  PixChargeResult,
  CreateCardChargeParams,
  CardChargeResult,
  CreateOfflineChargeParams,
  OfflineChargeResult,
  PaymentGatewayType,
  TenantPaymentConfig,
} from '../domain/payment-types.js';
import type { PaymentStatus } from '@pizzaria/database';

export interface PaymentDetails {
  externalReference: string;
  gateway: PaymentGatewayType;
  status: PaymentStatus;
  amount: number;
  paidAt?: string | null;
  metadata?: Record<string, unknown>;
}

export interface IPaymentGateway {
  readonly gatewayName: PaymentGatewayType;

  /**
   * Generates dynamic Pix charge with automatic split and 15-minute expiration
   */
  createPixCharge(params: CreatePixChargeParams): Promise<PixChargeResult>;

  /**
   * Captures online Credit/Debit Card payment with tokenization and 3DS
   */
  createCardCharge(params: CreateCardChargeParams): Promise<CardChargeResult>;

  /**
   * Handles offline charges (cash with change or card on POS machine upon delivery)
   */
  createOfflineCharge?(params: CreateOfflineChargeParams): Promise<OfflineChargeResult>;

  /**
   * Fetches latest payment state directly from gateway
   */
  getPaymentStatus(params: {
    externalReference: string;
    tenantConfig: TenantPaymentConfig;
  }): Promise<PaymentDetails>;
}
