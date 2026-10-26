package br.com.pizzaria.client

import android.content.Intent
import android.net.Uri
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.Call
import androidx.compose.material.icons.filled.Celebration
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.DeliveryDining
import androidx.compose.material.icons.filled.LocalFireDepartment
import androidx.compose.material.icons.filled.LocationOn
import androidx.compose.material.icons.filled.Phone
import androidx.compose.material.icons.filled.Schedule
import androidx.compose.material.icons.filled.Storefront
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.scale
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil.compose.SubcomposeAsyncImage
import coil.request.ImageRequest
import java.net.URLEncoder
import java.nio.charset.StandardCharsets

/**
 * Tela 6: Rastreamento de Pedido ao Vivo (OrderTrackingScreen.kt)
 *
 * Conectado nativamente ao Supabase Realtime via WebSockets:
 * - Linha do tempo animada com 4 etapas visuais (adaptada para Delivery ou Retirada no Balcão).
 * - Alerta háptico no celular ao mudar de status (especialmente Fase 3 - Saiu para Entrega / Pronto para Retirada).
 * - Exibição de foto e dados do entregador quando em trânsito (modo Delivery).
 * - Botão direto para contato via WhatsApp dinâmico com o telefone do tenant.
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun OrderTrackingScreen(
    orderId: String,
    orderNumber: String = "#1042",
    tenant: TenantBrand = ClientMockData.defaultTenant,
    deliveryMode: DeliveryMode = DeliveryMode.DELIVERY,
    deliveryAddress: String = "",
    onBackToMenu: () -> Unit = {}
) {
    val context = LocalContext.current
    val resolvedAddress = deliveryAddress.ifBlank {
        if (deliveryMode == DeliveryMode.TAKEAWAY) {
            "Retirada no Balcão • ${tenant.address}"
        } else {
            "Rua das Laranjeiras, 320 - Jardins"
        }
    }

    val realtimeManager = remember(orderId, deliveryMode) {
        OrderTrackingRealtimeManager(
            context = context,
            orderId = orderId,
            initialOrderNumber = orderNumber,
            initialAddress = resolvedAddress,
            initialDeliveryMode = deliveryMode
        )
    }

    DisposableEffect(realtimeManager) {
        onDispose {
            realtimeManager.disconnect()
        }
    }

    val trackingState by realtimeManager.trackingState.collectAsState()

    val brandPrimary = remember(tenant.primaryColorHex) { tenant.primaryColor() }
    val brandSecondary = remember(tenant.secondaryColorHex) { tenant.secondaryColor() }
    val surfaceDark = Color(0xFF1B1411)
    val cardBg = Color(0xFF261D19)
    val textMain = Color.White
    val textSec = Color(0xFFDCCAC3)
    val successColor = Color(0xFF4CAF50)
    val whatsAppGreen = Color(0xFF25D366)

    // Efeito pulsante no indicador Realtime
    val infiniteTransition = rememberInfiniteTransition(label = "pulse")
    val pulseScale by infiniteTransition.animateFloat(
        initialValue = 0.85f,
        targetValue = 1.25f,
        animationSpec = infiniteRepeatable(
            animation = tween(900, easing = FastOutSlowInEasing),
            repeatMode = RepeatMode.Reverse
        ),
        label = "pulse_scale"
    )

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(surfaceDark)
    ) {
        Column(modifier = Modifier.fillMaxSize()) {
            // Header com Botão Voltar e Status de Conexão
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 16.dp, vertical = 12.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                IconButton(onClick = onBackToMenu) {
                    Icon(
                        imageVector = Icons.AutoMirrored.Filled.ArrowBack,
                        contentDescription = "Voltar",
                        tint = textMain
                    )
                }

                Spacer(modifier = Modifier.width(8.dp))

                Column {
                    Text(
                        text = "Acompanhamento ao Vivo",
                        fontSize = 18.sp,
                        fontWeight = FontWeight.Bold,
                        color = textMain
                    )
                    Text(
                        text = "Pedido ${trackingState.orderNumber} • ${tenant.name}",
                        fontSize = 12.sp,
                        color = textSec
                    )
                }

                Spacer(modifier = Modifier.weight(1f))

                // Badge Pulsante Supabase Realtime
                Surface(
                    shape = RoundedCornerShape(20.dp),
                    color = Color(0xFF18331E),
                    border = BorderStroke(1.dp, successColor.copy(alpha = 0.6f))
                ) {
                    Row(
                        modifier = Modifier.padding(horizontal = 10.dp, vertical = 5.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Box(
                            modifier = Modifier
                                .size(8.dp)
                                .scale(pulseScale)
                                .clip(CircleShape)
                                .background(successColor)
                        )
                        Spacer(modifier = Modifier.width(6.dp))
                        Text(
                            text = "AO VIVO",
                            fontSize = 10.sp,
                            fontWeight = FontWeight.Black,
                            color = successColor,
                            letterSpacing = 0.5.sp
                        )
                    }
                }
            }

            HorizontalDivider(color = Color(0xFF332722))

            LazyColumn(
                modifier = Modifier
                    .weight(1f)
                    .fillMaxWidth()
                    .padding(horizontal = 16.dp),
                verticalArrangement = Arrangement.spacedBy(16.dp)
            ) {
                item { Spacer(modifier = Modifier.height(4.dp)) }

                // Card de Previsão de Entrega / Retirada
                item {
                    Surface(
                        modifier = Modifier.fillMaxWidth(),
                        shape = RoundedCornerShape(20.dp),
                        color = cardBg,
                        border = BorderStroke(1.dp, Color(0xFF3B2D26))
                    ) {
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(18.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.SpaceBetween
                        ) {
                            Column {
                                Text(
                                    text = if (trackingState.deliveryMode == DeliveryMode.TAKEAWAY) {
                                        "Previsão para Retirada no Balcão"
                                    } else {
                                        "Previsão de Entrega"
                                    },
                                    fontSize = 13.sp,
                                    color = textSec
                                )
                                Spacer(modifier = Modifier.height(4.dp))
                                Text(
                                    text = "${trackingState.estimatedMinutes} - ${trackingState.estimatedMinutes + 15} minutos",
                                    fontSize = 22.sp,
                                    fontWeight = FontWeight.Black,
                                    color = brandPrimary
                                )
                                Spacer(modifier = Modifier.height(2.dp))
                                Text(
                                    text = trackingState.lastUpdateFormatted,
                                    fontSize = 12.sp,
                                    color = successColor
                                )
                            }

                            Surface(
                                shape = CircleShape,
                                color = brandPrimary.copy(alpha = 0.15f),
                                modifier = Modifier.size(54.dp)
                            ) {
                                Box(contentAlignment = Alignment.Center) {
                                    Icon(
                                        imageVector = Icons.Default.Schedule,
                                        contentDescription = "Tempo",
                                        tint = brandPrimary,
                                        modifier = Modifier.size(30.dp)
                                    )
                                }
                            }
                        }
                    }
                }

                // Linha do Tempo Visual Animada (4 Etapas)
                item {
                    Surface(
                        modifier = Modifier.fillMaxWidth(),
                        shape = RoundedCornerShape(20.dp),
                        color = cardBg,
                        border = BorderStroke(1.dp, Color(0xFF3B2D26))
                    ) {
                        Column(
                            modifier = Modifier.padding(20.dp),
                            verticalArrangement = Arrangement.spacedBy(0.dp)
                        ) {
                            Text(
                                text = "Progresso do Pedido",
                                fontSize = 16.sp,
                                fontWeight = FontWeight.Bold,
                                color = textMain,
                                modifier = Modifier.padding(bottom = 16.dp)
                            )

                            // Etapa 1: Pedido Recebido / Pagamento Confirmado
                            TimelineStepItem(
                                step = OrderTimelineStep.CONFIRMED,
                                activeStep = trackingState.currentStep,
                                deliveryMode = trackingState.deliveryMode,
                                brandPrimary = brandPrimary,
                                icon = Icons.Default.CheckCircle,
                                isLast = false
                            )

                            // Etapa 2: Na Cozinha / Forno
                            TimelineStepItem(
                                step = OrderTimelineStep.KITCHEN,
                                activeStep = trackingState.currentStep,
                                deliveryMode = trackingState.deliveryMode,
                                brandPrimary = brandPrimary,
                                icon = Icons.Default.LocalFireDepartment,
                                isLast = false
                            )

                            // Etapa 3: Saiu para Entrega OU Pronto para Retirada
                            TimelineStepItem(
                                step = OrderTimelineStep.IN_TRANSIT,
                                activeStep = trackingState.currentStep,
                                deliveryMode = trackingState.deliveryMode,
                                brandPrimary = brandPrimary,
                                icon = if (trackingState.deliveryMode == DeliveryMode.TAKEAWAY) {
                                    Icons.Default.Storefront
                                } else {
                                    Icons.Default.DeliveryDining
                                },
                                isLast = false
                            )

                            // Etapa 4: Pedido Entregue OU Pedido Retirado
                            TimelineStepItem(
                                step = OrderTimelineStep.DELIVERED,
                                activeStep = trackingState.currentStep,
                                deliveryMode = trackingState.deliveryMode,
                                brandPrimary = brandPrimary,
                                icon = Icons.Default.Celebration,
                                isLast = true
                            )
                        }
                    }
                }

                // Card do Entregador (Somente em Delivery, quando courier estiver disponível ou a partir da etapa Saiu para Entrega)
                item {
                    val courier = trackingState.courier
                    val showCourier = trackingState.deliveryMode == DeliveryMode.DELIVERY &&
                        trackingState.currentStep.stepIndex >= OrderTimelineStep.IN_TRANSIT.stepIndex

                    AnimatedVisibility(
                        visible = showCourier,
                        enter = fadeIn(),
                        exit = fadeOut()
                    ) {
                        Surface(
                            modifier = Modifier.fillMaxWidth(),
                            shape = RoundedCornerShape(20.dp),
                            color = Color(0xFF2C221D),
                            border = BorderStroke(1.dp, brandPrimary.copy(alpha = 0.5f))
                        ) {
                            Column(modifier = Modifier.padding(16.dp)) {
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    val photoUrl = courier?.photoUrl
                                        ?: "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=200&q=80"

                                    SubcomposeAsyncImage(
                                        model = ImageRequest.Builder(context)
                                            .data(photoUrl)
                                            .crossfade(true)
                                            .build(),
                                        contentDescription = "Foto do Entregador",
                                        contentScale = ContentScale.Crop,
                                        loading = {
                                            Box(
                                                modifier = Modifier.fillMaxSize(),
                                                contentAlignment = Alignment.Center
                                            ) {
                                                CircularProgressIndicator(
                                                    modifier = Modifier.size(20.dp),
                                                    strokeWidth = 2.dp,
                                                    color = brandPrimary
                                                )
                                            }
                                        },
                                        modifier = Modifier
                                            .size(56.dp)
                                            .clip(CircleShape)
                                            .border(2.dp, brandPrimary, CircleShape)
                                    )

                                    Spacer(modifier = Modifier.width(14.dp))

                                    Column(modifier = Modifier.weight(1f)) {
                                        Text(
                                            text = courier?.name ?: "Carlos Silva",
                                            fontSize = 16.sp,
                                            fontWeight = FontWeight.Bold,
                                            color = textMain
                                        )
                                        Text(
                                            text = "Entregador Parceiro",
                                            fontSize = 12.sp,
                                            color = brandPrimary
                                        )
                                        Spacer(modifier = Modifier.height(2.dp))
                                        Text(
                                            text = courier?.vehicle ?: "Honda CG 160 • Placa PIZ-2A26",
                                            fontSize = 11.sp,
                                            color = textSec
                                        )
                                    }

                                    // Botão de Ligação
                                    courier?.phone?.let { phone ->
                                        IconButton(
                                            onClick = {
                                                try {
                                                    val callIntent = Intent(Intent.ACTION_DIAL).apply {
                                                        data = Uri.parse("tel:$phone")
                                                    }
                                                    context.startActivity(callIntent)
                                                } catch (_: Exception) {
                                                    // Silencioso
                                                }
                                            }
                                        ) {
                                            Surface(
                                                shape = CircleShape,
                                                color = brandPrimary,
                                                modifier = Modifier.size(40.dp)
                                            ) {
                                                Box(contentAlignment = Alignment.Center) {
                                                    Icon(
                                                        imageVector = Icons.Default.Call,
                                                        contentDescription = "Ligar para Entregador",
                                                        tint = Color.White,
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

                // Endereço de Entrega ou Local de Retirada
                item {
                    Surface(
                        modifier = Modifier.fillMaxWidth(),
                        shape = RoundedCornerShape(16.dp),
                        color = cardBg,
                        border = BorderStroke(1.dp, Color(0xFF3B2D26))
                    ) {
                        Row(
                            modifier = Modifier.padding(16.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Icon(
                                imageVector = if (trackingState.deliveryMode == DeliveryMode.TAKEAWAY) {
                                    Icons.Default.Storefront
                                } else {
                                    Icons.Default.LocationOn
                                },
                                contentDescription = "Localização",
                                tint = brandPrimary,
                                modifier = Modifier.size(24.dp)
                            )
                            Spacer(modifier = Modifier.width(12.dp))
                            Column {
                                Text(
                                    text = if (trackingState.deliveryMode == DeliveryMode.TAKEAWAY) {
                                        "Local de Retirada no Balcão"
                                    } else {
                                        "Destino da Entrega"
                                    },
                                    fontSize = 13.sp,
                                    fontWeight = FontWeight.Bold,
                                    color = textMain
                                )
                                Text(
                                    text = trackingState.deliveryAddress,
                                    fontSize = 12.sp,
                                    color = textSec
                                )
                            }
                        }
                    }
                }

                // Botão de Contato com a Pizzaria via WhatsApp Dinâmico
                item {
                    Button(
                        onClick = {
                            val cleanPhone = tenant.phone.replace("\\D".toRegex(), "").let { digits ->
                                if (digits.isEmpty()) "5511999998888"
                                else if (digits.startsWith("55")) digits
                                else "55$digits"
                            }
                            val message = "Olá! Gostaria de falar sobre o meu pedido ${trackingState.orderNumber} feito na ${tenant.name}."
                            val encodedMessage = URLEncoder.encode(message, StandardCharsets.UTF_8.toString())
                            val whatsappUrl = "https://wa.me/$cleanPhone?text=$encodedMessage"
                            try {
                                val intent = Intent(Intent.ACTION_VIEW).apply {
                                    data = Uri.parse(whatsappUrl)
                                    flags = Intent.FLAG_ACTIVITY_NEW_TASK
                                }
                                context.startActivity(intent)
                            } catch (_: Exception) {
                                val webIntent = Intent(Intent.ACTION_VIEW, Uri.parse(whatsappUrl))
                                context.startActivity(webIntent)
                            }
                        },
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(52.dp),
                        shape = RoundedCornerShape(14.dp),
                        colors = ButtonDefaults.buttonColors(
                            containerColor = whatsAppGreen
                        )
                    ) {
                        Icon(
                            imageVector = Icons.Default.Phone,
                            contentDescription = "WhatsApp",
                            tint = Color.White
                        )
                        Spacer(modifier = Modifier.width(10.dp))
                        Text(
                            text = "Falar com a Pizzaria no WhatsApp",
                            fontSize = 15.sp,
                            fontWeight = FontWeight.Bold,
                            color = Color.White
                        )
                    }
                }

                item { Spacer(modifier = Modifier.height(20.dp)) }
            }
        }
    }
}

/**
 * Item individual de cada etapa da linha do tempo com animação de conexão
 */
