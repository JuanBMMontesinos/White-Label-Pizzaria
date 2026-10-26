//
//  PizzaBuilderViewTests.swift
//  PizzariaMobileTests
//
//  Testes unitários de interface e lógica de negócio para o PizzaBuilderView:
//  - Validação da seleção fracionada de 2 ou 3 sabores de pizza.
//  - Verificação da ativação/habilitação do botão de checkout após seleção completa.
//  - Validação das regras de preço (.highest vs .weightedAverage), economia proporcional Flash Sale e observações por fração.
//

import XCTest
@testable import PizzariaMobile

@MainActor
final class PizzaBuilderViewTests: XCTestCase {

    func testInitialStateWithNoFlavorDisablesCheckout() {
        let viewModel = PizzaBuilderViewModel(initialFlavor: nil)

        // Com initialFlavor nil, os slots devem iniciar sem sabor definido
        XCTAssertFalse(viewModel.isAllFlavorsSelected, "Checkout deve estar desabilitado inicialmente sem sabores selecionados")
        XCTAssertEqual(viewModel.slots.count, 3, "Tamanho padrão Grande possui 3 slots")
        XCTAssertNil(viewModel.slots[0].flavor)
        XCTAssertNil(viewModel.slots[1].flavor)
    }

    func testSelectingTwoFlavorsActivatesCheckoutAndCalculatesHighestPrice() {
        let mediaSize = ClientMockData.availableSizes.first { $0.name == "Média" }!
        let viewModel = PizzaBuilderViewModel(initialFlavor: nil, initialSize: mediaSize, pricingRule: .highest)

        XCTAssertEqual(viewModel.slots.count, 2)
        XCTAssertFalse(viewModel.isAllFlavorsSelected)

        let calabresa = ClientMockData.flavors.first { $0.id == "flavor-calabresa" }! // adicional: R$ 0,00
        let parma = ClientMockData.flavors.first { $0.id == "flavor-parma-rucula" }! // adicional: +R$ 8,50

        viewModel.selectSlot(index: 0)
        viewModel.assignFlavorToCurrentSlot(calabresa)

        XCTAssertEqual(viewModel.slots[0].flavor?.id, calabresa.id)
        XCTAssertNil(viewModel.slots[1].flavor)
        XCTAssertFalse(viewModel.isAllFlavorsSelected)

        viewModel.selectSlot(index: 1)
        viewModel.assignFlavorToCurrentSlot(parma)

        XCTAssertEqual(viewModel.slots[1].flavor?.id, parma.id)
        XCTAssertTrue(viewModel.isAllFlavorsSelected)

        // Preço Base Média: R$ 54,90 + Maior Adicional: R$ 8,50 = R$ 63,40
        XCTAssertEqual(viewModel.highestFlavorAdditionalPrice, 8.50, accuracy: 0.001)
        XCTAssertEqual(viewModel.unitPrice, 63.40, accuracy: 0.001)
        XCTAssertEqual(viewModel.totalPrice, 63.40, accuracy: 0.001)

        let cartItem = viewModel.buildCartItem()
        XCTAssertEqual(cartItem.unitPrice, 63.40, accuracy: 0.001)
        XCTAssertEqual(cartItem.pricingRule, .highest)
        XCTAssertEqual(cartItem.fractions.count, 2)
    }

    func testSelectingTwoFlavorsWithWeightedAverageRuleCalculatesProportionalPrice() {
        let mediaSize = ClientMockData.availableSizes.first { $0.name == "Média" }! // Base: R$ 54,90
        let viewModel = PizzaBuilderViewModel(initialFlavor: nil, initialSize: mediaSize, pricingRule: .weightedAverage)

        let calabresa = ClientMockData.flavors.first { $0.id == "flavor-calabresa" }! // adicional: R$ 0,00
        let parma = ClientMockData.flavors.first { $0.id == "flavor-parma-rucula" }! // adicional: +R$ 8,50

        viewModel.selectSlot(index: 0)
        viewModel.assignFlavorToCurrentSlot(calabresa)
        viewModel.selectSlot(index: 1)
        viewModel.assignFlavorToCurrentSlot(parma)

        // Média ponderada dos adicionais: (0.00 + 8.50) / 2 = 4.25
        // Preço unitário esperado: 54.90 + 4.25 = 59.15
        XCTAssertEqual(viewModel.flavorAdditionalPrice, 4.25, accuracy: 0.001)
        XCTAssertEqual(viewModel.unitPrice, 59.15, accuracy: 0.001)

        let cartItem = viewModel.buildCartItem()
        XCTAssertEqual(cartItem.pricingRule, .weightedAverage)
        XCTAssertEqual(cartItem.unitPrice, 59.15, accuracy: 0.001)
    }

