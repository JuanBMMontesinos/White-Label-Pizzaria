//
//  PizzariaRepositoryProtocol.swift
//  PizzariaMobile
//

import Foundation

public protocol PizzariaRepositoryProtocol: Sendable {
    func getTenantSlug() -> String
    func setTenantSlug(_ slug: String)
    func getMenu(tenantSlug: String?) async throws -> [Pizza]
    func getActiveOrders(tenantSlug: String?) async throws -> [Order]
    func signIn(email: String, password: String) async throws -> UserSession
    func signOut() async throws
}
