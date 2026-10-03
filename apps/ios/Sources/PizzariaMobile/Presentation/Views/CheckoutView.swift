//
//  CheckoutView.swift
//  PizzariaMobile
//
//  Tela de Checkout Nativo com Pix Dinâmico, Cartão de Crédito e Apple Pay
//

import SwiftUI
import Foundation
#if canImport(PassKit)
import PassKit
#endif

public struct CheckoutView: View {
    public let cartItems: [ClientCartItem]
    public let totalAmount: Double
    public let deliveryFee: Double
    public let tenant: TenantBrand
    public let orderId: String
    public let orderNumber: String
    public var onPaymentCompleted: (String, String) -> Void

    @State private var selectedMethod: PaymentMethodType = .pix
    @State private var isProcessing: Bool = false
    @State private var errorMessage: String? = nil

    // --- ESTADO DO FLUXO PIX DINÂMICO ---
    @State private var pixCode: String = ""
    @State private var pixCopied: Bool = false
    @State private var secondsRemaining: Int = 900 // 15 minutos
    @State private var timerActive: Bool = true

    // --- ESTADO DO CARTÃO DE CRÉDITO ---
    @State private var cardNumber: String = ""
    @State private var cardExpiry: String = ""
    @State private var cardCvv: String = ""
    @State private var cardHolderName: String = ""

    public enum CardField: Hashable {
        case number
        case expiry
        case cvv
        case holder
    }

    @FocusState private var focusedField: CardField?

    @Environment(\.dismiss) private var dismiss

    public init(
        cartItems: [ClientCartItem],
        totalAmount: Double,
        deliveryFee: Double = 7.50,
        tenant: TenantBrand = ClientMockData.defaultTenant,
        orderId: String = UUID().uuidString,
        orderNumber: String = "#\(Int.random(in: 1000...9999))",
        onPaymentCompleted: @escaping (String, String) -> Void = { _, _ -> }
    ) {
        self.cartItems = cartItems
        self.totalAmount = totalAmount
        self.deliveryFee = deliveryFee
        self.tenant = tenant
        self.orderId = orderId
        self.orderNumber = orderNumber
        self.onPaymentCompleted = onPaymentCompleted

        _pixCode = State(initialValue: PaymentValidationUtils.generatePixBrCode(
            pixKey = "contato@pizzariabellanapoli.com.br",
            amount: totalAmount > 0 ? totalAmount : 89.90,
            merchantName: tenant.name,
            merchantCity: "Sao Paulo",
            txId: orderNumber.replacingOccurrences(of: "#", with: "")
        ))
    }

    // Cálculos Reativos
    private var detectedBrand: CardBrand {
        PaymentValidationUtils.detectCardBrand(cardNumber)
    }

    private var isCardNumberValid: Bool {
        PaymentValidationUtils.validateLuhn(cardNumber)
    }

    private var isExpiryValid: Bool {
        PaymentValidationUtils.validateExpiry(cardExpiry)
    }

    private var isCvvValid: Bool {
        cardCvv.count >= 3 && cardCvv.count <= 4
    }

    private var isHolderValid: Bool {
        cardHolderName.trimmingCharacters(in: .whitespacesAndNewlines).count >= 3
    }

    private var isCreditCardValid: Bool {
        isCardNumberValid && isExpiryValid && isCvvValid && isHolderValid
    }

    private var formattedCountdown: String {
        let minutes = secondsRemaining / 60
        let seconds = secondsRemaining % 60
        return String(format: "%02d:%02d", minutes, seconds)
    }

