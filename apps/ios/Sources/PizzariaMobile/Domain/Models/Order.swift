//
//  Order.swift
//  PizzariaMobile
//

import Foundation

public enum OrderStatus: String, Codable, Sendable, CaseIterable {
    case pending = "PENDING"
    case preparing = "PREPARING"
    case inTransit = "IN_TRANSIT"
    case delivered = "DELIVERED"
    case cancelled = "CANCELLED"

    public var title: String {
        switch self {
        case .pending: return "Pendente"
        case .preparing: return "No Forno"
        case .inTransit: return "A Caminho"
        case .delivered: return "Entregue"
        case .cancelled: return "Cancelado"
        }
    }
}

public struct OrderItem: Identifiable, Codable, Sendable, Equatable {
    public var id: String { pizzaId }
    public let pizzaId: String
    public let pizzaName: String
    public let quantity: Int
    public let unitPrice: Double

    public init(pizzaId: String, pizzaName: String, quantity: Int, unitPrice: Double) {
        self.pizzaId = pizzaId
        self.pizzaName = pizzaName
        self.quantity = quantity
        self.unitPrice = unitPrice
    }
}

public struct Order: Identifiable, Codable, Sendable, Equatable {
    public let id: String
    public let orderNumber: String
    public let status: OrderStatus
    public let totalAmount: Double
    public let items: [OrderItem]
    public let createdAt: String
    public let tenantSlug: String

    public init(
        id: String,
        orderNumber: String,
        status: OrderStatus,
        totalAmount: Double,
        items: [OrderItem],
        createdAt: String,
        tenantSlug: String
    ) {
        self.id = id
        self.orderNumber = orderNumber
        self.status = status
        self.totalAmount = totalAmount
        self.items = items
        self.createdAt = createdAt
        self.tenantSlug = tenantSlug
    }
}