@Composable
fun TimelineStepItem(
    step: OrderTimelineStep,
    activeStep: OrderTimelineStep,
    deliveryMode: DeliveryMode = DeliveryMode.DELIVERY,
    brandPrimary: Color = Color(0xFFFA6F29),
    icon: ImageVector,
    isLast: Boolean
) {
    val successColor = Color(0xFF4CAF50)
    val textMain = Color.White
    val textSec = Color(0xFFDCCAC3)
    val idleColor = Color(0xFF4A3A33)

    val isPassed = activeStep.stepIndex > step.stepIndex
    val isCurrent = activeStep.stepIndex == step.stepIndex

    val iconBgColor by animateColorAsState(
        targetValue = when {
            isCurrent -> brandPrimary
            isPassed -> successColor
            else -> idleColor
        },
        label = "icon_color"
    )

    Row(modifier = Modifier.fillMaxWidth()) {
        // Coluna do Ícone e da Linha Conectora
        Column(
            horizontalAlignment = Alignment.CenterHorizontally,
            modifier = Modifier.width(42.dp)
        ) {
            Surface(
                shape = CircleShape,
                color = iconBgColor,
                modifier = Modifier.size(36.dp)
            ) {
                Box(contentAlignment = Alignment.Center) {
                    if (isPassed) {
                        Icon(
                            imageVector = Icons.Default.Check,
                            contentDescription = "Concluído",
                            tint = Color.White,
                            modifier = Modifier.size(20.dp)
                        )
                    } else {
                        Icon(
                            imageVector = icon,
                            contentDescription = null,
                            tint = Color.White,
                            modifier = Modifier.size(18.dp)
                        )
                    }
                }
            }

            if (!isLast) {
                val lineColor = if (isPassed) successColor else idleColor
                Box(
                    modifier = Modifier
                        .width(3.dp)
                        .height(48.dp)
                        .background(lineColor)
                )
            }
        }

        Spacer(modifier = Modifier.width(14.dp))

        // Textos da Etapa (adaptados ao modo de entrega: Delivery vs Retirada no Balcão)
        Column(
            modifier = Modifier
                .weight(1f)
                .padding(bottom = if (isLast) 0.dp else 24.dp)
        ) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Text(
                    text = step.titleForMode(deliveryMode),
                    fontSize = 15.sp,
                    fontWeight = if (isCurrent) FontWeight.Black else FontWeight.Bold,
                    color = if (isCurrent) brandPrimary else if (isPassed) successColor else textMain
                )

                if (isCurrent) {
                    Spacer(modifier = Modifier.width(8.dp))
                    Surface(
                        shape = RoundedCornerShape(12.dp),
                        color = brandPrimary.copy(alpha = 0.2f),
                        border = BorderStroke(1.dp, brandPrimary)
                    ) {
                        Text(
                            text = "EM ANDAMENTO",
                            fontSize = 9.sp,
                            fontWeight = FontWeight.Bold,
                            color = brandPrimary,
                            modifier = Modifier.padding(horizontal = 6.dp, vertical = 2.dp)
                        )
                    }
                }
            }

            Spacer(modifier = Modifier.height(2.dp))

            Text(
                text = step.subtitleForMode(deliveryMode),
                fontSize = 12.sp,
                color = textSec
            )
        }
    }
}
