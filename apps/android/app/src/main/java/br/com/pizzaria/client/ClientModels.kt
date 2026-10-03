package br.com.pizzaria.client

import androidx.compose.ui.graphics.Color
import java.util.UUID

/**
 * Modelos de Domínio para a experiência do Cliente White-Label (Android Jetpack Compose)
 */

data class TenantBrand(
    val id: String = "bella-napoli",
    val name: String = "Bella Napoli",
    val slug: String = "bella-napoli",
    val tagline: String = "Pizzaria Artesanal • Forno a Lenha",
    val logoUrl: String = "https://images.unsplash.com/photo-1513104890138-7c749659a591?auto=format&fit=crop&w=400&q=80",
    val primaryColorHex: String = "#FA6F29",
    val secondaryColorHex: String = "#23160F",
    val accentColorHex: String = "#F2460D",
    val isOpen: Boolean = true,
    val statusMessage: String = "Aberta agora",
    val openingHours: String = "Terça a Domingo • 18:00 às 23:30",
    val address: String = "Av. Paulista, 1200 - São Paulo, SP",
    val deliveryFee: Double = 7.50,
    val minOrderValue: Double = 35.00,
    val estimatedDeliveryTime: String = "35 - 50 min",
    val rating: Double = 4.9,
    val reviewsCount: Int = 428
)

enum class FlavorCategory(val displayName: String) {
    TODAS("Todas"),
    TRADICIONAIS("Tradicionais"),
    ESPECIAIS("Especiais"),
    DOCES("Doces")
}

data class PizzaSize(
    val id: String,
    val name: String,
    val slices: Int,
    val maxFlavors: Int,
    val basePrice: Double,
    val description: String
)

data class CrustOption(
    val id: String,
    val type: String,
    val name: String,
    val additionalPrice: Double,
    val description: String
)

data class ClientPizzaFlavor(
    val id: String,
    val name: String,
    val category: FlavorCategory,
    val description: String,
    val additionalPrice: Double = 0.0,
    val imageUrl: String,
    val ingredients: List<String> = emptyList(),
    val isPopular: Boolean = false,
    val sliceColor: Color
)

data class PizzaProductItem(
    val id: String,
    val name: String,
    val category: FlavorCategory,
    val description: String,
    val basePrice: Double,
    val imageUrl: String,
    val isPopular: Boolean = false,
    val associatedFlavor: ClientPizzaFlavor
)

data class FractionSlot(
    val slotIndex: Int,
    val fractionLabel: String,
    val fractionValue: Float,
    val flavor: ClientPizzaFlavor? = null,
    val notes: String = ""
)

data class ClientCartItem(
    val id: String = UUID.randomUUID().toString(),
    val title: String,
    val size: PizzaSize,
    val crust: CrustOption,
    val fractions: List<FractionSlot>,
    val quantity: Int = 1,
    val unitPrice: Double,
    val imageUrl: String
) {
    val subtotal: Double
        get() = unitPrice * quantity

    val flavorsSummary: String
        get() = fractions.joinToString(" + ") { slot ->
            val prefix = if (fractions.size > 1) "${slot.fractionLabel} " else ""
            prefix + (slot.flavor?.name ?: "Sabor não selecionado")
        }

    val observationsSummary: String
        get() = fractions
            .filter { it.notes.isNotBlank() }
            .joinToString("; ") { "${it.fractionLabel} (${it.flavor?.name}): ${it.notes}" }
}
