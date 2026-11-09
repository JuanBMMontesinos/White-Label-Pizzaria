package br.com.pizzaria.client

import android.content.Context
import android.content.Intent
import android.net.Uri
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.expandVertically
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.shrinkVertically
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Send
import androidx.compose.material.icons.filled.SmartToy
import androidx.compose.material3.FloatingActionButton
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

/**
 * Utilitários de Intent para WhatsApp e Telegram no Android.
 */
object ChannelsIntentHelper {
    fun openWhatsApp(context: Context, phoneClean: String, message: String) {
        val clean = phoneClean.replace(Regex("[^0-9]"), "")
        val encodedMsg = Uri.encode(message)
        val appUri = Uri.parse("whatsapp://send?phone=$clean&text=$encodedMsg")
        val webUri = Uri.parse("https://wa.me/$clean?text=$encodedMsg")

        try {
            val intent = Intent(Intent.ACTION_VIEW, appUri)
            context.startActivity(intent)
        } catch (_: Exception) {
            val webIntent = Intent(Intent.ACTION_VIEW, webUri)
            context.startActivity(webIntent)
        }
    }

    fun openTelegram(context: Context, botUsername: String) {
        val cleanUser = botUsername.replace("@", "")
        val appUri = Uri.parse("tg://resolve?domain=$cleanUser")
        val webUri = Uri.parse("https://t.me/$cleanUser")

        try {
            val intent = Intent(Intent.ACTION_VIEW, appUri)
            context.startActivity(intent)
        } catch (_: Exception) {
            val webIntent = Intent(Intent.ACTION_VIEW, webUri)
            context.startActivity(webIntent)
        }
    }
}

/**
 * Botão de Ação Flutuante (FAB) com menu retrátil de WhatsApp e Telegram para pedir via IA no Android.
 */
