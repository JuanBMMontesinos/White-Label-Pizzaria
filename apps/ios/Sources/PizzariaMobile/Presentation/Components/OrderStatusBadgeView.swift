//
//  OrderStatusBadgeView.swift
//  PizzariaMobile
//

import SwiftUI

public struct OrderStatusBadgeView: View {
    public let status: OrderStatus

    public init(status: OrderStatus) {
        self.status = status
    }

    private var colors: (bg: Color, text: Color) {
        switch status {
        case .pending:
            return (Color.Pizzaria.OrderStatus.pendingBgLight, Color.Pizzaria.OrderStatus.pendingTextLight)
        case .preparing:
            return (Color.Pizzaria.OrderStatus.preparingBgLight, Color.Pizzaria.OrderStatus.preparingTextLight)
        case .inTransit:
            return (Color.Pizzaria.OrderStatus.inTransitBgLight, Color.Pizzaria.OrderStatus.inTransitTextLight)
        case .delivered:
            return (Color.Pizzaria.OrderStatus.deliveredBgLight, Color.Pizzaria.OrderStatus.deliveredTextLight)
        case .cancelled:
            return (Color.Pizzaria.OrderStatus.cancelledBgLight, Color.Pizzaria.OrderStatus.cancelledTextLight)
        }
    }

    public var body: some View {
        Text(status.title)
            .font(Font.Pizzaria.badge)
            .foregroundStyle(colors.text)
            .padding(.horizontal, 10)
            .padding(.vertical, 4)
            .background(
                RoundedRectangle(cornerRadius: PizzaCornerRadius.md)
                    .fill(colors.bg)
            )
    }
}
