//
//  MenuViewModel.swift
//  PizzariaMobile
//
//  ViewModel reativo com @Observable para o Cardápio e Busca Integrada
//

import Foundation
import Observation
import SwiftUI

@Observable
@MainActor
public final class MenuViewModel {
    public var searchText: String = ""
    public var selectedCategory: FlavorCategory = .todas
    public var allFlavors: [ClientPizzaFlavor] = ClientMockData.flavors
    public var isOpeningBuilder: Bool = false
    public var selectedFlavorForBuilder: ClientPizzaFlavor? = nil

    public init() {}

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
