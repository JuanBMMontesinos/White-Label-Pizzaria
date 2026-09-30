//
//  MobileTheme.swift
//  PizzariaDesignTokens
//
//  Definição de Design Tokens em SwiftUI para iOS (Cores, Tipografia, Raios e Sombras)
//

import SwiftUI

// MARK: - Hex Color Helper
public extension Color {
    init(hex: String) {
        let hex = hex.trimmingCharacters(in: CharacterSet.alphanumerics.inverted)
        var int: UInt64 = 0
        Scanner(string: hex).scanHexInt64(&int)
        let a, r, g, b: UInt64
        switch hex.count {
        case 3: // RGB (12-bit)
            (a, r, g, b) = (255, (int >> 8) * 17, (int >> 4 & 0xF) * 17, (int & 0xF) * 17)
        case 6: // RGB (24-bit)
            (a, r, g, b) = (255, int >> 16, int >> 8 & 0xFF, int & 0xFF)
        case 8: // ARGB (32-bit)
            (a, r, g, b) = (int >> 24, int >> 16 & 0xFF, int >> 8 & 0xFF, int & 0xFF)
        default:
            (a, r, g, b) = (1, 1, 1, 0)
        }

        self.init(
            .sRGB,
            red: Double(r) / 255,
            green: Double(g) / 255,
            blue:  Double(b) / 255,
            opacity: Double(a) / 255
        )
    }
}

// MARK: - Design System Colors
public extension Color {
    struct Pizzaria {
        // Brand
        public static let primary = Color(hex: "#FA6F29")
        public static let primaryDark = Color(hex: "#E05A18")
        public static let primaryLight = Color(hex: "#FF8A4C")
        public static let primarySubtle = Color(hex: "#FFF0EB")
        public static let primaryFiery = Color(hex: "#F2460D")

        // Primitivos Background & Surface
        public static let backgroundLight = Color(hex: "#F8F6F5")
        public static let backgroundDark = Color(hex: "#23160F")
        public static let backgroundDarkAlt = Color(hex: "#181311")

        public static let surfaceLight = Color(hex: "#FFFFFF")
        public static let surfaceLightSubtle = Color(hex: "#F5F1F0")
        public static let surfaceDark = Color(hex: "#2D201A")
        public static let surfaceDarkCard = Color(hex: "#2F1F18")
        public static let surfaceDarkSubtle = Color(hex: "#2F221C")
        public static let surfaceDarkElevated = Color(hex: "#3A2D29")

        // Textos
        public static let textMainLight = Color(hex: "#181311")
        public static let textMainDark = Color(hex: "#FFFFFF")
        public static let textSecondaryLight = Color(hex: "#8C6E5F")
        public static let textSecondaryDark = Color(hex: "#DCCAC3")
        public static let textMutedLight = Color(hex: "#8A6B60")
        public static let textMutedDark = Color(hex: "#A08C82")

        // Bordas
        public static let borderLight = Color(hex: "#E6DEDB")
        public static let borderLightSubtle = Color(hex: "#F5F1F0")
        public static let borderDark = Color(hex: "#4A3B32")
        public static let borderDarkSubtle = Color(hex: "#3A2D29")

        // Estados de Pedidos
        public struct OrderStatus {
            // Pendente
            public static let pendingBase = Color(hex: "#3B82F6")
            public static let pendingBgLight = Color(hex: "#EFF6FF")
            public static let pendingBgDark = Color(hex: "#1E293B")
            public static let pendingTextLight = Color(hex: "#1D4ED8")
            public static let pendingTextDark = Color(hex: "#93C5FD")

            // Preparando
            public static let preparingBase = Color(hex: "#FA6F29")
            public static let preparingBgLight = Color(hex: "#FFF0EB")
            public static let preparingBgDark = Color(hex: "#431407")
            public static let preparingTextLight = Color(hex: "#C2410C")
            public static let preparingTextDark = Color(hex: "#FDBA74")

            // Em Rota / A caminho
            public static let inTransitBase = Color(hex: "#8B5CF6")
            public static let inTransitBgLight = Color(hex: "#F3E8FF")
            public static let inTransitBgDark = Color(hex: "#2E1065")
            public static let inTransitTextLight = Color(hex: "#7C3AED")
            public static let inTransitTextDark = Color(hex: "#C4B5FD")

            // Entregue
            public static let deliveredBase = Color(hex: "#22C55E")
            public static let deliveredBgLight = Color(hex: "#DCFCE7")
            public static let deliveredBgDark = Color(hex: "#052E16")
            public static let deliveredTextLight = Color(hex: "#15803D")
            public static let deliveredTextDark = Color(hex: "#86EFAC")

            // Cancelado
            public static let cancelledBase = Color(hex: "#EF4444")
            public static let cancelledBgLight = Color(hex: "#FEE2E2")
            public static let cancelledBgDark = Color(hex: "#450A0A")
            public static let cancelledTextLight = Color(hex: "#B91C1C")
            public static let cancelledTextDark = Color(hex: "#FCA5A5")
        }

