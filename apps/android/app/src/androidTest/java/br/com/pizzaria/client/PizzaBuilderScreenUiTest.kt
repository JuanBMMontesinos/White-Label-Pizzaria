package br.com.pizzaria.client

import androidx.compose.ui.test.assertHasClickAction
import androidx.compose.ui.test.assertIsEnabled
import androidx.compose.ui.test.assertIsNotEnabled
import androidx.compose.ui.test.assertTextContains
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
import androidx.test.ext.junit.runners.AndroidJUnit4
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith

/**
 * Teste de UI Instrumentado nativo (Compose Test) para o PizzaBuilderScreen.
 *
 * Valida em runtime nativo Android:
 * 1. Comportamento da seleção fracionada de 2 sabores.
 * 2. Cálculo dinâmico do preço pelo sabor de maior valor.
 * 3. Habilitação do CTA e despacho do evento de adicionar ao carrinho.
 */
@RunWith(AndroidJUnit4::class)
class PizzaBuilderScreenUiTest {

    @get:Rule
    val composeTestRule = createComposeRule()

    @Test
    fun testSelectTwoFlavorsAndVerifyHighestPriceCalculationAndAddToCart() {
        var addedCartItem: ClientCartItem? = null

        composeTestRule.setContent {
            PizzaBuilderScreen(
                initialFlavor = null,
                onAddToCart = { item ->
                    addedCartItem = item
                }
            )
        }

        // 1. Verifica estado inicial com botão desabilitado
        composeTestRule.onNodeWithTag("add_to_cart_button")
            .assertExists()
            .assertIsNotEnabled()

        composeTestRule.onNodeWithText("Escolha todos os sabores")
            .assertExists()

        // 2. Seleciona o 1º sabor: Calabresa Artesanal (adicional R$ 0,00)
        composeTestRule.onNodeWithTag("flavor_choose_btn_flavor-calabresa")
            .performScrollTo()
            .assertExists()
            .assertHasClickAction()
            .performClick()

        // Botão continua desabilitado
        composeTestRule.onNodeWithTag("add_to_cart_button")
            .assertIsNotEnabled()

        // 3. Seleciona o 2º sabor: Parma com Rúcula & Grana (adicional R$ 8,50)
        composeTestRule.onNodeWithTag("flavor_choose_btn_flavor-parma-rucula")
            .performScrollTo()
            .assertExists()
            .assertHasClickAction()
            .performClick()

        // 4. Verifica que o preço total calculado reflete o maior adicional (+ R$ 8,50)
        // R$ 69,90 + R$ 8,50 = R$ 78,40
        composeTestRule.onNodeWithTag("total_price_text")
            .assertExists()
            .assertTextContains("78,40", substring = true)

        // 5. Botão "Adicionar ao Carrinho" está habilitado
        composeTestRule.onNodeWithTag("add_to_cart_button")
            .assertIsEnabled()

        composeTestRule.onNodeWithText("Adicionar ao Carrinho")
            .assertExists()

        // 6. Clica em "Adicionar ao Carrinho"
        composeTestRule.onNodeWithTag("add_to_cart_button")
            .performClick()

        // 7. Valida objeto gerado
        assertNotNull("Cart item não deve ser nulo", addedCartItem)
        val cartItem = addedCartItem!!
        assertEquals("Grande", cartItem.size.name)
        assertEquals(78.40, cartItem.unitPrice, 0.001)
        assertEquals(2, cartItem.fractions.size)
        assertEquals("Calabresa Artesanal", cartItem.fractions[0].flavor?.name)
        assertEquals("Parma com Rúcula & Grana", cartItem.fractions[1].flavor?.name)
    }
}
