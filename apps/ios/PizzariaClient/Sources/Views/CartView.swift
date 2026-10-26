//
//  CartView.swift
//  PizzariaMobile
//
//  Carrinho e Preparação de Checkout Nativo em SwiftUI (Apple HIG)
//  - Particionamento por Tenant (activeTenant), tag de Oferta Relâmpago e aviso de Taxa de Pico
//  - Barra de progresso de Pedido Mínimo com trava de avanço para Checkout
//  - Restrição antifraude no modo Retirada na Loja (.pickup oculta .cashOnDelivery)
//  - Botão nativo de Apple Pay integrado via PassKit (ou opção de Pix / Cartão / Na Entrega)
//

import SwiftUI
#if canImport(PassKit)
import PassKit
#endif

public struct CartView: View {
    @Environment(\.dismiss) private var dismiss
    @Bindable public var viewModel: CartViewModel
    @State private var showingCheckoutSuccess = false
    @State private var showingCheckoutSheet = false
    @State private var showingOrderTracking = false
    @State private var activeOrderId = UUID().uuidString
    @State private var activeOrderNumber = "#1042"
    @State private var trackedDeliveryMode: DeliveryMode = .delivery

    public init(viewModel: CartViewModel = CartViewModel()) {
        self.viewModel = viewModel
    }

    public var body: some View {
        NavigationStack {
            ZStack(alignment: .bottom) {
                Color.Pizzaria.dynamicBackground
                    .ignoresSafeArea()

                if viewModel.items.isEmpty {
                    emptyCartStateView
                } else {
                    ScrollView {
                        VStack(spacing: 18) {
                            // 0. Cabeçalho da Unidade Ativa (Multi-Tenant)
                            tenantContextHeader

                            // 1. Trava de Pedido Mínimo
                            if viewModel.minimumOrderAmount > 0 {
                                minimumOrderProgressBarCard
                            }

                            // 2. Barra de Progresso de Frete Grátis Dinâmico
                            shippingProgressBarCard

                            // 3. Seletor de Modo de Entrega (Delivery vs Retirada na Loja)
                            deliveryModeSelector

                            // Aviso Antifraude no Modo Retirada
                            if let warning = viewModel.pickupPaymentWarning {
                                pickupAntifraudWarningBanner(message: warning)
                            }

                            // 4. Endereço de Entrega (ou Endereço da Loja para Retirada)
                            if viewModel.deliveryMode == .delivery {
                                deliveryAddressCard
                            } else {
                                pickupStoreAddressCard
                            }

                            // 5. Lista de Itens do Pedido com Edição e Tags Promocionais
                            itemsListSection

                            // 6. Cupom de Desconto
                            couponSection

                            // 7. Resumo Financeiro do Pedido
                            orderFinancialSummary

                            // 8. Seleção do Método de Pagamento (filtrado por modo de entrega)
                            paymentMethodSection

                            // Espaço reservado para o botão fixo inferior
                            Spacer()
                                .frame(height: 130)
                        }
                        .padding(.horizontal, 16)
                        .padding(.top, 12)
                        .padding(.bottom, 24)
                    }

                    // 9. Barra Fixa Inferior de Checkout (com trava de pedido mínimo)
                    bottomCheckoutBar
                }
            }
            .navigationTitle("Minha Sacola")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Voltar") {
                        dismiss()
                    }
                    .foregroundStyle(Color.Pizzaria.primary)
                }

