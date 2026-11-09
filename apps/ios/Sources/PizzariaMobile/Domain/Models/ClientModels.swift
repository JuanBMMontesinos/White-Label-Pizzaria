//
//  ClientModels.swift
//  PizzariaMobile
//
//  Modelos de Domínio para a experiência de compra do Cliente SwiftUI
//  Sincronizado com apps/web-client (Multi-Tenant, Dynamic Pricing, Fracionamento e Checkout).
//

import SwiftUI
import Foundation

// MARK: - Regra de Precificação de Pizzas Fracionadas
public enum PricingRuleType: String, Codable, CaseIterable, Identifiable, Sendable {
    case highest = "highest"
    case weightedAverage = "weighted_average"

    public var id: String { rawValue }

    public var badgeText: String {
        switch self {
        case .highest:
            return "Maior Sabor"
        case .weightedAverage:
            return "Média Ponderada"
        }
    }

    public var title: String {
        switch self {
        case .highest:
            return "Cobrado pelo sabor de maior valor"
        case .weightedAverage:
            return "Cobrado pela média ponderada dos sabores"
        }
    }

    public var explanation: String {
        switch self {
        case .highest:
            return "Em pizzas meio a meio ou com múltiplos sabores, o adicional cobrado é referente ao sabor mais nobre selecionado."
        case .weightedAverage:
            return "Em pizzas meio a meio ou com múltiplos sabores, o valor adicional é calculado proporcionalmente à fração de cada sabor."
        }
    }
}

// MARK: - Eventos de Precificação Dinâmica (Oferta Relâmpago & Modulação de Pico)
public enum DynamicPricingEventType: String, Codable, Sendable {
    case flashSaleIdle = "FLASH_SALE_IDLE"
    case peakModulation = "PEAK_MODULATION"
}

public struct ActiveDynamicPricingState: Codable, Equatable, Hashable, Sendable {
    public var type: DynamicPricingEventType
    public var title: String
    public var description: String
    public var discountPercent: Int
    public var targetFlavors: [String]
    public var targetProductIds: [String]
    public var peakDeliverySurcharge: Double
    public var addedWaitMinutes: Int
    public var expiresAt: Date?
    public var activatedAt: String?

    public init(
        type: DynamicPricingEventType,
        title: String,
        description: String,
        discountPercent: Int = 0,
        targetFlavors: [String] = [],
        targetProductIds: [String] = [],
        peakDeliverySurcharge: Double = 0.0,
        addedWaitMinutes: Int = 0,
        expiresAt: Date? = nil,
        activatedAt: String? = nil
    ) {
        self.type = type
        self.title = title
        self.description = description
        self.discountPercent = discountPercent
        self.targetFlavors = targetFlavors
        self.targetProductIds = targetProductIds
        self.peakDeliverySurcharge = peakDeliverySurcharge
        self.addedWaitMinutes = addedWaitMinutes
        self.expiresAt = expiresAt
        self.activatedAt = activatedAt
    }
}

// MARK: - Identidade e Configuração Multi-Tenant (White-Label)
public struct TenantChannels: Hashable, Codable, Sendable {
    public var whatsappEnabled: Bool
    public var whatsappPhoneNumber: String?
    public var whatsappPhoneNumberClean: String?
    public var telegramEnabled: Bool
    public var telegramBotUsername: String?
    public var agentName: String
    public var agentWelcomeMessage: String?
    public var allowAiOrders: Bool

    public init(
        whatsappEnabled: Bool = true,
        whatsappPhoneNumber: String? = "+55 (11) 99999-8888",
        whatsappPhoneNumberClean: String? = "5511999998888",
        telegramEnabled: Bool = true,
        telegramBotUsername: String? = "PizzariaLuigiBot",
        agentName: String = "Luigi",
        agentWelcomeMessage: String? = "Olá! Sou o Luigi, atendente virtual da pizzaria. Como posso te ajudar hoje?",
        allowAiOrders: Bool = true
    ) {
        self.whatsappEnabled = whatsappEnabled
        self.whatsappPhoneNumber = whatsappPhoneNumber
        self.whatsappPhoneNumberClean = whatsappPhoneNumberClean
        self.telegramEnabled = telegramEnabled
        self.telegramBotUsername = telegramBotUsername
        self.agentName = agentName
        self.agentWelcomeMessage = agentWelcomeMessage
        self.allowAiOrders = allowAiOrders
    }
}

