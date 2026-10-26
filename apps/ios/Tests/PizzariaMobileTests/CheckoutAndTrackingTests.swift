//
//  CheckoutAndTrackingTests.swift
//  PizzariaMobileTests
//
//  Testes unitários para Validações de Pagamento, Frete Dinâmico e Rastreamento de Pedidos iOS:
//  - Algoritmo de Luhn e ordem de detecção de bandeira (Elo e Hipercard 606282/3841 antes de Amex/Visa/Mastercard)
//  - Validação de CVV específico por bandeira (4 dígitos para Amex, 3 dígitos para demais)
//  - Cálculo dinâmico de frete por CEP, limiar de frete grátis e adicional de pico
//  - Geração de Pix BRCode dinâmico com CRC16-CCITT e remoção de acentos
//  - Adaptação da etapa 3 da linha do tempo para "Pronto para Retirada" no modo .pickup
//

import XCTest
@testable import PizzariaMobile

final class CheckoutAndTrackingTests: XCTestCase {

    func testLuhnAlgorithmValidatesCreditCards() {
        // Cartões válidos
        XCTAssertTrue(PaymentValidationUtils.validateLuhn("4532015112830366")) // Visa
        XCTAssertTrue(PaymentValidationUtils.validateLuhn("5555555555554444")) // Mastercard
        XCTAssertTrue(PaymentValidationUtils.validateLuhn("4011781234567893")) // Elo

        // Cartões inválidos
        XCTAssertFalse(PaymentValidationUtils.validateLuhn("4532015112830367"))
        XCTAssertFalse(PaymentValidationUtils.validateLuhn("1234567890123456"))
        XCTAssertFalse(PaymentValidationUtils.validateLuhn("0000000000000000"))
        XCTAssertFalse(PaymentValidationUtils.validateLuhn("123"))
    }

    func testCardBrandAutomaticDetectionByBinOrder() {
        // Elo (deve ser avaliado antes do Visa mesmo iniciando com 4)
        XCTAssertEqual(PaymentValidationUtils.detectCardBrand("4011 7812 3456 7890"), .elo)
        XCTAssertEqual(PaymentValidationUtils.detectCardBrand("4389 3512 3456 7890"), .elo)
        XCTAssertEqual(PaymentValidationUtils.detectCardBrand("5067 1234 5678 9012"), .elo)
        XCTAssertEqual(PaymentValidationUtils.detectCardBrand("6363 6812 3456 7890"), .elo)

        // Hipercard (606282 e 3841 devem ser avaliados antes de Amex)
        XCTAssertEqual(PaymentValidationUtils.detectCardBrand("6062 8212 3456 7890"), .hipercard)
        XCTAssertEqual(PaymentValidationUtils.detectCardBrand("3841 0012 3456 7890"), .hipercard)

        // Amex (34 ou 37)
        XCTAssertEqual(PaymentValidationUtils.detectCardBrand("3782 8224 6310 005"), .amex)
        XCTAssertEqual(PaymentValidationUtils.detectCardBrand("3412 3456 7890 123"), .amex)

        // Visa
        XCTAssertEqual(PaymentValidationUtils.detectCardBrand("4111 2222 3333 4444"), .visa)

        // Mastercard (51-55 e 2221-2720)
        XCTAssertEqual(PaymentValidationUtils.detectCardBrand("5200 1234 5678 9012"), .mastercard)
        XCTAssertEqual(PaymentValidationUtils.detectCardBrand("2221 0012 3456 7890"), .mastercard)

        // Desconhecido
        XCTAssertEqual(PaymentValidationUtils.detectCardBrand("9999 1234 5678 9012"), .unknown)
    }

    func testCvvValidationForAmexAndStandardBrands() {
        // Amex exige exatamente 4 dígitos
        XCTAssertTrue(PaymentValidationUtils.isValidCvv("1234", brand: .amex))
        XCTAssertFalse(PaymentValidationUtils.isValidCvv("123", brand: .amex))

        // Visa, Mastercard, Elo e Hipercard exigem 3 dígitos
        XCTAssertTrue(PaymentValidationUtils.isValidCvv("123", brand: .visa))
        XCTAssertFalse(PaymentValidationUtils.isValidCvv("1234", brand: .visa))
        XCTAssertTrue(PaymentValidationUtils.isValidCvv("987", brand: .hipercard))
    }

