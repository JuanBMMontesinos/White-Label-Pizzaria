//
//  Pizza.swift
//  PizzariaMobile
//

import Foundation

public struct Pizza: Identifiable, Codable, Sendable, Equatable {
    public let id: String
    public let name: String
    public let description: String
    public let price: Double
    public let imageUrl: String
    public let category: String
    public let isAvailable: BooleanLiteralType
    public let tenantSlug: String

    public init(
        id: String,
        name: String,
        description: String,
        price: Double,
        imageUrl: String,
        category: String,
        isAvailable: Bool = true,
        tenantSlug: String = "bella-napoli"
    ) {
        self.id = id
        self.name = name
        self.description = description
        self.price = price
        self.imageUrl = imageUrl
        self.category = category
        self.isAvailable = isAvailable
        self.tenantSlug = tenantSlug
    }
}
