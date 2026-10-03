package br.com.pizzaria.client

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.fadeOut
import androidx.compose.animation.shrinkVertically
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
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.Delete
import androidx.compose.material.icons.filled.DeliveryDining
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
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil.compose.SubcomposeAsyncImage
import coil.request.CachePolicy
import coil.request.ImageRequest
import java.util.Locale

/**
 * Tela 4: Carrinho de Compras do Cliente (CartScreen.kt)
 *
 * Inclui:
 * - Listagem dos itens com detalhamento completo de sabores, bordas e observações por fração.
 * - Modificadores de quantidade (+ / -).
 * - Remoção fluida de itens com gesto swipe-to-delete (SwipeToDismissBox do Material 3).
 * - Seletor de modalidade de entrega (Delivery vs Retirada no Balcão).
 * - Resumo financeiro (Subtotal, Taxa de Entrega e Total Geral destacado).
 * - Botão de avanço para o checkout.
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun CartScreen(
    items: List<ClientCartItem>,
    tenant: TenantBrand = ClientMockData.defaultTenant,
    onBackToMenu: () -> Unit = {},
    onUpdateQuantity: (itemId: String, newQuantity: Int) -> Unit = { _, _ -> },
    onRemoveItem: (ClientCartItem) -> Unit = {},
    onProceedToCheckout: () -> Unit = {}
) {
    val brandPrimary = Color(0xFFFA6F29)
    val surfaceDark = Color(0xFF1B1411)
    val cardBg = Color(0xFF261D19)
    val textMain = Color.White
    val textSec = Color(0xFFDCCAC3)

    var isDeliveryMode by remember { mutableStateOf(true) }

    val subtotal by remember(items) {
        derivedStateOf { items.sumOf { it.subtotal } }
    }

    val deliveryFee by remember(isDeliveryMode, tenant) {
        derivedStateOf { if (isDeliveryMode) tenant.deliveryFee else 0.0 }
    }

    val totalAmount by remember(subtotal, deliveryFee) {
        derivedStateOf { subtotal + deliveryFee }
    }

    Surface(
        modifier = Modifier.fillMaxSize(),
        color = Color(0xFF140F0D)
    ) {
        Column(modifier = Modifier.fillMaxSize()) {
            // =================================================================
            // TOP BAR DO CARRINHO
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
                        text = "Meu Carrinho",
                        color = textMain,
                        fontSize = 18.sp,
                        fontWeight = FontWeight.Bold
                    )
                    Text(
                        text = "${items.size} ${if (items.size == 1) "item adicionado" else "itens adicionados"}",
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
                            text = "Que tal explorar as delícias artesanais no nosso cardápio e montar sua pizza favorita?",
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
                // LISTAGEM DOS ITENS COM SWIPE-TO-DELETE
                // =============================================================
                LazyColumn(
                    modifier = Modifier
                        .weight(1f)
                        .fillMaxWidth(),
                    contentPadding = PaddingValues(16.dp),
                    verticalArrangement = Arrangement.spacedBy(14.dp)
                ) {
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

                    // Seletor de Tipo de Pedido (Delivery vs Retirada)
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
                                Box(
                                    modifier = Modifier
                                        .weight(1f)
                                        .clip(RoundedCornerShape(12.dp))
                                        .background(if (isDeliveryMode) brandPrimary else Color(0xFF1F1714))
                                        .border(
                                            1.dp,
                                            if (isDeliveryMode) Color(0xFFFF9D66) else Color(0xFF332620),
                                            RoundedCornerShape(12.dp)
                                        )
                                        .clickable { isDeliveryMode = true }
                                        .padding(12.dp),
                                    contentAlignment = Alignment.Center
                                ) {
                                    Row(verticalAlignment = Alignment.CenterVertically) {
                                        Icon(
                                            imageVector = Icons.Default.DeliveryDining,
                                            contentDescription = null,
                                            tint = if (isDeliveryMode) Color.White else textSec,
                                            modifier = Modifier.size(18.dp)
                                        )
                                        Spacer(modifier = Modifier.width(6.dp))
                                        Text(
                                            text = "Entrega",
                                            color = if (isDeliveryMode) Color.White else textSec,
                                            fontSize = 12.sp,
                                            fontWeight = FontWeight.Bold
                                        )
                                    }
                                }

                                // Opção 2: Retirada
                                Box(
                                    modifier = Modifier
                                        .weight(1f)
                                        .clip(RoundedCornerShape(12.dp))
                                        .background(if (!isDeliveryMode) brandPrimary else Color(0xFF1F1714))
                                        .border(
                                            1.dp,
                                            if (!isDeliveryMode) Color(0xFFFF9D66) else Color(0xFF332620),
                                            RoundedCornerShape(12.dp)
                                        )
                                        .clickable { isDeliveryMode = false }
                                        .padding(12.dp),
                                    contentAlignment = Alignment.Center
                                ) {
                                    Row(verticalAlignment = Alignment.CenterVertically) {
                                        Icon(
                                            imageVector = Icons.Default.Store,
                                            contentDescription = null,
                                            tint = if (!isDeliveryMode) Color.White else textSec,
                                            modifier = Modifier.size(18.dp)
                                        )
                                        Spacer(modifier = Modifier.width(6.dp))
                                        Text(
                                            text = "Retirar no Balcão",
                                            color = if (!isDeliveryMode) Color.White else textSec,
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

                            Spacer(modifier = Modifier.height(6.dp))

                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween
                            ) {
                                Text(
                                    text = if (isDeliveryMode) "Taxa de entrega" else "Taxa de retirada",
                                    color = textSec,
                                    fontSize = 13.sp
                                )
                                Text(
                                    text = if (deliveryFee > 0) String.format(Locale("pt", "BR"), "R$ %.2f", deliveryFee) else "Grátis",
                                    color = if (deliveryFee > 0) textMain else Color(0xFF22C55E),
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
                // BARRA INFERIOR FIXA COM BOTÃO DE CHECKOUT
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
                            onClick = onProceedToCheckout,
                            colors = ButtonDefaults.buttonColors(
                                containerColor = brandPrimary,
                                contentColor = Color.White
                            ),
                            shape = RoundedCornerShape(14.dp),
                            modifier = Modifier.fillMaxWidth(),
                            contentPadding = PaddingValues(vertical = 14.dp)
                        ) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Column(horizontalAlignment = Alignment.Start) {
                                    Text(
                                        text = "Avançar para Checkout",
                                        fontWeight = FontWeight.Bold,
                                        fontSize = 15.sp
                                    )
                                    Text(
                                        text = "${items.size} itens • ${if (isDeliveryMode) "Entrega" else "Retirada"}",
                                        color = Color(0xFFFFCCAA),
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
                onIncrease = onIncrease,
                onDecrease = onDecrease
            )
        }
    )
}

/**
 * Card Interno do Item do Carrinho
 */