public struct TenantBrand: Identifiable, Hashable, Codable, Sendable {
    public let id: String
    public var slug: String
    public var name: String
    public var subtitle: String
    public var phone: String
    public var address: String
    public var city: String
    public var pixKey: String
    public var primaryColorHex: String
    public var secondaryColorHex: String
    public var logoUrl: String?
    public var isOpen: Bool
    public var isSuspended: Bool
    public var suspensionReason: String?
    public var operatingStatusText: String
    public var estimatedDeliveryTime: String
    public var deliveryFee: Double
    public var originalDeliveryFee: Double?
    public var minimumOrder: Double
    public var rating: Double
    public var pricingRule: PricingRuleType
    public var activeDynamicPricing: ActiveDynamicPricingState?
    public var isDedicatedApp: Bool
    public var channels: TenantChannels

    public init(
        id: String = "11111111-1111-1111-1111-111111111111",
        slug: String = "bella-napoli",
        name: String = "Bella Napoli Pizzaria",
        subtitle: String = "Forno a lenha • Tradição Napolitana",
        phone: String = "5511999998888",
        address: String = "Rua das Laranjeiras, 320 - Jardins, São Paulo - SP",
        city: String = "Sao Paulo",
        pixKey: String = "contato@pizzariabellanapoli.com.br",
        primaryColorHex: String = "#FA6F29",
        secondaryColorHex: String = "#23160F",
        logoUrl: String? = "https://images.unsplash.com/photo-1513104890138-7c749659a591?auto=format&fit=crop&w=400&q=80",
        isOpen: Bool = true,
        isSuspended: Bool = false,
        suspensionReason: String? = nil,
        operatingStatusText: String = "Aberto agora • Fecha às 23:30",
        estimatedDeliveryTime: String = "30 - 45 min",
        deliveryFee: Double = 7.50,
        originalDeliveryFee: Double? = nil,
        minimumOrder: Double = 40.0,
        rating: Double = 4.9,
        pricingRule: PricingRuleType = .highest,
        activeDynamicPricing: ActiveDynamicPricingState? = nil,
        isDedicatedApp: Bool = true,
        channels: TenantChannels = TenantChannels()
    ) {
        self.id = id
        self.slug = slug
        self.name = name
        self.subtitle = subtitle
        self.phone = phone
        self.address = address
        self.city = city
        self.pixKey = pixKey
        self.primaryColorHex = primaryColorHex
        self.secondaryColorHex = secondaryColorHex
        self.logoUrl = logoUrl
        self.isOpen = isOpen
        self.isSuspended = isSuspended
        self.suspensionReason = suspensionReason
        self.operatingStatusText = operatingStatusText
        self.estimatedDeliveryTime = estimatedDeliveryTime
        self.deliveryFee = deliveryFee
        self.originalDeliveryFee = originalDeliveryFee
        self.minimumOrder = minimumOrder
        self.rating = rating
        self.pricingRule = pricingRule
        self.activeDynamicPricing = activeDynamicPricing
        self.isDedicatedApp = isDedicatedApp
        self.channels = channels
    }

    public var peakSurcharge: Double {
        guard let pricing = activeDynamicPricing, pricing.type == .peakModulation else {
            return 0.0
        }
        return pricing.peakDeliverySurcharge
    }
}

public typealias TenantInfo = TenantBrand

// MARK: - Resolvedor e Normalizador de Slugs Multi-Tenant
public enum TenantResolver: Sendable {
    public static let defaultTenantSlug = "bella-napoli"

    /// Normaliza slugs legados e aliases para os slugs canônicos do Supabase e preserva slugs dinâmicos do Onboarding
    public static func normalizeTenantSlug(_ slug: String) -> String {
        let raw = slug.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
        guard !raw.isEmpty else {
            return defaultTenantSlug
        }

        let allowed = CharacterSet.alphanumerics
        let parts = raw.components(separatedBy: allowed.inverted).filter { !$0.isEmpty }
        let clean = parts.joined(separator: "-")
        guard !clean.isEmpty else {
            return defaultTenantSlug
        }

        if clean == "pizzaria-teste" || clean == "pizzaria-teste-online" {
            return "pizzaria-teste-online"
        }
        if clean.contains("corleone") {
            return "don-corleone-pizzaria"
        }
        if clean.contains("napoletana") {
            return "forneria-napoletana"
        }
        if clean == "bella-napoli" {
            return "bella-napoli"
        }
        return clean
    }
}

