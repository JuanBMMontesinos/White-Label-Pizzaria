package br.com.pizzaria.client

import androidx.compose.ui.graphics.Color

object ClientMockData {

    val defaultFlashSaleState = ActiveDynamicPricingState(
        hasActiveEvent = true,
        eventType = DynamicPricingEventType.FLASH_SALE_IDLE,
        title = "⚡ Promoção Relâmpago!",
        description = "Desconto especial de forno aquecido nos sabores selecionados!",
        discountPercent = 15,
        deliverySurcharge = 0.0,
        addedWaitMinutes = 0,
        targetFlavors = listOf("Calabresa", "Margherita"),
        expiresAtEpochMs = System.currentTimeMillis() + 900_000L,
        remainingSeconds = 900
    )

    val defaultPeakModulationState = ActiveDynamicPricingState(
        hasActiveEvent = true,
        eventType = DynamicPricingEventType.PEAK_MODULATION,
        title = "🔥 Alta Demanda na Cozinha",
        description = "Alto volume de pedidos no forno a lenha. Aplicamos ajuste temporário para manter a qualidade artesanal.",
        discountPercent = 0,
        deliverySurcharge = 3.50,
        addedWaitMinutes = 15,
        targetFlavors = emptyList(),
        expiresAtEpochMs = null,
        remainingSeconds = 0
    )

    val defaultTenant = TenantBrand(
        id = "bella-napoli",
        name = "Bella Napoli Pizzaria",
        slug = "bella-napoli",
        tagline = "Tradição em Pizza Artesanal no Forno a Lenha",
        logoUrl = "https://images.unsplash.com/photo-1513104890138-7c749659a591?auto=format&fit=crop&w=400&q=80",
        primaryColorHex = "#FA6F29",
        secondaryColorHex = "#23160F",
        accentColorHex = "#F2460D",
        isOpen = true,
        statusMessage = "Aberta agora",
        operatingStatusText = "Aberta agora",
        openingHours = "Terça a Domingo • 18:00 às 23:30",
        phone = "5511999998888",
        address = "Rua das Laranjeiras, 320 - Jardins, São Paulo",
        deliveryFee = 6.90,
        minOrderValue = 35.00,
        minimumOrder = 35.00,
        estimatedDeliveryTime = "30 - 45 min",
        rating = 4.9,
        reviewsCount = 512,
        pricingRule = PricingRuleType.HIGHEST,
        activeDynamicPricing = defaultFlashSaleState
    )

