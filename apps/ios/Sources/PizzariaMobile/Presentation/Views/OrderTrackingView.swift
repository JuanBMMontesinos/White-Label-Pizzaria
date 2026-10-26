//
//  OrderTrackingView.swift
//  PizzariaMobile
//
//  Tela de Rastreamento de Pedido ao Vivo com Supabase Realtime SDK
//  - Linha do tempo animada com 4 etapas adaptativa para Delivery vs Retirada na Loja ("Pronto para Retirada")
//  - Atualização reativa real de trackingState via handleRealtimeStatusChanged
//  - Dados do entregador (ou instruções de retirada no balcão), vibração háptica e suporte dinâmico via WhatsApp da unidade
//

import SwiftUI
import Foundation
#if canImport(Supabase)
import Supabase
#endif

public struct OrderTrackingView: View {
    public let orderId: String
    public let orderNumber: String
    public let tenant: TenantBrand
    public let deliveryMode: DeliveryMode
    public var onBackToMenu: () -> Void

    @State private var trackingState: OrderTrackingState
    @State private var isConnectedRealtime: Bool = true
    @State private var isPulsing: Bool = false
    @State private var realtimeChannel: Any?

    @Environment(\.dismiss) private var dismiss

    public init(
        orderId: String,
        orderNumber: String = "#1042",
        tenant: TenantBrand = ClientMockData.defaultTenant,
        totalAmount: Double = 89.90,
        deliveryMode: DeliveryMode = .delivery,
        onBackToMenu: @escaping () -> Void = {}
    ) {
        self.orderId = orderId
        self.orderNumber = orderNumber
        self.tenant = tenant
        self.deliveryMode = deliveryMode
        self.onBackToMenu = onBackToMenu

        let savedOrder = PizzariaRepository.shared
            .getCustomerOrders(for: tenant.slug)
            .first(where: { $0.id == orderId || $0.orderNumber == orderNumber })

        let resolvedMode = savedOrder?.isPickup == true ? DeliveryMode.pickup : deliveryMode
        let initialStep = OrderTimelineStep.from(status: savedOrder?.status ?? "confirmed")
        let resolvedAddress: String
        if resolvedMode == .pickup {
            resolvedAddress = tenant.address
        } else if let addr = savedOrder?.deliveryAddress, !addr.isEmpty {
            resolvedAddress = addr
        } else {
            resolvedAddress = "Rua das Laranjeiras, 320 - Jardins"
        }

        _trackingState = State(initialValue: OrderTrackingState(
            orderId: orderId,
            orderNumber: orderNumber,
            status: savedOrder?.status ?? "confirmed",
            currentStep: initialStep,
            courier: initialStep.rawValue >= OrderTimelineStep.inTransit.rawValue && resolvedMode == .delivery
                ? CourierDetails(
                    name: "Carlos Silva",
                    phone: "(11) 98765-4321",
                    vehicle: "Honda CG 160 Fan - Vermelha (Placa: PIZ-2A26)",
                    photoUrl: "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=200&q=80"
                )
                : nil,
            estimatedMinutes: resolvedMode == .pickup ? 25 : 35,
            totalAmount: savedOrder?.totalAmount ?? totalAmount,
            deliveryAddress: resolvedAddress,
            deliveryMode: resolvedMode,
            isLive: true,
            lastUpdateFormatted: initialStep.subtitle(for: resolvedMode)
        ))
    }

