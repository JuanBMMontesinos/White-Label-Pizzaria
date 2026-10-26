package br.com.pizzaria.client

import android.content.Context
import androidx.activity.compose.BackHandler
import androidx.compose.animation.AnimatedContent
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
import androidx.compose.runtime.mutableDoubleStateOf
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateMapOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.runtime.snapshots.SnapshotStateList
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import com.pizzaria.app.presentation.theme.PizzariaTheme
import kotlinx.coroutines.launch
import org.json.JSONObject
import java.util.UUID

/**
 * Rotas de navegação da experiência do Cliente White-Label
 */
sealed class ClientScreenRoute {
    object Splash : ClientScreenRoute()
    object Menu : ClientScreenRoute()
    data class PizzaBuilder(val initialFlavor: ClientPizzaFlavor? = null) : ClientScreenRoute()
    object Cart : ClientScreenRoute()
    data class Checkout(
        val orderId: String = UUID.randomUUID().toString(),
        val orderNumber: String = "#${(1000..9999).random()}",
        val deliveryMode: DeliveryMode = DeliveryMode.DELIVERY,
        val couponCode: String = "",
        val couponDiscount: Double = 0.0
    ) : ClientScreenRoute()
    data class OrderTracking(
        val orderId: String,
        val orderNumber: String = "#1042",
        val deliveryMode: DeliveryMode = DeliveryMode.DELIVERY,
        val deliveryAddress: String = ""
    ) : ClientScreenRoute()
}

/**
 * Persistência local leve em SharedPreferences para Perfil do Cliente e Pedido Ativo por Tenant
 */
object ClientStatePersistence {
    private const val PREFS_NAME = "pizzaria_client_state_prefs"

    fun loadCustomerProfile(context: Context, tenantSlug: String): CustomerProfile {
        return try {
            val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            val raw = prefs.getString("profile_$tenantSlug", null)
                ?: return ClientMockData.defaultCustomerProfile
            val json = JSONObject(raw)
            CustomerProfile(
                fullName = json.optString("fullName", ClientMockData.defaultCustomerProfile.fullName),
                phone = json.optString("phone", ClientMockData.defaultCustomerProfile.phone),
                email = json.optString("email", ClientMockData.defaultCustomerProfile.email),
                cep = json.optString("cep", ClientMockData.defaultCustomerProfile.cep),
                street = json.optString("street", ClientMockData.defaultCustomerProfile.street),
                number = json.optString("number", ClientMockData.defaultCustomerProfile.number),
                complement = json.optString("complement", ClientMockData.defaultCustomerProfile.complement),
                neighborhood = json.optString("neighborhood", ClientMockData.defaultCustomerProfile.neighborhood),
                city = json.optString("city", ClientMockData.defaultCustomerProfile.city),
                state = json.optString("state", ClientMockData.defaultCustomerProfile.state),
                referencePoint = json.optString("referencePoint", ClientMockData.defaultCustomerProfile.referencePoint),
                isGoogleAuthenticated = json.optBoolean("isGoogleAuthenticated", false)
            )
        } catch (_: Exception) {
            ClientMockData.defaultCustomerProfile
        }
    }

    fun saveCustomerProfile(context: Context, tenantSlug: String, profile: CustomerProfile) {
        try {
            val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            val json = JSONObject().apply {
                put("fullName", profile.fullName)
                put("phone", profile.phone)
                put("email", profile.email)
                put("cep", profile.cep)
                put("street", profile.street)
                put("number", profile.number)
                put("complement", profile.complement)
                put("neighborhood", profile.neighborhood)
                put("city", profile.city)
                put("state", profile.state)
                put("referencePoint", profile.referencePoint)
                put("isGoogleAuthenticated", profile.isGoogleAuthenticated)
            }
            prefs.edit().putString("profile_$tenantSlug", json.toString()).apply()
        } catch (_: Exception) {
            // Ignora falha em ambiente de teste sem SharedPreferences real
        }
    }
}

/**
 * Orquestrador Principal do Fluxo do Cliente no Android
 *
 * Gerencia o ciclo de vida completo sincronizado com apps/web-client:
 * 1. Pilha de histórico de navegação (`routeHistory`) e `BackHandler` nativo do Android.
 * 2. Sacola particionada por tenant (`cartsByTenant`) com deduplicação via `customSignature()`.
 * 3. Persistência de Perfil do Cliente, Pedido Ativo e Histórico de Compras.
 * 4. Propagação da regra de precificação (`pricingRule`) e motor de precificação dinâmica.
 */