        // Feedback
        public static let success = Color(hex: "#22C55E")
        public static let warning = Color(hex: "#F59E0B")
        public static let error = Color(hex: "#EF4444")
        public static let info = Color(hex: "#3B82F6")

        // Dynamic Semantic Colors (Suporte Light/Dark nativo iOS)
        #if canImport(UIKit)
        public static let dynamicBackground = Color(UIColor { trait in
            trait.userInterfaceStyle == .dark ? UIColor(Color.Pizzaria.backgroundDark) : UIColor(Color.Pizzaria.backgroundLight)
        })

        public static let dynamicSurface = Color(UIColor { trait in
            trait.userInterfaceStyle == .dark ? UIColor(Color.Pizzaria.surfaceDark) : UIColor(Color.Pizzaria.surfaceLight)
        })

        public static let dynamicSurfaceCard = Color(UIColor { trait in
            trait.userInterfaceStyle == .dark ? UIColor(Color.Pizzaria.surfaceDarkCard) : UIColor(Color.Pizzaria.surfaceLight)
        })

        public static let dynamicTextMain = Color(UIColor { trait in
            trait.userInterfaceStyle == .dark ? UIColor(Color.Pizzaria.textMainDark) : UIColor(Color.Pizzaria.textMainLight)
        })

        public static let dynamicTextSecondary = Color(UIColor { trait in
            trait.userInterfaceStyle == .dark ? UIColor(Color.Pizzaria.textSecondaryDark) : UIColor(Color.Pizzaria.textSecondaryLight)
        })

        public static let dynamicBorder = Color(UIColor { trait in
            trait.userInterfaceStyle == .dark ? UIColor(Color.Pizzaria.borderDark) : UIColor(Color.Pizzaria.borderLight)
        })
        #endif
    }
}

// MARK: - Tipografia
public extension Font {
    struct Pizzaria {
        private static let fontName = "PlusJakartaSans"

        public static let displayLarge = Font.custom("\(fontName)-ExtraBold", size: 48, relativeTo: .largeTitle)
        public static let displayMedium = Font.custom("\(fontName)-Bold", size: 36, relativeTo: .title)
        public static let h1 = Font.custom("\(fontName)-Bold", size: 28, relativeTo: .title)
        public static let h2 = Font.custom("\(fontName)-Bold", size: 22, relativeTo: .title2)
        public static let h3 = Font.custom("\(fontName)-SemiBold", size: 18, relativeTo: .headline)
        public static let bodyLarge = Font.custom("\(fontName)-Regular", size: 16, relativeTo: .body)
        public static let bodyMedium = Font.custom("\(fontName)-Regular", size: 14, relativeTo: .callout)
        public static let bodyBold = Font.custom("\(fontName)-Bold", size: 14, relativeTo: .callout)
        public static let caption = Font.custom("\(fontName)-Medium", size: 12, relativeTo: .caption)
        public static let badge = Font.custom("\(fontName)-Bold", size: 11, relativeTo: .caption2)
    }
}

// MARK: - Raios de Borda (Corner Radius)
public struct PizzaCornerRadius {
    public static let xs: CGFloat = 4
    public static let sm: CGFloat = 6
    public static let md: CGFloat = 8
    public static let lg: CGFloat = 12
    public static let xl: CGFloat = 16
    public static let xxl: CGFloat = 20
    public static let xxxl: CGFloat = 24
    public static let sheet: CGFloat = 32
    public static let full: CGFloat = 9999
}

// MARK: - View Modifiers para Sombras e Estilos
public struct PizzaCardShadowModifier: ViewModifier {
    @Environment(\.colorScheme) var colorScheme
    public func body(content: Content) -> some View {
        content.shadow(
            color: colorScheme == .dark ? Color.black.opacity(0.35) : Color.black.opacity(0.08),
            radius: 10,
            x: 0,
            y: 4
        )
    }
}

public struct PizzaBrandGlowModifier: ViewModifier {
    public func body(content: Content) -> some View {
        content.shadow(
            color: Color.Pizzaria.primary.opacity(0.30),
            radius: 10,
            x: 0,
            y: 4
        )
    }
}

public struct PizzaBottomSheetShadowModifier: ViewModifier {
    @Environment(\.colorScheme) var colorScheme
    public func body(content: Content) -> some View {
        content.shadow(
            color: colorScheme == .dark ? Color.black.opacity(0.45) : Color.black.opacity(0.08),
            radius: 10,
            x: 0,
            y: -4
        )
    }
}

public extension View {
    func pizzaCardShadow() -> some View {
        self.modifier(PizzaCardShadowModifier())
    }

    func pizzaBrandGlow() -> some View {
        self.modifier(PizzaBrandGlowModifier())
    }

    func pizzaBottomSheetShadow() -> some View {
        self.modifier(PizzaBottomSheetShadowModifier())
    }
}
