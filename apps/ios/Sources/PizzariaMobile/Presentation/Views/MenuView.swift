//
//  MenuView.swift
//  PizzariaMobile
//
//  Tela Inicial e Cardápio Nativo em SwiftUI (Apple HIG)
//  - Cabeçalho rico do Tenant (status Aberto/Fechado, tempo estimado, frete, pedido mínimo e badge Maior Sabor vs Média Ponderada)
//  - Barra de Recuperação de Pedido Ativo (pending_payment -> "📱 Abrir QR Code Pix", em andamento -> "🛵 Acompanhar Pedido ao Vivo")
//  - Botão/Sheet "📦 Acompanhar Pedido" (busca por WhatsApp/Telefone ou Nº do Pedido)
//  - Botão/Sheet "Minha Conta" (CustomerAccountSheet com Google OAuth PKCE, Meus Dados & Endereço ViaCEP e Histórico de Compras com "Pedir Novamente")
//  - Banners Oferta Relâmpago (FLASH_SALE_IDLE com cronômetro MM:SS) e Alta Demanda (PEAK_MODULATION)
//

import SwiftUI

public struct MenuView: View {
    @State private var viewModel = MenuViewModel()
    @State private var cartViewModel = CartViewModel()
    @State private var showingCart = false
    @State private var showingBuilder = false
    @State private var showingAccountSheet = false
    @State private var showingOrderLookupSheet = false
    @State private var showingActiveOrderPixSheet = false
    @State private var showingActiveOrderTracking = false
    @State private var builderFlavor: ClientPizzaFlavor? = nil

    public init(
        viewModel: MenuViewModel = MenuViewModel(),
        cartViewModel: CartViewModel = CartViewModel()
    ) {
        self._viewModel = State(initialValue: viewModel)
        self._cartViewModel = State(initialValue: cartViewModel)
    }

    public var body: some View {
        NavigationStack {
            ZStack(alignment: .bottom) {
                Color.Pizzaria.dynamicBackground
                    .ignoresSafeArea()

                ScrollView {
                    VStack(alignment: .leading, spacing: 18) {
                        // 1. Barra de Recuperação de Pedido Ativo no Topo
                        if let activeOrder = viewModel.activeOrder, activeOrder.isActiveOrder {
                            activeOrderRecoveryBanner(order: activeOrder)
                        }

                        // 2. Seletor Rápido Multi-Tenant + Ações Rápidas (Acompanhar Pedido / Minha Conta)
                        topTenantAndActionsBar

                        // 3. Header Completo da Pizzaria (Status, Tempo, Frete, Pedido Mínimo, Regra de Preço)
                        storeHeaderCard

                        // 4. Banners de Precificação Dinâmica (Oferta Relâmpago MM:SS ou Alta Demanda)
                        if let dynamicPricing = viewModel.tenant.activeDynamicPricing {
                            switch dynamicPricing.type {
                            case .flashSaleIdle:
                                flashSaleBannerCard(pricing: dynamicPricing)
                            case .peakModulation:
                                peakModulationBannerCard(pricing: dynamicPricing)
                            }
                        }

                        // 5. Banner Promocional: Montador Visual Meio a Meio
                        builderHeroBanner

                        // 6. Carrossel Horizontal de Categorias
                        categoryCarouselSection

                        // 7. Seção de Pizzas Filtradas com Badges Promocionais
                        pizzaCatalogSection

                        // 8. Card de Contato no Rodapé (WhatsApp e Telegram com Atendente IA)
                        ChannelsContactCard(tenant: viewModel.tenant)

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

                // Botão Flutuante de Canais (WhatsApp & Telegram)
                HStack {
                    Spacer()
                    ChannelsFloatingMenu(tenant: viewModel.tenant)
                        .padding(.bottom, cartViewModel.itemsCount > 0 ? 80 : 0)
                }

                // Barra Flutuante de Carrinho
                if cartViewModel.itemsCount > 0 {
                    floatingCartBar
                        .transition(.move(edge: .bottom).combined(with: .opacity))
                        .animation(.spring(response: 0.4, dampingFraction: 0.75), value: cartViewModel.itemsCount)
                }
            }
            .navigationTitle("🍕 \(viewModel.tenant.name)")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .navigationBarLeading) {
                    Button {
                        HapticFeedback.selection()
                        showingAccountSheet = true
                    } label: {
                        HStack(spacing: 4) {
                            Image(systemName: viewModel.userSession != nil ? "person.crop.circle.badge.checkmark" : "person.crop.circle")
                                .font(.system(size: 16, weight: .semibold))
                            Text("Minha Conta")
                                .font(Font.Pizzaria.caption)
                        }
                        .foregroundStyle(Color.Pizzaria.primary)
                    }
                }

                ToolbarItem(placement: .navigationBarTrailing) {
                    cartToolbarButton
                }
            }
            .sheet(isPresented: $showingCart, onDismiss: {
                viewModel.refreshOrders()
            }) {
                CartView(viewModel: cartViewModel)
            }
            .sheet(isPresented: $showingBuilder) {
                PizzaBuilderView(
                    initialFlavor: builderFlavor,
                    pricingRule: viewModel.tenant.pricingRule,
                    availableSizes: viewModel.availableSizes,
                    availableCrusts: viewModel.availableCrusts,
                    allFlavors: viewModel.allFlavors,
                    onAddToCart: { item in
                        cartViewModel.addItem(item)
                        showingBuilder = false
                    }
                )
            }
            .sheet(isPresented: $showingAccountSheet) {
                CustomerAccountSheet(
                    viewModel: viewModel,
                    cartViewModel: cartViewModel,
                    onSelectOrderForPix: { order in
                        showingAccountSheet = false
                        viewModel.activeOrder = order
                        DispatchQueue.main.asyncAfter(deadline: .now() + 0.25) {
                            showingActiveOrderPixSheet = true
                        }
                    },
                    onSelectOrderForTracking: { order in
                        showingAccountSheet = false
                        viewModel.activeOrder = order
                        DispatchQueue.main.asyncAfter(deadline: .now() + 0.25) {
                            showingActiveOrderTracking = true
                        }
                    },
                    onReorderCompleted: {
                        showingAccountSheet = false
                        DispatchQueue.main.asyncAfter(deadline: .now() + 0.25) {
                            showingCart = true
                        }
                    }
                )
            }
            .sheet(isPresented: $showingOrderLookupSheet) {
                OrderLookupSheet(
                    viewModel: viewModel,
                    onOpenOrderPix: { order in
                        showingOrderLookupSheet = false
                        viewModel.activeOrder = order
                        DispatchQueue.main.asyncAfter(deadline: .now() + 0.25) {
                            showingActiveOrderPixSheet = true
                        }
                    },
                    onOpenOrderTracking: { order in
                        showingOrderLookupSheet = false
                        viewModel.activeOrder = order
                        DispatchQueue.main.asyncAfter(deadline: .now() + 0.25) {
                            showingActiveOrderTracking = true
                        }
                    }
                )
            }
            .sheet(isPresented: $showingActiveOrderPixSheet) {
                if let order = viewModel.activeOrder {
                    CheckoutView(
                        cartItems: order.cartItems.isEmpty ? cartViewModel.items : order.cartItems,
                        totalAmount: order.totalAmount,
                        deliveryFee: order.deliveryFee,
                        tenant: viewModel.tenant,
                        orderId: order.id,
                        orderNumber: order.orderNumber,
                        onPaymentCompleted: { _, _ in
                            var updated = order
                            updated.status = "confirmed"
                            updated.paymentStatus = "paid"
                            PizzariaRepository.shared.saveOrderSummary(updated)
                            viewModel.refreshOrders()
                            showingActiveOrderPixSheet = false
                            DispatchQueue.main.asyncAfter(deadline: .now() + 0.3) {
                                showingActiveOrderTracking = true
                            }
                        }
                    )
                }
            }
            .fullScreenCover(isPresented: $showingActiveOrderTracking) {
                if let order = viewModel.activeOrder {
                    OrderTrackingView(
                        orderId: order.id,
                        orderNumber: order.orderNumber,
                        tenant: viewModel.tenant,
                        totalAmount: order.totalAmount,
                        deliveryMode: order.isPickup ? .pickup : .delivery,
                        onBackToMenu: {
                            showingActiveOrderTracking = false
                            viewModel.refreshOrders()
                        }
                    )
                }
            }
            .task {
                await viewModel.loadCatalog(for: viewModel.tenant.slug)
                cartViewModel.switchTenant(viewModel.tenant)
                startFlashSaleTimer()
            }
        }
    }

