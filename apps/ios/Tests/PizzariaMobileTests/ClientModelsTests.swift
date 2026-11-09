//
//  ClientModelsTests.swift
//  PizzariaMobileTests
//
//  Testes unitários para as regras de negócio do Cliente iOS:
//  - Regra de cobrança pelo sabor de maior valor (.highest) e Média Ponderada (.weightedAverage)
//  - Motor de Precificação Dinâmica e trava de piso mínimo (enforceFloorPrice: costPrice * 1.15)
//  - Normalização de slug multi-tenant (normalizeTenantSlug) e particionamento de carrinho (cartsByTenant)
//  - Deduplicação por customSignature, trava de pedido mínimo, cupons e bloqueio de pagamento presencial em Retirada (.pickup)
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

        let breakdown = PizzaPricingEngine.calculatePrice(
            size: sizeGrande,
            crust: crustCatupiry,
            slots: slots,
            pricingRule: .highest
        )

        let cartItem = ClientCartItem(
            title: "Pizza Grande Meio a Meio",
            size: sizeGrande,
            crust: crustCatupiry,
            fractions: slots,
            quantity: 2,
            unitPrice: breakdown.finalUnitPrice,
            pricingRule: .highest,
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

    func testWeightedAveragePricingRuleCalculation() {
        let sizeMedia = ClientMockData.availableSizes[1] // Base: R$ 54.90
        let crustTradicional = ClientMockData.availableCrusts[0] // Borda: R$ 0.00

        let flavorCalabresa = ClientMockData.flavors[0] // adicional: R$ 0.00
        let flavorParma = ClientMockData.flavors[6] // adicional: +R$ 8.50

        let slots = [
            FractionSlot(slotIndex: 0, fractionLabel: "1/2", flavor: flavorCalabresa),
            FractionSlot(slotIndex: 1, fractionLabel: "1/2", flavor: flavorParma)
        ]

        let breakdown = PizzaPricingEngine.calculatePrice(
            size: sizeMedia,
            crust: crustTradicional,
            slots: slots,
            pricingRule: .weightedAverage
        )

        // Média ponderada dos adicionais: (0.00 + 8.50) / 2 = 4.25
        // Preço Unitário: 54.90 + 4.25 = 59.15
        XCTAssertEqual(breakdown.flavorAdditional, 4.25, accuracy: 0.001)
        XCTAssertEqual(breakdown.finalUnitPrice, 59.15, accuracy: 0.001)
    }

    func testEnforceFloorPriceProtectionInFlashSale() {
        // Cenário 1: Desconto moderado que não viola o piso de custo + 15%
        // basePrice: 60.0, costPrice: 25.0 -> floorPrice = 28.75
        // 20% OFF de 60.0 = 48.0 (>= 28.75) -> sem clamp
        let resultNormal = DynamicPricingEngine.enforceFloorPrice(
            basePrice: 60.0,
            discountPercent: 20.0,
            minCostPrice: 25.0
        )
        XCTAssertFalse(resultNormal.wasClampedByFloor)
        XCTAssertEqual(resultNormal.finalPrice, 48.0, accuracy: 0.001)
        XCTAssertEqual(resultNormal.savingsAmount, 12.0, accuracy: 0.001)

        // Cenário 2: Desconto agressivo que violaria o piso (costPrice: 40.0 -> floorPrice = 46.0)
        // 35% OFF de 60.0 seria 39.0 (< 46.0) -> deve travar em 46.0!
        let resultClamped = DynamicPricingEngine.enforceFloorPrice(
            basePrice: 60.0,
            discountPercent: 35.0,
            minCostPrice: 40.0
        )
        XCTAssertTrue(resultClamped.wasClampedByFloor)
        XCTAssertEqual(resultClamped.floorPrice, 46.0, accuracy: 0.001)
        XCTAssertEqual(resultClamped.finalPrice, 46.0, accuracy: 0.001)
        XCTAssertEqual(resultClamped.savingsAmount, 14.0, accuracy: 0.001)
    }

    func testTenantSlugNormalizationAndDynamicPricingResolution() {
        XCTAssertEqual(TenantResolver.normalizeTenantSlug("  Forneria Napoletana! "), "forneria-napoletana")
        XCTAssertEqual(TenantResolver.normalizeTenantSlug("Don_Corleone_Pizzaria"), "don-corleone-pizzaria")
        XCTAssertEqual(TenantResolver.normalizeTenantSlug("   "), "bella-napoli")
        XCTAssertEqual(TenantResolver.normalizeTenantSlug("PizzasXpto"), "pizzasxpto")

        let dynamicTenant = ClientMockData.tenant(for: "PizzasXpto")
        XCTAssertEqual(dynamicTenant.slug, "pizzasxpto")
        XCTAssertFalse(dynamicTenant.isSuspended)

        let forneria = ClientMockData.tenant(for: "forneria-napoletana")
        XCTAssertEqual(forneria.pricingRule, .weightedAverage)
        XCTAssertEqual(forneria.activeDynamicPricing?.type, .flashSaleIdle)

        let corleone = ClientMockData.tenant(for: "don-corleone-pizzaria")
        XCTAssertEqual(corleone.activeDynamicPricing?.type, .peakModulation)
        XCTAssertEqual(corleone.peakSurcharge, 2.0, accuracy: 0.001)
    }

    @MainActor
    func testCartPartitioningByTenantAndSignatureDeduplication() {
        let suiteName = "test_cart_partition_\(UUID().uuidString)"
        let customDefaults = UserDefaults(suiteName: suiteName)!
        defer { customDefaults.removePersistentDomain(forName: suiteName) }

        let viewModel = CartViewModel(initialItems: [], tenant: ClientMockData.defaultTenant, defaults: customDefaults)
        XCTAssertEqual(viewModel.activeTenantSlug, "bella-napoli")
        XCTAssertEqual(viewModel.items.count, 0)

        let slot = FractionSlot(slotIndex: 0, fractionLabel: "Inteira", flavor: ClientMockData.flavors[0], notes: "Bem assada")
        let itemA = ClientCartItem(
            title: "Pizza Média Calabresa",
            size: ClientMockData.availableSizes[1],
            crust: ClientMockData.availableCrusts[0],
            fractions: [slot],
            quantity: 1,
            unitPrice: 54.90,
            imageUrl: ""
        )
        let itemADuplicate = ClientCartItem(
            title: "Pizza Média Calabresa",
            size: ClientMockData.availableSizes[1],
            crust: ClientMockData.availableCrusts[0],
            fractions: [slot],
            quantity: 2,
            unitPrice: 54.90,
            imageUrl: ""
        )

        // Deduplicação por customSignature deve somar as quantidades (1 + 2 = 3) no mesmo item
        viewModel.addItem(itemA)
        viewModel.addItem(itemADuplicate)
        XCTAssertEqual(viewModel.items.count, 1)
        XCTAssertEqual(viewModel.itemsCount, 3)

        // Troca de tenant para "forneria-napoletana" deve isolar a sacola
        viewModel.switchTenantSlug("forneria-napoletana")
        XCTAssertEqual(viewModel.activeTenantSlug, "forneria-napoletana")
        XCTAssertEqual(viewModel.itemsCount, 0)

        // Retornar para "bella-napoli" preserva os 3 itens anteriores
        viewModel.switchTenantSlug("bella-napoli")
        XCTAssertEqual(viewModel.itemsCount, 3)
    }

    @MainActor
    func testMinimumOrderLockAndAllCoupons() {
        let suiteName = "test_cart_min_order_\(UUID().uuidString)"
        let customDefaults = UserDefaults(suiteName: suiteName)!
        defer { customDefaults.removePersistentDomain(forName: suiteName) }

        let viewModel = CartViewModel(initialItems: [], tenant: ClientMockData.defaultTenant, defaults: customDefaults)
        // Pedido mínimo de bella-napoli = R$ 35.00
        let cheapItem = ClientCartItem(
            title: "Broto Simples",
            size: ClientMockData.availableSizes[0],
            crust: ClientMockData.availableCrusts[0],
            fractions: [FractionSlot(slotIndex: 0, fractionLabel: "Inteira", flavor: ClientMockData.flavors[0])],
            quantity: 1,
            unitPrice: 25.00,
            imageUrl: ""
        )
        viewModel.addItem(cheapItem)

        XCTAssertTrue(viewModel.isBelowMinimumOrder)
        XCTAssertFalse(viewModel.canProceedToCheckout)
        XCTAssertEqual(viewModel.remainingForMinimumOrder, 10.00, accuracy: 0.001)

        // Incrementa para R$ 50.00 >= R$ 35.00
        viewModel.incrementQuantity(for: cheapItem.id)
        XCTAssertFalse(viewModel.isBelowMinimumOrder)
        XCTAssertTrue(viewModel.canProceedToCheckout)

        // Testa PRIMEIRACOMPRA (10%)
        viewModel.couponCode = "PRIMEIRACOMPRA"
        viewModel.applyCoupon()
        XCTAssertEqual(viewModel.couponDiscountPercent, 10.0)
        XCTAssertEqual(viewModel.discountAmount, 5.0, accuracy: 0.001)

        // Testa FRETEGRATIS (5% + isenção do frete base)
        viewModel.couponCode = "FRETEGRATIS"
        viewModel.applyCoupon()
        XCTAssertEqual(viewModel.couponDiscountPercent, 5.0)
        XCTAssertTrue(viewModel.isFreeShippingEligible)
        XCTAssertEqual(viewModel.deliveryFee, 0.0, accuracy: 0.001)

        // Testa CHEF20 (20%)
        viewModel.couponCode = "CHEF20"
        viewModel.applyCoupon()
        XCTAssertEqual(viewModel.couponDiscountPercent, 20.0)
        XCTAssertEqual(viewModel.discountAmount, 10.0, accuracy: 0.001)
    }

    @MainActor
    func testPickupModeBlocksCashOnDeliveryAndRevertsToPix() {
        let suiteName = "test_pickup_restriction_\(UUID().uuidString)"
        let customDefaults = UserDefaults(suiteName: suiteName)!
        defer { customDefaults.removePersistentDomain(forName: suiteName) }

        let viewModel = CartViewModel(initialItems: [], defaults: customDefaults)
        viewModel.selectedPaymentMethod = .cashOnDelivery
        XCTAssertEqual(viewModel.selectedPaymentMethod, .cashOnDelivery)

        // Ao alternar para Retirada na Loja (.pickup), .cashOnDelivery deve reverter automaticamente para .pix
        viewModel.setDeliveryMode(.pickup)
        XCTAssertEqual(viewModel.selectedPaymentMethod, .pix)
        XCTAssertNotNil(viewModel.pickupPaymentWarning)
        XCTAssertFalse(viewModel.allowedPaymentMethods.contains(.cashOnDelivery))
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

    @MainActor
    func testTenantThemeManagerAndDedicatedAppFlag() {
        let forneria = ClientMockData.tenant(for: "forneria-napoletana")
        XCTAssertTrue(forneria.isDedicatedApp)
        XCTAssertEqual(forneria.primaryColorHex, "#C1121F")
        XCTAssertEqual(forneria.secondaryColorHex, "#780000")

        TenantThemeManager.shared.applyTheme(for: forneria)
        XCTAssertEqual(TenantThemeManager.shared.currentTenantSlug, "forneria-napoletana")

        let donCorleone = ClientMockData.tenant(for: "don-corleone-pizzaria")
        XCTAssertTrue(donCorleone.isDedicatedApp)
        XCTAssertEqual(donCorleone.primaryColorHex, "#1B4332")
        XCTAssertEqual(donCorleone.secondaryColorHex, "#2D6A4F")

        TenantThemeManager.shared.applyTheme(for: donCorleone)
        XCTAssertEqual(TenantThemeManager.shared.currentTenantSlug, "don-corleone-pizzaria")
    }

    @MainActor
    func testWhiteLabelTenantResolverAndXcconfigEquivalents() {
        // Testa Forneria Napoletana
        let forneriaSlug = "forneria-napoletana"
        let forneriaTenant = ClientMockData.tenant(for: forneriaSlug)
        XCTAssertEqual(forneriaTenant.name, "Forneria Napoletana Artesanal")
        XCTAssertTrue(forneriaTenant.isDedicatedApp)

        // Testa Don Corleone
        let donCorleoneSlug = "don-corleone-pizzaria"
        let donCorleoneTenant = ClientMockData.tenant(for: donCorleoneSlug)
        XCTAssertEqual(donCorleoneTenant.name, "Don Corleone Pizzaria Gourmet")
        XCTAssertTrue(donCorleoneTenant.isDedicatedApp)

        // Testa Pizzaria Teste
        let testeSlug = "pizzaria-teste-online"
        let testeTenant = ClientMockData.tenant(for: testeSlug)
        XCTAssertEqual(testeTenant.name, "Pizzaria Teste")
        XCTAssertTrue(testeTenant.isDedicatedApp)

        // Testa Bella Napoli (Global Multi-Tenant)
        let globalSlug = "bella-napoli"
        let globalTenant = ClientMockData.tenant(for: globalSlug)
        XCTAssertEqual(globalTenant.name, "Bella Napoli Pizzaria")
        XCTAssertFalse(globalTenant.isDedicatedApp)
    }

    func testTenantChannelsOmnichannelDefaultsAndCustomParameters() {
        let defaultChannels = TenantChannels()
        XCTAssertTrue(defaultChannels.whatsappEnabled)
        XCTAssertTrue(defaultChannels.telegramEnabled)
        XCTAssertEqual(defaultChannels.agentName, "Luigi")
        XCTAssertTrue(defaultChannels.allowAiOrders)

        let customChannels = TenantChannels(
            whatsappEnabled: true,
            whatsappPhoneNumber: "+55 (11) 98765-4321",
            whatsappPhoneNumberClean: "5511987654321",
            telegramEnabled: true,
            telegramBotUsername: "@PizzariaNapoletanaBot",
            agentName: "Mario",
            agentWelcomeMessage: "Benvenuti!",
            allowAiOrders: true
        )

        XCTAssertEqual(customChannels.whatsappPhoneNumberClean, "5511987654321")
        XCTAssertEqual(customChannels.agentName, "Mario")
        XCTAssertEqual(customChannels.telegramBotUsername, "@PizzariaNapoletanaBot")

        let tenantWithChannels = TenantBrand(
            name: "Bella Napoli",
            channels: customChannels
        )

        XCTAssertEqual(tenantWithChannels.channels.agentName, "Mario")
        XCTAssertTrue(tenantWithChannels.channels.whatsappEnabled)
    }
}
