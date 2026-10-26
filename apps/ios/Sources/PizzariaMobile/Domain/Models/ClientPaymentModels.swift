//
//  ClientPaymentModels.swift
//  PizzariaMobile
//
//  Modelos e Validações de Pagamento, Frete Dinâmico, CEP, Pix EMV (CRC16-CCITT) e Rastreamento
//

import SwiftUI
import Foundation

// MARK: - Resultado do Cálculo de Frete Dinâmico
public struct DeliveryFreightResult: Equatable, Hashable, Codable, Sendable {
    public let fee: Double
    public let baseFee: Double
    public let peakSurcharge: Double
    public let estimatedMinutes: Int
    public let freeShipping: Bool

    public init(
        fee: Double,
        baseFee: Double = 0.0,
        peakSurcharge: Double = 0.0,
        estimatedMinutes: Int = 35,
        freeShipping: Bool = false
    ) {
        self.fee = fee
        self.baseFee = baseFee
        self.peakSurcharge = peakSurcharge
        self.estimatedMinutes = estimatedMinutes
        self.freeShipping = freeShipping
    }
}

// MARK: - Resposta de Endereço ViaCEP
public struct ViaCepAddress: Codable, Equatable, Hashable, Sendable {
    public let cep: String
    public let logradouro: String
    public let complemento: String?
    public let bairro: String
    public let localidade: String
    public let uf: String
    public let erro: Bool?

    public init(
        cep: String,
        logradouro: String,
        complemento: String? = nil,
        bairro: String,
        localidade: String,
        uf: String,
        erro: Bool? = nil
    ) {
        self.cep = cep
        self.logradouro = logradouro
        self.complemento = complemento
        self.bairro = bairro
        self.localidade = localidade
        self.uf = uf
        self.erro = erro
    }
}

// MARK: - Bandeiras de Cartão
public enum CardBrand: String, CaseIterable, Identifiable, Codable, Sendable {
    case visa = "Visa"
    case mastercard = "Mastercard"
    case elo = "Elo"
    case amex = "American Express"
    case hipercard = "Hipercard"
    case unknown = "Cartão de Crédito"

    public var id: String { rawValue }
    public var brandName: String { rawValue }

    public var cvvLength: Int {
        switch self {
        case .amex: return 4
        default: return 3
        }
    }

    public var maxDigits: Int {
        switch self {
        case .amex: return 15
        default: return 16
        }
    }

    public var iconName: String {
        switch self {
        case .visa: return "creditcard.fill"
        case .mastercard: return "creditcard.and.123"
        case .elo: return "creditcard.circle.fill"
        case .amex: return "creditcard.fill"
        case .hipercard: return "creditcard.fill"
        case .unknown: return "creditcard"
        }
    }

    public var brandColor: Color {
        switch self {
        case .visa: return Color(hex: "#1434CB")
        case .mastercard: return Color(hex: "#EB001B")
        case .elo: return Color(hex: "#FFB300")
        case .amex: return Color(hex: "#006FCF")
        case .hipercard: return Color(hex: "#991B1B")
        case .unknown: return Color.Pizzaria.textMutedLight
        }
    }
}

// MARK: - Utilitários de Validação e Formatação
public struct PaymentValidationUtils: Sendable {

    /// Validação de Número de Cartão pelo Algoritmo de Luhn (Módulo 10).
    /// Rejeita sequências de zeros ou dígitos todos repetidos e valida entre 13 e 19 dígitos.
    public static func isValidLuhn(_ cardNumber: String) -> Bool {
        let clean = cardNumber.filter { $0.isNumber }
        guard clean.count >= 13 && clean.count <= 19 else { return false }
        guard Set(clean).count > 1 else { return false }

        var sum = 0
        var alternate = false

        for char in clean.reversed() {
            guard var n = Int(String(char)) else { return false }
            if alternate {
                n *= 2
                if n > 9 {
                    n -= 9
                }
            }
            sum += n
            alternate.toggle()
        }

        return sum % 10 == 0
    }

    public static func validateLuhn(_ cardNumber: String) -> Bool {
        return isValidLuhn(cardNumber)
    }

