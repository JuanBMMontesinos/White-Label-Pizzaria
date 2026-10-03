//
//  CheckoutAndTrackingTests.swift
//  PizzariaMobileTests
//
//  Testes unitários para Validações de Pagamento e Rastreamento de Pedidos iOS:
//  - Algoritmo de Luhn e detecção de bandeira
//  - Validação de expiração de cartão
//  - Geração de Pix BRCode dinâmico com CRC16
//  - Mapeamento das 4 etapas da esteira de rastreamento
//

import XCTest
@testable import PizzariaMobile

final class CheckoutAndTrackingTests: XCTestCase {

    func testLuhnAlgorithmValidatesCreditCards() {
        // Cartões válidos
        XCTAssertTrue(PaymentValidationUtils.validateLuhn("4532015112830366")) // Visa
        XCTAssertTrue(PaymentValidationUtils.validateLuhn("5555555555554444")) // Mastercard
        XCTAssertTrue(PaymentValidationUtils.validateLuhn("4011781234567893")) // Elo (válido no algoritmo de Luhn)

        // Cartões com dígito verificador inválido ou todos zeros
        XCTAssertFalse(PaymentValidationUtils.validateLuhn("4532015112830367"))
        XCTAssertFalse(PaymentValidationUtils.validateLuhn("1234567890123456"))
        XCTAssertFalse(PaymentValidationUtils.validateLuhn("0000000000000000"))
        XCTAssertFalse(PaymentValidationUtils.validateLuhn("123"))
    }

    func testCardBrandAutomaticDetectionByBin() {
        // Visa
        XCTAssertEqual(PaymentValidationUtils.detectCardBrand("4111 2222 3333 4444"), .visa)

        // Mastercard
        XCTAssertEqual(PaymentValidationUtils.detectCardBrand("5200 1234 5678 9012"), .mastercard)

        // Elo
        XCTAssertEqual(PaymentValidationUtils.detectCardBrand("4011 7812 3456 7890"), .elo)
        XCTAssertEqual(PaymentValidationUtils.detectCardBrand("5067 1234 5678 9012"), .elo)

        // Amex
        XCTAssertEqual(PaymentValidationUtils.detectCardBrand("3782 8224 6310 005"), .amex)

        // Hipercard
        XCTAssertEqual(PaymentValidationUtils.detectCardBrand("6062 8212 3456 7890"), .hipercard)

        // Desconhecido
        XCTAssertEqual(PaymentValidationUtils.detectCardBrand("9999 1234 5678 9012"), .unknown)
    }

    func testCardExpiryValidation() {
        // Futuro válido
        XCTAssertTrue(PaymentValidationUtils.validateExpiry("12/35"))
        XCTAssertTrue(PaymentValidationUtils.validateExpiry("06/30"))

        // Mês inválido
        XCTAssertFalse(PaymentValidationUtils.validateExpiry("13/30"))
        XCTAssertFalse(PaymentValidationUtils.validateExpiry("00/30"))

        // Passado expirado
        XCTAssertFalse(PaymentValidationUtils.validateExpiry("01/20"))
        XCTAssertFalse(PaymentValidationUtils.validateExpiry("05/19"))

        // Formato incompleto
        XCTAssertFalse(PaymentValidationUtils.validateExpiry("12"))
    }

    func testPixDynamicBrCodeGenerationAndChecksum() {
        let pixCode = PaymentValidationUtils.generatePixBrCode(
            pixKey: "contato@pizzariabellanapoli.com.br",
            amount: 89.90,
            merchantName: "Bella Napoli",
            merchantCity: "Sao Paulo",
            txId: "PED1042"
        )

        // Verificações do padrão EMV Pix
        XCTAssertTrue(pixCode.hasPrefix("000201"))
        XCTAssertTrue(pixCode.contains("BR.GOV.BCB.PIX"))
        XCTAssertTrue(pixCode.contains("contato@pizzariabellanapoli.com.br"))
        XCTAssertTrue(pixCode.contains("5303986")) // BRL
        XCTAssertTrue(pixCode.contains("540589.90")) // R$ 89.90
        XCTAssertTrue(pixCode.contains("5802BR")) // Brasil
        XCTAssertTrue(pixCode.contains("6304")) // Tag do CRC16

        // Checksum final de 4 caracteres
        let checksum = String(pixCode.suffix(4))
        XCTAssertEqual(checksum.count, 4)
        XCTAssertNotNil(UInt16(checksum, radix: 16))
    }

    func testOrderTimelineStepMappingFromStatus() {
        XCTAssertEqual(OrderTimelineStep.from(status: "pending_payment"), .confirmed)
        XCTAssertEqual(OrderTimelineStep.from(status: "received"), .confirmed)
        XCTAssertEqual(OrderTimelineStep.from(status: "confirmed"), .confirmed)

        XCTAssertEqual(OrderTimelineStep.from(status: "preparing"), .kitchen)

        XCTAssertEqual(OrderTimelineStep.from(status: "ready_for_pickup"), .inTransit)
        XCTAssertEqual(OrderTimelineStep.from(status: "in_transit"), .inTransit)

        XCTAssertEqual(OrderTimelineStep.from(status: "delivered"), .delivered)
        XCTAssertEqual(OrderTimelineStep.from(status: "completed"), .delivered)
    }

    func testCardNumberFormattingWithSpacing() {
        let formatted = PaymentValidationUtils.formatCardNumber("1234567890123456")
        XCTAssertEqual(formatted, "1234 5678 9012 3456")

        let partial = PaymentValidationUtils.formatCardNumber("123456")
        XCTAssertEqual(partial, "1234 56")
    }

    func testCardExpiryFormattingWithSlash() {
        XCTAssertEqual(PaymentValidationUtils.formatExpiryDate("1228"), "12/28")
        XCTAssertEqual(PaymentValidationUtils.formatExpiryDate("12"), "12")
    }
}
