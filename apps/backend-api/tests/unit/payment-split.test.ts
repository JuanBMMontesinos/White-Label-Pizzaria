import { describe, it, expect } from 'vitest';
import { FeeCalculator } from '../../src/modules/payments/domain/fee-calculator.js';
import type { TenantPaymentConfig } from '../../src/modules/payments/domain/payment-types.js';
import { BadRequestError } from '../../src/lib/errors.js';

describe('Unit: FeeCalculator - Cálculo de Split Automático de Pagamentos', () => {
  const baseTenantConfig: TenantPaymentConfig = {
    tenantId: 'tenant-test-split-123',
    saasFeeType: 'fixed',
    saasFeeFixed: 0.75,
    saasFeePercent: 0.02, // 2%
    mpAccessToken: 'mock_token',
    mpPublicKey: 'mock_key',
    paymentGatewayPreferred: 'mercadopago',
  };

  describe('Modalidade Taxa Fixa (fixed)', () => {
    it('deve descontar taxa fixa de R$ 0,75 e repassar o restante exato para a pizzaria', () => {
      const result = FeeCalculator.calculateSplit({
        totalAmount: 85.5,
        tenantConfig: {
          ...baseTenantConfig,
          saasFeeType: 'fixed',
          saasFeeFixed: 0.75,
        },
      });

      expect(result.totalAmount).toBe(85.5);
      expect(result.saasFeeAmount).toBe(0.75);
      expect(result.netMerchantAmount).toBe(84.75);
      expect(result.splitType).toBe('fixed');
      expect(Number((result.saasFeeAmount + result.netMerchantAmount).toFixed(2))).toBe(
        result.totalAmount,
      );
    });
  });

  describe('Modalidade Taxa Percentual (percentage)', () => {
    it('deve calcular taxa percentual de 2.5% fechando os centavos exatos', () => {
      const result = FeeCalculator.calculateSplit({
        totalAmount: 120.0,
        tenantConfig: {
          ...baseTenantConfig,
          saasFeeType: 'percentage',
          saasFeePercent: 0.025, // 2.5%
        },
      });

      // 120.00 * 2.5% = 3.00
      expect(result.saasFeeAmount).toBe(3.0);
      expect(result.netMerchantAmount).toBe(117.0);
      expect(result.totalAmount).toBe(120.0);
      expect(Number((result.saasFeeAmount + result.netMerchantAmount).toFixed(2))).toBe(
        result.totalAmount,
      );
    });

    it('deve arredondar centavos fracionados sem perder precisão no total (ex: R$ 83,49 a 2.75%)', () => {
      const result = FeeCalculator.calculateSplit({
        totalAmount: 83.49,
        tenantConfig: {
          ...baseTenantConfig,
          saasFeeType: 'percentage',
          saasFeePercent: 0.0275, // 2.75%
        },
      });

      // 83.49 * 0.0275 = 2.295975 -> R$ 2.30
      expect(result.saasFeeAmount).toBe(2.3);
      // 83.49 - 2.30 = 81.19
      expect(result.netMerchantAmount).toBe(81.19);
      expect(Number((result.saasFeeAmount + result.netMerchantAmount).toFixed(2))).toBe(83.49);
    });
  });

  describe('Modalidade Híbrida (hybrid: fixa + percentual)', () => {
    it('deve calcular a combinação de taxa fixa R$ 0,50 + 1.8% percentual', () => {
      const result = FeeCalculator.calculateSplit({
        totalAmount: 95.0,
        tenantConfig: {
          ...baseTenantConfig,
          saasFeeType: 'hybrid',
          saasFeeFixed: 0.5,
          saasFeePercent: 0.018, // 1.8%
        },
      });

      // 0.50 + (95 * 0.018 = 1.71) = 2.21
      expect(result.saasFeeAmount).toBe(2.21);
      // 95.00 - 2.21 = 92.79
      expect(result.netMerchantAmount).toBe(92.79);
      expect(Number((result.saasFeeAmount + result.netMerchantAmount).toFixed(2))).toBe(95.0);
    });
  });

  describe('Modalidade Pagamento na Entrega (deferred_invoice)', () => {
    it('deve marcar splitType como deferred_invoice quando o pagamento for offline', () => {
      const result = FeeCalculator.calculateSplit({
        totalAmount: 70.0,
        tenantConfig: {
          ...baseTenantConfig,
          saasFeeType: 'fixed',
          saasFeeFixed: 1.0,
        },
        isOffline: true,
      });

      expect(result.splitType).toBe('deferred_invoice');
      expect(result.saasFeeAmount).toBe(1.0);
      expect(result.netMerchantAmount).toBe(69.0);
      expect(Number((result.saasFeeAmount + result.netMerchantAmount).toFixed(2))).toBe(70.0);
    });
  });

  describe('Casos Limite e Invariante de Centavos', () => {
    it('a taxa do SaaS não deve exceder o valor total do pedido (Teto de Taxa)', () => {
      const result = FeeCalculator.calculateSplit({
        totalAmount: 0.5, // menor que a taxa fixa de 0.75
        tenantConfig: {
          ...baseTenantConfig,
          saasFeeType: 'fixed',
          saasFeeFixed: 0.75,
        },
      });

      expect(result.saasFeeAmount).toBe(0.5);
      expect(result.netMerchantAmount).toBe(0.0);
      expect(Number((result.saasFeeAmount + result.netMerchantAmount).toFixed(2))).toBe(0.5);
    });

    it('deve lançar BadRequestError para valores negativos de pedido', () => {
      expect(() =>
        FeeCalculator.calculateSplit({
          totalAmount: -10.0,
          tenantConfig: baseTenantConfig,
        }),
      ).toThrow(BadRequestError);
    });

    it('invariante: a comissão do SaaS e repasse da pizzaria fecham o valor total exato até os centavos em múltiplos valores', () => {
      const testAmounts = [
        0.01, 1.0, 9.99, 15.55, 33.33, 49.9, 78.47, 99.99, 145.89, 299.9, 584.23, 1250.75,
      ];

      for (const amount of testAmounts) {
        const resPercentage = FeeCalculator.calculateSplit({
          totalAmount: amount,
          tenantConfig: {
            ...baseTenantConfig,
            saasFeeType: 'percentage',
            saasFeePercent: 0.0325,
          },
        });
        const sumPercentage = Number(
          (resPercentage.saasFeeAmount + resPercentage.netMerchantAmount).toFixed(2),
        );
        expect(sumPercentage).toBe(amount);

        const resHybrid = FeeCalculator.calculateSplit({
          totalAmount: amount,
          tenantConfig: {
            ...baseTenantConfig,
            saasFeeType: 'hybrid',
            saasFeeFixed: 0.85,
            saasFeePercent: 0.015,
          },
        });
        const sumHybrid = Number(
          (resHybrid.saasFeeAmount + resHybrid.netMerchantAmount).toFixed(2),
        );
        expect(sumHybrid).toBe(amount);
      }
    });
  });
});