    /// Detecção automática da Bandeira por BIN.
    /// IMPORTANTE: Verifica Elo e Hipercard (606282, 3841) antes de Amex, Visa e Mastercard.
    public static func detectCardBrand(_ cardNumber: String) -> CardBrand {
        let clean = cardNumber.filter { $0.isNumber }
        guard !clean.isEmpty else { return .unknown }

        // 1. Elo (deve vir antes de Visa por compartilhar prefixos iniciados em 4 como 4011, 4389, 4514)
        let eloPrefixes = [
            "4011", "431274", "4389", "4514", "4576",
            "5041", "506699", "5067", "5090",
            "6277", "6362", "6363",
            "6500", "6504", "6505", "6507", "6509", "6516", "6550"
        ]
        if eloPrefixes.contains(where: { clean.hasPrefix($0) }) {
            return .elo
        }

        // 2. Hipercard
        if clean.hasPrefix("606282") || clean.hasPrefix("3841") {
            return .hipercard
        }

        // 3. American Express
        if clean.hasPrefix("34") || clean.hasPrefix("37") {
            return .amex
        }

        // 4. Visa
        if clean.hasPrefix("4") {
            return .visa
        }

        // 5. Mastercard
        if clean.count >= 2, let p2 = Int(clean.prefix(2)), (51...55).contains(p2) {
            return .mastercard
        }
        if clean.count >= 4, let p4 = Int(clean.prefix(4)), (2221...2720).contains(p4) {
            return .mastercard
        }

        return .unknown
    }

    /// Validação do código de segurança CVV contextual por bandeira (4 dígitos para Amex, 3 para demais)
    public static func isValidCvv(_ cvv: String, brand: CardBrand) -> Bool {
        let clean = cvv.filter { $0.isNumber }
        if brand == .amex {
            return clean.count == 4
        }
        return clean.count == 3
    }

    /// Validação da Data de Validade MM/YY
    public static func validateExpiry(_ expiry: String) -> Bool {
        let clean = expiry.filter { $0.isNumber }
        guard clean.count == 4 else { return false }

        guard let month = Int(clean.prefix(2)),
              let year2Digits = Int(clean.suffix(2)),
              (1...12).contains(month) else {
            return false
        }

        let calendar = Calendar.current
        let currentYear = calendar.component(.year, from: Date()) % 100
        let currentMonth = calendar.component(.month, from: Date())

        if year2Digits > currentYear + 25 {
            return false
        } else if year2Digits > currentYear {
            return true
        } else if year2Digits == currentYear {
            return month >= currentMonth
        } else {
            return false
        }
    }

    /// Formatação do número com espaço a cada 4 dígitos (ou 4-6-5 para Amex)
    public static func formatCardNumber(_ input: String) -> String {
        let clean = String(input.filter { $0.isNumber }.prefix(16))
        var formatted = ""
        for (index, char) in clean.enumerated() {
            if index > 0 && index % 4 == 0 {
                formatted.append(" ")
            }
            formatted.append(char)
        }
        return formatted
    }

    /// Formatação de validade com barra MM/YY
    public static func formatExpiryDate(_ input: String) -> String {
        let clean = String(input.filter { $0.isNumber }.prefix(4))
        if clean.count > 2 {
            let month = clean.prefix(2)
            let year = clean.suffix(clean.count - 2)
            return "\(month)/\(year)"
        }
        return clean
    }

    /// Formatação de CEP brasileiro (00000-000)
    public static func formatCep(_ input: String) -> String {
        let clean = String(input.filter { $0.isNumber }.prefix(8))
        if clean.count > 5 {
            return "\(clean.prefix(5))-\(clean.suffix(clean.count - 5))"
        }
        return clean
    }

    /// Formatação de telefone / WhatsApp ((11) 99999-9999)
    public static func formatPhone(_ input: String) -> String {
        let clean = String(input.filter { $0.isNumber }.prefix(11))
        if clean.count <= 2 {
            return clean
        } else if clean.count <= 7 {
            let ddd = clean.prefix(2)
            let rest = clean.suffix(clean.count - 2)
            return "(\(ddd)) \(rest)"
        } else {
            let ddd = clean.prefix(2)
            let midCount = clean.count == 11 ? 5 : 4
            let midStart = clean.index(clean.startIndex, offsetBy: 2)
            let midEnd = clean.index(midStart, offsetBy: midCount)
            let mid = clean[midStart..<midEnd]
            let end = clean[midEnd...]
            return "(\(ddd)) \(mid)-\(end)"
        }
    }

