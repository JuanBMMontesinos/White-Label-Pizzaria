//
//  PizzaSectorShape.swift
//  PizzariaMobile
//
//  Componente interativo desenhado com SwiftUI Shapes (Path / Circle fatiado em arcos angulares)
//  representando visualmente as fatias selecionadas da pizza.
//

import SwiftUI
#if canImport(UIKit)
import UIKit
#endif

// MARK: - Feedback Tátil Haptic
public struct HapticFeedback {
    public static func impact(style: UIImpactFeedbackGenerator.FeedbackStyle = .medium) {
        #if canImport(UIKit)
        let generator = UIImpactFeedbackGenerator(style: style)
        generator.prepare()
        generator.impactOccurred()
        #endif
    }

    public static func selection() {
        #if canImport(UIKit)
        let generator = UISelectionFeedbackGenerator()
        generator.prepare()
        generator.selectionChanged()
        #endif
    }

    public static func notification(type: UINotificationFeedbackGenerator.FeedbackType) {
        #if canImport(UIKit)
        let generator = UINotificationFeedbackGenerator()
        generator.prepare()
        generator.notificationOccurred(type)
        #endif
    }
}

// MARK: - Shape de Setor / Fatia Angular
public struct PizzaSectorShape: Shape {
    public var startAngle: Angle
    public var endAngle: Angle

    public var animatableData: AnimatablePair<Double, Double> {
        get { AnimatablePair(startAngle.degrees, endAngle.degrees) }
        set {
            startAngle = .degrees(newValue.first)
            endAngle = .degrees(newValue.second)
        }
    }

    public init(startAngle: Angle, endAngle: Angle) {
        self.startAngle = startAngle
        self.endAngle = endAngle
    }

    public func path(in rect: CGRect) -> Path {
        var path = Path()
        let center = CGPoint(x: rect.midX, y: rect.midY)
        let radius = min(rect.width, rect.height) / 2

        path.move(to: center)
        path.addArc(
            center: center,
            radius: radius,
            startAngle: startAngle,
            endAngle: endAngle,
            clockwise: false
        )
        path.closeSubpath()
        return path
    }
}

// MARK: - Borda da Fatia (Arco Externo de Massa / Recheio)
public struct PizzaCrustArcShape: Shape {
    public var startAngle: Angle
    public var endAngle: Angle

    public var animatableData: AnimatablePair<Double, Double> {
        get { AnimatablePair(startAngle.degrees, endAngle.degrees) }
        set {
            startAngle = .degrees(newValue.first)
            endAngle = .degrees(newValue.second)
        }
    }

    public init(startAngle: Angle, endAngle: Angle) {
        self.startAngle = startAngle
        self.endAngle = endAngle
    }

    public func path(in rect: CGRect) -> Path {
        var path = Path()
        let center = CGPoint(x: rect.midX, y: rect.midY)
        let radius = min(rect.width, rect.height) / 2

        path.addArc(
            center: center,
            radius: radius - 6,
            startAngle: startAngle,
            endAngle: endAngle,
            clockwise: false
        )
        return path
    }
}

// MARK: - Componente Visual Interativo da Pizza
public struct InteractivePizzaPieView: View {
    public let slots: [FractionSlot]
    public let selectedSlotIndex: Int
    public let crust: CrustOption
    public let onSelectSlot: (Int) -> Void

    public init(
        slots: [FractionSlot],
        selectedSlotIndex: Int,
        crust: CrustOption,
        onSelectSlot: @escaping (Int) -> Void
    ) {
        self.slots = slots
        self.selectedSlotIndex = selectedSlotIndex
        self.crust = crust
        self.onSelectSlot = onSelectSlot
    }

