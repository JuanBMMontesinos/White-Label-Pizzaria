//
//  ClientMockData.swift
//  PizzariaMobile
//
//  Dados e catálogos de referência / fallback offline para a experiência de compra nativa iOS
//

import Foundation

public struct ClientMockData {

    public static let defaultTenant = TenantBrand(
        id: "11111111-1111-1111-1111-111111111111",
        slug: "bella-napoli",
        name: "Bella Napoli Pizzaria",
        subtitle: "Forno a lenha • Tradição Napolitana",
        phone: "5511999998888",
        address: "Rua das Laranjeiras, 320 - Jardins, São Paulo - SP",
        city: "Sao Paulo",
        pixKey: "contato@pizzariabellanapoli.com.br",
        primaryColorHex: "#FA6F29",
        isOpen: true,
        operatingStatusText: "Aberto agora • Fecha às 23:30",
        estimatedDeliveryTime: "30 - 45 min",
        deliveryFee: 7.50,
        originalDeliveryFee: nil,
        minimumOrder: 40.0,
        rating: 4.9,
        pricingRule: .highest,
        activeDynamicPricing: nil
    )

    public static let tenants: [TenantBrand] = [
        defaultTenant,
        TenantBrand(
            id: "22222222-2222-2222-2222-222222222222",
            slug: "forneria-napoletana",
            name: "Forneria Napoletana Artesanal LTDA",
            subtitle: "Fermentação natural 48h • Farinha Caputo 00",
            phone: "5511988887777",
            address: "Av. Paulista, 1578 - Bela Vista, São Paulo - SP",
            city: "Sao Paulo",
            pixKey: "pix@fornerianapoletana.com.br",
            primaryColorHex: "#C1121F",
            secondaryColorHex: "#780000",
            logoUrl: "https://images.unsplash.com/photo-1513104890138-7c749659a591?auto=format&fit=crop&w=400&q=80",
            isOpen: true,
            operatingStatusText: "Aberto agora • Fecha às 00:00",
            estimatedDeliveryTime: "30 - 40 min",
            deliveryFee: 8.90,
            originalDeliveryFee: nil,
            minimumOrder: 45.0,
            rating: 4.9,
            pricingRule: .weightedAverage,
            activeDynamicPricing: ActiveDynamicPricingState(
                type: .flashSaleIdle,
                title: "⚡ Promoção Relâmpago!",
                description: "15% OFF nos sabores Calabresa e Margherita por tempo limitado!",
                discountPercent: 15,
                targetFlavors: ["Calabresa", "Margherita"],
                expiresAt: Date().addingTimeInterval(15 * 60)
            ),
            isDedicatedApp: true
        ),
        TenantBrand(
            id: "33333333-3333-3333-3333-333333333333",
            slug: "don-corleone-pizzaria",
            name: "Don Corleone Pizzaria Gourmet ME",
            subtitle: "Clássicos sicilianos assados na pedra",
            phone: "5511977776666",
            address: "Rua Augusta, 2100 - Cerqueira César, São Paulo - SP",
            city: "Sao Paulo",
            pixKey: "financeiro@doncorleone.com.br",
            primaryColorHex: "#1B4332",
            secondaryColorHex: "#2D6A4F",
            logoUrl: "https://images.unsplash.com/photo-1590947132387-155cc02f3212?auto=format&fit=crop&w=400&q=80",
            isOpen: true,
            operatingStatusText: "Aberto agora • Alta Demanda",
            estimatedDeliveryTime: "45 - 60 min",
            deliveryFee: 9.50,
            originalDeliveryFee: 7.50,
            minimumOrder: 50.0,
            rating: 4.8,
            pricingRule: .highest,
            activeDynamicPricing: ActiveDynamicPricingState(
                type: .peakModulation,
                title: "🔥 Alta Demanda na Cozinha",
                description: "Devido ao alto volume no forno a lenha, aplicamos uma modulação temporária para manter a qualidade artesanal.",
                peakDeliverySurcharge: 2.0,
                addedWaitMinutes: 15
            ),
            isDedicatedApp: true
        ),
        TenantBrand(
            id: "44444444-4444-4444-4444-444444444444",
            slug: "pizzaria-teste-online",
            name: "Pizzaria Teste",
            subtitle: "Autêntica Pizza Artesanal & Forno a Lenha",
            phone: "5511966665555",
            address: "Rua dos Pinheiros, 498 - Pinheiros, São Paulo - SP",
            city: "Sao Paulo",
            pixKey: "teste@pizzariateste.com.br",
            primaryColorHex: "#D97706",
            secondaryColorHex: "#92400E",
            logoUrl: "https://images.unsplash.com/photo-1574071318508-1cdbab80d002?auto=format&fit=crop&w=400&q=80",
            isOpen: true,
            operatingStatusText: "Aberto para Pedidos",
            estimatedDeliveryTime: "25 - 35 min",
            deliveryFee: 6.50,
            originalDeliveryFee: nil,
            minimumOrder: 35.0,
            rating: 5.0,
            pricingRule: .weightedAverage,
            activeDynamicPricing: nil,
            isDedicatedApp: true
        )
    ]

