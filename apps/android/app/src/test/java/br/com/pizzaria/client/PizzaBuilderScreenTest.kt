package br.com.pizzaria.client

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * Teste unitário de regras de negócio do PizzaBuilderScreen:
 * 1. Seleção de 2 sabores para frações 1/2.
 * 2. Cálculo de preço tanto pela regra do Maior Sabor (HIGHEST) quanto pela Média Ponderada (WEIGHTED_AVERAGE).
 * 3. Propagação de observações individuais por fração (`fractionObservations`) e observação geral (`generalNotes`).
 */
class PizzaBuilderScreenTest {

    @Test
    fun testPizzaBuilderTwoFlavorsSelectionCalculatesHighestPriceAndAddsToCart() {
        val availableSizes = ClientMockData.availableSizes
        val availableCrusts = ClientMockData.availableCrusts
        val availableFlavors = ClientMockData.flavors

        // 1. Estado inicial do montador: Tamanho Grande (base R$ 69,90), Borda Tradicional (R$ 0,00)
        val selectedSize = availableSizes.first { it.name == "Grande" }
        val selectedCrust = availableCrusts.first { it.type == "traditional" }

        val flavorCount = 2
        val fractionLabel = "1/2"
        val fractionValue = 1f / flavorCount

        val slots = mutableListOf<FractionSlot>()
        for (i in 0 until flavorCount) {
            slots.add(
                FractionSlot(
                    slotIndex = i,
                    fractionLabel = fractionLabel,
                    fractionValue = fractionValue,
                    flavor = null
                )
            )
        }

        fun isAllFlavorsSelected(): Boolean = slots.isNotEmpty() && slots.all { it.flavor != null }

        fun calculatePrice(rule: PricingRuleType = PricingRuleType.HIGHEST): Double {
            val selectedFlavors = slots.mapNotNull { it.flavor }
            return PizzaPricingEngine.calculateTotalUnitPrice(
                size = selectedSize,
                selectedFlavors = selectedFlavors,
                crust = selectedCrust,
                pricingRule = rule
            )
        }

        // Verificação inicial: botão desabilitado
        assertFalse("Botão de checkout deve iniciar desabilitado", isAllFlavorsSelected())
        assertEquals(69.90, calculatePrice(), 0.001)

        // 2. Simula seleção do 1º sabor: "Calabresa Artesanal" (R$ 69,90) com observação na fração 1
        val flavor1 = availableFlavors.first { it.name.contains("Calabresa") }
        slots[0] = slots[0].copy(flavor = flavor1, notes = "Sem cebola na metade calabresa")

        assertFalse("Com apenas 1 sabor selecionado, o checkout deve continuar desabilitado", isAllFlavorsSelected())

        // 3. Simula seleção do 2º sabor: "Parma com Rúcula & Grana" (R$ 78,40) com observação na fração 2
        val flavor2 = availableFlavors.first { it.name.contains("Parma") }
        slots[1] = slots[1].copy(flavor = flavor2, notes = "Rúcula enviada separada")

        // 4. Verificação de ativação do botão
        assertTrue("Com os 2 sabores selecionados, o botão deve estar habilitado", isAllFlavorsSelected())

        // 5. Verificação da regra do MAIOR VALOR (HIGHEST): max(69,90, 78,40) = R$ 78,40
        val highestPrice = calculatePrice(PricingRuleType.HIGHEST)
        assertEquals(78.40, highestPrice, 0.001)

        // 6. Verificação da regra da MÉDIA PONDERADA (WEIGHTED_AVERAGE): (69,90 + 78,40) / 2 = R$ 74,15
        val weightedAveragePrice = calculatePrice(PricingRuleType.WEIGHTED_AVERAGE)
        assertEquals(74.15, weightedAveragePrice, 0.001)

        // 7. Simulação do clique em "Adicionar ao Carrinho" com observações por fração e geral
        var addedCartItem: ClientCartItem? = null
        val onAddToCart: (ClientCartItem) -> Unit = { item ->
            addedCartItem = item
        }

        if (isAllFlavorsSelected()) {
            val flavorSummary = slots.joinToString(" + ") {
                "${if (slots.size > 1) "${it.fractionLabel} " else ""}${it.flavor?.name}"
            }
            val fractionObsMap = slots.mapIndexedNotNull { idx, slot ->
                slot.notes.trim().takeIf { it.isNotEmpty() }?.let { idx to it }
            }.toMap()

            val cartItem = ClientCartItem(
                title = "Pizza ${selectedSize.name} ($flavorSummary)",
                size = selectedSize,
                crust = selectedCrust,
                fractions = slots.toList(),
                fractionObservations = fractionObsMap,
                generalNotes = "Massa bem assada",
                quantity = 1,
                unitPrice = highestPrice,
                imageUrl = slots.firstOrNull()?.flavor?.imageUrl ?: ""
            )
            onAddToCart(cartItem)
        }

        // 8. Asserções do item adicionado ao carrinho
        assertNotNull("Item do carrinho deve ter sido gerado com sucesso", addedCartItem)
        val item = addedCartItem!!
        assertEquals("Grande", item.size.name)
        assertEquals(78.40, item.unitPrice, 0.001)
        assertEquals(2, item.fractions.size)
        assertEquals("Calabresa Artesanal", item.fractions[0].flavor?.name)
        assertEquals("Parma com Rúcula & Grana", item.fractions[1].flavor?.name)
        assertEquals("Sem cebola na metade calabresa", item.fractionObservations[0])
        assertEquals("Rúcula enviada separada", item.fractionObservations[1])
        assertEquals("Massa bem assada", item.generalNotes)
        assertTrue(item.observationsSummary.contains("Sem cebola na metade calabresa"))
        assertTrue(item.observationsSummary.contains("Geral: Massa bem assada"))
    }
}