// MARK: - Categoria Dinâmica e Enum de Sabores
public struct CategoryTabItem: Identifiable, Hashable, Codable, Sendable {
    public let id: String
    public let slug: String
    public let name: String
    public let sortOrder: Int
    public let iconName: String

    public init(
        id: String,
        slug: String,
        name: String,
        sortOrder: Int = 0,
        iconName: String = "sparkles"
    ) {
        self.id = id
        self.slug = slug
        self.name = name
        self.sortOrder = sortOrder
        self.iconName = iconName
    }
}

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
    public let isDefault: Bool

    public init(
        id: String,
        type: String,
        name: String,
        additionalPrice: Double,
        description: String,
        isDefault: Bool = false
    ) {
        self.id = id
        self.type = type
        self.name = name
        self.additionalPrice = additionalPrice
        self.description = description
        self.isDefault = isDefault
    }
}

// MARK: - Sabor de Pizza
public struct ClientPizzaFlavor: Identifiable, Hashable, Codable, Sendable {
    public let id: String
    public let name: String
    public let category: FlavorCategory
    public let description: String
    public var additionalPrice: Double
    public let imageUrl: String
    public let ingredients: [String]
    public let isPopular: Bool
    public let hexColor: String
    public var minCostPrice: Double
    public var isFlashSale: Bool
    public var discountPercent: Int
    public var savingsAmount: Double
    public var originalAdditionalPrice: Double?

    public init(
        id: String,
        name: String,
        category: FlavorCategory,
        description: String,
        additionalPrice: Double = 0.0,
        imageUrl: String,
        ingredients: [String] = [],
        isPopular: Bool = false,
        hexColor: String = "#FA6F29",
        minCostPrice: Double = 32.0,
        isFlashSale: Bool = false,
        discountPercent: Int = 0,
        savingsAmount: Double = 0.0,
        originalAdditionalPrice: Double? = nil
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
        self.minCostPrice = minCostPrice
        self.isFlashSale = isFlashSale
        self.discountPercent = discountPercent
        self.savingsAmount = savingsAmount
        self.originalAdditionalPrice = originalAdditionalPrice
    }

    public var sliceColor: Color {
        Color(hex: hexColor)
    }
}

// MARK: - Motor de Precificação Dinâmica e Floor Price Guardrail
public struct FloorPriceResult: Equatable, Hashable, Codable, Sendable {
    public let finalPrice: Double
    public let effectiveDiscountPercent: Double
    public let savingsAmount: Double
    public let floorPriceEnforced: Bool

    public init(
        finalPrice: Double,
        effectiveDiscountPercent: Double,
        savingsAmount: Double,
        floorPriceEnforced: Bool
    ) {
        self.finalPrice = finalPrice
        self.effectiveDiscountPercent = effectiveDiscountPercent
        self.savingsAmount = savingsAmount
        self.floorPriceEnforced = floorPriceEnforced
    }
}

public enum DynamicPricingEngine: Sendable {
    /// Arredonda valor monetário para 2 casas decimais com proteção de precisão
    public static func roundCurrency(_ value: Double) -> Double {
        return ((value + 1e-9) * 100.0).rounded() / 100.0
    }

    /// Guardrail de segurança: garante que nenhum item seja vendido abaixo do custo mínimo (`minCostPrice`)
    public static func enforceFloorPrice(
        basePrice: Double,
        discountPercent: Double,
        minCostPrice: Double
    ) -> FloorPriceResult {
        let safeBase = max(0.0, roundCurrency(basePrice))
        let safeCost = max(0.0, roundCurrency(minCostPrice))

        if safeBase <= safeCost {
            return FloorPriceResult(
                finalPrice: safeBase,
                effectiveDiscountPercent: 0.0,
                savingsAmount: 0.0,
                floorPriceEnforced: true
            )
        }

        let clampedDiscount = max(0.0, min(100.0, discountPercent)) / 100.0
        let rawDiscountedPrice = safeBase * (1.0 - clampedDiscount)
        let roundedDiscountedPrice = roundCurrency(rawDiscountedPrice)

        if roundedDiscountedPrice < safeCost {
            let effectiveSavings = roundCurrency(safeBase - safeCost)
            let effectivePercent = roundCurrency((effectiveSavings / safeBase) * 100.0)
            return FloorPriceResult(
                finalPrice: safeCost,
                effectiveDiscountPercent: effectivePercent,
                savingsAmount: effectiveSavings,
                floorPriceEnforced: true
            )
        }

        let savings = roundCurrency(safeBase - roundedDiscountedPrice)
        return FloorPriceResult(
            finalPrice: roundedDiscountedPrice,
            effectiveDiscountPercent: roundCurrency(discountPercent),
            savingsAmount: savings,
            floorPriceEnforced: false
        )
    }

