package br.com.pizzaria.client

import androidx.compose.ui.graphics.Color
import java.text.Normalizer
import java.util.Locale
import java.util.UUID
import kotlin.math.max
import kotlin.math.min
import kotlin.math.round

/**
 * Modelos de Domínio para a experiência do Cliente White-Label (Android Jetpack Compose)
 * Sincronizado com apps/web-client (Regras de Preço, Dynamic Pricing, Carrinho por Tenant e Minha Conta).
 */

enum class PricingRuleType(val id: String, val displayName: String, val shortDescription: String) {
    HIGHEST(
        id = "highest",
        displayName = "Maior Sabor",
        shortDescription = "Prevalece o valor do sabor mais caro entre as frações"
    ),
    WEIGHTED_AVERAGE(
        id = "weighted_average",
        displayName = "Média Ponderada",
        shortDescription = "Cálculo proporcional exato de cada fração escolhida"
    )
}

enum class DynamicPricingEventType {
    FLASH_SALE_IDLE,
    PEAK_MODULATION
}

data class ActiveDynamicPricingState(
    val hasActiveEvent: Boolean = true,
    val eventType: DynamicPricingEventType? = null,
    val title: String = "",
    val description: String = "",
    val discountPercent: Int = 0,
    val deliverySurcharge: Double = 0.0,
    val addedWaitMinutes: Int = 0,
    val targetFlavors: List<String> = emptyList(),
    val expiresAtEpochMs: Long? = null,
    val remainingSeconds: Int = 0
)

data class FloorPriceResult(
    val finalPrice: Double,
    val effectiveDiscountPercent: Double,
    val savingsAmount: Double,
    val floorPriceEnforced: Boolean
)

data class TenantChannels(
    val whatsappEnabled: Boolean = true,
    val whatsappPhoneNumber: String? = "+55 (11) 99999-8888",
    val whatsappPhoneNumberClean: String? = "5511999998888",
    val telegramEnabled: Boolean = true,
    val telegramBotUsername: String? = "PizzariaLuigiBot",
    val agentName: String = "Luigi",
    val agentWelcomeMessage: String? = "Olá! Sou o Luigi, atendente virtual da pizzaria. Como posso te ajudar hoje?",
    val allowAiOrders: Boolean = true
)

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
    val isSuspended: Boolean = false,
    val suspensionReason: String? = null,
    val statusMessage: String = "Aberta agora",
    val operatingStatusText: String = statusMessage,
    val openingHours: String = "Terça a Domingo • 18:00 às 23:30",
    val phone: String = "5511999998888",
    val address: String = "Av. Paulista, 1200 - São Paulo, SP",
    val deliveryFee: Double = 7.50,
    val minOrderValue: Double = 35.00,
    val minimumOrder: Double = minOrderValue,
    val estimatedDeliveryTime: String = "35 - 50 min",
    val rating: Double = 4.9,
    val reviewsCount: Int = 428,
    val pricingRule: PricingRuleType = PricingRuleType.HIGHEST,
    val activeDynamicPricing: ActiveDynamicPricingState? = null,
    val isDedicatedApp: Boolean = true,
    val channels: TenantChannels = TenantChannels()
)

fun TenantBrand.primaryColor(): Color {
    return try {
        Color(android.graphics.Color.parseColor(this.primaryColorHex))
    } catch (_: Exception) {
        Color(0xFFFA6F29)
    }
}

fun TenantBrand.secondaryColor(): Color {
    return try {
        Color(android.graphics.Color.parseColor(this.secondaryColorHex))
    } catch (_: Exception) {
        Color(0xFF23160F)
    }
}

fun TenantBrand.accentColor(): Color {
    return try {
        Color(android.graphics.Color.parseColor(this.accentColorHex))
    } catch (_: Exception) {
        Color(0xFFF2460D)
    }
}