    public var body: some View {
        GeometryReader { geometry in
            let size = min(geometry.size.width, geometry.size.height)
            let center = CGPoint(x: geometry.size.width / 2, y: geometry.size.height / 2)
            let radius = size / 2

            ZStack {
                // Sombra suave sob a tábua / pizza
                Circle()
                    .fill(Color.black.opacity(0.12))
                    .frame(width: size, height: size)
                    .blur(radius: 12)
                    .offset(y: 8)

                // Borda de massa assada exterior (Crust)
                Circle()
                    .fill(
                        RadialGradient(
                            gradient: Gradient(colors: [
                                Color(hex: "#D35400"),
                                Color(hex: "#A04000"),
                                Color(hex: "#78281F")
                            ]),
                            center: .center,
                            startRadius: radius * 0.75,
                            endRadius: radius
                        )
                    )
                    .frame(width: size, height: size)
                    .overlay(
                        Circle()
                            .stroke(
                                crust.type != "traditional" ? Color.Pizzaria.primary : Color(hex: "#5D200E"),
                                lineWidth: crust.type != "traditional" ? 5 : 2
                            )
                            .shadow(color: crust.type != "traditional" ? Color.Pizzaria.primary.opacity(0.6) : .clear, radius: 4)
                    )

                // Setores de Sabores Fatiados com Shapes Angulares
                ForEach(Array(slots.enumerated()), id: \.element.id) { index, slot in
                    let count = max(slots.count, 1)
                    let sectorAngle = 360.0 / Double(count)
                    let startDegrees = Double(index) * sectorAngle - 90.0
                    let endDegrees = startDegrees + sectorAngle
                    let isSelected = index == selectedSlotIndex

                    ZStack {
                        // Fatia com o Shape Angular
                        PizzaSectorShape(
                            startAngle: .degrees(startDegrees),
                            endAngle: .degrees(endDegrees)
                        )
                        .fill(sectorFillGradient(for: slot.flavor))
                        .scaleEffect(isSelected ? 1.03 : 1.0)
                        .overlay(
                            // Contorno / Linha de corte
                            PizzaSectorShape(
                                startAngle: .degrees(startDegrees),
                                endAngle: .degrees(endDegrees)
                            )
                            .stroke(
                                isSelected ? Color.white : Color(hex: "#23160F").opacity(0.4),
                                lineWidth: isSelected ? 3 : 1.5
                            )
                        )
                        .shadow(
                            color: isSelected ? Color.Pizzaria.primary.opacity(0.4) : Color.clear,
                            radius: isSelected ? 8 : 0
                        )

                        // Detalhes decorativos da fatia (queijo, orégano, ingredientes)
                        PizzaSectorDetails(
                            slot: slot,
                            startDegrees: startDegrees,
                            endDegrees: endDegrees,
                            radius: radius,
                            center: center
                        )

                        // Tag informativa da fração
                        sliceFractionBadge(
                            slot: slot,
                            index: index,
                            isSelected: isSelected,
                            startDegrees: startDegrees,
                            endDegrees: endDegrees,
                            radius: radius,
                            center: center
                        )
                    }
                    .contentShape(
                        PizzaSectorShape(
                            startAngle: .degrees(startDegrees),
                            endAngle: .degrees(endDegrees)
                        )
                    )
                    .onTapGesture {
                        HapticFeedback.selection()
                        withAnimation(.spring(response: 0.35, dampingFraction: 0.7)) {
                            onSelectSlot(index)
                        }
                    }
                }

                // Centro decorativo com estilo de corte
                Circle()
                    .fill(Color.Pizzaria.primary.opacity(0.95))
                    .frame(width: 32, height: 32)
                    .overlay(
                        Image(systemName: "fork.knife")
                            .font(.system(size: 13, weight: .bold))
                            .foregroundStyle(Color.white)
                    )
                    .shadow(color: Color.black.opacity(0.2), radius: 3)
            }
            .frame(width: size, height: size)
            .position(x: geometry.size.width / 2, y: geometry.size.height / 2)
        }
    }

    // MARK: - Gradiente de Preenchimento da Fatia
    private func sectorFillGradient(for flavor: ClientPizzaFlavor?) -> LinearGradient {
        if let flavor = flavor {
            let base = flavor.sliceColor
            return LinearGradient(
                colors: [
                    base.opacity(0.95),
                    base,
                    base.opacity(0.85)
                ],
                startPoint: .topLeading,
                endPoint: .bottomTrailing
            )
        } else {
            // Estado vazio / Não selecionado
            return LinearGradient(
                colors: [
                    Color(hex: "#F8F1EB"),
                    Color(hex: "#E8DED6")
                ],
                startPoint: .topLeading,
                endPoint: .bottomTrailing
            )
        }
    }

    // MARK: - Badge com Fração e Nome do Sabor
    private func sliceFractionBadge(
        slot: FractionSlot,
        index: Int,
        isSelected: Bool,
        startDegrees: Double,
        endDegrees: Double,
        radius: CGFloat,
        center: CGPoint
    ) -> some View {
        let midAngle = (startDegrees + endDegrees) / 2.0
        let rad = midAngle * .pi / 180.0
        let badgeDistance = radius * 0.52
        let posX = center.x + CGFloat(cos(rad)) * badgeDistance
        let posY = center.y + CGFloat(sin(rad)) * badgeDistance

        return VStack(spacing: 2) {
            Text(slot.fractionLabel)
                .font(.system(size: 11, weight: .heavy, design: .rounded))
                .foregroundStyle(isSelected ? Color.white : Color(hex: "#181311"))

            if let flavor = slot.flavor {
                Text(flavor.name)
                    .font(.system(size: 10, weight: .bold))
                    .foregroundStyle(isSelected ? Color.white : Color(hex: "#181311"))
                    .lineLimit(1)
            } else {
                Text("Toque p/ sabor")
                    .font(.system(size: 9, weight: .medium))
                    .foregroundStyle(Color(hex: "#8C6E5F"))
            }
        }
        .padding(.horizontal, 8)
        .padding(.vertical, 4)
        .background(
            Capsule()
                .fill(isSelected ? Color.Pizzaria.primary : Color.white.opacity(0.92))
                .shadow(color: Color.black.opacity(0.18), radius: 4, x: 0, y: 2)
        )
        .position(x: posX, y: posY)
    }
}

// MARK: - Detalhes Texturizados da Fatia (Simulação Gráfica)
private struct PizzaSectorDetails: View {
    let slot: FractionSlot
    let startDegrees: Double
    let endDegrees: Double
    let radius: CGFloat
    let center: CGPoint

    var body: some View {
        Canvas { context, _ in
            guard let flavor = slot.flavor else { return }

            let midAngle = (startDegrees + endDegrees) / 2.0 * .pi / 180.0
            let r1 = radius * 0.35
            let r2 = radius * 0.72

            // Manchas de queijo e molho
            for step in [r1, r2] {
                let x = center.x + CGFloat(cos(midAngle)) * step
                let y = center.y + CGFloat(sin(midAngle)) * step
                let rect = CGRect(x: x - 8, y: y - 8, width: 16, height: 16)

                context.fill(
                    Path(ellipseIn: rect),
                    with: .color(flavor.sliceColor.opacity(0.35))
                )
            }
        }
        .allowsHitTesting(false)
    }
}
