//
//  UserSession.swift
//  PizzariaMobile
//

import Foundation

public struct UserSession: Codable, Sendable, Equatable {
    public let userId: String
    public let email: String
    public let name: String?
    public let role: String
    public let tenantSlug: String
    public let accessToken: String
    public let refreshToken: String
    public let expiresAt: Int64

    public init(
        userId: String,
        email: String,
        name: String? = nil,
        role: String = "customer",
        tenantSlug: String,
        accessToken: String,
        refreshToken: String,
        expiresAt: Int64
    ) {
        self.userId = userId
        self.email = email
        self.name = name
        self.role = role
        self.tenantSlug = tenantSlug
        self.accessToken = accessToken
        self.refreshToken = refreshToken
        self.expiresAt = expiresAt
    }
}