    val tenantsBySlug: Map<String, TenantBrand> = mapOf(
        "bella-napoli" to defaultTenant,
        "forneria-napoletana" to TenantBrand(
            id = "forneria-napoletana",
            name = "Forneria Napoletana Artesanal LTDA",
            slug = "forneria-napoletana",
            tagline = "Vera Pizza Napoletana • Fermentação Lenta 48h",
            logoUrl = "https://images.unsplash.com/photo-1513104890138-7c749659a591?auto=format&fit=crop&w=400&q=80",
            primaryColorHex = "#C1121F",
            secondaryColorHex = "#780000",
            accentColorHex = "#E65100",
            isOpen = true,
            statusMessage = "Aberta agora",
            operatingStatusText = "Aberta agora",
            openingHours = "Terça a Domingo • 18:00 às 23:59",
            phone = "5511988887777",
            address = "Av. Paulista, 1200 - Bela Vista, São Paulo",
            deliveryFee = 7.50,
            minOrderValue = 40.00,
            minimumOrder = 40.00,
            estimatedDeliveryTime = "35 - 50 min",
            rating = 4.9,
            reviewsCount = 684,
            pricingRule = PricingRuleType.HIGHEST,
            activeDynamicPricing = defaultFlashSaleState,
            isDedicatedApp = true
        ),
        "don-corleone-pizzaria" to TenantBrand(
            id = "don-corleone-pizzaria",
            name = "Don Corleone Pizzaria Gourmet ME",
            slug = "don-corleone-pizzaria",
            tagline = "A Clássica Pizza Italiana em Família",
            logoUrl = "https://images.unsplash.com/photo-1590947132387-155cc02f3212?auto=format&fit=crop&w=400&q=80",
            primaryColorHex = "#1B4332",
            secondaryColorHex = "#2D6A4F",
            accentColorHex = "#2D6A4F",
            isOpen = true,
            statusMessage = "Aberta agora",
            operatingStatusText = "Aberta agora",
            openingHours = "Todos os dias • 18:00 às 00:00",
            phone = "5511977776666",
            address = "Rua Augusta, 1500 - Consolação, São Paulo",
            deliveryFee = 8.90,
            minOrderValue = 45.00,
            minimumOrder = 45.00,
            estimatedDeliveryTime = "40 - 55 min",
            rating = 4.8,
            reviewsCount = 390,
            pricingRule = PricingRuleType.WEIGHTED_AVERAGE,
            activeDynamicPricing = defaultPeakModulationState,
            isDedicatedApp = true
        ),
        "pizzaria-teste-online" to TenantBrand(
            id = "pizzaria-teste-online",
            name = "Pizzaria Teste",
            slug = "pizzaria-teste-online",
            tagline = "Autêntica Pizza Artesanal & Forno a Lenha",
            logoUrl = "https://images.unsplash.com/photo-1574071318508-1cdbab80d002?auto=format&fit=crop&w=400&q=80",
            primaryColorHex = "#D97706",
            secondaryColorHex = "#92400E",
            accentColorHex = "#B45309",
            isOpen = true,
            statusMessage = "Aberta agora",
            operatingStatusText = "Aberto para Pedidos",
            openingHours = "Segunda a Domingo • 08:00 às 23:59",
            phone = "5511966665555",
            address = "Av. Brigadeiro Faria Lima, 3477 - Itaim Bibi, São Paulo",
            deliveryFee = 5.00,
            minOrderValue = 30.00,
            minimumOrder = 30.00,
            estimatedDeliveryTime = "25 - 40 min",
            rating = 5.0,
            reviewsCount = 120,
            pricingRule = PricingRuleType.WEIGHTED_AVERAGE,
            activeDynamicPricing = defaultFlashSaleState,
            isDedicatedApp = true
        )
    )

    fun getTenant(slug: String): TenantBrand {
        val normalized = TenantResolver.normalizeTenantSlug(slug)
        tenantsBySlug[normalized]?.let { return it }
        val formattedName = normalized
            .split("-")
            .filter { it.isNotBlank() }
            .joinToString(" ") { part ->
                part.replaceFirstChar { if (it.isLowerCase()) it.titlecase(java.util.Locale.ROOT) else it.toString() }
            }
        return TenantBrand(
            id = normalized,
            slug = normalized,
            name = if (formattedName.isBlank()) defaultTenant.name else formattedName,
            primaryColorHex = "#FA6F29",
            secondaryColorHex = "#23160F",
            isDedicatedApp = true
        )
    }

    fun tenant(slug: String): TenantBrand = getTenant(slug)

    val availableSizes = listOf(
        PizzaSizeOption.BROTO.toPizzaSize(),
        PizzaSizeOption.MEDIA.toPizzaSize(),
        PizzaSizeOption.GRANDE.toPizzaSize(),
        PizzaSizeOption.GIGANTE.toPizzaSize()
    )

    val availableCrusts = listOf(
        CrustOption(
            id = "crust-traditional",
            type = "traditional",
            name = "Massa Tradicional",
            additionalPrice = 0.0,
            description = "Borda crocante e macia assada no forno a lenha",
            isDefault = true
        ),
        CrustOption(
            id = "crust-catupiry",
            type = "catupiry",
            name = "Borda Catupiry Original",
            additionalPrice = 9.90,
            description = "Recheada com o autêntico requeijão cremoso Catupiry",
            isDefault = false
        ),
        CrustOption(
            id = "crust-cheddar",
            type = "cheddar",
            name = "Borda Cheddar Cremoso",
            additionalPrice = 9.90,
            description = "Cheddar derretido encorpado e sabor marcante",
            isDefault = false
        ),
        CrustOption(
            id = "crust-chocolate",
            type = "chocolate",
            name = "Borda Chocolate ao Leite",
            additionalPrice = 12.90,
            description = "Borda doce com chocolate nobre e textura aveludada",
            isDefault = false
        )
    )

