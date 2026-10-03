//
//  ClientModelsTests.swift
//  PizzariaMobileTests
//
//  Testes unitários para as regras de negócio do Cliente iOS:
//  - Regra de cobrança pelo sabor de maior valor
//  - Divisão de fatias angulares e tamanhos
//  - Cálculo de frete dinâmico e cupons de desconto
//

import XCTest
@testable import PizzariaMobile

final class ClientModelsTests: XCTestCase {

    func testHighestPricedFlavorRuleCalculation() {
        let sizeGrande = ClientMockData.availableSizes[2] // Base: R$ 69.90
        let crustCatupiry = ClientMockData.availableCrusts[1] // Borda: +R$ 9.90

        let flavorCalabresa = ClientMockData.flavors[0] // adicional: R$ 0.00
        let flavorParma = ClientMockData.flavors[6] // adicional: +R$ 8.50

        let slots = [
            FractionSlot(slotIndex: 0, fractionLabel: "1/2", flavor: flavorCalabresa),
            FractionSlot(slotIndex: 1, fractionLabel: "1/2", flavor: flavorParma)
        ]

        let cartItem = ClientCartItem(
            title: "Pizza Grande Meio a Meio",
            size: sizeGrande,
            crust: crustCatupiry,
            fractions: slots,
            quantity: 2,
            unitPrice: sizeGrande.basePrice + (slots.compactMap(\.flavor).map(\.additionalPrice).max() ?? 0) + crustCatupiry.additionalPrice,
            imageUrl: flavorParma.imageUrl
        )

        // Regra do sabor de maior valor: adicional de R$ 8.50 (e não soma de 0 + 8.50)
        XCTAssertEqual(cartItem.highestFlavor?.name, "Parma com Rúcula & Grana")
        XCTAssertEqual(cartItem.highestFlavor?.additionalPrice, 8.50)

        // Preço Unitário: 69.90 (Base) + 8.50 (Maior sabor) + 9.90 (Borda) = 88.30
        XCTAssertEqual(cartItem.unitPrice, 88.30, accuracy: 0.001)

        // Subtotal para 2 pizzas: 88.30 * 2 = 176.60
        XCTAssertEqual(cartItem.subtotal, 176.60, accuracy: 0.001)
    }

    func testAvailableSizesAndSlicesMapping() {
        let sizes = ClientMockData.availableSizes
        XCTAssertEqual(sizes.count, 4)

        // Broto
        XCTAssertEqual(sizes[0].slices, 4)
        XCTAssertEqual(sizes[0].maxFlavors, 1)

        // Média
        XCTAssertEqual(sizes[1].slices, 6)
        XCTAssertEqual(sizes[1].maxFlavors, 2)

        // Grande
        XCTAssertEqual(sizes[2].slices, 8)
        XCTAssertEqual(sizes[2].maxFlavors, 3)

        // Gigante
        XCTAssertEqual(sizes[3].slices, 12)
        XCTAssertEqual(sizes[3].maxFlavors, 4)
    }

    @MainActor
    func testCartDynamicShippingAndFreeShippingThreshold() {
        let viewModel = CartViewModel(initialItems: [])
        XCTAssertEqual(viewModel.itemsCount, 0)
        XCTAssertEqual(viewModel.deliveryFee, 0.0)

        // Item abaixo do limiar de frete grátis (R$ 54.90 < R$ 120.00)
        let item1 = ClientCartItem(
            title: "Pizza Média",
            size: ClientMockData.availableSizes[1],
            crust: ClientMockData.availableCrusts[0],
            fractions: [FractionSlot(slotIndex: 0, fractionLabel: "Inteira", flavor: ClientMockData.flavors[0])],
            quantity: 1,
            unitPrice: 54.90,
            imageUrl: ""
        )
        viewModel.addItem(item1)

        XCTAssertEqual(viewModel.subtotal, 54.90, accuracy: 0.001)
        XCTAssertFalse(viewModel.isFreeShippingEligible)
        XCTAssertEqual(viewModel.deliveryFee, 7.50, accuracy: 0.001)
        XCTAssertEqual(viewModel.remainingForFreeShipping, 65.10, accuracy: 0.001)

        // Adiciona mais itens para ultrapassar R$ 120.00
        viewModel.incrementQuantity(for: item1.id)
        viewModel.incrementQuantity(for: item1.id) // 3 * 54.90 = 164.70

        XCTAssertEqual(viewModel.subtotal, 164.70, accuracy: 0.001)
        XCTAssertTrue(viewModel.isFreeShippingEligible)
        XCTAssertEqual(viewModel.deliveryFee, 0.0, accuracy: 0.001) // Frete Grátis ativado!
    }

    @MainActor
    func testCouponApplication() {
        let viewModel = CartViewModel(initialItems: [])
        let item = ClientCartItem(
            title: "Pizza Grande",
            size: ClientMockData.availableSizes[2],
            crust: ClientMockData.availableCrusts[0],
            fractions: [FractionSlot(slotIndex: 0, fractionLabel: "Inteira", flavor: ClientMockData.flavors[0])],
            quantity: 1,
            unitPrice: 100.0,
            imageUrl: ""
        )
        viewModel.addItem(item)

        viewModel.couponCode = "PIZZA10"
        viewModel.applyCoupon()

        XCTAssertEqual(viewModel.appliedCoupon, "PIZZA10")
        XCTAssertEqual(viewModel.couponDiscountPercent, 10.0)
        XCTAssertEqual(viewModel.discountAmount, 10.0, accuracy: 0.001)

        // Total: 100 - 10 (desconto) + 7.50 (frete) = 97.50
        XCTAssertEqual(viewModel.total, 97.50, accuracy: 0.001)
    }

    func testFlavorsSummaryAndObservationsFormatting() {
        let slots = [
            FractionSlot(slotIndex: 0, fractionLabel: "1/2", flavor: ClientMockData.flavors[0], notes: "Sem cebola"),
            FractionSlot(slotIndex: 1, fractionLabel: "1/2", flavor: ClientMockData.flavors[1], notes: "Manjericão extra")
        ]

        let item = ClientCartItem(
            title: "Pizza Meio a Meio",
            size: ClientMockData.availableSizes[1],
            crust: ClientMockData.availableCrusts[0],
            fractions: slots,
            quantity: 1,
            unitPrice: 54.90,
            imageUrl: ""
        )

        XCTAssertEqual(item.flavorsSummary, "1/2 Calabresa Artesanal + 1/2 Margherita Especial")
        XCTAssertEqual(item.observationsSummary, "1/2 (Calabresa Artesanal): Sem cebola; 1/2 (Margherita Especial): Manjericão extra")
    }
}
