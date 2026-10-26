package br.com.pizzaria.client

import androidx.compose.animation.animateColorAsState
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
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.automirrored.filled.ArrowForward
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.Bolt
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.Delete
import androidx.compose.material.icons.filled.DeliveryDining
import androidx.compose.material.icons.filled.LocalFireDepartment
import androidx.compose.material.icons.filled.LocalOffer
import androidx.compose.material.icons.filled.LocalPizza
import androidx.compose.material.icons.filled.Remove
import androidx.compose.material.icons.filled.Store
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Surface
import androidx.compose.material3.SwipeToDismissBox
import androidx.compose.material3.SwipeToDismissBoxValue
import androidx.compose.material3.Text
import androidx.compose.material3.rememberSwipeToDismissBoxState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.derivedStateOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil.compose.SubcomposeAsyncImage
import coil.request.CachePolicy
import coil.request.ImageRequest
import java.util.Locale
import kotlin.math.max

/**
 * Tela 4: Carrinho de Compras do Cliente (CartScreen.kt)
 *
 * Sincronizado com apps/web-client:
 * - Cabeçalho com o nome da pizzaria ativa (sacola particionada por tenant).
 * - Tags de "⚡ Oferta Relâmpago" e economia nos itens promocionais.
 * - Campo de Cupom de Desconto ('PIZZA10', 'PRIMEIRACOMPRA', 'FRETEGRATIS').
 * - Aviso de Taxa de Pico (PEAK_MODULATION) quando ativa.
 * - Barra de Progresso de Pedido Mínimo bloqueando o botão de avanço se `subtotal < tenant.minimumOrder`.
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun CartScreen(
    items: List<ClientCartItem>,
    tenant: TenantBrand = ClientMockData.defaultTenant,
    initialDeliveryMode: DeliveryMode = DeliveryMode.DELIVERY,
    initialCouponCode: String = "",
    onBackToMenu: () -> Unit = {},
    onUpdateQuantity: (itemId: String, newQuantity: Int) -> Unit = { _, _ -> },
    onRemoveItem: (ClientCartItem) -> Unit = {},
    onProceedToCheckout: () -> Unit = {},
    onProceedToCheckoutWithDetails: (
        deliveryMode: DeliveryMode,
        couponCode: String,
        discountAmount: Double
    ) -> Unit = { _, _, _ -> }
) {
    val brandPrimary = remember(tenant.primaryColorHex) { tenant.primaryColor() }
    val brandSecondary = remember(tenant.secondaryColorHex) { tenant.secondaryColor() }
    val surfaceDark = Color(0xFF1B1411)
    val cardBg = Color(0xFF261D19)
    val textMain = Color.White
    val textSec = Color(0xFFDCCAC3)

    var deliveryMode by remember { mutableStateOf(initialDeliveryMode) }
    var couponInput by remember { mutableStateOf(initialCouponCode) }
    var appliedCoupon by remember {
        mutableStateOf<CouponValidationResult?>(
            if (initialCouponCode.isNotBlank()) {
                PaymentValidationUtils.validateCoupon(initialCouponCode, items.sumOf { it.subtotal })
            } else {
                null
            }
        )
    }

    val subtotal by remember(items) {
        derivedStateOf { DynamicPricingEngine.roundCurrency(items.sumOf { it.subtotal }) }
    }

    val peakSurcharge by remember(tenant) {
        derivedStateOf {
            val active = tenant.activeDynamicPricing
            if (active?.hasActiveEvent == true && active.eventType == DynamicPricingEventType.PEAK_MODULATION) {
                active.deliverySurcharge
            } else {
                0.0
            }
        }
    }

    val freightResult by remember(subtotal, deliveryMode, tenant, peakSurcharge) {
        derivedStateOf {
            PaymentValidationUtils.calculateDeliveryFreight(
                subtotal = subtotal,
                cep = "",
                baseFee = tenant.deliveryFee,
                peakSurcharge = peakSurcharge,
                deliveryMode = deliveryMode
            )
        }
    }

    val couponDiscount by remember(appliedCoupon, subtotal) {
        derivedStateOf {
            val current = appliedCoupon
            if (current != null && current.isValid) {
                PaymentValidationUtils.validateCoupon(current.code, subtotal).discountAmount
            } else {
                0.0
            }
        }
    }

    val totalFlashSavings by remember(items) {
        derivedStateOf {
            DynamicPricingEngine.roundCurrency(items.sumOf { it.savingsAmount * it.quantity })
        }
    }

    val totalAmount by remember(subtotal, freightResult, couponDiscount) {
        derivedStateOf {
            DynamicPricingEngine.roundCurrency(max(0.0, subtotal + freightResult.fee - couponDiscount))
        }
    }

    val minOrderAmount = tenant.minimumOrder
    val isMinimumOrderMet by remember(subtotal, minOrderAmount) {
        derivedStateOf { subtotal >= minOrderAmount }
    }
    val missingForMinOrder by remember(subtotal, minOrderAmount) {
        derivedStateOf { DynamicPricingEngine.roundCurrency(max(0.0, minOrderAmount - subtotal)) }
    }
    val minOrderProgress by remember(subtotal, minOrderAmount) {
        derivedStateOf {
            if (minOrderAmount <= 0.0) 1f else (subtotal / minOrderAmount).toFloat().coerceIn(0f, 1f)
        }
    }

    Surface(
        modifier = Modifier.fillMaxSize(),
        color = Color(0xFF140F0D)
    ) {
        Column(modifier = Modifier.fillMaxSize()) {
            // =================================================================
            // TOP BAR DO CARRINHO COM NOME DA PIZZARIA ATIVA
            // =================================================================
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(surfaceDark)
                    .padding(horizontal = 8.dp, vertical = 8.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                IconButton(onClick = onBackToMenu) {
                    Icon(
                        imageVector = Icons.AutoMirrored.Filled.ArrowBack,
                        contentDescription = "Voltar ao Cardápio",
                        tint = Color.White
                    )
                }

                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = "Sacola • ${tenant.name}",
                        color = textMain,
                        fontSize = 17.sp,
                        fontWeight = FontWeight.Bold
                    )
                    Text(
                        text = "${items.sumOf { it.quantity }} ${if (items.sumOf { it.quantity } == 1) "item adicionado" else "itens adicionados"}",
                        color = textSec,
                        fontSize = 12.sp
                    )
                }
            }

            if (items.isEmpty()) {
                // =============================================================
                // ESTADO VAZIO (EMPTY STATE)
                // =============================================================
                Box(
                    modifier = Modifier
                        .weight(1f)
                        .fillMaxWidth()
                        .padding(32.dp),
                    contentAlignment = Alignment.Center
                ) {
                    Column(
                        horizontalAlignment = Alignment.CenterHorizontally,
                        verticalArrangement = Arrangement.Center
                    ) {
                        Box(
                            modifier = Modifier
                                .size(96.dp)
                                .clip(CircleShape)
                                .background(Color(0xFF2B1D17)),
                            contentAlignment = Alignment.Center
                        ) {
                            Icon(
                                imageVector = Icons.Default.LocalPizza,
                                contentDescription = null,
                                tint = brandPrimary,
                                modifier = Modifier.size(52.dp)
                            )
                        }

                        Spacer(modifier = Modifier.height(20.dp))

                        Text(
                            text = "Seu carrinho está vazio",
                            color = textMain,
                            fontSize = 18.sp,
                            fontWeight = FontWeight.Bold
                        )

                        Spacer(modifier = Modifier.height(8.dp))

                        Text(
                            text = "Que tal explorar as delícias artesanais da ${tenant.name} e montar sua pizza favorita?",
                            color = textSec,
                            fontSize = 13.sp,
                            textAlign = TextAlign.Center,
                            lineHeight = 18.sp
                        )

                        Spacer(modifier = Modifier.height(24.dp))

                        Button(
                            onClick = onBackToMenu,
                            colors = ButtonDefaults.buttonColors(
                                containerColor = brandPrimary,
                                contentColor = Color.White
                            ),
                            shape = RoundedCornerShape(14.dp),
                            contentPadding = PaddingValues(horizontal = 24.dp, vertical = 12.dp)
                        ) {
                            Text(
                                text = "Explorar Cardápio",
                                fontWeight = FontWeight.Bold,
                                fontSize = 14.sp
                            )
                        }
                    }
                }
            } else {
                // =============================================================
                // LISTAGEM DOS ITENS, CUPOM, MODALIDADE E BARRA DE PEDIDO MÍNIMO
                // =============================================================
                LazyColumn(
                    modifier = Modifier
                        .weight(1f)
                        .fillMaxWidth(),
                    contentPadding = PaddingValues(16.dp),
                    verticalArrangement = Arrangement.spacedBy(14.dp)
                ) {
                    // BARRA DE PROGRESSO DE PEDIDO MÍNIMO
                    item {
                        Surface(
                            modifier = Modifier.fillMaxWidth(),
                            shape = RoundedCornerShape(14.dp),
                            color = if (isMinimumOrderMet) Color(0xFF0F2E1A) else Color(0xFF331E14),
                            border = androidx.compose.foundation.BorderStroke(
                                1.dp,
                                if (isMinimumOrderMet) Color(0xFF22C55E) else Color(0xFFF59E0B)
                            )
                        ) {
                            Column(modifier = Modifier.padding(12.dp)) {
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Text(
                                        text = if (isMinimumOrderMet) {
                                            "✓ Pedido mínimo atingido (R$ ${String.format(Locale("pt", "BR"), "%.2f", minOrderAmount)})"
                                        } else {
                                            "Faltam R$ ${String.format(Locale("pt", "BR"), "%.2f", missingForMinOrder)} para o pedido mínimo"
                                        },
                                        color = if (isMinimumOrderMet) Color(0xFF86EFAC) else Color(0xFFFDE68A),
                                        fontSize = 12.sp,
                                        fontWeight = FontWeight.Bold
                                    )
                                    Text(
                                        text = "${(minOrderProgress * 100).toInt()}%",
                                        color = Color.White,
                                        fontSize = 11.sp,
                                        fontWeight = FontWeight.Bold
                                    )
                                }

                                Spacer(modifier = Modifier.height(6.dp))

                                LinearProgressIndicator(
                                    progress = { minOrderProgress },
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .height(6.dp)
                                        .clip(RoundedCornerShape(4.dp)),
                                    color = if (isMinimumOrderMet) Color(0xFF22C55E) else brandPrimary,
                                    trackColor = Color(0xFF1F1612)
                                )
                            }
                        }
                    }

                    // AVISO DE TAXA DE PICO SE ATIVA
                    if (peakSurcharge > 0.0 && deliveryMode == DeliveryMode.DELIVERY) {
                        item {
                            Surface(
                                modifier = Modifier.fillMaxWidth(),
                                shape = RoundedCornerShape(12.dp),
                                color = Color(0xFF3A1616),
                                border = androidx.compose.foundation.BorderStroke(1.dp, Color(0xFFEF4444))
                            ) {
                                Row(
                                    modifier = Modifier.padding(12.dp),
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Icon(
                                        imageVector = Icons.Default.LocalFireDepartment,
                                        contentDescription = null,
                                        tint = Color(0xFFF87171),
                                        modifier = Modifier.size(18.dp)
                                    )
                                    Spacer(modifier = Modifier.width(8.dp))
                                    Text(
                                        text = "Taxa de Pico ativa (+R$ ${String.format(Locale("pt", "BR"), "%.2f", peakSurcharge)}) devido à alta demanda no forno.",
                                        color = Color(0xFFFECACA),
                                        fontSize = 11.sp,
                                        fontWeight = FontWeight.Medium
                                    )
                                }
                            }
                        }
                    }

                    // Dica de gesto swipe
                    item {
                        Text(
                            text = "Deslize o item para a esquerda para remover",
                            color = Color(0xFFA08C82),
                            fontSize = 11.sp,
                            textAlign = TextAlign.Center,
                            modifier = Modifier.fillMaxWidth()
                        )
                    }

                    items(items, key = { it.id }) { cartItem ->
                        SwipeToDismissItem(
                            item = cartItem,
                            brandPrimary = brandPrimary,
                            onRemove = { onRemoveItem(cartItem) },
                            onIncrease = { onUpdateQuantity(cartItem.id, cartItem.quantity + 1) },
                            onDecrease = {
                                if (cartItem.quantity > 1) {
                                    onUpdateQuantity(cartItem.id, cartItem.quantity - 1)
                                } else {
                                    onRemoveItem(cartItem)
                                }
                            }
                        )
                    }

                    // CAMPO DE CUPOM DE DESCONTO (PIZZA10, PRIMEIRACOMPRA, FRETEGRATIS)
                    item {
                        Column(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(18.dp))
                                .background(cardBg)
                                .border(1.dp, Color(0xFF382B24), RoundedCornerShape(18.dp))
                                .padding(16.dp)
                        ) {
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Icon(
                                    imageVector = Icons.Default.LocalOffer,
                                    contentDescription = null,
                                    tint = brandPrimary,
                                    modifier = Modifier.size(16.dp)
                                )
                                Spacer(modifier = Modifier.width(6.dp))
                                Text(
                                    text = "Cupom de Desconto",
                                    color = textMain,
                                    fontSize = 14.sp,
                                    fontWeight = FontWeight.Bold
                                )
                            }

                            Spacer(modifier = Modifier.height(8.dp))

                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(8.dp)
                            ) {
                                OutlinedTextField(
                                    value = couponInput,
                                    onValueChange = { couponInput = it.uppercase(Locale.ROOT) },
                                    placeholder = { Text("Ex: PIZZA10 ou FRETEGRATIS", color = Color.Gray, fontSize = 12.sp) },
                                    singleLine = true,
                                    modifier = Modifier.weight(1f),
                                    shape = RoundedCornerShape(12.dp),
                                    colors = OutlinedTextFieldDefaults.colors(
                                        focusedTextColor = Color.White,
                                        unfocusedTextColor = Color.White,
                                        focusedBorderColor = brandPrimary,
                                        unfocusedBorderColor = Color(0xFF3E2E27)
                                    )
                                )

                                Button(
                                    onClick = {
                                        appliedCoupon = PaymentValidationUtils.validateCoupon(couponInput, subtotal)
                                    },
                                    colors = ButtonDefaults.buttonColors(containerColor = brandPrimary),
                                    shape = RoundedCornerShape(12.dp),
                                    contentPadding = PaddingValues(horizontal = 14.dp, vertical = 12.dp)
                                ) {
                                    Text("Aplicar", fontWeight = FontWeight.Bold, fontSize = 12.sp)
                                }
                            }

                            appliedCoupon?.let { res ->
                                Spacer(modifier = Modifier.height(6.dp))
                                Text(
                                    text = res.message,
                                    color = if (res.isValid) Color(0xFF4ADE80) else Color(0xFFF87171),
                                    fontSize = 11.sp,
                                    fontWeight = FontWeight.Bold
                                )
                            }
                        }
                    }

                    // Seletor de Tipo de Pedido (Entrega vs Retirar na Loja)
                    item {
                        Column(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(18.dp))
                                .background(cardBg)
                                .border(1.dp, Color(0xFF382B24), RoundedCornerShape(18.dp))
                                .padding(16.dp)
                        ) {
                            Text(
                                text = "Forma de Recebimento",
                                color = textMain,
                                fontSize = 14.sp,
                                fontWeight = FontWeight.Bold
                            )

                            Spacer(modifier = Modifier.height(10.dp))

                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.spacedBy(10.dp)
                            ) {
                                // Opção 1: Delivery
                                val isDelivery = deliveryMode == DeliveryMode.DELIVERY
                                Box(
                                    modifier = Modifier
                                        .weight(1f)
                                        .clip(RoundedCornerShape(12.dp))
                                        .background(if (isDelivery) brandPrimary else Color(0xFF1F1714))
                                        .border(
                                            1.dp,
                                            if (isDelivery) Color(0xFFFF9D66) else Color(0xFF332620),
                                            RoundedCornerShape(12.dp)
                                        )
                                        .clickable { deliveryMode = DeliveryMode.DELIVERY }
                                        .padding(12.dp),
                                    contentAlignment = Alignment.Center
                                ) {
                                    Row(verticalAlignment = Alignment.CenterVertically) {
                                        Icon(
                                            imageVector = Icons.Default.DeliveryDining,
                                            contentDescription = null,
                                            tint = if (isDelivery) Color.White else textSec,
                                            modifier = Modifier.size(18.dp)
                                        )
                                        Spacer(modifier = Modifier.width(6.dp))
                                        Text(
                                            text = "Entrega",
                                            color = if (isDelivery) Color.White else textSec,
                                            fontSize = 12.sp,
                                            fontWeight = FontWeight.Bold
                                        )
                                    }
                                }

                                // Opção 2: Retirada
                                val isTakeaway = deliveryMode == DeliveryMode.TAKEAWAY
                                Box(
                                    modifier = Modifier
                                        .weight(1f)
                                        .clip(RoundedCornerShape(12.dp))
                                        .background(if (isTakeaway) brandPrimary else Color(0xFF1F1714))
                                        .border(
                                            1.dp,
                                            if (isTakeaway) Color(0xFFFF9D66) else Color(0xFF332620),
                                            RoundedCornerShape(12.dp)
                                        )
                                        .clickable { deliveryMode = DeliveryMode.TAKEAWAY }
                                        .padding(12.dp),
                                    contentAlignment = Alignment.Center
                                ) {
                                    Row(verticalAlignment = Alignment.CenterVertically) {
                                        Icon(
                                            imageVector = Icons.Default.Store,
                                            contentDescription = null,
                                            tint = if (isTakeaway) Color.White else textSec,
                                            modifier = Modifier.size(18.dp)
                                        )
                                        Spacer(modifier = Modifier.width(6.dp))
                                        Text(
                                            text = "Retirar na Loja",
                                            color = if (isTakeaway) Color.White else textSec,
                                            fontSize = 12.sp,
                                            fontWeight = FontWeight.Bold
                                        )
                                    }
                                }
                            }
                        }
                    }

                    // Resumo Financeiro
                    item {
                        Column(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(18.dp))
                                .background(cardBg)
                                .border(1.dp, Color(0xFF382B24), RoundedCornerShape(18.dp))
                                .padding(16.dp)
                        ) {
                            Text(
                                text = "Resumo dos Valores",
                                color = textMain,
                                fontSize = 14.sp,
                                fontWeight = FontWeight.Bold
                            )

                            Spacer(modifier = Modifier.height(12.dp))

                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween
                            ) {
                                Text(text = "Subtotal dos itens", color = textSec, fontSize = 13.sp)
                                Text(
                                    text = String.format(Locale("pt", "BR"), "R$ %.2f", subtotal),
                                    color = textMain,
                                    fontSize = 13.sp,
                                    fontWeight = FontWeight.Medium
                                )
                            }

                            if (totalFlashSavings > 0.0) {
                                Spacer(modifier = Modifier.height(6.dp))
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.SpaceBetween
                                ) {
                                    Text(text = "⚡ Economia Oferta Relâmpago", color = Color(0xFFFBBF24), fontSize = 12.sp)
                                    Text(
                                        text = String.format(Locale("pt", "BR"), "-R$ %.2f", totalFlashSavings),
                                        color = Color(0xFFFBBF24),
                                        fontSize = 12.sp,
                                        fontWeight = FontWeight.Bold
                                    )
                                }
                            }

                            if (couponDiscount > 0.0) {
                                Spacer(modifier = Modifier.height(6.dp))
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.SpaceBetween
                                ) {
                                    Text(
                                        text = "Desconto Cupom (${appliedCoupon?.code})",
                                        color = Color(0xFF4ADE80),
                                        fontSize = 12.sp
                                    )
                                    Text(
                                        text = String.format(Locale("pt", "BR"), "-R$ %.2f", couponDiscount),
                                        color = Color(0xFF4ADE80),
                                        fontSize = 12.sp,
                                        fontWeight = FontWeight.Bold
                                    )
                                }
                            }

                            Spacer(modifier = Modifier.height(6.dp))

                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween
                            ) {
                                Text(
                                    text = if (deliveryMode == DeliveryMode.DELIVERY) "Taxa de entrega" else "Taxa de retirada",
                                    color = textSec,
                                    fontSize = 13.sp
                                )
                                Text(
                                    text = if (freightResult.fee > 0) String.format(Locale("pt", "BR"), "R$ %.2f", freightResult.fee) else "Grátis",
                                    color = if (freightResult.fee > 0) textMain else Color(0xFF22C55E),
                                    fontSize = 13.sp,
                                    fontWeight = FontWeight.Bold
                                )
                            }

                            HorizontalDivider(
                                color = Color(0xFF3A2D29),
                                thickness = 1.dp,
                                modifier = Modifier.padding(vertical = 12.dp)
                            )

                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Text(
                                    text = "Total a Pagar",
                                    color = textMain,
                                    fontSize = 16.sp,
                                    fontWeight = FontWeight.Bold
                                )
                                Text(
                                    text = String.format(Locale("pt", "BR"), "R$ %.2f", totalAmount),
                                    color = brandPrimary,
                                    fontSize = 20.sp,
                                    fontWeight = FontWeight.ExtraBold
                                )
                            }
                        }
                    }
                }

                // =============================================================
                // BARRA INFERIOR FIXA COM BOTÃO DE CHECKOUT (RESPEITANDO PEDIDO MÍNIMO)
                // =============================================================
                Surface(
                    modifier = Modifier.fillMaxWidth(),
                    color = surfaceDark,
                    shadowElevation = 8.dp
                ) {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 16.dp, vertical = 12.dp)
                    ) {
                        Button(
                            onClick = {
                                onProceedToCheckoutWithDetails(
                                    deliveryMode,
                                    appliedCoupon?.takeIf { it.isValid }?.code ?: "",
                                    couponDiscount
                                )
                                onProceedToCheckout()
                            },
                            enabled = isMinimumOrderMet,
                            colors = ButtonDefaults.buttonColors(
                                containerColor = brandPrimary,
                                contentColor = Color.White,
                                disabledContainerColor = Color(0xFF42332C),
                                disabledContentColor = Color(0xFF8A6B60)
                            ),
                            shape = RoundedCornerShape(14.dp),
                            modifier = Modifier.fillMaxWidth(),
                            contentPadding = PaddingValues(vertical = 14.dp)
                        ) {
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(horizontal = 14.dp),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Column(horizontalAlignment = Alignment.Start) {
                                    Text(
                                        text = if (isMinimumOrderMet) {
                                            "Avançar para Checkout"
                                        } else {
                                            "Faltam R$ ${String.format(Locale("pt", "BR"), "%.2f", missingForMinOrder)} p/ Pedido Mínimo"
                                        },
                                        fontWeight = FontWeight.Bold,
                                        fontSize = 14.sp
                                    )
                                    Text(
                                        text = "${items.sumOf { it.quantity }} itens • ${deliveryMode.title}",
                                        color = if (isMinimumOrderMet) Color(0xFFFFCCAA) else Color(0xFF8A6B60),
                                        fontSize = 11.sp
                                    )
                                }

                                Row(verticalAlignment = Alignment.CenterVertically) {
                                    Text(
                                        text = String.format(Locale("pt", "BR"), "R$ %.2f", totalAmount),
                                        color = Color.White,
                                        fontSize = 16.sp,
                                        fontWeight = FontWeight.ExtraBold
                                    )
                                    Spacer(modifier = Modifier.width(6.dp))
                                    Icon(
                                        imageVector = Icons.AutoMirrored.Filled.ArrowForward,
                                        contentDescription = null,
                                        modifier = Modifier.size(18.dp)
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

/**
 * Item do Carrinho com Gesto de Swipe-to-Delete (Material 3 SwipeToDismissBox)
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun SwipeToDismissItem(
    item: ClientCartItem,
    brandPrimary: Color = Color(0xFFFA6F29),
    onRemove: () -> Unit,
    onIncrease: () -> Unit,
    onDecrease: () -> Unit
) {
    val dismissState = rememberSwipeToDismissBoxState(
        confirmValueChange = { dismissValue ->
            if (dismissValue == SwipeToDismissBoxValue.EndToStart || dismissValue == SwipeToDismissBoxValue.StartToEnd) {
                onRemove()
                true
            } else {
                false
            }
        }
    )

    SwipeToDismissBox(
        state = dismissState,
        backgroundContent = {
            val color by animateColorAsState(
                targetValue = if (dismissState.targetValue != SwipeToDismissBoxValue.Settled) {
                    Color(0xFFEF4444)
                } else {
                    Color.Transparent
                },
                label = "swipe_delete_bg"
            )

            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .clip(RoundedCornerShape(18.dp))
                    .background(color)
                    .padding(horizontal = 20.dp),
                contentAlignment = Alignment.CenterEnd
            ) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Text(
                        text = "Remover",
                        color = Color.White,
                        fontWeight = FontWeight.Bold,
                        fontSize = 13.sp
                    )
                    Spacer(modifier = Modifier.width(8.dp))
                    Icon(
                        imageVector = Icons.Default.Delete,
                        contentDescription = "Remover",
                        tint = Color.White
                    )
                }
            }
        },
        content = {
            CartItemCard(
                item = item,
                brandPrimary = brandPrimary,
                onIncrease = onIncrease,
                onDecrease = onDecrease
            )
        }
    )
}

/**
 * Card Interno do Item do Carrinho com Tag de Oferta Relâmpago
 */