    public static func tenant(for slug: String) -> TenantBrand {
        let normalized = TenantResolver.normalizeTenantSlug(slug)
        if let found = tenants.first(where: { $0.slug == normalized }) {
            return found
        }
        let formattedName = normalized
            .split(separator: "-")
            .map { $0.prefix(1).uppercased() + $0.dropFirst() }
            .joined(separator: " ")

        return TenantBrand(
            id: normalized,
            slug: normalized,
            name: formattedName.isEmpty ? defaultTenant.name : formattedName,
            primaryColorHex: "#FA6F29",
            secondaryColorHex: "#23160F",
            isDedicatedApp: true
        )
    }

    public static let availableSizes: [PizzaSize] = [
        PizzaSize(
            id: "size-broto",
            name: "Broto",
            slices: 4,
            maxFlavors: 1,
            basePrice: 39.90,
            description: "4 fatias • 1 sabor • Ideal para 1 pessoa"
        ),
        PizzaSize(
            id: "size-media",
            name: "Média",
            slices: 6,
            maxFlavors: 2,
            basePrice: 54.90,
            description: "6 fatias • até 2 sabores • Ideal para 2 pessoas"
        ),
        PizzaSize(
            id: "size-grande",
            name: "Grande",
            slices: 8,
            maxFlavors: 3,
            basePrice: 69.90,
            description: "8 fatias • até 3 sabores • Ideal para 3 a 4 pessoas"
        ),
        PizzaSize(
            id: "size-gigante",
            name: "Gigante",
            slices: 12,
            maxFlavors: 4,
            basePrice: 89.90,
            description: "12 fatias • até 4 sabores • Ideal para 4 a 6 pessoas"
        )
    ]

    public static let availableCrusts: [CrustOption] = [
        CrustOption(
            id: "crust-traditional",
            type: "traditional",
            name: "Massa Tradicional",
            additionalPrice: 0.0,
            description: "Borda rústica crocante e macia assada no forno a lenha",
            isDefault: true
        ),
        CrustOption(
            id: "crust-catupiry",
            type: "catupiry",
            name: "Borda Catupiry Original",
            additionalPrice: 9.90,
            description: "Recheada com o autêntico requeijão cremoso Catupiry",
            isDefault: false
        ),
        CrustOption(
            id: "crust-cheddar",
            type: "cheddar",
            name: "Borda Cheddar Cremoso",
            additionalPrice: 9.90,
            description: "Cheddar derretido encorpado e marcante",
            isDefault: false
        ),
        CrustOption(
            id: "crust-chocolate",
            type: "chocolate",
            name: "Borda Chocolate ao Leite",
            additionalPrice: 12.90,
            description: "Borda doce com chocolate nobre e textura aveludada",
            isDefault: false
        )
    ]

