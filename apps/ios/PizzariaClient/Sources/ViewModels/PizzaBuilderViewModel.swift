//
//  PizzaBuilderViewModel.swift
//  PizzariaMobile
//
//  ViewModel reativo para o Montador Visual de Pizza com suporte a:
//  - Regra de preço por Maior Sabor (.highest) e Média Ponderada (.weightedAverage)
//  - Cálculo proporcional de economia em Oferta Relâmpago (promotionalSavings)
//  - Observações individuais por fração (FractionSlot.observation / notes)
//

import Foundation
import Observation
import SwiftUI

@Observable
@MainActor
public final class PizzaBuilderViewModel {
    public var availableSizes: [PizzaSize] = ClientMockData.availableSizes
    public var availableCrusts: [CrustOption] = ClientMockData.availableCrusts
    public var allFlavors: [ClientPizzaFlavor] = ClientMockData.flavors
    public var pricingRule: PricingRuleType = .highest

    public var selectedSize: PizzaSize {
        didSet {
            updateSlotsForSelectedSize()
        }
    }
    public var selectedCrust: CrustOption
    public var selectedCategory: FlavorCategory = .todas
    public var selectedSlotIndex: Int = 0
    public var slots: [FractionSlot] = []
    public var generalNotes: String = ""
    public var quantity: Int = 1

    public init(
        initialFlavor: ClientPizzaFlavor? = nil,
        initialSize: PizzaSize? = nil,
        pricingRule: PricingRuleType = .highest,
        availableSizes: [PizzaSize] = ClientMockData.availableSizes,
        availableCrusts: [CrustOption] = ClientMockData.availableCrusts,
        allFlavors: [ClientPizzaFlavor] = ClientMockData.flavors
    ) {
        self.availableSizes = availableSizes
        self.availableCrusts = availableCrusts
        self.allFlavors = allFlavors
        self.pricingRule = pricingRule

        let size = initialSize ?? (availableSizes.count > 2 ? availableSizes[2] : availableSizes[0])
        self.selectedSize = size
        self.selectedCrust = availableCrusts.first(where: { $0.isDefault }) ?? availableCrusts[0]

        setupSlots(maxFlavors: size.maxFlavors, defaultFlavor: initialFlavor)
    }

    public var isAllFlavorsSelected: Bool {
        !slots.isEmpty && slots.allSatisfy { $0.flavor != nil }
    }

    // MARK: - Filtro de Sabores

    public var filteredFlavors: [ClientPizzaFlavor] {
        if selectedCategory == .todas {
            return allFlavors
        }
        return allFlavors.filter { $0.category == selectedCategory }
    }

    // MARK: - Motor de Precificação Fracionada (Maior Sabor vs Média Ponderada + Flash Sale)

    public var priceBreakdown: PizzaPriceBreakdown {
        PizzaPricingEngine.calculatePrice(
            size: selectedSize,
            crust: selectedCrust,
            slots: slots,
            pricingRule: pricingRule
        )
    }

    /// Identifica o sabor de maior valor adicional entre os selecionados
    public var highestPricedFlavor: ClientPizzaFlavor? {
        priceBreakdown.highestFlavor
    }

    public var highestFlavorAdditionalPrice: Double {
        highestPricedFlavor?.additionalPrice ?? 0.0
    }

    public var flavorAdditionalPrice: Double {
        priceBreakdown.flavorAdditional
    }

    public var promotionalSavings: Double {
        priceBreakdown.promotionalSavings
    }

    public var originalUnitPrice: Double {
        priceBreakdown.originalUnitPrice
    }

    /// Cálculo do preço unitário transparente (respeitando pricingRule e descontos de Flash Sale)
    public var unitPrice: Double {
        priceBreakdown.finalUnitPrice
    }

    public var totalPrice: Double {
        DynamicPricingEngine.roundCurrency(unitPrice * Double(quantity))
    }

    // MARK: - Ações de Configuração

    public func selectSize(_ size: PizzaSize) {
        guard size.id != selectedSize.id else { return }
        HapticFeedback.impact(style: .medium)
        selectedSize = size
    }

    public func selectCrust(_ crust: CrustOption) {
        guard crust.id != selectedCrust.id else { return }
        HapticFeedback.selection()
        selectedCrust = crust
    }