object TenantResolver {
    /**
     * Normaliza slugs legados ou aliases para os slugs canônicos no Supabase e preserva
     * slugs dinâmicos criados via Onboarding White-Label (ex.: 'pizzasxpto'):
     * - 'pizzaria-teste' -> 'pizzaria-teste-online'
     * - 'don-corleone' -> 'don-corleone-pizzaria'
     * - 'forneria-napoletana' -> 'forneria-napoletana'
     * - fallback vazio -> 'bella-napoli'
     */
    fun normalizeTenantSlug(slug: String?): String {
        val raw = slug?.trim()?.lowercase(Locale.ROOT) ?: ""
        if (raw.isEmpty()) return "bella-napoli"
        val clean = raw.replace(Regex("[^a-z0-9-]+"), "-").trim('-')
        if (clean.isEmpty()) return "bella-napoli"

        return when {
            clean == "pizzaria-teste" || clean == "pizzaria-teste-online" -> "pizzaria-teste-online"
            clean.contains("corleone") -> "don-corleone-pizzaria"
            clean.contains("napoletana") -> "forneria-napoletana"
            clean == "bella-napoli" -> "bella-napoli"
            else -> clean
        }
    }

    fun resolveTenant(slug: String?): TenantBrand {
        val normalized = normalizeTenantSlug(slug)
        ClientMockData.tenantsBySlug[normalized]?.let { return it }

        val formattedName = normalized
            .split("-")
            .filter { it.isNotBlank() }
            .joinToString(" ") { part ->
                part.replaceFirstChar { if (it.isLowerCase()) it.titlecase(Locale.ROOT) else it.toString() }
            }
            .ifBlank { "Nova Pizzaria" }

        return ClientMockData.defaultTenant.copy(
            id = normalized,
            slug = normalized,
            name = formattedName
        )
    }
}

enum class FlavorCategory(val displayName: String) {
    TODAS("Todas"),
    TRADICIONAIS("Tradicionais"),
    ESPECIAIS("Especiais"),
    DOCES("Doces"),
    VEGETARIANAS("Vegetarianas")
}

enum class PizzaSizeOption(
    val id: String,
    val displayName: String,
    val slices: Int,
    val maxFlavors: Int,
    val basePrice: Double,
    val description: String
) {
    BROTO(
        id = "size-broto",
        displayName = "Broto",
        slices = 4,
        maxFlavors = 1,
        basePrice = 39.90,
        description = "4 fatias • 1 sabor • Ideal para 1 pessoa"
    ),
    MEDIA(
        id = "size-media",
        displayName = "Média",
        slices = 6,
        maxFlavors = 2,
        basePrice = 54.90,
        description = "6 fatias • até 2 sabores • Ideal para 2 a 3 pessoas"
    ),
    GRANDE(
        id = "size-grande",
        displayName = "Grande",
        slices = 8,
        maxFlavors = 3,
        basePrice = 69.90,
        description = "8 fatias • até 3 sabores • Ideal para 3 a 4 pessoas"
    ),
    GIGANTE(
        id = "size-gigante",
        displayName = "Gigante",
        slices = 12,
        maxFlavors = 4,
        basePrice = 89.90,
        description = "12 fatias • até 4 sabores • Ideal para 4 a 6 pessoas"
    );

    fun toPizzaSize(): PizzaSize = PizzaSize(
        id = id,
        name = displayName,
        slices = slices,
        maxFlavors = maxFlavors,
        basePrice = basePrice,
        description = description
    )
}

data class PizzaSize(
    val id: String,
    val name: String,
    val slices: Int,
    val maxFlavors: Int,
    val basePrice: Double,
    val description: String = ""
) {
    fun toSizeOption(): PizzaSizeOption {
        return PizzaSizeOption.entries.find {
            it.id.equals(id, ignoreCase = true) || it.displayName.equals(name, ignoreCase = true)
        } ?: PizzaSizeOption.GRANDE
    }
}

data class CrustOption(
    val id: String,
    val type: String = "traditional",
    val name: String,
    val additionalPrice: Double,
    val description: String = "",
    val isDefault: Boolean = false
)

typealias PizzaCrustOption = CrustOption

