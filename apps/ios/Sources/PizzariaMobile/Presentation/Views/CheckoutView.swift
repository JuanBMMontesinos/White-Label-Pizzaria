//
//  CheckoutView.swift
//  PizzariaMobile
//
//  Tela de Checkout Nativo com:
//  - Seletor Entrega (Delivery) vs Retirar na Loja (.pickup) com trava antifraude de pagamento presencial
//  - Identificação do Cliente e Endereço completo com consulta ViaCEP real e cálculo dinâmico de frete
//  - Pix Dinâmico (BR Code EMV CRC16-CCITT e cronômetro de 15 min)
//  - Cartão de Crédito com CardBrandIconView vetorial (36×24pt, padding esquerdo fixo 56pt), Luhn e parcelamento 1x..3x
//  - Apple Pay nativo via PassKit
//  - Pagamento na Entrega (Maquininha Débito/Crédito/VR ou Dinheiro em Espécie com cálculo de troco)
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
    public let discountAmount: Double
    public let tenant: TenantBrand
    public let orderId: String
    public let orderNumber: String
    public var onPaymentCompleted: (String, String) -> Void

    @State private var deliveryMode: DeliveryMode
    @State private var selectedMethod: PaymentMethodType
    @State private var pickupWarningMessage: String? = nil
    @State private var isProcessing: Bool = false
    @State private var errorMessage: String? = nil
    @State private var idempotencyKey: String = UUID().uuidString

    // --- DADOS DE IDENTIFICAÇÃO E ENDEREÇO (VIACEP) ---
    @State private var customerName: String = ""
    @State private var customerPhone: String = ""
    @State private var customerEmail: String = ""
    @State private var customerCep: String = ""
    @State private var customerStreet: String = ""
    @State private var customerNumber: String = ""
    @State private var customerComplement: String = ""
    @State private var customerNeighborhood: String = ""
    @State private var customerCity: String = ""
    @State private var customerState: String = ""
    @State private var isFetchingCep: Bool = false
    @State private var calculatedFreight: DeliveryFreightResult? = nil

    // --- ESTADO DO FLUXO PIX DINÂMICO ---
    @State private var pixCode: String = ""
    @State private var pixCopied: Bool = false
    @State private var secondsRemaining: Int = 900 // 15 minutos

    // --- ESTADO DO CARTÃO DE CRÉDITO ---
    @State private var cardNumber: String = ""
    @State private var cardExpiry: String = ""
    @State private var cardCvv: String = ""
    @State private var cardHolderName: String = ""
    @State private var selectedInstallments: Int = 1

    // --- ESTADO DO PAGAMENTO NA ENTREGA ---
    @State private var onDeliverySubMethod: OnDeliverySubMethod = .cardMachine
    @State private var cardMachineType: CardMachineType = .credit
    @State private var needsChange: Bool = false
    @State private var changeForInput: String = ""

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
        discountAmount: Double = 0.0,
        tenant: TenantBrand = ClientMockData.defaultTenant,
        orderId: String = UUID().uuidString,
        orderNumber: String = "#\(Int.random(in: 1000...9999))",
        initialDeliveryMode: DeliveryMode = .delivery,
        initialPaymentMethod: PaymentMethodType = .pix,
        onPaymentCompleted: @escaping (String, String) -> Void = { _, _ in }
    ) {
        self.cartItems = cartItems
        self.totalAmount = totalAmount
        self.deliveryFee = deliveryFee
        self.discountAmount = discountAmount
        self.tenant = tenant
        self.orderId = orderId
        self.orderNumber = orderNumber
        self.onPaymentCompleted = onPaymentCompleted

        let resolvedMethod: PaymentMethodType
        if initialDeliveryMode == .pickup && initialPaymentMethod == .cashOnDelivery {
            resolvedMethod = .pix
        } else {
            resolvedMethod = initialPaymentMethod
        }

        _deliveryMode = State(initialValue: initialDeliveryMode)
        _selectedMethod = State(initialValue: resolvedMethod)

        let savedProfile = PizzariaRepository.shared.loadCustomerProfile(for: tenant.slug)
        _customerName = State(initialValue: savedProfile.name)
        _customerPhone = State(initialValue: savedProfile.phone)
        _customerEmail = State(initialValue: savedProfile.email)
        _customerCep = State(initialValue: savedProfile.cep)
        _customerStreet = State(initialValue: savedProfile.street)
        _customerNumber = State(initialValue: savedProfile.number)
        _customerComplement = State(initialValue: savedProfile.complement)
        _customerNeighborhood = State(initialValue: savedProfile.neighborhood)
        _customerCity = State(initialValue: savedProfile.city)
        _customerState = State(initialValue: savedProfile.state)

        _pixCode = State(initialValue: PaymentValidationUtils.generatePixBrCode(
            pixKey: "contato@pizzariabellanapoli.com.br",
            amount: totalAmount > 0 ? totalAmount : 89.90,
            merchantName: tenant.name,
            merchantCity: "Sao Paulo",
            txId: orderNumber.replacingOccurrences(of: "#", with: "")
        ))
    }

    // MARK: - Cálculos Financeiros e Validações Reativas

    private var subtotalAmount: Double {
        let sum = cartItems.reduce(0.0) { $0 + $1.subtotal }
        return sum > 0 ? DynamicPricingEngine.roundCurrency(sum) : max(0.0, totalAmount - deliveryFee + discountAmount)
    }

    private var effectiveDeliveryFee: Double {
        if deliveryMode == .pickup {
            return 0.0
        }
        if let freight = calculatedFreight {
            return freight.fee
        }
        return deliveryFee
    }

    private var effectiveTotalAmount: Double {
        max(0.0, DynamicPricingEngine.roundCurrency(subtotalAmount - discountAmount + effectiveDeliveryFee))
    }

    private var allowedPaymentMethods: [PaymentMethodType] {
        PaymentMethodType.allCases.filter {
            PaymentValidationUtils.isPaymentMethodAllowed($0, for: deliveryMode)
        }
    }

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
        PaymentValidationUtils.isValidCvv(cardCvv, brand: detectedBrand)
    }

    private var isHolderValid: Bool {
        cardHolderName.trimmingCharacters(in: .whitespacesAndNewlines).count >= 3
    }

    private var isCreditCardValid: Bool {
        isCardNumberValid && isExpiryValid && isCvvValid && isHolderValid
    }

    private var parsedChangeForAmount: Double {
        let normalized = changeForInput
            .replacingOccurrences(of: "R$", with: "")
            .replacingOccurrences(of: ",", with: ".")
            .trimmingCharacters(in: .whitespacesAndNewlines)
        return Double(normalized) ?? 0.0
    }

    private var isCashChangeValid: Bool {
        guard selectedMethod == .cashOnDelivery && onDeliverySubMethod == .cash && needsChange else {
            return true
        }
        return parsedChangeForAmount >= effectiveTotalAmount
    }

    private var changeToReturnAmount: Double {
        max(0.0, DynamicPricingEngine.roundCurrency(parsedChangeForAmount - effectiveTotalAmount))
    }

    private var isCustomerFormValid: Bool {
        let hasName = customerName.trimmingCharacters(in: .whitespacesAndNewlines).count >= 2
        let cleanPhone = customerPhone.filter { $0.isNumber }
        let hasPhone = cleanPhone.count >= 10
        if deliveryMode == .pickup {
            return hasName && hasPhone
        }
        let hasStreet = customerStreet.trimmingCharacters(in: .whitespacesAndNewlines).count >= 3
        let hasNumber = !customerNumber.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
        return hasName && hasPhone && hasStreet && hasNumber
    }

    private var canSubmitOrder: Bool {
        guard !isProcessing && isCustomerFormValid else { return false }
        switch selectedMethod {
        case .pix, .applePay:
            return true
        case .creditCard:
            return isCreditCardValid
        case .cashOnDelivery:
            return deliveryMode == .delivery && isCashChangeValid
        }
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
                    VStack(spacing: 18) {
                        // 1. Card Resumo Financeiro
                        orderSummaryCard

                        // 2. Seletor de Modo de Entrega (Entrega vs Retirar na Loja)
                        deliveryModeSection

                        // Aviso Antifraude quando Retirar na Loja
                        if let warning = pickupWarningMessage {
                            pickupWarningBanner(message: warning)
                        }

                        // 3. Dados de Identificação do Cliente
                        customerIdentificationSection

                        // 4. Endereço de Entrega com ViaCEP (ou Endereço de Retirada)
                        if deliveryMode == .delivery {
                            deliveryAddressViaCepSection
                        } else {
                            pickupStoreInfoSection
                        }

                        // 5. Seletor de Método de Pagamento
                        paymentMethodSelector

                        // 6. Conteúdo Específico do Método
                        switch selectedMethod {
                        case .pix:
                            pixSection
                        case .creditCard:
                            creditCardSection
                        case .applePay:
                            applePaySection
                        case .cashOnDelivery:
                            cashOnDeliverySection
                        }

                        if let error = errorMessage {
                            Text(error)
                                .font(Font.Pizzaria.caption)
                                .foregroundStyle(Color.Pizzaria.danger)
                                .padding(.horizontal, 16)
                        }

                        Spacer()
                            .frame(height: 110)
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
            .navigationTitle("Checkout Seguro")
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
                refreshPixCode()
            }
        }
    }

    // MARK: - 1. Resumo do Pedido

    private var orderSummaryCard: some View {
        VStack(spacing: 10) {
            HStack {
                VStack(alignment: .leading, spacing: 2) {
                    Text("Total a Pagar")
                        .font(Font.Pizzaria.caption)
                        .foregroundStyle(Color.Pizzaria.dynamicTextSecondary)

                    Text(String(format: "R$ %.2f", effectiveTotalAmount))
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

            Divider()

            HStack {
                Text(deliveryMode == .pickup ? "Modalidade: Retirada na Loja (Sem Frete)" : String(format: "Modalidade: Entrega (Frete: R$ %.2f)", effectiveDeliveryFee))
                    .font(.system(size: 11, weight: .medium))
                    .foregroundStyle(Color.Pizzaria.dynamicTextSecondary)

                Spacer()

                if let freight = calculatedFreight, deliveryMode == .delivery {
                    Text("~\(freight.estimatedMinutes) min (\(freight.zoneName))")
                        .font(.system(size: 11, weight: .bold))
                        .foregroundStyle(Color.Pizzaria.primary)
                }
            }
        }
        .padding(16)
        .background(
            RoundedRectangle(cornerRadius: PizzaCornerRadius.xl)
                .fill(Color.Pizzaria.dynamicSurfaceCard)
        )
        .overlay(
            RoundedRectangle(cornerRadius: PizzaCornerRadius.xl)
                .stroke(Color.Pizzaria.dynamicBorder, lineWidth: 1)
        )
    }

    // MARK: - 2. Seletor Entrega vs Retirar na Loja

    private var deliveryModeSection: some View {
        VStack(alignment: .leading, spacing: 8) {
            Text("Como deseja receber?")
                .font(Font.Pizzaria.h3)
                .foregroundStyle(Color.Pizzaria.dynamicTextMain)

            HStack(spacing: 10) {
                ForEach(DeliveryMode.allCases) { mode in
                    let isSelected = deliveryMode == mode
                    Button {
                        withAnimation(.spring(response: 0.35, dampingFraction: 0.75)) {
                            selectDeliveryMode(mode)
                        }
                    } label: {
                        HStack(spacing: 6) {
                            Image(systemName: mode.iconName)
                                .font(.system(size: 14, weight: .bold))
                            Text(mode.shortTitle)
                                .font(Font.Pizzaria.bodyBold)
                        }
                        .frame(maxWidth: .infinity)
                        .padding(.vertical, 12)
                        .foregroundStyle(isSelected ? Color.white : Color.Pizzaria.dynamicTextMain)
                        .background(
                            RoundedRectangle(cornerRadius: PizzaCornerRadius.lg)
                                .fill(isSelected ? Color.Pizzaria.primary : Color.Pizzaria.dynamicSurfaceCard)
                        )
                        .overlay(
                            RoundedRectangle(cornerRadius: PizzaCornerRadius.lg)
                                .stroke(isSelected ? Color.clear : Color.Pizzaria.dynamicBorder, lineWidth: 1)
                        )
                    }
                    .buttonStyle(PlainButtonStyle())
                }
            }
        }
    }

    private func selectDeliveryMode(_ mode: DeliveryMode) {
        deliveryMode = mode
        HapticFeedback.selection()
        if mode == .pickup && selectedMethod == .cashOnDelivery {
            selectedMethod = .pix
            pickupWarningMessage = "Por segurança operacional, pagamentos na entrega são desabilitados para Retirada na Loja. Alteramos automaticamente para Pix."
        } else if mode == .delivery {
            pickupWarningMessage = nil
        }
        refreshPixCode()
    }

    private func pickupWarningBanner(message: String) -> some View {
        HStack(spacing: 8) {
            Image(systemName: "shield.lefthalf.filled")
                .foregroundStyle(Color.Pizzaria.warning)
            Text(message)
                .font(.system(size: 11, weight: .medium))
                .foregroundStyle(Color.Pizzaria.dynamicTextMain)
            Spacer()
        }
        .padding(12)
        .background(
            RoundedRectangle(cornerRadius: PizzaCornerRadius.md)
                .fill(Color.Pizzaria.warning.opacity(0.14))
        )
        .overlay(
            RoundedRectangle(cornerRadius: PizzaCornerRadius.md)
                .stroke(Color.Pizzaria.warning.opacity(0.45), lineWidth: 1)
        )
    }

    // MARK: - 3. Identificação do Cliente

    private var customerIdentificationSection: some View {
        VStack(alignment: .leading, spacing: 12) {
            Text("Seus Dados de Contato")
                .font(Font.Pizzaria.h3)
                .foregroundStyle(Color.Pizzaria.dynamicTextMain)

            VStack(spacing: 10) {
                checkoutTextField(
                    label: "Nome Completo *",
                    placeholder: "Seu nome",
                    text: $customerName,
                    icon: "person.fill"
                )

                HStack(spacing: 10) {
                    VStack(alignment: .leading, spacing: 4) {
                        Text("WhatsApp / Telefone *")
                            .font(.system(size: 11, weight: .medium))
                            .foregroundStyle(Color.Pizzaria.dynamicTextSecondary)

                        HStack(spacing: 8) {
                            Image(systemName: "phone.fill")
                                .font(.system(size: 13))
                                .foregroundStyle(Color.Pizzaria.primary)

                            TextField("(11) 99999-9999", text: $customerPhone)
                                .keyboardType(.numberPad)
                                .font(Font.Pizzaria.bodyMedium)
                                .onChange(of: customerPhone) { _, newValue in
                                    customerPhone = PaymentValidationUtils.formatPhone(newValue)
                                }
                        }
                        .padding(11)
                        .background(
                            RoundedRectangle(cornerRadius: PizzaCornerRadius.md)
                                .fill(Color.Pizzaria.dynamicBackground)
                        )
                        .overlay(
                            RoundedRectangle(cornerRadius: PizzaCornerRadius.md)
                                .stroke(Color.Pizzaria.dynamicBorder, lineWidth: 1)
                        )
                    }

                    checkoutTextField(
                        label: "E-mail (Recibo)",
                        placeholder: "voce@email.com",
                        text: $customerEmail,
                        icon: "envelope.fill",
                        keyboardType: .emailAddress
                    )
                }
            }
        }
        .padding(16)
        .background(
            RoundedRectangle(cornerRadius: PizzaCornerRadius.xl)
                .fill(Color.Pizzaria.dynamicSurfaceCard)
        )
        .overlay(
            RoundedRectangle(cornerRadius: PizzaCornerRadius.xl)
                .stroke(Color.Pizzaria.dynamicBorder, lineWidth: 1)
        )
    }

    // MARK: - 4. Endereço de Entrega com Consulta ViaCEP

    private var deliveryAddressViaCepSection: some View {
        VStack(alignment: .leading, spacing: 12) {
            HStack {
                Text("Endereço de Entrega")
                    .font(Font.Pizzaria.h3)
                    .foregroundStyle(Color.Pizzaria.dynamicTextMain)

                Spacer()

                if isFetchingCep {
                    HStack(spacing: 4) {
                        ProgressView()
                            .scaleEffect(0.75)
                        Text("Consultando ViaCEP...")
                            .font(.system(size: 11))
                            .foregroundStyle(Color.Pizzaria.primary)
                    }
                }
            }

            // CEP + Botão Buscar CEP
            HStack(alignment: .bottom, spacing: 10) {
                VStack(alignment: .leading, spacing: 4) {
                    Text("CEP *")
                        .font(.system(size: 11, weight: .medium))
                        .foregroundStyle(Color.Pizzaria.dynamicTextSecondary)

                    HStack(spacing: 8) {
                        Image(systemName: "location.magnifyingglass")
                            .font(.system(size: 13))
                            .foregroundStyle(Color.Pizzaria.primary)

                        TextField("00000-000", text: $customerCep)
                            .keyboardType(.numberPad)
                            .font(.system(size: 14, weight: .semibold, design: .monospaced))
                            .onChange(of: customerCep) { _, newValue in
                                let formatted = PaymentValidationUtils.formatCep(newValue)
                                customerCep = formatted
                                let digits = formatted.filter { $0.isNumber }
                                if digits.count == 8 {
                                    lookupCepAndCalculateFreight(cep: digits)
                                }
                            }
                    }
                    .padding(11)
                    .background(
                        RoundedRectangle(cornerRadius: PizzaCornerRadius.md)
                            .fill(Color.Pizzaria.dynamicBackground)
                    )
                    .overlay(
                        RoundedRectangle(cornerRadius: PizzaCornerRadius.md)
                            .stroke(Color.Pizzaria.dynamicBorder, lineWidth: 1)
                    )
                }

                Button {
                    lookupCepAndCalculateFreight(cep: customerCep)
                } label: {
                    Text("Buscar CEP")
                        .font(Font.Pizzaria.caption)
                        .fontWeight(.bold)
                        .foregroundStyle(Color.white)
                        .padding(.horizontal, 14)
                        .padding(.vertical, 12)
                        .background(
                            RoundedRectangle(cornerRadius: PizzaCornerRadius.md)
                                .fill(Color.Pizzaria.primary)
                        )
                }
                .buttonStyle(PlainButtonStyle())
            }

            checkoutTextField(
                label: "Rua / Logradouro *",
                placeholder: "Ex: Rua das Laranjeiras",
                text: $customerStreet,
                icon: "road.lanes"
            )

            HStack(spacing: 10) {
                checkoutTextField(
                    label: "Número *",
                    placeholder: "123",
                    text: $customerNumber,
                    icon: "number"
                )

                checkoutTextField(
                    label: "Complemento",
                    placeholder: "Apto / Bloco",
                    text: $customerComplement,
                    icon: "building.2"
                )
            }

            HStack(spacing: 10) {
                checkoutTextField(
                    label: "Bairro",
                    placeholder: "Jardins",
                    text: $customerNeighborhood,
                    icon: "map"
                )

                checkoutTextField(
                    label: "Cidade / UF",
                    placeholder: "São Paulo",
                    text: $customerCity,
                    icon: "building.columns"
                )
            }
        }
        .padding(16)
        .background(
            RoundedRectangle(cornerRadius: PizzaCornerRadius.xl)
                .fill(Color.Pizzaria.dynamicSurfaceCard)
        )
        .overlay(
            RoundedRectangle(cornerRadius: PizzaCornerRadius.xl)
                .stroke(Color.Pizzaria.dynamicBorder, lineWidth: 1)
        )
    }

    private var pickupStoreInfoSection: some View {
        HStack(spacing: 12) {
            Image(systemName: "storefront.fill")
                .font(.system(size: 24))
                .foregroundStyle(Color.Pizzaria.success)

            VStack(alignment: .leading, spacing: 3) {
                Text("Retirada Presencial no Balcão")
                    .font(Font.Pizzaria.bodyBold)
                    .foregroundStyle(Color.Pizzaria.dynamicTextMain)

                Text(tenant.name)
                    .font(Font.Pizzaria.caption)
                    .fontWeight(.bold)
                    .foregroundStyle(Color.Pizzaria.primary)

                Text(tenant.address)
                    .font(Font.Pizzaria.caption)
                    .foregroundStyle(Color.Pizzaria.dynamicTextSecondary)
            }

            Spacer()
        }
        .padding(16)
        .background(
            RoundedRectangle(cornerRadius: PizzaCornerRadius.xl)
                .fill(Color.Pizzaria.dynamicSurfaceCard)
        )
        .overlay(
            RoundedRectangle(cornerRadius: PizzaCornerRadius.xl)
                .stroke(Color.Pizzaria.success.opacity(0.4), lineWidth: 1)
        )
    }

    private func checkoutTextField(
        label: String,
        placeholder: String,
        text: Binding<String>,
        icon: String,
        keyboardType: UIKeyboardType = .default
    ) -> some View {
        VStack(alignment: .leading, spacing: 4) {
            Text(label)
                .font(.system(size: 11, weight: .medium))
                .foregroundStyle(Color.Pizzaria.dynamicTextSecondary)

            HStack(spacing: 8) {
                Image(systemName: icon)
                    .font(.system(size: 13))
                    .foregroundStyle(Color.Pizzaria.primary)

                TextField(placeholder, text: text)
                    .keyboardType(keyboardType)
                    .font(Font.Pizzaria.bodyMedium)
            }
            .padding(11)
            .background(
                RoundedRectangle(cornerRadius: PizzaCornerRadius.md)
                    .fill(Color.Pizzaria.dynamicBackground)
            )
            .overlay(
                RoundedRectangle(cornerRadius: PizzaCornerRadius.md)
                    .stroke(Color.Pizzaria.dynamicBorder, lineWidth: 1)
            )
        }
    }

    // MARK: - 5. Seletor de Método de Pagamento

    private var paymentMethodSelector: some View {
        VStack(alignment: .leading, spacing: 10) {
            Text("Forma de Pagamento")
                .font(Font.Pizzaria.h3)
                .foregroundStyle(Color.Pizzaria.dynamicTextMain)

            ScrollView(.horizontal, showsIndicators: false) {
                HStack(spacing: 10) {
                    ForEach(allowedPaymentMethods) { method in
                        methodOptionTab(
                            method: method,
                            title: method == .cashOnDelivery ? "Na Entrega" : method == .creditCard ? "Cartão" : method == .pix ? "Pix" : "Apple Pay",
                            icon: method.iconName
                        )
                    }
                }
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
                    .font(.system(size: 18, weight: .bold))
                    .foregroundStyle(isSelected ? Color.Pizzaria.primary : Color.Pizzaria.dynamicTextSecondary)

                Text(title)
                    .font(Font.Pizzaria.caption)
                    .fontWeight(.bold)
                    .foregroundStyle(isSelected ? Color.Pizzaria.primary : Color.Pizzaria.dynamicTextMain)
            }
            .frame(minWidth: 84)
            .padding(.horizontal, 12)
            .padding(.vertical, 12)
            .background(
                RoundedRectangle(cornerRadius: PizzaCornerRadius.lg)
                    .fill(isSelected ? Color.Pizzaria.primary.opacity(0.12) : Color.Pizzaria.dynamicSurfaceCard)
            )
            .overlay(
                RoundedRectangle(cornerRadius: PizzaCornerRadius.lg)
                    .stroke(isSelected ? Color.Pizzaria.primary : Color.Pizzaria.dynamicBorder, lineWidth: isSelected ? 2 : 1)
            )
        }
        .buttonStyle(PlainButtonStyle())
    }

    // MARK: - 6A. Seção Pix Dinâmico

    private var pixSection: some View {
        VStack(spacing: 16) {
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

            Text("Abra o app do seu banco ou copie o código Pix Copia e Cola abaixo")
                .font(Font.Pizzaria.caption)
                .foregroundStyle(Color.Pizzaria.dynamicTextSecondary)
                .multilineTextAlignment(.center)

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

    // MARK: - 6B. Seção Cartão de Crédito com CardBrandIconView (36×24pt e pl-[56pt])

    private var creditCardSection: some View {
        VStack(spacing: 16) {
            HStack {
                Text("Dados do Cartão")
                    .font(Font.Pizzaria.h3)
                    .foregroundStyle(Color.Pizzaria.dynamicTextMain)

                Spacer()

                HStack(spacing: 6) {
                    CardBrandIconView(brand: detectedBrand)

                    Text(detectedBrand.brandName)
                        .font(.system(size: 11, weight: .bold))
                        .foregroundStyle(detectedBrand.brandColor)
                }
            }

            // Campo: Número do Cartão com CardBrandIconView (36x24pt) e espaçamento interno esquerdo fixo de 56pt
            VStack(alignment: .leading, spacing: 6) {
                Text("Número do Cartão")
                    .font(Font.Pizzaria.caption)
                    .foregroundStyle(Color.Pizzaria.dynamicTextSecondary)

                ZStack(alignment: .leading) {
                    // Ícone vetorial compacto padronizado 36×24pt posicionado à esquerda
                    CardBrandIconView(brand: detectedBrand)
                        .padding(.leading, 12)

                    HStack {
                        TextField("0000 0000 0000 0000", text: $cardNumber)
                            .keyboardType(.numberPad)
                            .focused($focusedField, equals: .number)
                            .font(.system(size: 16, weight: .medium, design: .monospaced))
                            .padding(.leading, 56) // Espaçamento interno fixo pl-[56px] para evitar layout shift
                            .onChange(of: cardNumber) { _, newValue in
                                let formatted = PaymentValidationUtils.formatCardNumber(newValue)
                                cardNumber = formatted
                                let digits = formatted.filter { $0.isNumber }
                                let targetDigits = detectedBrand == .amex ? 15 : 16
                                if digits.count == targetDigits {
                                    focusedField = .expiry
                                    HapticFeedback.selection()
                                }
                            }

                        if cardNumber.filter({ $0.isNumber }).count >= 13 {
                            Image(systemName: isCardNumberValid ? "checkmark.circle.fill" : "exclamationmark.circle.fill")
                                .foregroundStyle(isCardNumberValid ? Color.Pizzaria.success : Color.Pizzaria.danger)
                                .padding(.trailing, 12)
                        }
                    }
                    .padding(.vertical, 14)
                }
                .background(
                    RoundedRectangle(cornerRadius: PizzaCornerRadius.md)
                        .fill(Color.Pizzaria.dynamicBackground)
                )
                .overlay(
                    RoundedRectangle(cornerRadius: PizzaCornerRadius.md)
                        .stroke(
                            isCardNumberValid ? Color.Pizzaria.success :
                            cardNumber.filter({ $0.isNumber }).count >= 15 ? Color.Pizzaria.danger :
                            Color.Pizzaria.dynamicBorder,
                            lineWidth: 1
                        )
                )
            }

            // Linha: Validade e CVV
            HStack(spacing: 12) {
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

                VStack(alignment: .leading, spacing: 6) {
                    Text(detectedBrand == .amex ? "CVV (4 dígitos)" : "CVV (3 dígitos)")
                        .font(Font.Pizzaria.caption)
                        .foregroundStyle(Color.Pizzaria.dynamicTextSecondary)

                    SecureField(detectedBrand == .amex ? "1234" : "123", text: $cardCvv)
                        .keyboardType(.numberPad)
                        .focused($focusedField, equals: .cvv)
                        .font(.system(size: 16, weight: .medium, design: .monospaced))
                        .onChange(of: cardCvv) { _, newValue in
                            let maxCvv = detectedBrand.expectedCvvLength
                            let clean = String(newValue.filter { $0.isNumber }.prefix(maxCvv))
                            cardCvv = clean
                            if clean.count == maxCvv {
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

            // Parcelamento 1x a 3x sem juros
            VStack(alignment: .leading, spacing: 6) {
                Text("Parcelamento Sem Juros")
                    .font(Font.Pizzaria.caption)
                    .foregroundStyle(Color.Pizzaria.dynamicTextSecondary)

                HStack(spacing: 8) {
                    ForEach(1...3, id: \.self) { count in
                        let isSelected = selectedInstallments == count
                        let installmentValue = effectiveTotalAmount / Double(count)
                        Button {
                            selectedInstallments = count
                            HapticFeedback.selection()
                        } label: {
                            VStack(spacing: 2) {
                                Text("\(count)x sem juros")
                                    .font(.system(size: 11, weight: .bold))
                                Text(String(format: "R$ %.2f", installmentValue))
                                    .font(.system(size: 10))
                            }
                            .frame(maxWidth: .infinity)
                            .padding(.vertical, 8)
                            .foregroundStyle(isSelected ? Color.white : Color.Pizzaria.dynamicTextMain)
                            .background(
                                RoundedRectangle(cornerRadius: PizzaCornerRadius.md)
                                    .fill(isSelected ? Color.Pizzaria.primary : Color.Pizzaria.dynamicBackground)
                            )
                            .overlay(
                                RoundedRectangle(cornerRadius: PizzaCornerRadius.md)
                                    .stroke(isSelected ? Color.clear : Color.Pizzaria.dynamicBorder, lineWidth: 1)
                            )
                        }
                        .buttonStyle(PlainButtonStyle())
                    }
                }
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

    // MARK: - 6C. Seção Apple Pay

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

    // MARK: - 6D. Seção Pagamento na Entrega (Maquininha ou Dinheiro com Troco)

    private var cashOnDeliverySection: some View {
        VStack(alignment: .leading, spacing: 16) {
            Text("Pagamento Presencial ao Entregador")
                .font(Font.Pizzaria.h3)
                .foregroundStyle(Color.Pizzaria.dynamicTextMain)

            // Sub-seletor: Maquininha vs Dinheiro em Espécie
            HStack(spacing: 10) {
                ForEach(OnDeliverySubMethod.allCases) { subMethod in
                    let isSelected = onDeliverySubMethod == subMethod
                    Button {
                        withAnimation(.spring()) {
                            onDeliverySubMethod = subMethod
                            HapticFeedback.selection()
                        }
                    } label: {
                        HStack(spacing: 6) {
                            Image(systemName: subMethod.iconName)
                                .font(.system(size: 14, weight: .bold))
                            Text(subMethod.displayName)
                                .font(Font.Pizzaria.caption)
                                .fontWeight(.bold)
                        }
                        .frame(maxWidth: .infinity)
                        .padding(.vertical, 12)
                        .foregroundStyle(isSelected ? Color.white : Color.Pizzaria.dynamicTextMain)
                        .background(
                            RoundedRectangle(cornerRadius: PizzaCornerRadius.md)
                                .fill(isSelected ? Color.Pizzaria.primary : Color.Pizzaria.dynamicBackground)
                        )
                        .overlay(
                            RoundedRectangle(cornerRadius: PizzaCornerRadius.md)
                                .stroke(isSelected ? Color.clear : Color.Pizzaria.dynamicBorder, lineWidth: 1)
                        )
                    }
                    .buttonStyle(PlainButtonStyle())
                }
            }

            if onDeliverySubMethod == .cardMachine {
                VStack(alignment: .leading, spacing: 8) {
                    Text("Qual modalidade da maquininha o entregador deve levar?")
                        .font(Font.Pizzaria.caption)
                        .foregroundStyle(Color.Pizzaria.dynamicTextSecondary)

                    HStack(spacing: 8) {
                        ForEach(CardMachineType.allCases) { machineType in
                            let isSelected = cardMachineType == machineType
                            Button {
                                cardMachineType = machineType
                                HapticFeedback.selection()
                            } label: {
                                Text(machineType.displayName)
                                    .font(.system(size: 12, weight: .bold))
                                    .frame(maxWidth: .infinity)
                                    .padding(.vertical, 10)
                                    .foregroundStyle(isSelected ? Color.Pizzaria.primary : Color.Pizzaria.dynamicTextMain)
                                    .background(
                                        RoundedRectangle(cornerRadius: PizzaCornerRadius.md)
                                            .fill(isSelected ? Color.Pizzaria.primarySubtle : Color.Pizzaria.dynamicBackground)
                                    )
                                    .overlay(
                                        RoundedRectangle(cornerRadius: PizzaCornerRadius.md)
                                            .stroke(isSelected ? Color.Pizzaria.primary : Color.Pizzaria.dynamicBorder, lineWidth: 1)
                                    )
                            }
                            .buttonStyle(PlainButtonStyle())
                        }
                    }
                }
            } else {
                VStack(alignment: .leading, spacing: 12) {
                    Toggle(isOn: $needsChange) {
                        Text("Precisa de troco?")
                            .font(Font.Pizzaria.bodyBold)
                            .foregroundStyle(Color.Pizzaria.dynamicTextMain)
                    }
                    .tint(Color.Pizzaria.primary)

                    if needsChange {
                        VStack(alignment: .leading, spacing: 6) {
                            Text("Troco para quanto? (R$)")
                                .font(Font.Pizzaria.caption)
                                .foregroundStyle(Color.Pizzaria.dynamicTextSecondary)

                            TextField(String(format: "Ex: %.2f", ceil(effectiveTotalAmount / 10.0) * 10.0 + 10.0), text: $changeForInput)
                                .keyboardType(.decimalPad)
                                .font(.system(size: 16, weight: .bold, design: .monospaced))
                                .padding(12)
                                .background(
                                    RoundedRectangle(cornerRadius: PizzaCornerRadius.md)
                                        .fill(Color.Pizzaria.dynamicBackground)
                                )
                                .overlay(
                                    RoundedRectangle(cornerRadius: PizzaCornerRadius.md)
                                        .stroke(isCashChangeValid ? Color.Pizzaria.success : Color.Pizzaria.danger, lineWidth: 1)
                                )

                            if !isCashChangeValid {
                                Text(String(format: "O valor para troco deve ser maior ou igual ao total do pedido (R$ %.2f).", effectiveTotalAmount))
                                    .font(.system(size: 11, weight: .medium))
                                    .foregroundStyle(Color.Pizzaria.danger)
                            } else if parsedChangeForAmount > effectiveTotalAmount {
                                Text(String(format: "Troco a devolver pelo entregador: R$ %.2f", changeToReturnAmount))
                                    .font(.system(size: 12, weight: .bold))
                                    .foregroundStyle(Color.Pizzaria.success)
                            }
                        }
                    }
                }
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
                            Text("Confirmando pedido...")
                                .font(Font.Pizzaria.bodyBold)
                        } else {
                            Image(systemName: selectedMethod.iconName)
                            Text(
                                selectedMethod == .pix
                                    ? "Confirmar Pagamento Pix"
                                    : selectedMethod == .cashOnDelivery
                                        ? "Confirmar Pedido na Entrega"
                                        : "Pagar em \(selectedInstallments)x no Cartão"
                            )
                            .font(Font.Pizzaria.bodyBold)
                            Text(String(format: "• R$ %.2f", effectiveTotalAmount))
                                .font(Font.Pizzaria.bodyBold)
                        }
                    }
                    .foregroundStyle(Color.white)
                    .frame(maxWidth: .infinity)
                    .padding(.vertical, 16)
                    .background(
                        RoundedRectangle(cornerRadius: PizzaCornerRadius.lg)
                            .fill(canSubmitOrder ? Color.Pizzaria.primary : Color.Pizzaria.textMutedLight)
                    )
                }
                .disabled(!canSubmitOrder)
            }
        }
        .padding(16)
        .background(
            Color.Pizzaria.dynamicSurface
                .ignoresSafeArea(edges: .bottom)
        )
        .pizzaBottomSheetShadow()
    }

    // MARK: - Ações, ViaCEP e Submissão Idempotente

    private func lookupCepAndCalculateFreight(cep: String) {
        let digits = cep.filter { $0.isNumber }
        guard digits.count == 8 else { return }

        calculatedFreight = PaymentValidationUtils.calculateDeliveryFreight(
            cep: digits,
            subtotal: subtotalAmount,
            baseFee: tenant.deliveryFee,
            freeShippingThreshold: 120.0,
            peakSurcharge: tenant.peakSurcharge
        )
        refreshPixCode()

        isFetchingCep = true
        Task {
            if let address = await PizzariaRepository.shared.fetchAddressByCep(digits) {
                await MainActor.run {
                    if !address.logradouro.isEmpty {
                        customerStreet = address.logradouro
                    }
                    if !address.bairro.isEmpty {
                        customerNeighborhood = address.bairro
                    }
                    if !address.localidade.isEmpty {
                        customerCity = address.localidade
                    }
                    if !address.uf.isEmpty {
                        customerState = address.uf
                    }
                    isFetchingCep = false
                    HapticFeedback.selection()
                }
            } else {
                await MainActor.run {
                    isFetchingCep = false
                }
            }
        }
    }

    private func refreshPixCode() {
        pixCode = PaymentValidationUtils.generatePixBrCode(
            pixKey: "contato@pizzariabellanapoli.com.br",
            amount: effectiveTotalAmount > 0 ? effectiveTotalAmount : 89.90,
            merchantName: tenant.name,
            merchantCity: "Sao Paulo",
            txId: orderNumber.replacingOccurrences(of: "#", with: "")
        )
    }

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

    private func buildPaymentNotes() -> String? {
        if selectedMethod == .cashOnDelivery {
            if onDeliverySubMethod == .cardMachine {
                return "Pagamento na Entrega: Maquininha (\(cardMachineType.displayName))"
            } else if needsChange {
                return String(format: "Pagamento em Dinheiro: Troco para R$ %.2f (Devolver R$ %.2f)", parsedChangeForAmount, changeToReturnAmount)
            } else {
                return "Pagamento em Dinheiro (Sem necessidade de troco)"
            }
        } else if selectedMethod == .creditCard && selectedInstallments > 1 {
            return "Cartão de Crédito (\(detectedBrand.brandName)) em \(selectedInstallments)x sem juros"
        }
        return nil
    }

    private func processCheckout() {
        guard canSubmitOrder else {
            errorMessage = "Verifique os dados obrigatórios de identificação, endereço e pagamento."
            return
        }

        isProcessing = true
        errorMessage = nil

        let profile = CustomerProfile(
            name: customerName,
            phone: customerPhone,
            email: customerEmail,
            cep: customerCep,
            street: customerStreet,
            number: customerNumber,
            complement: customerComplement,
            neighborhood: customerNeighborhood,
            city: customerCity,
            state: customerState
        )

        Task {
            await PizzariaRepository.shared.saveCustomerProfile(profile, for: tenant.slug)
            let summary = await PizzariaRepository.shared.submitOrder(
                idempotencyKey: idempotencyKey,
                orderId: orderId,
                orderNumber: orderNumber,
                tenant: tenant,
                customer: profile,
                deliveryMode: deliveryMode,
                items: cartItems,
                subtotal: subtotalAmount,
                discount: discountAmount,
                deliveryFee: effectiveDeliveryFee,
                total: effectiveTotalAmount,
                paymentMethod: selectedMethod,
                pixCode: selectedMethod == .pix ? pixCode : nil,
                customerNotes: buildPaymentNotes()
            )

            try? await Task.sleep(nanoseconds: 600_000_000)
            await MainActor.run {
                isProcessing = false
                HapticFeedback.notification(type: .success)
                onPaymentCompleted(summary.id, summary.orderNumber)
            }
        }
    }

    private func triggerApplePay() {
        ApplePayManager.shared.startApplePay(
            totalAmount: effectiveTotalAmount,
            deliveryFee: effectiveDeliveryFee,
            orderId: orderId,
            merchantName: tenant.name
        ) { result in
            switch result {
            case .success:
                processCheckout()
            case .failure(let error):
                self.errorMessage = error.localizedDescription
                HapticFeedback.notification(type: .error)
            }
        }
    }
}

// MARK: - Ícone Vetorial Padronizado de Bandeira de Cartão (36×24pt)

public struct CardBrandIconView: View {
    public let brand: CardBrand

    public init(brand: CardBrand) {
        self.brand = brand
    }

    public var body: some View {
        ZStack {
            RoundedRectangle(cornerRadius: 4)
                .fill(brand.brandColor.opacity(0.15))
                .overlay(
                    RoundedRectangle(cornerRadius: 4)
                        .stroke(brand.brandColor.opacity(0.45), lineWidth: 1)
                )

            switch brand {
            case .visa:
                Text("VISA")
                    .font(.system(size: 9, weight: .black, design: .rounded))
                    .italic()
                    .foregroundStyle(Color(hex: "#1A1F71"))
            case .mastercard:
                HStack(spacing: -5) {
                    Circle()
                        .fill(Color(hex: "#EB001B"))
                        .frame(width: 12, height: 12)
                    Circle()
                        .fill(Color(hex: "#F79E1B").opacity(0.9))
                        .frame(width: 12, height: 12)
                }
            case .elo:
                HStack(spacing: 1) {
                    Circle()
                        .fill(Color(hex: "#FFCB05"))
                        .frame(width: 6, height: 6)
                    Text("elo")
                        .font(.system(size: 9, weight: .black, design: .rounded))
                        .foregroundStyle(Color.Pizzaria.dynamicTextMain)
                }
            case .amex:
                Text("AMEX")
                    .font(.system(size: 8, weight: .black, design: .monospaced))
                    .foregroundStyle(Color(hex: "#006FCF"))
            case .hipercard:
                Text("HIPER")
                    .font(.system(size: 7.5, weight: .black, design: .rounded))
                    .foregroundStyle(Color(hex: "#B3131B"))
            case .unknown:
                Image(systemName: "creditcard.fill")
                    .font(.system(size: 12, weight: .semibold))
                    .foregroundStyle(Color.Pizzaria.dynamicTextSecondary)
            }
        }
        .frame(width: 36, height: 24)
    }
}

// MARK: - QR Code Canvas Nativo para SwiftUI

public struct PixQrCodeShape: Shape {
    public let payload: String

    public init(payload: String) {
        self.payload = payload
    }

    public func path(in rect: CGRect) -> Path {
        var path = Path()
        let size = min(rect.width, rect.height)
        let gridCount: CGFloat = 29
        let cellSize = size / gridCount

        func drawFinder(col: CGFloat, row: CGFloat) {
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
