//
//  HomeView.swift
//  PizzariaMobile
//
//  Tela Principal em SwiftUI moderno com NavigationStack e Design Tokens.
//

import SwiftUI

public struct HomeView: View {
    @State private var viewModel = HomeViewModel()

    public init() {}

    public var body: some View {
        NavigationStack {
            ZStack(alignment: .bottom) {
                Color.Pizzaria.dynamicBackground
                    .ignoresSafeArea()

                ScrollView {
                    VStack(alignment: .leading, spacing: 20) {
                        // Seletor de Tenant (Isolamento Multi-Tenant)
                        tenantSelectorSection

                        // Pedidos Ativos em Andamento
                        if !viewModel.activeOrders.isEmpty {
                            activeOrdersSection
                        }

                        // Categorias do Cardápio
                        categoryFilterSection

                        // Lista de Pizzas
                        pizzaListSection

                        // Espaço para a barra de carrinho inferior
                        if viewModel.cartItemCount > 0 {
                            Spacer()
                                .frame(height: 70)
                        }
                    }
                    .padding(.horizontal, 16)
                    .padding(.top, 12)
                }
                .refreshable {
                    await viewModel.loadData()
                }

                // Floating Cart Bar
                if viewModel.cartItemCount > 0 {
                    floatingCartBar
                        .transition(.move(edge: .bottom).combined(with: .opacity))
                }
            }
            .navigationTitle("🍕 Pizzaria Artesanal")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .navigationBarTrailing) {
                    Button {
                        Task {
                            if viewModel.userSession == nil {
                                await viewModel.signInDemo()
                            } else {
                                await viewModel.signOut()
                            }
                        }
                    } label: {
                        Image(systemName: viewModel.userSession != nil ? "person.crop.circle.fill" : "person.crop.circle")
                            .foregroundStyle(viewModel.userSession != nil ? Color.Pizzaria.primary : Color.Pizzaria.textMutedLight)
                    }
                }
            }
            .task {
                await viewModel.loadData()
            }
        }
    }

    // MARK: - Subviews

    private var tenantSelectorSection: some View {
        VStack(alignment: .leading, spacing: 6) {
            HStack(spacing: 4) {
                Image(systemName: "building.2.fill")
                    .font(.system(size: 11))
                    .foregroundStyle(Color.Pizzaria.primary)

                Text("Unidade / Inquilino Selecionado")
                    .font(Font.Pizzaria.badge)
                    .foregroundStyle(Color.Pizzaria.dynamicTextSecondary)
            }

            ScrollView(.horizontal, showsIndicators: false) {
                HStack(spacing: 8) {
                    ForEach(viewModel.availableTenants, id: \.self) { tenant in
                        let isSelected = tenant == viewModel.tenantSlug
                        Button {
                            Task {
                                await viewModel.switchTenant(tenant)
                            }
                        } label: {
                            Text(tenant)
                                .font(Font.Pizzaria.caption)
                                .fontWeight(isSelected ? .bold : .medium)
                                .foregroundStyle(isSelected ? Color.Pizzaria.primary : Color.Pizzaria.dynamicTextSecondary)
                                .padding(.horizontal, 12)
                                .padding(.vertical, 6)
                                .background(
                                    RoundedRectangle(cornerRadius: PizzaCornerRadius.md)
                                        .fill(isSelected ? Color.Pizzaria.primarySubtle : Color.Pizzaria.dynamicSurfaceCard)
                                )
                                .overlay(
                                    RoundedRectangle(cornerRadius: PizzaCornerRadius.md)
                                        .stroke(isSelected ? Color.Pizzaria.primary : Color.Pizzaria.dynamicBorder.opacity(0.3), lineWidth: 1)
                                )
                        }
                    }
                }
            }
        }
    }

    private var activeOrdersSection: some View {
        VStack(alignment: .leading, spacing: 8) {
            Text("Acompanhamento do Pedido")
                .font(Font.Pizzaria.h3)
                .foregroundStyle(Color.Pizzaria.dynamicTextMain)

            ForEach(viewModel.activeOrders) { order in
                HStack {
                    VStack(alignment: .leading, spacing: 2) {
                        Text("Pedido \(order.orderNumber)")
                            .font(Font.Pizzaria.bodyBold)
                            .foregroundStyle(Color.Pizzaria.dynamicTextMain)

                        Text("\(order.items.count) itens • R$ \(String(format: "%.2f", order.totalAmount))")
                            .font(Font.Pizzaria.caption)
                            .foregroundStyle(Color.Pizzaria.dynamicTextSecondary)
                    }

                    Spacer()

                    OrderStatusBadgeView(status: order.status)
                }
                .padding(12)
                .background(
                    RoundedRectangle(cornerRadius: PizzaCornerRadius.lg)
                        .fill(Color.Pizzaria.dynamicSurfaceCard)
                )
                .overlay(
                    RoundedRectangle(cornerRadius: PizzaCornerRadius.lg)
                        .stroke(Color.Pizzaria.dynamicBorder.opacity(0.2), lineWidth: 1)
                )
            }
        }
    }

    private var categoryFilterSection: some View {
        VStack(alignment: .leading, spacing: 8) {
            Text("Cardápio")
                .font(Font.Pizzaria.h2)
                .foregroundStyle(Color.Pizzaria.dynamicTextMain)

            ScrollView(.horizontal, showsIndicators: false) {
                HStack(spacing: 8) {
                    ForEach(viewModel.categories, id: \.self) { category in
                        let isSelected = category == viewModel.selectedCategory
                        Button {
                            viewModel.selectCategory(category)
                        } label: {
                            Text(category)
                                .font(Font.Pizzaria.caption)
                                .fontWeight(isSelected ? .bold : .medium)
                                .foregroundStyle(isSelected ? Color.white : Color.Pizzaria.dynamicTextSecondary)
                                .padding(.horizontal, 14)
                                .padding(.vertical, 8)
                                .background(
                                    RoundedRectangle(cornerRadius: PizzaCornerRadius.md)
                                        .fill(isSelected ? Color.Pizzaria.primary : Color.Pizzaria.dynamicSurfaceCard)
                                )
                        }
                    }
                }
            }
        }
    }

    private var pizzaListSection: some View {
        LazyVStack(spacing: 14) {
            ForEach(viewModel.filteredPizzas) { pizza in
                PizzaCardView(pizza: pizza) { p in
                    viewModel.addToCart(p)
                }
            }
        }
    }

    private var floatingCartBar: some View {
        HStack {
            HStack(spacing: 8) {
                Image(systemName: "bag.fill")
                    .foregroundStyle(Color.white)
                Text("\(viewModel.cartItemCount) no carrinho")
                    .font(Font.Pizzaria.bodyBold)
                    .foregroundStyle(Color.white)
            }

            Spacer()

            Text(String(format: "R$ %.2f", viewModel.cartTotal))
                .font(Font.Pizzaria.h3)
                .foregroundStyle(Color.white)
        }
        .padding(.horizontal, 20)
        .padding(.vertical, 14)
        .background(
            RoundedRectangle(cornerRadius: PizzaCornerRadius.xl)
                .fill(Color.Pizzaria.primary)
        )
        .pizzaBrandGlow()
        .padding(.horizontal, 16)
        .padding(.bottom, 12)
    }
}
