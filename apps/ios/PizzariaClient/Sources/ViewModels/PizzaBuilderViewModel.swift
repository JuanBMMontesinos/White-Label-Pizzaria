//
//  PizzaBuilderViewModel.swift
//  PizzariaClient
//
//  ViewModel reativo para o Montador Visual de Pizza com regra de preço do maior sabor.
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
        initialSize: PizzaSize? = nil
    ) {
        let size = initialSize ?? ClientMockData.availableSizes[2] // Padrão: Grande
        self.selectedSize = size
        self.selectedCrust = ClientMockData.availableCrusts[0] // Padrão: Tradicional

        let starter = initialFlavor ?? ClientMockData.flavors[0]
        setupSlots(maxFlavors: size.maxFlavors, defaultFlavor: starter)
    }

    // MARK: - Filtro de Sabores

    public var filteredFlavors: [ClientPizzaFlavor] {
        if selectedCategory == .todas {
            return allFlavors
        }
        return allFlavors.filter { $0.category == selectedCategory }
    }

    // MARK: - Regra de Preço: Cobrado pelo sabor de maior valor

    /// Identifica o sabor de maior valor adicional entre os selecionados
    public var highestPricedFlavor: ClientPizzaFlavor? {
        let chosenFlavors = slots.compactMap { $0.flavor }
        guard !chosenFlavors.isEmpty else { return nil }
        return chosenFlavors.max(by: { $0.additionalPrice < $1.additionalPrice })
    }

    public var highestFlavorAdditionalPrice: Double {
        highestPricedFlavor?.additionalPrice ?? 0.0
    }

    /// Cálculo do preço unitário transparente
    public var unitPrice: Double {
        selectedSize.basePrice + highestFlavorAdditionalPrice + selectedCrust.additionalPrice
    }

    public var totalPrice: Double {
        unitPrice * Double(quantity)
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
        guard slotIndex < slots.count else { return }
        slots[slotIndex].notes = notes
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

        return ClientCartItem(
            title: title,
            size: selectedSize,
            crust: selectedCrust,
            fractions: slots,
            quantity: quantity,
            unitPrice: unitPrice,
            imageUrl: mainImageUrl
        )
    }

    // MARK: - Gestão de Fatias / Slots

    private func updateSlotsForSelectedSize() {
        let currentFirstFlavor = slots.first?.flavor ?? ClientMockData.flavors[0]
        setupSlots(maxFlavors: selectedSize.maxFlavors, defaultFlavor: currentFirstFlavor)
        selectedSlotIndex = 0
    }

    private func setupSlots(maxFlavors: Int, defaultFlavor: ClientPizzaFlavor) {
        var newSlots: [FractionSlot] = []

        switch maxFlavors {
        case 1:
            newSlots.append(FractionSlot(slotIndex: 0, fractionLabel: "Inteira", flavor: defaultFlavor))
        case 2:
            newSlots.append(FractionSlot(slotIndex: 0, fractionLabel: "1/2", flavor: defaultFlavor))
            newSlots.append(FractionSlot(slotIndex: 1, fractionLabel: "1/2", flavor: ClientMockData.flavors[1]))
        case 3:
            newSlots.append(FractionSlot(slotIndex: 0, fractionLabel: "1/3", flavor: defaultFlavor))
            newSlots.append(FractionSlot(slotIndex: 1, fractionLabel: "1/3", flavor: ClientMockData.flavors[1]))
            newSlots.append(FractionSlot(slotIndex: 2, fractionLabel: "1/3", flavor: ClientMockData.flavors[2]))
        case 4:
            newSlots.append(FractionSlot(slotIndex: 0, fractionLabel: "1/4", flavor: defaultFlavor))
            newSlots.append(FractionSlot(slotIndex: 1, fractionLabel: "1/4", flavor: ClientMockData.flavors[1]))
            newSlots.append(FractionSlot(slotIndex: 2, fractionLabel: "1/4", flavor: ClientMockData.flavors[2]))
            newSlots.append(FractionSlot(slotIndex: 3, fractionLabel: "1/4", flavor: ClientMockData.flavors[5]))
        default:
            newSlots.append(FractionSlot(slotIndex: 0, fractionLabel: "Inteira", flavor: defaultFlavor))
        }

        self.slots = newSlots
    }
}
