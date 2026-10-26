//
//  HomeViewModel.swift
//  PizzariaMobile
//
//  ViewModel reativo utilizando o macro @Observable do Swift 5.9+ (iOS 17+).
//

import Foundation
import Observation

@Observable
@MainActor
public final class HomeViewModel {
    public var isLoading: Bool = false
    public var tenantSlug: String = "bella-napoli"
    public var availableTenants: [String] = [
        "bella-napoli",
        "forneria-napoletana",
        "don-corleone-pizzaria",
        "pizzaria-teste-online"
    ]
    public var pizzas: [Pizza] = []
    public var filteredPizzas: [Pizza] = []
    public var selectedCategory: String = "Todas"
    public var categories: [String] = ["Todas", "Tradicionais", "Especiais", "Picantes"]
    public var activeOrders: [Order] = []
    public var userSession: UserSession?
    public var cartItemCount: Int = 0
    public var cartTotal: Double = 0.0
    public var errorMessage: String?

    private let repository: PizzariaRepositoryProtocol

    public init(repository: PizzariaRepositoryProtocol = PizzariaRepository.shared) {
        self.repository = repository
        self.tenantSlug = TenantResolver.normalizeTenantSlug(repository.getTenantSlug())
    }

    public func loadData() async {
        isLoading = true
        errorMessage = nil

        do {
            async let fetchedMenu = repository.getMenu(tenantSlug: tenantSlug)
            async let fetchedOrders = repository.getActiveOrders(tenantSlug: tenantSlug)

            let (menu, orders) = try await (fetchedMenu, fetchedOrders)
            self.pizzas = menu
            self.activeOrders = orders
            applyCategoryFilter()
        } catch {
            self.errorMessage = error.localizedDescription
        }

        isLoading = false
    }

    public func selectCategory(_ category: String) {
        selectedCategory = category
        applyCategoryFilter()
    }

    private func applyCategoryFilter() {
        if selectedCategory == "Todas" {
            filteredPizzas = pizzas
        } else {
            filteredPizzas = pizzas.filter { $0.category == selectedCategory }
        }
    }

    public func switchTenant(_ newTenant: String) async {
        let normalized = TenantResolver.normalizeTenantSlug(newTenant)
        guard normalized != tenantSlug else { return }
        repository.setTenantSlug(normalized)
        tenantSlug = normalized
        cartItemCount = 0
        cartTotal = 0.0
        await loadData()
    }

    public func addToCart(_ pizza: Pizza) {
        cartItemCount += 1
        cartTotal += pizza.price
    }

    public func signInDemo() async {
        do {
            userSession = try await repository.signIn(email: "cliente@pizzaria.com", password: "senha123")
        } catch {
            errorMessage = error.localizedDescription
        }
    }

    public func signOut() async {
        do {
            try await repository.signOut()
            userSession = nil
        } catch {
            errorMessage = error.localizedDescription
        }
    }
}