    // MARK: - 1. Barra de Recuperação de Pedido Ativo

    private func activeOrderRecoveryBanner(order: ActiveOrderSummary) -> some View {
        let isPendingPix = order.isPendingPixPayment
        let bannerColor = isPendingPix ? Color.Pizzaria.warning : Color.Pizzaria.success

        return HStack(spacing: 12) {
            ZStack {
                Circle()
                    .fill(bannerColor.opacity(0.2))
                    .frame(width: 40, height: 40)

                Image(systemName: isPendingPix ? "qrcode" : "bicycle")
                    .font(.system(size: 18, weight: .bold))
                    .foregroundStyle(bannerColor)
            }

            VStack(alignment: .leading, spacing: 2) {
                Text(isPendingPix ? "Pagamento Pix Pendente (\(order.orderNumber))" : "Pedido \(order.orderNumber) em Andamento")
                    .font(Font.Pizzaria.bodyBold)
                    .foregroundStyle(Color.Pizzaria.dynamicTextMain)

                Text(isPendingPix ? "Conclua o pagamento via QR Code para enviar à cozinha" : "Acompanhe o preparo e entrega em tempo real")
                    .font(Font.Pizzaria.caption)
                    .foregroundStyle(Color.Pizzaria.dynamicTextSecondary)
                    .lineLimit(1)
            }

            Spacer()

            Button {
                HapticFeedback.impact(style: .medium)
                if isPendingPix {
                    showingActiveOrderPixSheet = true
                } else {
                    showingActiveOrderTracking = true
                }
            } label: {
                Text(isPendingPix ? "📱 Abrir QR Code Pix" : "🛵 Acompanhar Pedido ao Vivo")
                    .font(Font.Pizzaria.badge)
                    .foregroundStyle(Color.white)
                    .padding(.horizontal, 10)
                    .padding(.vertical, 8)
                    .background(
                        Capsule().fill(bannerColor)
                    )
            }
            .buttonStyle(PlainButtonStyle())
        }
        .padding(12)
        .background(
            RoundedRectangle(cornerRadius: PizzaCornerRadius.lg)
                .fill(bannerColor.opacity(0.10))
        )
        .overlay(
            RoundedRectangle(cornerRadius: PizzaCornerRadius.lg)
                .stroke(bannerColor.opacity(0.45), lineWidth: 1.5)
        )
    }

    // MARK: - 2. Seletor Multi-Tenant e Botões Rápidos ("📦 Acompanhar Pedido" & "Minha Conta")