    val flavors = listOf(
        // TRADICIONAIS
        ClientPizzaFlavor(
            id = "flavor-calabresa",
            name = "Calabresa Artesanal",
            category = FlavorCategory.TRADICIONAIS,
            description = "Molho de tomate San Marzano, fatias finas de calabresa defumada artesanal, cebola roxa marinada e azeitonas pretas.",
            additionalPrice = 0.0,
            imageUrl = "https://images.unsplash.com/photo-1534308983496-4fabb1a015ee?auto=format&fit=crop&w=600&q=80",
            ingredients = listOf("Molho San Marzano", "Calabresa Defumada", "Cebola Roxa", "Orégano", "Azeitonas"),
            isPopular = true,
            sliceColor = Color(0xFFC0392B),
            minCostPrice = 32.0
        ),
        ClientPizzaFlavor(
            id = "flavor-margherita",
            name = "Margherita Especial",
            category = FlavorCategory.TRADICIONAIS,
            description = "Molho fresco pelati italiano, muçarela de búfala derretida, rodelas de tomate maduro, folhas frescas de manjericão e fio de azeite extravirgem.",
            additionalPrice = 0.0,
            imageUrl = "https://images.unsplash.com/photo-1604382354936-07c5d9983bd3?auto=format&fit=crop&w=600&q=80",
            ingredients = listOf("Molho Italiano", "Muçarela de Búfala", "Tomates", "Manjericão Fresco", "Azeite"),
            isPopular = true,
            sliceColor = Color(0xFFE67E22),
            minCostPrice = 32.0
        ),
        ClientPizzaFlavor(
            id = "flavor-frango-catupiry",
            name = "Frango com Catupiry",
            category = FlavorCategory.TRADICIONAIS,
            description = "Frango desfiado suavemente temperado com ervas finas, generosa cobertura do autêntico Catupiry e milho verde fresco.",
            additionalPrice = 0.0,
            imageUrl = "https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?auto=format&fit=crop&w=600&q=80",
            ingredients = listOf("Peito de Frango Desfiado", "Catupiry Original", "Molho de Tomate", "Milho Doce"),
            isPopular = true,
            sliceColor = Color(0xFFF1C40F),
            minCostPrice = 32.0
        ),
        ClientPizzaFlavor(
            id = "flavor-quatro-queijos",
            name = "Quatro Queijos Real",
            category = FlavorCategory.TRADICIONAIS,
            description = "Combinação aveludada de Muçarela especial, Provolone defumado, Parmesão maturado 12 meses e Gorgonzola cremoso.",
            additionalPrice = 3.0,
            imageUrl = "https://images.unsplash.com/photo-1573821663912-569905455b1c?auto=format&fit=crop&w=600&q=80",
            ingredients = listOf("Muçarela", "Provolone", "Parmesão D.O.P.", "Gorgonzola Cremoso"),
            isPopular = false,
            sliceColor = Color(0xFFF39C12),
            minCostPrice = 34.0
        ),
        ClientPizzaFlavor(
            id = "flavor-portuguesa",
            name = "Portuguesa Clássica",
            category = FlavorCategory.TRADICIONAIS,
            description = "Presunto cozido fatiado, ovos caipiras cozidos picados, rodelas de cebola, ervilhas frescas, muçarela e azeitonas chilenas.",
            additionalPrice = 0.0,
            imageUrl = "https://images.unsplash.com/photo-1513104890138-7c749659a591?auto=format&fit=crop&w=600&q=80",
            ingredients = listOf("Presunto Nobre", "Ovos Cozidos", "Cebola", "Ervilhas Frescas", "Muçarela"),
            isPopular = false,
            sliceColor = Color(0xFFD35400),
            minCostPrice = 32.0
        ),

        // ESPECIAIS
        ClientPizzaFlavor(
            id = "flavor-pepperoni",
            name = "Pepperoni Supremo",
            category = FlavorCategory.ESPECIAIS,
            description = "Muçarela derretida coberta com fatias crocantes de pepperoni especial levemente picante e toque de orégano selvagem.",
            additionalPrice = 6.0,
            imageUrl = "https://images.unsplash.com/photo-1628840042765-356cda07504e?auto=format&fit=crop&w=600&q=80",
            ingredients = listOf("Pepperoni Curado", "Muçarela de Alta Fusão", "Molho Rústico", "Parmesão"),
            isPopular = true,
            sliceColor = Color(0xFF962D3E),
            minCostPrice = 36.0
        ),
        ClientPizzaFlavor(
            id = "flavor-parma-rucula",
            name = "Parma com Rúcula & Grana",
            category = FlavorCategory.ESPECIAIS,
            description = "Presunto de Parma cru importado colocado após o forno, folhas frescas de rúcula selecionada, lascas de Grana Padano e redução balsâmica.",
            additionalPrice = 8.50,
            imageUrl = "https://images.unsplash.com/photo-1593560708920-61dd98c46a4e?auto=format&fit=crop&w=600&q=80",
            ingredients = listOf("Presunto de Parma", "Rúcula Selvagem", "Grana Padano", "Redução Balsâmica"),
            isPopular = true,
            sliceColor = Color(0xFF27AE60),
            minCostPrice = 38.0
        ),
        ClientPizzaFlavor(
            id = "flavor-costela-bbq",
            name = "Costela Desfiada BBQ",
            category = FlavorCategory.ESPECIAIS,
            description = "Costela bovina lentamente assada por 12 horas, desfiada com molho barbecue artesanal defumado e cebola crispy.",
            additionalPrice = 7.0,
            imageUrl = "https://images.unsplash.com/photo-1541745537411-b8046dc6d66c?auto=format&fit=crop&w=600&q=80",
            ingredients = listOf("Costela 12h", "Molho Barbecue Artesanal", "Cebola Crispy", "Muçarela"),
            isPopular = false,
            sliceColor = Color(0xFF78281F),
            minCostPrice = 37.0
        ),

        // DOCES
        ClientPizzaFlavor(
            id = "flavor-brigadeiro",
            name = "Brigadeiro com Morangos",
            category = FlavorCategory.DOCES,
            description = "Chocolate nobre cremoso meio amargo, granulado belga crocante e morangos frescos fatiados.",
            additionalPrice = 4.0,
            imageUrl = "https://images.unsplash.com/photo-1588315029754-2dd089d39a1a?auto=format&fit=crop&w=600&q=80",
            ingredients = listOf("Brigadeiro Artesanal", "Morangos Frescos", "Granulado Belga"),
            isPopular = true,
            sliceColor = Color(0xFF4A235A),
            minCostPrice = 32.0
        ),
        ClientPizzaFlavor(
            id = "flavor-romeu-julieta",
            name = "Romeu & Julieta Artesanal",
            category = FlavorCategory.DOCES,
            description = "Goiabada cascão cremosa derretida harmonizada com queijo meia cura artesanal da serra da canastra.",
            additionalPrice = 3.50,
            imageUrl = "https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?auto=format&fit=crop&w=600&q=80",
            ingredients = listOf("Goiabada Cascão", "Queijo Meia Cura Canastra", "Crocante de Castanhas"),
            isPopular = false,
            sliceColor = Color(0xFFC2185B),
            minCostPrice = 32.0
        ),
        ClientPizzaFlavor(
            id = "flavor-banana-canela",
            name = "Banana com Canela & Doce de Leite",
            category = FlavorCategory.DOCES,
            description = "Fatias de banana nanica caramelizadas no forno a lenha, autêntico doce de leite viçosa e canela em pó polvilhada.",
            additionalPrice = 3.0,
            imageUrl = "https://images.unsplash.com/photo-1573821663912-569905455b1c?auto=format&fit=crop&w=600&q=80",
            ingredients = listOf("Banana Caramelizada", "Doce de Leite Viçosa", "Canela Polvilhada"),
            isPopular = false,
            sliceColor = Color(0xFFD4AC0D),
            minCostPrice = 32.0
        )
    )