data class ClientPizzaFlavor(
    val id: String,
    val name: String,
    val category: FlavorCategory = FlavorCategory.TRADICIONAIS,
    val description: String,
    val additionalPrice: Double = 0.0,
    val pricesBySize: Map<PizzaSizeOption, Double> = emptyMap(),
    val imageUrl: String = "https://images.unsplash.com/photo-1513104890138-7c749659a591?auto=format&fit=crop&w=600&q=80",
    val ingredients: List<String> = emptyList(),
    val isPopular: Boolean = false,
    val sliceColor: Color = Color(0xFFC0392B),
    val minCostPrice: Double = 32.0,
    val isFlashSale: Boolean = false,
    val discountPercent: Int = 0,
    val savingsAmount: Double = 0.0
) {
    fun originalPriceForSize(size: PizzaSizeOption): Double {
        val explicit = pricesBySize[size]
        return if (explicit != null) {
            DynamicPricingEngine.roundCurrency(explicit)
        } else {
            DynamicPricingEngine.roundCurrency(size.basePrice + additionalPrice)
        }
    }

    fun originalPriceForSize(size: PizzaSize): Double {
        val option = PizzaSizeOption.entries.find {
            it.id.equals(size.id, ignoreCase = true) || it.displayName.equals(size.name, ignoreCase = true)
        }
        if (option != null && pricesBySize.containsKey(option)) {
            return DynamicPricingEngine.roundCurrency(pricesBySize[option] ?: (size.basePrice + additionalPrice))
        }
        return DynamicPricingEngine.roundCurrency(size.basePrice + additionalPrice)
    }

    fun priceForSize(size: PizzaSizeOption): Double {
        val orig = originalPriceForSize(size)
        return if (isFlashSale && discountPercent > 0) {
            DynamicPricingEngine.enforceFloorPrice(orig, discountPercent.toDouble(), minCostPrice).finalPrice
        } else {
            orig
        }
    }

    fun priceForSize(size: PizzaSize): Double {
        val orig = originalPriceForSize(size)
        return if (isFlashSale && discountPercent > 0) {
            DynamicPricingEngine.enforceFloorPrice(orig, discountPercent.toDouble(), minCostPrice).finalPrice
        } else {
            orig
        }
    }
}

object DynamicPricingEngine {

    fun roundCurrency(value: Double): Double {
        return round((value + 1e-9) * 100.0) / 100.0
    }

    /**
     * Safety Guardrail: Floor Price Protection (Proteção de Custo Mínimo).
     * Garante que nenhum sabor ou pizza seja vendido abaixo de `minCostPrice`.
     */
    fun enforceFloorPrice(
        basePrice: Double,
        discountPercent: Double,
        minCostPrice: Double = 32.0
    ): FloorPriceResult {
        val safeBase = max(0.0, roundCurrency(basePrice))
        val safeCost = max(0.0, roundCurrency(minCostPrice))

        if (safeBase <= safeCost) {
            return FloorPriceResult(
                finalPrice = safeBase,
                effectiveDiscountPercent = 0.0,
                savingsAmount = 0.0,
                floorPriceEnforced = true
            )
        }

        val clampedPercent = min(100.0, max(0.0, discountPercent))
        val discountFactor = clampedPercent / 100.0
        val rawDiscountedPrice = safeBase * (1.0 - discountFactor)
        val roundedDiscountedPrice = roundCurrency(rawDiscountedPrice)

        if (roundedDiscountedPrice < safeCost) {
            val effectiveSavings = roundCurrency(safeBase - safeCost)
            val effectivePercent = roundCurrency((effectiveSavings / safeBase) * 100.0)
            return FloorPriceResult(
                finalPrice = safeCost,
                effectiveDiscountPercent = effectivePercent,
                savingsAmount = effectiveSavings,
                floorPriceEnforced = true
            )
        }

        val savings = roundCurrency(safeBase - roundedDiscountedPrice)
        return FloorPriceResult(
            finalPrice = roundedDiscountedPrice,
            effectiveDiscountPercent = roundCurrency(clampedPercent),
            savingsAmount = savings,
            floorPriceEnforced = false
        )
    }

    fun enforceFloorPrice(
        basePrice: Double,
        discountPercent: Int,
        minCostPrice: Double = 32.0
    ): FloorPriceResult = enforceFloorPrice(basePrice, discountPercent.toDouble(), minCostPrice)

    /**
     * Normaliza tokens de sabores removendo acentos e igualando variações fonéticas
     * ('marguerita'/'margarita' -> 'margherita', 'muzzarela'/'mozarella'/'mucarela' -> 'mussarela').
     */
    fun normalizeFlavorToken(value: String): String {
        val normalized = Normalizer.normalize(value.trim().lowercase(Locale.ROOT), Normalizer.Form.NFD)
            .replace("\\p{InCombiningDiacriticalMarks}+".toRegex(), "")
        return normalized
            .replace("marguerita", "margherita")
            .replace("margarita", "margherita")
            .replace("muzzarela", "mussarela")
            .replace("mozarella", "mussarela")
            .replace("mozzarella", "mussarela")
            .replace("mucarela", "mussarela")
    }