    private var topTenantAndActionsBar: some View {
        VStack(alignment: .leading, spacing: 10) {
            if !viewModel.tenant.isDedicatedApp {
                ScrollView(.horizontal, showsIndicators: false) {
                    HStack(spacing: 8) {
                        ForEach(viewModel.availableTenants) { tenantOption in
                            let isSelected = tenantOption.slug == viewModel.tenant.slug
                            Button {
                                Task {
                                    HapticFeedback.selection()
                                    await viewModel.switchTenant(tenantOption)
                                    cartViewModel.switchTenant(viewModel.tenant)
                                }
                            } label: {
                                HStack(spacing: 5) {
                                    Image(systemName: "storefront.fill")
                                        .font(.system(size: 11))
                                    Text(tenantOption.name)
                                        .font(Font.Pizzaria.caption)
                                        .fontWeight(isSelected ? .bold : .medium)
                                }
                                .foregroundStyle(isSelected ? Color.white : Color.Pizzaria.dynamicTextSecondary)
                                .padding(.horizontal, 12)
                                .padding(.vertical, 7)
                                .background(
                                    Capsule()
                                        .fill(isSelected ? Color.Pizzaria.primary : Color.Pizzaria.dynamicSurfaceCard)
                                )
                                .overlay(
                                    Capsule()
                                        .stroke(isSelected ? Color.clear : Color.Pizzaria.dynamicBorder.opacity(0.4), lineWidth: 1)
                                )
                            }
                            .buttonStyle(PlainButtonStyle())
                        }
                    }
                }
            }

            HStack(spacing: 10) {
                Button {
                    HapticFeedback.selection()
                    showingOrderLookupSheet = true
                } label: {
                    HStack(spacing: 6) {
                        Text("📦 Acompanhar Pedido")
                            .font(Font.Pizzaria.caption)
                            .fontWeight(.bold)
                    }
                    .foregroundStyle(Color.Pizzaria.primary)
                    .frame(maxWidth: .infinity)
                    .padding(.vertical, 9)
                    .background(
                        RoundedRectangle(cornerRadius: PizzaCornerRadius.md)
                            .fill(Color.Pizzaria.primarySubtle)
                    )
                    .overlay(
                        RoundedRectangle(cornerRadius: PizzaCornerRadius.md)
                            .stroke(Color.Pizzaria.primary.opacity(0.3), lineWidth: 1)
                    )
                }
                .buttonStyle(PlainButtonStyle())

                Button {
                    HapticFeedback.selection()
                    showingAccountSheet = true
                } label: {
                    HStack(spacing: 6) {
                        Image(systemName: "person.text.rectangle.fill")
                            .font(.system(size: 12))
                        Text(viewModel.userSession != nil ? "Minha Conta (Ativa)" : "Minha Conta / Entrar")
                            .font(Font.Pizzaria.caption)
                            .fontWeight(.bold)
                    }
                    .foregroundStyle(Color.Pizzaria.dynamicTextMain)
                    .frame(maxWidth: .infinity)
                    .padding(.vertical, 9)
                    .background(
                        RoundedRectangle(cornerRadius: PizzaCornerRadius.md)
                            .fill(Color.Pizzaria.dynamicSurfaceCard)
                    )
                    .overlay(
                        RoundedRectangle(cornerRadius: PizzaCornerRadius.md)
                            .stroke(Color.Pizzaria.dynamicBorder.opacity(0.4), lineWidth: 1)
                    )
                }
                .buttonStyle(PlainButtonStyle())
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

    // MARK: - 3. Header Completo da Pizzaria (Status, Tempo, Taxa, Pedido Mínimo e Regra de Preço)

    private var storeHeaderCard: some View {
        VStack(alignment: .leading, spacing: 12) {
            HStack(spacing: 14) {
                ZStack {
                    Circle()
                        .fill(Color.Pizzaria.primarySubtle)
                        .frame(width: 52, height: 52)

                    Image(systemName: "flame.fill")
                        .font(.system(size: 26))
                        .foregroundStyle(Color.Pizzaria.primary)
                }

                VStack(alignment: .leading, spacing: 4) {
                    HStack(spacing: 6) {
                        Text(viewModel.tenant.name)
                            .font(Font.Pizzaria.h3)
                            .foregroundStyle(Color.Pizzaria.dynamicTextMain)
                            .lineLimit(1)

                        // Badge Aberto / Fechado
                        HStack(spacing: 4) {
                            Circle()
                                .fill(viewModel.tenant.isOpen ? Color.Pizzaria.success : Color.Pizzaria.danger)
                                .frame(width: 6, height: 6)
                            Text(viewModel.tenant.isOpen ? "Aberto" : "Fechado")
                                .font(.system(size: 10, weight: .bold))
                                .foregroundStyle(viewModel.tenant.isOpen ? Color.Pizzaria.success : Color.Pizzaria.danger)
                        }
                        .padding(.horizontal, 7)
                        .padding(.vertical, 2)
                        .background(
                            Capsule()
                                .fill((viewModel.tenant.isOpen ? Color.Pizzaria.success : Color.Pizzaria.danger).opacity(0.14))
                        )
                    }

                    Text(viewModel.tenant.subtitle)
                        .font(Font.Pizzaria.caption)
                        .foregroundStyle(Color.Pizzaria.dynamicTextSecondary)

                    Text(viewModel.tenant.operatingStatusText)
                        .font(.system(size: 11, weight: .medium))
                        .foregroundStyle(viewModel.tenant.isOpen ? Color.Pizzaria.success : Color.Pizzaria.warning)
                }

                Spacer()
            }

            Divider()

            // Indicadores Operacionais: Tempo, Frete, Pedido Mínimo e Regra de Preço
            ScrollView(.horizontal, showsIndicators: false) {
                HStack(spacing: 10) {
                    // Tempo estimado
                    HStack(spacing: 4) {
                        Image(systemName: "clock.fill")
                            .font(.system(size: 11))
                            .foregroundStyle(Color.Pizzaria.primary)
                        Text(viewModel.tenant.estimatedDeliveryTime)
                            .font(Font.Pizzaria.caption)
                            .foregroundStyle(Color.Pizzaria.dynamicTextMain)
                    }
                    .padding(.horizontal, 8)
                    .padding(.vertical, 5)
                    .background(Capsule().fill(Color.Pizzaria.dynamicBackground))

                    // Taxa de Entrega
                    HStack(spacing: 4) {
                        Image(systemName: "bicycle")
                            .font(.system(size: 11))
                            .foregroundStyle(Color.Pizzaria.primary)
                        Text(String(format: "Entrega R$ %.2f", viewModel.tenant.deliveryFee))
                            .font(Font.Pizzaria.caption)
                            .foregroundStyle(Color.Pizzaria.primary)
                    }
                    .padding(.horizontal, 8)
                    .padding(.vertical, 5)
                    .background(Capsule().fill(Color.Pizzaria.primarySubtle))

                    // Pedido Mínimo
                    HStack(spacing: 4) {
                        Image(systemName: "bag.badge.plus")
                            .font(.system(size: 11))
                            .foregroundStyle(Color.Pizzaria.dynamicTextSecondary)
                        Text(String(format: "Mín. R$ %.2f", viewModel.tenant.minimumOrder))
                            .font(Font.Pizzaria.caption)
                            .foregroundStyle(Color.Pizzaria.dynamicTextSecondary)
                    }
                    .padding(.horizontal, 8)
                    .padding(.vertical, 5)
                    .background(Capsule().fill(Color.Pizzaria.dynamicBackground))

                    // Badge Regra de Preço (Maior Sabor vs Média Ponderada)
                    HStack(spacing: 4) {
                        Image(systemName: "scalemass.fill")
                            .font(.system(size: 10))
                        Text("Regra: \(viewModel.tenant.pricingRule.badgeText)")
                            .font(.system(size: 11, weight: .bold))
                    }
                    .foregroundStyle(Color.Pizzaria.info)
                    .padding(.horizontal, 9)
                    .padding(.vertical, 5)
                    .background(Capsule().fill(Color.Pizzaria.info.opacity(0.14)))
                }
            }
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

    // MARK: - 4. Banners de Precificação Dinâmica (FLASH_SALE_IDLE & PEAK_MODULATION)

    private func flashSaleBannerCard(pricing: ActiveDynamicPricingState) -> some View {
        HStack(spacing: 12) {
            ZStack {
                Circle()
                    .fill(Color.white.opacity(0.22))
                    .frame(width: 44, height: 44)
                Image(systemName: "bolt.fill")
                    .font(.system(size: 22, weight: .black))
                    .foregroundStyle(Color.yellow)
            }

            VStack(alignment: .leading, spacing: 3) {
                HStack(spacing: 6) {
                    Text(pricing.title)
                        .font(Font.Pizzaria.bodyBold)
                        .foregroundStyle(Color.white)

                    Text("-\(pricing.discountPercent)% OFF")
                        .font(.system(size: 10, weight: .heavy))
                        .foregroundStyle(Color.Pizzaria.primaryDark)
                        .padding(.horizontal, 6)
                        .padding(.vertical, 2)
                        .background(Capsule().fill(Color.yellow))
                }

                Text(pricing.description)
                    .font(Font.Pizzaria.caption)
                    .foregroundStyle(Color.white.opacity(0.92))
                    .lineLimit(2)
            }

            Spacer()

            // Cronômetro Regressivo MM:SS
            VStack(spacing: 2) {
                Text("EXPIRA EM")
                    .font(.system(size: 8, weight: .heavy))
                    .foregroundStyle(Color.white.opacity(0.85))

                Text(viewModel.formattedFlashSaleCountdown)
                    .font(.system(size: 15, weight: .black, design: .monospaced))
                    .foregroundStyle(Color.white)
                    .padding(.horizontal, 8)
                    .padding(.vertical, 4)
                    .background(
                        RoundedRectangle(cornerRadius: PizzaCornerRadius.sm)
                            .fill(Color.black.opacity(0.28))
                    )
            }
        }
        .padding(14)
        .background(
            LinearGradient(
                colors: [Color(hex: "#D97706"), Color.Pizzaria.primaryFiery],
                startPoint: .leading,
                endPoint: .trailing
            )
        )
        .clipShape(RoundedRectangle(cornerRadius: PizzaCornerRadius.xl))
        .pizzaCardShadow()
    }

    private func peakModulationBannerCard(pricing: ActiveDynamicPricingState) -> some View {
        HStack(alignment: .top, spacing: 12) {
            Image(systemName: "flame.circle.fill")
                .font(.system(size: 26))
                .foregroundStyle(Color.Pizzaria.warning)

            VStack(alignment: .leading, spacing: 4) {
                HStack {
                    Text(pricing.title)
                        .font(Font.Pizzaria.bodyBold)
                        .foregroundStyle(Color.Pizzaria.dynamicTextMain)

                    Spacer()

                    Text(String(format: "+R$ %.2f frete • +%d min", pricing.peakDeliverySurcharge, pricing.addedWaitMinutes))
                        .font(.system(size: 10, weight: .bold))
                        .foregroundStyle(Color.Pizzaria.warning)
                        .padding(.horizontal, 8)
                        .padding(.vertical, 3)
                        .background(Capsule().fill(Color.Pizzaria.warning.opacity(0.16)))
                }

                Text(pricing.description)
                    .font(Font.Pizzaria.caption)
                    .foregroundStyle(Color.Pizzaria.dynamicTextSecondary)
            }
        }
        .padding(14)
        .background(
            RoundedRectangle(cornerRadius: PizzaCornerRadius.xl)
                .fill(Color.Pizzaria.warning.opacity(0.10))
        )
        .overlay(
            RoundedRectangle(cornerRadius: PizzaCornerRadius.xl)
                .stroke(Color.Pizzaria.warning.opacity(0.45), lineWidth: 1)
        )
    }

    // MARK: - 5. Banner do Montador Meio a Meio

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
                        Text("EXPERIÊNCIA INTERATIVA • \(viewModel.tenant.pricingRule.badgeText.uppercased())")
                            .font(Font.Pizzaria.badge)
                    }
                    .foregroundStyle(Color.white.opacity(0.9))

                    Text("Monte sua Pizza Meio a Meio")
                        .font(Font.Pizzaria.h2)
                        .foregroundStyle(Color.white)
                        .lineLimit(2)

                    Text("Escolha até 4 sabores com montador visual 360° e observações por fatia")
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
        .accessibilityIdentifier("builder_hero_banner")
    }

    // MARK: - 6. Carrossel Horizontal de Categorias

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

    // MARK: - 7. Catálogo de Pizzas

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

    // MARK: - Card de Pizza Individual com Badges de Desconto Relâmpago

    private func pizzaItemCard(flavor: ClientPizzaFlavor) -> some View {
        let baseRefPrice = 54.90 + flavor.additionalPrice
        let finalRefPrice = max(flavor.minCostPrice, baseRefPrice - flavor.savingsAmount)

        return VStack(spacing: 0) {
            HStack(alignment: .top, spacing: 14) {
                // Foto de Alta Resolução com Badge de Desconto
                ZStack(alignment: .topLeading) {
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

                    if flavor.isFlashSale && flavor.discountPercent > 0 {
                        Text("⚡ -\(flavor.discountPercent)%")
                            .font(.system(size: 10, weight: .heavy))
                            .foregroundStyle(Color.white)
                            .padding(.horizontal, 6)
                            .padding(.vertical, 3)
                            .background(Capsule().fill(Color.Pizzaria.primaryFiery))
                            .padding(6)
                    }
                }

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

                    if flavor.isFlashSale && flavor.savingsAmount > 0 {
                        Text(String(format: "⚡ Economize R$ %.2f na Oferta Relâmpago", flavor.savingsAmount))
                            .font(.system(size: 10, weight: .bold))
                            .foregroundStyle(Color.Pizzaria.success)
                            .padding(.top, 1)
                    } else if !flavor.ingredients.isEmpty {
                        Text(flavor.ingredients.joined(separator: " • "))
                            .font(.system(size: 11))
                            .foregroundStyle(Color.Pizzaria.textMutedLight)
                            .lineLimit(1)
                            .padding(.top, 2)
                    }

                    HStack(alignment: .lastTextBaseline) {
                        VStack(alignment: .leading, spacing: 1) {
                            if flavor.isFlashSale && flavor.savingsAmount > 0 {
                                Text(String(format: "De R$ %.2f", baseRefPrice))
                                    .font(.system(size: 10))
                                    .strikethrough()
                                    .foregroundStyle(Color.Pizzaria.dynamicTextSecondary)

                                Text(String(format: "R$ %.2f", finalRefPrice))
                                    .font(Font.Pizzaria.h3)
                                    .foregroundStyle(Color.Pizzaria.success)
                            } else {
                                Text("A partir de")
                                    .font(.system(size: 10))
                                    .foregroundStyle(Color.Pizzaria.dynamicTextSecondary)

                                Text(String(format: "R$ %.2f", baseRefPrice))
                                    .font(Font.Pizzaria.h3)
                                    .foregroundStyle(Color.Pizzaria.primary)
                            }
                        }

                        Spacer()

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
                        .accessibilityIdentifier("pizza_item_custom")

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
                .stroke(
                    flavor.isFlashSale ? Color.Pizzaria.primary.opacity(0.6) : Color.Pizzaria.dynamicBorder.opacity(0.3),
                    lineWidth: flavor.isFlashSale ? 1.5 : 1
                )
        )
        .pizzaCardShadow()
    }

    // MARK: - Adição Rápida ao Carrinho

    private func quickAdd(flavor: ClientPizzaFlavor) {
        let size = viewModel.availableSizes.count > 1 ? viewModel.availableSizes[1] : ClientMockData.availableSizes[1]
        let crust = viewModel.availableCrusts.first(where: { $0.isDefault }) ?? ClientMockData.availableCrusts[0]
        let slot = FractionSlot(slotIndex: 0, fractionLabel: "Inteira", flavor: flavor)
        let breakdown = PizzaPricingEngine.calculatePrice(
            size: size,
            crust: crust,
            slots: [slot],
            pricingRule: viewModel.tenant.pricingRule
        )

        let item = ClientCartItem(
            title: "Pizza \(size.name) \(flavor.name)",
            size: size,
            crust: crust,
            fractions: [slot],
            quantity: 1,
            unitPrice: breakdown.finalUnitPrice,
            originalUnitPrice: breakdown.hasFlashSale ? breakdown.originalUnitPrice : nil,
            promotionalSavings: breakdown.promotionalSavings,
            pricingRule: viewModel.tenant.pricingRule,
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
                    Text("\(cartViewModel.itemsCount) \(cartViewModel.itemsCount == 1 ? "item" : "itens") • \(viewModel.tenant.name)")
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

    private func startFlashSaleTimer() {
        Timer.scheduledTimer(withTimeInterval: 1.0, repeats: true) { timer in
            Task { @MainActor in
                if viewModel.flashSaleSecondsRemaining > 0 {
                    viewModel.flashSaleSecondsRemaining -= 1
                    if viewModel.flashSaleSecondsRemaining == 0 {
                        viewModel.expireFlashSale()
                    }
                } else {
                    timer.invalidate()
                }
            }
        }
    }
}

// MARK: - Modal / Sheet "📦 Acompanhar Pedido" (Busca por WhatsApp/Telefone ou Nº do Pedido)
public struct OrderLookupSheet: View {
    @Environment(\.dismiss) private var dismiss
    public var viewModel: MenuViewModel
    public var onOpenOrderPix: (ActiveOrderSummary) -> Void
    public var onOpenOrderTracking: (ActiveOrderSummary) -> Void

    @State private var searchQuery: String = ""
    @State private var results: [ActiveOrderSummary] = []

    public init(
        viewModel: MenuViewModel,
        onOpenOrderPix: @escaping (ActiveOrderSummary) -> Void,
        onOpenOrderTracking: @escaping (ActiveOrderSummary) -> Void
    ) {
        self.viewModel = viewModel
        self.onOpenOrderPix = onOpenOrderPix
        self.onOpenOrderTracking = onOpenOrderTracking
    }

    public var body: some View {
        NavigationStack {
            VStack(alignment: .leading, spacing: 16) {
                Text("Consulte o status do seu pedido em \(viewModel.tenant.name) informando seu WhatsApp/Telefone ou o Nº do Pedido (ex: #1042).")
                    .font(Font.Pizzaria.bodyMedium)
                    .foregroundStyle(Color.Pizzaria.dynamicTextSecondary)

                HStack(spacing: 10) {
                    TextField("Digite WhatsApp ou #Nº do Pedido", text: $searchQuery)
                        .font(Font.Pizzaria.bodyMedium)
                        .padding(12)
                        .background(
                            RoundedRectangle(cornerRadius: PizzaCornerRadius.md)
                                .fill(Color.Pizzaria.dynamicSurfaceCard)
                        )
                        .overlay(
                            RoundedRectangle(cornerRadius: PizzaCornerRadius.md)
                                .stroke(Color.Pizzaria.dynamicBorder, lineWidth: 1)
                        )

                    Button("Buscar") {
                        HapticFeedback.selection()
                        results = viewModel.lookupOrders(query: searchQuery)
                    }
                    .buttonStyle(PizzaPrimaryButtonStyle())
                }

                if results.isEmpty {
                    VStack(spacing: 10) {
                        Spacer()
                        Image(systemName: "magnifyingglass.circle")
                            .font(.system(size: 40))
                            .foregroundStyle(Color.Pizzaria.textMutedLight)
                        Text("Nenhum pedido encontrado para esta busca.")
                            .font(Font.Pizzaria.bodyMedium)
                            .foregroundStyle(Color.Pizzaria.dynamicTextSecondary)
                        Spacer()
                    }
                    .frame(maxWidth: .infinity)
                } else {
                    ScrollView {
                        VStack(spacing: 12) {
                            ForEach(results) { order in
                                VStack(alignment: .leading, spacing: 8) {
                                    HStack {
                                        Text("Pedido \(order.orderNumber)")
                                            .font(Font.Pizzaria.h3)
                                            .foregroundStyle(Color.Pizzaria.dynamicTextMain)
                                        Spacer()
                                        Text(String(format: "R$ %.2f", order.totalAmount))
                                            .font(Font.Pizzaria.bodyBold)
                                            .foregroundStyle(Color.Pizzaria.primary)
                                    }

                                    Text(order.itemsSummary.isEmpty ? "Itens do pedido" : order.itemsSummary)
                                        .font(Font.Pizzaria.caption)
                                        .foregroundStyle(Color.Pizzaria.dynamicTextSecondary)

                                    HStack(spacing: 10) {
                                        if order.isPendingPixPayment {
                                            Button("📱 Abrir QR Code Pix") {
                                                onOpenOrderPix(order)
                                            }
                                            .buttonStyle(PizzaPrimaryButtonStyle())
                                        } else {
                                            Button("🛵 Acompanhar Pedido ao Vivo") {
                                                onOpenOrderTracking(order)
                                            }
                                            .buttonStyle(PizzaPrimaryButtonStyle())
                                        }
                                    }
                                    .padding(.top, 4)
                                }
                                .padding(14)
                                .background(
                                    RoundedRectangle(cornerRadius: PizzaCornerRadius.lg)
                                        .fill(Color.Pizzaria.dynamicSurfaceCard)
                                )
                                .overlay(
                                    RoundedRectangle(cornerRadius: PizzaCornerRadius.lg)
                                        .stroke(Color.Pizzaria.dynamicBorder, lineWidth: 1)
                                )
                            }
                        }
                    }
                }
            }
            .padding(16)
            .background(Color.Pizzaria.dynamicBackground.ignoresSafeArea())
            .navigationTitle("📦 Acompanhar Pedido")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Fechar") {
                        dismiss()
                    }
                }
            }
            .onAppear {
                results = viewModel.lookupOrders(query: "")
            }
        }
    }
}

// MARK: - Modal / Sheet "Minha Conta" (CustomerAccountSheet com Google OAuth PKCE, Meus Dados & Endereço ViaCEP e Histórico de Compras)
public struct CustomerAccountSheet: View {
    @Environment(\.dismiss) private var dismiss
    public var viewModel: MenuViewModel
    public var cartViewModel: CartViewModel
    public var onSelectOrderForPix: (ActiveOrderSummary) -> Void
    public var onSelectOrderForTracking: (ActiveOrderSummary) -> Void
    public var onReorderCompleted: () -> Void

    public enum AccountTab: String, CaseIterable, Identifiable {
        case profileAndAddress = "Meus Dados & Endereço"
        case orderHistory = "Histórico de Compras"

        public var id: String { rawValue }
    }

    @State private var selectedTab: AccountTab = .profileAndAddress
    @State private var profileDraft: CustomerProfile = CustomerProfile()
    @State private var isLookingUpCep: Bool = false
    @State private var saveSuccessMessage: String? = nil

    public init(
        viewModel: MenuViewModel,
        cartViewModel: CartViewModel,
        onSelectOrderForPix: @escaping (ActiveOrderSummary) -> Void = { _ in },
        onSelectOrderForTracking: @escaping (ActiveOrderSummary) -> Void = { _ in },
        onReorderCompleted: @escaping () -> Void = {}
    ) {
        self.viewModel = viewModel
        self.cartViewModel = cartViewModel
        self.onSelectOrderForPix = onSelectOrderForPix
        self.onSelectOrderForTracking = onSelectOrderForTracking
        self.onReorderCompleted = onReorderCompleted
    }

    public var body: some View {
        NavigationStack {
            VStack(spacing: 14) {
                // Card de Autenticação Google OAuth 2.0 (PKCE)
                googleAuthCard
                    .padding(.horizontal, 16)
                    .padding(.top, 8)

                // Seletor de Abas: Aba 1 (Meus Dados & Endereço) | Aba 2 (Histórico de Compras)
                Picker("Seção da Conta", selection: $selectedTab) {
                    ForEach(AccountTab.allCases) { tab in
                        Text(tab.rawValue).tag(tab)
                    }
                }
                .pickerStyle(.segmented)
                .padding(.horizontal, 16)

                if selectedTab == .profileAndAddress {
                    profileAndAddressTab
                } else {
                    orderHistoryTab
                }
            }
            .background(Color.Pizzaria.dynamicBackground.ignoresSafeArea())
            .navigationTitle("Minha Conta • \(viewModel.tenant.name)")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Fechar") {
                        dismiss()
                    }
                }
            }
            .onAppear {
                profileDraft = viewModel.customerProfile
                viewModel.refreshOrders()
            }
        }
    }

    private var googleAuthCard: some View {
        VStack(alignment: .leading, spacing: 10) {
            if let session = viewModel.userSession {
                HStack(spacing: 12) {
                    Image(systemName: "checkmark.seal.fill")
                        .font(.system(size: 24))
                        .foregroundStyle(Color.Pizzaria.success)

                    VStack(alignment: .leading, spacing: 2) {
                        Text(session.name ?? "Cliente Autenticado")
                            .font(Font.Pizzaria.bodyBold)
                            .foregroundStyle(Color.Pizzaria.dynamicTextMain)
                        Text(session.email)
                            .font(Font.Pizzaria.caption)
                            .foregroundStyle(Color.Pizzaria.dynamicTextSecondary)
                    }

                    Spacer()

                    Button("Sair") {
                        Task {
                            await viewModel.signOut()
                        }
                    }
                    .font(Font.Pizzaria.caption)
                    .foregroundStyle(Color.Pizzaria.danger)
                }
            } else {
                HStack {
                    VStack(alignment: .leading, spacing: 3) {
                        Text("Login Rápido Google OAuth 2.0 (PKCE)")
                            .font(Font.Pizzaria.bodyBold)
                            .foregroundStyle(Color.Pizzaria.dynamicTextMain)
                        Text("Sincronize seus dados e histórico em \(viewModel.tenant.name)")
                            .font(Font.Pizzaria.caption)
                            .foregroundStyle(Color.Pizzaria.dynamicTextSecondary)
                    }

                    Spacer()

                    Button {
                        Task {
                            await viewModel.signInWithGoogle()
                            profileDraft = viewModel.customerProfile
                        }
                    } label: {
                        HStack(spacing: 6) {
                            Image(systemName: "globe")
                            Text("Entrar com Google")
                                .font(Font.Pizzaria.caption)
                                .fontWeight(.bold)
                        }
                    }
                    .buttonStyle(PizzaPrimaryButtonStyle())
                }
            }
        }
        .padding(14)
        .background(
            RoundedRectangle(cornerRadius: PizzaCornerRadius.lg)
                .fill(Color.Pizzaria.dynamicSurfaceCard)
        )
        .overlay(
            RoundedRectangle(cornerRadius: PizzaCornerRadius.lg)
                .stroke(Color.Pizzaria.dynamicBorder, lineWidth: 1)
        )
    }

    // Aba 1: Meus Dados & Endereço com Busca Automática ViaCEP e Persistência por Tenant
    private var profileAndAddressTab: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 14) {
                Text("Dados Pessoais")
                    .font(Font.Pizzaria.h3)
                    .foregroundStyle(Color.Pizzaria.dynamicTextMain)

                TextField("Nome Completo", text: $profileDraft.fullName)
                    .padding(12)
                    .background(RoundedRectangle(cornerRadius: PizzaCornerRadius.md).fill(Color.Pizzaria.dynamicSurfaceCard))

                TextField("WhatsApp / Telefone", text: $profileDraft.phone)
                    .keyboardType(.phonePad)
                    .onChange(of: profileDraft.phone) { _, newValue in
                        profileDraft.phone = PaymentValidationUtils.formatPhone(newValue)
                    }
                    .padding(12)
                    .background(RoundedRectangle(cornerRadius: PizzaCornerRadius.md).fill(Color.Pizzaria.dynamicSurfaceCard))

                TextField("E-mail", text: $profileDraft.email)
                    .keyboardType(.emailAddress)
                    .textInputAutocapitalization(.never)
                    .padding(12)
                    .background(RoundedRectangle(cornerRadius: PizzaCornerRadius.md).fill(Color.Pizzaria.dynamicSurfaceCard))

                Divider()

                Text("Endereço de Entrega (ViaCEP)")
                    .font(Font.Pizzaria.h3)
                    .foregroundStyle(Color.Pizzaria.dynamicTextMain)

                HStack(spacing: 8) {
                    TextField("CEP (00000-000)", text: $profileDraft.cep)
                        .keyboardType(.numberPad)
                        .onChange(of: profileDraft.cep) { _, newValue in
                            let formatted = PaymentValidationUtils.formatCep(newValue)
                            profileDraft.cep = formatted
                            if formatted.filter({ $0.isNumber }).count == 8 {
                                triggerViaCepLookup()
                            }
                        }
                        .padding(12)
                        .background(RoundedRectangle(cornerRadius: PizzaCornerRadius.md).fill(Color.Pizzaria.dynamicSurfaceCard))

                    Button {
                        triggerViaCepLookup()
                    } label: {
                        if isLookingUpCep {
                            ProgressView()
                                .tint(Color.white)
                        } else {
                            Text("Buscar CEP")
                        }
                    }
                    .buttonStyle(PizzaPrimaryButtonStyle())
                }

                TextField("Logradouro / Rua", text: $profileDraft.street)
                    .padding(12)
                    .background(RoundedRectangle(cornerRadius: PizzaCornerRadius.md).fill(Color.Pizzaria.dynamicSurfaceCard))

                HStack(spacing: 10) {
                    TextField("Número", text: $profileDraft.number)
                        .padding(12)
                        .background(RoundedRectangle(cornerRadius: PizzaCornerRadius.md).fill(Color.Pizzaria.dynamicSurfaceCard))

                    TextField("Complemento", text: $profileDraft.complement)
                        .padding(12)
                        .background(RoundedRectangle(cornerRadius: PizzaCornerRadius.md).fill(Color.Pizzaria.dynamicSurfaceCard))
                }

                HStack(spacing: 10) {
                    TextField("Bairro", text: $profileDraft.neighborhood)
                        .padding(12)
                        .background(RoundedRectangle(cornerRadius: PizzaCornerRadius.md).fill(Color.Pizzaria.dynamicSurfaceCard))

                    TextField("Cidade", text: $profileDraft.city)
                        .padding(12)
                        .background(RoundedRectangle(cornerRadius: PizzaCornerRadius.md).fill(Color.Pizzaria.dynamicSurfaceCard))

                    TextField("UF", text: $profileDraft.state)
                        .frame(width: 56)
                        .padding(12)
                        .background(RoundedRectangle(cornerRadius: PizzaCornerRadius.md).fill(Color.Pizzaria.dynamicSurfaceCard))
                }

                if let msg = saveSuccessMessage {
                    Text(msg)
                        .font(Font.Pizzaria.caption)
                        .foregroundStyle(Color.Pizzaria.success)
                }

                Button {
                    Task {
                        await viewModel.saveCustomerProfile(profileDraft)
                        cartViewModel.deliveryCep = profileDraft.cep
                        cartViewModel.deliveryAddress = profileDraft.formattedAddress
                        cartViewModel.deliveryComplement = profileDraft.complement
                        saveSuccessMessage = "Dados salvos com sucesso para \(viewModel.tenant.name)!"
                        HapticFeedback.notification(type: .success)
                    }
                } label: {
                    Text("Salvar Dados & Endereço")
                        .frame(maxWidth: .infinity)
                }
                .buttonStyle(PizzaPrimaryButtonStyle())
                .padding(.top, 6)
            }
            .padding(16)
        }
    }

    // Aba 2: Histórico de Compras com botão "Pedir Novamente"
    private var orderHistoryTab: some View {
        ScrollView {
            VStack(spacing: 12) {
                if viewModel.customerOrders.isEmpty {
                    VStack(spacing: 10) {
                        Image(systemName: "clock.arrow.circlepath")
                            .font(.system(size: 38))
                            .foregroundStyle(Color.Pizzaria.textMutedLight)
                        Text("Você ainda não possui pedidos registrados nesta pizzaria.")
                            .font(Font.Pizzaria.bodyMedium)
                            .foregroundStyle(Color.Pizzaria.dynamicTextSecondary)
                            .multilineTextAlignment(.center)
                    }
                    .padding(.vertical, 40)
                } else {
                    ForEach(viewModel.customerOrders) { order in
                        VStack(alignment: .leading, spacing: 10) {
                            HStack {
                                Text("Pedido \(order.orderNumber)")
                                    .font(Font.Pizzaria.h3)
                                    .foregroundStyle(Color.Pizzaria.dynamicTextMain)
                                Spacer()
                                Text(String(format: "R$ %.2f", order.totalAmount))
                                    .font(Font.Pizzaria.bodyBold)
                                    .foregroundStyle(Color.Pizzaria.primary)
                            }

                            Text(order.itemsSummary)
                                .font(Font.Pizzaria.caption)
                                .foregroundStyle(Color.Pizzaria.dynamicTextSecondary)

                            HStack(spacing: 8) {
                                if order.isPendingPixPayment {
                                    Button("Abrir QR Code Pix") {
                                        onSelectOrderForPix(order)
                                    }
                                    .buttonStyle(PizzaSecondaryButtonStyle())
                                } else if order.isActiveOrder {
                                    Button("Rastrear ao Vivo") {
                                        onSelectOrderForTracking(order)
                                    }
                                    .buttonStyle(PizzaSecondaryButtonStyle())
                                }

                                Spacer()

                                Button {
                                    cartViewModel.reorder(from: order)
                                    onReorderCompleted()
                                } label: {
                                    HStack(spacing: 4) {
                                        Image(systemName: "arrow.counterclockwise")
                                        Text("Pedir Novamente")
                                    }
                                }
                                .buttonStyle(PizzaPrimaryButtonStyle())
                            }
                        }
                        .padding(14)
                        .background(
                            RoundedRectangle(cornerRadius: PizzaCornerRadius.lg)
                                .fill(Color.Pizzaria.dynamicSurfaceCard)
                        )
                        .overlay(
                            RoundedRectangle(cornerRadius: PizzaCornerRadius.lg)
                                .stroke(Color.Pizzaria.dynamicBorder, lineWidth: 1)
                        )
                    }
                }
            }
            .padding(16)
        }
    }

    private func triggerViaCepLookup() {
        let clean = profileDraft.cep.filter { $0.isNumber }
        guard clean.count == 8 else { return }
        isLookingUpCep = true
        Task {
            if let address = await PizzariaRepository.shared.fetchAddressByCep(clean) {
                await MainActor.run {
                    profileDraft.street = address.logradouro
                    profileDraft.neighborhood = address.bairro
                    profileDraft.city = address.localidade
                    profileDraft.state = address.uf
                    isLookingUpCep = false
                    HapticFeedback.notification(type: .success)
                }
            } else {
                await MainActor.run {
                    isLookingUpCep = false
                }
            }
        }
    }
}