    func testCalculateDeliveryFreightByZoneThresholdAndPeakSurcharge() {
        // Zona Central (CEP 01xxx-xxx), abaixo de R$ 120, sem taxa de pico
        let zone1 = PaymentValidationUtils.calculateDeliveryFreight(
            cep: "01415-000",
            subtotal: 80.0,
            baseFee: 7.50,
            freeShippingThreshold: 120.0,
            peakSurcharge: 0.0
        )
        XCTAssertEqual(zone1.fee, 7.50, accuracy: 0.001)
        XCTAssertFalse(zone1.isFreeShipping)

        // Zona Expandida (CEP 06xxx-xxx -> +R$ 3.50), abaixo de R$ 120
        let zone2 = PaymentValidationUtils.calculateDeliveryFreight(
            cep: "06454-000",
            subtotal: 80.0,
            baseFee: 7.50,
            freeShippingThreshold: 120.0,
            peakSurcharge: 0.0
        )
        XCTAssertEqual(zone2.fee, 11.00, accuracy: 0.001)

        // Acima do limiar de frete grátis (R$ 150 >= R$ 120), com adicional de alta demanda (R$ 4.50)
        let freeWithPeak = PaymentValidationUtils.calculateDeliveryFreight(
            cep: "01415-000",
            subtotal: 150.0,
            baseFee: 7.50,
            freeShippingThreshold: 120.0,
            peakSurcharge: 4.50
        )
        XCTAssertTrue(freeWithPeak.isFreeShipping)
        XCTAssertEqual(freeWithPeak.fee, 4.50, accuracy: 0.001)
    }

    func testPaymentMethodAllowedForDeliveryMode() {
        XCTAssertTrue(PaymentValidationUtils.isPaymentMethodAllowed(.cashOnDelivery, for: .delivery))
        XCTAssertFalse(PaymentValidationUtils.isPaymentMethodAllowed(.cashOnDelivery, for: .pickup))
        XCTAssertTrue(PaymentValidationUtils.isPaymentMethodAllowed(.pix, for: .pickup))
        XCTAssertTrue(PaymentValidationUtils.isPaymentMethodAllowed(.creditCard, for: .pickup))
    }

    func testCardExpiryValidation() {
        XCTAssertTrue(PaymentValidationUtils.validateExpiry("12/35"))
        XCTAssertTrue(PaymentValidationUtils.validateExpiry("06/30"))
        XCTAssertFalse(PaymentValidationUtils.validateExpiry("13/30"))
        XCTAssertFalse(PaymentValidationUtils.validateExpiry("00/30"))
        XCTAssertFalse(PaymentValidationUtils.validateExpiry("01/20"))
        XCTAssertFalse(PaymentValidationUtils.validateExpiry("12"))
    }

    func testPixDynamicBrCodeGenerationAndChecksum() {
        let pixCode = PaymentValidationUtils.generatePixBrCode(
            pixKey: "contato@pizzariabellanapoli.com.br",
            amount: 89.90,
            merchantName: "Forneria São Paulo",
            merchantCity: "São Paulo",
            txId: "PED1042"
        )

        XCTAssertTrue(pixCode.hasPrefix("000201"))
        XCTAssertTrue(pixCode.contains("BR.GOV.BCB.PIX"))
        XCTAssertTrue(pixCode.contains("contato@pizzariabellanapoli.com.br"))
        XCTAssertTrue(pixCode.contains("5303986")) // BRL
        XCTAssertTrue(pixCode.contains("540589.90")) // R$ 89.90
        XCTAssertTrue(pixCode.contains("5802BR")) // Brasil
        XCTAssertTrue(pixCode.contains("Forneria Sao Paulo")) // Acentos removidos para compatibilidade EMV
        XCTAssertTrue(pixCode.contains("6304")) // Tag do CRC16

        let checksum = String(pixCode.suffix(4))
        XCTAssertEqual(checksum.count, 4)
        XCTAssertNotNil(UInt16(checksum, radix: 16))
    }

    func testOrderTimelineStepMappingAndPickupAdaptation() {
        XCTAssertEqual(OrderTimelineStep.from(status: "pending_payment"), .confirmed)
        XCTAssertEqual(OrderTimelineStep.from(status: "preparing"), .kitchen)
        XCTAssertEqual(OrderTimelineStep.from(status: "ready_for_pickup"), .inTransit)
        XCTAssertEqual(OrderTimelineStep.from(status: "in_transit"), .inTransit)
        XCTAssertEqual(OrderTimelineStep.from(status: "delivered"), .delivered)

        // Verifica adaptação de título na Etapa 3 para Retirada na Loja vs Delivery
        XCTAssertEqual(OrderTimelineStep.inTransit.title(for: .delivery), "Saiu para Entrega")
        XCTAssertEqual(OrderTimelineStep.inTransit.title(for: .pickup), "Pronto para Retirada")
        XCTAssertEqual(OrderTimelineStep.delivered.title(for: .pickup), "Pedido Retirado")
    }

    func testCardCepAndPhoneFormatting() {
        XCTAssertEqual(PaymentValidationUtils.formatCardNumber("1234567890123456"), "1234 5678 9012 3456")
        XCTAssertEqual(PaymentValidationUtils.formatExpiryDate("1228"), "12/28")
        XCTAssertEqual(PaymentValidationUtils.formatCep("01415000"), "01415-000")
        XCTAssertEqual(PaymentValidationUtils.formatPhone("11987654321"), "(11) 98765-4321")
    }
}