                if !viewModel.items.isEmpty {
                    ToolbarItem(placement: .destructiveAction) {
                        Button("Limpar") {
                            withAnimation(.spring()) {
                                viewModel.clearCart()
                            }
                        }
                        .foregroundStyle(Color.Pizzaria.error)
                        .font(Font.Pizzaria.caption)
                    }
                }
            }
            .sheet(isPresented: $showingCheckoutSheet) {
                CheckoutView(
                    cartItems: viewModel.items,
                    totalAmount: viewModel.total,
                    deliveryFee: viewModel.deliveryFee,
                    discountAmount: viewModel.discountAmount,
                    tenant: viewModel.activeTenant,
                    orderId: activeOrderId,
                    orderNumber: activeOrderNumber,
                    initialDeliveryMode: viewModel.deliveryMode,
                    initialPaymentMethod: viewModel.selectedPaymentMethod,
                    onPaymentCompleted: { paidId, paidNum in
                        activeOrderId = paidId
                        activeOrderNumber = paidNum
                        trackedDeliveryMode = viewModel.deliveryMode
                        viewModel.clearCart()
                        showingCheckoutSheet = false
                        DispatchQueue.main.asyncAfter(deadline: .now() + 0.3) {
                            showingOrderTracking = true
                        }
                    }
                )
            }
            .fullScreenCover(isPresented: $showingOrderTracking) {
                OrderTrackingView(
                    orderId: activeOrderId,
                    orderNumber: activeOrderNumber,
                    tenant: viewModel.activeTenant,
                    totalAmount: viewModel.total,
                    deliveryMode: trackedDeliveryMode,
                    onBackToMenu: {
                        showingOrderTracking = false
                        dismiss()
                    }
                )
            }
            .sheet(isPresented: $showingCheckoutSuccess) {
                orderSuccessSheet
            }
        }
    }

    // MARK: - 0. Cabeçalho da Unidade Ativa

    private var tenantContextHeader: some View {
        HStack(spacing: 10) {
            Image(systemName: "storefront.fill")
                .font(.system(size: 16, weight: .bold))
                .foregroundStyle(Color.Pizzaria.primary)

            VStack(alignment: .leading, spacing: 2) {
                Text(viewModel.activeTenant.name)
                    .font(Font.Pizzaria.bodyBold)
                    .foregroundStyle(Color.Pizzaria.dynamicTextMain)

                Text("Regra: \(viewModel.activeTenant.pricingRule.displayName) • Pedido mín. \(String(format: "R$ %.2f", viewModel.minimumOrderAmount))")
                    .font(.system(size: 11))
                    .foregroundStyle(Color.Pizzaria.dynamicTextSecondary)
            }

            Spacer()

            Text(viewModel.activeTenant.pricingRule.badgeTitle)
                .font(.system(size: 10, weight: .bold))
                .foregroundStyle(Color.Pizzaria.primary)
                .padding(.horizontal, 8)
                .padding(.vertical, 4)
                .background(Capsule().fill(Color.Pizzaria.primarySubtle))
        }
        .padding(12)
        .background(
            RoundedRectangle(cornerRadius: PizzaCornerRadius.lg)
                .fill(Color.Pizzaria.dynamicSurfaceCard)
        )
        .overlay(
            RoundedRectangle(cornerRadius: PizzaCornerRadius.lg)
                .stroke(Color.Pizzaria.dynamicBorder.opacity(0.3), lineWidth: 1)
        )
    }

    // MARK: - 1. Barra de Progresso do Pedido Mínimo

    private var minimumOrderProgressBarCard: some View {
        let isBelow = viewModel.isBelowMinimumOrder

        return VStack(alignment: .leading, spacing: 8) {
            HStack(spacing: 8) {
                Image(systemName: isBelow ? "lock.fill" : "lock.open.fill")
                    .font(.system(size: 15, weight: .bold))
                    .foregroundStyle(isBelow ? Color.Pizzaria.warning : Color.Pizzaria.success)

                if isBelow {
                    Text(String(format: "Faltam R$ %.2f para atingir o pedido mínimo (R$ %.2f)", viewModel.remainingForMinimumOrder, viewModel.minimumOrderAmount))
                        .font(Font.Pizzaria.caption)
                        .fontWeight(.semibold)
                        .foregroundStyle(Color.Pizzaria.dynamicTextMain)
                } else {
                    Text(String(format: "Pedido mínimo de R$ %.2f atingido!", viewModel.minimumOrderAmount))
                        .font(Font.Pizzaria.caption)
                        .fontWeight(.bold)
                        .foregroundStyle(Color.Pizzaria.success)
                }

                Spacer()
            }

            GeometryReader { geo in
                let progress = viewModel.minimumOrderProgress
                ZStack(alignment: .leading) {
                    Capsule()
                        .fill(Color.Pizzaria.borderLight)
                        .frame(height: 6)

                    Capsule()
                        .fill(isBelow ? Color.Pizzaria.warning : Color.Pizzaria.success)
                        .frame(width: geo.size.width * CGFloat(progress), height: 6)
                        .animation(.spring(response: 0.4, dampingFraction: 0.75), value: progress)
                }
            }
            .frame(height: 6)
        }
        .padding(14)
        .background(
            RoundedRectangle(cornerRadius: PizzaCornerRadius.xl)
                .fill(isBelow ? Color.Pizzaria.warning.opacity(0.1) : Color.Pizzaria.dynamicSurfaceCard)
        )
        .overlay(
            RoundedRectangle(cornerRadius: PizzaCornerRadius.xl)
                .stroke(isBelow ? Color.Pizzaria.warning.opacity(0.45) : Color.Pizzaria.dynamicBorder.opacity(0.3), lineWidth: 1)
        )
    }

    // MARK: - 2. Barra Dinâmica de Frete Grátis e Alta Demanda

    private var shippingProgressBarCard: some View {
        VStack(alignment: .leading, spacing: 8) {
            HStack(spacing: 8) {
                Image(systemName: viewModel.isFreeShippingEligible ? "checkmark.seal.fill" : "shippingbox.fill")
                    .font(.system(size: 16))
                    .foregroundStyle(viewModel.isFreeShippingEligible ? Color.Pizzaria.success : Color.Pizzaria.primary)

                if viewModel.deliveryMode == .pickup {
                    Text("Retirada na loja isenta de taxa de entrega!")
                        .font(Font.Pizzaria.bodyBold)
                        .foregroundStyle(Color.Pizzaria.dynamicTextMain)
                } else if viewModel.isFreeShippingEligible {
                    Text("🎉 Parabéns! Você ganhou Frete Base Grátis!")
                        .font(Font.Pizzaria.bodyBold)
                        .foregroundStyle(Color.Pizzaria.success)
                } else {
                    HStack(spacing: 3) {
                        Text("Adicione mais")
                            .font(Font.Pizzaria.caption)
                            .foregroundStyle(Color.Pizzaria.dynamicTextSecondary)

                        Text(String(format: "R$ %.2f", viewModel.remainingForFreeShipping))
                            .font(Font.Pizzaria.caption)
                            .fontWeight(.bold)
                            .foregroundStyle(Color.Pizzaria.primary)

                        Text("para Frete Grátis")
                            .font(Font.Pizzaria.caption)
                            .foregroundStyle(Color.Pizzaria.dynamicTextSecondary)
                    }
                }

                Spacer()
            }

            if viewModel.deliveryMode == .delivery {
                GeometryReader { geo in
                    let progress = min(1.0, max(0.0, viewModel.subtotal / viewModel.freeShippingThreshold))
                    ZStack(alignment: .leading) {
                        Capsule()
                            .fill(Color.Pizzaria.borderLight)
                            .frame(height: 6)

                        Capsule()
                            .fill(
                                LinearGradient(
                                    colors: [Color.Pizzaria.primary, Color.Pizzaria.primaryLight],
                                    startPoint: .leading,
                                    endPoint: .trailing
                                )
                            )
                            .frame(width: geo.size.width * CGFloat(progress), height: 6)
                            .animation(.spring(response: 0.4, dampingFraction: 0.75), value: progress)
                    }
                }
                .frame(height: 6)

                if viewModel.peakSurcharge > 0 {
                    HStack(spacing: 6) {
                        Image(systemName: "flame.fill")
                            .font(.system(size: 11))
                            .foregroundStyle(Color.Pizzaria.warning)
                        Text(String(format: "Horário de alta demanda: taxa operacional de pico +R$ %.2f", viewModel.peakSurcharge))
                            .font(.system(size: 11, weight: .medium))
                            .foregroundStyle(Color.Pizzaria.warning)
                    }
                    .padding(.top, 2)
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
                .stroke(Color.Pizzaria.dynamicBorder.opacity(0.3), lineWidth: 1)
        )
        .pizzaCardShadow()
    }

    // MARK: - 3. Seletor de Modo de Entrega

    private var deliveryModeSelector: some View {
        HStack(spacing: 8) {
            ForEach(DeliveryMode.allCases) { mode in
                let isSelected = mode == viewModel.deliveryMode
                Button {
                    withAnimation(.spring(response: 0.35, dampingFraction: 0.7)) {
                        viewModel.setDeliveryMode(mode)
                        HapticFeedback.selection()
                    }
                } label: {
                    HStack(spacing: 6) {
                        Image(systemName: mode.iconName)
                            .font(.system(size: 14, weight: .semibold))

                        Text(mode.shortTitle)
                            .font(Font.Pizzaria.bodyBold)
                    }
                    .frame(maxWidth: .infinity)
                    .padding(.vertical, 12)
                    .foregroundStyle(isSelected ? Color.white : Color.Pizzaria.dynamicTextMain)
                    .background(
                        RoundedRectangle(cornerRadius: PizzaCornerRadius.lg)
                            .fill(isSelected ? Color.Pizzaria.primary : Color.Pizzaria.dynamicSurfaceCard)
                    )
                    .overlay(
                        RoundedRectangle(cornerRadius: PizzaCornerRadius.lg)
                            .stroke(isSelected ? Color.clear : Color.Pizzaria.dynamicBorder.opacity(0.3), lineWidth: 1)
                    )
                }
                .buttonStyle(PlainButtonStyle())
            }
        }
    }

    private func pickupAntifraudWarningBanner(message: String) -> some View {
        HStack(spacing: 10) {
            Image(systemName: "shield.lefthalf.filled")
                .font(.system(size: 16))
                .foregroundStyle(Color.Pizzaria.warning)

            Text(message)
                .font(.system(size: 11, weight: .medium))
                .foregroundStyle(Color.Pizzaria.dynamicTextMain)

            Spacer()
        }
        .padding(12)
        .background(
            RoundedRectangle(cornerRadius: PizzaCornerRadius.md)
                .fill(Color.Pizzaria.warning.opacity(0.12))
        )
        .overlay(
            RoundedRectangle(cornerRadius: PizzaCornerRadius.md)
                .stroke(Color.Pizzaria.warning.opacity(0.45), lineWidth: 1)
        )
    }

    // MARK: - 4. Endereço de Entrega / Retirada

    private var deliveryAddressCard: some View {
        HStack(spacing: 12) {
            Image(systemName: "mappin.and.ellipse")
                .font(.system(size: 20))
                .foregroundStyle(Color.Pizzaria.primary)

            VStack(alignment: .leading, spacing: 2) {
                Text("Entregar em:")
                    .font(Font.Pizzaria.badge)
                    .foregroundStyle(Color.Pizzaria.dynamicTextSecondary)

                Text(viewModel.deliveryAddress)
                    .font(Font.Pizzaria.bodyBold)
                    .foregroundStyle(Color.Pizzaria.dynamicTextMain)
                    .lineLimit(1)

                Text("CEP \(viewModel.deliveryCep) • \(viewModel.deliveryComplement)")
                    .font(Font.Pizzaria.caption)
                    .foregroundStyle(Color.Pizzaria.dynamicTextSecondary)
            }

            Spacer()

            Button("Editar no Checkout") {
                HapticFeedback.selection()
                if viewModel.canProceedToCheckout {
                    triggerCheckout()
                }
            }
            .font(Font.Pizzaria.caption)
            .foregroundStyle(Color.Pizzaria.primary)
        }
        .padding(14)
        .background(
            RoundedRectangle(cornerRadius: PizzaCornerRadius.xl)
                .fill(Color.Pizzaria.dynamicSurfaceCard)
        )
        .overlay(
            RoundedRectangle(cornerRadius: PizzaCornerRadius.xl)
                .stroke(Color.Pizzaria.dynamicBorder.opacity(0.3), lineWidth: 1)
        )
    }

    private var pickupStoreAddressCard: some View {
        HStack(spacing: 12) {
            Image(systemName: "bag.fill")
                .font(.system(size: 20))
                .foregroundStyle(Color.Pizzaria.success)

            VStack(alignment: .leading, spacing: 2) {
                Text("Retirar no balcão da unidade:")
                    .font(Font.Pizzaria.badge)
                    .foregroundStyle(Color.Pizzaria.dynamicTextSecondary)

                Text(viewModel.activeTenant.name)
                    .font(Font.Pizzaria.bodyBold)
                    .foregroundStyle(Color.Pizzaria.dynamicTextMain)

                Text(viewModel.activeTenant.address)
                    .font(Font.Pizzaria.caption)
                    .foregroundStyle(Color.Pizzaria.dynamicTextSecondary)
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
                .stroke(Color.Pizzaria.success.opacity(0.35), lineWidth: 1)
        )
    }

    // MARK: - 5. Lista de Itens do Pedido

    private var itemsListSection: some View {
        VStack(alignment: .leading, spacing: 12) {
            HStack {
                Text("Itens Selecionados (\(viewModel.itemsCount))")
                    .font(Font.Pizzaria.h3)
                    .foregroundStyle(Color.Pizzaria.dynamicTextMain)

                Spacer()
            }

            ForEach(viewModel.items) { item in
                cartItemRow(item: item)
            }
        }
    }

    private func cartItemRow(item: ClientCartItem) -> some View {
        VStack(alignment: .leading, spacing: 10) {
            HStack(alignment: .top, spacing: 12) {
                // Imagem
                AsyncImage(url: URL(string: item.imageUrl)) { phase in
                    if let image = phase.image {
                        image.resizable().scaledToFill()
                    } else {
                        Rectangle().fill(Color.Pizzaria.primarySubtle)
                    }
                }
                .frame(width: 70, height: 70)
                .clipShape(RoundedRectangle(cornerRadius: PizzaCornerRadius.md))

                // Detalhes
                VStack(alignment: .leading, spacing: 3) {
                    HStack(spacing: 6) {
                        Text(item.title)
                            .font(Font.Pizzaria.bodyBold)
                            .foregroundStyle(Color.Pizzaria.dynamicTextMain)
                            .lineLimit(1)

                        if item.hasFlashSale {
                            Text("⚡ Oferta Relâmpago")
                                .font(.system(size: 9, weight: .bold))
                                .foregroundStyle(Color.white)
                                .padding(.horizontal, 6)
                                .padding(.vertical, 2)
                                .background(Capsule().fill(Color.Pizzaria.warning))
                        }
                    }

                    // Frações e Sabores
                    Text(item.flavorsSummary)
                        .font(Font.Pizzaria.caption)
                        .foregroundStyle(Color.Pizzaria.dynamicTextSecondary)
                        .lineLimit(2)

                    // Borda
                    HStack(spacing: 4) {
                        Image(systemName: "circle.circle")
                            .font(.system(size: 10))
                        Text(item.crust.name)
                            .font(.system(size: 11))
                    }
                    .foregroundStyle(Color.Pizzaria.primary)

                    // Observações por fração e gerais
                    if !item.observationsSummary.isEmpty {
                        Text("Obs: \(item.observationsSummary)")
                            .font(.system(size: 11))
                            .foregroundStyle(Color.Pizzaria.textMutedLight)
                            .italic()
                            .lineLimit(2)
                    }
                }

                Spacer()

                // Botão de Excluir
                Button {
                    withAnimation(.spring()) {
                        viewModel.removeItem(id: item.id)
                    }
                } label: {
                    Image(systemName: "trash")
                        .font(.system(size: 14))
                        .foregroundStyle(Color.Pizzaria.textMutedLight)
                }
            }

            Divider()

            // Preço e Controle de Quantidade
            HStack {
                VStack(alignment: .leading, spacing: 1) {
                    HStack(spacing: 6) {
                        Text(String(format: "R$ %.2f", item.subtotal))
                            .font(Font.Pizzaria.h3)
                            .foregroundStyle(Color.Pizzaria.primary)

                        if let origSub = item.originalSubtotal, origSub > item.subtotal {
                            Text(String(format: "R$ %.2f", origSub))
                                .font(.system(size: 11))
                                .strikethrough()
                                .foregroundStyle(Color.Pizzaria.textMutedLight)
                        }
                    }

                    Text(
                        item.pricingRule == .weightedAverage
                            ? "(Cobrado pela média ponderada dos sabores)"
                            : "(Cobrado pelo sabor de maior valor)"
                    )
                    .font(.system(size: 9))
                    .foregroundStyle(Color.Pizzaria.dynamicTextSecondary)
                }

                Spacer()

                // Stepper compacto
                HStack(spacing: 10) {
                    Button {
                        viewModel.decrementQuantity(for: item.id)
                    } label: {
                        Image(systemName: item.quantity == 1 ? "trash" : "minus")
                            .font(.system(size: 12, weight: .bold))
                            .foregroundStyle(Color.Pizzaria.primary)
                            .frame(width: 28, height: 28)
                            .background(Circle().fill(Color.Pizzaria.primarySubtle))
                    }

                    Text("\(item.quantity)")
                        .font(Font.Pizzaria.bodyBold)
                        .foregroundStyle(Color.Pizzaria.dynamicTextMain)
                        .frame(minWidth: 16)

                    Button {
                        viewModel.incrementQuantity(for: item.id)
                    } label: {
                        Image(systemName: "plus")
                            .font(.system(size: 12, weight: .bold))
                            .foregroundStyle(Color.Pizzaria.primary)
                            .frame(width: 28, height: 28)
                            .background(Circle().fill(Color.Pizzaria.primarySubtle))
                    }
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
                .stroke(Color.Pizzaria.dynamicBorder.opacity(0.3), lineWidth: 1)
        )
        .pizzaCardShadow()
    }

    // MARK: - 6. Seção de Cupons

    private var couponSection: some View {
        VStack(alignment: .leading, spacing: 8) {
            Text("Cupom de Desconto")
                .font(Font.Pizzaria.caption)
                .foregroundStyle(Color.Pizzaria.dynamicTextSecondary)

            if let applied = viewModel.appliedCoupon {
                HStack {
                    HStack(spacing: 6) {
                        Image(systemName: "tag.fill")
                            .foregroundStyle(Color.Pizzaria.success)
                        Text(applied)
                            .font(Font.Pizzaria.bodyBold)
                            .foregroundStyle(Color.Pizzaria.success)
                        Text("(\(Int(viewModel.couponDiscountPercent))% OFF)")
                            .font(Font.Pizzaria.caption)
                            .foregroundStyle(Color.Pizzaria.success)
                    }

                    Spacer()

                    Button("Remover") {
                        withAnimation {
                            viewModel.removeCoupon()
                        }
                    }
                    .font(Font.Pizzaria.caption)
                    .foregroundStyle(Color.Pizzaria.error)
                }
                .padding(12)
                .background(
                    RoundedRectangle(cornerRadius: PizzaCornerRadius.md)
                        .fill(Color.Pizzaria.OrderStatus.deliveredBgLight)
                )
            } else {
                HStack(spacing: 8) {
                    TextField("PIZZA10, PRIMEIRACOMPRA, FRETEGRATIS ou CHEF20", text: $viewModel.couponCode)
                        .font(Font.Pizzaria.bodyMedium)
                        .textInputAutocapitalization(.characters)
                        .padding(10)
                        .background(
                            RoundedRectangle(cornerRadius: PizzaCornerRadius.md)
                                .fill(Color.Pizzaria.dynamicSurfaceCard)
                        )
                        .overlay(
                            RoundedRectangle(cornerRadius: PizzaCornerRadius.md)
                                .stroke(Color.Pizzaria.dynamicBorder.opacity(0.3), lineWidth: 1)
                        )

                    Button("Aplicar") {
                        withAnimation {
                            viewModel.applyCoupon()
                        }
                    }
                    .buttonStyle(PizzaPrimaryButtonStyle())
                }

                if let err = viewModel.errorMessage {
                    Text(err)
                        .font(.system(size: 11))
                        .foregroundStyle(Color.Pizzaria.error)
                }
            }
        }
    }

    // MARK: - 7. Resumo Financeiro

    private var orderFinancialSummary: some View {
        VStack(spacing: 8) {
            HStack {
                Text("Subtotal")
                    .foregroundStyle(Color.Pizzaria.dynamicTextSecondary)
                Spacer()
                Text(String(format: "R$ %.2f", viewModel.subtotal))
                    .foregroundStyle(Color.Pizzaria.dynamicTextMain)
            }
            .font(Font.Pizzaria.bodyMedium)

            if viewModel.flashSaleSavingsTotal > 0 {
                HStack {
                    Text("Economia Oferta Relâmpago ⚡")
                        .foregroundStyle(Color.Pizzaria.success)
                    Spacer()
                    Text(String(format: "- R$ %.2f", viewModel.flashSaleSavingsTotal))
                        .foregroundStyle(Color.Pizzaria.success)
                }
                .font(Font.Pizzaria.bodyMedium)
            }

            if viewModel.discountAmount > 0 {
                HStack {
                    Text("Desconto do Cupom")
                        .foregroundStyle(Color.Pizzaria.success)
                    Spacer()
                    Text(String(format: "- R$ %.2f", viewModel.discountAmount))
                        .foregroundStyle(Color.Pizzaria.success)
                }
                .font(Font.Pizzaria.bodyMedium)
            }

            HStack {
                Text(viewModel.deliveryMode == .pickup ? "Retirada na Loja" : "Taxa de Entrega")
                    .foregroundStyle(Color.Pizzaria.dynamicTextSecondary)
                Spacer()
                if viewModel.deliveryFee == 0 {
                    Text("GRÁTIS")
                        .font(Font.Pizzaria.bodyBold)
                        .foregroundStyle(Color.Pizzaria.success)
                } else {
                    Text(String(format: "R$ %.2f", viewModel.deliveryFee))
                        .foregroundStyle(Color.Pizzaria.dynamicTextMain)
                }
            }
            .font(Font.Pizzaria.bodyMedium)

            Divider()
                .padding(.vertical, 4)

            HStack {
                Text("Total a Pagar")
                    .font(Font.Pizzaria.h3)
                    .foregroundStyle(Color.Pizzaria.dynamicTextMain)

                Spacer()

                Text(String(format: "R$ %.2f", viewModel.total))
                    .font(Font.Pizzaria.h1)
                    .foregroundStyle(Color.Pizzaria.primary)
            }
        }
        .padding(14)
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

    // MARK: - 8. Seleção de Método de Pagamento

    private var paymentMethodSection: some View {
        VStack(alignment: .leading, spacing: 10) {
            HStack {
                Text("Forma de Pagamento")
                    .font(Font.Pizzaria.h3)
                    .foregroundStyle(Color.Pizzaria.dynamicTextMain)

                Spacer()

                if viewModel.deliveryMode == .pickup {
                    Text("Somente Online (Retirada)")
                        .font(.system(size: 10, weight: .bold))
                        .foregroundStyle(Color.Pizzaria.warning)
                        .padding(.horizontal, 8)
                        .padding(.vertical, 3)
                        .background(Capsule().fill(Color.Pizzaria.warning.opacity(0.15)))
                }
            }

            VStack(spacing: 8) {
                ForEach(viewModel.allowedPaymentMethods) { method in
                    let isSelected = method == viewModel.selectedPaymentMethod
                    Button {
                        withAnimation(.spring()) {
                            viewModel.selectedPaymentMethod = method
                            HapticFeedback.selection()
                        }
                    } label: {
                        HStack(spacing: 12) {
                            ZStack {
                                Circle()
                                    .fill(isSelected ? Color.Pizzaria.primarySubtle : Color.Pizzaria.surfaceLightSubtle)
                                    .frame(width: 38, height: 38)

                                Image(systemName: method.iconName)
                                    .font(.system(size: 16, weight: .bold))
                                    .foregroundStyle(isSelected ? Color.Pizzaria.primary : Color.Pizzaria.dynamicTextSecondary)
                            }

                            VStack(alignment: .leading, spacing: 2) {
                                Text(method.displayName)
                                    .font(Font.Pizzaria.bodyBold)
                                    .foregroundStyle(Color.Pizzaria.dynamicTextMain)

                                Text(method.subtitle)
                                    .font(Font.Pizzaria.caption)
                                    .foregroundStyle(Color.Pizzaria.dynamicTextSecondary)
                            }

                            Spacer()

                            Image(systemName: isSelected ? "checkmark.circle.fill" : "circle")
                                .font(.system(size: 18))
                                .foregroundStyle(isSelected ? Color.Pizzaria.primary : Color.Pizzaria.dynamicBorder)
                        }
                        .padding(12)
                        .background(
                            RoundedRectangle(cornerRadius: PizzaCornerRadius.lg)
                                .fill(isSelected ? Color.Pizzaria.primarySubtle.opacity(0.3) : Color.Pizzaria.dynamicSurfaceCard)
                        )
                        .overlay(
                            RoundedRectangle(cornerRadius: PizzaCornerRadius.lg)
                                .stroke(isSelected ? Color.Pizzaria.primary : Color.Pizzaria.dynamicBorder.opacity(0.25), lineWidth: 1)
                        )
                    }
                    .buttonStyle(PlainButtonStyle())
                }
            }
        }
    }

    // MARK: - 9. Barra Fixa Inferior com Trava de Pedido Mínimo e Apple Pay Nativo

    private var bottomCheckoutBar: some View {
        VStack(spacing: 8) {
            Divider()

            VStack(spacing: 10) {
                if viewModel.isBelowMinimumOrder {
                    Button {} label: {
                        HStack(spacing: 8) {
                            Image(systemName: "lock.fill")
                                .font(.system(size: 15, weight: .bold))
                            Text(String(format: "Faltam R$ %.2f para o pedido mínimo", viewModel.remainingForMinimumOrder))
                                .font(Font.Pizzaria.bodyBold)
                        }
                        .frame(maxWidth: .infinity)
                        .padding(.vertical, 16)
                    }
                    .buttonStyle(PizzaPrimaryButtonStyle())
                    .disabled(true)
                } else if viewModel.selectedPaymentMethod == .applePay {
                    // Botão Nativo de Apple Pay via PassKit
                    ApplePayButton(type: .buy, style: .automatic) {
                        triggerCheckout()
                    }
                    .frame(height: 52)
                    .clipShape(RoundedRectangle(cornerRadius: 14))
                    .shadow(color: Color.black.opacity(0.15), radius: 6, y: 3)
                } else {
                    // Botão Padrão para Pix, Cartão ou Pagamento na Entrega
                    Button {
                        triggerCheckout()
                    } label: {
                        HStack(spacing: 8) {
                            if viewModel.isProcessingPayment {
                                ProgressView()
                                    .tint(Color.white)
                            } else {
                                Image(systemName: viewModel.selectedPaymentMethod.iconName)
                                    .font(.system(size: 16, weight: .bold))
                                Text(
                                    viewModel.selectedPaymentMethod == .pix
                                        ? "Avançar com Pix • "
                                        : viewModel.selectedPaymentMethod == .cashOnDelivery
                                            ? "Finalizar Pedido • "
                                            : "Ir para Pagamento • "
                                )
                                .font(Font.Pizzaria.bodyBold)
                                Text(String(format: "R$ %.2f", viewModel.total))
                                    .font(Font.Pizzaria.bodyBold)
                            }
                        }
                        .frame(maxWidth: .infinity)
                        .padding(.vertical, 16)
                    }
                    .buttonStyle(PizzaPrimaryButtonStyle())
                    .disabled(viewModel.isProcessingPayment || !viewModel.canProceedToCheckout)
                }
            }
            .padding(.horizontal, 16)
            .padding(.bottom, 10)
        }
        .background(
            Color.Pizzaria.dynamicSurface
                .ignoresSafeArea(edges: .bottom)
        )
        .pizzaBottomSheetShadow()
    }

    private func triggerCheckout() {
        guard viewModel.canProceedToCheckout else { return }
        activeOrderId = UUID().uuidString
        activeOrderNumber = "#\(Int.random(in: 1000...9999))"
        showingCheckoutSheet = true
    }

    // MARK: - Estado de Carrinho Vazio

    private var emptyCartStateView: some View {
        VStack(spacing: 18) {
            Spacer()

            ZStack {
                Circle()
                    .fill(Color.Pizzaria.primarySubtle)
                    .frame(width: 100, height: 100)

                Image(systemName: "bag.badge.minus")
                    .font(.system(size: 44))
                    .foregroundStyle(Color.Pizzaria.primary)
            }

            Text("Sua sacola está vazia")
                .font(Font.Pizzaria.h2)
                .foregroundStyle(Color.Pizzaria.dynamicTextMain)

            Text("Explore nosso cardápio de pizzas artesanais em \(viewModel.activeTenant.name) e monte combinações deliciosas.")
                .font(Font.Pizzaria.bodyMedium)
                .foregroundStyle(Color.Pizzaria.dynamicTextSecondary)
                .multilineTextAlignment(.center)
                .padding(.horizontal, 32)

            Button("Explorar Cardápio") {
                dismiss()
            }
            .buttonStyle(PizzaPrimaryButtonStyle())
            .padding(.top, 8)

            Spacer()
        }
    }

    // MARK: - Sheet de Sucesso do Pedido

    private var orderSuccessSheet: some View {
        VStack(spacing: 20) {
            Spacer()

            ZStack {
                Circle()
                    .fill(Color.Pizzaria.OrderStatus.deliveredBgLight)
                    .frame(width: 90, height: 90)

                Image(systemName: "checkmark.circle.fill")
                    .font(.system(size: 54))
                    .foregroundStyle(Color.Pizzaria.success)
            }

            VStack(spacing: 6) {
                Text("Pedido Confirmado!")
                    .font(Font.Pizzaria.h1)
                    .foregroundStyle(Color.Pizzaria.dynamicTextMain)

                if let orderNum = viewModel.lastCompletedOrderNumber {
                    Text("Número do Pedido: \(orderNum)")
                        .font(Font.Pizzaria.bodyBold)
                        .foregroundStyle(Color.Pizzaria.primary)
                }

                Text("Já enviamos para a nossa cozinha e a massa já está sendo aberta!")
                    .font(Font.Pizzaria.bodyMedium)
                    .foregroundStyle(Color.Pizzaria.dynamicTextSecondary)
                    .multilineTextAlignment(.center)
                    .padding(.horizontal, 24)
            }

            Button("Concluir e Voltar") {
                showingCheckoutSuccess = false
                dismiss()
            }
            .buttonStyle(PizzaPrimaryButtonStyle())
            .padding(.top, 12)

            Spacer()
        }
        .padding(24)
    }
}