    /// Normaliza o nome do sabor removendo acentos e unificando variações fonéticas (Marguerita/Margherita)
    public static func normalizeFlavorToken(_ value: String) -> String {
        let folded = value
            .trimmingCharacters(in: .whitespacesAndNewlines)
            .lowercased()
            .folding(options: .diacriticInsensitive, locale: Locale(identifier: "pt_BR"))

        return folded
            .replacingOccurrences(of: "marguerita", with: "margherita")
            .replacingOccurrences(of: "margarita", with: "margherita")
    }

    /// Verifica se o produto ou sabor é alvo de promoção relâmpago ativa
    public static func isItemTargetedByPromotion(
        itemName: String,
        targetFlavors: [String]
    ) -> Bool {
        let normalizedItem = normalizeFlavorToken(itemName)
        guard !normalizedItem.isEmpty else { return false }

        return targetFlavors.contains { target in
            let cleanTarget = normalizeFlavorToken(target)
            guard !cleanTarget.isEmpty else { return false }
            return normalizedItem.contains(cleanTarget) || cleanTarget.contains(normalizedItem)
        }
    }

    /// Aplica precificação dinâmica de Flash Sale sobre a lista de sabores do catálogo
    public static func applyDynamicPricingToFlavors(
        _ flavors: [ClientPizzaFlavor],
        pricingState: ActiveDynamicPricingState?,
        referenceSizeBasePrice: Double = 54.90
    ) -> [ClientPizzaFlavor] {
        guard let state = pricingState,
              state.type == .flashSaleIdle,
              state.discountPercent > 0 else {
            return flavors.map { flavor in
                var copy = flavor
                copy.isFlashSale = false
                copy.discountPercent = 0
                copy.savingsAmount = 0.0
                if let orig = copy.originalAdditionalPrice {
                    copy.additionalPrice = orig
                    copy.originalAdditionalPrice = nil
                }
                return copy
            }
        }

        if let expiresAt = state.expiresAt, expiresAt <= Date() {
            return flavors
        }

        return flavors.map { flavor in
            let isTargeted = isItemTargetedByPromotion(
                itemName: flavor.name,
                targetFlavors: state.targetFlavors
            )
            guard isTargeted else {
                var untouched = flavor
                untouched.isFlashSale = false
                untouched.discountPercent = 0
                untouched.savingsAmount = 0.0
                return untouched
            }

            let baseAdditional = flavor.originalAdditionalPrice ?? flavor.additionalPrice
            let fullRefPrice = referenceSizeBasePrice + baseAdditional
            let guardrail = enforceFloorPrice(
                basePrice: fullRefPrice,
                discountPercent: Double(state.discountPercent),
                minCostPrice: flavor.minCostPrice
            )

            guard guardrail.savingsAmount > 0 else {
                return flavor
            }

            var updated = flavor
            updated.originalAdditionalPrice = baseAdditional
            updated.isFlashSale = true
            updated.discountPercent = max(1, Int(guardrail.effectiveDiscountPercent.rounded()))
            updated.savingsAmount = guardrail.savingsAmount
            return updated
        }
    }
}

// MARK: - Fatias / Frações Selecionadas
public struct FractionSlot: Identifiable, Hashable, Codable, Sendable {
    public let id: String
    public let slotIndex: Int
    public let fractionLabel: String
    public var flavor: ClientPizzaFlavor?
    public var notes: String

    public var observation: String {
        get { notes }
        set { notes = newValue }
    }