    public static let flavors: [ClientPizzaFlavor] = [
        // TRADICIONAIS
        ClientPizzaFlavor(
            id: "flavor-calabresa",
            name: "Calabresa Artesanal",
            category: .tradicionais,
            description: "Molho de tomate San Marzano, fatias finas de calabresa defumada artesanal, cebola roxa marinada e azeitonas pretas.",
            additionalPrice: 0.0,
            imageUrl: "https://images.unsplash.com/photo-1534308983496-4fabb1a015ee?auto=format&fit=crop&w=600&q=80",
            ingredients: ["Molho San Marzano", "Calabresa Defumada", "Cebola Roxa", "Orégano", "Azeitonas"],
            isPopular: true,
            hexColor: "#C0392B",
            minCostPrice: 32.0
        ),
        ClientPizzaFlavor(
            id: "flavor-margherita",
            name: "Margherita Especial",
            category: .tradicionais,
            description: "Molho fresco pelati italiano, muçarela de búfala derretida, rodelas de tomate maduro, folhas frescas de manjericão e fio de azeite extravirgem.",
            additionalPrice: 0.0,
            imageUrl: "https://images.unsplash.com/photo-1604382354936-07c5d9983bd3?auto=format&fit=crop&w=600&q=80",
            ingredients: ["Molho Italiano", "Muçarela de Búfala", "Tomates", "Manjericão Fresco", "Azeite"],
            isPopular: true,
            hexColor: "#E67E22",
            minCostPrice: 32.0
        ),
        ClientPizzaFlavor(
            id: "flavor-frango-catupiry",
            name: "Frango com Catupiry",
            category: .tradicionais,
            description: "Frango desfiado suavemente temperado com ervas finas, generosa cobertura do autêntico Catupiry e milho verde fresco.",
            additionalPrice: 0.0,
            imageUrl: "https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?auto=format&fit=crop&w=600&q=80",
            ingredients: ["Peito de Frango Desfiado", "Catupiry Original", "Molho de Tomate", "Milho Doce"],
            isPopular: true,
            hexColor: "#F1C40F",
            minCostPrice: 32.0
        ),
        ClientPizzaFlavor(
            id: "flavor-quatro-queijos",
            name: "Quatro Queijos Real",
            category: .tradicionais,
            description: "Combinação aveludada de Muçarela especial, Provolone defumado, Parmesão maturado 12 meses e Gorgonzola cremoso.",
            additionalPrice: 3.0,
            imageUrl: "https://images.unsplash.com/photo-1573821663912-569905455b1c?auto=format&fit=crop&w=600&q=80",
            ingredients: ["Muçarela", "Provolone", "Parmesão D.O.P.", "Gorgonzola Cremoso"],
            isPopular: false,
            hexColor: "#F39C12",
            minCostPrice: 35.0
        ),
        ClientPizzaFlavor(
            id: "flavor-portuguesa",
            name: "Portuguesa Clássica",
            category: .tradicionais,
            description: "Presunto cozido nobre fatiado, ovos caipiras cozidos, rodelas de cebola roxa, ervilhas frescas, muçarela e azeitonas chilenas.",
            additionalPrice: 0.0,
            imageUrl: "https://images.unsplash.com/photo-1513104890138-7c749659a591?auto=format&fit=crop&w=600&q=80",
            ingredients: ["Presunto Nobre", "Ovos Cozidos", "Cebola", "Ervilhas Frescas", "Muçarela"],
            isPopular: false,
            hexColor: "#D35400",
            minCostPrice: 32.0
        ),

        // ESPECIAIS
        ClientPizzaFlavor(
            id: "flavor-pepperoni",
            name: "Pepperoni Supremo",
            category: .especiais,
            description: "Muçarela derretida coberta com fatias crocantes de pepperoni especial levemente picante e toque de orégano selvagem.",
            additionalPrice: 6.0,
            imageUrl: "https://images.unsplash.com/photo-1628840042765-356cda07504e?auto=format&fit=crop&w=600&q=80",
            ingredients: ["Pepperoni Curado", "Muçarela de Alta Fusão", "Molho Rústico", "Parmesão"],
            isPopular: true,
            hexColor: "#962D3E",
            minCostPrice: 38.0
        ),
        ClientPizzaFlavor(
            id: "flavor-parma-rucula",
            name: "Parma com Rúcula & Grana",
            category: .especiais,
            description: "Presunto de Parma cru importado colocado após o forno, folhas frescas de rúcula selecionada, lascas de Grana Padano e redução balsâmica.",
            additionalPrice: 8.50,
            imageUrl: "https://images.unsplash.com/photo-1593560708920-61dd98c46a4e?auto=format&fit=crop&w=600&q=80",
            ingredients: ["Presunto de Parma", "Rúcula Selvagem", "Grana Padano", "Redução Balsâmica"],
            isPopular: true,
            hexColor: "#27AE60",
            minCostPrice: 42.0
        ),
        ClientPizzaFlavor(
            id: "flavor-costela-bbq",
            name: "Costela Desfiada BBQ",
            category: .especiais,
            description: "Costela bovina lentamente assada por 12 horas, desfiada com molho barbecue artesanal defumado e cebola crispy crocante.",
            additionalPrice: 7.0,
            imageUrl: "https://images.unsplash.com/photo-1541745537411-b8046dc6d66c?auto=format&fit=crop&w=600&q=80",
            ingredients: ["Costela 12h", "Molho Barbecue Artesanal", "Cebola Crispy", "Muçarela"],
            isPopular: false,
            hexColor: "#78281F",
            minCostPrice: 40.0
        ),

        // DOCES
        ClientPizzaFlavor(
            id: "flavor-brigadeiro",
            name: "Brigadeiro com Morangos",
            category: .doces,
            description: "Chocolate nobre cremoso meio amargo, granulado belga crocante e morangos frescos fatiados.",
            additionalPrice: 4.0,
            imageUrl: "https://images.unsplash.com/photo-1588315029754-2dd089d39a1a?auto=format&fit=crop&w=600&q=80",
            ingredients: ["Brigadeiro Artesanal", "Morangos Frescos", "Granulado Belga"],
            isPopular: true,
            hexColor: "#4A235A",
            minCostPrice: 34.0
        ),
        ClientPizzaFlavor(
            id: "flavor-romeu-julieta",
            name: "Romeu & Julieta Artesanal",
            category: .doces,
            description: "Goiabada cascão cremosa derretida harmonizada com queijo meia cura artesanal da serra da canastra.",
            additionalPrice: 3.50,
            imageUrl: "https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?auto=format&fit=crop&w=600&q=80",
            ingredients: ["Goiabada Cascão", "Queijo Meia Cura Canastra", "Crocante de Castanhas"],
            isPopular: false,
            hexColor: "#C2185B",
            minCostPrice: 34.0
        ),
        ClientPizzaFlavor(
            id: "flavor-banana-canela",
            name: "Banana com Canela & Doce de Leite",
            category: .doces,
            description: "Fatias de banana nanica caramelizadas no forno a lenha, autêntico doce de leite viçosa e canela em pó polvilhada.",
            additionalPrice: 3.0,
            imageUrl: "https://images.unsplash.com/photo-1573821663912-569905455b1c?auto=format&fit=crop&w=600&q=80",
            ingredients: ["Banana Caramelizada", "Doce de Leite Viçosa", "Canela Polvilhada"],
            isPopular: false,
            hexColor: "#D4AC0D",
            minCostPrice: 32.0
        )
    ]

    public static var sampleCartItems: [ClientCartItem] {
        [
            ClientCartItem(
                id: "sample-cart-1",
                title: "Pizza Grande Meio a Meio",
                size: availableSizes[2], // Grande
                crust: availableCrusts[1], // Catupiry
                fractions: [
                    FractionSlot(slotIndex: 0, fractionLabel: "1/2", flavor: flavors[0], notes: "Sem cebola"),
                    FractionSlot(slotIndex: 1, fractionLabel: "1/2", flavor: flavors[6], notes: "Massa bem assada")
                ],
                quantity: 1,
                unitPrice: 69.90 + 8.50 + 9.90, // Grande + Maior sabor (Parma 8.50) + Catupiry (9.90) = 88.30
                imageUrl: flavors[6].imageUrl
            ),
            ClientCartItem(
                id: "sample-cart-2",
                title: "Pizza Média Margherita",
                size: availableSizes[1], // Média
                crust: availableCrusts[0], // Tradicional
                fractions: [
                    FractionSlot(slotIndex: 0, fractionLabel: "Inteira", flavor: flavors[1], notes: "")
                ],
                quantity: 1,
                unitPrice: 54.90,
                imageUrl: flavors[1].imageUrl
            )
        ]
    }
}
