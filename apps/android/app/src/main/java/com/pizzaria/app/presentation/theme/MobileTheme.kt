package com.pizzaria.app.presentation.theme

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.ColorScheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Shapes
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.remember
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import br.com.pizzaria.client.TenantBrand
import br.com.pizzaria.client.accentColor
import br.com.pizzaria.client.primaryColor
import br.com.pizzaria.client.secondaryColor

// ============================================================================
// CORES PRIMITIVAS DO DESIGN SYSTEM (STITCH MOBILE & WEB)
// ============================================================================
object PizzaColorTokens {
    // Brand
    val BrandPrimary = Color(0xFFFA6F29)
    val BrandPrimaryDark = Color(0xFFE05A18)
    val BrandPrimaryLight = Color(0xFFFF8A4C)
    val BrandPrimarySubtle = Color(0xFFFFF0EB)
    val BrandPrimaryFiery = Color(0xFFF2460D)

    // Backgrounds
    val BackgroundLight = Color(0xFFF8F6F5)
    val BackgroundDark = Color(0xFF23160F)
    val BackgroundDarkAlt = Color(0xFF181311)

    // Surfaces
    val SurfaceLight = Color(0xFFFFFFFF)
    val SurfaceLightSubtle = Color(0xFFF5F1F0)
    val SurfaceDark = Color(0xFF2D201A)
    val SurfaceDarkCard = Color(0xFF2F1F18)
    val SurfaceDarkSubtle = Color(0xFF2F221C)
    val SurfaceDarkElevated = Color(0xFF3A2D29)

    // Texts
    val TextMainLight = Color(0xFF181311)
    val TextMainDark = Color(0xFFFFFFFF)
    val TextSecondaryLight = Color(0xFF8C6E5F)
    val TextSecondaryDark = Color(0xFFDCCAC3)
    val TextMutedLight = Color(0xFF8A6B60)
    val TextMutedDark = Color(0xFFA08C82)

    // Borders
    val BorderLight = Color(0xFFE6DEDB)
    val BorderLightSubtle = Color(0xFFF5F1F0)
    val BorderDark = Color(0xFF4A3B32)
    val BorderDarkSubtle = Color(0xFF3A2D29)

    // Order States
    val StatusPending = Color(0xFF3B82F6)
    val StatusPendingBgLight = Color(0xFFEFF6FF)
    val StatusPendingBgDark = Color(0xFF1E293B)
    val StatusPendingBorder = Color(0xFFBFDBFE)
    val StatusPendingTextLight = Color(0xFF1D4ED8)
    val StatusPendingTextDark = Color(0xFF93C5FD)

    val StatusPreparing = Color(0xFFFA6F29)
    val StatusPreparingBgLight = Color(0xFFFFF0EB)
    val StatusPreparingBgDark = Color(0xFF431407)
    val StatusPreparingBorder = Color(0xFFFED7AA)
    val StatusPreparingTextLight = Color(0xFFC2410C)
    val StatusPreparingTextDark = Color(0xFFFDBA74)

    val StatusInTransit = Color(0xFF8B5CF6)
    val StatusInTransitBgLight = Color(0xFFF3E8FF)
    val StatusInTransitBgDark = Color(0xFF2E1065)
    val StatusInTransitBorder = Color(0xFFDDD6FE)
    val StatusInTransitTextLight = Color(0xFF7C3AED)
    val StatusInTransitTextDark = Color(0xFFC4B5FD)

    val StatusDelivered = Color(0xFF22C55E)
    val StatusDeliveredBgLight = Color(0xFFDCFCE7)
    val StatusDeliveredBgDark = Color(0xFF052E16)
    val StatusDeliveredBorder = Color(0xFFBBF7D0)
    val StatusDeliveredTextLight = Color(0xFF15803D)
    val StatusDeliveredTextDark = Color(0xFF86EFAC)

    val StatusCancelled = Color(0xFFEF4444)
    val StatusCancelledBgLight = Color(0xFFFEE2E2)
    val StatusCancelledBgDark = Color(0xFF450A0A)
    val StatusCancelledBorder = Color(0xFFFECACA)
    val StatusCancelledTextLight = Color(0xFFB91C1C)
    val StatusCancelledTextDark = Color(0xFFFCA5A5)

    // Feedback
    val FeedbackSuccess = Color(0xFF22C55E)
    val FeedbackWarning = Color(0xFFF59E0B)
    val FeedbackError = Color(0xFFEF4444)
    val FeedbackInfo = Color(0xFF3B82F6)
}