    public var fractionValue: Double {
        switch fractionLabel {
        case "1/2": return 0.5
        case "1/3": return 1.0 / 3.0
        case "1/4": return 0.25
        default: return 1.0
        }
    }

    public init(
        id: String = UUID().uuidString,
        slotIndex: Int,
        fractionLabel: String,
        flavor: ClientPizzaFlavor? = nil,
        notes: String = "",
        observation: String? = nil
    ) {
        self.id = id
        self.slotIndex = slotIndex
        self.fractionLabel = fractionLabel
        self.flavor = flavor
        self.notes = observation ?? notes
    }
}

// MARK: - Motor de Cálculo de Preço de Pizza Fracionada
public struct PizzaPriceBreakdown: Equatable, Sendable {
    public let basePrice: Double
    public let crustPrice: Double
    public let flavorAdditional: Double
    public let originalUnitPrice: Double
    public let promotionalSavings: Double
    public let finalUnitPrice: Double
    public let pricingRule: PricingRuleType
    public let hasFlashSale: Bool
    public let highestFlavor: ClientPizzaFlavor?

    public init(
        basePrice: Double,
        crustPrice: Double,
        flavorAdditional: Double,
        originalUnitPrice: Double,
        promotionalSavings: Double,
        finalUnitPrice: Double,
        pricingRule: PricingRuleType,
        hasFlashSale: Bool,
        highestFlavor: ClientPizzaFlavor?
    ) {
        self.basePrice = basePrice
        self.crustPrice = crustPrice
        self.flavorAdditional = flavorAdditional
        self.originalUnitPrice = originalUnitPrice
        self.promotionalSavings = promotionalSavings
        self.finalUnitPrice = finalUnitPrice
        self.pricingRule = pricingRule
        self.hasFlashSale = hasFlashSale
        self.highestFlavor = highestFlavor
    }
}

public enum PizzaPricingEngine: Sendable {
    public static func calculatePrice(
        size: PizzaSize,
        crust: CrustOption,
        slots: [FractionSlot],
        pricingRule: PricingRuleType = .highest
    ) -> PizzaPriceBreakdown {
        let basePrice = size.basePrice
        let crustPrice = crust.additionalPrice
        let chosenFlavors = slots.compactMap { $0.flavor }
        let highestFlavor = chosenFlavors.max(by: { $0.additionalPrice < $1.additionalPrice })

        let rawFlavorAdditional: Double
        if chosenFlavors.isEmpty {
            rawFlavorAdditional = 0.0
        } else {
            switch pricingRule {
            case .highest:
                rawFlavorAdditional = highestFlavor?.additionalPrice ?? 0.0
            case .weightedAverage:
                let count = Double(max(slots.count, 1))
                let sum = slots.reduce(0.0) { acc, slot in
                    acc + (slot.flavor?.additionalPrice ?? 0.0)
                }
                rawFlavorAdditional = sum / count
            }
        }

        let flavorAdditional = DynamicPricingEngine.roundCurrency(rawFlavorAdditional)
        let originalUnitPrice = DynamicPricingEngine.roundCurrency(basePrice + flavorAdditional + crustPrice)

        let slotCount = Double(max(slots.count, 1))
        var rawSavings: Double = 0.0

        for slot in slots {
            guard let flavor = slot.flavor, flavor.isFlashSale else { continue }
            if flavor.discountPercent > 0 {
                let fullSlotBase = basePrice + (flavor.originalAdditionalPrice ?? flavor.additionalPrice)
                let guardrail = DynamicPricingEngine.enforceFloorPrice(
                    basePrice: fullSlotBase,
                    discountPercent: Double(flavor.discountPercent),
                    minCostPrice: flavor.minCostPrice
                )
                rawSavings += guardrail.savingsAmount / slotCount
            } else if flavor.savingsAmount > 0 {
                rawSavings += flavor.savingsAmount / slotCount
            }
        }

        let promotionalSavings = DynamicPricingEngine.roundCurrency(rawSavings)
        let finalUnitPrice = max(0.0, DynamicPricingEngine.roundCurrency(originalUnitPrice - promotionalSavings))

        return PizzaPriceBreakdown(
            basePrice: basePrice,
            crustPrice: crustPrice,
            flavorAdditional: flavorAdditional,
            originalUnitPrice: originalUnitPrice,
            promotionalSavings: promotionalSavings,
            finalUnitPrice: finalUnitPrice,
            pricingRule: pricingRule,
            hasFlashSale: promotionalSavings > 0,
            highestFlavor: highestFlavor
        )
    }
}

