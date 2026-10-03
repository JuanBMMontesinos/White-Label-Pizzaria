package br.com.pizzaria.client

import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.ExperimentalAnimationApi
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInHorizontally
import androidx.compose.animation.slideOutHorizontally
import androidx.compose.animation.togetherWith
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import kotlinx.coroutines.launch

/**
 * Rotas de navegação da experiência do Cliente White-Label
 */
sealed class ClientScreenRoute {
    object Splash : ClientScreenRoute()
    object Menu : ClientScreenRoute()
    data class PizzaBuilder(val initialFlavor: ClientPizzaFlavor? = null) : ClientScreenRoute()
    object Cart : ClientScreenRoute()
    data class Checkout(
        val orderId: String = java.util.UUID.randomUUID().toString(),
        val orderNumber: String = "#${(1000..9999).random()}"
    ) : ClientScreenRoute()
    data class OrderTracking(
        val orderId: String,
        val orderNumber: String = "#1042"
    ) : ClientScreenRoute()
}

/**
 * Orquestrador Principal do Fluxo do Cliente no Android
 *
 * Gerencia o ciclo de vida completo:
 * 1. Splash Screen & Carregamento do Tenant (SplashScreen.kt)
 * 2. Cardápio Interativo com Filtros e Imagens Coil (MenuScreen.kt)
 * 3. Montador Interativo de Pizza Fracionada com Canvas (PizzaBuilderScreen.kt)
 * 4. Carrinho de Compras com Swipe-to-Delete e Resumo (CartScreen.kt)
 */
@Composable
fun ClientAppNavigation(
    initialRoute: ClientScreenRoute = ClientScreenRoute.Splash,
    tenant: TenantBrand = ClientMockData.defaultTenant
) {
    var currentRoute by remember { mutableStateOf<ClientScreenRoute>(initialRoute) }

    // Estado compartilhado do carrinho em memória
    val cartItems = remember {
        mutableStateListOf<ClientCartItem>().apply {
            // Item inicial de demonstração
            val defaultFlavor1 = ClientMockData.flavors[0] // Calabresa
            val defaultFlavor2 = ClientMockData.flavors[1] // Margherita
            val defaultSize = ClientMockData.availableSizes[2] // Grande
            val defaultCrust = ClientMockData.availableCrusts[1] // Catupiry

            add(
                ClientCartItem(
                    title = "Pizza ${defaultSize.name} (1/2 ${defaultFlavor1.name} + 1/2 ${defaultFlavor2.name})",
                    size = defaultSize,
                    crust = defaultCrust,
                    fractions = listOf(
                        FractionSlot(0, "1/2", 0.5f, defaultFlavor1, "Lado da calabresa sem cebola"),
                        FractionSlot(1, "1/2", 0.5f, defaultFlavor2, "Bastante manjericão fresco")
                    ),
                    quantity = 1,
                    unitPrice = defaultSize.basePrice + defaultCrust.additionalPrice,
                    imageUrl = defaultFlavor1.imageUrl
                )
            )
        }
    }

    val snackbarHostState = remember { SnackbarHostState() }
    val scope = rememberCoroutineScope()

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(Color(0xFF140F0D))
    ) {
        AnimatedContent(
            targetState = currentRoute,
            transitionSpec = {
                (slideInHorizontally { width -> width / 3 } + fadeIn()) togetherWith
                        (slideOutHorizontally { width -> -width / 3 } + fadeOut())
            },
            label = "screen_navigation"
        ) { route ->
            when (route) {
                is ClientScreenRoute.Splash -> {
                    SplashScreen(
                        tenant = tenant,
                        onNavigateToMenu = {
                            currentRoute = ClientScreenRoute.Menu
                        }
                    )
                }

                is ClientScreenRoute.Menu -> {
                    MenuScreen(
                        tenant = tenant,
                        products = ClientMockData.menuProducts,
                        cartItemCount = cartItems.sumOf { it.quantity },
                        onOpenPizzaBuilder = { flavor ->
                            currentRoute = ClientScreenRoute.PizzaBuilder(flavor)
                        },
                        onOpenCart = {
                            currentRoute = ClientScreenRoute.Cart
                        }
                    )
                }

                is ClientScreenRoute.PizzaBuilder -> {
                    PizzaBuilderScreen(
                        initialFlavor = route.initialFlavor,
                        sizes = ClientMockData.availableSizes,
                        crusts = ClientMockData.availableCrusts,
                        availableFlavors = ClientMockData.flavors,
                        onBack = {
                            currentRoute = ClientScreenRoute.Menu
                        },
                        onAddToCart = { newItem ->
                            cartItems.add(newItem)
                            scope.launch {
                                snackbarHostState.showSnackbar("Pizza adicionada ao carrinho!")
                            }
                            currentRoute = ClientScreenRoute.Cart
                        }
                    )
                }

                is ClientScreenRoute.Cart -> {
                    CartScreen(
                        items = cartItems,
                        tenant = tenant,
                        onBackToMenu = {
                            currentRoute = ClientScreenRoute.Menu
                        },
                        onUpdateQuantity = { itemId, newQty ->
                            val index = cartItems.indexOfFirst { it.id == itemId }
                            if (index != -1) {
                                if (newQty > 0) {
                                    cartItems[index] = cartItems[index].copy(quantity = newQty)
                                } else {
                                    cartItems.removeAt(index)
                                }
                            }
                        },
                        onRemoveItem = { itemToRemove ->
                            cartItems.remove(itemToRemove)
                            scope.launch {
                                snackbarHostState.showSnackbar("Item removido do carrinho")
                            }
                        },
                        onProceedToCheckout = {
                            val newOrderId = java.util.UUID.randomUUID().toString()
                            val newOrderNum = "#${(1000..9999).random()}"
                            currentRoute = ClientScreenRoute.Checkout(newOrderId, newOrderNum)
                        }
                    )
                }

                is ClientScreenRoute.Checkout -> {
                    CheckoutScreen(
                        cartItems = cartItems,
                        tenant = tenant,
                        orderId = route.orderId,
                        orderNumber = route.orderNumber,
                        onBack = {
                            currentRoute = ClientScreenRoute.Cart
                        },
                        onPaymentSuccess = { paidOrderId, paidOrderNumber ->
                            cartItems.clear()
                            currentRoute = ClientScreenRoute.OrderTracking(paidOrderId, paidOrderNumber)
                        }
                    )
                }

                is ClientScreenRoute.OrderTracking -> {
                    OrderTrackingScreen(
                        orderId = route.orderId,
                        orderNumber = route.orderNumber,
                        tenant = tenant,
                        onBackToMenu = {
                            currentRoute = ClientScreenRoute.Menu
                        }
                    )
                }
            }
        }

        SnackbarHost(
            hostState = snackbarHostState,
            modifier = Modifier.align(Alignment.BottomCenter)
        )
    }
}
