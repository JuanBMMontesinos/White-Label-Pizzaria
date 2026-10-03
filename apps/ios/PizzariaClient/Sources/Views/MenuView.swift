//
//  MenuView.swift
//  PizzariaClient
//
//  Tela Inicial e Cardápio Nativo em SwiftUI (Apple HIG)
//  - Layout fluido com animações nativas do iOS (Spring animations)
//  - Carrossel horizontal de categorias com ScrollView(.horizontal, showsIndicators: false)
//  - Cards de pizza com sombras suaves e cantos arredondados padronizados pelo design system
//  - Busca integrada utilizando .searchable()
//

import SwiftUI

public struct MenuView: View {
    @State private var viewModel = MenuViewModel()
    @State private var cartViewModel = CartViewModel()
    @State private var showingCart = false
    @State private var showingBuilder = false
    @State private var builderFlavor: ClientPizzaFlavor? = nil

    public init(cartViewModel: CartViewModel = CartViewModel()) {
        self._cartViewModel = State(initialValue: cartViewModel)
    }

    public var body: some View {
        NavigationStack {
            ZStack(alignment: .bottom) {
                Color.Pizzaria.dynamicBackground
                    .ignoresSafeArea()

                ScrollView {
                    VStack(alignment: .leading, spacing: 20) {
                        // Header com Identidade da Loja
                        storeHeaderCard

                        // Banner Promocional: Montador Visual Meio a Meio
                        builderHeroBanner

                        // Carrossel Horizontal de Categorias
                        categoryCarouselSection

                        // Seção de Pizzas Filtradas
                        pizzaCatalogSection

                        // Espaçamento inferior para a barra flutuante de carrinho
                        if cartViewModel.itemsCount > 0 {
                            Spacer()
                                .frame(height: 85)
                        }
                    }
                    .padding(.horizontal, 16)
                    .padding(.top, 8)
                    .padding(.bottom, 24)
                }
                .searchable(
                    text: $viewModel.searchText,
                    placement: .navigationBarDrawer(displayMode: .always),
                    prompt: "Buscar pizzas, sabores ou ingredientes..."
                )
                .animation(.spring(response: 0.35, dampingFraction: 0.75), value: viewModel.filteredFlavors)
                .animation(.spring(response: 0.35, dampingFraction: 0.75), value: viewModel.selectedCategory)

                // Barra Flutuante de Carrinho
                if cartViewModel.itemsCount > 0 {
                    floatingCartBar
                        .transition(.move(edge: .bottom).combined(with: .opacity))
                        .animation(.spring(response: 0.4, dampingFraction: 0.75), value: cartViewModel.itemsCount)
                }
            }
            .navigationTitle("🍕 Bella Napoli")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .navigationBarTrailing) {
                    cartToolbarButton
                }
            }
            .sheet(isPresented: $showingCart) {
                CartView(viewModel: cartViewModel)
            }
            .sheet(isPresented: $showingBuilder) {
                PizzaBuilderView(
                    initialFlavor: builderFlavor,
                    onAddToCart: { item in
                        cartViewModel.addItem(item)
                        showingBuilder = false
                    }
                )
            }
        }
    }

    // MARK: - Botão de Carrinho na Toolbar

    private var cartToolbarButton: some View {
        Button {
            HapticFeedback.selection()
            showingCart = true
        } label: {
            ZStack(alignment: .topTrailing) {
                Image(systemName: "bag.fill")
                    .font(.system(size: 18))
                    .foregroundStyle(Color.Pizzaria.primary)

                if cartViewModel.itemsCount > 0 {
                    Text("\(cartViewModel.itemsCount)")
                        .font(.system(size: 10, weight: .bold))
                        .foregroundStyle(Color.white)
                        .padding(4)
                        .background(Circle().fill(Color.Pizzaria.primaryFiery))
                        .offset(x: 8, y: -8)
                }
            }
        }
    }

    // MARK: - Header da Pizzaria

    private var storeHeaderCard: some View {
        HStack(spacing: 14) {
            ZStack {
                Circle()
                    .fill(Color.Pizzaria.primarySubtle)
                    .frame(width: 52, height: 52)

                Image(systemName: "flame.fill")
                    .font(.system(size: 26))
                    .foregroundStyle(Color.Pizzaria.primary)
            }

            VStack(alignment: .leading, spacing: 3) {
                HStack(spacing: 6) {
                    Text("Bella Napoli Pizzaria")
                        .font(Font.Pizzaria.h3)
                        .foregroundStyle(Color.Pizzaria.dynamicTextMain)

                    Circle()
                        .fill(Color.Pizzaria.success)
                        .frame(width: 7, height: 7)
                }

                Text("Forno a lenha • Tradição Napolitana")
                    .font(Font.Pizzaria.caption)
                    .foregroundStyle(Color.Pizzaria.dynamicTextSecondary)

                HStack(spacing: 12) {
                    HStack(spacing: 3) {
                        Image(systemName: "star.fill")
                            .font(.system(size: 11))
                            .foregroundStyle(Color.orange)
                        Text("4.9")
                            .font(Font.Pizzaria.badge)
                            .foregroundStyle(Color.Pizzaria.dynamicTextMain)
                    }

                    Text("•")
                        .foregroundStyle(Color.Pizzaria.dynamicTextSecondary)

                    HStack(spacing: 3) {
                        Image(systemName: "clock.fill")
                            .font(.system(size: 11))
                            .foregroundStyle(Color.Pizzaria.primary)
                        Text("30 - 45 min")
                            .font(Font.Pizzaria.caption)
                            .foregroundStyle(Color.Pizzaria.dynamicTextSecondary)
                    }

                    Text("•")
                        .foregroundStyle(Color.Pizzaria.dynamicTextSecondary)

                    Text("Frete R$ 7,50")
                        .font(Font.Pizzaria.caption)
                        .foregroundStyle(Color.Pizzaria.primary)
                }
            }

            Spacer()
        }
        .padding(14)
        .background(
            RoundedRectangle(cornerRadius: PizzaCornerRadius.xl)
                .fill(Color.Pizzaria.dynamicSurfaceCard)
        )
        .overlay(
            RoundedRectangle(cornerRadius: PizzaCornerRadius.xl)
                .stroke(Color.Pizzaria.dynamicBorder.opacity(0.35), lineWidth: 1)
        )
        .pizzaCardShadow()
    }

    // MARK: - Banner do Montador Meio a Meio

    private var builderHeroBanner: some View {
        Button {
            HapticFeedback.impact(style: .medium)
            builderFlavor = nil
            showingBuilder = true
        } label: {
            HStack(spacing: 16) {
                VStack(alignment: .leading, spacing: 6) {
                    HStack(spacing: 4) {
                        Image(systemName: "sparkles")
                            .font(.system(size: 11, weight: .bold))
                        Text("EXPERIÊNCIA INTERATIVA")
                            .font(Font.Pizzaria.badge)
                    }
                    .foregroundStyle(Color.white.opacity(0.9))

                    Text("Monte sua Pizza Meio a Meio")
                        .font(Font.Pizzaria.h2)
                        .foregroundStyle(Color.white)
                        .lineLimit(2)

                    Text("Escolha até 4 sabores com montador visual 360°")
                        .font(Font.Pizzaria.caption)
                        .foregroundStyle(Color.white.opacity(0.85))

                    HStack(spacing: 6) {
                        Text("Montar Agora")
                            .font(Font.Pizzaria.bodyBold)
                        Image(systemName: "arrow.right")
                            .font(.system(size: 12, weight: .bold))
                    }
                    .foregroundStyle(Color.Pizzaria.primaryDark)
                    .padding(.horizontal, 14)
                    .padding(.vertical, 8)
                    .background(
                        Capsule()
                            .fill(Color.white)
                    )
                    .padding(.top, 4)
                }

                Spacer()

                // Pizza Gráfica em Miniatura
                ZStack {
                    Circle()
                        .fill(Color.white.opacity(0.2))
                        .frame(width: 86, height: 86)

                    Image(systemName: "circle.circle.fill")
                        .resizable()
                        .scaledToFit()
                        .frame(width: 72, height: 72)
                        .foregroundStyle(Color.white.opacity(0.95))

                    Image(systemName: "scissors")
                        .font(.system(size: 20, weight: .bold))
                        .foregroundStyle(Color.Pizzaria.primaryFiery)
                        .rotationEffect(.degrees(-45))
                }
            }
            .padding(18)
            .background(
                LinearGradient(
                    colors: [
                        Color.Pizzaria.primary,
                        Color.Pizzaria.primaryFiery
                    ],
                    startPoint: .topLeading,
                    endPoint: .bottomTrailing
                )
            )
            .clipShape(RoundedRectangle(cornerRadius: PizzaCornerRadius.xxl))
            .pizzaBrandGlow()
        }
        .buttonStyle(PlainButtonStyle())
    }

    // MARK: - Carrossel Horizontal de Categorias

    private var categoryCarouselSection: some View {
        VStack(alignment: .leading, spacing: 10) {
            Text("Categorias")
                .font(Font.Pizzaria.h3)
                .foregroundStyle(Color.Pizzaria.dynamicTextMain)

            ScrollView(.horizontal, showsIndicators: false) {
                HStack(spacing: 10) {
                    ForEach(FlavorCategory.allCases) { category in
                        let isSelected = category == viewModel.selectedCategory
                        Button {
                            withAnimation(.spring(response: 0.35, dampingFraction: 0.7)) {
                                viewModel.selectCategory(category)
                            }
                        } label: {
                            HStack(spacing: 6) {
                                Image(systemName: category.iconName)
                                    .font(.system(size: 13, weight: .semibold))

                                Text(category.displayName)
                                    .font(Font.Pizzaria.bodyBold)
                            }
                            .foregroundStyle(isSelected ? Color.white : Color.Pizzaria.dynamicTextMain)
                            .padding(.horizontal, 16)
                            .padding(.vertical, 10)
                            .background(
                                RoundedRectangle(cornerRadius: PizzaCornerRadius.lg)
                                    .fill(isSelected ? Color.Pizzaria.primary : Color.Pizzaria.dynamicSurfaceCard)
                            )
                            .overlay(
                                RoundedRectangle(cornerRadius: PizzaCornerRadius.lg)
                                    .stroke(
                                        isSelected ? Color.clear : Color.Pizzaria.dynamicBorder.opacity(0.35),
                                        lineWidth: 1
                                    )
                            )
                            .shadow(
                                color: isSelected ? Color.Pizzaria.primary.opacity(0.3) : Color.black.opacity(0.04),
                                radius: isSelected ? 6 : 2,
                                y: 2
                            )
                        }
                        .buttonStyle(PlainButtonStyle())
                    }
                }
                .padding(.vertical, 4)
            }
        }
    }

    // MARK: - Catálogo de Pizzas

    private var pizzaCatalogSection: some View {
        VStack(alignment: .leading, spacing: 14) {
            HStack {
                Text("\(viewModel.filteredFlavors.count) opções encontradas")
                    .font(Font.Pizzaria.caption)
                    .foregroundStyle(Color.Pizzaria.dynamicTextSecondary)

                Spacer()

                if viewModel.selectedCategory != .todas || !viewModel.searchText.isEmpty {
                    Button("Limpar filtros") {
                        withAnimation(.spring()) {
                            viewModel.selectedCategory = .todas
                            viewModel.searchText = ""
                        }
                    }
                    .font(Font.Pizzaria.caption)
                    .foregroundStyle(Color.Pizzaria.primary)
                }
            }

            LazyVStack(spacing: 16) {
                ForEach(viewModel.filteredFlavors) { flavor in
                    pizzaItemCard(flavor: flavor)
                }
            }
        }
    }

    // MARK: - Card de Pizza Individual

    private func pizzaItemCard(flavor: ClientPizzaFlavor) -> some View {
        VStack(spacing: 0) {
            HStack(alignment: .top, spacing: 14) {
                // Foto de Alta Resolução com Fallback
                AsyncImage(url: URL(string: flavor.imageUrl)) { phase in
                    switch phase {
                    case .success(let image):
                        image
                            .resizable()
                            .scaledToFill()
                    case .empty:
                        Rectangle()
                            .fill(Color.Pizzaria.surfaceLightSubtle)
                            .overlay(
                                ProgressView()
                                    .tint(Color.Pizzaria.primary)
                            )
                    case .failure:
                        ZStack {
                            Rectangle()
                                .fill(Color.Pizzaria.primarySubtle)
                            Image(systemName: "fork.knife")
                                .font(.system(size: 24))
                                .foregroundStyle(Color.Pizzaria.primary)
                        }
                    @unknown default:
                        EmptyView()
                    }
                }
                .frame(width: 96, height: 96)
                .clipShape(RoundedRectangle(cornerRadius: PizzaCornerRadius.lg))
                .overlay(
                    RoundedRectangle(cornerRadius: PizzaCornerRadius.lg)
                        .stroke(Color.Pizzaria.dynamicBorder.opacity(0.2), lineWidth: 1)
                )

                // Detalhes Textuais
                VStack(alignment: .leading, spacing: 4) {
                    HStack(spacing: 6) {
                        Text(flavor.name)
                            .font(Font.Pizzaria.h3)
                            .foregroundStyle(Color.Pizzaria.dynamicTextMain)
                            .lineLimit(1)

                        if flavor.isPopular {
                            Text("MAIS PEDIDA")
                                .font(.system(size: 9, weight: .heavy))
                                .foregroundStyle(Color.white)
                                .padding(.horizontal, 6)
                                .padding(.vertical, 2)
                                .background(Capsule().fill(Color.Pizzaria.primaryFiery))
                        }
                    }

                    Text(flavor.description)
                        .font(Font.Pizzaria.bodyMedium)
                        .foregroundStyle(Color.Pizzaria.dynamicTextSecondary)
                        .lineLimit(2)

                    // Ingredientes em tags
                    if !flavor.ingredients.isEmpty {
                        Text(flavor.ingredients.joined(separator: " • "))
                            .font(.system(size: 11))
                            .foregroundStyle(Color.Pizzaria.textMutedLight)
                            .lineLimit(1)
                            .padding(.top, 2)
                    }

                    HStack(alignment: .lastTextBaseline) {
                        VStack(alignment: .leading, spacing: 1) {
                            Text("A partir de")
                                .font(.system(size: 10))
                                .foregroundStyle(Color.Pizzaria.dynamicTextSecondary)

                            Text(String(format: "R$ %.2f", 54.90 + flavor.additionalPrice))
                                .font(Font.Pizzaria.h3)
                                .foregroundStyle(Color.Pizzaria.primary)
                        }

                        Spacer()

                        // Botão de Personalização / Montagem
                        Button {
                            HapticFeedback.impact(style: .medium)
                            builderFlavor = flavor
                            showingBuilder = true
                        } label: {
                            HStack(spacing: 4) {
                                Image(systemName: "slider.horizontal.3")
                                    .font(.system(size: 11, weight: .bold))
                                Text("Montar")
                                    .font(Font.Pizzaria.badge)
                            }
                        }
                        .buttonStyle(PizzaSecondaryButtonStyle())

                        // Botão de Adição Rápida
                        Button {
                            quickAdd(flavor: flavor)
                        } label: {
                            HStack(spacing: 4) {
                                Image(systemName: "plus")
                                    .font(.system(size: 11, weight: .bold))
                                Text("Pedir")
                                    .font(Font.Pizzaria.badge)
                            }
                        }
                        .buttonStyle(PizzaPrimaryButtonStyle())
                    }
                    .padding(.top, 6)
                }
            }
            .padding(14)
        }
        .background(
            RoundedRectangle(cornerRadius: PizzaCornerRadius.xl)
                .fill(Color.Pizzaria.dynamicSurfaceCard)
        )
        .overlay(
            RoundedRectangle(cornerRadius: PizzaCornerRadius.xl)
                .stroke(Color.Pizzaria.dynamicBorder.opacity(0.3), lineWidth: 1)
        )
        .pizzaCardShadow()
    }

    // MARK: - Adição Rápida ao Carrinho

    private func quickAdd(flavor: ClientPizzaFlavor) {
        let size = ClientMockData.availableSizes[1] // Média padrão
        let crust = ClientMockData.availableCrusts[0] // Tradicional
        let slot = FractionSlot(slotIndex: 0, fractionLabel: "Inteira", flavor: flavor)

        let item = ClientCartItem(
            title: "Pizza Média \(flavor.name)",
            size: size,
            crust: crust,
            fractions: [slot],
            quantity: 1,
            unitPrice: size.basePrice + flavor.additionalPrice,
            imageUrl: flavor.imageUrl
        )

        withAnimation(.spring(response: 0.35, dampingFraction: 0.7)) {
            cartViewModel.addItem(item)
        }
    }

    // MARK: - Barra Flutuante de Carrinho

    private var floatingCartBar: some View {
        Button {
            HapticFeedback.impact(style: .medium)
            showingCart = true
        } label: {
            HStack(spacing: 12) {
                ZStack {
                    Circle()
                        .fill(Color.white.opacity(0.25))
                        .frame(width: 36, height: 36)

                    Image(systemName: "bag.fill")
                        .font(.system(size: 16, weight: .bold))
                        .foregroundStyle(Color.white)
                }

                VStack(alignment: .leading, spacing: 2) {
                    Text("\(cartViewModel.itemsCount) \(cartViewModel.itemsCount == 1 ? "item" : "itens") selecionados")
                        .font(Font.Pizzaria.caption)
                        .foregroundStyle(Color.white.opacity(0.9))

                    Text("Ver Sacola")
                        .font(Font.Pizzaria.bodyBold)
                        .foregroundStyle(Color.white)
                }

                Spacer()

                HStack(spacing: 6) {
                    Text(String(format: "R$ %.2f", cartViewModel.total))
                        .font(Font.Pizzaria.h3)
                        .foregroundStyle(Color.white)

                    Image(systemName: "chevron.right")
                        .font(.system(size: 14, weight: .bold))
                        .foregroundStyle(Color.white.opacity(0.8))
                }
            }
            .padding(.horizontal, 16)
            .padding(.vertical, 12)
            .background(
                RoundedRectangle(cornerRadius: PizzaCornerRadius.xl)
                    .fill(Color.Pizzaria.primary)
            )
            .pizzaBrandGlow()
            .padding(.horizontal, 16)
            .padding(.bottom, 12)
        }
        .buttonStyle(PlainButtonStyle())
    }
}