// MARK: - Item do Carrinho
public struct ClientCartItem: Identifiable, Hashable, Codable, Sendable {
    public let id: String
    public var title: String
    public var size: PizzaSize
    public var crust: CrustOption
    public var fractions: [FractionSlot]
    public var quantity: Int
    public var unitPrice: Double
    public var originalUnitPrice: Double?
    public var promotionalSavings: Double
    public var pricingRule: PricingRuleType
    public var generalNotes: String
    public var imageUrl: String

    public init(
        id: String = UUID().uuidString,
        title: String,
        size: PizzaSize,
        crust: CrustOption,
        fractions: [FractionSlot],
        quantity: Int = 1,
        unitPrice: Double,
        originalUnitPrice: Double? = nil,
        promotionalSavings: Double = 0.0,
        pricingRule: PricingRuleType = .highest,
        generalNotes: String = "",
        imageUrl: String
    ) {
        self.id = id
        self.title = title
        self.size = size
        self.crust = crust
        self.fractions = fractions
        self.quantity = quantity
        self.unitPrice = unitPrice
        self.originalUnitPrice = originalUnitPrice
        self.promotionalSavings = promotionalSavings
        self.pricingRule = pricingRule
        self.generalNotes = generalNotes
        self.imageUrl = imageUrl
    }

    public var subtotal: Double {
        DynamicPricingEngine.roundCurrency(unitPrice * Double(quantity))
    }

    public var hasFlashSale: Bool {
        promotionalSavings > 0 || fractions.contains { $0.flavor?.isFlashSale == true }
    }

    /// Assinatura determinística para deduplicação de itens idênticos no carrinho
    public var customSignature: String {
        let slotsKey = fractions.map { slot in
            let fid = slot.flavor?.id ?? "empty"
            let note = slot.notes.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
            return "\(slot.slotIndex):\(fid):\(note)"
        }.joined(separator: "|")
        let cleanGeneral = generalNotes.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
        return "\(size.id)#\(crust.id)#\(pricingRule.rawValue)#\(slotsKey)#\(cleanGeneral)"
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
        let slotNotes = fractions
            .filter { !$0.notes.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty }
            .map { "\($0.fractionLabel) (\($0.flavor?.name ?? "")): \($0.notes)" }
        var parts = slotNotes
        let cleanGeneral = generalNotes.trimmingCharacters(in: .whitespacesAndNewlines)
        if !cleanGeneral.isEmpty {
            parts.append(cleanGeneral)
        }
        return parts.joined(separator: "; ")
    }

    /// Maior sabor entre as frações para exibição da regra de cobrança
    public var highestFlavor: ClientPizzaFlavor? {
        fractions.compactMap { $0.flavor }
            .max(by: { $0.additionalPrice < $1.additionalPrice })
    }
}

// MARK: - Perfil do Cliente e Endereço (Sincronizado por Tenant)
public struct CustomerProfile: Codable, Equatable, Hashable, Sendable {
    public var fullName: String
    public var phone: String
    public var email: String
    public var cep: String
    public var street: String
    public var number: String
    public var complement: String
    public var neighborhood: String
    public var city: String
    public var state: String
    public var referencePoint: String

    public init(
        fullName: String = "",
        phone: String = "",
        email: String = "",
        cep: String = "",
        street: String = "",
        number: String = "",
        complement: String = "",
        neighborhood: String = "",
        city: String = "São Paulo",
        state: String = "SP",
        referencePoint: String = ""
    ) {
        self.fullName = fullName
        self.phone = phone
        self.email = email
        self.cep = cep
        self.street = street
        self.number = number
        self.complement = complement
        self.neighborhood = neighborhood
        self.city = city
        self.state = state
        self.referencePoint = referencePoint
    }

    public var formattedAddress: String {
        guard !street.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty else {
            return "Informe seu CEP e endereço"
        }
        let num = number.isEmpty ? "S/N" : number
        let neigh = neighborhood.isEmpty ? "" : " - \(neighborhood)"
        let cityUf = city.isEmpty ? "" : ", \(city)/\(state)"
        return "\(street), \(num)\(neigh)\(cityUf)"
    }
}

