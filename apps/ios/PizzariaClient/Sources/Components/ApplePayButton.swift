//
//  ApplePayButton.swift
//  PizzariaMobile
//
//  Botão nativo de Apple Pay integrado via PassKit (HIG da Apple)
//

import SwiftUI
#if canImport(PassKit)
import PassKit
#endif

#if canImport(PassKit)
public struct ApplePayButton: UIViewRepresentable {
    public var action: () -> Void
    public var type: PKPaymentButtonType
    public var style: PKPaymentButtonStyle

    public init(
        type: PKPaymentButtonType = .buy,
        style: PKPaymentButtonStyle = .automatic,
        action: @escaping () -> Void
    ) {
        self.type = type
        self.style = style
        self.action = action
    }

    public func makeUIView(context: Context) -> PKPaymentButton {
        let button = PKPaymentButton(paymentButtonType: type, paymentButtonStyle: style)
        button.addTarget(context.coordinator, action: #selector(Coordinator.buttonTapped), for: .touchUpInside)
        button.cornerRadius = 14
        return button
    }

    public func updateUIView(_ uiView: PKPaymentButton, context: Context) {
        // Nada a atualizar no botão estático
    }

    public func makeCoordinator() -> Coordinator {
        Coordinator(action: action)
    }

    public final class Coordinator: NSObject {
        private let action: () -> Void

        public init(action: @escaping () -> Void) {
            self.action = action
        }

        @objc func buttonTapped() {
            action()
        }
    }
}
#else
// Fallback simulado para plataformas sem suporte a PassKit
public struct ApplePayButton: View {
    public var action: () -> Void

    public init(
        type: Any? = nil,
        style: Any? = nil,
        action: @escaping () -> Void
    ) {
        self.action = action
    }

    public var body: some View {
        Button(action: action) {
            HStack(spacing: 6) {
                Image(systemName: "apple.logo")
                    .font(.system(size: 16, weight: .semibold))
                Text("Pay")
                    .font(.system(size: 16, weight: .semibold))
            }
            .foregroundStyle(Color.white)
            .frame(maxWidth: .infinity)
            .frame(height: 50)
            .background(Color.black)
            .clipShape(RoundedRectangle(cornerRadius: 14))
        }
    }
}
#endif