    fun isItemTargetedByPromotion(itemName: String, targetFlavors: List<String>): Boolean {
        if (targetFlavors.isEmpty()) return false
        val normalizedItem = normalizeFlavorToken(itemName)
        if (normalizedItem.isEmpty()) return false

        return targetFlavors.any { target ->
            val cleanTarget = normalizeFlavorToken(target)
            cleanTarget.isNotEmpty() &&
                (normalizedItem.contains(cleanTarget) || cleanTarget.contains(normalizedItem))
        }
    }

    fun applyDynamicPricingToFlavors(
        flavors: List<ClientPizzaFlavor>,
        pricingState: ActiveDynamicPricingState?,
        referenceSize: PizzaSizeOption = PizzaSizeOption.GRANDE
    ): List<ClientPizzaFlavor> {
        if (pricingState == null ||
            !pricingState.hasActiveEvent ||
            pricingState.eventType != DynamicPricingEventType.FLASH_SALE_IDLE ||
            pricingState.discountPercent <= 0
        ) {
            return flavors
        }

        return flavors.map { flavor ->
            val isTargeted = isItemTargetedByPromotion(flavor.name, pricingState.targetFlavors)
            if (!isTargeted) {
                flavor
            } else {
                val refBase = flavor.originalPriceForSize(referenceSize)
                val guardrail = enforceFloorPrice(
                    basePrice = refBase,
                    discountPercent = pricingState.discountPercent.toDouble(),
                    minCostPrice = flavor.minCostPrice
                )
                if (guardrail.effectiveDiscountPercent <= 0.0) {
                    flavor
                } else {
                    flavor.copy(
                        isFlashSale = true,
                        discountPercent = guardrail.effectiveDiscountPercent.toInt().coerceAtLeast(1),
                        savingsAmount = guardrail.savingsAmount
                    )
                }
            }
        }
    }
}

object PizzaPricingEngine {

    fun calculateProportionalFlashSaleSavings(
        size: PizzaSize,
        selectedFlavors: List<ClientPizzaFlavor>
    ): Double {
        if (selectedFlavors.isEmpty()) return 0.0
        val fraction = 1.0 / selectedFlavors.size.toDouble()
        var totalSavings = 0.0

        selectedFlavors.forEach { flavor ->
            if (flavor.isFlashSale && flavor.discountPercent > 0) {
                val orig = flavor.originalPriceForSize(size)
                val guardrail = DynamicPricingEngine.enforceFloorPrice(
                    basePrice = orig,
                    discountPercent = flavor.discountPercent.toDouble(),
                    minCostPrice = flavor.minCostPrice
                )
                totalSavings += guardrail.savingsAmount * fraction
            }
        }
        return DynamicPricingEngine.roundCurrency(totalSavings)
    }

    fun calculateProportionalFlashSaleSavings(
        size: PizzaSizeOption,
        selectedFlavors: List<ClientPizzaFlavor>
    ): Double = calculateProportionalFlashSaleSavings(size.toPizzaSize(), selectedFlavors)

    fun calculateOriginalBasePizzaPrice(
        size: PizzaSize,
        selectedFlavors: List<ClientPizzaFlavor>,
        pricingRule: PricingRuleType = PricingRuleType.HIGHEST
    ): Double {
        if (selectedFlavors.isEmpty()) return DynamicPricingEngine.roundCurrency(size.basePrice)
        val raw = when (pricingRule) {
            PricingRuleType.HIGHEST -> selectedFlavors.maxOf { it.originalPriceForSize(size) }
            PricingRuleType.WEIGHTED_AVERAGE -> selectedFlavors.map { it.originalPriceForSize(size) }.average()
        }
        return DynamicPricingEngine.roundCurrency(raw)
    }

    fun calculateOriginalBasePizzaPrice(
        size: PizzaSizeOption,
        selectedFlavors: List<ClientPizzaFlavor>,
        pricingRule: PricingRuleType = PricingRuleType.HIGHEST
    ): Double = calculateOriginalBasePizzaPrice(size.toPizzaSize(), selectedFlavors, pricingRule)

