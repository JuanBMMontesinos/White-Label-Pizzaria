//
//  PizzaBuilderView.swift
//  PizzariaMobile
//
//  Montador Visual de Pizza Interativo em SwiftUI Moderno
//  - Componente interativo desenhado com SwiftUI Shapes (Path / Circle fatiado em arcos angulares)
//  - Picker nativo para escolha de tamanhos com feedback tátil (UIImpactFeedbackGenerator)
//  - Lista de sabores com cards compactos, tags de preço, badges de Oferta Relâmpago e fotos de alta resolução
//  - Seleção de borda e observações individuais por fração + observações gerais
//  - Exibição transparente da regra de cobrança ("Maior Valor" vs "Média Ponderada")
//

import SwiftUI

public struct PizzaBuilderView: View {
    @Environment(\.dismiss) private var dismiss
    @State private var viewModel: PizzaBuilderViewModel
    public var onAddToCart: (ClientCartItem) -> Void

    public init(
        initialFlavor: ClientPizzaFlavor? = nil,
        initialSize: PizzaSize? = nil,
        pricingRule: PricingRuleType = .highest,
        availableSizes: [PizzaSize] = ClientMockData.availableSizes,
        availableCrusts: [CrustOption] = ClientMockData.availableCrusts,
        allFlavors: [ClientPizzaFlavor] = ClientMockData.flavors,
        onAddToCart: @escaping (ClientCartItem) -> Void = { _ in }
    ) {
        self._viewModel = State(initialValue: PizzaBuilderViewModel(
            initialFlavor: initialFlavor,
            initialSize: initialSize,
            pricingRule: pricingRule,
            availableSizes: availableSizes,
            availableCrusts: availableCrusts,
            allFlavors: allFlavors
        ))
        self.onAddToCart = onAddToCart
    }