@Composable
fun CartItemCard(
    item: ClientCartItem,
    brandPrimary: Color = Color(0xFFFA6F29),
    onIncrease: () -> Unit,
    onDecrease: () -> Unit
) {
    val cardBg = Color(0xFF261D19)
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
                if (item.isFlashSale) Color(0xFFF59E0B) else Color(0xFF382B24),
                RoundedCornerShape(18.dp)
            )
            .padding(14.dp)
    ) {
        Column(modifier = Modifier.fillMaxWidth()) {
            if (item.isFlashSale) {
                Row(
                    modifier = Modifier
                        .padding(bottom = 8.dp)
                        .clip(RoundedCornerShape(6.dp))
                        .background(Color(0xFF422006))
                        .padding(horizontal = 8.dp, vertical = 3.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Icon(
                        imageVector = Icons.Default.Bolt,
                        contentDescription = null,
                        tint = Color(0xFFFBBF24),
                        modifier = Modifier.size(12.dp)
                    )
                    Spacer(modifier = Modifier.width(4.dp))
                    Text(
                        text = "⚡ Oferta Relâmpago Aplicada",
                        color = Color(0xFFFDE68A),
                        fontSize = 10.sp,
                        fontWeight = FontWeight.ExtraBold
                    )
                }
            }

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                // Miniatura da pizza
                Box(
                    modifier = Modifier
                        .size(72.dp)
                        .clip(RoundedCornerShape(12.dp))
                        .background(Color(0xFF191310)),
                    contentAlignment = Alignment.Center
                ) {
                    SubcomposeAsyncImage(
                        model = ImageRequest.Builder(context)
                            .data(item.imageUrl)
                            .crossfade(true)
                            .diskCachePolicy(CachePolicy.ENABLED)
                            .memoryCachePolicy(CachePolicy.ENABLED)
                            .build(),
                        contentDescription = item.title,
                        contentScale = ContentScale.Crop,
                        modifier = Modifier.fillMaxSize(),
                        loading = {
                            CircularProgressIndicator(
                                modifier = Modifier.size(20.dp),
                                color = brandPrimary,
                                strokeWidth = 2.dp
                            )
                        },
                        error = {
                            Icon(
                                imageVector = Icons.Default.LocalPizza,
                                contentDescription = null,
                                tint = brandPrimary,
                                modifier = Modifier.size(32.dp)
                            )
                        }
                    )
                }

                // Dados do item
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = item.title,
                        color = textMain,
                        fontSize = 14.sp,
                        fontWeight = FontWeight.Bold,
                        maxLines = 2,
                        overflow = TextOverflow.Ellipsis
                    )

                    Spacer(modifier = Modifier.height(2.dp))

                    Text(
                        text = "Tamanho: ${item.size.name} • ${item.size.slices} fatias",
                        color = brandPrimary,
                        fontSize = 11.sp,
                        fontWeight = FontWeight.SemiBold
                    )

                    Text(
                        text = "Borda: ${item.crust.name}",
                        color = textSec,
                        fontSize = 11.sp
                    )

                    // Detalhamento das frações e observações
                    item.fractions.forEach { slot ->
                        Text(
                            text = "• ${slot.fractionLabel}: ${slot.flavor?.name ?: "Sabor não selecionado"}",
                            color = Color(0xFFFFD9C7),
                            fontSize = 11.sp
                        )
                        val note = slot.notes.ifBlank { item.fractionObservations[slot.slotIndex] ?: "" }
                        if (note.isNotBlank()) {
                            Text(
                                text = "  Obs: \"$note\"",
                                color = Color(0xFFA08C82),
                                fontSize = 10.sp,
                                fontStyle = FontStyle.Italic
                            )
                        }
                    }

                    if (item.generalNotes.isNotBlank()) {
                        Text(
                            text = "Obs Geral: \"${item.generalNotes}\"",
                            color = Color(0xFFA08C82),
                            fontSize = 10.sp,
                            fontStyle = FontStyle.Italic
                        )
                    }
                }
            }

            Spacer(modifier = Modifier.height(12.dp))

            // Linha inferior do card: Stepper de quantidade e Subtotal
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Row(
                    modifier = Modifier
                        .clip(RoundedCornerShape(10.dp))
                        .background(Color(0xFF1D1613))
                        .border(1.dp, Color(0xFF3E2E26), RoundedCornerShape(10.dp))
                        .padding(horizontal = 4.dp, vertical = 2.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    IconButton(
                        onClick = onDecrease,
                        modifier = Modifier.size(28.dp)
                    ) {
                        Icon(
                            imageVector = Icons.Default.Remove,
                            contentDescription = "Diminuir quantidade",
                            tint = Color.White,
                            modifier = Modifier.size(16.dp)
                        )
                    }

                    Text(
                        text = item.quantity.toString(),
                        color = Color.White,
                        fontWeight = FontWeight.Bold,
                        fontSize = 13.sp,
                        modifier = Modifier.padding(horizontal = 8.dp)
                    )

                    IconButton(
                        onClick = onIncrease,
                        modifier = Modifier.size(28.dp)
                    ) {
                        Icon(
                            imageVector = Icons.Default.Add,
                            contentDescription = "Aumentar quantidade",
                            tint = Color.White,
                            modifier = Modifier.size(16.dp)
                        )
                    }
                }

                Column(horizontalAlignment = Alignment.End) {
                    if (item.isFlashSale && item.originalUnitPrice > item.unitPrice) {
                        Text(
                            text = String.format(Locale("pt", "BR"), "De R$ %.2f", item.originalUnitPrice * item.quantity),
                            color = Color(0xFF9CA3AF),
                            fontSize = 10.sp,
                            textDecoration = TextDecoration.LineThrough
                        )
                    } else {
                        Text(
                            text = "${item.quantity}x ${String.format(Locale("pt", "BR"), "R$ %.2f", item.unitPrice)}",
                            color = Color(0xFFA08C82),
                            fontSize = 10.sp
                        )
                    }
                    Text(
                        text = String.format(Locale("pt", "BR"), "R$ %.2f", item.subtotal),
                        color = textMain,
                        fontSize = 15.sp,
                        fontWeight = FontWeight.ExtraBold
                    )
                }
            }
        }
    }
}
