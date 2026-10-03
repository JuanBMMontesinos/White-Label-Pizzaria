//
//  ClientModels.swift
//  PizzariaClient
//
//  Modelos de Domínio para a experiência de compra do Cliente SwiftUI
//

import SwiftUI
import Foundation

// MARK: - Categoria de Sabores
public enum FlavorCategory: String, CaseIterable, Identifiable, Codable, Sendable {
    case todas = "Todas"
    case tradicionais = "Tradicionais"
    case especiais = "Especiais"
    case doces = "Doces"

    public var id: String { rawValue }
    public var displayName: String { rawValue }

    public var iconName: String {
        switch self {
        case .todas: return "sparkles"
        case .tradicionais: return "flame.fill"
        case .especiais: return "star.fill"
        case .doces: return "heart.fill"
        }
    }
}

// MARK: - Tamanho de Pizza
public struct PizzaSize: Identifiable, Hashable, Codable, Sendable {
    public let id: String
    public let name: String
    public let slices: Int
    public let maxFlavors: Int
    public let basePrice: Double
    public let description: String

    public init(
        id: String,
        name: String,
        slices: Int,
        maxFlavors: Int,
        basePrice: Double,
        description: String
    ) {
        self.id = id
        self.name = name
        self.slices = slices
        self.maxFlavors = maxFlavors
        self.basePrice = basePrice
        self.description = description
    }

    public var diameterDescription: String {
        switch maxFlavors {
        case 1: return "20 cm • 4 fatias"
        case 2: return "30 cm • 6 fatias"
        case 3: return "35 cm • 8 fatias"
        case 4: return "40 cm • 12 fatias"
        default: return "\(slices) fatias"
        }
    }
}

// MARK: - Opção de Borda
public struct CrustOption: Identifiable, Hashable, Codable, Sendable {
    public let id: String
    public let type: String
    public let name: String
    public let additionalPrice: Double
    public let description: String

    public init(
        id: String,
        type: String,
        name: String,
        additionalPrice: Double,
        description: String
    ) {
        self.id = id
        self.type = type
        self.name = name
        self.additionalPrice = additionalPrice
        self.description = description
    }
}

// MARK: - Sabor de Pizza
public struct ClientPizzaFlavor: Identifiable, Hashable, Codable, Sendable {
    public let id: String
    public let name: String
    public let category: FlavorCategory
    public let description: String
    public let additionalPrice: Double
    public let imageUrl: String
    public let ingredients: [String]
    public let isPopular: BooleanLiteralType
    public let hexColor: String

    public init(
        id: String,
        name: String,
        category: FlavorCategory,
        description: String,
        additionalPrice: Double = 0.0,
        imageUrl: String,
        ingredients: [String] = [],
        isPopular: Bool = false,
        hexColor: String = "#FA6F29"
    ) {
        self.id = id
        self.name = name
        self.category = category
        self.description = description
        self.additionalPrice = additionalPrice
        self.imageUrl = imageUrl
        self.ingredients = ingredients
        self.isPopular = isPopular
        self.hexColor = hexColor
    }

    public var sliceColor: Color {
        Color(hex: hexColor)
    }
}

// MARK: - Fatias / Frações Selecionadas
public struct FractionSlot: Identifiable, Hashable, Sendable {
    public let id: String
    public let slotIndex: Int
    public let fractionLabel: String
    public var flavor: ClientPizzaFlavor?
    public var notes: String

    public init(
        id: String = UUID().uuidString,
        slotIndex: Int,
        fractionLabel: String,
        flavor: ClientPizzaFlavor? = nil,
        notes: String = ""
    ) {
        self.id = id
        self.slotIndex = slotIndex
        self.fractionLabel = fractionLabel
        self.flavor = flavor
        self.notes = notes
    }
}

// MARK: - Item do Carrinho
public struct ClientCartItem: Identifiable, Hashable, Sendable {
    public let id: String
    public var title: String
    public var size: PizzaSize
    public var crust: CrustOption
    public var fractions: [FractionSlot]
    public var quantity: Int
    public var unitPrice: Double
    public var imageUrl: String

    public init(
        id: String = UUID().uuidString,
        title: String,
        size: PizzaSize,
        crust: CrustOption,
        fractions: [FractionSlot],
        quantity: Int = 1,
        unitPrice: Double,
        imageUrl: String
    ) {
        self.id = id
        self.title = title
        self.size = size
        self.crust = crust
        self.fractions = fractions
        self.quantity = quantity
        self.unitPrice = unitPrice
        self.imageUrl = imageUrl
    }

    public var subtotal: Double {
        unitPrice * Double(quantity)
    }

    public var flavorsSummary: String {
        let validFractions = fractions.compactMap { $0.flavor }
        if validFractions.isEmpty {
            return "Sabor não selecionado"
        }
        if fractions.count == 1 {
            return fractions.first?.flavor?.name ?? ""
        }
        return fractions.map { slot in
            let flavorName = slot.flavor?.name ?? "Em branco"
            return "\(slot.fractionLabel) \(flavorName)"
        }.joined(separator: " + ")
    }

    public var observationsSummary: String {
        fractions
            .filter { !$0.notes.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty }
            .map { "\($0.fractionLabel) (\($0.flavor?.name ?? "")): \($0.notes)" }
            .joined(separator: "; ")
    }

    /// Maior sabor entre as frações para exibição da regra de cobrança
    public var highestFlavor: ClientPizzaFlavor? {
        fractions.compactMap { $0.flavor }
            .max(by: { $0.additionalPrice < $1.additionalPrice })
    }
}

// MARK: - Método de Pagamento
public enum PaymentMethodType: String, CaseIterable, Identifiable, Sendable {
    case applePay = "apple_pay"
    case pix = "pix"
    case creditCard = "credit_card"

    public var id: String { rawValue }

    public var displayName: String {
        switch self {
        case .applePay: return "Apple Pay"
        case .pix: return "Pix Instantâneo"
        case .creditCard: return "Cartão de Crédito"
        }
    }

    public var iconName: String {
        switch self {
        case .applePay: return "apple.logo"
        case .pix: return "bolt.shield.fill"
        case .creditCard: return "creditcard.fill"
        }
    }

    public var subtitle: String {
        switch self {
        case .applePay: return "Rápido, seguro e biométrico"
        case .pix: return "Aprovação em segundos com QR Code"
        case .creditCard: return "Pague em até 3x sem juros"
        }
    }
}