// MARK: - Métodos de Pagamento e Submodalidades na Entrega
public enum PaymentMethodType: String, CaseIterable, Identifiable, Codable, Sendable {
    case pix = "pix"
    case creditCard = "credit_card"
    case applePay = "apple_pay"
    case cashOnDelivery = "cash_on_delivery"

    public var id: String { rawValue }

    public var displayName: String {
        switch self {
        case .applePay: return "Apple Pay"
        case .pix: return "Pix Instantâneo"
        case .creditCard: return "Cartão de Crédito"
        case .cashOnDelivery: return "Na Entrega"
        }
    }

    public var iconName: String {
        switch self {
        case .applePay: return "apple.logo"
        case .pix: return "bolt.shield.fill"
        case .creditCard: return "creditcard.fill"
        case .cashOnDelivery: return "banknote.fill"
        }
    }

    public var subtitle: String {
        switch self {
        case .applePay: return "Rápido, seguro e biométrico"
        case .pix: return "Aprovação em segundos com QR Code"
        case .creditCard: return "Pague em até 3x sem juros"
        case .cashOnDelivery: return "Maquininha de cartão ou dinheiro"
        }
    }
}

public enum OnDeliverySubMethod: String, Codable, CaseIterable, Identifiable, Sendable {
    case cardMachine = "card_machine"
    case cash = "cash"

    public var id: String { rawValue }

    public var displayName: String {
        switch self {
        case .cardMachine: return "Maquininha de Cartão"
        case .cash: return "Dinheiro em Espécie"
        }
    }

    public var iconName: String {
        switch self {
        case .cardMachine: return "wave.3.right.circle.fill"
        case .cash: return "banknote.fill"
        }
    }
}

public enum CardMachineType: String, Codable, CaseIterable, Identifiable, Sendable {
    case debit = "debit"
    case credit = "credit"
    case mealVoucher = "meal_voucher"

    public var id: String { rawValue }

    public var displayName: String {
        switch self {
        case .debit: return "Débito"
        case .credit: return "Crédito"
        case .mealVoucher: return "Vale-Refeição"
        }
    }
}

// MARK: - Resumo de Pedido Ativo / Histórico para Recuperação e Recompra
public struct ActiveOrderSummary: Identifiable, Codable, Equatable, Hashable, Sendable {
    public let id: String
    public var orderNumber: String
    public var tenantSlug: String
    public var tenantName: String
    public var status: String
    public var paymentMethod: PaymentMethodType
    public var paymentStatus: String
    public var isPickup: Bool
    public var totalAmount: Double
    public var deliveryFee: Double
    public var deliveryAddress: String
    public var customerPhone: String
    public var itemsSummary: String
    public var cartItems: [ClientCartItem]
    public var pixCode: String?
    public var createdAt: Date

    public init(
        id: String = UUID().uuidString,
        orderNumber: String,
        tenantSlug: String,
        tenantName: String,
        status: String = "confirmed",
        paymentMethod: PaymentMethodType = .pix,
        paymentStatus: String = "paid",
        isPickup: Bool = false,
        totalAmount: Double,
        deliveryFee: Double = 0.0,
        deliveryAddress: String = "",
        customerPhone: String = "",
        itemsSummary: String = "",
        cartItems: [ClientCartItem] = [],
        pixCode: String? = nil,
        createdAt: Date = Date()
    ) {
        self.id = id
        self.orderNumber = orderNumber
        self.tenantSlug = tenantSlug
        self.tenantName = tenantName
        self.status = status
        self.paymentMethod = paymentMethod
        self.paymentStatus = paymentStatus
        self.isPickup = isPickup
        self.totalAmount = totalAmount
        self.deliveryFee = deliveryFee
        self.deliveryAddress = deliveryAddress
        self.customerPhone = customerPhone
        self.itemsSummary = itemsSummary
        self.cartItems = cartItems
        self.pixCode = pixCode
        self.createdAt = createdAt
    }

    public var isPendingPixPayment: Bool {
        status.lowercased() == "pending_payment" ||
        (paymentMethod == .pix && paymentStatus.lowercased() == "pending")
    }

    public var isActiveOrder: Bool {
        let lower = status.lowercased()
        return !["delivered", "completed", "cancelled", "canceled"].contains(lower)
    }
}
