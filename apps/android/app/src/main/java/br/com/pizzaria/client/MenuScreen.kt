package br.com.pizzaria.client

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.AccountCircle
import androidx.compose.material.icons.filled.AutoAwesome
import androidx.compose.material.icons.filled.Bolt
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.DeliveryDining
import androidx.compose.material.icons.filled.History
import androidx.compose.material.icons.filled.LocalFireDepartment
import androidx.compose.material.icons.filled.LocalPizza
import androidx.compose.material.icons.filled.Person
import androidx.compose.material.icons.filled.QrCode2
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material.icons.filled.Schedule
import androidx.compose.material.icons.filled.Search
import androidx.compose.material.icons.filled.ShoppingBag
import androidx.compose.material3.Badge
import androidx.compose.material3.BadgedBox
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import coil.compose.SubcomposeAsyncImage
import coil.request.CachePolicy
import coil.request.ImageRequest
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import java.util.Locale

/**
 * Tela 2: Cardápio do Cliente (MenuScreen.kt)
 *
 * Sincronizado com apps/web-client:
 * - Header rico com status de funcionamento, tempo estimado, taxa de entrega, pedido mínimo e badge da regra de preço (Maior Sabor vs Média Ponderada).
 * - Barra de Recuperação de Pedido em Andamento ("📱 Abrir QR Code Pix" ou "🛵 Acompanhar Pedido ao Vivo").
 * - Botão/Modal "📦 Acompanhar Pedido" (busca por WhatsApp/Telefone ou Nº do Pedido #1045).
 * - Botão/Modal "Minha Conta" (CustomerAccountDialog) com Google OAuth PKCE simulado, Aba 1 ("Meus Dados & Endereço" com CEP) e Aba 2 ("Histórico de Compras" com "Pedir Novamente").
 * - Banners de Precificação Dinâmica: Oferta Relâmpago (FLASH_SALE_IDLE com timer MM:SS) e Alta Demanda (PEAK_MODULATION).
 * - Cards de pizza com badges promocionais De/Por e economia.
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun MenuScreen(
    tenant: TenantBrand = ClientMockData.defaultTenant,
    products: List<PizzaProductItem> = ClientMockData.getMenuProductsForTenant(tenant),
    cartItemCount: Int = 0,
    customerProfile: CustomerProfile = ClientMockData.defaultCustomerProfile,
    activeOrder: ActiveOrderSummary? = null,
    orderHistory: List<ActiveOrderSummary> = ClientMockData.mockOrderHistory,
    onUpdateCustomerProfile: (CustomerProfile) -> Unit = {},
    onOpenPizzaBuilder: (ClientPizzaFlavor?) -> Unit = {},
    onOpenCart: () -> Unit = {},
    onOpenOrderTracking: (orderId: String, orderNumber: String, deliveryMode: DeliveryMode) -> Unit = { _, _, _ -> },
    onReorderItems: (List<ClientCartItem>) -> Unit = {}
) {
    var selectedCategory by remember { mutableStateOf(FlavorCategory.TODAS) }
    var searchQuery by remember { mutableStateOf("") }
    var showAccountDialog by remember { mutableStateOf(false) }
    var showLookupOrderDialog by remember { mutableStateOf(false) }

    val brandPrimary = remember(tenant.primaryColorHex) { tenant.primaryColor() }
    val brandSecondary = remember(tenant.secondaryColorHex) { tenant.secondaryColor() }
    val surfaceDark = Color(0xFF1E1714)
    val textMain = Color.White
    val textSec = Color(0xFFDCCAC3)

    // Cronômetro regressivo ao vivo para Oferta Relâmpago (FLASH_SALE_IDLE)
    val activePricing = tenant.activeDynamicPricing
    var flashSaleRemainingSec by remember(activePricing) {
        mutableIntStateOf(
            if (activePricing?.hasActiveEvent == true &&
                activePricing.eventType == DynamicPricingEventType.FLASH_SALE_IDLE
            ) {
                activePricing.remainingSeconds.coerceAtLeast(0)
            } else {
                0
            }
        )
    }

    LaunchedEffect(activePricing) {
        if (activePricing?.hasActiveEvent == true &&
            activePricing.eventType == DynamicPricingEventType.FLASH_SALE_IDLE
        ) {
            while (flashSaleRemainingSec > 0) {
                delay(1000L)
                flashSaleRemainingSec--
            }
        }
    }

    // Filtragem de produtos por categoria e busca
    val filteredProducts = remember(selectedCategory, searchQuery, products) {
        products.filter { product ->
            val matchesCategory = when (selectedCategory) {
                FlavorCategory.TODAS -> true
                else -> product.category == selectedCategory
            }
            val matchesSearch = if (searchQuery.isBlank()) {
                true
            } else {
                product.name.contains(searchQuery, ignoreCase = true) ||
                    product.description.contains(searchQuery, ignoreCase = true)
            }
            matchesCategory && matchesSearch
        }
    }

    Surface(
        modifier = Modifier.fillMaxSize(),
        color = Color(0xFF140F0D)
    ) {
        Box(modifier = Modifier.fillMaxSize()) {
            Column(modifier = Modifier.fillMaxSize()) {
            // =================================================================
            // BARRA DE RECUPERAÇÃO DE PEDIDO EM ANDAMENTO (TOPO)
            // =================================================================
            if (activeOrder != null && activeOrder.isActiveInFlow) {
                val isPendingPix = activeOrder.isPendingPix
                val bannerBg = if (isPendingPix) Color(0xFF452708) else Color(0xFF0D3319)
                val bannerBorder = if (isPendingPix) Color(0xFFF59E0B) else Color(0xFF22C55E)

                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .background(bannerBg)
                        .border(1.dp, bannerBorder.copy(alpha = 0.5f))
                        .padding(horizontal = 14.dp, vertical = 8.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = if (isPendingPix) {
                                "Aguardando pagamento Pix do pedido ${activeOrder.orderNumber}"
                            } else {
                                "Pedido ${activeOrder.orderNumber} em andamento (${activeOrder.tenantName})"
                            },
                            color = Color.White,
                            fontSize = 12.sp,
                            fontWeight = FontWeight.Bold
                        )
                        Text(
                            text = String.format(Locale("pt", "BR"), "Total: R$ %.2f", activeOrder.totalAmount),
                            color = Color(0xFFE5E7EB),
                            fontSize = 10.sp
                        )
                    }

                    Button(
                        onClick = {
                            onOpenOrderTracking(
                                activeOrder.orderId,
                                activeOrder.orderNumber,
                                activeOrder.deliveryMode
                            )
                        },
                        colors = ButtonDefaults.buttonColors(
                            containerColor = bannerBorder,
                            contentColor = if (isPendingPix) Color(0xFF1F140E) else Color.White
                        ),
                        shape = RoundedCornerShape(10.dp),
                        contentPadding = PaddingValues(horizontal = 10.dp, vertical = 6.dp)
                    ) {
                        Text(
                            text = if (isPendingPix) "📱 Abrir QR Code Pix" else "🛵 Acompanhar Pedido ao Vivo",
                            fontSize = 11.sp,
                            fontWeight = FontWeight.ExtraBold
                        )
                    }
                }
            }

            // =================================================================
            // TOP BAR DO TENANT, METADADOS & AÇÕES (ACOMPANHAR / MINHA CONTA / CARRINHO)
            // =================================================================
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(surfaceDark)
                    .padding(horizontal = 16.dp, vertical = 12.dp)
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    // Info do Tenant & Status
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = tenant.name,
                            color = textMain,
                            fontSize = 18.sp,
                            fontWeight = FontWeight.Bold
                        )

                        Spacer(modifier = Modifier.height(4.dp))

                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(6.dp)
                        ) {
                            // Badge dinâmico de status
                            Box(
                                modifier = Modifier
                                    .clip(RoundedCornerShape(12.dp))
                                    .background(if (tenant.isOpen) Color(0xFF0D3319) else Color(0xFF450A0A))
                                    .border(
                                        1.dp,
                                        if (tenant.isOpen) Color(0xFF22C55E) else Color(0xFFEF4444),
                                        RoundedCornerShape(12.dp)
                                    )
                                    .padding(horizontal = 8.dp, vertical = 2.dp)
                            ) {
                                Row(verticalAlignment = Alignment.CenterVertically) {
                                    Box(
                                        modifier = Modifier
                                            .size(6.dp)
                                            .clip(CircleShape)
                                            .background(if (tenant.isOpen) Color(0xFF22C55E) else Color(0xFFEF4444))
                                    )
                                    Spacer(modifier = Modifier.width(4.dp))
                                    Text(
                                        text = tenant.operatingStatusText,
                                        color = if (tenant.isOpen) Color(0xFF86EFAC) else Color(0xFFFCA5A5),
                                        fontSize = 10.sp,
                                        fontWeight = FontWeight.Bold
                                    )
                                }
                            }

                            // Badge da Regra de Precificação
                            Box(
                                modifier = Modifier
                                    .clip(RoundedCornerShape(10.dp))
                                    .background(Color(0xFF2F211B))
                                    .border(1.dp, brandPrimary.copy(alpha = 0.5f), RoundedCornerShape(10.dp))
                                    .padding(horizontal = 7.dp, vertical = 2.dp)
                            ) {
                                Text(
                                    text = "Regra: ${tenant.pricingRule.displayName}",
                                    color = Color(0xFFFFCCAA),
                                    fontSize = 10.sp,
                                    fontWeight = FontWeight.SemiBold
                                )
                            }
                        }
                    }

                    // Ações do topo: Minha Conta + Carrinho
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        // Botão Minha Conta
                        Surface(
                            modifier = Modifier.clickable { showAccountDialog = true },
                            shape = RoundedCornerShape(12.dp),
                            color = Color(0xFF2B1F1A),
                            border = androidx.compose.foundation.BorderStroke(1.dp, Color(0xFF43322A))
                        ) {
                            Row(
                                modifier = Modifier.padding(horizontal = 10.dp, vertical = 7.dp),
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Icon(
                                    imageVector = Icons.Default.AccountCircle,
                                    contentDescription = "Minha Conta",
                                    tint = brandPrimary,
                                    modifier = Modifier.size(16.dp)
                                )
                                Spacer(modifier = Modifier.width(4.dp))
                                Text(
                                    text = "Minha Conta",
                                    color = Color.White,
                                    fontSize = 11.sp,
                                    fontWeight = FontWeight.Bold
                                )
                            }
                        }

                        // Botão do Carrinho de Compras com Contador
                        BadgedBox(
                            badge = {
                                if (cartItemCount > 0) {
                                    Badge(
                                        containerColor = brandPrimary,
                                        contentColor = Color.White
                                    ) {
                                        Text(
                                            text = cartItemCount.toString(),
                                            fontWeight = FontWeight.Bold,
                                            fontSize = 11.sp
                                        )
                                    }
                                }
                            }
                        ) {
                            IconButton(
                                onClick = onOpenCart,
                                modifier = Modifier
                                    .clip(CircleShape)
                                    .background(Color(0xFF33231D))
                            ) {
                                Icon(
                                    imageVector = Icons.Default.ShoppingBag,
                                    contentDescription = "Carrinho de compras",
                                    tint = Color.White
                                )
                            }
                        }
                    }
                }

                Spacer(modifier = Modifier.height(8.dp))

                // Linha secundária: Tempo estimado, Taxa de entrega, Pedido mínimo e botão "📦 Acompanhar Pedido"
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Text(
                        text = "⏱ ${tenant.estimatedDeliveryTime} • 🛵 Frete R$ ${String.format(Locale("pt", "BR"), "%.2f", tenant.deliveryFee)} • Mín R$ ${String.format(Locale("pt", "BR"), "%.2f", tenant.minimumOrder)}",
                        color = Color(0xFFB5A097),
                        fontSize = 11.sp,
                        modifier = Modifier.weight(1f)
                    )

                    Surface(
                        modifier = Modifier.clickable { showLookupOrderDialog = true },
                        shape = RoundedCornerShape(10.dp),
                        color = Color(0xFF281D18),
                        border = androidx.compose.foundation.BorderStroke(1.dp, brandPrimary.copy(alpha = 0.4f))
                    ) {
                        Text(
                            text = "📦 Acompanhar Pedido",
                            color = Color(0xFFFFCCAA),
                            fontSize = 10.sp,
                            fontWeight = FontWeight.Bold,
                            modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp)
                        )
                    }
                }
            }

            // =================================================================
            // CAMPO DE BUSCA RÁPIDA
            // =================================================================
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 16.dp, vertical = 8.dp)
            ) {
                OutlinedTextField(
                    value = searchQuery,
                    onValueChange = { searchQuery = it },
                    placeholder = {
                        Text("Buscar por sabor, ingrediente...", color = Color(0xFF8A6B60), fontSize = 13.sp)
                    },
                    leadingIcon = {
                        Icon(Icons.Default.Search, contentDescription = null, tint = brandPrimary)
                    },
                    trailingIcon = {
                        if (searchQuery.isNotEmpty()) {
                            IconButton(onClick = { searchQuery = "" }) {
                                Icon(Icons.Default.Close, contentDescription = "Limpar busca", tint = Color.Gray)
                            }
                        }
                    },
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(52.dp),
                    shape = RoundedCornerShape(16.dp),
                    colors = OutlinedTextFieldDefaults.colors(
                        focusedContainerColor = surfaceDark,
                        unfocusedContainerColor = surfaceDark,
                        focusedBorderColor = brandPrimary,
                        unfocusedBorderColor = Color(0xFF3A2D29),
                        focusedTextColor = Color.White,
                        unfocusedTextColor = Color.White
                    ),
                    singleLine = true
                )
            }

            // =================================================================
            // LINHA DE CATEGORIAS HORIZONTAL (LazyRow) COM CHIPS ESTILIZADOS
            // =================================================================
            LazyRow(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(vertical = 4.dp),
                contentPadding = PaddingValues(horizontal = 16.dp),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                items(FlavorCategory.values()) { category ->
                    val isSelected = selectedCategory == category

                    Box(
                        modifier = Modifier
                            .clip(RoundedCornerShape(16.dp))
                            .background(
                                if (isSelected) brandPrimary else Color(0xFF2B201A)
                            )
                            .border(
                                1.dp,
                                if (isSelected) Color(0xFFFF9D66) else Color(0xFF3E2F27),
                                RoundedCornerShape(16.dp)
                            )
                            .clickable { selectedCategory = category }
                            .padding(horizontal = 16.dp, vertical = 8.dp),
                        contentAlignment = Alignment.Center
                    ) {
                        Text(
                            text = category.displayName,
                            color = if (isSelected) Color.White else textSec,
                            fontWeight = if (isSelected) FontWeight.Bold else FontWeight.Medium,
                            fontSize = 13.sp
                        )
                    }
                }
            }

            // =================================================================
            // LISTA DE PRODUTOS, BANNERS DE PRECIFICAÇÃO DINÂMICA E MONTADOR
            // =================================================================
            LazyColumn(
                modifier = Modifier.fillMaxSize(),
                contentPadding = PaddingValues(16.dp),
                verticalArrangement = Arrangement.spacedBy(14.dp)
            ) {
                // BANNER DE PRECIFICAÇÃO DINÂMICA: OFERTA RELÂMPAGO (FLASH_SALE_IDLE)
                if (activePricing?.hasActiveEvent == true &&
                    activePricing.eventType == DynamicPricingEventType.FLASH_SALE_IDLE &&
                    flashSaleRemainingSec > 0
                ) {
                    item {
                        val min = flashSaleRemainingSec / 60
                        val sec = flashSaleRemainingSec % 60
                        val timerFormatted = String.format(Locale.US, "%02d:%02d", min, sec)

                        Surface(
                            modifier = Modifier.fillMaxWidth(),
                            shape = RoundedCornerShape(16.dp),
                            color = Color(0xFF3B1A0E),
                            border = androidx.compose.foundation.BorderStroke(1.dp, Color(0xFFF59E0B))
                        ) {
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(14.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.SpaceBetween
                            ) {
                                Column(modifier = Modifier.weight(1f)) {
                                    Row(verticalAlignment = Alignment.CenterVertically) {
                                        Icon(
                                            imageVector = Icons.Default.Bolt,
                                            contentDescription = null,
                                            tint = Color(0xFFFBBF24),
                                            modifier = Modifier.size(18.dp)
                                        )
                                        Spacer(modifier = Modifier.width(4.dp))
                                        Text(
                                            text = "${activePricing.title} (${activePricing.discountPercent}% OFF)",
                                            color = Color(0xFFFDE68A),
                                            fontSize = 13.sp,
                                            fontWeight = FontWeight.ExtraBold
                                        )
                                    }
                                    Spacer(modifier = Modifier.height(2.dp))
                                    Text(
                                        text = activePricing.description,
                                        color = Color(0xFFFFEDD5),
                                        fontSize = 11.sp
                                    )
                                    if (activePricing.targetFlavors.isNotEmpty()) {
                                        Spacer(modifier = Modifier.height(4.dp))
                                        Text(
                                            text = "Sabores: ${activePricing.targetFlavors.joinToString(", ")}",
                                            color = Color(0xFFFBBF24),
                                            fontSize = 11.sp,
                                            fontWeight = FontWeight.Bold
                                        )
                                    }
                                }

                                Spacer(modifier = Modifier.width(8.dp))

                                // Cronômetro MM:SS
                                Surface(
                                    shape = RoundedCornerShape(10.dp),
                                    color = Color(0xFF1F120C),
                                    border = androidx.compose.foundation.BorderStroke(1.dp, Color(0xFFF59E0B))
                                ) {
                                    Column(
                                        modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp),
                                        horizontalAlignment = Alignment.CenterHorizontally
                                    ) {
                                        Text(
                                            text = "EXPIRA EM",
                                            color = Color(0xFFFBBF24),
                                            fontSize = 8.sp,
                                            fontWeight = FontWeight.Bold
                                        )
                                        Text(
                                            text = timerFormatted,
                                            color = Color.White,
                                            fontSize = 14.sp,
                                            fontWeight = FontWeight.ExtraBold
                                        )
                                    }
                                }
                            }
                        }
                    }
                }

                // BANNER DE PRECIFICAÇÃO DINÂMICA: ALTA DEMANDA (PEAK_MODULATION)
                if (activePricing?.hasActiveEvent == true &&
                    activePricing.eventType == DynamicPricingEventType.PEAK_MODULATION
                ) {
                    item {
                        Surface(
                            modifier = Modifier.fillMaxWidth(),
                            shape = RoundedCornerShape(16.dp),
                            color = Color(0xFF3A1616),
                            border = androidx.compose.foundation.BorderStroke(1.dp, Color(0xFFEF4444))
                        ) {
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(14.dp),
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Icon(
                                    imageVector = Icons.Default.LocalFireDepartment,
                                    contentDescription = null,
                                    tint = Color(0xFFF87171),
                                    modifier = Modifier.size(26.dp)
                                )
                                Spacer(modifier = Modifier.width(10.dp))
                                Column(modifier = Modifier.weight(1f)) {
                                    Text(
                                        text = activePricing.title,
                                        color = Color(0xFFFECACA),
                                        fontSize = 13.sp,
                                        fontWeight = FontWeight.ExtraBold
                                    )
                                    Text(
                                        text = activePricing.description,
                                        color = Color(0xFFFEE2E2),
                                        fontSize = 11.sp
                                    )
                                    Text(
                                        text = "Acrescimo de pico: +R$ ${String.format(Locale("pt", "BR"), "%.2f", activePricing.deliverySurcharge)} • Tempo adicional: +${activePricing.addedWaitMinutes} min",
                                        color = Color(0xFFFCA5A5),
                                        fontSize = 10.sp,
                                        fontWeight = FontWeight.Bold
                                    )
                                }
                            }
                        }
                    }
                }

                // BANNER HERO: MONTADOR DE PIZZA FRACIONADA
                item {
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(20.dp))
                            .background(
                                brush = Brush.horizontalGradient(
                                    colors = listOf(
                                        Color(0xFFE05A18),
                                        Color(0xFF8B2500)
                                    )
                                )
                            )
                            .border(1.dp, Color(0xFFFF8A4C), RoundedCornerShape(20.dp))
                            .clickable { onOpenPizzaBuilder(null) }
                            .padding(16.dp)
                    ) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.SpaceBetween
                        ) {
                            Column(modifier = Modifier.weight(1f)) {
                                Row(
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(4.dp)
                                ) {
                                    Icon(
                                        imageVector = Icons.Default.AutoAwesome,
                                        contentDescription = null,
                                        tint = Color(0xFFFFE066),
                                        modifier = Modifier.size(16.dp)
                                    )
                                    Text(
                                        text = "EXPERIÊNCIA EXCLUSIVA",
                                        color = Color(0xFFFFE066),
                                        fontSize = 11.sp,
                                        fontWeight = FontWeight.ExtraBold,
                                        letterSpacing = 1.sp
                                    )
                                }

                                Spacer(modifier = Modifier.height(4.dp))

                                Text(
                                    text = "Monte sua Pizza 1/2 a 1/2",
                                    color = Color.White,
                                    fontSize = 18.sp,
                                    fontWeight = FontWeight.ExtraBold
                                )

                                Spacer(modifier = Modifier.height(4.dp))

                                Text(
                                    text = "Combine até 4 sabores e escolha sua borda recheada favorita.",
                                    color = Color(0xFFFFD9C7),
                                    fontSize = 12.sp
                                )

                                Spacer(modifier = Modifier.height(10.dp))

                                Button(
                                    onClick = { onOpenPizzaBuilder(null) },
                                    colors = ButtonDefaults.buttonColors(
                                        containerColor = Color.White,
                                        contentColor = Color(0xFFC2410C)
                                    ),
                                    shape = RoundedCornerShape(12.dp),
                                    contentPadding = PaddingValues(horizontal = 14.dp, vertical = 6.dp)
                                ) {
                                    Text(
                                        text = "Montar Pizza Agora",
                                        fontWeight = FontWeight.Bold,
                                        fontSize = 12.sp
                                    )
                                }
                            }

                            Spacer(modifier = Modifier.width(12.dp))

                            Box(
                                modifier = Modifier
                                    .size(76.dp)
                                    .clip(CircleShape)
                                    .background(Color.White.copy(alpha = 0.15f)),
                                contentAlignment = Alignment.Center
                            ) {
                                Icon(
                                    imageVector = Icons.Default.LocalPizza,
                                    contentDescription = null,
                                    tint = Color.White,
                                    modifier = Modifier.size(46.dp)
                                )
                            }
                        }
                    }
                }

                // Título de Seção
                item {
                    Text(
                        text = if (selectedCategory == FlavorCategory.TODAS) "Cardápio Principal" else selectedCategory.displayName,
                        color = Color.White,
                        fontSize = 16.sp,
                        fontWeight = FontWeight.Bold,
                        modifier = Modifier.padding(top = 4.dp, bottom = 2.dp)
                    )
                }

                // Cards de Produtos com Coil Image e Botão Montar/Escolher
                if (filteredProducts.isEmpty()) {
                    item {
                        Box(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(vertical = 32.dp),
                            contentAlignment = Alignment.Center
                        ) {
                            Text(
                                text = "Nenhum sabor encontrado para sua busca.",
                                color = Color(0xFFA08C82),
                                fontSize = 14.sp
                            )
                        }
                    }
                } else {
                    items(filteredProducts, key = { it.id }) { product ->
                        ProductPizzaCard(
                            product = product,
                            brandPrimary = brandPrimary,
                            onChoose = { onOpenPizzaBuilder(product.associatedFlavor) }
                        )
                    }
                }

                // Seção de Atendimento por Canais e IA (Rodapé da lista de produtos)
                item {
                    ChannelsContactCard(
                        tenant = tenant,
                        modifier = Modifier.padding(top = 10.dp, bottom = 32.dp)
                    )
                }
            }
        }

        // =====================================================================
        // BOTÃO FLUTUANTE DE CANAIS & IA (WHATSAPP E TELEGRAM)
        // =====================================================================
        ChannelsFloatingActionMenu(
            tenant = tenant,
            modifier = Modifier.align(Alignment.BottomEnd)
        )
    }
}

    // =========================================================================
    // MODAL 1: "📦 ACOMPANHAR PEDIDO" (BUSCA POR WHATSAPP OU Nº DO PEDIDO)
    // =========================================================================
    if (showLookupOrderDialog) {
        OrderLookupDialog(
            tenant = tenant,
            orderHistory = orderHistory,
            activeOrder = activeOrder,
            onDismiss = { showLookupOrderDialog = false },
            onSelectOrder = { selected ->
                showLookupOrderDialog = false
                onOpenOrderTracking(selected.orderId, selected.orderNumber, selected.deliveryMode)
            }
        )
    }

    // =========================================================================
    // MODAL 2: "MINHA CONTA" (GOOGLE OAUTH + MEUS DADOS & ENDEREÇO + HISTÓRICO)
    // =========================================================================
    if (showAccountDialog) {
        CustomerAccountDialog(
            tenant = tenant,
            profile = customerProfile,
            orderHistory = orderHistory,
            onDismiss = { showAccountDialog = false },
            onSaveProfile = { updated ->
                onUpdateCustomerProfile(updated)
            },
            onOpenOrderTracking = { selected ->
                showAccountDialog = false
                onOpenOrderTracking(selected.orderId, selected.orderNumber, selected.deliveryMode)
            },
            onReorder = { itemsToReorder ->
                showAccountDialog = false
                onReorderItems(itemsToReorder)
            }
        )
    }
}

/**
 * Modal de Busca Rápida de Pedido por WhatsApp/Telefone ou Número (#1045)
 */