@Composable
fun ClientAppNavigation(
    initialRoute: ClientScreenRoute = ClientScreenRoute.Splash,
    tenant: TenantBrand = ClientMockData.defaultTenant
) {
    val context = LocalContext.current
    val normalizedTenantSlug = remember(tenant.slug) {
        TenantResolver.normalizeTenantSlug(tenant.slug)
    }

    var currentRoute by remember { mutableStateOf<ClientScreenRoute>(initialRoute) }
    val routeHistory = remember { mutableStateListOf<ClientScreenRoute>() }

    fun navigateTo(target: ClientScreenRoute, recordHistory: Boolean = true) {
        if (recordHistory && currentRoute != ClientScreenRoute.Splash && currentRoute != target) {
            routeHistory.add(currentRoute)
        }
        currentRoute = target
    }

    fun navigateBack() {
        if (routeHistory.isNotEmpty()) {
            currentRoute = routeHistory.removeAt(routeHistory.lastIndex)
        } else {
            currentRoute = when (currentRoute) {
                is ClientScreenRoute.Checkout -> ClientScreenRoute.Cart
                is ClientScreenRoute.Cart,
                is ClientScreenRoute.PizzaBuilder,
                is ClientScreenRoute.OrderTracking -> ClientScreenRoute.Menu
                else -> ClientScreenRoute.Menu
            }
        }
    }

    // Intercepta botão físico/gesto Voltar do sistema Android quando fora da Splash/Menu
    BackHandler(
        enabled = currentRoute !is ClientScreenRoute.Splash && currentRoute !is ClientScreenRoute.Menu
    ) {
        navigateBack()
    }

    // Estado particionado de carrinhos por tenantSlug
    val cartsByTenant = remember {
        mutableStateMapOf<String, SnapshotStateList<ClientCartItem>>()
    }

    val currentTenantCart = remember(normalizedTenantSlug) {
        cartsByTenant.getOrPut(normalizedTenantSlug) {
            val tenantFlavors = ClientMockData.getFlavorsForTenant(tenant)
            val defaultFlavor1 = tenantFlavors.getOrElse(0) { ClientMockData.flavors[0] }
            val defaultFlavor2 = tenantFlavors.getOrElse(1) { ClientMockData.flavors[1] }
            val defaultSize = ClientMockData.availableSizes[2] // Grande
            val defaultCrust = ClientMockData.availableCrusts[1] // Catupiry

            val fractions = listOf(
                FractionSlot(0, "1/2", 0.5f, defaultFlavor1, "Lado da calabresa sem cebola"),
                FractionSlot(1, "1/2", 0.5f, defaultFlavor2, "Bastante manjericão fresco")
            )
            val selectedFlavors = listOf(defaultFlavor1, defaultFlavor2)
            val calculatedUnitPrice = PizzaPricingEngine.calculateTotalUnitPrice(
                size = defaultSize,
                selectedFlavors = selectedFlavors,
                crust = defaultCrust,
                pricingRule = tenant.pricingRule
            )
            val calculatedSavings = PizzaPricingEngine.calculateProportionalFlashSaleSavings(
                size = defaultSize,
                selectedFlavors = selectedFlavors
            )

            mutableStateListOf(
                ClientCartItem(
                    tenantSlug = normalizedTenantSlug,
                    title = "Pizza ${defaultSize.name} (1/2 ${defaultFlavor1.name} + 1/2 ${defaultFlavor2.name})",
                    size = defaultSize,
                    crust = defaultCrust,
                    fractions = fractions,
                    fractionObservations = mapOf(
                        0 to "Lado da calabresa sem cebola",
                        1 to "Bastante manjericão fresco"
                    ),
                    quantity = 1,
                    unitPrice = calculatedUnitPrice,
                    originalUnitPrice = calculatedUnitPrice + calculatedSavings,
                    isFlashSale = calculatedSavings > 0.0,
                    savingsAmount = calculatedSavings,
                    imageUrl = defaultFlavor1.imageUrl
                )
            )
        }
    }

    // Estado compartilhado de Perfil do Cliente, Pedido Ativo e Histórico de Pedidos
    var customerProfile by remember(normalizedTenantSlug) {
        mutableStateOf(ClientStatePersistence.loadCustomerProfile(context, normalizedTenantSlug))
    }
    var activeOrder by remember(normalizedTenantSlug) {
        mutableStateOf<ActiveOrderSummary?>(null)
    }
    val orderHistory = remember(normalizedTenantSlug) {
        mutableStateListOf<ActiveOrderSummary>().apply {
            addAll(ClientMockData.mockOrderHistory)
        }
    }

    // Estado compartilhado de modalidade e cupom entre Sacola e Checkout
    var checkoutDeliveryMode by remember { mutableStateOf(DeliveryMode.DELIVERY) }
    var checkoutCouponCode by remember { mutableStateOf("") }
    var checkoutCouponDiscount by remember { mutableDoubleStateOf(0.0) }

    val snackbarHostState = remember { SnackbarHostState() }
    val scope = rememberCoroutineScope()

    fun addOrMergeCartItem(newItem: ClientCartItem) {
        val signature = newItem.customSignature()
        val existingIndex = currentTenantCart.indexOfFirst { it.customSignature() == signature }
        if (existingIndex != -1) {
            val existing = currentTenantCart[existingIndex]
            currentTenantCart[existingIndex] = existing.copy(quantity = existing.quantity + newItem.quantity)
        } else {
            currentTenantCart.add(newItem.copy(tenantSlug = normalizedTenantSlug))
        }
    }

    PizzariaTheme(tenant = tenant) {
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
                            navigateTo(ClientScreenRoute.Menu, recordHistory = false)
                        }
                    )
                }

                is ClientScreenRoute.Menu -> {
                    MenuScreen(
                        tenant = tenant,
                        products = ClientMockData.getMenuProductsForTenant(tenant),
                        cartItemCount = currentTenantCart.sumOf { it.quantity },
                        customerProfile = customerProfile,
                        activeOrder = activeOrder,
                        orderHistory = orderHistory,
                        onUpdateCustomerProfile = { updated ->
                            customerProfile = updated
                            ClientStatePersistence.saveCustomerProfile(context, normalizedTenantSlug, updated)
                            scope.launch {
                                snackbarHostState.showSnackbar("Dados salvos na sua conta!")
                            }
                        },
                        onOpenPizzaBuilder = { flavor ->
                            navigateTo(ClientScreenRoute.PizzaBuilder(flavor))
                        },
                        onOpenCart = {
                            navigateTo(ClientScreenRoute.Cart)
                        },
                        onOpenOrderTracking = { trackOrderId, trackOrderNum, trackMode ->
                            val addr = if (trackMode == DeliveryMode.TAKEAWAY) {
                                "Retirada no Balcão • ${tenant.address}"
                            } else {
                                "${customerProfile.street}, ${customerProfile.number} - ${customerProfile.neighborhood}"
                            }
                            navigateTo(
                                ClientScreenRoute.OrderTracking(
                                    orderId = trackOrderId,
                                    orderNumber = trackOrderNum,
                                    deliveryMode = trackMode,
                                    deliveryAddress = addr
                                )
                            )
                        },
                        onReorderItems = { itemsToReorder ->
                            itemsToReorder.forEach { item ->
                                addOrMergeCartItem(item)
                            }
                            scope.launch {
                                snackbarHostState.showSnackbar("Itens adicionados novamente à sacola!")
                            }
                            navigateTo(ClientScreenRoute.Cart)
                        }
                    )
                }

                is ClientScreenRoute.PizzaBuilder -> {
                    PizzaBuilderScreen(
                        initialFlavor = route.initialFlavor,
                        sizes = ClientMockData.availableSizes,
                        crusts = ClientMockData.availableCrusts,
                        availableFlavors = ClientMockData.getFlavorsForTenant(tenant),
                        pricingRule = tenant.pricingRule,
                        tenantSlug = normalizedTenantSlug,
                        tenant = tenant,
                        onBack = {
                            navigateBack()
                        },
                        onAddToCart = { newItem ->
                            addOrMergeCartItem(newItem)
                            scope.launch {
                                snackbarHostState.showSnackbar("Pizza adicionada ao carrinho!")
                            }
                            navigateTo(ClientScreenRoute.Cart)
                        }
                    )
                }

                is ClientScreenRoute.Cart -> {
                    CartScreen(
                        items = currentTenantCart,
                        tenant = tenant,
                        initialDeliveryMode = checkoutDeliveryMode,
                        initialCouponCode = checkoutCouponCode,
                        onBackToMenu = {
                            navigateTo(ClientScreenRoute.Menu, recordHistory = false)
                        },
                        onUpdateQuantity = { itemId, newQty ->
                            val index = currentTenantCart.indexOfFirst { it.id == itemId }
                            if (index != -1) {
                                if (newQty > 0) {
                                    currentTenantCart[index] = currentTenantCart[index].copy(quantity = newQty)
                                } else {
                                    currentTenantCart.removeAt(index)
                                }
                            }
                        },
                        onRemoveItem = { itemToRemove ->
                            currentTenantCart.remove(itemToRemove)
                            scope.launch {
                                snackbarHostState.showSnackbar("Item removido do carrinho")
                            }
                        },
                        onProceedToCheckout = {
                            val newOrderId = UUID.randomUUID().toString()
                            val newOrderNum = "#${(1000..9999).random()}"
                            navigateTo(
                                ClientScreenRoute.Checkout(
                                    orderId = newOrderId,
                                    orderNumber = newOrderNum,
                                    deliveryMode = checkoutDeliveryMode,
                                    couponCode = checkoutCouponCode,
                                    couponDiscount = checkoutCouponDiscount
                                )
                            )
                        },
                        onProceedToCheckoutWithDetails = { selectedMode, code, discount ->
                            checkoutDeliveryMode = selectedMode
                            checkoutCouponCode = code
                            checkoutCouponDiscount = discount
                            val newOrderId = UUID.randomUUID().toString()
                            val newOrderNum = "#${(1000..9999).random()}"
                            navigateTo(
                                ClientScreenRoute.Checkout(
                                    orderId = newOrderId,
                                    orderNumber = newOrderNum,
                                    deliveryMode = selectedMode,
                                    couponCode = code,
                                    couponDiscount = discount
                                )
                            )
                        }
                    )
                }

                is ClientScreenRoute.Checkout -> {
                    CheckoutScreen(
                        cartItems = currentTenantCart,
                        tenant = tenant,
                        initialDeliveryMode = route.deliveryMode,
                        couponCode = route.couponCode,
                        couponDiscount = route.couponDiscount,
                        customerProfile = customerProfile,
                        orderId = route.orderId,
                        orderNumber = route.orderNumber,
                        onUpdateCustomerProfile = { updated ->
                            customerProfile = updated
                            ClientStatePersistence.saveCustomerProfile(context, normalizedTenantSlug, updated)
                        },
                        onBack = {
                            navigateBack()
                        },
                        onPaymentSuccess = { paidOrderId, paidOrderNumber ->
                            currentTenantCart.clear()
                            routeHistory.clear()
                            navigateTo(
                                ClientScreenRoute.OrderTracking(
                                    orderId = paidOrderId,
                                    orderNumber = paidOrderNumber,
                                    deliveryMode = route.deliveryMode
                                ),
                                recordHistory = false
                            )
                        },
                        onPaymentSuccessWithDetails = { summary ->
                            activeOrder = summary
                            orderHistory.add(0, summary)
                            currentTenantCart.clear()
                            checkoutCouponCode = ""
                            checkoutCouponDiscount = 0.0
                            routeHistory.clear()
                            val deliveryAddr = if (summary.deliveryMode == DeliveryMode.TAKEAWAY) {
                                "Retirada no Balcão • ${tenant.address}"
                            } else {
                                "${customerProfile.street}, ${customerProfile.number} - ${customerProfile.neighborhood}"
                            }
                            navigateTo(
                                ClientScreenRoute.OrderTracking(
                                    orderId = summary.orderId,
                                    orderNumber = summary.orderNumber,
                                    deliveryMode = summary.deliveryMode,
                                    deliveryAddress = deliveryAddr
                                ),
                                recordHistory = false
                            )
                        }
                    )
                }

                is ClientScreenRoute.OrderTracking -> {
                    OrderTrackingScreen(
                        orderId = route.orderId,
                        orderNumber = route.orderNumber,
                        tenant = tenant,
                        deliveryMode = route.deliveryMode,
                        deliveryAddress = route.deliveryAddress,
                        onBackToMenu = {
                            routeHistory.clear()
                            navigateTo(ClientScreenRoute.Menu, recordHistory = false)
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
}