// ============================================================================
// DATA CLASS DE CORES CUSTOMIZADAS EXTENSÍVEL
// ============================================================================
@Immutable
data class CustomPizzaColors(
    val primary: Color,
    val primaryDark: Color,
    val primaryLight: Color,
    val primarySubtle: Color,
    val primaryFiery: Color,
    val background: Color,
    val surface: Color,
    val surfaceCard: Color,
    val surfaceSubtle: Color,
    val surfaceElevated: Color,
    val textMain: Color,
    val textSecondary: Color,
    val textMuted: Color,
    val border: Color,
    val borderSubtle: Color,

    // Status de Pedidos
    val statusPending: Color,
    val statusPendingBg: Color,
    val statusPendingText: Color,
    val statusPreparing: Color,
    val statusPreparingBg: Color,
    val statusPreparingText: Color,
    val statusInTransit: Color,
    val statusInTransitBg: Color,
    val statusInTransitText: Color,
    val statusDelivered: Color,
    val statusDeliveredBg: Color,
    val statusDeliveredText: Color,
    val statusCancelled: Color,
    val statusCancelledBg: Color,
    val statusCancelledText: Color,

    val isDark: Boolean
)

val LightPizzaColors = CustomPizzaColors(
    primary = PizzaColorTokens.BrandPrimary,
    primaryDark = PizzaColorTokens.BrandPrimaryDark,
    primaryLight = PizzaColorTokens.BrandPrimaryLight,
    primarySubtle = PizzaColorTokens.BrandPrimarySubtle,
    primaryFiery = PizzaColorTokens.BrandPrimaryFiery,
    background = PizzaColorTokens.BackgroundLight,
    surface = PizzaColorTokens.SurfaceLight,
    surfaceCard = PizzaColorTokens.SurfaceLight,
    surfaceSubtle = PizzaColorTokens.SurfaceLightSubtle,
    surfaceElevated = PizzaColorTokens.SurfaceLight,
    textMain = PizzaColorTokens.TextMainLight,
    textSecondary = PizzaColorTokens.TextSecondaryLight,
    textMuted = PizzaColorTokens.TextMutedLight,
    border = PizzaColorTokens.BorderLight,
    borderSubtle = PizzaColorTokens.BorderLightSubtle,
    statusPending = PizzaColorTokens.StatusPending,
    statusPendingBg = PizzaColorTokens.StatusPendingBgLight,
    statusPendingText = PizzaColorTokens.StatusPendingTextLight,
    statusPreparing = PizzaColorTokens.StatusPreparing,
    statusPreparingBg = PizzaColorTokens.StatusPreparingBgLight,
    statusPreparingText = PizzaColorTokens.StatusPreparingTextLight,
    statusInTransit = PizzaColorTokens.StatusInTransit,
    statusInTransitBg = PizzaColorTokens.StatusInTransitBgLight,
    statusInTransitText = PizzaColorTokens.StatusInTransitTextLight,
    statusDelivered = PizzaColorTokens.StatusDelivered,
    statusDeliveredBg = PizzaColorTokens.StatusDeliveredBgLight,
    statusDeliveredText = PizzaColorTokens.StatusDeliveredTextLight,
    statusCancelled = PizzaColorTokens.StatusCancelled,
    statusCancelledBg = PizzaColorTokens.StatusCancelledBgLight,
    statusCancelledText = PizzaColorTokens.StatusCancelledTextLight,
    isDark = false
)

val DarkPizzaColors = CustomPizzaColors(
    primary = PizzaColorTokens.BrandPrimary,
    primaryDark = PizzaColorTokens.BrandPrimaryDark,
    primaryLight = PizzaColorTokens.BrandPrimaryLight,
    primarySubtle = PizzaColorTokens.BrandPrimarySubtle,
    primaryFiery = PizzaColorTokens.BrandPrimaryFiery,
    background = PizzaColorTokens.BackgroundDark,
    surface = PizzaColorTokens.SurfaceDark,
    surfaceCard = PizzaColorTokens.SurfaceDarkCard,
    surfaceSubtle = PizzaColorTokens.SurfaceDarkSubtle,
    surfaceElevated = PizzaColorTokens.SurfaceDarkElevated,
    textMain = PizzaColorTokens.TextMainDark,
    textSecondary = PizzaColorTokens.TextSecondaryDark,
    textMuted = PizzaColorTokens.TextMutedDark,
    border = PizzaColorTokens.BorderDark,
    borderSubtle = PizzaColorTokens.BorderDarkSubtle,
    statusPending = PizzaColorTokens.StatusPending,
    statusPendingBg = PizzaColorTokens.StatusPendingBgDark,
    statusPendingText = PizzaColorTokens.StatusPendingTextDark,
    statusPreparing = PizzaColorTokens.StatusPreparing,
    statusPreparingBg = PizzaColorTokens.StatusPreparingBgDark,
    statusPreparingText = PizzaColorTokens.StatusPreparingTextDark,
    statusInTransit = PizzaColorTokens.StatusInTransit,
    statusInTransitBg = PizzaColorTokens.StatusInTransitBgDark,
    statusInTransitText = PizzaColorTokens.StatusInTransitTextDark,
    statusDelivered = PizzaColorTokens.StatusDelivered,
    statusDeliveredBg = PizzaColorTokens.StatusDeliveredBgDark,
    statusDeliveredText = PizzaColorTokens.StatusDeliveredTextDark,
    statusCancelled = PizzaColorTokens.StatusCancelled,
    statusCancelledBg = PizzaColorTokens.StatusCancelledBgDark,
    statusCancelledText = PizzaColorTokens.StatusCancelledTextDark,
    isDark = true
)

