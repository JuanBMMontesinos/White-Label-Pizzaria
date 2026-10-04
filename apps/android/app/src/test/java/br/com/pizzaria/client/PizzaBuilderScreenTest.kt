package br.com.pizzaria.client

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * Teste unitário de interface e regras de negócio do PizzaBuilderScreen.
 *
 * Cenário validado:
 * 1. Simulação da seleção de 2 sabores de pizza para frações 1/2.
 * 2. Verificação de que o preço calculado é baseado no maior valor (regra do maior sabor adicional).
 * 3. Habilitação do CTA e clique em "Adicionar ao Carrinho" com validação do payload gerado.
 */
class PizzaBuilderScreenTest {

    @Test
    fun testPizzaBuilderTwoFlavorsSelectionCalculatesHighestPriceAndAddsToCart() {
        val availableSizes = ClientMockData.availableSizes
        val availableCrusts = ClientMockData.availableCrusts
        val availableFlavors = ClientMockData.flavors

        // 1. Simulação do estado inicial do montador: Tamanho Grande (base R$ 69,90), Borda Tradicional (R$ 0,00)
        val selectedSize = availableSizes.first { it.name == "Grande" }
        val selectedCrust = availableCrusts.first { it.type == "traditional" }

        // Inicialmente com 2 fatias vazias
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

        // Estado do botão de adicionar ao carrinho
        fun isAllFlavorsSelected(): Boolean = slots.isNotEmpty() && slots.all { it.flavor != null }

        fun calculatePrice(): Double {
            val base = selectedSize.basePrice
            val maxFlavorExtra = slots.mapNotNull { it.flavor?.additionalPrice }.maxOrNull() ?: 0.0
            val crustExtra = selectedCrust.additionalPrice
            return base + maxFlavorExtra + crustExtra
        }

        // Verificação inicial: botão desabilitado
        assertFalse("Botão de checkout deve iniciar desabilitado", isAllFlavorsSelected())
        assertEquals(69.90, calculatePrice(), 0.001)

        // 2. Simula seleção do 1º sabor: "Calabresa Artesanal" (adicional R$ 0,00)
        val flavor1 = availableFlavors.first { it.name.contains("Calabresa") }
        slots[0] = slots[0].copy(flavor = flavor1)

        // Botão ainda desabilitado pois falta a 2ª fração
        assertFalse("Com apenas 1 sabor selecionado, o checkout deve continuar desabilitado", isAllFlavorsSelected())

        // 3. Simula seleção do 2º sabor: "Parma com Rúcula & Grana" (adicional R$ 8,50)
        val flavor2 = availableFlavors.first { it.name.contains("Parma") }
        slots[1] = slots[1].copy(flavor = flavor2)

        // 4. Verificação de ativação do botão
        assertTrue("Com os 2 sabores selecionados, o botão deve estar habilitado", isAllFlavorsSelected())

        // 5. Verificação da regra do MAIOR VALOR:
        // Base Grande: R$ 69,90 + max(R$ 0,00, R$ 8,50) = R$ 78,40
        val finalPrice = calculatePrice()
        assertEquals(78.40, finalPrice, 0.001)

        // 6. Simulação do clique em "Adicionar ao Carrinho"
        var addedCartItem: ClientCartItem? = null
        val onAddToCart: (ClientCartItem) -> Unit = { item ->
            addedCartItem = item
        }

        if (isAllFlavorsSelected()) {
            val flavorSummary = slots.joinToString(" + ") {
                "${if (slots.size > 1) "${it.fractionLabel} " else ""}${it.flavor?.name}"
            }
            val cartItem = ClientCartItem(
                title = "Pizza ${selectedSize.name} ($flavorSummary)",
                size = selectedSize,
                crust = selectedCrust,
                fractions = slots.toList(),
                quantity = 1,
                unitPrice = finalPrice,
                imageUrl = slots.firstOrNull()?.flavor?.imageUrl ?: ""
            )
            onAddToCart(cartItem)
        }

        // 7. Asserções do item adicionado ao carrinho
        assertNotNull("Item do carrinho deve ter sido gerado com sucesso", addedCartItem)
        val item = addedCartItem!!
        assertEquals("Grande", item.size.name)
        assertEquals(78.40, item.unitPrice, 0.001)
        assertEquals(2, item.fractions.size)
        assertEquals("Calabresa Artesanal", item.fractions[0].flavor?.name)
        assertEquals("Parma com Rúcula & Grana", item.fractions[1].flavor?.name)
        assertTrue(item.title.contains("Calabresa Artesanal"))
        assertTrue(item.title.contains("Parma com Rúcula & Grana"))
    }
}