    func testFlashSaleProportionalSavingsAndIndividualFractionObservations() {
        let mediaSize = ClientMockData.availableSizes.first { $0.name == "Média" }! // Base: R$ 54,90
        let activePromo = ActiveDynamicPricingState(
            type: .flashSaleIdle,
            discountPercent: 20.0,
            remainingSeconds: 600,
            targetedFlavorIds: ["calabresa"],
            bannerTitle: "Oferta Relâmpago"
        )
        let dynamicFlavors = DynamicPricingEngine.applyDynamicPricingToFlavors(
            ClientMockData.flavors,
            baseSizePrice: mediaSize.basePrice,
            activePricing: activePromo
        )

        let viewModel = PizzaBuilderViewModel(
            initialFlavor: nil,
            initialSize: mediaSize,
            pricingRule: .highest,
            allFlavors: dynamicFlavors
        )

        let promoCalabresa = dynamicFlavors.first { $0.id == "flavor-calabresa" }!
        let normalMargherita = dynamicFlavors.first { $0.id == "flavor-margherita" }!

        XCTAssertTrue(promoCalabresa.isFlashSale)
        XCTAssertGreaterThan(promoCalabresa.savingsAmount, 0.0)

        viewModel.selectSlot(index: 0)
        viewModel.assignFlavorToCurrentSlot(promoCalabresa)
        viewModel.updateObservation(for: 0, observation: "Sem cebola na metade calabresa")

        viewModel.selectSlot(index: 1)
        viewModel.assignFlavorToCurrentSlot(normalMargherita)
        viewModel.updateObservation(for: 1, observation: "Bastante manjericão")

        // Economia proporcional para 1 de 2 frações em Flash Sale = metade do savingsAmount da Calabresa
        let expectedProportionalSavings = DynamicPricingEngine.roundCurrency(promoCalabresa.savingsAmount / 2.0)
        XCTAssertEqual(viewModel.promotionalSavings, expectedProportionalSavings, accuracy: 0.001)

        let cartItem = viewModel.buildCartItem()
        XCTAssertEqual(cartItem.promotionalSavings, expectedProportionalSavings, accuracy: 0.001)
        XCTAssertTrue(cartItem.observationsSummary.contains("Sem cebola na metade calabresa"))
        XCTAssertTrue(cartItem.observationsSummary.contains("Bastante manjericão"))
    }

    func testSelectingTwoFlavorsWithAdditionalCrustCalculatesCorrectTotal() {
        let grandeSize = ClientMockData.availableSizes.first { $0.name == "Grande" }! // R$ 69,90
        let catupiryCrust = ClientMockData.availableCrusts.first { $0.type == "catupiry" }! // + R$ 9,90
        let viewModel = PizzaBuilderViewModel(initialFlavor: nil, initialSize: grandeSize)

        viewModel.selectCrust(catupiryCrust)

        let quatroQueijos = ClientMockData.flavors.first { $0.id == "flavor-quatro-queijos" }! // + R$ 3,00
        let margherita = ClientMockData.flavors.first { $0.id == "flavor-margherita" }! // R$ 0,00
        let calabresa = ClientMockData.flavors.first { $0.id == "flavor-calabresa" }! // R$ 0,00

        viewModel.selectSlot(index: 0)
        viewModel.assignFlavorToCurrentSlot(quatroQueijos)

        viewModel.selectSlot(index: 1)
        viewModel.assignFlavorToCurrentSlot(margherita)

        viewModel.selectSlot(index: 2)
        viewModel.assignFlavorToCurrentSlot(calabresa)

        XCTAssertTrue(viewModel.isAllFlavorsSelected)

        // Total: 69.90 (Base) + 3.00 (Maior sabor) + 9.90 (Borda) = 82.80
        XCTAssertEqual(viewModel.unitPrice, 82.80, accuracy: 0.001)

        viewModel.incrementQuantity()
        XCTAssertEqual(viewModel.quantity, 2)
        XCTAssertEqual(viewModel.totalPrice, 165.60, accuracy: 0.001)
    }
}