    fun calculateBasePizzaPrice(
        size: PizzaSize,
        selectedFlavors: List<ClientPizzaFlavor>,
        pricingRule: PricingRuleType = PricingRuleType.HIGHEST
    ): Double {
        if (selectedFlavors.isEmpty()) return DynamicPricingEngine.roundCurrency(size.basePrice)
        val originalBase = calculateOriginalBasePizzaPrice(size, selectedFlavors, pricingRule)
        val flashSavings = calculateProportionalFlashSaleSavings(size, selectedFlavors)
        return DynamicPricingEngine.roundCurrency(max(0.0, originalBase - flashSavings))
    }

    fun calculateBasePizzaPrice(
        size: PizzaSizeOption,
        selectedFlavors: List<ClientPizzaFlavor>,
        pricingRule: PricingRuleType = PricingRuleType.HIGHEST
    ): Double = calculateBasePizzaPrice(size.toPizzaSize(), selectedFlavors, pricingRule)

    fun calculateTotalUnitPrice(
        size: PizzaSize,
        selectedFlavors: List<ClientPizzaFlavor>,
        crust: CrustOption? = null,
        pricingRule: PricingRuleType = PricingRuleType.HIGHEST
    ): Double {
        val basePizzaPrice = calculateBasePizzaPrice(size, selectedFlavors, pricingRule)
        val crustExtra = crust?.additionalPrice ?: 0.0
        return DynamicPricingEngine.roundCurrency(basePizzaPrice + crustExtra)
    }

    fun calculateTotalUnitPrice(
        size: PizzaSizeOption,
        selectedFlavors: List<ClientPizzaFlavor>,
        crust: CrustOption? = null,
        pricingRule: PricingRuleType = PricingRuleType.HIGHEST
    ): Double = calculateTotalUnitPrice(size.toPizzaSize(), selectedFlavors, crust, pricingRule)

    fun explainPricingRule(
        size: PizzaSize,
        selectedFlavors: List<ClientPizzaFlavor>,
        pricingRule: PricingRuleType = PricingRuleType.HIGHEST
    ): String {
        val ruleLabel = when (pricingRule) {
            PricingRuleType.HIGHEST -> "Regra do Maior Sabor: prevalece o valor do sabor mais caro entre as frações."
            PricingRuleType.WEIGHTED_AVERAGE -> "Regra da Média Ponderada: cada fração contribui proporcionalmente (1/${selectedFlavors.size.coerceAtLeast(1)}) para o preço."
        }
        val savings = calculateProportionalFlashSaleSavings(size, selectedFlavors)
        return if (savings > 0.0) {
            "$ruleLabel ⚡ Inclui economia promocional de R$ ${String.format(Locale("pt", "BR"), "%.2f", savings)}."
        } else {
            ruleLabel
        }
    }

    fun explainPricingRule(
        size: PizzaSizeOption,
        selectedFlavors: List<ClientPizzaFlavor>,
        pricingRule: PricingRuleType = PricingRuleType.HIGHEST
    ): String = explainPricingRule(size.toPizzaSize(), selectedFlavors, pricingRule)
}

