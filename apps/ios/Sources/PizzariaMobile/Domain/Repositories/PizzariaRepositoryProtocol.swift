//
//  PizzariaRepositoryProtocol.swift
//  PizzariaMobile
//

import Foundation

public struct TenantCatalogPayload: Sendable {
    public let tenant: TenantBrand
    public let categories: [CategoryTabItem]
    public let sizes: [PizzaSize]
    public let crusts: [CrustOption]
    public let flavors: [ClientPizzaFlavor]

    public init(
        tenant: TenantBrand,
        categories: [CategoryTabItem],
        sizes: [PizzaSize],
        crusts: [CrustOption],
        flavors: [ClientPizzaFlavor]
    ) {
        self.tenant = tenant
        self.categories = categories
        self.sizes = sizes
        self.crusts = crusts
        self.flavors = flavors
    }
}

public protocol PizzariaRepositoryProtocol: Sendable {
    func getTenantSlug() -> String
    func setTenantSlug(_ slug: String)
    func getMenu(tenantSlug: String?) async throws -> [Pizza]
    func getActiveOrders(tenantSlug: String?) async throws -> [Order]
    func getTenantCatalog(tenantSlug: String?) async throws -> TenantCatalogPayload
    func fetchAddressByCep(_ cep: String) async -> ViaCepAddress?
    func loadCustomerProfile(for tenantSlug: String) -> CustomerProfile
    func saveCustomerProfile(_ profile: CustomerProfile, for tenantSlug: String) async
    func submitOrder(
        idempotencyKey: String,
        orderId: String,
        orderNumber: String,
        tenant: TenantBrand,
        customer: CustomerProfile,
        deliveryMode: DeliveryMode,
        items: [ClientCartItem],
        subtotal: Double,
        discount: Double,
        deliveryFee: Double,
        total: Double,
        paymentMethod: PaymentMethodType,
        pixCode: String?,
        customerNotes: String?
    ) async -> ActiveOrderSummary
    func getCustomerOrders(for tenantSlug: String) -> [ActiveOrderSummary]
    func lookupOrders(for tenantSlug: String, phoneOrOrderNumber: String) -> [ActiveOrderSummary]
    func signIn(email: String, password: String) async throws -> UserSession
    func signInWithGoogleOAuth() async throws -> UserSession
    func signOut() async throws
}