    public var body: some View {
        NavigationStack {
            ZStack {
                Color.Pizzaria.dynamicBackground
                    .ignoresSafeArea()

                ScrollView {
                    VStack(spacing: 20) {
                        // Card Resumo Financeiro
                        orderSummaryCard

                        // Seletor de Método de Pagamento
                        paymentMethodSelector

                        // Conteúdo Específico do Método
                        switch selectedMethod {
                        case .pix:
                            pixSection
                        case .creditCard:
                            creditCardSection
                        case .applePay:
                            applePaySection
                        }

                        if let error = errorMessage {
                            Text(error)
                                .font(Font.Pizzaria.caption)
                                .foregroundStyle(Color.Pizzaria.danger)
                                .padding(.horizontal, 16)
                        }

                        Spacer(modifier: Modifier.height(20))
                    }
                    .padding(.horizontal, 16)
                    .padding(.top, 12)
                }

                // Barra Inferior de Pagamento
                VStack {
                    Spacer()
                    bottomActionBar
                }
            }
            .navigationTitle("Checkout Nativo")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .navigationBarLeading) {
                    Button("Cancelar") {
                        dismiss()
                    }
                    .font(Font.Pizzaria.bodyMedium)
                    .foregroundStyle(Color.Pizzaria.primary)
                }
            }
            .onAppear {
                startTimer()
            }
        }
    }

    // MARK: - Resumo do Pedido
    private var orderSummaryCard: some View {
        VStack(spacing: 12) {
            HStack {
                VStack(alignment: .leading, spacing: 2) {
                    Text("Total do Pedido")
                        .font(Font.Pizzaria.caption)
                        .foregroundStyle(Color.Pizzaria.dynamicTextSecondary)

                    Text(String(format: "R$ %.2f", totalAmount))
                        .font(Font.Pizzaria.h1)
                        .foregroundStyle(Color.Pizzaria.primary)
                }

                Spacer()

                VStack(alignment: .trailing, spacing: 2) {
                    Text("Pedido \(orderNumber)")
                        .font(Font.Pizzaria.bodyBold)
                        .foregroundStyle(Color.Pizzaria.dynamicTextMain)

                    Text("\(cartItems.reduce(0) { $0 + $1.quantity }) itens • \(tenant.name)")
                        .font(Font.Pizzaria.caption)
                        .foregroundStyle(Color.Pizzaria.dynamicTextSecondary)
                }
            }
        }
        .padding(18)
        .background(
            RoundedRectangle(cornerRadius: PizzaCornerRadius.xl)
                .fill(Color.Pizzaria.dynamicSurfaceCard)
        )
        .overlay(
            RoundedRectangle(cornerRadius: PizzaCornerRadius.xl)
                .stroke(Color.Pizzaria.dynamicBorder, lineWidth: 1)
        )
    }

    // MARK: - Seletor de Método de Pagamento
    private var paymentMethodSelector: some View {
        VStack(alignment: .leading, spacing: 10) {
            Text("Forma de Pagamento")
                .font(Font.Pizzaria.h3)
                .foregroundStyle(Color.Pizzaria.dynamicTextMain)

            HStack(spacing: 10) {
                methodOptionTab(method: .pix, title: "Pix", icon: "bolt.shield.fill")
                methodOptionTab(method: .creditCard, title: "Cartão", icon: "creditcard.fill")
                methodOptionTab(method: .applePay, title: "Apple Pay", icon: "apple.logo")
            }
        }
    }

    private func methodOptionTab(method: PaymentMethodType, title: String, icon: String) -> some View {
        let isSelected = selectedMethod == method

        return Button {
            withAnimation(.spring(response: 0.35, dampingFraction: 0.75)) {
                selectedMethod = method
                HapticFeedback.selection()
            }
        } label: {
            VStack(spacing: 6) {
                Image(systemName: icon)
                    .font(.system(size: 20, weight: .bold))
                    .foregroundStyle(isSelected ? Color.Pizzaria.primary : Color.Pizzaria.dynamicTextSecondary)

                Text(title)
                    .font(Font.Pizzaria.bodyBold)
                    .foregroundStyle(isSelected ? Color.Pizzaria.primary : Color.Pizzaria.dynamicTextMain)
            }
            .frame(maxWidth: .infinity)
            .padding(.vertical, 14)
            .background(
                RoundedRectangle(cornerRadius: PizzaCornerRadius.lg)
                    .fill(isSelected ? Color.Pizzaria.primary.opacity(0.12) : Color.Pizzaria.dynamicSurfaceCard)
            )
            .overlay(
                RoundedRectangle(cornerRadius: PizzaCornerRadius.lg)
                    .stroke(isSelected ? Color.Pizzaria.primary : Color.Pizzaria.dynamicBorder, lineWidth: isSelected ? 2 : 1)
            )
        }
    }

    // MARK: - Seção Pix Dinâmico
    private var pixSection: some View {
        VStack(spacing: 16) {
            // Cronômetro Regressivo de 15 Minutos em Destaque
            HStack(spacing: 8) {
                Image(systemName: "clock.arrow.circlepath")
                    .font(.system(size: 16, weight: .bold))
                    .foregroundStyle(Color.Pizzaria.primary)

                Text("Expira em:")
                    .font(Font.Pizzaria.caption)
                    .foregroundStyle(Color.Pizzaria.dynamicTextSecondary)

                Text(formattedCountdown)
                    .font(.system(size: 16, weight: .black, design: .monospaced))
                    .foregroundStyle(Color.Pizzaria.primary)
            }
            .padding(.horizontal, 14)
            .padding(.vertical, 8)
            .background(
                Capsule()
                    .fill(Color.Pizzaria.primary.opacity(0.15))
            )
            .overlay(
                Capsule()
                    .stroke(Color.Pizzaria.primary.opacity(0.4), lineWidth: 1)
            )

            // Moldura do QR Code
            ZStack {
                RoundedRectangle(cornerRadius: PizzaCornerRadius.xl)
                    .fill(Color.white)
                    .frame(width: 220, height: 220)
                    .shadow(color: Color.black.opacity(0.12), radius: 10, x: 0, y: 4)

                PixQrCodeShape(payload: pixCode)
                    .fill(Color.black)
                    .frame(width: 190, height: 190)
            }
            .padding(.vertical, 6)

            Text("Abra o app do seu banco ou copie o código abaixo")
                .font(Font.Pizzaria.caption)
                .foregroundStyle(Color.Pizzaria.dynamicTextSecondary)
                .multilineTextAlignment(.center)

            // Caixa do Código Pix
            HStack {
                Text(pixCode)
                    .font(.system(size: 11, weight: .medium, design: .monospaced))
                    .foregroundStyle(Color.Pizzaria.dynamicTextSecondary)
                    .lineLimit(1)
                    .truncationMode(.middle)

                Spacer()
            }
            .padding(12)
            .background(
                RoundedRectangle(cornerRadius: PizzaCornerRadius.md)
                    .fill(Color.Pizzaria.dynamicBackground)
            )
            .overlay(
                RoundedRectangle(cornerRadius: PizzaCornerRadius.md)
                    .stroke(Color.Pizzaria.dynamicBorder, lineWidth: 1)
            )

            // Botão Destacado "Copiar Código Pix"
            Button {
                UIPasteboard.general.string = pixCode
                withAnimation {
                    pixCopied = true
                }
                HapticFeedback.notification(type: .success)
            } label: {
                HStack(spacing: 8) {
                    Image(systemName: pixCopied ? "checkmark" : "doc.on.doc.fill")
                        .font(.system(size: 16, weight: .bold))

                    Text(pixCopied ? "Código Pix Copiado!" : "Copiar Código Pix")
                        .font(Font.Pizzaria.bodyBold)
                }
                .foregroundStyle(Color.white)
                .frame(maxWidth: .infinity)
                .padding(.vertical, 14)
                .background(
                    RoundedRectangle(cornerRadius: PizzaCornerRadius.lg)
                        .fill(pixCopied ? Color.Pizzaria.success : Color.Pizzaria.primary)
                )
            }

            // Botão "Abrir App do meu Banco" (visível após copiar ou sempre acessível)
            if pixCopied {
                Button {
                    openBankingApp()
                } label: {
                    HStack(spacing: 8) {
                        Image(systemName: "building.columns.fill")
                            .font(.system(size: 16, weight: .bold))

                        Text("Abrir App do meu Banco")
                            .font(Font.Pizzaria.bodyBold)
                    }
                    .foregroundStyle(Color.Pizzaria.primary)
                    .frame(maxWidth: .infinity)
                    .padding(.vertical, 14)
                    .background(
                        RoundedRectangle(cornerRadius: PizzaCornerRadius.lg)
                            .fill(Color.Pizzaria.primarySubtle)
                    )
                    .overlay(
                        RoundedRectangle(cornerRadius: PizzaCornerRadius.lg)
                            .stroke(Color.Pizzaria.primary, lineWidth: 1.5)
                    )
                }
                .transition(.opacity.combined(with: .move(edge: .top)))
            }
        }
        .padding(20)
        .background(
            RoundedRectangle(cornerRadius: PizzaCornerRadius.xl)
                .fill(Color.Pizzaria.dynamicSurfaceCard)
        )
        .overlay(
            RoundedRectangle(cornerRadius: PizzaCornerRadius.xl)
                .stroke(Color.Pizzaria.dynamicBorder, lineWidth: 1)
        )
    }

    // MARK: - Seção Cartão de Crédito Nativo
    private var creditCardSection: some View {
        VStack(spacing: 16) {
            // Bandeira Detectada
            HStack {
                Text("Dados do Cartão")
                    .font(Font.Pizzaria.h3)
                    .foregroundStyle(Color.Pizzaria.dynamicTextMain)

                Spacer()

                HStack(spacing: 6) {
                    Image(systemName: detectedBrand.iconName)
                        .font(.system(size: 14))

                    Text(detectedBrand.brandName)
                        .font(.system(size: 11, weight: .bold))
                }
                .padding(.horizontal, 10)
                .padding(.vertical, 5)
                .background(
                    Capsule().fill(detectedBrand.brandColor.opacity(0.18))
                )
                .foregroundStyle(detectedBrand.brandColor)
            }

            // Campo: Número do Cartão
            VStack(alignment: .leading, spacing: 6) {
                Text("Número do Cartão")
                    .font(Font.Pizzaria.caption)
                    .foregroundStyle(Color.Pizzaria.dynamicTextSecondary)

                HStack {
                    Image(systemName: "creditcard")
                        .foregroundStyle(isCardNumberValid ? Color.Pizzaria.success : Color.Pizzaria.primary)

                    TextField("0000 0000 0000 0000", text: $cardNumber)
                        .keyboardType(.numberPad)
                        .focused($focusedField, equals: .number)
                        .font(.system(size: 16, weight: .medium, design: .monospaced))
                        .onChange(of: cardNumber) { _, newValue in
                            let formatted = PaymentValidationUtils.formatCardNumber(newValue)
                            cardNumber = formatted
                            let digits = formatted.filter { $0.isNumber }
                            // Auto-focus para validade quando completar 16 dígitos
                            if digits.count == 16 {
                                focusedField = .expiry
                                HapticFeedback.selection()
                            }
                        }

                    if cardNumber.filter({ $0.isNumber }).count >= 13 {
                        Image(systemName: isCardNumberValid ? "checkmark.circle.fill" : "exclamationmark.circle.fill")
                            .foregroundStyle(isCardNumberValid ? Color.Pizzaria.success : Color.Pizzaria.danger)
                    }
                }
                .padding(14)
                .background(
                    RoundedRectangle(cornerRadius: PizzaCornerRadius.md)
                        .fill(Color.Pizzaria.dynamicBackground)
                )
                .overlay(
                    RoundedRectangle(cornerRadius: PizzaCornerRadius.md)
                        .stroke(
                            isCardNumberValid ? Color.Pizzaria.success :
                            cardNumber.filter({ $0.isNumber }).count == 16 ? Color.Pizzaria.danger :
                            Color.Pizzaria.dynamicBorder,
                            lineWidth: 1
                        )
                )
            }

            // Linha: Validade e CVV com Auto-Focus
            HStack(spacing: 12) {
                // Validade (MM/YY)
                VStack(alignment: .leading, spacing: 6) {
                    Text("Validade (MM/AA)")
                        .font(Font.Pizzaria.caption)
                        .foregroundStyle(Color.Pizzaria.dynamicTextSecondary)

                    TextField("MM/AA", text: $cardExpiry)
                        .keyboardType(.numberPad)
                        .focused($focusedField, equals: .expiry)
                        .font(.system(size: 16, weight: .medium, design: .monospaced))
                        .onChange(of: cardExpiry) { _, newValue in
                            let formatted = PaymentValidationUtils.formatExpiryDate(newValue)
                            cardExpiry = formatted
                            // Auto-focus para CVV quando completar 4 dígitos (MM/YY)
                            if formatted.filter({ $0.isNumber }).count == 4 {
                                focusedField = .cvv
                                HapticFeedback.selection()
                            }
                        }
                        .padding(14)
                        .background(
                            RoundedRectangle(cornerRadius: PizzaCornerRadius.md)
                                .fill(Color.Pizzaria.dynamicBackground)
                        )
                        .overlay(
                            RoundedRectangle(cornerRadius: PizzaCornerRadius.md)
                                .stroke(isExpiryValid ? Color.Pizzaria.success : Color.Pizzaria.dynamicBorder, lineWidth: 1)
                        )
                }

                // CVV
                VStack(alignment: .leading, spacing: 6) {
                    Text("CVV")
                        .font(Font.Pizzaria.caption)
                        .foregroundStyle(Color.Pizzaria.dynamicTextSecondary)

                    SecureField("123", text: $cardCvv)
                        .keyboardType(.numberPad)
                        .focused($focusedField, equals: .cvv)
                        .font(.system(size: 16, weight: .medium, design: .monospaced))
                        .onChange(of: cardCvv) { _, newValue in
                            let clean = String(newValue.filter { $0.isNumber }.prefix(4))
                            cardCvv = clean
                            // Auto-focus para Nome do Titular quando atingir 3 ou 4 dígitos
                            if clean.count >= 3 {
                                focusedField = .holder
                                HapticFeedback.selection()
                            }
                        }
                        .padding(14)
                        .background(
                            RoundedRectangle(cornerRadius: PizzaCornerRadius.md)
                                .fill(Color.Pizzaria.dynamicBackground)
                        )
                        .overlay(
                            RoundedRectangle(cornerRadius: PizzaCornerRadius.md)
                                .stroke(isCvvValid ? Color.Pizzaria.success : Color.Pizzaria.dynamicBorder, lineWidth: 1)
                        )
                }
            }

            // Nome do Titular
            VStack(alignment: .leading, spacing: 6) {
                Text("Nome Impresso no Cartão")
                    .font(Font.Pizzaria.caption)
                    .foregroundStyle(Color.Pizzaria.dynamicTextSecondary)

                HStack {
                    Image(systemName: "person")
                        .foregroundStyle(Color.Pizzaria.primary)

                    TextField("NOME COMPLETO", text: $cardHolderName)
                        .textInputAutocapitalization(.characters)
                        .focused($focusedField, equals: .holder)
                        .font(Font.Pizzaria.bodyMedium)
                }
                .padding(14)
                .background(
                    RoundedRectangle(cornerRadius: PizzaCornerRadius.md)
                        .fill(Color.Pizzaria.dynamicBackground)
                )
                .overlay(
                    RoundedRectangle(cornerRadius: PizzaCornerRadius.md)
                        .stroke(Color.Pizzaria.dynamicBorder, lineWidth: 1)
                )
            }

            HStack(spacing: 8) {
                Image(systemName: "lock.shield.fill")
                    .foregroundStyle(Color.Pizzaria.success)

                Text("Split seguro com tokenização de ponta a ponta")
                    .font(.system(size: 11))
                    .foregroundStyle(Color.Pizzaria.dynamicTextSecondary)
            }
        }
        .padding(20)
        .background(
            RoundedRectangle(cornerRadius: PizzaCornerRadius.xl)
                .fill(Color.Pizzaria.dynamicSurfaceCard)
        )
        .overlay(
            RoundedRectangle(cornerRadius: PizzaCornerRadius.xl)
                .stroke(Color.Pizzaria.dynamicBorder, lineWidth: 1)
        )
    }

    // MARK: - Seção Apple Pay
    private var applePaySection: some View {
        VStack(spacing: 16) {
            Image(systemName: "apple.logo")
                .font(.system(size: 40))
                .foregroundStyle(Color.Pizzaria.dynamicTextMain)

            Text("Apple Pay com Split Automático")
                .font(Font.Pizzaria.h3)
                .foregroundStyle(Color.Pizzaria.dynamicTextMain)

            Text("Pague em 1 toque usando Face ID ou Touch ID. O token criptografado é enviado diretamente ao backend para split do restaurante.")
                .font(Font.Pizzaria.bodyMedium)
                .foregroundStyle(Color.Pizzaria.dynamicTextSecondary)
                .multilineTextAlignment(.center)

            ApplePayButton(type: .buy, style: .black) {
                triggerApplePay()
            }
            .frame(height: 52)
            .padding(.top, 8)
        }
        .padding(24)
        .background(
            RoundedRectangle(cornerRadius: PizzaCornerRadius.xl)
                .fill(Color.Pizzaria.dynamicSurfaceCard)
        )
        .overlay(
            RoundedRectangle(cornerRadius: PizzaCornerRadius.xl)
                .stroke(Color.Pizzaria.dynamicBorder, lineWidth: 1)
        )
    }

    // MARK: - Barra de Ação Inferior
    private var bottomActionBar: some View {
        VStack(spacing: 8) {
            if selectedMethod != .applePay {
                Button {
                    processCheckout()
                } label: {
                    HStack(spacing: 10) {
                        if isProcessing {
                            ProgressView()
                                .tint(Color.white)
                            Text("Processando pagamento...")
                                .font(Font.Pizzaria.bodyBold)
                        } else {
                            Image(systemName: selectedMethod == .pix ? "qrcode" : "creditcard")
                            Text(selectedMethod == .pix ? "Confirmar Pagamento Pix" : "Pagar com Cartão")
                                .font(Font.Pizzaria.bodyBold)
                            Text(String(format: "• R$ %.2f", totalAmount))
                                .font(Font.Pizzaria.bodyBold)
                        }
                    }
                    .foregroundStyle(Color.white)
                    .frame(maxWidth: .infinity)
                    .padding(.vertical, 16)
                    .background(
                        RoundedRectangle(cornerRadius: PizzaCornerRadius.lg)
                            .fill(
                                isProcessing ? Color.Pizzaria.textMutedLight :
                                selectedMethod == .creditCard && !isCreditCardValid ? Color.Pizzaria.textMutedLight :
                                Color.Pizzaria.primary
                            )
                    )
                }
                .disabled(isProcessing || (selectedMethod == .creditCard && !isCreditCardValid))
            }
        }
        .padding(16)
        .background(
            Color.Pizzaria.dynamicSurface
                .ignoresSafeArea(edges: .bottom)
        )
        .pizzaBottomSheetShadow()
    }

    // MARK: - Ações e Lógica
    private func startTimer() {
        Timer.scheduledTimer(withTimeInterval: 1.0, repeats: true) { timer in
            if secondsRemaining > 0 {
                secondsRemaining -= 1
            } else {
                timer.invalidate()
            }
        }
    }

    private func openBankingApp() {
        if let url = URL(string: "bank://"), UIApplication.shared.canOpenURL(url) {
            UIApplication.shared.open(url)
        } else if let fallback = URL(string: "https://pix.bcb.gov.br/") {
            UIApplication.shared.open(fallback)
        }
    }

    private func processCheckout() {
        isProcessing = true
        errorMessage = nil

        Task {
            // Simula autorização e split no backend (POST /api/v1/payments/charge)
            try? await Task.sleep(nanoseconds: 1_200_000_000)
            await MainActor.run {
                isProcessing = false
                HapticFeedback.notification(type: .success)
                onPaymentCompleted(orderId, orderNumber)
            }
        }
    }

    private func triggerApplePay() {
        ApplePayManager.shared.startApplePay(
            totalAmount: totalAmount,
            deliveryFee: deliveryFee,
            orderId: orderId,
            merchantName: tenant.name
        ) { result in
            switch result {
            case .success(let token):
                print("Apple Pay token recebido com sucesso: \(token.prefix(20))...")
                HapticFeedback.notification(type: .success)
                onPaymentCompleted(orderId, orderNumber)
            case .failure(let error):
                self.errorMessage = error.localizedDescription
                HapticFeedback.notification(type: .error)
            }
        }
    }
}

