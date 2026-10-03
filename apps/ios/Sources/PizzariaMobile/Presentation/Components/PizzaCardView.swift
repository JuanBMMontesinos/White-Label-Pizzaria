//
//  PizzaCardView.swift
//  PizzariaMobile
//

import SwiftUI

public struct PizzaCardView: View {
    public let pizza: Pizza
    public let onAddToCart: (Pizza) -> Void

    public init(pizza: Pizza, onAddToCart: @escaping (Pizza) -> Void) {
        self.pizza = pizza
        self.onAddToCart = onAddToCart
    }

    public var body: some View {
        HStack(spacing: 16) {
            // Ícone estilizado
            ZStack {
                RoundedRectangle(cornerRadius: PizzaCornerRadius.lg)
                    .fill(Color.Pizzaria.primarySubtle)
                    .frame(width: 72, height: 72)

                Image(systemName: "fork.knife.circle.fill")
                    .resizable()
                    .scaledToFit()
                    .frame(width: 36, height: 36)
                    .foregroundStyle(Color.Pizzaria.primary)
            }

            // Descrição e Detalhes
            VStack(alignment: .leading, spacing: 4) {
                Text(pizza.name)
                    .font(Font.Pizzaria.h3)
                    .foregroundStyle(Color.Pizzaria.dynamicTextMain)
                    .lineLimit(1)

                Text(pizza.description)
                    .font(Font.Pizzaria.bodyMedium)
                    .foregroundStyle(Color.Pizzaria.dynamicTextSecondary)
                    .lineLimit(2)

                HStack {
                    Text(String(format: "R$ %.2f", pizza.price))
                        .font(Font.Pizzaria.bodyBold)
                        .foregroundStyle(Color.Pizzaria.primary)

                    Spacer()

                    Button {
                        onAddToCart(pizza)
                    } label: {
                        HStack(spacing: 4) {
                            Image(systemName: "plus")
                                .font(.system(size: 12, weight: .bold))
                            Text("Pedir")
                                .font(Font.Pizzaria.badge)
                        }
                    }
                    .buttonStyle(PizzaPrimaryButtonStyle())
                }
                .padding(.top, 4)
            }
        }
        .padding(16)
        .background(
            RoundedRectangle(cornerRadius: PizzaCornerRadius.xl)
                .fill(Color.Pizzaria.dynamicSurfaceCard)
        )
        .overlay(
            RoundedRectangle(cornerRadius: PizzaCornerRadius.xl)
                .stroke(Color.Pizzaria.dynamicBorder.opacity(0.3), lineWidth: 1)
        )
        .pizzaCardShadow()
    }
}