    /// Cálculo de Frete Dinâmico com regra de Retirada, Frete Grátis (>= R$ 120,00), variação por CEP e Taxa de Pico
    public static func calculateDeliveryFreight(
        subtotal: Double,
        cep: String,
        baseFee: Double = 7.50,
        peakSurcharge: Double = 0.0,
        deliveryMode: DeliveryMode = .delivery
    ) -> DeliveryFreightResult {
        if deliveryMode == .pickup {
            return DeliveryFreightResult(
                fee: 0.0,
                baseFee: 0.0,
                peakSurcharge: 0.0,
                estimatedMinutes: 25,
                freeShipping: true
            )
        }

        let safePeak = max(0.0, peakSurcharge)

        if subtotal >= 120.0 {
            let finalFee = DynamicPricingEngine.roundCurrency(safePeak)
            return DeliveryFreightResult(
                fee: finalFee,
                baseFee: 0.0,
                peakSurcharge: safePeak,
                estimatedMinutes: 40,
                freeShipping: true
            )
        }

        let cleanCep = cep.filter { $0.isNumber }
        let lastDigit = cleanCep.last.flatMap { Int(String($0)) } ?? 0
        let variation = Double(lastDigit % 3) * 1.50
        let calculatedBase = DynamicPricingEngine.roundCurrency(baseFee + variation)
        let finalFee = DynamicPricingEngine.roundCurrency(calculatedBase + safePeak)
        let estimatedMinutes = 35 + (lastDigit % 4) * 5

        return DeliveryFreightResult(
            fee: finalFee,
            baseFee: calculatedBase,
            peakSurcharge: safePeak,
            estimatedMinutes: estimatedMinutes,
            freeShipping: false
        )
    }

    /// Regra Antifraude Takeaway: bloqueia pagamento na entrega (.cashOnDelivery) quando deliveryMode == .pickup
    public static func isPaymentMethodAllowed(
        _ method: PaymentMethodType,
        for deliveryMode: DeliveryMode
    ) -> Bool {
        if deliveryMode == .pickup && method == .cashOnDelivery {
            return false
        }
        return true
    }

    /// Cálculo CRC16-CCITT (polinômio 0x1021, inicial 0xFFFF) para Pix BRCode BACEN
    public static func crc16(_ payload: String) -> String {
        var crc: UInt16 = 0xFFFF
        for byte in payload.utf8 {
            crc ^= UInt16(byte) << 8
            for _ in 0..<8 {
                if (crc & 0x8000) != 0 {
                    crc = (crc << 1) ^ 0x1021
                } else {
                    crc = crc << 1
                }
            }
        }
        return String(format: "%04X", crc)
    }

    private static func formatTlv(tag: String, value: String) -> String {
        let len = String(format: "%02d", value.count)
        return "\(tag)\(len)\(value)"
    }

    private static func stripAccents(_ text: String) -> String {
        let folded = text
            .folding(options: .diacriticInsensitive, locale: Locale(identifier: "pt_BR"))
            .trimmingCharacters(in: .whitespacesAndNewlines)
        let asciiOnly = folded.unicodeScalars.filter { $0.isASCII }.map { Character($0) }
        return String(asciiOnly)
    }

    /// Geração do código Pix Copia-e-Cola Dinâmico EMV com CRC16-CCITT real e remoção de acentos
    public static func generatePixPayload(
        pixKey: String,
        amount: Double,
        merchantName: String,
        merchantCity: String = "Sao Paulo",
        txId: String = "PEDIDOPIZZA"
    ) -> String {
        let cleanKey = pixKey.trimmingCharacters(in: .whitespacesAndNewlines)
        let cleanName = String(stripAccents(merchantName).prefix(25))
        let cleanCity = String(stripAccents(merchantCity).prefix(15))
        let cleanTxId = String(txId.replacingOccurrences(of: "[^A-Za-z0-9]", with: "", options: .regularExpression).prefix(25))

        let formattedAmount = String(format: "%.2f", max(0.0, amount))

        let guiTlv = formatTlv(tag: "00", value: "BR.GOV.BCB.PIX")
        let keyTlv = formatTlv(tag: "01", value: cleanKey)
        let merchantAccountInfo = formatTlv(tag: "26", value: "\(guiTlv)\(keyTlv)")

        let payloadNoCrc =
            formatTlv(tag: "00", value: "01") +
            merchantAccountInfo +
            formatTlv(tag: "52", value: "0000") +
            formatTlv(tag: "53", value: "986") +
            formatTlv(tag: "54", value: formattedAmount) +
            formatTlv(tag: "58", value: "BR") +
            formatTlv(tag: "59", value: cleanName.isEmpty ? "PIZZARIA" : cleanName) +
            formatTlv(tag: "60", value: cleanCity.isEmpty ? "SAO PAULO" : cleanCity) +
            formatTlv(tag: "62", value: formatTlv(tag: "05", value: cleanTxId.isEmpty ? "PEDIDOPIZZA" : cleanTxId)) +
            "6304"

        let checksum = crc16(payloadNoCrc)
        return "\(payloadNoCrc)\(checksum)"
    }

