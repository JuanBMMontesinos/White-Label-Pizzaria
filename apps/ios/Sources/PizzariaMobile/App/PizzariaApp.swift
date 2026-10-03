//
//  PizzariaApp.swift
//  PizzariaMobile
//

import SwiftUI

@main
public struct PizzariaApp: App {
    public init() {}

    public var body: some Scene {
        WindowGroup {
            TabView {
                MenuView()
                    .tabItem {
                        Label("Cardápio", systemImage: "fork.knife")
                    }

                HomeView()
                    .tabItem {
                        Label("Unidades", systemImage: "building.2")
                    }
            }
            .tint(Color.Pizzaria.primary)
        }
    }
}