// MARK: - QR Code Canvas Nativo para SwiftUI
public struct PixQrCodeShape: Shape {
    public let payload: String

    public func path(in rect: CGRect) -> Path {
        var path = Path()
        let size = min(rect.width, rect.height)
        let gridCount: CGFloat = 29
        let cellSize = size / gridCount

        func drawFinder(col: CGFloat, row: CGFloat) {
            // Quadrado externo 7x7
            path.addRect(CGRect(x: col * cellSize, y: row * cellSize, width: 7 * cellSize, height: 7 * cellSize))
        }

        drawFinder(col: 0, row: 0)
        drawFinder(col: gridCount - 7, row: 0)
        drawFinder(col: 0, row: gridCount - 7)

        let hash = payload.hashValue
        for r in 0..<Int(gridCount) {
            for c in 0..<Int(gridCount) {
                let inTL = r < 8 && c < 8
                let inTR = r < 8 && c >= Int(gridCount) - 8
                let inBL = r >= Int(gridCount) - 8 && c < 8
                let inTiming = r == 6 || c == 6

                if !inTL && !inTR && !inBL && !inTiming {
                    let bit = ((hash >> ((r * 7 + c) % 31)) & 1) == 1 || (r * c + r + c) % 3 == 0
                    if bit {
                        path.addRect(CGRect(x: CGFloat(c) * cellSize, y: CGFloat(r) * cellSize, width: cellSize, height: cellSize))
                    }
                }
            }
        }

        return path
    }
}