    public static func generatePixBrCode(
        pixKey: String,
        amount: Double,
        merchantName: String,
        merchantCity: String = "Sao Paulo",
        txId: String = "PEDIDOPIZZA"
    ) -> String {
        return generatePixPayload(
            pixKey: pixKey,
            amount: amount,
            merchantName: merchantName,
            merchantCity: merchantCity,
            txId: txId
        )
    }
}

// MARK: - Etapas da Linha do Tempo Visual
public enum OrderTimelineStep: Int, CaseIterable, Identifiable, Codable, Sendable {
    case confirmed = 0
    case kitchen = 1
    case inTransit = 2
    case delivered = 3

    public var id: Int { rawValue }

    public var title: String {
        title(for: .delivery)
    }

    public func title(for deliveryMode: DeliveryMode) -> String {
        switch self {
        case .confirmed:
            return "Pedido Confirmado"
        case .kitchen:
            return "Na Cozinha / Forno"
        case .inTransit:
            return deliveryMode == .pickup ? "Pronto para Retirada" : "Saiu para Entrega"
        case .delivered:
            return deliveryMode == .pickup ? "Pedido Retirado" : "Pedido Entregue"
        }
    }

    public var subtitle: String {
        subtitle(for: .delivery)
    }

    public func subtitle(for deliveryMode: DeliveryMode) -> String {
        switch self {
        case .confirmed:
            return "Pagamento recebido e comanda registrada"
        case .kitchen:
            return "Massa aberta artesanalmente e assando no forno a lenha"
        case .inTransit:
            return deliveryMode == .pickup
                ? "Seu pedido está quentinho aguardando você no balcão da loja"
                : "Entregador a caminho da sua residência"
        case .delivered:
            return deliveryMode == .pickup
                ? "Pedido retirado no balcão. Bom apetite!"
                : "Pedido entregue com sucesso. Bom apetite!"
        }
    }

    public var iconName: String {
        switch self {
        case .confirmed: return "checkmark.circle.fill"
        case .kitchen: return "flame.fill"
        case .inTransit: return "bicycle"
        case .delivered: return "gift.fill"
        }
    }

    public static func from(status: String) -> OrderTimelineStep {
        switch status.lowercased() {
        case "pending_payment", "received", "confirmed":
            return .confirmed
        case "preparing":
            return .kitchen
        case "ready_for_pickup", "in_transit":
            return .inTransit
        case "delivered", "completed":
            return .delivered
        default:
            return .confirmed
        }
    }
}

// MARK: - Dados do Entregador
public struct CourierDetails: Identifiable, Hashable, Codable, Sendable {
    public let id: String
    public let name: String
    public let phone: String?
    public let vehicle: String?
    public let photoUrl: String?

    public init(
        id: String = UUID().uuidString,
        name: String,
        phone: String? = nil,
        vehicle: String? = nil,
        photoUrl: String? = nil
    ) {
        self.id = id
        self.name = name
        self.phone = phone
        self.vehicle = vehicle
        self.photoUrl = photoUrl
    }
}

// MARK: - Estado de Rastreamento de Pedido
public struct OrderTrackingState: Identifiable, Equatable, Codable, Sendable {
    public let id: String
    public var orderId: String { id }
    public var orderNumber: String
    public var status: String
    public var currentStep: OrderTimelineStep
    public var courier: CourierDetails?
    public var estimatedMinutes: Int
    public var totalAmount: Double
    public var deliveryAddress: String
    public var deliveryMode: DeliveryMode
    public var isLive: Bool
    public var lastUpdateFormatted: String

    public init(
        orderId: String = UUID().uuidString,
        orderNumber: String = "#1042",
        status: String = "confirmed",
        currentStep: OrderTimelineStep = .confirmed,
        courier: CourierDetails? = nil,
        estimatedMinutes: Int = 35,
        totalAmount: Double = 89.90,
        deliveryAddress: String = "Rua das Laranjeiras, 320 - Jardins",
        deliveryMode: DeliveryMode = .delivery,
        isLive: Bool = true,
        lastUpdateFormatted: String = "Agora mesmo"
    ) {
        self.id = orderId
        self.orderNumber = orderNumber
        self.status = status
        self.currentStep = currentStep
        self.courier = courier
        self.estimatedMinutes = estimatedMinutes
        self.totalAmount = totalAmount
        self.deliveryAddress = deliveryAddress
        self.deliveryMode = deliveryMode
        self.isLive = isLive
        self.lastUpdateFormatted = lastUpdateFormatted
    }
}