data class PizzaProductItem(
    val id: String,
    val name: String,
    val category: FlavorCategory,
    val description: String,
    val basePrice: Double,
    val originalPrice: Double = basePrice,
    val imageUrl: String,
    val isPopular: Boolean = false,
    val isFlashSale: Boolean = false,
    val discountPercent: Int = 0,
    val savingsAmount: Double = 0.0,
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
    val tenantSlug: String = "bella-napoli",
    val title: String,
    val size: PizzaSize,
    val crust: CrustOption,
    val fractions: List<FractionSlot>,
    val fractionObservations: Map<Int, String> = fractions
        .filter { it.notes.isNotBlank() }
        .associate { it.slotIndex to it.notes.trim() },
    val generalNotes: String = "",
    val quantity: Int = 1,
    val unitPrice: Double,
    val originalUnitPrice: Double = unitPrice,
    val isFlashSale: Boolean = fractions.any { it.flavor?.isFlashSale == true },
    val savingsAmount: Double = DynamicPricingEngine.roundCurrency(max(0.0, originalUnitPrice - unitPrice)),
    val imageUrl: String
) {
    val subtotal: Double
        get() = DynamicPricingEngine.roundCurrency(unitPrice * quantity)

    val flavorsSummary: String
        get() = fractions.joinToString(" + ") { slot ->
            val prefix = if (fractions.size > 1) "${slot.fractionLabel} " else ""
            prefix + (slot.flavor?.name ?: "Sabor não selecionado")
        }

    val observationsSummary: String
        get() {
            val fromSlots = fractions
                .mapNotNull { slot ->
                    val note = slot.notes.ifBlank { fractionObservations[slot.slotIndex] ?: "" }
                    if (note.isNotBlank()) "${slot.fractionLabel} (${slot.flavor?.name}): $note" else null
                }
            val combined = if (generalNotes.isNotBlank()) {
                fromSlots + "Geral: ${generalNotes.trim()}"
            } else {
                fromSlots
            }
            return combined.joinToString("; ")
        }

    fun customSignature(): String {
        val cleanTenant = TenantResolver.normalizeTenantSlug(tenantSlug)
        val flavorKeys = fractions.joinToString("|") { slot ->
            val note = slot.notes.ifBlank { fractionObservations[slot.slotIndex] ?: "" }.trim().lowercase(Locale.ROOT)
            "${slot.slotIndex}:${slot.flavor?.id ?: "none"}:$note"
        }
        val cleanGeneral = generalNotes.trim().lowercase(Locale.ROOT)
        return "$cleanTenant::${size.id}::${crust.id}::$flavorKeys::$cleanGeneral"
    }
}

data class CustomerProfile(
    val fullName: String = "",
    val phone: String = "",
    val email: String = "",
    val cep: String = "",
    val street: String = "",
    val number: String = "",
    val complement: String = "",
    val neighborhood: String = "",
    val city: String = "São Paulo",
    val state: String = "SP",
    val referencePoint: String = "",
    val isGoogleAuthenticated: Boolean = false
) {
    val formattedAddress: String
        get() {
            if (street.isBlank()) return "Endereço não informado"
            val numPart = if (number.isNotBlank()) ", $number" else ""
            val compPart = if (complement.isNotBlank()) " ($complement)" else ""
            val neighPart = if (neighborhood.isNotBlank()) " - $neighborhood" else ""
            val cityPart = if (city.isNotBlank()) ", $city/$state" else ""
            return "$street$numPart$compPart$neighPart$cityPart"
        }
}

enum class DeliveryMode(
    val id: String,
    val title: String,
    val subtitle: String
) {
    DELIVERY(
        id = "delivery",
        title = "Entrega",
        subtitle = "Receba em casa quentinha"
    ),
    TAKEAWAY(
        id = "takeaway",
        title = "Retirar na Loja",
        subtitle = "Retire no balcão sem taxa de frete"
    )
}

enum class OnDeliverySubMethod(
    val id: String,
    val title: String,
    val subtitle: String
) {
    CARD_MACHINE(
        id = "card_machine",
        title = "Maquininha de Cartão",
        subtitle = "O entregador leva a maquininha até você"
    ),
    CASH(
        id = "cash",
        title = "Dinheiro em Espécie",
        subtitle = "Pague em dinheiro no ato da entrega"
    )
}

enum class CardMachineType(
    val id: String,
    val title: String
) {
    DEBIT("debit", "Cartão de Débito"),
    CREDIT("credit", "Cartão de Crédito"),
    MEAL_VOUCHER("meal_voucher", "Vale-Refeição (Alelo, Ticket, Sodexo)")
}

data class ActiveOrderSummary(
    val orderId: String,
    val orderNumber: String,
    val tenantSlug: String,
    val tenantName: String,
    val status: String,
    val totalAmount: Double,
    val deliveryMode: DeliveryMode = DeliveryMode.DELIVERY,
    val paymentMethodId: String = "pix",
    val pixQrCode: String? = null,
    val deliveryAddress: String = "Rua das Laranjeiras, 320 - Jardins, São Paulo",
    val customerPhone: String = "",
    val createdAtFormatted: String = "Hoje • 20:15",
    val items: List<ClientCartItem> = emptyList()
) {
    val isPendingPix: Boolean
        get() = status.equals("pending_payment", ignoreCase = true) && paymentMethodId.equals("pix", ignoreCase = true)

    val isActiveInFlow: Boolean
        get() = !status.equals("delivered", ignoreCase = true) &&
            !status.equals("completed", ignoreCase = true) &&
            !status.equals("cancelled", ignoreCase = true)
}