@Composable
fun ChannelsFloatingActionMenu(
    tenant: TenantBrand,
    modifier: Modifier = Modifier
) {
    val channels = tenant.channels
    if (!channels.whatsappEnabled && !channels.telegramEnabled) return

    val context = LocalContext.current
    var isExpanded by remember { mutableStateOf(false) }
    val brandPrimary = remember(tenant.primaryColorHex) { tenant.primaryColor() }

    val defaultMessage = "Olá! Gostaria de consultar o cardápio e fazer um pedido na ${tenant.name}."
    val phoneClean = channels.whatsappPhoneNumberClean ?: channels.whatsappPhoneNumber?.replace(Regex("[^0-9]"), "") ?: "5511999998888"
    val telegramUser = (channels.telegramBotUsername ?: "PizzariaLuigiBot").replace("@", "")

    Column(
        modifier = modifier.padding(16.dp),
        horizontalAlignment = Alignment.End,
        verticalArrangement = Arrangement.spacedBy(10.dp)
    ) {
        // Menu suspenso expandido
        AnimatedVisibility(
            visible = isExpanded,
            enter = fadeIn() + expandVertically(expandFrom = Alignment.Bottom),
            exit = fadeOut() + shrinkVertically(shrinkTowards = Alignment.Bottom)
        ) {
            Surface(
                modifier = Modifier
                    .width(300.dp)
                    .clip(RoundedCornerShape(20.dp)),
                color = Color(0xFF1E1714),
                border = androidx.compose.foundation.BorderStroke(1.dp, Color(0xFF3E2E27)),
                shadowElevation = 12.dp
            ) {
                Column(modifier = Modifier.padding(16.dp)) {
                    // Topo do menu com Atendente IA
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Box(
                                modifier = Modifier
                                    .size(34.dp)
                                    .clip(CircleShape)
                                    .background(brandPrimary.copy(alpha = 0.2f)),
                                contentAlignment = Alignment.Center
                            ) {
                                Icon(
                                    imageVector = Icons.Default.SmartToy,
                                    contentDescription = null,
                                    tint = brandPrimary,
                                    modifier = Modifier.size(20.dp)
                                )
                            }
                            Spacer(modifier = Modifier.width(8.dp))
                            Column {
                                Row(verticalAlignment = Alignment.CenterVertically) {
                                    Text(
                                        text = "Atendente ${channels.agentName}",
                                        color = Color.White,
                                        fontSize = 13.sp,
                                        fontWeight = FontWeight.Bold
                                    )
                                    Spacer(modifier = Modifier.width(6.dp))
                                    Box(
                                        modifier = Modifier
                                            .size(6.dp)
                                            .clip(CircleShape)
                                            .background(Color(0xFF22C55E))
                                    )
                                }
                                Text(
                                    text = "Online 24h • IA & Humano",
                                    color = Color(0xFF9CA3AF),
                                    fontSize = 10.sp
                                )
                            }
                        }

                        IconButton(
                            onClick = { isExpanded = false },
                            modifier = Modifier.size(24.dp)
                        ) {
                            Icon(
                                imageVector = Icons.Default.Close,
                                contentDescription = "Fechar menu",
                                tint = Color.Gray,
                                modifier = Modifier.size(16.dp)
                            )
                        }
                    }

                    Spacer(modifier = Modifier.height(10.dp))

                    Text(
                        text = channels.agentWelcomeMessage ?: "Peça pelo WhatsApp ou Telegram! Anotamos seu pedido em instantes.",
                        color = Color(0xFFDCCAC3),
                        fontSize = 11.sp,
                        lineHeight = 15.sp
                    )

                    Spacer(modifier = Modifier.height(12.dp))

                    // Botão WhatsApp
                    if (channels.whatsappEnabled) {
                        Surface(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(12.dp))
                                .clickable {
                                    ChannelsIntentHelper.openWhatsApp(context, phoneClean, defaultMessage)
                                },
                            color = Color(0xFF0F3923),
                            border = androidx.compose.foundation.BorderStroke(1.dp, Color(0xFF10B981))
                        ) {
                            Row(
                                modifier = Modifier.padding(horizontal = 12.dp, vertical = 10.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.SpaceBetween
                            ) {
                                Row(verticalAlignment = Alignment.CenterVertically) {
                                    Text(text = "💬", fontSize = 16.sp)
                                    Spacer(modifier = Modifier.width(8.dp))
                                    Column {
                                        Text(
                                            text = "Pedir pelo WhatsApp",
                                            color = Color.White,
                                            fontSize = 12.sp,
                                            fontWeight = FontWeight.Bold
                                        )
                                        Text(
                                            text = channels.whatsappPhoneNumber ?: "Atendimento Imediato",
                                            color = Color(0xFFA7F3D0),
                                            fontSize = 10.sp
                                        )
                                    }
                                }
                                Icon(
                                    imageVector = Icons.Default.Send,
                                    contentDescription = null,
                                    tint = Color(0xFF34D399),
                                    modifier = Modifier.size(14.dp)
                                )
                            }
                        }
                    }

                    if (channels.whatsappEnabled && channels.telegramEnabled) {
                        Spacer(modifier = Modifier.height(8.dp))
                    }

                    // Botão Telegram
                    if (channels.telegramEnabled) {
                        Surface(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(12.dp))
                                .clickable {
                                    ChannelsIntentHelper.openTelegram(context, telegramUser)
                                },
                            color = Color(0xFF0C2E4E),
                            border = androidx.compose.foundation.BorderStroke(1.dp, Color(0xFF38BDF8))
                        ) {
                            Row(
                                modifier = Modifier.padding(horizontal = 12.dp, vertical = 10.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.SpaceBetween
                            ) {
                                Row(verticalAlignment = Alignment.CenterVertically) {
                                    Text(text = "✈️", fontSize = 16.sp)
                                    Spacer(modifier = Modifier.width(8.dp))
                                    Column {
                                        Text(
                                            text = "Pedir pelo Telegram",
                                            color = Color.White,
                                            fontSize = 12.sp,
                                            fontWeight = FontWeight.Bold
                                        )
                                        Text(
                                            text = "@$telegramUser",
                                            color = Color(0xFFBAE6FD),
                                            fontSize = 10.sp
                                        )
                                    }
                                }
                                Icon(
                                    imageVector = Icons.Default.Send,
                                    contentDescription = null,
                                    tint = Color(0xFF38BDF8),
                                    modifier = Modifier.size(14.dp)
                                )
                            }
                        }
                    }
                }
            }
        }

        // Botão Principal Circular Flutuante (FAB)
        FloatingActionButton(
            onClick = { isExpanded = !isExpanded },
            containerColor = Color(0xFF10B981),
            contentColor = Color.White,
            shape = CircleShape,
            modifier = Modifier.size(54.dp)
        ) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.Center
            ) {
                Icon(
                    imageVector = if (isExpanded) Icons.Default.Close else Icons.Default.SmartToy,
                    contentDescription = "Atendimento WhatsApp e Telegram por IA",
                    modifier = Modifier.size(26.dp)
                )
            }
        }
    }
}

