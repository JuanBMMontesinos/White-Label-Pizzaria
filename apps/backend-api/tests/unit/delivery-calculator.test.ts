import { describe, it, expect } from 'vitest';
import { DeliveryCalculator } from '../../src/modules/orders/domain/delivery-calculator.js';
import { BadRequestError } from '../../src/lib/errors.js';

describe('Unit: DeliveryCalculator (Cálculo de Frete e Cobertura Geográfica)', () => {
  const baseStoreConfig = {
    storeLat: -23.55052,
    storeLng: -46.633308,
    deliveryFeeBase: 7.5,
    deliveryRadiusKm: 10,
    deliveryRulesJson: {
      basePrepMinutes: 30,
      minutesPerKm: 4,
      feePerKm: 2.0,
      distanceTiers: [
        { maxKm: 3, fee: 8.0 },
        { maxKm: 6, fee: 14.0 },
      ],
      cepRules: [{ minCep: '01000000', maxCep: '01099999', fee: 10.0, estimatedMinutes: 35 }],
      allowedCepPrefixes: ['01', '04', '05'],
    },
  };

  it('deve calcular distância e taxa baseada em faixas de distância (tiers)', () => {
    // Ponto a aproximadamente 2 km
    const result = DeliveryCalculator.calculate(baseStoreConfig, {
      zipCode: '01001-000',
      coordinates: {
        latitude: -23.56052,
        longitude: -46.643308,
      },
    });

    expect(result.available).toBe(true);
    expect(result.distanceKm).toBeGreaterThan(0);
    expect(result.deliveryFee).toBe(8.0); // cai na faixa até 3km
    expect(result.estimatedMinutes).toBeGreaterThanOrEqual(30);
  });

  it('deve calcular taxa para distância intermediária além dos tiers configurados mas dentro do raio', () => {
    // Ponto a cerca de 7-8 km
    const result = DeliveryCalculator.calculate(baseStoreConfig, {
      zipCode: '01001-000',
      coordinates: {
        latitude: -23.61052,
        longitude: -46.683308,
      },
    });

    expect(result.available).toBe(true);
    expect(result.distanceKm).toBeGreaterThan(6);
    expect(result.deliveryFee).toBeGreaterThan(14.0);
  });

  it('deve rejeitar com BadRequestError quando endereço estiver fora do raio de entrega', () => {
    // Ponto muito distante (> 20 km)
    expect(() => {
      DeliveryCalculator.calculate(baseStoreConfig, {
        zipCode: '01001-000',
        coordinates: {
          latitude: -23.85052,
          longitude: -46.933308,
        },
      });
    }).toThrow(BadRequestError);
  });

  it('deve calcular taxa por faixa de CEP quando coordenadas não forem fornecidas', () => {
    const result = DeliveryCalculator.calculate(baseStoreConfig, {
      zipCode: '01050-000',
    });

    expect(result.available).toBe(true);
    expect(result.deliveryFee).toBe(10.0);
    expect(result.estimatedMinutes).toBe(35);
  });

  it('deve rejeitar CEP fora dos prefixos permitidos quando não houver regra de CEP correspondente', () => {
    expect(() => {
      DeliveryCalculator.calculate(baseStoreConfig, {
        zipCode: '08000-000', // prefixo 08 não está em ['01', '04', '05']
      });
    }).toThrow(BadRequestError);
  });

  it('deve aplicar taxa base padrão quando CEP estiver no prefixo permitido sem regra específica', () => {
    const result = DeliveryCalculator.calculate(baseStoreConfig, {
      zipCode: '04000-000', // prefixo 04 permitido, fora da faixa 01000-01099
    });

    expect(result.available).toBe(true);
    expect(result.deliveryFee).toBe(7.5);
    expect(result.estimatedMinutes).toBe(45);
  });

  it('deve utilizar cálculo padrão de distância quando não houver tiers configurados', () => {
    const configWithoutTiers = {
      deliveryFeeBase: 5.0,
      deliveryRadiusKm: 10,
      deliveryRulesJson: {
        feePerKm: 1.5,
      },
    };

    const result = DeliveryCalculator.calculate(configWithoutTiers, {
      zipCode: '01000-000',
      coordinates: {
        latitude: -23.57052,
        longitude: -46.633308,
      },
    });

    expect(result.available).toBe(true);
    expect(result.deliveryFee).toBeGreaterThanOrEqual(5.0);
  });
});