// ============================================================================
// MATERIAL 3 COLOR SCHEMES
// ============================================================================
val LightColorScheme: ColorScheme = lightColorScheme(
    primary = PizzaColorTokens.BrandPrimary,
    onPrimary = Color.White,
    primaryContainer = PizzaColorTokens.BrandPrimarySubtle,
    onPrimaryContainer = PizzaColorTokens.BrandPrimaryDark,
    background = PizzaColorTokens.BackgroundLight,
    onBackground = PizzaColorTokens.TextMainLight,
    surface = PizzaColorTokens.SurfaceLight,
    onSurface = PizzaColorTokens.TextMainLight,
    surfaceVariant = PizzaColorTokens.SurfaceLightSubtle,
    onSurfaceVariant = PizzaColorTokens.TextSecondaryLight,
    outline = PizzaColorTokens.BorderLight,
    outlineVariant = PizzaColorTokens.BorderLightSubtle,
    error = PizzaColorTokens.FeedbackError,
    onError = Color.White
)

val DarkColorScheme: ColorScheme = darkColorScheme(
    primary = PizzaColorTokens.BrandPrimary,
    onPrimary = Color.White,
    primaryContainer = PizzaColorTokens.BrandPrimaryDark,
    onPrimaryContainer = Color.White,
    background = PizzaColorTokens.BackgroundDark,
    onBackground = PizzaColorTokens.TextMainDark,
    surface = PizzaColorTokens.SurfaceDark,
    onSurface = PizzaColorTokens.TextMainDark,
    surfaceVariant = PizzaColorTokens.SurfaceDarkSubtle,
    onSurfaceVariant = PizzaColorTokens.TextSecondaryDark,
    outline = PizzaColorTokens.BorderDark,
    outlineVariant = PizzaColorTokens.BorderDarkSubtle,
    error = PizzaColorTokens.FeedbackError,
    onError = Color.White
)

// ============================================================================
// TIPOGRAFIA (PLUS JAKARTA SANS)
// ============================================================================
val PlusJakartaSansFamily = FontFamily.Default

val PizzaTypography = Typography(
    displayLarge = TextStyle(
        fontFamily = PlusJakartaSansFamily,
        fontWeight = FontWeight.ExtraBold,
        fontSize = 48.sp,
        lineHeight = 52.sp,
        letterSpacing = (-0.033).sp
    ),
    displayMedium = TextStyle(
        fontFamily = PlusJakartaSansFamily,
        fontWeight = FontWeight.Bold,
        fontSize = 36.sp,
        lineHeight = 42.sp,
        letterSpacing = (-0.025).sp
    ),
    headlineLarge = TextStyle(
        fontFamily = PlusJakartaSansFamily,
        fontWeight = FontWeight.Bold,
        fontSize = 24.sp,
        lineHeight = 30.sp,
        letterSpacing = (-0.02).sp
    ),
    headlineMedium = TextStyle(
        fontFamily = PlusJakartaSansFamily,
        fontWeight = FontWeight.Bold,
        fontSize = 20.sp,
        lineHeight = 26.sp,
        letterSpacing = (-0.015).sp
    ),
    titleLarge = TextStyle(
        fontFamily = PlusJakartaSansFamily,
        fontWeight = FontWeight.SemiBold,
        fontSize = 18.sp,
        lineHeight = 24.sp
    ),
    titleMedium = TextStyle(
        fontFamily = PlusJakartaSansFamily,
        fontWeight = FontWeight.SemiBold,
        fontSize = 16.sp,
        lineHeight = 22.sp
    ),
    bodyLarge = TextStyle(
        fontFamily = PlusJakartaSansFamily,
        fontWeight = FontWeight.Normal,
        fontSize = 16.sp,
        lineHeight = 24.sp
    ),
    bodyMedium = TextStyle(
        fontFamily = PlusJakartaSansFamily,
        fontWeight = FontWeight.Normal,
        fontSize = 14.sp,
        lineHeight = 20.sp
    ),
    labelLarge = TextStyle(
        fontFamily = PlusJakartaSansFamily,
        fontWeight = FontWeight.Bold,
        fontSize = 14.sp,
        lineHeight = 20.sp,
        letterSpacing = 0.015.sp
    ),
    labelSmall = TextStyle(
        fontFamily = PlusJakartaSansFamily,
        fontWeight = FontWeight.Bold,
        fontSize = 12.sp,
        lineHeight = 16.sp,
        letterSpacing = 0.05.sp
    )
)