    fun getFlavorsForTenant(tenant: TenantBrand = defaultTenant): List<ClientPizzaFlavor> {
        return DynamicPricingEngine.applyDynamicPricingToFlavors(
            flavors = flavors,
            pricingState = tenant.activeDynamicPricing,
            referenceSize = PizzaSizeOption.MEDIA
        )
    }

    fun getMenuProductsForTenant(tenant: TenantBrand = defaultTenant): List<PizzaProductItem> {
        val pricedFlavors = getFlavorsForTenant(tenant)
        return pricedFlavors.map { flavor ->
            val origPrice = DynamicPricingEngine.roundCurrency(54.90 + flavor.additionalPrice)
            val finalPrice = if (flavor.isFlashSale && flavor.discountPercent > 0) {
                DynamicPricingEngine.enforceFloorPrice(origPrice, flavor.discountPercent.toDouble(), flavor.minCostPrice).finalPrice
            } else {
                origPrice
            }
            val savings = DynamicPricingEngine.roundCurrency((origPrice - finalPrice).coerceAtLeast(0.0))
            PizzaProductItem(
                id = "prod-${flavor.id}",
                name = flavor.name,
                category = flavor.category,
                description = flavor.description,
                basePrice = finalPrice,
                originalPrice = origPrice,
                imageUrl = flavor.imageUrl,
                isPopular = flavor.isPopular,
                isFlashSale = flavor.isFlashSale,
                discountPercent = flavor.discountPercent,
                savingsAmount = savings,
                associatedFlavor = flavor
            )
        }
    }