    public var body: some View {
        NavigationStack {
            ZStack(alignment: .bottom) {
                Color.Pizzaria.dynamicBackground
                    .ignoresSafeArea()

                ScrollView {
                    VStack(spacing: 22) {
                        // 1. Pizza Visual Interativa com Shapes Angulares
                        pizzaVisualSection

                        // 2. Banner Transparente de Regra de Preço (Maior Valor vs Média Ponderada)
                        pricingRuleCalloutCard

                        // 3. Seletor Nativo de Tamanho com Haptic Feedback
                        sizePickerSection

                        // 4. Seleção das Frações / Fatias
                        sliceSlotsControlSection

                        // 5. Catálogo de Sabores para a Fatia Ativa
                        flavorsCatalogSection

                        // 6. Seleção de Borda Recheada
                        crustSelectorSection

                        // 7. Observações Individuais por Fração e Instruções Especiais
                        observationsSection

                        // Espaçamento inferior para a barra de ação
                        Spacer()
                            .frame(height: 110)
                    }
                    .padding(.horizontal, 16)
                    .padding(.top, 12)
                    .padding(.bottom, 24)
                }

                // Barra Inferior de Preço e Ação
                bottomActionBar
            }
            .navigationTitle("Montador de Pizza")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Fechar") {
                        dismiss()
                    }
                    .foregroundStyle(Color.Pizzaria.primary)
                }
            }
        }
    }

    // MARK: - 1. Pizza Visual Interativa

    private var pizzaVisualSection: some View {
        VStack(spacing: 12) {
            // Instrução de Toque
            HStack(spacing: 6) {
                Image(systemName: "hand.tap.fill")
                    .font(.system(size: 13))
                    .foregroundStyle(Color.Pizzaria.primary)

                Text("Toque em uma fatia para definir o sabor")
                    .font(Font.Pizzaria.caption)
                    .foregroundStyle(Color.Pizzaria.dynamicTextSecondary)
            }

            // O Componente Interativo com Shapes Angulares
            InteractivePizzaPieView(
                slots: viewModel.slots,
                selectedSlotIndex: viewModel.selectedSlotIndex,
                crust: viewModel.selectedCrust,
                onSelectSlot: { index in
                    viewModel.selectSlot(index: index)
                }
            )
            .frame(width: 250, height: 250)
            .padding(.vertical, 10)
            .animation(.spring(response: 0.45, dampingFraction: 0.7), value: viewModel.selectedSize)
            .animation(.spring(response: 0.35, dampingFraction: 0.7), value: viewModel.slots)
            .animation(.spring(response: 0.35, dampingFraction: 0.7), value: viewModel.selectedCrust)

            // Resumo dos Sabores Atuais
            ScrollView(.horizontal, showsIndicators: false) {
                HStack(spacing: 8) {
                    ForEach(Array(viewModel.slots.enumerated()), id: \.element.id) { idx, slot in
                        let isCurrent = idx == viewModel.selectedSlotIndex
                        Button {
                            viewModel.selectSlot(index: idx)
                        } label: {
                            HStack(spacing: 6) {
                                Circle()
                                    .fill(slot.flavor?.sliceColor ?? Color.gray)
                                    .frame(width: 10, height: 10)

                                Text("\(slot.fractionLabel): \(slot.flavor?.name ?? "Vazio")")
                                    .font(Font.Pizzaria.caption)
                                    .fontWeight(isCurrent ? .bold : .regular)
                                    .foregroundStyle(isCurrent ? Color.Pizzaria.primary : Color.Pizzaria.dynamicTextSecondary)
                                    .lineLimit(1)
                            }
                            .padding(.horizontal, 10)
                            .padding(.vertical, 6)
                            .background(
                                RoundedRectangle(cornerRadius: PizzaCornerRadius.md)
                                    .fill(isCurrent ? Color.Pizzaria.primarySubtle : Color.Pizzaria.dynamicSurfaceCard)
                            )
                            .overlay(
                                RoundedRectangle(cornerRadius: PizzaCornerRadius.md)
                                    .stroke(isCurrent ? Color.Pizzaria.primary : Color.Pizzaria.dynamicBorder.opacity(0.3), lineWidth: 1)
                            )
                        }
                        .buttonStyle(PlainButtonStyle())
                    }
                }
            }
        }
        .padding(16)
        .background(
            RoundedRectangle(cornerRadius: PizzaCornerRadius.xxl)
                .fill(Color.Pizzaria.dynamicSurfaceCard)
        )
        .overlay(
            RoundedRectangle(cornerRadius: PizzaCornerRadius.xxl)
                .stroke(Color.Pizzaria.dynamicBorder.opacity(0.3), lineWidth: 1)
        )
        .pizzaCardShadow()
    }

    // MARK: - 2. Regra de Cobrança Transparente (Maior Sabor vs Média Ponderada)

    private var pricingRuleCalloutCard: some View {
        let isWeighted = viewModel.pricingRule == .weightedAverage

        return HStack(alignment: .top, spacing: 12) {
            ZStack {
                Circle()
                    .fill(Color.Pizzaria.primarySubtle)
                    .frame(width: 36, height: 36)

                Image(systemName: isWeighted ? "scalemass.fill" : "info.circle.fill")
                    .font(.system(size: 18))
                    .foregroundStyle(Color.Pizzaria.primary)
            }

            VStack(alignment: .leading, spacing: 4) {
                HStack(spacing: 6) {
                    Text(isWeighted ? "Cobrado pela média ponderada dos sabores" : "Cobrado pelo sabor de maior valor")
                        .font(Font.Pizzaria.bodyBold)
                        .foregroundStyle(Color.Pizzaria.dynamicTextMain)

                    Text(viewModel.pricingRule.badgeTitle)
                        .font(.system(size: 10, weight: .bold))
                        .foregroundStyle(Color.Pizzaria.primary)
                        .padding(.horizontal, 6)
                        .padding(.vertical, 2)
                        .background(Capsule().fill(Color.Pizzaria.primarySubtle))
                }

                Text(
                    isWeighted
                        ? "Em pizzas com múltiplos sabores, o valor adicional é calculado pela média proporcional das frações escolhidas."
                        : "Em pizzas meio a meio ou com múltiplos sabores, o adicional cobrado é referente ao sabor mais nobre selecionado."
                )
                .font(Font.Pizzaria.caption)
                .foregroundStyle(Color.Pizzaria.dynamicTextSecondary)
                .fixedSize(horizontal: false, vertical: true)

                if isWeighted {
                    HStack(spacing: 4) {
                        Text("Adicional médio proporcional:")
                            .font(.system(size: 11, weight: .medium))
                            .foregroundStyle(Color.Pizzaria.dynamicTextSecondary)

                        Text(String(format: "+ R$ %.2f", viewModel.flavorAdditionalPrice))
                            .font(.system(size: 11, weight: .bold))
                            .foregroundStyle(Color.Pizzaria.primary)
                    }
                    .padding(.top, 2)
                } else if let highest = viewModel.highestPricedFlavor {
                    HStack(spacing: 4) {
                        Text("Sabor de maior valor:")
                            .font(.system(size: 11, weight: .medium))
                            .foregroundStyle(Color.Pizzaria.dynamicTextSecondary)

                        Text("\(highest.name) (+\(String(format: "R$ %.2f", highest.additionalPrice)))")
                            .font(.system(size: 11, weight: .bold))
                            .foregroundStyle(Color.Pizzaria.primary)
                    }
                    .padding(.top, 2)
                }

                if viewModel.promotionalSavings > 0 {
                    HStack(spacing: 4) {
                        Image(systemName: "bolt.fill")
                            .font(.system(size: 10))
                            .foregroundStyle(Color.Pizzaria.warning)
                        Text(String(format: "Economia Oferta Relâmpago nesta pizza: - R$ %.2f", viewModel.promotionalSavings))
                            .font(.system(size: 11, weight: .bold))
                            .foregroundStyle(Color.Pizzaria.success)
                    }
                    .padding(.top, 2)
                }
            }
        }
        .padding(14)
        .background(
            RoundedRectangle(cornerRadius: PizzaCornerRadius.lg)
                .fill(Color.Pizzaria.primarySubtle.opacity(0.4))
        )
        .overlay(
            RoundedRectangle(cornerRadius: PizzaCornerRadius.lg)
                .stroke(Color.Pizzaria.primary.opacity(0.35), lineWidth: 1)
        )
    }

    // MARK: - 3. Picker Nativo de Tamanho com Haptics

    private var sizePickerSection: some View {
        VStack(alignment: .leading, spacing: 10) {
            HStack {
                Text("Escolha o Tamanho")
                    .font(Font.Pizzaria.h3)
                    .foregroundStyle(Color.Pizzaria.dynamicTextMain)

                Spacer()

                Text(viewModel.selectedSize.diameterDescription)
                    .font(Font.Pizzaria.caption)
                    .foregroundStyle(Color.Pizzaria.primary)
            }

            // Grid de Botões Estilo Segmented iOS com HIG
            HStack(spacing: 8) {
                ForEach(viewModel.availableSizes) { size in
                    let isSelected = size.id == viewModel.selectedSize.id
                    Button {
                        viewModel.selectSize(size)
                    } label: {
                        VStack(spacing: 4) {
                            Text(size.name)
                                .font(Font.Pizzaria.bodyBold)
                                .foregroundStyle(isSelected ? Color.white : Color.Pizzaria.dynamicTextMain)

                            Text("\(size.slices) fatias")
                                .font(.system(size: 11))
                                .foregroundStyle(isSelected ? Color.white.opacity(0.9) : Color.Pizzaria.dynamicTextSecondary)

                            Text(String(format: "R$ %.2f", size.basePrice))
                                .font(.system(size: 11, weight: .bold))
                                .foregroundStyle(isSelected ? Color.white : Color.Pizzaria.primary)
                                .padding(.top, 2)
                        }
                        .frame(maxWidth: .infinity)
                        .padding(.vertical, 12)
                        .background(
                            RoundedRectangle(cornerRadius: PizzaCornerRadius.lg)
                                .fill(isSelected ? Color.Pizzaria.primary : Color.Pizzaria.dynamicSurfaceCard)
                        )
                        .overlay(
                            RoundedRectangle(cornerRadius: PizzaCornerRadius.lg)
                                .stroke(
                                    isSelected ? Color.clear : Color.Pizzaria.dynamicBorder.opacity(0.35),
                                    lineWidth: 1
                                )
                        )
                        .shadow(
                            color: isSelected ? Color.Pizzaria.primary.opacity(0.35) : Color.black.opacity(0.04),
                            radius: isSelected ? 6 : 2,
                            y: 2
                        )
                    }
                    .buttonStyle(PlainButtonStyle())
                    .accessibilityIdentifier("size_\(size.id)")
                }
            }
        }
    }

    // MARK: - 4. Controle das Frações / Fatias

    private var sliceSlotsControlSection: some View {
        VStack(alignment: .leading, spacing: 8) {
            Text("Editando a Fatia:")
                .font(Font.Pizzaria.caption)
                .foregroundStyle(Color.Pizzaria.dynamicTextSecondary)

            ScrollView(.horizontal, showsIndicators: false) {
                HStack(spacing: 10) {
                    ForEach(Array(viewModel.slots.enumerated()), id: \.element.id) { index, slot in
                        let isSelected = index == viewModel.selectedSlotIndex
                        Button {
                            viewModel.selectSlot(index: index)
                        } label: {
                            HStack(spacing: 8) {
                                ZStack {
                                    Circle()
                                        .fill(slot.flavor?.sliceColor ?? Color.gray)
                                        .frame(width: 14, height: 14)

                                    if isSelected {
                                        Circle()
                                            .stroke(Color.white, lineWidth: 2)
                                            .frame(width: 14, height: 14)
                                    }
                                }

                                VStack(alignment: .leading, spacing: 1) {
                                    Text("Lado \(slot.fractionLabel) (#\(index + 1))")
                                        .font(Font.Pizzaria.caption)
                                        .fontWeight(.bold)

                                    Text(slot.flavor?.name ?? "Escolher sabor")
                                        .font(.system(size: 11))
                                        .lineLimit(1)
                                }
                            }
                            .foregroundStyle(isSelected ? Color.white : Color.Pizzaria.dynamicTextMain)
                            .padding(.horizontal, 14)
                            .padding(.vertical, 8)
                            .background(
                                RoundedRectangle(cornerRadius: PizzaCornerRadius.md)
                                    .fill(isSelected ? Color.Pizzaria.primary : Color.Pizzaria.dynamicSurfaceCard)
                            )
                            .overlay(
                                RoundedRectangle(cornerRadius: PizzaCornerRadius.md)
                                    .stroke(isSelected ? Color.clear : Color.Pizzaria.dynamicBorder.opacity(0.3), lineWidth: 1)
                            )
                        }
                        .buttonStyle(PlainButtonStyle())
                        .accessibilityIdentifier("slot_\(index)")
                    }
                }
            }
        }
    }

    // MARK: - 5. Catálogo de Sabores com Cards Compactos e Tags

    private var flavorsCatalogSection: some View {
        VStack(alignment: .leading, spacing: 12) {
            HStack {
                Text("Sabores Disponíveis")
                    .font(Font.Pizzaria.h3)
                    .foregroundStyle(Color.Pizzaria.dynamicTextMain)

                Spacer()

                // Filtro de Categorias em Chips
                ScrollView(.horizontal, showsIndicators: false) {
                    HStack(spacing: 6) {
                        ForEach(FlavorCategory.allCases) { cat in
                            let isSel = cat == viewModel.selectedCategory
                            Button {
                                withAnimation(.spring()) {
                                    viewModel.selectedCategory = cat
                                }
                            } label: {
                                Text(cat.displayName)
                                    .font(Font.Pizzaria.caption)
                                    .fontWeight(isSel ? .bold : .regular)
                                    .foregroundStyle(isSel ? Color.white : Color.Pizzaria.dynamicTextSecondary)
                                    .padding(.horizontal, 10)
                                    .padding(.vertical, 5)
                                    .background(
                                        Capsule()
                                            .fill(isSel ? Color.Pizzaria.primary : Color.Pizzaria.dynamicSurfaceCard)
                                    )
                            }
                            .buttonStyle(PlainButtonStyle())
                        }
                    }
                }
            }

            // Lista de Cards Compactos de Sabores
            LazyVStack(spacing: 10) {
                ForEach(viewModel.filteredFlavors) { flavor in
                    let isAssignedToCurrent = viewModel.slots[viewModel.selectedSlotIndex].flavor?.id == flavor.id

                    Button {
                        viewModel.assignFlavorToCurrentSlot(flavor)
                    } label: {
                        HStack(spacing: 12) {
                            // Foto do Sabor em Alta Resolução
                            AsyncImage(url: URL(string: flavor.imageUrl)) { phase in
                                switch phase {
                                case .success(let image):
                                    image
                                        .resizable()
                                        .scaledToFill()
                                case .empty:
                                    Rectangle().fill(Color.Pizzaria.surfaceLightSubtle)
                                case .failure:
                                    ZStack {
                                        Rectangle().fill(Color.Pizzaria.primarySubtle)
                                        Image(systemName: "fork.knife")
                                            .foregroundStyle(Color.Pizzaria.primary)
                                    }
                                @unknown default:
                                    EmptyView()
                                }
                            }
                            .frame(width: 58, height: 58)
                            .clipShape(RoundedRectangle(cornerRadius: PizzaCornerRadius.md))

                            VStack(alignment: .leading, spacing: 3) {
                                HStack {
                                    Text(flavor.name)
                                        .font(Font.Pizzaria.bodyBold)
                                        .foregroundStyle(Color.Pizzaria.dynamicTextMain)
                                        .lineLimit(1)

                                    if flavor.isFlashSale {
                                        Text("⚡ -\(Int(flavor.discountPercent))% OFF")
                                            .font(.system(size: 10, weight: .bold))
                                            .foregroundStyle(Color.white)
                                            .padding(.horizontal, 6)
                                            .padding(.vertical, 2)
                                            .background(Capsule().fill(Color.Pizzaria.warning))
                                    }

                                    Spacer()

                                    // Tag de Preço do Sabor
                                    if flavor.additionalPrice > 0 {
                                        HStack(spacing: 4) {
                                            if flavor.isFlashSale, let orig = flavor.originalAdditionalPrice, orig > flavor.additionalPrice {
                                                Text(String(format: "+ R$ %.2f", orig))
                                                    .font(.system(size: 10))
                                                    .strikethrough()
                                                    .foregroundStyle(Color.Pizzaria.textMutedLight)
                                            }

                                            Text(String(format: "+ R$ %.2f", flavor.additionalPrice))
                                                .font(Font.Pizzaria.badge)
                                                .foregroundStyle(Color.Pizzaria.primary)
                                                .padding(.horizontal, 6)
                                                .padding(.vertical, 2)
                                                .background(
                                                    Capsule()
                                                        .fill(Color.Pizzaria.primarySubtle)
                                                )
                                        }
                                    } else {
                                        Text("Incluso")
                                            .font(Font.Pizzaria.badge)
                                            .foregroundStyle(Color.Pizzaria.success)
                                            .padding(.horizontal, 6)
                                            .padding(.vertical, 2)
                                            .background(
                                                Capsule()
                                                    .fill(Color.Pizzaria.OrderStatus.deliveredBgLight)
                                            )
                                    }
                                }

                                Text(flavor.description)
                                    .font(Font.Pizzaria.caption)
                                    .foregroundStyle(Color.Pizzaria.dynamicTextSecondary)
                                    .lineLimit(2)
                            }

                            // Indicador de Seleção
                            Image(systemName: isAssignedToCurrent ? "checkmark.circle.fill" : "circle")
                                .font(.system(size: 20))
                                .foregroundStyle(isAssignedToCurrent ? Color.Pizzaria.primary : Color.Pizzaria.dynamicBorder)
                        }
                        .padding(10)
                        .background(
                            RoundedRectangle(cornerRadius: PizzaCornerRadius.lg)
                                .fill(isAssignedToCurrent ? Color.Pizzaria.primarySubtle.opacity(0.3) : Color.Pizzaria.dynamicSurfaceCard)
                        )
                        .overlay(
                            RoundedRectangle(cornerRadius: PizzaCornerRadius.lg)
                                .stroke(
                                    isAssignedToCurrent ? Color.Pizzaria.primary : Color.Pizzaria.dynamicBorder.opacity(0.3),
                                    lineWidth: isAssignedToCurrent ? 1.5 : 1
                                )
                        )
                    }
                    .buttonStyle(PlainButtonStyle())
                    .accessibilityIdentifier("flavor_\(flavor.id)")
                }
            }
        }
    }

    // MARK: - 6. Seleção de Borda

    private var crustSelectorSection: some View {
        VStack(alignment: .leading, spacing: 10) {
            Text("Escolha a Borda Recheada")
                .font(Font.Pizzaria.h3)
                .foregroundStyle(Color.Pizzaria.dynamicTextMain)

            VStack(spacing: 8) {
                ForEach(viewModel.availableCrusts) { crust in
                    let isSelected = crust.id == viewModel.selectedCrust.id
                    Button {
                        viewModel.selectCrust(crust)
                    } label: {
                        HStack {
                            VStack(alignment: .leading, spacing: 2) {
                                Text(crust.name)
                                    .font(Font.Pizzaria.bodyBold)
                                    .foregroundStyle(Color.Pizzaria.dynamicTextMain)

                                Text(crust.description)
                                    .font(Font.Pizzaria.caption)
                                    .foregroundStyle(Color.Pizzaria.dynamicTextSecondary)
                            }

                            Spacer()

                            if crust.additionalPrice > 0 {
                                Text(String(format: "+ R$ %.2f", crust.additionalPrice))
                                    .font(Font.Pizzaria.bodyBold)
                                    .foregroundStyle(Color.Pizzaria.primary)
                            } else {
                                Text("Grátis")
                                    .font(Font.Pizzaria.badge)
                                    .foregroundStyle(Color.Pizzaria.success)
                            }

                            Image(systemName: isSelected ? "checkmark.circle.fill" : "circle")
                                .font(.system(size: 18))
                                .foregroundStyle(isSelected ? Color.Pizzaria.primary : Color.Pizzaria.dynamicBorder)
                                .padding(.leading, 6)
                        }
                        .padding(12)
                        .background(
                            RoundedRectangle(cornerRadius: PizzaCornerRadius.md)
                                .fill(isSelected ? Color.Pizzaria.primarySubtle.opacity(0.3) : Color.Pizzaria.dynamicSurfaceCard)
                        )
                        .overlay(
                            RoundedRectangle(cornerRadius: PizzaCornerRadius.md)
                                .stroke(isSelected ? Color.Pizzaria.primary : Color.Pizzaria.dynamicBorder.opacity(0.25), lineWidth: 1)
                        )
                    }
                    .buttonStyle(PlainButtonStyle())
                }
            }
        }
    }

    // MARK: - 7. Observações Individuais por Fração e Observações Gerais

    private var observationsSection: some View {
        VStack(alignment: .leading, spacing: 12) {
            Text("Observações para a Cozinha")
                .font(Font.Pizzaria.h3)
                .foregroundStyle(Color.Pizzaria.dynamicTextMain)

            // Chips rápidos para a fração selecionada
            ScrollView(.horizontal, showsIndicators: false) {
                HStack(spacing: 8) {
                    quickChipButton(title: "Sem cebola")
                    quickChipButton(title: "Massa bem crocante")
                    quickChipButton(title: "Pouco queijo")
                    quickChipButton(title: "Orégano à parte")
                }
            }

            // Campos individuais por fração (1/2, 1/3, 1/4 ou Inteira)
            ForEach(Array(viewModel.slots.enumerated()), id: \.element.id) { index, slot in
                VStack(alignment: .leading, spacing: 4) {
                    HStack(spacing: 6) {
                        Circle()
                            .fill(slot.flavor?.sliceColor ?? Color.gray)
                            .frame(width: 8, height: 8)

                        Text("Fração \(slot.fractionLabel) (#\(index + 1)) — \(slot.flavor?.name ?? "Sabor não selecionado")")
                            .font(Font.Pizzaria.caption)
                            .fontWeight(.semibold)
                            .foregroundStyle(Color.Pizzaria.dynamicTextSecondary)
                    }

                    TextField(
                        "Ex: tirar cebola desta metade, bem assada...",
                        text: Binding(
                            get: { viewModel.slots[index].notes },
                            set: { viewModel.updateNotes(for: index, notes: $0) }
                        ),
                        axis: .vertical
                    )
                    .lineLimit(2...3)
                    .padding(10)
                    .background(
                        RoundedRectangle(cornerRadius: PizzaCornerRadius.md)
                            .fill(Color.Pizzaria.dynamicSurfaceCard)
                    )
                    .overlay(
                        RoundedRectangle(cornerRadius: PizzaCornerRadius.md)
                            .stroke(
                                index == viewModel.selectedSlotIndex ? Color.Pizzaria.primary.opacity(0.6) : Color.Pizzaria.dynamicBorder.opacity(0.3),
                                lineWidth: 1
                            )
                    )
                    .font(Font.Pizzaria.bodyMedium)
                    .accessibilityIdentifier("slot_observation_\(index)")
                }
            }

            // Observação geral da pizza
            VStack(alignment: .leading, spacing: 4) {
                Text("Observação Geral da Pizza (Opcional)")
                    .font(Font.Pizzaria.caption)
                    .foregroundStyle(Color.Pizzaria.dynamicTextSecondary)

                TextField("Ex: cortar em 8 fatias iguais, enviar sachês...", text: $viewModel.generalNotes, axis: .vertical)
                    .lineLimit(2...3)
                    .padding(10)
                    .background(
                        RoundedRectangle(cornerRadius: PizzaCornerRadius.md)
                            .fill(Color.Pizzaria.dynamicSurfaceCard)
                    )
                    .overlay(
                        RoundedRectangle(cornerRadius: PizzaCornerRadius.md)
                            .stroke(Color.Pizzaria.dynamicBorder.opacity(0.3), lineWidth: 1)
                    )
                    .font(Font.Pizzaria.bodyMedium)
            }
        }
    }

    private func quickChipButton(title: String) -> some View {
        Button {
            HapticFeedback.selection()
            var currentNotes = viewModel.slots[viewModel.selectedSlotIndex].notes
            if currentNotes.isEmpty {
                currentNotes = title
            } else if !currentNotes.contains(title) {
                currentNotes += ", \(title)"
            }
            viewModel.updateNotes(for: viewModel.selectedSlotIndex, notes: currentNotes)
        } label: {
            HStack(spacing: 4) {
                Image(systemName: "plus")
                    .font(.system(size: 10))
                Text(title)
                    .font(Font.Pizzaria.caption)
            }
            .foregroundStyle(Color.Pizzaria.primary)
            .padding(.horizontal, 10)
            .padding(.vertical, 6)
            .background(
                Capsule()
                    .fill(Color.Pizzaria.primarySubtle)
            )
        }
        .buttonStyle(PlainButtonStyle())
    }

    // MARK: - Barra Inferior de Preço e Ação

    private var bottomActionBar: some View {
        VStack(spacing: 10) {
            Divider()

            HStack(spacing: 16) {
                // Stepper de Quantidade
                HStack(spacing: 12) {
                    Button {
                        viewModel.decrementQuantity()
                    } label: {
                        Image(systemName: "minus")
                            .font(.system(size: 14, weight: .bold))
                            .foregroundStyle(viewModel.quantity > 1 ? Color.Pizzaria.primary : Color.gray)
                            .frame(width: 32, height: 32)
                            .background(Circle().fill(Color.Pizzaria.primarySubtle))
                    }
                    .disabled(viewModel.quantity <= 1)

                    Text("\(viewModel.quantity)")
                        .font(Font.Pizzaria.bodyBold)
                        .foregroundStyle(Color.Pizzaria.dynamicTextMain)
                        .frame(minWidth: 20)

                    Button {
                        viewModel.incrementQuantity()
                    } label: {
                        Image(systemName: "plus")
                            .font(.system(size: 14, weight: .bold))
                            .foregroundStyle(Color.Pizzaria.primary)
                            .frame(width: 32, height: 32)
                            .background(Circle().fill(Color.Pizzaria.primarySubtle))
                    }
                }

                // Total e Botão de Adição
                VStack(alignment: .leading, spacing: 2) {
                    HStack(spacing: 4) {
                        Text("Total")
                            .font(.system(size: 11))
                            .foregroundStyle(Color.Pizzaria.dynamicTextSecondary)

                        if viewModel.promotionalSavings > 0 {
                            Text(String(format: "R$ %.2f", viewModel.originalUnitPrice * Double(viewModel.quantity)))
                                .font(.system(size: 10))
                                .strikethrough()
                                .foregroundStyle(Color.Pizzaria.textMutedLight)
                        }
                    }

                    Text(String(format: "R$ %.2f", viewModel.totalPrice))
                        .font(Font.Pizzaria.h2)
                        .foregroundStyle(Color.Pizzaria.primary)
                        .accessibilityIdentifier("total_price")
                }

                Spacer()

                Button {
                    let item = viewModel.buildCartItem()
                    HapticFeedback.notification(type: .success)
                    onAddToCart(item)
                    dismiss()
                } label: {
                    HStack(spacing: 6) {
                        Image(systemName: "bag.badge.plus")
                            .font(.system(size: 14, weight: .bold))
                        Text(viewModel.isAllFlavorsSelected ? "Adicionar ao Carrinho" : "Escolha todos os sabores")
                            .font(Font.Pizzaria.bodyBold)
                    }
                    .padding(.horizontal, 20)
                    .padding(.vertical, 14)
                }
                .buttonStyle(PizzaPrimaryButtonStyle())
                .disabled(!viewModel.isAllFlavorsSelected)
                .accessibilityIdentifier("checkout_button")
            }
            .padding(.horizontal, 16)
            .padding(.bottom, 8)
        }
        .background(
            Color.Pizzaria.dynamicSurface
                .ignoresSafeArea(edges: .bottom)
        )
        .pizzaBottomSheetShadow()
    }
}