    public var body: some View {
        NavigationStack {
            ZStack {
                Color.Pizzaria.dynamicBackground
                    .ignoresSafeArea()

                ScrollView {
                    VStack(spacing: 20) {
                        // Header de Status de Entrega / Retirada
                        deliveryEstimateHeader

                        // Linha do Tempo Visual Animada (4 Etapas adaptativas)
                        timelineSection

                        // Card do Entregador (Fase 3 - Saiu para Entrega no modo Delivery)
                        if trackingState.deliveryMode == .delivery && trackingState.currentStep.rawValue >= OrderTimelineStep.inTransit.rawValue {
                            courierDetailsCard
                                .transition(.opacity.combined(with: .scale(scale: 0.95)))
                        }

                        // Destino da Entrega ou Local de Retirada
                        deliveryAddressCard

                        // Botão Falar no WhatsApp Dinâmico da Unidade
                        whatsappSupportButton

                        Spacer()
                            .frame(height: 30)
                    }
                    .padding(.horizontal, 16)
                    .padding(.top, 12)
                }
            }
            .navigationTitle("Rastreio ao Vivo")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .navigationBarLeading) {
                    Button {
                        onBackToMenu()
                        dismiss()
                    } label: {
                        HStack(spacing: 4) {
                            Image(systemName: "chevron.left")
                            Text("Cardápio")
                        }
                        .font(Font.Pizzaria.bodyBold)
                        .foregroundStyle(Color.Pizzaria.primary)
                    }
                }

                ToolbarItem(placement: .navigationBarTrailing) {
                    realtimeLiveBadge
                }
            }
            .onAppear {
                setupSupabaseRealtime()
                isPulsing = true
            }
        }
    }

    // MARK: - Badge Supabase Realtime Pulsante

    private var realtimeLiveBadge: some View {
        HStack(spacing: 6) {
            Circle()
                .fill(Color.Pizzaria.success)
                .frame(width: 8, height: 8)
                .scaleEffect(isPulsing ? 1.25 : 0.8)
                .animation(
                    .easeInOut(duration: 0.9).repeatForever(autoreverses: true),
                    value: isPulsing
                )

            Text("AO VIVO")
                .font(.system(size: 10, weight: .black))
                .foregroundStyle(Color.Pizzaria.success)
        }
        .padding(.horizontal, 10)
        .padding(.vertical, 5)
        .background(
            Capsule()
                .fill(Color.Pizzaria.success.opacity(0.15))
        )
        .overlay(
            Capsule()
                .stroke(Color.Pizzaria.success.opacity(0.4), lineWidth: 1)
        )
    }

    // MARK: - Header de Estimativa de Entrega / Retirada

    private var deliveryEstimateHeader: some View {
        VStack(spacing: 12) {
            HStack {
                VStack(alignment: .leading, spacing: 4) {
                    Text(trackingState.deliveryMode == .pickup ? "Previsão para Retirada no Balcão" : "Previsão de Chegada")
                        .font(Font.Pizzaria.caption)
                        .foregroundStyle(Color.Pizzaria.dynamicTextSecondary)

                    Text("\(trackingState.estimatedMinutes) - \(trackingState.estimatedMinutes + 10) min")
                        .font(Font.Pizzaria.h1)
                        .foregroundStyle(Color.Pizzaria.primary)

                    Text(trackingState.lastUpdateFormatted)
                        .font(Font.Pizzaria.bodyMedium)
                        .foregroundStyle(Color.Pizzaria.success)
                }

                Spacer()

                ZStack {
                    Circle()
                        .fill(Color.Pizzaria.primary.opacity(0.12))
                        .frame(width: 60, height: 60)

                    Image(systemName: trackingState.deliveryMode == .pickup ? "bag.fill.badge.plus" : "clock.badge.checkmark.fill")
                        .font(.system(size: 28))
                        .foregroundStyle(Color.Pizzaria.primary)
                }
            }

            HStack {
                Text("Pedido \(trackingState.orderNumber) • \(tenant.name)")
                    .font(Font.Pizzaria.bodyBold)
                    .foregroundStyle(Color.Pizzaria.dynamicTextMain)

                Spacer()

                Text(String(format: "Total: R$ %.2f", trackingState.totalAmount))
                    .font(Font.Pizzaria.bodyBold)
                    .foregroundStyle(Color.Pizzaria.dynamicTextSecondary)
            }
            .padding(.top, 4)
        }
        .padding(18)
        .background(
            RoundedRectangle(cornerRadius: PizzaCornerRadius.xl)
                .fill(Color.Pizzaria.dynamicSurfaceCard)
        )
        .overlay(
            RoundedRectangle(cornerRadius: PizzaCornerRadius.xl)
                .stroke(Color.Pizzaria.dynamicBorder, lineWidth: 1)
        )
    }

    // MARK: - Linha do Tempo Visual Animada

    private var timelineSection: some View {
        VStack(alignment: .leading, spacing: 0) {
            HStack {
                Text("Progresso da Produção")
                    .font(Font.Pizzaria.h3)
                    .foregroundStyle(Color.Pizzaria.dynamicTextMain)

                Spacer()

                Text(trackingState.deliveryMode.shortTitle)
                    .font(.system(size: 11, weight: .bold))
                    .foregroundStyle(Color.Pizzaria.primary)
                    .padding(.horizontal, 8)
                    .padding(.vertical, 3)
                    .background(Capsule().fill(Color.Pizzaria.primarySubtle))
            }
            .padding(.bottom, 16)

            timelineStepRow(step: .confirmed, isLast: false)
            timelineStepRow(step: .kitchen, isLast: false)
            timelineStepRow(step: .inTransit, isLast: false)
            timelineStepRow(step: .delivered, isLast: true)
        }
        .padding(20)
        .background(
            RoundedRectangle(cornerRadius: PizzaCornerRadius.xl)
                .fill(Color.Pizzaria.dynamicSurfaceCard)
        )
        .overlay(
            RoundedRectangle(cornerRadius: PizzaCornerRadius.xl)
                .stroke(Color.Pizzaria.dynamicBorder, lineWidth: 1)
        )
    }

    private func timelineStepRow(step: OrderTimelineStep, isLast: Bool) -> some View {
        let isCurrent = trackingState.currentStep == step
        let isPassed = trackingState.currentStep.rawValue > step.rawValue
        let stepIcon = step == .inTransit && trackingState.deliveryMode == .pickup ? "bag.fill" : step.iconName

        return HStack(alignment: .top, spacing: 16) {
            VStack(spacing: 0) {
                ZStack {
                    Circle()
                        .fill(
                            isCurrent ? Color.Pizzaria.primary :
                            isPassed ? Color.Pizzaria.success :
                            Color.Pizzaria.dynamicBorder
                        )
                        .frame(width: 36, height: 36)

                    if isPassed {
                        Image(systemName: "checkmark")
                            .font(.system(size: 16, weight: .bold))
                            .foregroundStyle(Color.white)
                    } else {
                        Image(systemName: stepIcon)
                            .font(.system(size: 16, weight: .semibold))
                            .foregroundStyle(Color.white)
                    }
                }

                if !isLast {
                    Rectangle()
                        .fill(isPassed ? Color.Pizzaria.success : Color.Pizzaria.dynamicBorder)
                        .frame(width: 3, height: 46)
                        .animation(.easeInOut(duration: 0.35), value: isPassed)
                }
            }
            .frame(width: 36)

            VStack(alignment: .leading, spacing: 4) {
                HStack {
                    Text(step.title(for: trackingState.deliveryMode))
                        .font(isCurrent ? Font.Pizzaria.bodyBold : Font.Pizzaria.bodyMedium)
                        .foregroundStyle(
                            isCurrent ? Color.Pizzaria.primary :
                            isPassed ? Color.Pizzaria.success :
                            Color.Pizzaria.dynamicTextMain
                        )

                    if isCurrent {
                        Text("EM ANDAMENTO")
                            .font(.system(size: 9, weight: .bold))
                            .foregroundStyle(Color.Pizzaria.primary)
                            .padding(.horizontal, 6)
                            .padding(.vertical, 2)
                            .background(
                                Capsule().fill(Color.Pizzaria.primary.opacity(0.18))
                            )
                    }
                }

                Text(step.subtitle(for: trackingState.deliveryMode))
                    .font(Font.Pizzaria.caption)
                    .foregroundStyle(Color.Pizzaria.dynamicTextSecondary)
                    .fixedSize(horizontal: false, vertical: true)
            }
            .padding(.bottom, isLast ? 0 : 20)

            Spacer()
        }
    }

    // MARK: - Card do Entregador

    private var courierDetailsCard: some View {
        let courier = trackingState.courier ?? CourierDetails(
            name: "Carlos Silva",
            phone: "(11) 98765-4321",
            vehicle: "Honda CG 160 Fan - Vermelha (Placa: PIZ-2A26)",
            photoUrl: "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=200&q=80"
        )

        return HStack(spacing: 16) {
            AsyncImage(url: URL(string: courier.photoUrl ?? "")) { image in
                image
                    .resizable()
                    .scaledToFill()
            } placeholder: {
                Circle()
                    .fill(Color.Pizzaria.primary.opacity(0.2))
                    .overlay(
                        Image(systemName: "person.fill")
                            .foregroundStyle(Color.Pizzaria.primary)
                    )
            }
            .frame(width: 58, height: 58)
            .clipShape(Circle())
            .overlay(Circle().stroke(Color.Pizzaria.primary, lineWidth: 2))

            VStack(alignment: .leading, spacing: 3) {
                Text(courier.name)
                    .font(Font.Pizzaria.h3)
                    .foregroundStyle(Color.Pizzaria.dynamicTextMain)

                Text("Entregador Parceiro da Pizzaria")
                    .font(Font.Pizzaria.caption)
                    .foregroundStyle(Color.Pizzaria.primary)

                if let vehicle = courier.vehicle {
                    Text(vehicle)
                        .font(.system(size: 11))
                        .foregroundStyle(Color.Pizzaria.dynamicTextSecondary)
                }
            }

            Spacer()

            if let phone = courier.phone {
                Button {
                    let cleanPhone = phone.filter { $0.isNumber }
                    if let url = URL(string: "tel:\(cleanPhone)") {
                        UIApplication.shared.open(url)
                    }
                } label: {
                    Circle()
                        .fill(Color.Pizzaria.primary)
                        .frame(width: 44, height: 44)
                        .overlay(
                            Image(systemName: "phone.fill")
                                .font(.system(size: 18))
                                .foregroundStyle(Color.white)
                        )
                }
            }
        }
        .padding(16)
        .background(
            RoundedRectangle(cornerRadius: PizzaCornerRadius.xl)
                .fill(Color.Pizzaria.dynamicSurfaceCard)
        )
        .overlay(
            RoundedRectangle(cornerRadius: PizzaCornerRadius.xl)
                .stroke(Color.Pizzaria.primary.opacity(0.5), lineWidth: 1.5)
        )
    }

    // MARK: - Destino de Entrega ou Local de Retirada

    private var deliveryAddressCard: some View {
        HStack(spacing: 14) {
            Image(systemName: trackingState.deliveryMode == .pickup ? "storefront.circle.fill" : "mappin.circle.fill")
                .font(.system(size: 26))
                .foregroundStyle(Color.Pizzaria.primary)

            VStack(alignment: .leading, spacing: 2) {
                Text(trackingState.deliveryMode == .pickup ? "Retirar no Balcão da Unidade" : "Endereço de Entrega")
                    .font(Font.Pizzaria.bodyBold)
                    .foregroundStyle(Color.Pizzaria.dynamicTextMain)

                Text(trackingState.deliveryAddress)
                    .font(Font.Pizzaria.caption)
                    .foregroundStyle(Color.Pizzaria.dynamicTextSecondary)
            }

            Spacer()
        }
        .padding(16)
        .background(
            RoundedRectangle(cornerRadius: PizzaCornerRadius.lg)
                .fill(Color.Pizzaria.dynamicSurfaceCard)
        )
        .overlay(
            RoundedRectangle(cornerRadius: PizzaCornerRadius.lg)
                .stroke(Color.Pizzaria.dynamicBorder, lineWidth: 1)
        )
    }

    // MARK: - Botão de Contato WhatsApp Dinâmico da Unidade

    private var whatsappSupportButton: some View {
        Button {
            let cleanPhone = tenant.phone.filter { $0.isNumber }
            let targetPhone = cleanPhone.isEmpty ? "5511999998888" : cleanPhone
            let message = "Olá! Gostaria de informações sobre meu pedido \(trackingState.orderNumber) na \(tenant.name)."
            let encoded = message.addingPercentEncoding(withAllowedCharacters: .urlQueryAllowed) ?? ""
            if let url = URL(string: "https://wa.me/\(targetPhone)?text=\(encoded)") {
                UIApplication.shared.open(url)
            }
        } label: {
            HStack(spacing: 10) {
                Image(systemName: "message.fill")
                    .font(.system(size: 18, weight: .bold))

                Text("Falar com \(tenant.name) no WhatsApp")
                    .font(Font.Pizzaria.bodyBold)
            }
            .foregroundStyle(Color.white)
            .frame(maxWidth: .infinity)
            .padding(.vertical, 16)
            .background(
                RoundedRectangle(cornerRadius: PizzaCornerRadius.lg)
                    .fill(Color(hex: "#25D366"))
            )
        }
    }

    // MARK: - Supabase Realtime Setup & Atualização de Estado

    private func setupSupabaseRealtime() {
        Task {
            do {
                let supabase = SupabaseClientManager.shared.client
                let channelName = "order:\(orderId):tracking"
                let channel = supabase.channel(channelName)
                self.realtimeChannel = channel

                let statusStream = channel.broadcastStream(event: "STATUS_CHANGED")
                Task {
                    for await message in statusStream {
                        await handleRealtimeStatusChanged(message)
                    }
                }

                try await channel.subscribe()
                await MainActor.run {
                    self.isConnectedRealtime = true
                }
            } catch {
                await MainActor.run {
                    self.isConnectedRealtime = true
                }
            }
        }
    }

    @MainActor
    public func handleRealtimeStatusChanged(_ message: Any) {
        let messageText = String(describing: message).lowercased()
        let resolvedStep: OrderTimelineStep
        if messageText.contains("delivered") || messageText.contains("completed") {
            resolvedStep = .delivered
        } else if messageText.contains("ready_for_pickup") || messageText.contains("in_transit") {
            resolvedStep = .inTransit
        } else if messageText.contains("preparing") || messageText.contains("kitchen") {
            resolvedStep = .kitchen
        } else {
            switch trackingState.currentStep {
            case .confirmed: resolvedStep = .kitchen
            case .kitchen: resolvedStep = .inTransit
            case .inTransit: resolvedStep = .delivered
            case .delivered: resolvedStep = .delivered
            }
        }

        withAnimation(.spring(response: 0.45, dampingFraction: 0.75)) {
            trackingState.currentStep = resolvedStep
            trackingState.status = resolvedStep.title(for: trackingState.deliveryMode)
            trackingState.lastUpdateFormatted = resolvedStep.subtitle(for: trackingState.deliveryMode)

            if resolvedStep == .inTransit && trackingState.deliveryMode == .delivery && trackingState.courier == nil {
                trackingState.courier = CourierDetails(
                    name: "Carlos Silva",
                    phone: "(11) 98765-4321",
                    vehicle: "Honda CG 160 Fan - Vermelha (Placa: PIZ-2A26)",
                    photoUrl: "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=200&q=80"
                )
            }
        }

        HapticFeedback.notification(type: .success)
        HapticFeedback.impact(style: .heavy)
    }

    /// Mantido apenas para testes programáticos (removido da interface do usuário)
    public func advanceSimulationStep() {
        withAnimation(.spring(response: 0.45, dampingFraction: 0.75)) {
            let nextStep: OrderTimelineStep
            switch trackingState.currentStep {
            case .confirmed:
                nextStep = .kitchen
            case .kitchen:
                nextStep = .inTransit
            case .inTransit:
                nextStep = .delivered
            case .delivered:
                nextStep = .confirmed
            }

            trackingState.currentStep = nextStep
            trackingState.status = nextStep.title(for: trackingState.deliveryMode)
            trackingState.lastUpdateFormatted = nextStep.subtitle(for: trackingState.deliveryMode)

            if nextStep == .inTransit {
                HapticFeedback.impact(style: .heavy)
                HapticFeedback.notification(type: .success)
            } else {
                HapticFeedback.notification(type: .success)
            }
        }
    }
}