    val menuProducts: List<PizzaProductItem> by lazy {
        getMenuProductsForTenant(defaultTenant)
    }

    val defaultCustomerProfile = CustomerProfile(
        fullName = "Cliente VIP",
        phone = "(11) 99876-5432",
        email = "cliente@pizzaria.com.br",
        cep = "01310-100",
        street = "Avenida Paulista",
        number = "1578",
        complement = "Apto 42",
        neighborhood = "Bela Vista",
        city = "São Paulo",
        state = "SP",
        referencePoint = "Próximo ao MASP",
        isGoogleAuthenticated = false
    )

    val mockOrderHistory: List<ActiveOrderSummary> by lazy {
        val f1 = flavors[0] // Calabresa
        val f2 = flavors[1] // Margherita
        val sizeGrande = availableSizes[2]
        val crustCatupiry = availableCrusts[1]

        val sampleItem = ClientCartItem(
            id = "hist-item-1",
            tenantSlug = defaultTenant.slug,
            title = "Pizza Grande (1/2 ${f1.name} + 1/2 ${f2.name})",
            size = sizeGrande,
            crust = crustCatupiry,
            fractions = listOf(
                FractionSlot(0, "1/2", 0.5f, f1, "Sem cebola"),
                FractionSlot(1, "1/2", 0.5f, f2, "Bastante manjericão")
            ),
            quantity = 1,
            unitPrice = 79.80,
            originalUnitPrice = 79.80,
            imageUrl = f1.imageUrl
        )

        listOf(
            ActiveOrderSummary(
                orderId = "ord-active-1045",
                orderNumber = "#1045",
                tenantSlug = defaultTenant.slug,
                tenantName = defaultTenant.name,
                status = "preparing",
                totalAmount = 86.70,
                deliveryMode = DeliveryMode.DELIVERY,
                paymentMethodId = "pix",
                customerPhone = "11998765432",
                createdAtFormatted = "Hoje • 20:15",
                items = listOf(sampleItem)
            ),
            ActiveOrderSummary(
                orderId = "ord-hist-1012",
                orderNumber = "#1012",
                tenantSlug = defaultTenant.slug,
                tenantName = defaultTenant.name,
                status = "delivered",
                totalAmount = 79.80,
                deliveryMode = DeliveryMode.TAKEAWAY,
                paymentMethodId = "credit_card",
                customerPhone = "11998765432",
                createdAtFormatted = "Semana passada",
                items = listOf(sampleItem)
            )
        )
    }
}
