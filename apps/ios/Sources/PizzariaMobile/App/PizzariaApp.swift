//
//  PizzariaApp.swift
//  PizzariaMobile
//
//  Ponto de entrada do App iOS com ClientRootNavigationView compartilhando
//  MenuViewModel, CartViewModel (particionado por tenant), Checkout e Rastreio ao Vivo.
//

import SwiftUI

public struct ClientRootNavigationView: View {
    @State private var menuViewModel: MenuViewModel
    @State private var cartViewModel: CartViewModel
    @State private var selectedTab: Int = 0

    public init() {
        let configuredSlug = Bundle.main.object(forInfoDictionaryKey: "TenantSlug") as? String
        let isDedicatedString = Bundle.main.object(forInfoDictionaryKey: "IsDedicatedApp") as? String
        let isDedicated = isDedicatedString?.uppercased() == "YES" || isDedicatedString == "true"

        let targetSlug: String
        if let slug = configuredSlug, !slug.isEmpty, !slug.contains("$(") {
            targetSlug = slug
        } else {
            targetSlug = "bella-napoli"
        }

        var resolvedTenant = ClientMockData.tenant(for: targetSlug)
        if isDedicatedString != nil && !isDedicatedString!.contains("$(") {
            resolvedTenant.isDedicatedApp = isDedicated
        }

        _menuViewModel = State(initialValue: MenuViewModel(initialTenant: resolvedTenant))
        _cartViewModel = State(initialValue: CartViewModel())
    }

    public var body: some View {
        TabView(selection: $selectedTab) {
            MenuView(viewModel: menuViewModel, cartViewModel: cartViewModel)
                .tabItem {
                    Label("Cardápio", systemImage: "fork.knife")
                }
                .tag(0)

            CartView(viewModel: cartViewModel)
                .tabItem {
                    Label("Minha Sacola", systemImage: "bag.fill")
                }
                .badge(cartViewModel.itemsCount)
                .tag(1)

            if !menuViewModel.tenant.isDedicatedApp {
                HomeView()
                    .tabItem {
                        Label("Unidades", systemImage: "building.2")
                    }
                    .tag(2)
            }
        }
        .tint(Color.Pizzaria.primary)
    }
}

@main
public struct PizzariaApp: App {
    @UIApplicationDelegateAdaptor(AppDelegate.self) var appDelegate
    @StateObject private var pushManager = PushNotificationManager.shared

    public init() {}

    public var body: some Scene {
        WindowGroup {
            ClientRootNavigationView()
                .environmentObject(pushManager)
                .onAppear {
                    pushManager.clearBadgeCount()
                }
        }
    }
}
