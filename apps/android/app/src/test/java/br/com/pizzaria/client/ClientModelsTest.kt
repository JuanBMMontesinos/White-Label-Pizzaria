package br.com.pizzaria.client

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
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

        assertEquals("1/2 (Calabresa Artesanal): Sem cebola; 1/2 (Margherita Especial): Borda bem dourada", item.observationsSummary)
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
        val parmaRucula = ClientMockData.flavors.first { it.name.contains("Parma") } // +8.50
        val calabresa = ClientMockData.flavors.first { it.name.contains("Calabresa") } // +0.00

        val selectedFlavors = listOf(parmaRucula, calabresa)
        val highestExtra = selectedFlavors.maxOf { it.additionalPrice }
        val expectedTotal = grande.basePrice + highestExtra + catupiry.additionalPrice

        assertEquals(69.90 + 8.50 + 9.90, expectedTotal, 0.001)
    }
}
