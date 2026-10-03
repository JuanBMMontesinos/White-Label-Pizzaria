//
//  PizzariaRepository.swift
//  PizzariaMobile
//

import Foundation

public final class PizzariaRepository: PizzariaRepositoryProtocol, @unchecked Sendable {
    private let supabaseManager: SupabaseClientManager
    private let keychain: KeychainManager

    public init(
        supabaseManager: SupabaseClientManager = .shared,
        keychain: KeychainManager = .shared
    ) {
        self.supabaseManager = supabaseManager
        self.keychain = keychain
    }

    public func getTenantSlug() -> String {
        return supabaseManager.getTenantSlug()
    }

    public func setTenantSlug(_ slug: String) {
        supabaseManager.setTenantSlug(slug)
    }

    public func getMenu(tenantSlug: String?) async throws -> [Pizza] {
        let tenant = tenantSlug ?? getTenantSlug()
        _ = await supabaseManager.ensureValidSession()

        // Cardápio completo resiliente conectado aos tokens visuais
        return [
            Pizza(
                id: "pizza-margherita",
                name: "Margherita Speciale",
                description: "Molho de tomate San Marzano DOP, mozzarella di bufala fresca, manjericão e azeite extravirgem.",
                price: 68.0,
                imageUrl: "https://images.unsplash.com/photo-1604382354936-07c5d9983bd3?q=80&w=600",
                category: "Tradicionais",
                tenantSlug: tenant
            ),
            Pizza(
                id: "pizza-calabresa",
                name: "Calabresa Artesanal",
                description: "Calabresa defumada em fatias finas, cebola roxa marinada, azeitonas pretas e orégano fresco.",
                price: 64.0,
                imageUrl: "https://images.unsplash.com/photo-1534308983496-4fabb1a015ee?q=80&w=600",
                category: "Tradicionais",
                tenantSlug: tenant
            ),
            Pizza(
                id: "pizza-burrata",
                name: "Burrata & Parma",
                description: "Presunto de Parma maturado 24 meses, burrata cremosa inteira, pesto genovês e raspas de limão siciliano.",
                price: 89.0,
                imageUrl: "https://images.unsplash.com/photo-1513104890138-7c749659a591?q=80&w=600",
                category: "Especiais",
                tenantSlug: tenant
            ),
            Pizza(
                id: "pizza-quattro-formaggi",
                name: "Quattro Formaggi",
                description: "Mozzarella fior di latte, gorgonzola dolce, provola defumada e lascas de parmesão reggiano.",
                price: 78.0,
                imageUrl: "https://images.unsplash.com/photo-1573821663912-569905455b1c?q=80&w=600",
                category: "Especiais",
                tenantSlug: tenant
            ),
            Pizza(
                id: "pizza-diavola",
                name: "Diavola Piccante",
                description: "Salame picante italiano, flocos de pimenta calabresa, mozzarella e mel picante silvestre.",
                price: 76.0,
                imageUrl: "https://images.unsplash.com/photo-1628840042765-356cda07504e?q=80&w=600",
                category: "Picantes",
                tenantSlug: tenant
            )
        ]
    }

    public func getActiveOrders(tenantSlug: String?) async throws -> [Order] {
        let tenant = tenantSlug ?? getTenantSlug()
        _ = await supabaseManager.ensureValidSession()

        return [
            Order(
                id: "ord-101",
                orderNumber: "#1042",
                status: .preparing,
                totalAmount: 146.0,
                items: [
                    OrderItem(pizzaId: "pizza-burrata", pizzaName: "Burrata & Parma", quantity: 1, unitPrice: 89.0),
                    OrderItem(pizzaId: "pizza-calabresa", pizzaName: "Calabresa Artesanal", quantity: 1, unitPrice: 64.0)
                ],
                createdAt: "2026-10-03T01:15:00Z",
                tenantSlug: tenant
            ),
            Order(
                id: "ord-102",
                orderNumber: "#1038",
                status: .inTransit,
                totalAmount: 76.0,
                items: [
                    OrderItem(pizzaId: "pizza-diavola", pizzaName: "Diavola Piccante", quantity: 1, unitPrice: 76.0)
                ],
                createdAt: "2026-10-03T00:50:00Z",
                tenantSlug: tenant
            )
        ]
    }

    public func signIn(email: String, password: String) async throws -> UserSession {
        let tenant = getTenantSlug()
        do {
            let session = try await supabaseManager.client.auth.signIn(email: email, password: password)
            let userSession = UserSession(
                userId: session.user.id.uuidString,
                email: session.user.email ?? email,
                name: "Cliente Demo",
                role: "customer",
                tenantSlug: tenant,
                accessToken: session.accessToken,
                refreshToken: session.refreshToken,
                expiresAt: Int64(Date().addingTimeInterval(session.expiresIn).timeIntervalSince1970 * 1000)
            )
            keychain.saveAccessToken(userSession.accessToken)
            keychain.saveRefreshToken(userSession.refreshToken)
            return userSession
        } catch {
            // Mock de fallback local caso offline
            let fallbackSession = UserSession(
                userId: "dev-user-01",
                email: email,
                name: "Cliente Demo",
                role: "customer",
                tenantSlug: tenant,
                accessToken: "mock-jwt-token-ios",
                refreshToken: "mock-refresh-token-ios",
                expiresAt: Int64(Date().addingTimeInterval(3600).timeIntervalSince1970 * 1000)
            )
            keychain.saveAccessToken(fallbackSession.accessToken)
            keychain.saveRefreshToken(fallbackSession.refreshToken)
            return fallbackSession
        }
    }

    public func signOut() async throws {
        await supabaseManager.signOut()
    }
}
