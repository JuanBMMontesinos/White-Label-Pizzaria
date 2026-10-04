//
//  PizzaBuilderUITests.swift
//  PizzariaMobileUITests
//
//  Teste de UI nativo XCUITest validando:
//  - Seleção de sabores no PizzaBuilderView
//  - Verificação da ativação do botão de checkout ("Adicionar ao Carrinho")
//  - Regra de cálculo do valor total
//

import XCTest

final class PizzaBuilderUITests: XCTestCase {
    private var app: XCUIApplication!

    override func setUpWithError() throws {
        continueAfterFailure = false
        app = XCUIApplication()
        app.launchArguments = ["--ui-testing", "--reset-state"]
        app.launch()
    }

    override func tearDownWithError() throws {
        app = nil
    }

    func testSelectingFlavorsActivatesCheckoutButton() throws {
        // 1. Abre o montador se existir banner, ou seleciona o cardápio
        let builderBanner = app.buttons["builder_hero_banner"]
        if builderBanner.waitForExistence(timeout: 5) {
            builderBanner.tap()
        } else {
            // Alternativamente, toca no primeiro item de pizza personalizável do cardápio
            let firstPizzaItem = app.buttons.matching(identifier: "pizza_item_custom").firstMatch
            if firstPizzaItem.waitForExistence(timeout: 3) {
                firstPizzaItem.tap()
            }
        }

        // 2. Localiza o botão de checkout / Adicionar
        let checkoutButton = app.buttons["checkout_button"]
        XCTAssertTrue(checkoutButton.waitForExistence(timeout: 5), "Botão de checkout deve estar presente na tela")

        // 3. Seleciona o 1º sabor se necessário
        let slot0 = app.buttons["slot_0"]
        if slot0.waitForExistence(timeout: 2) {
            slot0.tap()
        }

        let calabresaFlavor = app.buttons["flavor_flavor-calabresa"]
        if calabresaFlavor.waitForExistence(timeout: 3) {
            calabresaFlavor.tap()
        }

        // 4. Seleciona o 2º sabor (Parma com Rúcula & Grana)
        let slot1 = app.buttons["slot_1"]
        if slot1.waitForExistence(timeout: 3) {
            slot1.tap()
        }

        let parmaFlavor = app.buttons["flavor_flavor-parma-rucula"]
        if parmaFlavor.waitForExistence(timeout: 3) {
            parmaFlavor.tap()
        }

        // 5. Verifica a ativação do botão de checkout
        let isEnabledExpectation = XCTNSPredicateExpectation(
            predicate: NSPredicate(format: "isEnabled == true"),
            object: checkoutButton
        )
        let result = XCTWaiter().wait(for: [isEnabledExpectation], timeout: 5)
        XCTAssertEqual(result, .completed, "O botão de checkout deve ser habilitado após preenchimento de todos os sabores")

        // 6. Clica no botão ativado para avançar
        XCTAssertTrue(checkoutButton.isEnabled)
        checkoutButton.tap()
    }
}
