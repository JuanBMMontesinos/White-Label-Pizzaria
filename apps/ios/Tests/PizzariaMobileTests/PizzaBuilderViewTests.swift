//
//  PizzaBuilderViewTests.swift
//  PizzariaMobileTests
//
//  Testes unitários de interface e lógica de negócio para o PizzaBuilderView:
//  - Validação da seleção fracionada de 2 sabores de pizza.
//  - Verificação da ativação/habilitação do botão de checkout após seleção completa.
//  - Validação rigorosa da regra de preço calculada pelo sabor de maior valor.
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
        // Inicializa para pizza de 2 sabores (Tamanho Média)
        let mediaSize = ClientMockData.availableSizes.first { $0.name == "Média" }!
        let viewModel = PizzaBuilderViewModel(initialFlavor: nil, initialSize: mediaSize)

        XCTAssertEqual(viewModel.slots.count, 2)
        XCTAssertFalse(viewModel.isAllFlavorsSelected)

        let calabresa = ClientMockData.flavors.first { $0.id == "flavor-calabresa" }! // adicional: R$ 0,00
        let parma = ClientMockData.flavors.first { $0.id == "flavor-parma-rucula" }! // adicional: +R$ 8,50

        // 1. Atribui 1º sabor ao Slot 0
        viewModel.selectSlot(index: 0)
        viewModel.assignFlavorToCurrentSlot(calabresa)

        XCTAssertEqual(viewModel.slots[0].flavor?.id, calabresa.id)
        XCTAssertNil(viewModel.slots[1].flavor)
        XCTAssertFalse(viewModel.isAllFlavorsSelected, "Checkout ainda deve estar desabilitado com apenas 1 fração preenchida")

        // 2. Atribui 2º sabor ao Slot 1
        viewModel.selectSlot(index: 1)
        viewModel.assignFlavorToCurrentSlot(parma)

        XCTAssertEqual(viewModel.slots[1].flavor?.id, parma.id)
        XCTAssertTrue(viewModel.isAllFlavorsSelected, "Checkout deve ser ativado com todas as frações preenchidas")

        // 3. Valida a regra de cobrança pelo sabor de maior valor:
        // Preço Base Média: R$ 54,90
        // Maior Adicional: max(0.00, 8.50) = R$ 8,50
        // Borda Tradicional: R$ 0,00
        // Esperado: 54.90 + 8.50 = 63.40
        XCTAssertEqual(viewModel.highestFlavorAdditionalPrice, 8.50, accuracy: 0.001)
        XCTAssertEqual(viewModel.unitPrice, 63.40, accuracy: 0.001)
        XCTAssertEqual(viewModel.totalPrice, 63.40, accuracy: 0.001)

        // 4. Valida a geração do item do carrinho para checkout
        let cartItem = viewModel.buildCartItem()
        XCTAssertEqual(cartItem.unitPrice, 63.40, accuracy: 0.001)
        XCTAssertEqual(cartItem.quantity, 1)
        XCTAssertEqual(cartItem.subtotal, 63.40, accuracy: 0.001)
        XCTAssertEqual(cartItem.fractions.count, 2)
        XCTAssertEqual(cartItem.fractions[0].flavor?.name, "Calabresa Artesanal")
        XCTAssertEqual(cartItem.fractions[1].flavor?.name, "Parma com Rúcula & Grana")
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

        // Incrementar quantidade para 2 unidades
        viewModel.incrementQuantity()
        XCTAssertEqual(viewModel.quantity, 2)
        XCTAssertEqual(viewModel.totalPrice, 165.60, accuracy: 0.001)
    }
}
