//
//  CartViewModel.swift
//  PizzariaMobile
//
//  Gestão de estado reativa com Swift @Observable (iOS 17+) para Carrinho Multi-Tenant e Checkout.
//  - Particionamento por tenant (cartsByTenant) persistido em UserDefaults ("pizzaria_cart_storage_v2")
//  - Deduplicação por assinatura determinística (customSignature)
//  - Trava de pedido mínimo (minimumOrder) e restrição antifraude em Retirada (.pickup)
//

import Foundation
import Observation
import SwiftUI

public enum DeliveryMode: String, CaseIterable, Identifiable, Codable, Sendable {
    case delivery = "Entrega (Delivery)"
    case pickup = "Retirada no Balcão"

    public var id: String { rawValue }

    public var shortTitle: String {
        switch self {
        case .delivery: return "Entrega"
        case .pickup: return "Retirar na Loja"
        }
    }

    public var iconName: String {
        switch self {
        case .delivery: return "bicycle"
        case .pickup: return "bag.fill"
        }
    }
}

@Observable
@MainActor
public final class CartViewModel {
    public static let storageKey = "pizzaria_cart_storage_v2"

    public var activeTenant: TenantBrand = ClientMockData.defaultTenant
    public var activeTenantSlug: String = ClientMockData.defaultTenant.slug
    public var cartsByTenant: [String: [ClientCartItem]] = [:]

    public var items: [ClientCartItem] {
        get {
            cartsByTenant[activeTenantSlug] ?? []
        }
        set {
            cartsByTenant[activeTenantSlug] = newValue
            persistCarts()
        }
    }

    public var deliveryMode: DeliveryMode = .delivery {
        didSet {
            enforcePickupPaymentRestriction()
        }
    }

    public var deliveryCep: String = "01415-000"
    public var deliveryAddress: String = "Rua das Laranjeiras, 320 - Jardins, São Paulo"
    public var deliveryComplement: String = "Apto 82"
    public var selectedPaymentMethod: PaymentMethodType = .applePay {
        didSet {
            if !PaymentValidationUtils.isPaymentMethodAllowed(selectedPaymentMethod, for: deliveryMode) {
                selectedPaymentMethod = .pix
                pickupPaymentWarning = "Pagamento na entrega não está disponível para Retirada na Loja. Alteramos automaticamente para Pix."
            }
        }
    }
    public var pickupPaymentWarning: String? = nil

    public var couponCode: String = ""
    public var appliedCoupon: String? = nil
    public var couponDiscountPercent: Double = 0.0
    public var isProcessingPayment: Bool = false
    public var isPaymentSuccess: Bool = false
    public var lastCompletedOrderNumber: String? = nil
    public var errorMessage: String? = nil

    // Limiar para frete grátis
    public let freeShippingThreshold: Double = 120.0
    public var baseDeliveryFee: Double {
        activeTenant.deliveryFee
    }
    public var peakSurcharge: Double {
        activeTenant.peakSurcharge
    }
    public var minimumOrderAmount: Double {
        activeTenant.minimumOrder
    }

    private let defaults: UserDefaults

    public init(
        initialItems: [ClientCartItem]? = ClientMockData.sampleCartItems,
        tenant: TenantBrand = ClientMockData.defaultTenant,
        defaults: UserDefaults = .standard
    ) {
        self.defaults = defaults
        let normalizedSlug = TenantResolver.normalizeTenantSlug(tenant.slug)
        self.activeTenant = tenant
        self.activeTenantSlug = normalizedSlug

        if let savedData = defaults.data(forKey: Self.storageKey),
           let decoded = try? JSONDecoder().decode([String: [ClientCartItem]].self, from: savedData) {
            self.cartsByTenant = decoded
        }

        if let explicitItems = initialItems {
            self.cartsByTenant[normalizedSlug] = explicitItems
            persistCarts()
        } else if self.cartsByTenant[normalizedSlug] == nil {
            self.cartsByTenant[normalizedSlug] = ClientMockData.sampleCartItems
            persistCarts()
        }
    }

    // MARK: - Persistência Multi-Tenant

    public func persistCarts() {
        if let encoded = try? JSONEncoder().encode(cartsByTenant) {
            defaults.set(encoded, forKey: Self.storageKey)
        }
    }

    public func switchTenant(_ tenant: TenantBrand) {
        let normalizedSlug = TenantResolver.normalizeTenantSlug(tenant.slug)
        self.activeTenant = tenant
        self.activeTenantSlug = normalizedSlug
        if cartsByTenant[normalizedSlug] == nil {
            cartsByTenant[normalizedSlug] = []
        }
        persistCarts()
    }

    public func switchTenantSlug(_ slug: String) {
        let tenant = ClientMockData.tenant(for: slug)
        switchTenant(tenant)
    }

    // MARK: - Restrição de Pagamento Presencial no Modo Retirada

    public var allowedPaymentMethods: [PaymentMethodType] {
        PaymentMethodType.allCases.filter {
            PaymentValidationUtils.isPaymentMethodAllowed($0, for: deliveryMode)
        }
    }

    public func setDeliveryMode(_ mode: DeliveryMode) {
        self.deliveryMode = mode
        enforcePickupPaymentRestriction()
    }

    private func enforcePickupPaymentRestriction() {
        if deliveryMode == .pickup && selectedPaymentMethod == .cashOnDelivery {
            selectedPaymentMethod = .pix
            pickupPaymentWarning = "Por segurança operacional, pagamentos presenciais não são aceitos para Retirada no Balcão. Selecionamos Pix Instantâneo."
        } else if deliveryMode == .delivery {
            pickupPaymentWarning = nil
        }
    }

    // MARK: - Cálculos Reativos