@Composable
fun CartItemCard(
    item: ClientCartItem,
    onIncrease: () -> Unit,
    onDecrease: () -> Unit
) {
    val brandPrimary = Color(0xFFFA6F29)
    val cardBg = Color(0xFF261D19)
    val textMain = Color.White
    val textSec = Color(0xFFDCCAC3)
    val context = LocalContext.current

    Box(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(18.dp))
            .background(cardBg)
            .border(1.dp, Color(0xFF382B24), RoundedCornerShape(18.dp))
            .padding(14.dp)
    ) {
        Column(modifier = Modifier.fillMaxWidth()) {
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
                    item.fractions.forEachIndexed { idx, slot ->
                        Text(
                            text = "• ${slot.fractionLabel}: ${slot.flavor?.name ?: "Sabor não selecionado"}",
                            color = Color(0xFFFFD9C7),
                            fontSize = 11.sp
                        )
                        if (slot.notes.isNotBlank()) {
                            Text(
                                text = "  Obs: \"${slot.notes}\"",
                                color = Color(0xFFA08C82),
                                fontSize = 10.sp,
                                fontStyle = androidx.compose.ui.text.font.FontStyle.Italic
                            )
                        }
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
                // Stepper de Quantidade (- / count / +)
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

                // Subtotal do item
                Column(horizontalAlignment = Alignment.End) {
                    Text(
                        text = "${item.quantity}x ${String.format(Locale("pt", "BR"), "R$ %.2f", item.unitPrice)}",
                        color = Color(0xFFA08C82),
                        fontSize = 10.sp
                    )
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
