//
//  MenuViewModel.swift
//  PizzariaMobile
//
//  ViewModel reativo com @Observable para o Cardápio Multi-Tenant, Dynamic Pricing,
//  Recuperação de Pedido Ativo, Minha Conta (Google OAuth PKCE) e Busca Integrada.
//

import Foundation
import Observation
import SwiftUI

@Observable
@MainActor
public final class MenuViewModel {
    public var tenant: TenantBrand = ClientMockData.defaultTenant
    public var availableTenants: [TenantBrand] = ClientMockData.tenants
    public var categories: [CategoryTabItem] = []
    public var availableSizes: [PizzaSize] = ClientMockData.availableSizes
    public var availableCrusts: [CrustOption] = ClientMockData.availableCrusts
    public var allFlavors: [ClientPizzaFlavor] = ClientMockData.flavors

    public var searchText: String = ""
    public var selectedCategory: FlavorCategory = .todas
    public var isOpeningBuilder: Bool = false
    public var selectedFlavorForBuilder: ClientPizzaFlavor? = nil

    public var activeOrder: ActiveOrderSummary? = nil
    public var customerOrders: [ActiveOrderSummary] = []
    public var customerProfile: CustomerProfile = CustomerProfile()
    public var userSession: UserSession? = nil
    public var flashSaleSecondsRemaining: Int = 900

    private let repository: PizzariaRepositoryProtocol

    public init(
        repository: PizzariaRepositoryProtocol = PizzariaRepository.shared,
        initialTenant: TenantBrand = ClientMockData.defaultTenant
    ) {
        self.repository = repository
        self.tenant = initialTenant
        TenantThemeManager.shared.applyTheme(for: initialTenant)
        let refPrice = ClientMockData.availableSizes[1].basePrice
        self.allFlavors = DynamicPricingEngine.applyDynamicPricingToFlavors(
            ClientMockData.flavors,
            pricingState: initialTenant.activeDynamicPricing,
            referenceSizeBasePrice: refPrice
        )
        self.customerProfile = repository.loadCustomerProfile(for: initialTenant.slug)
        self.customerOrders = repository.getCustomerOrders(for: initialTenant.slug)
        self.activeOrder = customerOrders.first(where: { $0.isActiveOrder })
    }

    // MARK: - Carregamento de Catálogo e Multi-Tenancy

    public func loadCatalog(for slug: String? = nil) async {
        let targetSlug = TenantResolver.normalizeTenantSlug(slug ?? tenant.slug)
        repository.setTenantSlug(targetSlug)

        do {
            let payload = try await repository.getTenantCatalog(tenantSlug: targetSlug)
            self.tenant = payload.tenant
            self.categories = payload.categories
            self.availableSizes = payload.sizes
            self.availableCrusts = payload.crusts
            self.allFlavors = payload.flavors
        } catch {
            let fallbackTenant = ClientMockData.tenant(for: targetSlug)
            self.tenant = fallbackTenant
            self.allFlavors = DynamicPricingEngine.applyDynamicPricingToFlavors(
                ClientMockData.flavors,
                pricingState: fallbackTenant.activeDynamicPricing,
                referenceSizeBasePrice: 54.90
            )
        }

        TenantThemeManager.shared.applyTheme(for: self.tenant)

        if let expires = tenant.activeDynamicPricing?.expiresAt {
            self.flashSaleSecondsRemaining = max(0, Int(expires.timeIntervalSinceNow))
        } else {
            self.flashSaleSecondsRemaining = 900
        }

        self.customerProfile = repository.loadCustomerProfile(for: targetSlug)
        refreshOrders()
    }

    public func switchTenant(_ newTenant: TenantBrand) async {
        self.tenant = newTenant
        TenantThemeManager.shared.applyTheme(for: newTenant)
        await loadCatalog(for: newTenant.slug)
    }

    public func refreshOrders() {
        self.customerOrders = repository.getCustomerOrders(for: tenant.slug)
        self.activeOrder = customerOrders.first(where: { $0.isActiveOrder })
    }

    public func lookupOrders(query: String) -> [ActiveOrderSummary] {
        return repository.lookupOrders(for: tenant.slug, phoneOrOrderNumber: query)
    }

    public func expireFlashSale() {
        guard tenant.activeDynamicPricing?.type == .flashSaleIdle else { return }
        tenant.activeDynamicPricing = nil
        allFlavors = DynamicPricingEngine.applyDynamicPricingToFlavors(
            ClientMockData.flavors,
            pricingState: nil
        )
    }

    // MARK: - Conta do Cliente e Google OAuth PKCE

    public func saveCustomerProfile(_ profile: CustomerProfile) async {
        self.customerProfile = profile
        await repository.saveCustomerProfile(profile, for: tenant.slug)
    }

    public func signInWithGoogle() async {
        do {
            let session = try await repository.signInWithGoogleOAuth()
            self.userSession = session
            if customerProfile.email.isEmpty {
                customerProfile.email = session.email
            }
            if customerProfile.fullName.isEmpty, let name = session.name {
                customerProfile.fullName = name
            }
            await repository.saveCustomerProfile(customerProfile, for: tenant.slug)
            HapticFeedback.notification(type: .success)
        } catch {
            HapticFeedback.notification(type: .error)
        }
    }

    public func signOut() async {
        try? await repository.signOut()
        self.userSession = nil
    }

    // MARK: - Filtro Reativo Combinado (Categoria + Busca)

    public var filteredFlavors: [ClientPizzaFlavor] {
        var result = allFlavors

        // Filtro por Categoria
        if selectedCategory != .todas {
            result = result.filter { $0.category == selectedCategory }
        }

        // Filtro por Busca (.searchable)
        let query = searchText.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
        if !query.isEmpty {
            result = result.filter { flavor in
                flavor.name.lowercased().contains(query) ||
                flavor.description.lowercased().contains(query) ||
                flavor.ingredients.contains { $0.lowercased().contains(query) }
            }
        }

        return result
    }

    public var popularFlavors: [ClientPizzaFlavor] {
        allFlavors.filter { $0.isPopular }
    }

    public var formattedFlashSaleCountdown: String {
        let mins = max(0, flashSaleSecondsRemaining) / 60
        let secs = max(0, flashSaleSecondsRemaining) % 60
        return String(format: "%02d:%02d", mins, secs)
    }

    public func selectCategory(_ category: FlavorCategory) {
        guard category != selectedCategory else { return }
        HapticFeedback.selection()
        selectedCategory = category
    }

    public func openBuilder(with flavor: ClientPizzaFlavor? = nil) {
        selectedFlavorForBuilder = flavor
        isOpeningBuilder = true
        HapticFeedback.impact(style: .medium)
    }
}
