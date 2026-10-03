//
//  CartViewModel.swift
//  PizzariaMobile
//
//  Gestão de estado reativa com Swift @Observable (iOS 17+) para Carrinho e Checkout.
//

import Foundation
import Observation
import SwiftUI

public enum DeliveryMode: String, CaseIterable, Identifiable, Sendable {
    case delivery = "Entrega (Delivery)"
    case pickup = "Retirada no Balcão"

    public var id: String { rawValue }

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
    public var items: [ClientCartItem] = []
    public var deliveryMode: DeliveryMode = .delivery
    public var deliveryAddress: String = "Rua das Laranjeiras, 320 - Jardins, São Paulo"
    public var deliveryComplement: String = "Apto 82"
    public var selectedPaymentMethod: PaymentMethodType = .applePay
    public var couponCode: String = ""
    public var appliedCoupon: String? = nil
    public var couponDiscountPercent: Double = 0.0
    public var isProcessingPayment: Bool = false
    public var isPaymentSuccess: Bool = false
    public var lastCompletedOrderNumber: String? = nil
    public var errorMessage: String? = nil

    // Limiar para frete grátis
    public let freeShippingThreshold: Double = 120.0
    public let baseDeliveryFee: Double = 7.50

    public init(initialItems: [ClientCartItem] = ClientMockData.sampleCartItems) {
        self.items = initialItems
    }

    // MARK: - Cálculos Reativos

    public var itemsCount: Int {
        items.reduce(0) { $0 + $1.quantity }
    }

    public var subtotal: Double {
        items.reduce(0.0) { $0 + $1.subtotal }
    }

    public var discountAmount: Double {
        if couponDiscountPercent > 0 {
            return subtotal * (couponDiscountPercent / 100.0)
        }
        return 0.0
    }

    public var deliveryFee: Double {
        switch deliveryMode {
        case .pickup:
            return 0.0
        case .delivery:
            if subtotal >= freeShippingThreshold {
                return 0.0
            }
            return items.isEmpty ? 0.0 : baseDeliveryFee
        }
    }

    public var remainingForFreeShipping: Double {
        max(0.0, freeShippingThreshold - subtotal)
    }

    public var isFreeShippingEligible: Bool {
        subtotal >= freeShippingThreshold
    }

    public var total: Double {
        max(0.0, subtotal - discountAmount + deliveryFee)
    }

    // MARK: - Operações de Itens

    public func addItem(_ item: ClientCartItem) {
        if let index = items.firstIndex(where: {
            $0.size.id == item.size.id &&
            $0.crust.id == item.crust.id &&
            $0.fractions == item.fractions
        }) {
            items[index].quantity += item.quantity
        } else {
            items.append(item)
        }
        HapticFeedback.notification(type: .success)
    }

    public func incrementQuantity(for itemId: String) {
        guard let index = items.firstIndex(where: { $0.id == itemId }) else { return }
        items[index].quantity += 1
        HapticFeedback.selection()
    }

    public func decrementQuantity(for itemId: String) {
        guard let index = items.firstIndex(where: { $0.id == itemId }) else { return }
        if items[index].quantity > 1 {
            items[index].quantity -= 1
            HapticFeedback.selection()
        } else {
            removeItem(id: itemId)
        }
    }

    public func removeItem(id: String) {
        items.removeAll { $0.id == id }
        HapticFeedback.impact(style: .medium)
    }

    public func clearCart() {
        items.removeAll()
        appliedCoupon = nil
        couponDiscountPercent = 0.0
    }

    // MARK: - Cupons

    public func applyCoupon() {
        let code = couponCode.trimmingCharacters(in: .whitespacesAndNewlines).uppercased()
        if code == "PIZZA10" || code == "PRIMEIRACOMPRA" {
            appliedCoupon = code
            couponDiscountPercent = 10.0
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

        isProcessingPayment = true
        errorMessage = nil

        // Simulação de processamento de pagamento nativo com feedback realista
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