// ============================================================================
// SHAPES (RAIOS DE BORDA)
// ============================================================================
val PizzaShapes = Shapes(
    extraSmall = RoundedCornerShape(4.dp),
    small = RoundedCornerShape(8.dp),      // Inputs compactos
    medium = RoundedCornerShape(12.dp),    // Botões e chips de categoria
    large = RoundedCornerShape(16.dp),     // Cards de pizza
    extraLarge = RoundedCornerShape(24.dp) // Bottom sheets e modais de carrinho
)

// ============================================================================
// COMPOSITION LOCALS E THEME PROVIDER DINÂMICO
// ============================================================================
val LocalPizzaColors = staticCompositionLocalOf { LightPizzaColors }

fun darkenColor(color: Color, factor: Float = 0.8f): Color {
    return Color(
        red = (color.red * factor).coerceIn(0f, 1f),
        green = (color.green * factor).coerceIn(0f, 1f),
        blue = (color.blue * factor).coerceIn(0f, 1f),
        alpha = color.alpha
    )
}

fun lightenColor(color: Color, factor: Float = 0.25f): Color {
    return Color(
        red = (color.red + (1f - color.red) * factor).coerceIn(0f, 1f),
        green = (color.green + (1f - color.green) * factor).coerceIn(0f, 1f),
        blue = (color.blue + (1f - color.blue) * factor).coerceIn(0f, 1f),
        alpha = color.alpha
    )
}

fun buildCustomPizzaColors(
    tenant: TenantBrand? = null,
    isDark: Boolean = false
): CustomPizzaColors {
    val primary = tenant?.primaryColor() ?: PizzaColorTokens.BrandPrimary
    val primaryDark = darkenColor(primary, 0.8f)
    val primaryLight = lightenColor(primary, 0.25f)
    val primarySubtle = primary.copy(alpha = 0.12f)
    val primaryFiery = tenant?.accentColor() ?: PizzaColorTokens.BrandPrimaryFiery

    return if (isDark) {
        DarkPizzaColors.copy(
            primary = primary,
            primaryDark = primaryDark,
            primaryLight = primaryLight,
            primarySubtle = primarySubtle,
            primaryFiery = primaryFiery
        )
    } else {
        LightPizzaColors.copy(
            primary = primary,
            primaryDark = primaryDark,
            primaryLight = primaryLight,
            primarySubtle = primarySubtle,
            primaryFiery = primaryFiery
        )
    }
}

fun buildDynamicColorScheme(
    tenant: TenantBrand? = null,
    isDark: Boolean = false
): ColorScheme {
    val primary = tenant?.primaryColor() ?: PizzaColorTokens.BrandPrimary
    val primaryDark = darkenColor(primary, 0.8f)
    val primarySubtle = primary.copy(alpha = 0.12f)

    return if (isDark) {
        DarkColorScheme.copy(
            primary = primary,
            primaryContainer = primaryDark
        )
    } else {
        LightColorScheme.copy(
            primary = primary,
            primaryContainer = primarySubtle,
            onPrimaryContainer = primaryDark
        )
    }
}

@Composable
fun PizzariaTheme(
    tenant: TenantBrand? = null,
    darkTheme: Boolean = isSystemInDarkTheme(),
    content: @Composable () -> Unit
) {
    val customColors = remember(tenant, darkTheme) {
        buildCustomPizzaColors(tenant, darkTheme)
    }
    val colorScheme = remember(tenant, darkTheme) {
        buildDynamicColorScheme(tenant, darkTheme)
    }

    CompositionLocalProvider(
        LocalPizzaColors provides customColors
    ) {
        MaterialTheme(
            colorScheme = colorScheme,
            typography = PizzaTypography,
            shapes = PizzaShapes,
            content = content
        )
    }
}

// Extensões para acesso ergonômico: MaterialTheme.pizzaColors
val MaterialTheme.pizzaColors: CustomPizzaColors
    @Composable
    get() = LocalPizzaColors.current