    public func selectSlot(index: Int) {
        if index >= 0 && index < slots.count {
            selectedSlotIndex = index
            HapticFeedback.selection()
        }
    }

    public func assignFlavorToCurrentSlot(_ flavor: ClientPizzaFlavor) {
        guard selectedSlotIndex < slots.count else { return }
        slots[selectedSlotIndex].flavor = flavor
        HapticFeedback.impact(style: .light)

        // Se houver próximo slot não preenchido, avança automaticamente
        if let nextEmpty = slots.firstIndex(where: { $0.flavor == nil }) {
            selectedSlotIndex = nextEmpty
        }
    }

    public func updateNotes(for slotIndex: Int, notes: String) {
        guard slotIndex >= 0 && slotIndex < slots.count else { return }
        slots[slotIndex].notes = notes
    }

    public func updateObservation(for slotIndex: Int, observation: String) {
        updateNotes(for: slotIndex, notes: observation)
    }

    public func incrementQuantity() {
        quantity += 1
        HapticFeedback.selection()
    }

    public func decrementQuantity() {
        if quantity > 1 {
            quantity -= 1
            HapticFeedback.selection()
        }
    }

    // MARK: - Montagem do Item para o Carrinho

    public func buildCartItem() -> ClientCartItem {
        let validFractions = slots.compactMap { $0.flavor }
        let title: String
        if validFractions.count <= 1 {
            title = "Pizza \(selectedSize.name) \(validFractions.first?.name ?? "Personalizada")"
        } else {
            title = "Pizza \(selectedSize.name) Meio a Meio"
        }

        let mainImageUrl = validFractions.first?.imageUrl ?? ClientMockData.flavors[0].imageUrl
        let breakdown = priceBreakdown

        return ClientCartItem(
            title: title,
            size: selectedSize,
            crust: selectedCrust,
            fractions: slots,
            quantity: quantity,
            unitPrice: breakdown.finalUnitPrice,
            originalUnitPrice: breakdown.hasFlashSale ? breakdown.originalUnitPrice : nil,
            promotionalSavings: breakdown.promotionalSavings,
            pricingRule: pricingRule,
            generalNotes: generalNotes,
            imageUrl: mainImageUrl
        )
    }

    // MARK: - Gestão de Fatias / Slots

    private func updateSlotsForSelectedSize() {
        let currentFirstFlavor = slots.first?.flavor
        setupSlots(maxFlavors: selectedSize.maxFlavors, defaultFlavor: currentFirstFlavor)
        selectedSlotIndex = 0
    }

    private func setupSlots(maxFlavors: Int, defaultFlavor: ClientPizzaFlavor?) {
        var newSlots: [FractionSlot] = []

        switch maxFlavors {
        case 1:
            newSlots.append(FractionSlot(slotIndex: 0, fractionLabel: "Inteira", flavor: defaultFlavor))
        case 2:
            newSlots.append(FractionSlot(slotIndex: 0, fractionLabel: "1/2", flavor: defaultFlavor))
            newSlots.append(FractionSlot(slotIndex: 1, fractionLabel: "1/2", flavor: nil))
        case 3:
            newSlots.append(FractionSlot(slotIndex: 0, fractionLabel: "1/3", flavor: defaultFlavor))
            newSlots.append(FractionSlot(slotIndex: 1, fractionLabel: "1/3", flavor: nil))
            newSlots.append(FractionSlot(slotIndex: 2, fractionLabel: "1/3", flavor: nil))
        case 4:
            newSlots.append(FractionSlot(slotIndex: 0, fractionLabel: "1/4", flavor: defaultFlavor))
            newSlots.append(FractionSlot(slotIndex: 1, fractionLabel: "1/4", flavor: nil))
            newSlots.append(FractionSlot(slotIndex: 2, fractionLabel: "1/4", flavor: nil))
            newSlots.append(FractionSlot(slotIndex: 3, fractionLabel: "1/4", flavor: nil))
        default:
            newSlots.append(FractionSlot(slotIndex: 0, fractionLabel: "Inteira", flavor: defaultFlavor))
        }

        self.slots = newSlots
    }
}
