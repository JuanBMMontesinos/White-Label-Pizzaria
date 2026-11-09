package br.com.pizzaria.client

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class ClientModelsTest {

    @Test
    fun `test cart item subtotal calculation`() {
        val size = ClientMockData.availableSizes[0] // Broto (39.90)
        val crust = ClientMockData.availableCrusts[0] // Tradicional (0.00)
        val flavor = ClientMockData.flavors[0] // Calabresa

        val item = ClientCartItem(
            title = "Pizza Broto Calabresa",
            size = size,
            crust = crust,
            fractions = listOf(FractionSlot(0, "Inteira", 1.0f, flavor)),
            quantity = 2,
            unitPrice = 39.90,
            imageUrl = flavor.imageUrl
        )

        assertEquals(79.80, item.subtotal, 0.001)
    }

    @Test
    fun `test flavors summary formatting for half and half`() {
        val size = ClientMockData.availableSizes[1] // Média
        val crust = ClientMockData.availableCrusts[1] // Catupiry
        val f1 = ClientMockData.flavors[0] // Calabresa
        val f2 = ClientMockData.flavors[1] // Margherita

        val item = ClientCartItem(
            title = "Pizza Média",
            size = size,
            crust = crust,
            fractions = listOf(
                FractionSlot(0, "1/2", 0.5f, f1),
                FractionSlot(1, "1/2", 0.5f, f2)
            ),
            quantity = 1,
            unitPrice = 64.80,
            imageUrl = f1.imageUrl
        )

        assertEquals("1/2 Calabresa Artesanal + 1/2 Margherita Especial", item.flavorsSummary)
    }

    @Test
    fun `test observations summary formatting`() {
        val size = ClientMockData.availableSizes[1]
        val crust = ClientMockData.availableCrusts[0]
        val f1 = ClientMockData.flavors[0]
        val f2 = ClientMockData.flavors[1]

        val item = ClientCartItem(
            title = "Pizza Média",
            size = size,
            crust = crust,
            fractions = listOf(
                FractionSlot(0, "1/2", 0.5f, f1, "Sem cebola"),
                FractionSlot(1, "1/2", 0.5f, f2, "Borda bem dourada")
            ),
            quantity = 1,
            unitPrice = 54.90,
            imageUrl = f1.imageUrl
        )

        assertEquals(
            "1/2 (Calabresa Artesanal): Sem cebola; 1/2 (Margherita Especial): Borda bem dourada",
            item.observationsSummary
        )
    }

    @Test
    fun `test size max flavors constraints`() {
        val broto = ClientMockData.availableSizes.first { it.name == "Broto" }
        val media = ClientMockData.availableSizes.first { it.name == "Média" }
        val grande = ClientMockData.availableSizes.first { it.name == "Grande" }
        val gigante = ClientMockData.availableSizes.first { it.name == "Gigante" }

        assertEquals(1, broto.maxFlavors)
        assertEquals(2, media.maxFlavors)
        assertEquals(3, grande.maxFlavors)
        assertEquals(4, gigante.maxFlavors)
    }

    @Test
    fun `test pricing calculation with highest flavor additional and crust`() {
        val grande = ClientMockData.availableSizes.first { it.name == "Grande" } // 69.90
        val catupiry = ClientMockData.availableCrusts.first { it.type == "catupiry" } // 9.90
        val parmaRucula = ClientMockData.flavors.first { it.name.contains("Parma") } // +8.50 (78.40)
        val calabresa = ClientMockData.flavors.first { it.name.contains("Calabresa") } // +0.00 (69.90)

        val selectedFlavors = listOf(parmaRucula, calabresa)
        val totalHighest = PizzaPricingEngine.calculateTotalUnitPrice(
            size = grande,
            selectedFlavors = selectedFlavors,
            crust = catupiry,
            pricingRule = PricingRuleType.HIGHEST
        )

        assertEquals(69.90 + 8.50 + 9.90, totalHighest, 0.001)
    }

    @Test
    fun `test PizzaPricingEngine weighted average vs highest rule`() {
        val grande = ClientMockData.availableSizes.first { it.name == "Grande" } // 69.90
        val tradicional = ClientMockData.availableCrusts.first { it.type == "traditional" } // 0.00
        val calabresa = ClientMockData.flavors.first { it.name.contains("Calabresa") } // 69.90
        val parma = ClientMockData.flavors.first { it.name.contains("Parma") } // 78.40

        val highestPrice = PizzaPricingEngine.calculateTotalUnitPrice(
            size = grande,
            selectedFlavors = listOf(calabresa, parma),
            crust = tradicional,
            pricingRule = PricingRuleType.HIGHEST
        )
        val weightedAveragePrice = PizzaPricingEngine.calculateTotalUnitPrice(
            size = grande,
            selectedFlavors = listOf(calabresa, parma),
            crust = tradicional,
            pricingRule = PricingRuleType.WEIGHTED_AVERAGE
        )

        assertEquals(78.40, highestPrice, 0.001)
        // (69.90 + 78.40) / 2 = 74.15
        assertEquals(74.15, weightedAveragePrice, 0.001)

        val explanationAvg = PizzaPricingEngine.explainPricingRule(
            size = grande,
            selectedFlavors = listOf(calabresa, parma),
            pricingRule = PricingRuleType.WEIGHTED_AVERAGE
        )
        assertTrue(explanationAvg.contains("Média Ponderada"))
    }

    @Test
    fun `test DynamicPricingEngine enforceFloorPrice clamps to minimum cost`() {
        // Preço normal 50.00, desconto 30% -> 35.00; se custo mínimo for 40.00, trava em 40.00
        val clamped = DynamicPricingEngine.enforceFloorPrice(
            basePrice = 50.0,
            discountPercent = 30.0,
            minCostPrice = 40.0
        )
        assertEquals(40.0, clamped.finalPrice, 0.001)
        assertTrue(clamped.floorPriceEnforced)

        // Preço normal 69.90, desconto 15% -> 59.42; se custo mínimo for 38.00, não trava
        val unclamped = DynamicPricingEngine.enforceFloorPrice(
            basePrice = 69.90,
            discountPercent = 15.0,
            minCostPrice = 38.0
        )
        assertEquals(59.42, unclamped.finalPrice, 0.01)
        assertFalse(unclamped.floorPriceEnforced)
    }

    @Test
    fun `test DynamicPricingEngine normalizeFlavorToken and applyDynamicPricingToFlavors`() {
        assertEquals("margherita", DynamicPricingEngine.normalizeFlavorToken("Marguerita"))
        assertEquals("mussarela", DynamicPricingEngine.normalizeFlavorToken("Muzzarela"))

        val state = ActiveDynamicPricingState(
            hasActiveEvent = true,
            eventType = DynamicPricingEventType.FLASH_SALE_IDLE,
            discountPercent = 15,
            targetFlavors = listOf("Margherita"),
            remainingSeconds = 600
        )
        val adjusted = DynamicPricingEngine.applyDynamicPricingToFlavors(ClientMockData.flavors, state)
        val margherita = adjusted.first { it.name.contains("Margherita") }
        val calabresa = adjusted.first { it.name.contains("Calabresa") }

        assertTrue(margherita.isFlashSale)
        assertEquals(15, margherita.discountPercent)
        assertTrue(margherita.savingsAmount > 0.0)
        assertFalse(calabresa.isFlashSale)
    }

    @Test
    fun `test TenantResolver normalizeTenantSlug aliases and dynamic onboarding slugs`() {
        assertEquals("pizzaria-teste-online", TenantResolver.normalizeTenantSlug("pizzaria-teste"))
        assertEquals("don-corleone-pizzaria", TenantResolver.normalizeTenantSlug("don-corleone"))
        assertEquals("forneria-napoletana", TenantResolver.normalizeTenantSlug("forneria-napoletana"))
        assertEquals("bella-napoli", TenantResolver.normalizeTenantSlug(null))
        assertEquals("pizzasxpto", TenantResolver.normalizeTenantSlug("PizzasXpto"))

        val dynamicTenant = TenantResolver.resolveTenant("pizzasxpto")
        assertEquals("pizzasxpto", dynamicTenant.slug)
        assertEquals("Pizzasxpto", dynamicTenant.name)
        assertFalse(dynamicTenant.isSuspended)
    }

    @Test
    fun `test ClientCartItem customSignature distinguishes observations and crust`() {
        val grande = ClientMockData.availableSizes.first { it.name == "Grande" }
        val catupiry = ClientMockData.availableCrusts.first { it.type == "catupiry" }
        val tradicional = ClientMockData.availableCrusts.first { it.type == "traditional" }
        val calabresa = ClientMockData.flavors[0]

        val item1 = ClientCartItem(
            title = "Pizza Grande",
            size = grande,
            crust = catupiry,
            fractions = listOf(FractionSlot(0, "Inteira", 1f, calabresa, "Sem cebola")),
            fractionObservations = mapOf(0 to "Sem cebola"),
            generalNotes = "Cortar em 8",
            quantity = 1,
            unitPrice = 79.80,
            imageUrl = ""
        )
        val item1Duplicate = item1.copy(id = "other-id", quantity = 2)
        val itemDifferentNote = item1.copy(generalNotes = "Massa fina")
        val itemDifferentCrust = item1.copy(crust = tradicional)

        assertEquals(item1.customSignature(), item1Duplicate.customSignature())
        assertNotEquals(item1.customSignature(), itemDifferentNote.customSignature())
        assertNotEquals(item1.customSignature(), itemDifferentCrust.customSignature())
    }

    @Test
    fun `test TenantChannels omnichannel defaults and custom parameters`() {
        val defaultChannels = TenantChannels()
        assertTrue(defaultChannels.whatsappEnabled)
        assertTrue(defaultChannels.telegramEnabled)
        assertEquals("Luigi", defaultChannels.agentName)
        assertTrue(defaultChannels.allowAiOrders)

        val customChannels = TenantChannels(
            whatsappEnabled = true,
            whatsappPhoneNumber = "+55 (11) 98765-4321",
            whatsappPhoneNumberClean = "5511987654321",
            telegramEnabled = true,
            telegramBotUsername = "@PizzariaNapoletanaBot",
            agentName = "Mario",
            agentWelcomeMessage = "Benvenuti!",
            allowAiOrders = true
        )

        assertEquals("5511987654321", customChannels.whatsappPhoneNumberClean)
        assertEquals("Mario", customChannels.agentName)
        assertEquals("@PizzariaNapoletanaBot", customChannels.telegramBotUsername)

        val tenantWithChannels = TenantBrand(
            name = "Bella Napoli",
            channels = customChannels
        )

        assertEquals("Mario", tenantWithChannels.channels.agentName)
        assertTrue(tenantWithChannels.channels.whatsappEnabled)
    }
}
