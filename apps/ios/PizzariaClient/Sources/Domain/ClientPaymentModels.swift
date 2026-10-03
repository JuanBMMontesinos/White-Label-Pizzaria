//
//  ClientPaymentModels.swift
//  PizzariaMobile
//
//  Modelos e Validações de Pagamento e Rastreamento em Tempo Real
//

import SwiftUI
import Foundation

// MARK: - Bandeiras de Cartão
public enum CardBrand: String, CaseIterable, Identifiable, Sendable {
    case visa = "Visa"
    case mastercard = "Mastercard"
    case elo = "Elo"
    case amex = "American Express"
    case hipercard = "Hipercard"
    case unknown = "Cartão de Crédito"

    public var id: String { rawValue }
    public var brandName: String { rawValue }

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
        case .visa: return Color(hex: "#1A1F71")
        case .mastercard: return Color(hex: "#EB001B")
        case .elo: return Color(hex: "#FFB300")
        case .amex: return Color(hex: "#007BC1")
        case .hipercard: return Color(hex: "#B31B1B")
        case .unknown: return Color.Pizzaria.textMutedLight
        }
    }
}

// MARK: - Utilitários de Validação e Formatação
public struct PaymentValidationUtils: Sendable {

    /// Validação de Número de Cartão pelo Algoritmo de Luhn (Módulo 10)
    public static func validateLuhn(_ cardNumber: String) -> Bool {
        let clean = cardNumber.filter { $0.isNumber }
        guard clean.count >= 13 && clean.count <= 19 else { return false }
        guard !clean.allSatisfy({ $0 == "0" }) else { return false }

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

    /// Detecção automática da Bandeira por BIN
    public static func detectCardBrand(_ cardNumber: String) -> CardBrand {
        let clean = cardNumber.filter { $0.isNumber }
        guard !clean.isEmpty else { return .unknown }

        // Elo
        let eloPrefixes = [
            "4011", "4389", "5041", "5067", "5090", "6277", "6362", "6363",
            "6504", "6509", "506699", "6550", "6516"
        ]
        if eloPrefixes.contains(where: { clean.hasPrefix($0) }) {
            return .elo
        }

        // Hipercard
        if clean.hasPrefix("606282") || clean.hasPrefix("3841") {
            return .hipercard
        }

        // Amex
        if clean.hasPrefix("34") || clean.hasPrefix("37") {
            return .amex
        }

        // Visa
        if clean.hasPrefix("4") {
            return .visa
        }

        // Mastercard
        if clean.count >= 2, let p2 = Int(clean.prefix(2)), (51...55).contains(p2) {
            return .mastercard
        }
        if clean.count >= 4, let p4 = Int(clean.prefix(4)), (2221...2720).contains(p4) {
            return .mastercard
        }

        return .unknown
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

        if year2Digits > currentYear {
            return true
        } else if year2Digits == currentYear {
            return month >= currentMonth
        } else {
            return false
        }
    }

    /// Formatação do número com espaço a cada 4 dígitos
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

    /// Cálculo CRC16-CCITT para Pix BRCode
    private static func crc16(_ payload: String) -> String {
        var crc: UInt16 = 0xFFFF
        for char in payload.utf8 {
            crc ^= UInt16(char) << 8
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

    /// Geração do código Pix Copia-e-Cola Dinâmico EMV
    public static func generatePixBrCode(
        pixKey: String,
        amount: Double,
        merchantName: String,
        merchantCity: String,
        txId: String
    ) -> String {
        let cleanKey = pixKey.trimmingCharacters(in: .whitespacesAndNewlines)
        let cleanName = String(merchantName.folding(options: .diacriticInsensitive, locale: .current).prefix(25))
        let cleanCity = String(merchantCity.folding(options: .diacriticInsensitive, locale: .current).prefix(15))
        let cleanTxId = String(txId.replacingOccurrences(of: "[^A-Za-z0-9]", with: "", options: .regularExpression).prefix(25))

        let formattedAmount = String(format: "%.2f", amount)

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
}

// MARK: - Etapas da Linha do Tempo Visual
public enum OrderTimelineStep: Int, CaseIterable, Identifiable, Sendable {
    case confirmed = 0
    case kitchen = 1
    case inTransit = 2
    case delivered = 3

    public var id: Int { rawValue }

    public var title: String {
        switch self {
        case .confirmed: return "Pedido Confirmado"
        case .kitchen: return "Na Cozinha / Forno"
        case .inTransit: return "Saiu para Entrega"
        case .delivered: return "Pedido Entregue"
        }
    }

    public var subtitle: String {
        switch self {
        case .confirmed: return "Pagamento recebido e comanda registrada"
        case .kitchen: return "Massa aberta artesanalmente e assando no forno a lenha"
        case .inTransit: return "Entregador a caminho da sua residência"
        case .delivered: return "Pedido entregue com sucesso. Bom apetite!"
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
public struct CourierDetails: Identifiable, Hashable, Sendable {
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
public struct OrderTrackingState: Identifiable, Sendable {
    public let id: String
    public var orderId: String { id }
    public var orderNumber: String
    public var status: String
    public var currentStep: OrderTimelineStep
    public var courier: CourierDetails?
    public var estimatedMinutes: Int
    public var totalAmount: Double
    public var deliveryAddress: String
    public var isLive: BooleanLiteralType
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
        self.isLive = isLive
        self.lastUpdateFormatted = lastUpdateFormatted
    }
}