/**
 * Seção de Atendimento por Canais e IA para o rodapé do cardápio Android.
 */
@Composable
fun ChannelsContactCard(
    tenant: TenantBrand,
    modifier: Modifier = Modifier
) {
    val channels = tenant.channels
    if (!channels.whatsappEnabled && !channels.telegramEnabled) return

    val context = LocalContext.current
    val brandPrimary = remember(tenant.primaryColorHex) { tenant.primaryColor() }
    val defaultMessage = "Olá! Gostaria de fazer um pedido na ${tenant.name}."
    val phoneClean = channels.whatsappPhoneNumberClean ?: channels.whatsappPhoneNumber?.replace(Regex("[^0-9]"), "") ?: "5511999998888"
    val telegramUser = (channels.telegramBotUsername ?: "PizzariaLuigiBot").replace("@", "")

    Surface(
        modifier = modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(16.dp)),
        color = Color(0xFF281E1A),
        border = androidx.compose.foundation.BorderStroke(1.dp, Color(0xFF3E2E27))
    ) {
        Column(modifier = Modifier.padding(14.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Text(text = "🤖", fontSize = 22.sp)
                Spacer(modifier = Modifier.width(10.dp))
                Column {
                    Text(
                        text = "Peça com o atendente virtual ${channels.agentName}",
                        color = Color.White,
                        fontSize = 13.sp,
                        fontWeight = FontWeight.Bold
                    )
                    Text(
                        text = "Cardápio completo, status ao vivo e lançamento no forno KDS",
                        color = Color(0xFFDCCAC3),
                        fontSize = 11.sp
                    )
                }
            }

            Spacer(modifier = Modifier.height(10.dp))

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                if (channels.whatsappEnabled) {
                    Surface(
                        modifier = Modifier
                            .weight(1f)
                            .clip(RoundedCornerShape(10.dp))
                            .clickable {
                                ChannelsIntentHelper.openWhatsApp(context, phoneClean, defaultMessage)
                            },
                        color = Color(0xFF10B981)
                    ) {
                        Row(
                            modifier = Modifier.padding(vertical = 8.dp, horizontal = 10.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.Center
                        ) {
                            Text(text = "WhatsApp", color = Color.White, fontSize = 11.sp, fontWeight = FontWeight.Bold)
                        }
                    }
                }

                if (channels.telegramEnabled) {
                    Surface(
                        modifier = Modifier
                            .weight(1f)
                            .clip(RoundedCornerShape(10.dp))
                            .clickable {
                                ChannelsIntentHelper.openTelegram(context, telegramUser)
                            },
                        color = Color(0xFF0284C7)
                    ) {
                        Row(
                            modifier = Modifier.padding(vertical = 8.dp, horizontal = 10.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.Center
                        ) {
                            Text(text = "Telegram", color = Color.White, fontSize = 11.sp, fontWeight = FontWeight.Bold)
                        }
                    }
                }
            }
        }
    }
}