    public var itemsCount: Int {
        items.reduce(0) { $0 + $1.quantity }
    }

    public var subtotal: Double {
        DynamicPricingEngine.roundCurrency(items.reduce(0.0) { $0 + $1.subtotal })
    }

    public var flashSaleSavingsTotal: Double {
        DynamicPricingEngine.roundCurrency(
            items.reduce(0.0) { $0 + ($1.promotionalSavings * Double($1.quantity)) }
        )
    }

    public var discountAmount: Double {
        if couponDiscountPercent > 0 {
            return DynamicPricingEngine.roundCurrency(subtotal * (couponDiscountPercent / 100.0))
        }
        return 0.0
    }

    public var deliveryFee: Double {
        guard !items.isEmpty else { return 0.0 }
        switch deliveryMode {
        case .pickup:
            return 0.0
        case .delivery:
            if subtotal >= freeShippingThreshold || appliedCoupon == "FRETEGRATIS" {
                return DynamicPricingEngine.roundCurrency(peakSurcharge)
            }
            return DynamicPricingEngine.roundCurrency(baseDeliveryFee + peakSurcharge)
        }
    }

    public var remainingForFreeShipping: Double {
        max(0.0, DynamicPricingEngine.roundCurrency(freeShippingThreshold - subtotal))
    }

    public var isFreeShippingEligible: Bool {
        subtotal >= freeShippingThreshold || appliedCoupon == "FRETEGRATIS"
    }

    public var remainingForMinimumOrder: Double {
        max(0.0, DynamicPricingEngine.roundCurrency(minimumOrderAmount - subtotal))
    }

    public var minimumOrderProgress: Double {
        guard minimumOrderAmount > 0 else { return 1.0 }
        return min(1.0, max(0.0, subtotal / minimumOrderAmount))
    }

    public var isBelowMinimumOrder: Bool {
        !items.isEmpty && subtotal < minimumOrderAmount
    }

    public var canProceedToCheckout: Bool {
        !items.isEmpty && !isBelowMinimumOrder
    }

    public var total: Double {
        max(0.0, DynamicPricingEngine.roundCurrency(subtotal - discountAmount + deliveryFee))
    }

    // MARK: - Operações de Itens com Deduplicação por Assinatura (customSignature)

    public func addItem(_ item: ClientCartItem) {
        var current = items
        if let index = current.firstIndex(where: { $0.customSignature == item.customSignature }) {
            current[index].quantity += item.quantity
        } else {
            current.append(item)
        }
        items = current
        HapticFeedback.notification(type: .success)
    }

    public func incrementQuantity(for itemId: String) {
        var current = items
        guard let index = current.firstIndex(where: { $0.id == itemId }) else { return }
        current[index].quantity += 1
        items = current
        HapticFeedback.selection()
    }

    public func decrementQuantity(for itemId: String) {
        var current = items
        guard let index = current.firstIndex(where: { $0.id == itemId }) else { return }
        if current[index].quantity > 1 {
            current[index].quantity -= 1
            items = current
            HapticFeedback.selection()
        } else {
            removeItem(id: itemId)
        }
    }

    public func removeItem(id: String) {
        var current = items
        current.removeAll { $0.id == id }
        items = current
        HapticFeedback.impact(style: .medium)
    }

    public func clearCart() {
        items = []
        appliedCoupon = nil
        couponDiscountPercent = 0.0
    }

    public func reorder(from order: ActiveOrderSummary) {
        guard !order.cartItems.isEmpty else { return }
        var restored: [ClientCartItem] = []
        for item in order.cartItems {
            restored.append(item)
        }
        items = restored
        HapticFeedback.notification(type: .success)
    }

    // MARK: - Cupons (PIZZA10, PRIMEIRACOMPRA -> 10%, FRETEGRATIS -> 5%, CHEF20 -> 20%)

    public func applyCoupon() {
        let code = couponCode.trimmingCharacters(in: .whitespacesAndNewlines).uppercased()
        if code == "PIZZA10" || code == "PRIMEIRACOMPRA" {
            appliedCoupon = code
            couponDiscountPercent = 10.0
            errorMessage = nil
            HapticFeedback.notification(type: .success)
        } else if code == "FRETEGRATIS" {
            appliedCoupon = code
            couponDiscountPercent = 5.0
            errorMessage = nil
            HapticFeedback.notification(type: .success)
        } else if code == "CHEF20" {
            appliedCoupon = code
            couponDiscountPercent = 20.0
            errorMessage = nil
            HapticFeedback.notification(type: .success)
        } else {
            errorMessage = "Cupom inválido ou expirado"
            HapticFeedback.notification(type: .error)
        }
    }

    public func removeCoupon() {
        appliedCoupon = nil
        couponDiscountPercent = 0.0
        couponCode = ""
    }

    // MARK: - Processamento de Checkout

    public func processCheckout() async {
        guard !items.isEmpty else {
            errorMessage = "Seu carrinho está vazio"
            return
        }

        guard !isBelowMinimumOrder else {
            errorMessage = String(format: "O pedido mínimo desta unidade é R$ %.2f", minimumOrderAmount)
            return
        }

        isProcessingPayment = true
        errorMessage = nil

        do {
            try await Task.sleep(nanoseconds: 1_200_000_000)
            let orderNumber = "#\(Int.random(in: 1000...9999))"
            self.lastCompletedOrderNumber = orderNumber
            self.isPaymentSuccess = true
            self.clearCart()
            HapticFeedback.notification(type: .success)
        } catch {
            self.errorMessage = "Falha no processamento. Tente novamente."
            HapticFeedback.notification(type: .error)
        }

        isProcessingPayment = false
    }
}
