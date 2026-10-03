package br.com.pizzaria.client

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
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
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.LocalFireDepartment
import androidx.compose.material.icons.filled.LocalPizza
import androidx.compose.material.icons.filled.Schedule
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.blur
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.scale
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.delay

/**
 * Tela 1: Splash Screen & Resolução do Tenant White-Label
 *
 * Exibe a identidade visual customizada da pizzaria, animação de entrada com brasa/forno,
 * dados de funcionamento e transição fluida para o cardápio.
 */
@Composable
fun SplashScreen(
    tenant: TenantBrand = ClientMockData.defaultTenant,
    onNavigateToMenu: () -> Unit = {}
) {
    // Animações de entrada
    val scale = remember { Animatable(0.7f) }
    val alpha = remember { Animatable(0f) }
    var loadingProgress by remember { mutableFloatStateOf(0f) }
    var currentPhaseText by remember { mutableStateOf("Conectando ao servidor...") }

    // Pulso infinito do brilho da brasa / forno
    val infiniteTransition = rememberInfiniteTransition(label = "ember_pulse")
    val glowAlpha by infiniteTransition.animateFloat(
        initialValue = 0.35f,
        targetValue = 0.85f,
        animationSpec = infiniteRepeatable(
            animation = tween(1400, easing = LinearEasing),
            repeatMode = RepeatMode.Reverse
        ),
        label = "glow_alpha"
    )

    val primaryBrandColor = remember(tenant.primaryColorHex) {
        try {
            Color(android.graphics.Color.parseColor(tenant.primaryColorHex))
        } catch (_: Exception) {
            Color(0xFFFA6F29)
        }
    }

    LaunchedEffect(Unit) {
        // Fase 1: Animação de entrada do logotipo
        scale.animateTo(
            targetValue = 1f,
            animationSpec = tween(durationMillis = 800, easing = FastOutSlowInEasing)
        )
    }

    LaunchedEffect(Unit) {
        alpha.animateTo(
            targetValue = 1f,
            animationSpec = tween(durationMillis = 600)
        )
    }

    // Simulação progressiva da resolução da marca do Tenant
    LaunchedEffect(Unit) {
        currentPhaseText = "Carregando identidade visual: ${tenant.name}..."
        loadingProgress = 0.25f
        delay(400)

        currentPhaseText = "Validando horário e regras de entrega..."
        loadingProgress = 0.65f
        delay(500)

        currentPhaseText = "Sincronizando cardápio artesanal..."
        loadingProgress = 1.0f
        delay(500)

        onNavigateToMenu()
    }

    Surface(
        modifier = Modifier.fillMaxSize(),
        color = Color(0xFF181311) // Fundo acolhedor escuro forno a lenha
    ) {
        Box(
            modifier = Modifier.fillMaxSize(),
            contentAlignment = Alignment.Center
        ) {
            // Efeito de iluminação radial ambiente (brasa do forno)
            Box(
                modifier = Modifier
                    .size(340.dp)
                    .scale(scale.value)
                    .alpha(glowAlpha)
                    .background(
                        brush = Brush.radialGradient(
                            colors = listOf(
                                primaryBrandColor.copy(alpha = 0.45f),
                                Color(0xFFF2460D).copy(alpha = 0.20f),
                                Color.Transparent
                            )
                        ),
                        shape = CircleShape
                    )
            )

            // Conteúdo Centralizado da Marca
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 32.dp),
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.Center
            ) {
                // Ícone / Brasão estilizado da Pizzaria
                Box(
                    modifier = Modifier
                        .size(110.dp)
                        .scale(scale.value)
                        .alpha(alpha.value)
                        .clip(CircleShape)
                        .background(
                            brush = Brush.verticalGradient(
                                colors = listOf(primaryBrandColor, Color(0xFFD35400))
                            )
                        )
                        .border(3.dp, Color(0xFFFFD1A4), CircleShape),
                    contentAlignment = Alignment.Center
                ) {
                    Icon(
                        imageVector = Icons.Default.LocalPizza,
                        contentDescription = "Logo ${tenant.name}",
                        tint = Color.White,
                        modifier = Modifier.size(62.dp)
                    )
                }

                Spacer(modifier = Modifier.height(24.dp))

                // Nome da Pizzaria (Tenant White-Label)
                Text(
                    text = tenant.name.uppercase(),
                    color = Color.White,
                    fontSize = 28.sp,
                    fontWeight = FontWeight.ExtraBold,
                    letterSpacing = 2.sp,
                    textAlign = TextAlign.Center,
                    modifier = Modifier
                        .alpha(alpha.value)
                        .scale(scale.value)
                )

                Spacer(modifier = Modifier.height(6.dp))

                // Tagline / Slogan do Tenant
                Text(
                    text = tenant.tagline,
                    color = Color(0xFFFFCCAA),
                    fontSize = 14.sp,
                    fontWeight = FontWeight.Medium,
                    textAlign = TextAlign.Center,
                    modifier = Modifier.alpha(alpha.value)
                )

                Spacer(modifier = Modifier.height(20.dp))

                // Badges com dados de funcionamento e selo artesanal
                Row(
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    modifier = Modifier.alpha(alpha.value)
                ) {
                    // Badge Aberta agora / Fechada
                    Row(
                        modifier = Modifier
                            .clip(RoundedCornerShape(20.dp))
                            .background(
                                if (tenant.isOpen) Color(0xFF0F381E) else Color(0xFF450A0A)
                            )
                            .border(
                                1.dp,
                                if (tenant.isOpen) Color(0xFF22C55E) else Color(0xFFEF4444),
                                RoundedCornerShape(20.dp)
                            )
                            .padding(horizontal = 12.dp, vertical = 6.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Box(
                            modifier = Modifier
                                .size(8.dp)
                                .clip(CircleShape)
                                .background(if (tenant.isOpen) Color(0xFF22C55E) else Color(0xFFEF4444))
                        )
                        Spacer(modifier = Modifier.width(6.dp))
                        Text(
                            text = tenant.statusMessage,
                            color = if (tenant.isOpen) Color(0xFF86EFAC) else Color(0xFFFCA5A5),
                            fontSize = 12.sp,
                            fontWeight = FontWeight.Bold
                        )
                    }

                    // Badge Forno a Lenha
                    Row(
                        modifier = Modifier
                            .clip(RoundedCornerShape(20.dp))
                            .background(Color(0xFF332017))
                            .border(1.dp, primaryBrandColor.copy(alpha = 0.5f), RoundedCornerShape(20.dp))
                            .padding(horizontal = 12.dp, vertical = 6.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Icon(
                            imageVector = Icons.Default.LocalFireDepartment,
                            contentDescription = null,
                            tint = primaryBrandColor,
                            modifier = Modifier.size(14.dp)
                        )
                        Spacer(modifier = Modifier.width(4.dp))
                        Text(
                            text = "Forno a Lenha",
                            color = Color(0xFFFFDCC9),
                            fontSize = 12.sp,
                            fontWeight = FontWeight.SemiBold
                        )
                    }
                }

                Spacer(modifier = Modifier.height(12.dp))

                // Horário de funcionamento
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    modifier = Modifier.alpha(alpha.value * 0.8f)
                ) {
                    Icon(
                        imageVector = Icons.Default.Schedule,
                        contentDescription = null,
                        tint = Color(0xFFA08C82),
                        modifier = Modifier.size(13.dp)
                    )
                    Spacer(modifier = Modifier.width(4.dp))
                    Text(
                        text = tenant.openingHours,
                        color = Color(0xFFA08C82),
                        fontSize = 11.sp
                    )
                }

                Spacer(modifier = Modifier.height(48.dp))

                // Barra de progresso com status de carregamento
                Column(
                    modifier = Modifier
                        .fillMaxWidth(0.8f)
                        .alpha(alpha.value),
                    horizontalAlignment = Alignment.CenterHorizontally
                ) {
                    LinearProgressIndicator(
                        progress = { loadingProgress },
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(5.dp)
                            .clip(RoundedCornerShape(3.dp)),
                        color = primaryBrandColor,
                        trackColor = Color(0xFF3A2D29),
                    )

                    Spacer(modifier = Modifier.height(10.dp))

                    Text(
                        text = currentPhaseText,
                        color = Color(0xFFDCCAC3),
                        fontSize = 12.sp,
                        textAlign = TextAlign.Center
                    )
                }
            }

            // Botão pular no rodapé caso o usuário não queira aguardar
            TextButton(
                onClick = onNavigateToMenu,
                modifier = Modifier
                    .align(Alignment.BottomCenter)
                    .padding(bottom = 24.dp)
            ) {
                Text(
                    text = "Acessar Cardápio",
                    color = Color(0xFFDCCAC3),
                    fontSize = 13.sp,
                    fontWeight = FontWeight.Medium
                )
            }
        }
    }
}