@Composable
fun OrderLookupDialog(
    tenant: TenantBrand = ClientMockData.defaultTenant,
    orderHistory: List<ActiveOrderSummary>,
    activeOrder: ActiveOrderSummary?,
    onDismiss: () -> Unit,
    onSelectOrder: (ActiveOrderSummary) -> Unit
) {
    val brandPrimary = remember(tenant.primaryColorHex) { tenant.primaryColor() }
    val brandSecondary = remember(tenant.secondaryColorHex) { tenant.secondaryColor() }
    val surfaceDark = Color(0xFF1E1714)
    val cardBg = Color(0xFF281E1A)

    var query by remember { mutableStateOf("") }
    val allOrders = remember(orderHistory, activeOrder) {
        val list = mutableListOf<ActiveOrderSummary>()
        if (activeOrder != null) list.add(activeOrder)
        orderHistory.forEach { hist ->
            if (list.none { it.orderNumber.equals(hist.orderNumber, ignoreCase = true) }) {
                list.add(hist)
            }
        }
        list
    }

    val matchedOrders = remember(query, allOrders) {
        if (query.isBlank()) {
            allOrders
        } else {
            val cleanQ = query.trim().replace("#", "")
            allOrders.filter {
                it.orderNumber.replace("#", "").contains(cleanQ, ignoreCase = true) ||
                    it.customerPhone.contains(cleanQ, ignoreCase = true)
            }
        }
    }

    Dialog(
        onDismissRequest = onDismiss,
        properties = DialogProperties(usePlatformDefaultWidth = false)
    ) {
        Surface(
            modifier = Modifier
                .fillMaxWidth(0.92f)
                .clip(RoundedCornerShape(22.dp)),
            color = surfaceDark,
            border = androidx.compose.foundation.BorderStroke(1.dp, Color(0xFF3E2E27))
        ) {
            Column(modifier = Modifier.padding(18.dp)) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = "📦 Acompanhar Pedido",
                        color = Color.White,
                        fontSize = 17.sp,
                        fontWeight = FontWeight.ExtraBold
                    )
                    IconButton(onClick = onDismiss) {
                        Icon(Icons.Default.Close, contentDescription = "Fechar", tint = Color.Gray)
                    }
                }

                Text(
                    text = "Consulte pelo seu WhatsApp/Telefone ou Nº do Pedido (ex: #1045)",
                    color = Color(0xFFDCCAC3),
                    fontSize = 12.sp
                )

                Spacer(modifier = Modifier.height(12.dp))

                OutlinedTextField(
                    value = query,
                    onValueChange = { query = it },
                    placeholder = { Text("Ex: #1045 ou (11) 99876-5432", color = Color.Gray, fontSize = 13.sp) },
                    leadingIcon = { Icon(Icons.Default.Search, contentDescription = null, tint = brandPrimary) },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(12.dp),
                    colors = OutlinedTextFieldDefaults.colors(
                        focusedTextColor = Color.White,
                        unfocusedTextColor = Color.White,
                        focusedBorderColor = brandPrimary,
                        unfocusedBorderColor = Color(0xFF3E2E27)
                    )
                )

                Spacer(modifier = Modifier.height(14.dp))

                if (matchedOrders.isEmpty()) {
                    Text(
                        text = "Nenhum pedido localizado para \"$query\".",
                        color = Color(0xFFA08C82),
                        fontSize = 13.sp,
                        modifier = Modifier.padding(vertical = 12.dp)
                    )
                } else {
                    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        matchedOrders.take(4).forEach { order ->
                            Surface(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .clickable { onSelectOrder(order) },
                                shape = RoundedCornerShape(14.dp),
                                color = cardBg,
                                border = androidx.compose.foundation.BorderStroke(1.dp, Color(0xFF3F3029))
                            ) {
                                Row(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .padding(12.dp),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Column(modifier = Modifier.weight(1f)) {
                                        Text(
                                            text = "Pedido ${order.orderNumber} • ${order.tenantName}",
                                            color = Color.White,
                                            fontSize = 13.sp,
                                            fontWeight = FontWeight.Bold
                                        )
                                        Text(
                                            text = "${order.createdAtFormatted} • R$ ${String.format(Locale("pt", "BR"), "%.2f", order.totalAmount)}",
                                            color = Color(0xFFDCCAC3),
                                            fontSize = 11.sp
                                        )
                                    }

                                    Button(
                                        onClick = { onSelectOrder(order) },
                                        colors = ButtonDefaults.buttonColors(containerColor = brandPrimary),
                                        shape = RoundedCornerShape(10.dp),
                                        contentPadding = PaddingValues(horizontal = 10.dp, vertical = 6.dp)
                                    ) {
                                        Text(
                                            text = if (order.isPendingPix) "Abrir Pix" else "Rastrear",
                                            fontSize = 11.sp,
                                            fontWeight = FontWeight.Bold
                                        )
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}

/**
 * Modal "Minha Conta" com Login Social Google OAuth PKCE simulado,
 * Aba 1 ("Meus Dados & Endereço" com CEP) e Aba 2 ("Histórico de Compras" com "Pedir Novamente").
 */
@Composable
fun CustomerAccountDialog(
    tenant: TenantBrand,
    profile: CustomerProfile,
    orderHistory: List<ActiveOrderSummary>,
    onDismiss: () -> Unit,
    onSaveProfile: (CustomerProfile) -> Unit,
    onOpenOrderTracking: (ActiveOrderSummary) -> Unit,
    onReorder: (List<ClientCartItem>) -> Unit
) {
    val brandPrimary = remember(tenant.primaryColorHex) { tenant.primaryColor() }
    val brandSecondary = remember(tenant.secondaryColorHex) { tenant.secondaryColor() }
    val surfaceDark = Color(0xFF1B1411)
    val cardBg = Color(0xFF261D19)
    val scope = rememberCoroutineScope()

    var activeTab by remember { mutableIntStateOf(0) } // 0 = Meus Dados & Endereço, 1 = Histórico de Compras
    var isGoogleLogged by remember { mutableStateOf(profile.isGoogleAuthenticated) }
    var fullName by remember { mutableStateOf(profile.fullName) }
    var phone by remember { mutableStateOf(profile.phone) }
    var email by remember { mutableStateOf(profile.email) }
    var cep by remember { mutableStateOf(profile.cep) }
    var street by remember { mutableStateOf(profile.street) }
    var number by remember { mutableStateOf(profile.number) }
    var complement by remember { mutableStateOf(profile.complement) }
    var neighborhood by remember { mutableStateOf(profile.neighborhood) }
    var city by remember { mutableStateOf(profile.city) }
    var stateUf by remember { mutableStateOf(profile.state) }
    var isSearchingCep by remember { mutableStateOf(false) }
    var feedbackMessage by remember { mutableStateOf<String?>(null) }

    Dialog(
        onDismissRequest = onDismiss,
        properties = DialogProperties(usePlatformDefaultWidth = false)
    ) {
        Surface(
            modifier = Modifier
                .fillMaxWidth(0.94f)
                .clip(RoundedCornerShape(22.dp)),
            color = surfaceDark,
            border = androidx.compose.foundation.BorderStroke(1.dp, Color(0xFF3E2E27))
        ) {
            Column(
                modifier = Modifier
                    .padding(18.dp)
                    .verticalScroll(rememberScrollState())
            ) {
                // Header
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Column {
                        Text(
                            text = "Minha Conta",
                            color = Color.White,
                            fontSize = 18.sp,
                            fontWeight = FontWeight.ExtraBold
                        )
                        Text(
                            text = "Perfil isolado em ${tenant.name}",
                            color = Color(0xFFDCCAC3),
                            fontSize = 11.sp
                        )
                    }
                    IconButton(onClick = onDismiss) {
                        Icon(Icons.Default.Close, contentDescription = "Fechar", tint = Color.Gray)
                    }
                }

                Spacer(modifier = Modifier.height(10.dp))

                // Botão Google OAuth 2.0 PKCE
                Surface(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clickable {
                            isGoogleLogged = true
                            if (fullName.isBlank()) fullName = "Cliente Google Verificado"
                            if (email.isBlank()) email = "cliente.oauth@gmail.com"
                            feedbackMessage = "Conectado com sucesso via Google OAuth 2.0 (PKCE)"
                        },
                    shape = RoundedCornerShape(12.dp),
                    color = if (isGoogleLogged) Color(0xFF13331C) else Color.White,
                    border = androidx.compose.foundation.BorderStroke(
                        1.dp,
                        if (isGoogleLogged) Color(0xFF22C55E) else Color(0xFFE5E7EB)
                    )
                ) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(vertical = 10.dp, horizontal = 14.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.Center
                    ) {
                        Icon(
                            imageVector = if (isGoogleLogged) Icons.Default.CheckCircle else Icons.Default.Person,
                            contentDescription = null,
                            tint = if (isGoogleLogged) Color(0xFF4ADE80) else Color(0xFF1F2937),
                            modifier = Modifier.size(18.dp)
                        )
                        Spacer(modifier = Modifier.width(8.dp))
                        Text(
                            text = if (isGoogleLogged) "Conta Google Vinculada ($email)" else "Continuar com o Google (OAuth PKCE)",
                            color = if (isGoogleLogged) Color(0xFF86EFAC) else Color(0xFF111827),
                            fontSize = 12.sp,
                            fontWeight = FontWeight.Bold
                        )
                    }
                }

                Spacer(modifier = Modifier.height(12.dp))

                // Seletor de Abas
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    Button(
                        onClick = { activeTab = 0 },
                        modifier = Modifier.weight(1f),
                        colors = ButtonDefaults.buttonColors(
                            containerColor = if (activeTab == 0) brandPrimary else cardBg
                        ),
                        shape = RoundedCornerShape(10.dp)
                    ) {
                        Text("Meus Dados & Endereço", fontSize = 11.sp, fontWeight = FontWeight.Bold)
                    }

                    Button(
                        onClick = { activeTab = 1 },
                        modifier = Modifier.weight(1f),
                        colors = ButtonDefaults.buttonColors(
                            containerColor = if (activeTab == 1) brandPrimary else cardBg
                        ),
                        shape = RoundedCornerShape(10.dp)
                    ) {
                        Text("Histórico de Compras", fontSize = 11.sp, fontWeight = FontWeight.Bold)
                    }
                }

                Spacer(modifier = Modifier.height(14.dp))

                if (activeTab == 0) {
                    // ABA 1: MEUS DADOS & ENDEREÇO
                    Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                        OutlinedTextField(
                            value = fullName,
                            onValueChange = { fullName = it },
                            label = { Text("Nome Completo") },
                            singleLine = true,
                            modifier = Modifier.fillMaxWidth(),
                            colors = OutlinedTextFieldDefaults.colors(
                                focusedTextColor = Color.White,
                                unfocusedTextColor = Color.White,
                                focusedBorderColor = brandPrimary,
                                unfocusedBorderColor = Color(0xFF3E2E27)
                            )
                        )

                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            OutlinedTextField(
                                value = phone,
                                onValueChange = { phone = it },
                                label = { Text("WhatsApp / Telefone") },
                                singleLine = true,
                                modifier = Modifier.weight(1f),
                                colors = OutlinedTextFieldDefaults.colors(
                                    focusedTextColor = Color.White,
                                    unfocusedTextColor = Color.White,
                                    focusedBorderColor = brandPrimary,
                                    unfocusedBorderColor = Color(0xFF3E2E27)
                                )
                            )

                            OutlinedTextField(
                                value = email,
                                onValueChange = { email = it },
                                label = { Text("E-mail") },
                                singleLine = true,
                                modifier = Modifier.weight(1f),
                                colors = OutlinedTextFieldDefaults.colors(
                                    focusedTextColor = Color.White,
                                    unfocusedTextColor = Color.White,
                                    focusedBorderColor = brandPrimary,
                                    unfocusedBorderColor = Color(0xFF3E2E27)
                                )
                            )
                        }

                        // Linha CEP + Botão Buscar CEP
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            OutlinedTextField(
                                value = cep,
                                onValueChange = { input ->
                                    val formatted = PaymentValidationUtils.formatCep(input)
                                    cep = formatted
                                    if (formatted.replace("\\D".toRegex(), "").length == 8) {
                                        scope.launch {
                                            isSearchingCep = true
                                            val result = PaymentValidationUtils.fetchAddressByCep(formatted)
                                            isSearchingCep = false
                                            if (result != null) {
                                                street = result.street
                                                neighborhood = result.neighborhood
                                                city = result.city
                                                stateUf = result.state
                                            }
                                        }
                                    }
                                },
                                label = { Text("CEP") },
                                singleLine = true,
                                modifier = Modifier.weight(1f),
                                colors = OutlinedTextFieldDefaults.colors(
                                    focusedTextColor = Color.White,
                                    unfocusedTextColor = Color.White,
                                    focusedBorderColor = brandPrimary,
                                    unfocusedBorderColor = Color(0xFF3E2E27)
                                )
                            )

                            Button(
                                onClick = {
                                    scope.launch {
                                        isSearchingCep = true
                                        val result = PaymentValidationUtils.fetchAddressByCep(cep)
                                        isSearchingCep = false
                                        if (result != null) {
                                            street = result.street
                                            neighborhood = result.neighborhood
                                            city = result.city
                                            stateUf = result.state
                                        }
                                    }
                                },
                                colors = ButtonDefaults.buttonColors(containerColor = brandPrimary),
                                shape = RoundedCornerShape(10.dp)
                            ) {
                                Text(if (isSearchingCep) "Buscando..." else "Buscar CEP", fontSize = 11.sp)
                            }
                        }

                        OutlinedTextField(
                            value = street,
                            onValueChange = { street = it },
                            label = { Text("Rua / Logradouro") },
                            singleLine = true,
                            modifier = Modifier.fillMaxWidth(),
                            colors = OutlinedTextFieldDefaults.colors(
                                focusedTextColor = Color.White,
                                unfocusedTextColor = Color.White,
                                focusedBorderColor = brandPrimary,
                                unfocusedBorderColor = Color(0xFF3E2E27)
                            )
                        )

                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            OutlinedTextField(
                                value = number,
                                onValueChange = { number = it },
                                label = { Text("Número") },
                                singleLine = true,
                                modifier = Modifier.weight(0.4f),
                                colors = OutlinedTextFieldDefaults.colors(
                                    focusedTextColor = Color.White,
                                    unfocusedTextColor = Color.White,
                                    focusedBorderColor = brandPrimary,
                                    unfocusedBorderColor = Color(0xFF3E2E27)
                                )
                            )
                            OutlinedTextField(
                                value = complement,
                                onValueChange = { complement = it },
                                label = { Text("Complemento") },
                                singleLine = true,
                                modifier = Modifier.weight(0.6f),
                                colors = OutlinedTextFieldDefaults.colors(
                                    focusedTextColor = Color.White,
                                    unfocusedTextColor = Color.White,
                                    focusedBorderColor = brandPrimary,
                                    unfocusedBorderColor = Color(0xFF3E2E27)
                                )
                            )
                        }

                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            OutlinedTextField(
                                value = neighborhood,
                                onValueChange = { neighborhood = it },
                                label = { Text("Bairro") },
                                singleLine = true,
                                modifier = Modifier.weight(0.5f),
                                colors = OutlinedTextFieldDefaults.colors(
                                    focusedTextColor = Color.White,
                                    unfocusedTextColor = Color.White,
                                    focusedBorderColor = brandPrimary,
                                    unfocusedBorderColor = Color(0xFF3E2E27)
                                )
                            )
                            OutlinedTextField(
                                value = city,
                                onValueChange = { city = it },
                                label = { Text("Cidade") },
                                singleLine = true,
                                modifier = Modifier.weight(0.5f),
                                colors = OutlinedTextFieldDefaults.colors(
                                    focusedTextColor = Color.White,
                                    unfocusedTextColor = Color.White,
                                    focusedBorderColor = brandPrimary,
                                    unfocusedBorderColor = Color(0xFF3E2E27)
                                )
                            )
                        }

                        feedbackMessage?.let { msg ->
                            Text(
                                text = msg,
                                color = Color(0xFF4ADE80),
                                fontSize = 11.sp,
                                fontWeight = FontWeight.Bold
                            )
                        }

                        Button(
                            onClick = {
                                val updated = CustomerProfile(
                                    fullName = fullName,
                                    phone = phone,
                                    email = email,
                                    cep = cep,
                                    street = street,
                                    number = number,
                                    complement = complement,
                                    neighborhood = neighborhood,
                                    city = city,
                                    state = stateUf,
                                    isGoogleAuthenticated = isGoogleLogged
                                )
                                onSaveProfile(updated)
                                feedbackMessage = "Dados salvos com sucesso para ${tenant.name}!"
                            },
                            modifier = Modifier.fillMaxWidth(),
                            colors = ButtonDefaults.buttonColors(containerColor = brandPrimary),
                            shape = RoundedCornerShape(12.dp)
                        ) {
                            Text("Salvar Meus Dados & Endereço", fontWeight = FontWeight.Bold)
                        }
                    }
                } else {
                    // ABA 2: HISTÓRICO DE COMPRAS COM "PEDIR NOVAMENTE"
                    Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                        if (orderHistory.isEmpty()) {
                            Text(
                                text = "Você ainda não possui pedidos anteriores nesta pizzaria.",
                                color = Color(0xFFA08C82),
                                fontSize = 13.sp
                            )
                        } else {
                            orderHistory.forEach { order ->
                                Surface(
                                    modifier = Modifier.fillMaxWidth(),
                                    shape = RoundedCornerShape(14.dp),
                                    color = cardBg,
                                    border = androidx.compose.foundation.BorderStroke(1.dp, Color(0xFF3F3029))
                                ) {
                                    Column(modifier = Modifier.padding(14.dp)) {
                                        Row(
                                            modifier = Modifier.fillMaxWidth(),
                                            horizontalArrangement = Arrangement.SpaceBetween,
                                            verticalAlignment = Alignment.CenterVertically
                                        ) {
                                            Text(
                                                text = "Pedido ${order.orderNumber} • ${order.createdAtFormatted}",
                                                color = Color.White,
                                                fontSize = 13.sp,
                                                fontWeight = FontWeight.Bold
                                            )
                                            Text(
                                                text = String.format(Locale("pt", "BR"), "R$ %.2f", order.totalAmount),
                                                color = brandPrimary,
                                                fontSize = 14.sp,
                                                fontWeight = FontWeight.ExtraBold
                                            )
                                        }

                                        Spacer(modifier = Modifier.height(4.dp))

                                        order.items.forEach { item ->
                                            Text(
                                                text = "• ${item.quantity}x ${item.title}",
                                                color = Color(0xFFDCCAC3),
                                                fontSize = 11.sp
                                            )
                                        }

                                        Spacer(modifier = Modifier.height(10.dp))

                                        Row(
                                            modifier = Modifier.fillMaxWidth(),
                                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                                        ) {
                                            OutlinedButton(
                                                onClick = { onOpenOrderTracking(order) },
                                                modifier = Modifier.weight(1f),
                                                shape = RoundedCornerShape(10.dp)
                                            ) {
                                                Text(
                                                    text = if (order.isPendingPix) "Abrir QR Pix" else "Rastrear",
                                                    color = Color.White,
                                                    fontSize = 11.sp
                                                )
                                            }

                                            Button(
                                                onClick = { onReorder(order.items) },
                                                modifier = Modifier.weight(1f),
                                                colors = ButtonDefaults.buttonColors(containerColor = brandPrimary),
                                                shape = RoundedCornerShape(10.dp)
                                            ) {
                                                Text(
                                                    text = "Pedir Novamente",
                                                    fontSize = 11.sp,
                                                    fontWeight = FontWeight.Bold
                                                )
                                            }
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}

/**
 * Card de Pizza Otimizado com Coil, Badges de Promoção Relâmpago (De/Por) e Botão Montar/Escolher
 */
@Composable
fun ProductPizzaCard(
    product: PizzaProductItem,
    brandPrimary: Color = Color(0xFFFA6F29),
    onChoose: () -> Unit
) {
    val cardBg = Color(0xFF231A16)
    val textMain = Color.White
    val textSec = Color(0xFFDCCAC3)
    val context = LocalContext.current

    Box(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(18.dp))
            .background(cardBg)
            .border(
                1.dp,
                if (product.isFlashSale) Color(0xFFF59E0B) else Color(0xFF382B24),
                RoundedCornerShape(18.dp)
            )
            .clickable { onChoose() }
            .padding(14.dp)
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(14.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            // Imagem Otimizada com Coil
            Box(
                modifier = Modifier
                    .size(96.dp)
                    .clip(RoundedCornerShape(14.dp))
                    .background(Color(0xFF191310)),
                contentAlignment = Alignment.Center
            ) {
                SubcomposeAsyncImage(
                    model = ImageRequest.Builder(context)
                        .data(product.imageUrl)
                        .crossfade(true)
                        .diskCachePolicy(CachePolicy.ENABLED)
                        .memoryCachePolicy(CachePolicy.ENABLED)
                        .build(),
                    contentDescription = product.name,
                    contentScale = ContentScale.Crop,
                    modifier = Modifier.fillMaxSize(),
                    loading = {
                        Box(
                            modifier = Modifier.fillMaxSize(),
                            contentAlignment = Alignment.Center
                        ) {
                            CircularProgressIndicator(
                                modifier = Modifier.size(24.dp),
                                color = brandPrimary,
                                strokeWidth = 2.dp
                            )
                        }
                    },
                    error = {
                        Box(
                            modifier = Modifier
                                .fillMaxSize()
                                .background(Color(0xFF332018)),
                            contentAlignment = Alignment.Center
                        ) {
                            Icon(
                                imageVector = Icons.Default.LocalPizza,
                                contentDescription = null,
                                tint = brandPrimary,
                                modifier = Modifier.size(36.dp)
                            )
                        }
                    }
                )

                if (product.isFlashSale && product.discountPercent > 0) {
                    Box(
                        modifier = Modifier
                            .align(Alignment.TopStart)
                            .padding(4.dp)
                            .clip(RoundedCornerShape(6.dp))
                            .background(Color(0xFFF59E0B))
                            .padding(horizontal = 5.dp, vertical = 2.dp)
                    ) {
                        Text(
                            text = "⚡ -${product.discountPercent}%",
                            color = Color(0xFF1E130C),
                            fontSize = 9.sp,
                            fontWeight = FontWeight.ExtraBold
                        )
                    }
                } else if (product.isPopular) {
                    Box(
                        modifier = Modifier
                            .align(Alignment.TopStart)
                            .padding(4.dp)
                            .clip(RoundedCornerShape(6.dp))
                            .background(brandPrimary)
                            .padding(horizontal = 5.dp, vertical = 2.dp)
                    ) {
                        Text(
                            text = "TOP",
                            color = Color.White,
                            fontSize = 9.sp,
                            fontWeight = FontWeight.ExtraBold
                        )
                    }
                }
            }

            // Informações do Produto
            Column(
                modifier = Modifier.weight(1f),
                verticalArrangement = Arrangement.Center
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    Text(
                        text = product.name,
                        color = textMain,
                        fontSize = 15.sp,
                        fontWeight = FontWeight.Bold,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                        modifier = Modifier.weight(1f, fill = false)
                    )
                    if (product.isFlashSale && product.savingsAmount > 0.0) {
                        Box(
                            modifier = Modifier
                                .clip(RoundedCornerShape(6.dp))
                                .background(Color(0xFF422006))
                                .padding(horizontal = 5.dp, vertical = 1.dp)
                        ) {
                            Text(
                                text = "Economize R$ ${String.format(Locale("pt", "BR"), "%.2f", product.savingsAmount)}",
                                color = Color(0xFFFDE68A),
                                fontSize = 9.sp,
                                fontWeight = FontWeight.Bold
                            )
                        }
                    }
                }

                Spacer(modifier = Modifier.height(4.dp))

                Text(
                    text = product.description,
                    color = textSec,
                    fontSize = 12.sp,
                    maxLines = 2,
                    overflow = TextOverflow.Ellipsis,
                    lineHeight = 16.sp
                )

                Spacer(modifier = Modifier.height(10.dp))

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Column {
                        Text(
                            text = "A partir de",
                            color = Color(0xFFA08C82),
                            fontSize = 10.sp
                        )
                        if (product.isFlashSale && product.originalPrice > product.basePrice) {
                            Text(
                                text = String.format(Locale("pt", "BR"), "De R$ %.2f", product.originalPrice),
                                color = Color(0xFF9CA3AF),
                                fontSize = 10.sp,
                                textDecoration = TextDecoration.LineThrough
                            )
                        }
                        Text(
                            text = String.format(Locale("pt", "BR"), "R$ %.2f", product.basePrice),
                            color = if (product.isFlashSale) Color(0xFFFBBF24) else brandPrimary,
                            fontSize = 15.sp,
                            fontWeight = FontWeight.ExtraBold
                        )
                    }

                    // Botão Montar / Escolher
                    Button(
                        onClick = onChoose,
                        colors = ButtonDefaults.buttonColors(
                            containerColor = brandPrimary,
                            contentColor = Color.White
                        ),
                        shape = RoundedCornerShape(12.dp),
                        contentPadding = PaddingValues(horizontal = 14.dp, vertical = 6.dp)
                    ) {
                        Text(
                            text = "Montar / Escolher",
                            fontSize = 11.sp,
                            fontWeight = FontWeight.Bold
                        )
                    }
                }
            }
        }
    }
}
