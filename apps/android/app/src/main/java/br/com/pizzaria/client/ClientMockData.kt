package br.com.pizzaria.client

import androidx.compose.ui.graphics.Color

object ClientMockData {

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
        openingHours = "Terça a Domingo • 18:00 às 23:30",
        address = "Rua das Laranjeiras, 320 - Jardins, São Paulo",
        deliveryFee = 6.90,
        minOrderValue = 35.00,
        estimatedDeliveryTime = "30 - 45 min",
        rating = 4.9,
        reviewsCount = 512
    )

    val availableSizes = listOf(
        PizzaSize(
            id = "size-broto",
            name = "Broto",
            slices = 4,
            maxFlavors = 1,
            basePrice = 39.90,
            description = "4 fatias • 1 sabor • Ideal para 1 pessoa"
        ),
        PizzaSize(
            id = "size-media",
            name = "Média",
            slices = 6,
            maxFlavors = 2,
            basePrice = 54.90,
            description = "6 fatias • até 2 sabores • Ideal para 2 a 3 pessoas"
        ),
        PizzaSize(
            id = "size-grande",
            name = "Grande",
            slices = 8,
            maxFlavors = 3,
            basePrice = 69.90,
            description = "8 fatias • até 3 sabores • Ideal para 3 a 4 pessoas"
        ),
        PizzaSize(
            id = "size-gigante",
            name = "Gigante",
            slices = 12,
            maxFlavors = 4,
            basePrice = 89.90,
            description = "12 fatias • até 4 sabores • Ideal para 4 a 6 pessoas"
        )
    )

    val availableCrusts = listOf(
        CrustOption(
            id = "crust-traditional",
            type = "traditional",
            name = "Massa Tradicional",
            additionalPrice = 0.0,
            description = "Borda crocante e macia assada no forno a lenha"
        ),
        CrustOption(
            id = "crust-catupiry",
            type = "catupiry",
            name = "Borda Catupiry Original",
            additionalPrice = 9.90,
            description = "Recheada com o autêntico requeijão cremoso Catupiry"
        ),
        CrustOption(
            id = "crust-cheddar",
            type = "cheddar",
            name = "Borda Cheddar Cremoso",
            additionalPrice = 9.90,
            description = "Cheddar derretido encorpado e sabor marcante"
        ),
        CrustOption(
            id = "crust-chocolate",
            type = "chocolate",
            name = "Borda Chocolate ao Leite",
            additionalPrice = 12.90,
            description = "Borda doce com chocolate nobre e textura aveludada"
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
            sliceColor = Color(0xFFC0392B) // Vermelho calabresa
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
            sliceColor = Color(0xFFE67E22) // Dourado queijo & molho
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
            sliceColor = Color(0xFFF1C40F) // Amarelo cremoso Catupiry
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
            sliceColor = Color(0xFFF39C12) // Âmbar rico queijos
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
            sliceColor = Color(0xFFD35400) // Laranja escuro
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
            sliceColor = Color(0xFF962D3E) // Vinho pepperoni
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
            sliceColor = Color(0xFF27AE60) // Verde rúcula fresco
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
            sliceColor = Color(0xFF78281F) // Marrom churrasco BBQ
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
            sliceColor = Color(0xFF4A235A) // Cacau profundo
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
            sliceColor = Color(0xFFC2185B) // Rosa goiabada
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
            sliceColor = Color(0xFFD4AC0D) // Ouro caramelo banana
        )
    )

    val menuProducts: List<PizzaProductItem> by lazy {
        flavors.map { flavor ->
            PizzaProductItem(
                id = "prod-${flavor.id}",
                name = flavor.name,
                category = flavor.category,
                description = flavor.description,
                basePrice = 54.90 + flavor.additionalPrice,
                imageUrl = flavor.imageUrl,
                isPopular = flavor.isPopular,
                associatedFlavor = flavor
            )
        }
    }
}
