package br.com.pizzaria.client

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Edit
import androidx.compose.material.icons.filled.Info
import androidx.compose.material.icons.filled.LocalPizza
import androidx.compose.material.icons.filled.Search
import androidx.compose.material.icons.filled.ShoppingBag
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.RadioButton
import androidx.compose.material3.RadioButtonDefaults
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.derivedStateOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil.compose.SubcomposeAsyncImage
import coil.request.CachePolicy
import coil.request.ImageRequest
import java.util.Locale
import kotlin.math.atan2
import kotlin.math.cos
import kotlin.math.sin
import kotlin.math.sqrt

/**
 * Tela 3: Montador Interativo de Pizza Fracionada (PizzaBuilderScreen.kt)
 *
 * Inclui:
 * - Visualizador Gráfico em Canvas Compose: Pizza com fatias divididas (1/1, 1/2, 1/3 ou 1/4),
 *   cores dinâmicas por sabor, borda rústica, destaque da fatia ativa e detecção de toque no quadrante.
 * - Seletor de Tamanhos (Broto, Média, Grande, Gigante) com dados de fatias e limites.
 * - Seletor de Divisão de Sabores (1 a 4 sabores).
 * - Lista de sabores disponíveis com busca e filtro por categoria ("Tradicionais", "Especiais", "Doces").
 * - Seletor de Borda Recheada com acréscimo dinâmico.
 * - Campo de observação por fração.
 * - Barra inferior fixa com recalculo em tempo real e CTA para adicionar ao carrinho.
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun PizzaBuilderScreen(
    initialFlavor: ClientPizzaFlavor? = null,
    sizes: List<PizzaSize> = ClientMockData.availableSizes,
    crusts: List<CrustOption> = ClientMockData.availableCrusts,
    availableFlavors: List<ClientPizzaFlavor> = ClientMockData.flavors,
    pricingRule: PricingRuleType = PricingRuleType.HIGHEST,
    tenantSlug: String = "bella-napoli",
    tenant: TenantBrand? = null,
    onBack: () -> Unit = {},
    onAddToCart: (ClientCartItem) -> Unit = {}
) {
    val resolvedTenant = remember(tenant, tenantSlug) {
        tenant ?: ClientMockData.getTenant(tenantSlug)
    }
    val brandPrimary = remember(resolvedTenant.primaryColorHex) {
        resolvedTenant.primaryColor()
    }
    val brandSecondary = remember(resolvedTenant.secondaryColorHex) {
        resolvedTenant.secondaryColor()
    }
    val surfaceDark = Color(0xFF1B1411)
    val cardBg = Color(0xFF261D19)
    val textMain = Color.White
    val textSec = Color(0xFFDCCAC3)

    // Estado do tamanho selecionado (Default: Grande ou primeiro)
    var selectedSize by remember {
        mutableStateOf(sizes.find { it.name.equals("Grande", ignoreCase = true) } ?: sizes.first())
    }

    // Quantidade de sabores escolhida (1, 2, 3 ou 4)
    var flavorCount by remember { mutableIntStateOf(if (initialFlavor != null) 1 else 2) }

    // Índice do slot/quadrante ativo que está sendo configurado no momento
    var activeSlotIndex by remember { mutableIntStateOf(0) }

    // Lista de frações/slots
    val slots = remember { mutableStateListOf<FractionSlot>() }

    // Borda recheada selecionada (prioriza a borda default se definida)
    var selectedCrust by remember {
        mutableStateOf(crusts.find { it.isDefault } ?: crusts.first())
    }

    // Observação geral da pizza
    var generalNotes by remember { mutableStateOf("") }

    // Filtros de busca de sabor
    var flavorSearch by remember { mutableStateOf("") }
    var selectedCategoryFilter by remember { mutableStateOf(FlavorCategory.TODAS) }

    // Sincroniza a quantidade de slots sempre que flavorCount ou selectedSize mudar
    LaunchedEffect(flavorCount, selectedSize) {
        val clampedCount = flavorCount.coerceIn(1, selectedSize.maxFlavors)
        if (clampedCount != flavorCount) {
            flavorCount = clampedCount
        }

        val fraction = 1f / clampedCount
        val label = when (clampedCount) {
            1 -> "Inteira"
            2 -> "1/2"
            3 -> "1/3"
            else -> "1/4"
        }

        // Preserva sabores já escolhidos se possível
        val currentList = slots.toList()
        slots.clear()
        for (i in 0 until clampedCount) {
            val existing = currentList.getOrNull(i)
            val presetFlavor = if (i == 0 && initialFlavor != null && existing == null) initialFlavor else existing?.flavor
            slots.add(
                FractionSlot(
                    slotIndex = i,
                    fractionLabel = label,
                    fractionValue = fraction,
                    flavor = presetFlavor,
                    notes = existing?.notes ?: ""
                )
            )
        }

        if (activeSlotIndex >= clampedCount) {
            activeSlotIndex = 0
        }
    }

    // Verificação de preenchimento completo de todos os sabores
    val isAllFlavorsSelected by remember {
        derivedStateOf {
            slots.isNotEmpty() && slots.all { it.flavor != null }
        }
    }

    // Cálculo em tempo real do preço total via PizzaPricingEngine (HIGHEST vs WEIGHTED_AVERAGE + Flash Sale):
    val selectedFlavorsList by remember {
        derivedStateOf { slots.mapNotNull { it.flavor } }
    }

    val calculatedPrice by remember {
        derivedStateOf {
            PizzaPricingEngine.calculateTotalUnitPrice(
                size = selectedSize,
                selectedFlavors = selectedFlavorsList,
                crust = selectedCrust,
                pricingRule = pricingRule
            )
        }
    }

    val originalCalculatedPrice by remember {
        derivedStateOf {
            val origBase = PizzaPricingEngine.calculateOriginalBasePizzaPrice(
                size = selectedSize,
                selectedFlavors = selectedFlavorsList,
                pricingRule = pricingRule
            )
            DynamicPricingEngine.roundCurrency(origBase + selectedCrust.additionalPrice)
        }
    }

    val flashSaleSavings by remember {
        derivedStateOf {
            PizzaPricingEngine.calculateProportionalFlashSaleSavings(
                size = selectedSize,
                selectedFlavors = selectedFlavorsList
            )
        }
    }

    // Sabores filtrados na lista
    val filteredFlavors = remember(availableFlavors, flavorSearch, selectedCategoryFilter) {
        availableFlavors.filter { flavor ->
            val matchesCategory = when (selectedCategoryFilter) {
                FlavorCategory.TODAS -> true
                else -> flavor.category == selectedCategoryFilter
            }
            val matchesSearch = if (flavorSearch.isBlank()) {
                true
            } else {
                flavor.name.contains(flavorSearch, ignoreCase = true) ||
                        flavor.description.contains(flavorSearch, ignoreCase = true)
            }
            matchesCategory && matchesSearch
        }
    }

    Surface(
        modifier = Modifier.fillMaxSize(),
        color = Color(0xFF140F0D)
    ) {
        Column(modifier = Modifier.fillMaxSize()) {
            // =================================================================
            // TOP BAR DE NAVEGAÇÃO DO MONTADOR
            // =================================================================
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(surfaceDark)
                    .padding(horizontal = 8.dp, vertical = 8.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                IconButton(onClick = onBack) {
                    Icon(
                        imageVector = Icons.AutoMirrored.Filled.ArrowBack,
                        contentDescription = "Voltar",
                        tint = Color.White
                    )
                }

                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = "Montar Pizza Artesanal",
                        color = textMain,
                        fontSize = 17.sp,
                        fontWeight = FontWeight.Bold
                    )
                    Text(
                        text = "${selectedSize.name} • ${selectedSize.slices} fatias • ${flavorCount} ${if (flavorCount == 1) "sabor" else "sabores"}",
                        color = textSec,
                        fontSize = 12.sp
                    )
                }
            }

            // =================================================================
            // CONTEÚDO ROLÁVEL (LazyColumn com seções)
            // =================================================================
            LazyColumn(
                modifier = Modifier
                    .testTag("builder_lazy_column")
                    .weight(1f)
                    .fillMaxWidth(),
                contentPadding = PaddingValues(16.dp),
                verticalArrangement = Arrangement.spacedBy(20.dp)
            ) {
                // BANNER DA REGRA DE PRECIFICAÇÃO ATIVA (HIGHEST vs WEIGHTED_AVERAGE)
                item {
                    Surface(
                        modifier = Modifier.fillMaxWidth(),
                        shape = RoundedCornerShape(14.dp),
                        color = Color(0xFF281D18),
                        border = androidx.compose.foundation.BorderStroke(1.dp, brandPrimary.copy(alpha = 0.5f))
                    ) {
                        Row(
                            modifier = Modifier.padding(12.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Icon(
                                imageVector = Icons.Default.Info,
                                contentDescription = null,
                                tint = brandPrimary,
                                modifier = Modifier.size(18.dp)
                            )
                            Spacer(modifier = Modifier.width(8.dp))
                            Column(modifier = Modifier.weight(1f)) {
                                Text(
                                    text = "Regra de Preço: ${pricingRule.displayName}",
                                    color = Color.White,
                                    fontSize = 12.sp,
                                    fontWeight = FontWeight.Bold
                                )
                                Text(
                                    text = PizzaPricingEngine.explainPricingRule(
                                        size = selectedSize,
                                        selectedFlavors = selectedFlavorsList,
                                        pricingRule = pricingRule
                                    ),
                                    color = textSec,
                                    fontSize = 11.sp
                                )
                            }
                        }
                    }
                }

                // SEÇÃO 1: VISUALIZADOR GRÁFICO DA PIZZA EM CANVAS COM TOQUE
                item {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(20.dp))
                            .background(cardBg)
                            .border(1.dp, Color(0xFF382B24), RoundedCornerShape(20.dp))
                            .padding(16.dp),
                        horizontalAlignment = Alignment.CenterHorizontally
                    ) {
                        Text(
                            text = "VISUALIZADOR DA PIZZA",
                            color = brandPrimary,
                            fontSize = 11.sp,
                            fontWeight = FontWeight.ExtraBold,
                            letterSpacing = 1.sp
                        )

                        Spacer(modifier = Modifier.height(2.dp))

                        Text(
                            text = "Toque em um quadrante para escolher o sabor",
                            color = textSec,
                            fontSize = 12.sp
                        )

                        Spacer(modifier = Modifier.height(14.dp))

                        // CANVAS DA PIZZA INTERATIVA
                        PizzaCanvasInteractive(
                            slots = slots,
                            activeSlotIndex = activeSlotIndex,
                            onSelectSlot = { tappedIndex ->
                                activeSlotIndex = tappedIndex
                            },
                            modifier = Modifier.size(240.dp)
                        )

                        Spacer(modifier = Modifier.height(16.dp))

                        // LEGENDA / CHIPS DE FRAÇÕES ABAIXO DO CANVAS
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            slots.forEachIndexed { index, slot ->
                                val isActive = index == activeSlotIndex
                                val isFilled = slot.flavor != null

                                Box(
                                    modifier = Modifier
                                        .weight(1f)
                                        .testTag("slot_chip_$index")
                                        .clip(RoundedCornerShape(12.dp))
                                        .background(
                                            if (isActive) brandPrimary.copy(alpha = 0.2f) else Color(0xFF1E1714)
                                        )
                                        .border(
                                            1.5.dp,
                                            if (isActive) brandPrimary else if (isFilled) Color(0xFF22C55E).copy(alpha = 0.6f) else Color(0xFF45362F),
                                            RoundedCornerShape(12.dp)
                                        )
                                        .clickable { activeSlotIndex = index }
                                        .padding(8.dp),
                                    contentAlignment = Alignment.Center
                                ) {
                                    Column(horizontalAlignment = Alignment.CenterHorizontally) {
                                        Row(
                                            verticalAlignment = Alignment.CenterVertically,
                                            horizontalArrangement = Arrangement.spacedBy(4.dp)
                                        ) {
                                            Box(
                                                modifier = Modifier
                                                    .size(8.dp)
                                                    .clip(CircleShape)
                                                    .background(slot.flavor?.sliceColor ?: Color.Gray)
                                            )
                                            Text(
                                                text = "${slot.fractionLabel} ${index + 1}",
                                                color = if (isActive) brandPrimary else Color.White,
                                                fontSize = 11.sp,
                                                fontWeight = FontWeight.Bold
                                            )
                                        }

                                        Spacer(modifier = Modifier.height(2.dp))

                                        Text(
                                            text = slot.flavor?.name ?: "Escolher",
                                            color = if (isFilled) Color(0xFFFFDCC9) else Color(0xFFA08C82),
                                            fontSize = 11.sp,
                                            maxLines = 1,
                                            overflow = TextOverflow.Ellipsis,
                                            textAlign = TextAlign.Center
                                        )
                                    }
                                }
                            }
                        }
                    }
                }

                // SEÇÃO 2: SELETOR DE TAMANHOS (Broto, Média, Grande, Gigante)
                item {
                    Column(modifier = Modifier.fillMaxWidth()) {
                        Text(
                            text = "1. Escolha o Tamanho da Pizza",
                            color = textMain,
                            fontSize = 15.sp,
                            fontWeight = FontWeight.Bold
                        )

                        Spacer(modifier = Modifier.height(10.dp))

                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            sizes.forEach { size ->
                                val isSelected = size.id == selectedSize.id

                                Box(
                                    modifier = Modifier
                                        .weight(1f)
                                        .testTag("size_option_${size.id}")
                                        .clip(RoundedCornerShape(14.dp))
                                        .background(if (isSelected) brandPrimary else cardBg)
                                        .border(
                                            1.dp,
                                            if (isSelected) Color(0xFFFF9D66) else Color(0xFF382B24),
                                            RoundedCornerShape(14.dp)
                                        )
                                        .clickable {
                                            selectedSize = size
                                            if (flavorCount > size.maxFlavors) {
                                                flavorCount = size.maxFlavors
                                            }
                                        }
                                        .padding(vertical = 12.dp, horizontal = 6.dp),
                                    contentAlignment = Alignment.Center
                                ) {
                                    Column(horizontalAlignment = Alignment.CenterHorizontally) {
                                        Text(
                                            text = size.name,
                                            color = if (isSelected) Color.White else textMain,
                                            fontSize = 13.sp,
                                            fontWeight = FontWeight.Bold
                                        )
                                        Spacer(modifier = Modifier.height(2.dp))
                                        Text(
                                            text = "${size.slices} fatias",
                                            color = if (isSelected) Color(0xFFFFECE3) else textSec,
                                            fontSize = 10.sp
                                        )
                                        Spacer(modifier = Modifier.height(4.dp))
                                        Text(
                                            text = String.format(Locale("pt", "BR"), "R$ %.2f", size.basePrice),
                                            color = if (isSelected) Color.White else brandPrimary,
                                            fontSize = 12.sp,
                                            fontWeight = FontWeight.ExtraBold
                                        )
                                    }
                                }
                            }
                        }
                    }
                }

                // SEÇÃO 3: SELETOR DE QUANTIDADE DE SABORES (DIVISÃO)
                item {
                    Column(modifier = Modifier.fillMaxWidth()) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text(
                                text = "2. Divisão de Sabores",
                                color = textMain,
                                fontSize = 15.sp,
                                fontWeight = FontWeight.Bold
                            )
                            Text(
                                text = "Máx ${selectedSize.maxFlavors} para ${selectedSize.name}",
                                color = textSec,
                                fontSize = 11.sp
                            )
                        }

                        Spacer(modifier = Modifier.height(10.dp))

                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            (1..selectedSize.maxFlavors).forEach { count ->
                                val isSelected = flavorCount == count
                                val label = when (count) {
                                    1 -> "1 Sabor"
                                    2 -> "2 (1/2 cada)"
                                    3 -> "3 (1/3 cada)"
                                    else -> "4 (1/4 cada)"
                                }

                                Box(
                                    modifier = Modifier
                                        .weight(1f)
                                        .testTag("flavor_count_$count")
                                        .clip(RoundedCornerShape(12.dp))
                                        .background(if (isSelected) brandPrimary else cardBg)
                                        .border(
                                            1.dp,
                                            if (isSelected) Color(0xFFFF9D66) else Color(0xFF382B24),
                                            RoundedCornerShape(12.dp)
                                        )
                                        .clickable { flavorCount = count }
                                        .padding(vertical = 10.dp),
                                    contentAlignment = Alignment.Center
                                ) {
                                    Text(
                                        text = label,
                                        color = if (isSelected) Color.White else textSec,
                                        fontSize = 11.sp,
                                        fontWeight = if (isSelected) FontWeight.Bold else FontWeight.Medium,
                                        textAlign = TextAlign.Center
                                    )
                                }
                            }
                        }
                    }
                }

                // SEÇÃO 4: SELEÇÃO DO SABOR PARA O QUADRANTE ATIVO
                item {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(20.dp))
                            .background(cardBg)
                            .border(1.dp, Color(0xFF382B24), RoundedCornerShape(20.dp))
                            .padding(16.dp)
                    ) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.SpaceBetween
                        ) {
                            Column {
                                Text(
                                    text = "3. Escolha o sabor para a Fração ${activeSlotIndex + 1} (${slots.getOrNull(activeSlotIndex)?.fractionLabel ?: ""})",
                                    color = textMain,
                                    fontSize = 14.sp,
                                    fontWeight = FontWeight.Bold
                                )
                                Text(
                                    text = "Sabor atual: ${slots.getOrNull(activeSlotIndex)?.flavor?.name ?: "Nenhum selecionado"}",
                                    color = brandPrimary,
                                    fontSize = 12.sp,
                                    fontWeight = FontWeight.SemiBold
                                )
                            }
                        }

                        Spacer(modifier = Modifier.height(12.dp))

                        // Campo de Busca de Sabores
                        OutlinedTextField(
                            value = flavorSearch,
                            onValueChange = { flavorSearch = it },
                            placeholder = { Text("Filtrar sabor...", color = Color(0xFF8A6B60), fontSize = 12.sp) },
                            leadingIcon = { Icon(Icons.Default.Search, contentDescription = null, tint = brandPrimary) },
                            trailingIcon = {
                                if (flavorSearch.isNotEmpty()) {
                                    IconButton(onClick = { flavorSearch = "" }) {
                                        Icon(Icons.Default.Close, contentDescription = null, tint = Color.Gray)
                                    }
                                }
                            },
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(48.dp),
                            shape = RoundedCornerShape(12.dp),
                            colors = OutlinedTextFieldDefaults.colors(
                                focusedContainerColor = surfaceDark,
                                unfocusedContainerColor = surfaceDark,
                                focusedBorderColor = brandPrimary,
                                unfocusedBorderColor = Color(0xFF3A2D29),
                                focusedTextColor = Color.White,
                                unfocusedTextColor = Color.White
                            ),
                            singleLine = true
                        )

                        Spacer(modifier = Modifier.height(10.dp))

                        // Filtro de categorias ("Tradicionais", "Especiais", "Doces")
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(6.dp)
                        ) {
                            listOf(
                                FlavorCategory.TODAS,
                                FlavorCategory.TRADICIONAIS,
                                FlavorCategory.ESPECIAIS,
                                FlavorCategory.DOCES
                            ).forEach { cat ->
                                val isCatSelected = selectedCategoryFilter == cat
                                Box(
                                    modifier = Modifier
                                        .clip(RoundedCornerShape(12.dp))
                                        .background(if (isCatSelected) brandPrimary else Color(0xFF1E1714))
                                        .clickable { selectedCategoryFilter = cat }
                                        .padding(horizontal = 10.dp, vertical = 6.dp)
                                ) {
                                    Text(
                                        text = cat.displayName,
                                        color = if (isCatSelected) Color.White else textSec,
                                        fontSize = 11.sp,
                                        fontWeight = if (isCatSelected) FontWeight.Bold else FontWeight.Normal
                                    )
                                }
                            }
                        }

                        Spacer(modifier = Modifier.height(14.dp))

                        // Lista vertical de sabores
                        Column(
                            modifier = Modifier.fillMaxWidth(),
                            verticalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            filteredFlavors.forEach { flavor ->
                                val isChosenForActiveSlot = slots.getOrNull(activeSlotIndex)?.flavor?.id == flavor.id
                                val isChosenInOtherSlot = slots.any { it.slotIndex != activeSlotIndex && it.flavor?.id == flavor.id }

                                Row(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .testTag("flavor_card_${flavor.id}")
                                        .clip(RoundedCornerShape(14.dp))
                                        .background(
                                            if (isChosenForActiveSlot) Color(0xFF3D271D) else Color(0xFF1F1714)
                                        )
                                        .border(
                                            1.dp,
                                            if (isChosenForActiveSlot) brandPrimary else Color(0xFF332620),
                                            RoundedCornerShape(14.dp)
                                        )
                                        .clickable {
                                            // Atualiza sabor do slot ativo
                                            if (activeSlotIndex in slots.indices) {
                                                val currentSlot = slots[activeSlotIndex]
                                                slots[activeSlotIndex] = currentSlot.copy(flavor = flavor)
                                            }
                                            // Avança automaticamente para o próximo slot vazio (se houver)
                                            val nextEmpty = slots.find { it.flavor == null }
                                            if (nextEmpty != null) {
                                                activeSlotIndex = nextEmpty.slotIndex
                                            }
                                        }
                                        .padding(10.dp),
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    // Ponto colorido indicador da fatia
                                    Box(
                                        modifier = Modifier
                                            .size(24.dp)
                                            .clip(CircleShape)
                                            .background(flavor.sliceColor),
                                        contentAlignment = Alignment.Center
                                    ) {
                                        if (isChosenForActiveSlot) {
                                            Icon(
                                                imageVector = Icons.Default.Check,
                                                contentDescription = null,
                                                tint = Color.White,
                                                modifier = Modifier.size(16.dp)
                                            )
                                        }
                                    }

                                    Spacer(modifier = Modifier.width(10.dp))

                                    Column(modifier = Modifier.weight(1f)) {
                                        Row(verticalAlignment = Alignment.CenterVertically) {
                                            Text(
                                                text = flavor.name,
                                                color = textMain,
                                                fontSize = 13.sp,
                                                fontWeight = FontWeight.Bold
                                            )
                                            if (flavor.additionalPrice > 0.0) {
                                                Spacer(modifier = Modifier.width(6.dp))
                                                Text(
                                                    text = String.format(Locale("pt", "BR"), "(+ R$ %.2f)", flavor.additionalPrice),
                                                    color = Color(0xFFFF9D66),
                                                    fontSize = 11.sp,
                                                    fontWeight = FontWeight.Bold
                                                )
                                            }
                                            if (flavor.isFlashSale && flavor.discountPercent > 0) {
                                                Spacer(modifier = Modifier.width(6.dp))
                                                Box(
                                                    modifier = Modifier
                                                        .clip(RoundedCornerShape(6.dp))
                                                        .background(Color(0xFFF59E0B))
                                                        .padding(horizontal = 5.dp, vertical = 1.dp)
                                                ) {
                                                    Text(
                                                        text = "⚡ -${flavor.discountPercent}%",
                                                        color = Color(0xFF1E130C),
                                                        fontSize = 9.sp,
                                                        fontWeight = FontWeight.ExtraBold
                                                    )
                                                }
                                            }
                                        }
                                        Spacer(modifier = Modifier.height(2.dp))
                                        Text(
                                            text = flavor.description,
                                            color = textSec,
                                            fontSize = 11.sp,
                                            maxLines = 1,
                                            overflow = TextOverflow.Ellipsis
                                        )
                                    }

                                    Spacer(modifier = Modifier.width(8.dp))

                                    Button(
                                        onClick = {
                                            if (activeSlotIndex in slots.indices) {
                                                val currentSlot = slots[activeSlotIndex]
                                                slots[activeSlotIndex] = currentSlot.copy(flavor = flavor)
                                            }
                                            val nextEmpty = slots.find { it.flavor == null }
                                            if (nextEmpty != null) {
                                                activeSlotIndex = nextEmpty.slotIndex
                                            }
                                        },
                                        modifier = Modifier.testTag("flavor_choose_btn_${flavor.id}"),
                                        colors = ButtonDefaults.buttonColors(
                                            containerColor = if (isChosenForActiveSlot) brandPrimary else Color(0xFF362721),
                                            contentColor = Color.White
                                        ),
                                        shape = RoundedCornerShape(10.dp),
                                        contentPadding = PaddingValues(horizontal = 10.dp, vertical = 4.dp)
                                    ) {
                                        Text(
                                            text = if (isChosenForActiveSlot) "Selecionado" else "Escolher",
                                            fontSize = 11.sp,
                                            fontWeight = FontWeight.Bold
                                        )
                                    }
                                }
                            }
                        }
                    }
                }

                // SEÇÃO 5: SELETOR DE BORDA RECHEADA
                item {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(20.dp))
                            .background(cardBg)
                            .border(1.dp, Color(0xFF382B24), RoundedCornerShape(20.dp))
                            .padding(16.dp)
                    ) {
                        Text(
                            text = "4. Escolha a Borda Recheada",
                            color = textMain,
                            fontSize = 15.sp,
                            fontWeight = FontWeight.Bold
                        )

                        Spacer(modifier = Modifier.height(10.dp))

                        crusts.forEach { crust ->
                            val isCrustSelected = selectedCrust.id == crust.id

                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .clip(RoundedCornerShape(12.dp))
                                    .background(if (isCrustSelected) Color(0xFF332018) else Color.Transparent)
                                    .clickable { selectedCrust = crust }
                                    .padding(vertical = 8.dp, horizontal = 4.dp),
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                RadioButton(
                                    selected = isCrustSelected,
                                    onClick = { selectedCrust = crust },
                                    colors = RadioButtonDefaults.colors(
                                        selectedColor = brandPrimary,
                                        unselectedColor = Color(0xFF8A6B60)
                                    )
                                )

                                Spacer(modifier = Modifier.width(6.dp))

                                Column(modifier = Modifier.weight(1f)) {
                                    Text(
                                        text = crust.name,
                                        color = textMain,
                                        fontSize = 13.sp,
                                        fontWeight = if (isCrustSelected) FontWeight.Bold else FontWeight.Medium
                                    )
                                    Text(
                                        text = crust.description,
                                        color = textSec,
                                        fontSize = 11.sp
                                    )
                                }

                                Text(
                                    text = if (crust.additionalPrice == 0.0) "Grátis" else String.format(Locale("pt", "BR"), "+ R$ %.2f", crust.additionalPrice),
                                    color = if (crust.additionalPrice > 0) Color(0xFFFF9D66) else Color(0xFF22C55E),
                                    fontSize = 12.sp,
                                    fontWeight = FontWeight.Bold
                                )
                            }
                        }
                    }
                }

                // SEÇÃO 6: CAMPO DE OBSERVAÇÃO POR FRAÇÃO
                item {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(20.dp))
                            .background(cardBg)
                            .border(1.dp, Color(0xFF382B24), RoundedCornerShape(20.dp))
                            .padding(16.dp)
                    ) {
                        Text(
                            text = "5. Observações por Fração",
                            color = textMain,
                            fontSize = 15.sp,
                            fontWeight = FontWeight.Bold
                        )

                        Spacer(modifier = Modifier.height(4.dp))

                        Text(
                            text = "Ex: Lado da Calabresa sem cebola, borda bem tostada, etc.",
                            color = textSec,
                            fontSize = 11.sp
                        )

                        Spacer(modifier = Modifier.height(10.dp))

                        slots.forEachIndexed { idx, slot ->
                            Column(modifier = Modifier.padding(bottom = 8.dp)) {
                                Text(
                                    text = "Obs. Fração ${idx + 1} (${slot.flavor?.name ?: "Fração ${idx + 1}"}):",
                                    color = brandPrimary,
                                    fontSize = 11.sp,
                                    fontWeight = FontWeight.SemiBold
                                )

                                Spacer(modifier = Modifier.height(4.dp))

                                OutlinedTextField(
                                    value = slot.notes,
                                    onValueChange = { newNote ->
                                        slots[idx] = slot.copy(notes = newNote)
                                    },
                                    placeholder = {
                                        Text("Instruções de preparo para este lado...", color = Color(0xFF7A6056), fontSize = 12.sp)
                                    },
                                    modifier = Modifier.fillMaxWidth(),
                                    shape = RoundedCornerShape(12.dp),
                                    colors = OutlinedTextFieldDefaults.colors(
                                        focusedContainerColor = surfaceDark,
                                        unfocusedContainerColor = surfaceDark,
                                        focusedBorderColor = brandPrimary,
                                        unfocusedBorderColor = Color(0xFF3A2D29),
                                        focusedTextColor = Color.White,
                                        unfocusedTextColor = Color.White
                                    ),
                                    maxLines = 2
                                )
                            }
                        }

                        Spacer(modifier = Modifier.height(6.dp))

                        Text(
                            text = "Observação Geral da Pizza:",
                            color = textMain,
                            fontSize = 11.sp,
                            fontWeight = FontWeight.SemiBold
                        )

                        Spacer(modifier = Modifier.height(4.dp))

                        OutlinedTextField(
                            value = generalNotes,
                            onValueChange = { generalNotes = it },
                            placeholder = {
                                Text("Ex: Cortar em 8 fatias iguais, bem assada...", color = Color(0xFF7A6056), fontSize = 12.sp)
                            },
                            modifier = Modifier.fillMaxWidth(),
                            shape = RoundedCornerShape(12.dp),
                            colors = OutlinedTextFieldDefaults.colors(
                                focusedContainerColor = surfaceDark,
                                unfocusedContainerColor = surfaceDark,
                                focusedBorderColor = brandPrimary,
                                unfocusedBorderColor = Color(0xFF3A2D29),
                                focusedTextColor = Color.White,
                                unfocusedTextColor = Color.White
                            ),
                            maxLines = 2
                        )
                    }
                }
            }

            // =================================================================
            // BARRA INFERIOR FIXA COM RECALCULO E BOTÃO ADICIONAR AO CARRINHO
            // =================================================================
            Surface(
                modifier = Modifier.fillMaxWidth(),
                color = surfaceDark,
                shadowElevation = 8.dp
            ) {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 16.dp, vertical = 12.dp)
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column {
                            Text(
                                text = "Total da Pizza",
                                color = textSec,
                                fontSize = 11.sp
                            )
                            if (flashSaleSavings > 0.0) {
                                Text(
                                    text = String.format(Locale("pt", "BR"), "Economia ⚡ -R$ %.2f", flashSaleSavings),
                                    color = Color(0xFFFBBF24),
                                    fontSize = 10.sp,
                                    fontWeight = FontWeight.Bold
                                )
                            }
                            Text(
                                text = String.format(Locale("pt", "BR"), "R$ %.2f", calculatedPrice),
                                color = Color.White,
                                fontSize = 20.sp,
                                fontWeight = FontWeight.ExtraBold,
                                modifier = Modifier.testTag("total_price_text")
                            )
                        }

                        // Botão Adicionar ao Carrinho
                        Button(
                            modifier = Modifier.testTag("add_to_cart_button"),
                            onClick = {
                                if (isAllFlavorsSelected) {
                                    val flavorSummary = slots.joinToString(" + ") {
                                        "${if (slots.size > 1) "${it.fractionLabel} " else ""}${it.flavor?.name}"
                                    }
                                    val fractionObsMap = slots
                                        .filter { it.notes.isNotBlank() }
                                        .associate { it.slotIndex to it.notes.trim() }
                                    val cartItem = ClientCartItem(
                                        tenantSlug = TenantResolver.normalizeTenantSlug(tenantSlug),
                                        title = "Pizza ${selectedSize.name} ($flavorSummary)",
                                        size = selectedSize,
                                        crust = selectedCrust,
                                        fractions = slots.toList(),
                                        fractionObservations = fractionObsMap,
                                        generalNotes = generalNotes.trim(),
                                        quantity = 1,
                                        unitPrice = calculatedPrice,
                                        originalUnitPrice = originalCalculatedPrice,
                                        isFlashSale = flashSaleSavings > 0.0,
                                        savingsAmount = flashSaleSavings,
                                        imageUrl = slots.firstOrNull()?.flavor?.imageUrl
                                            ?: "https://images.unsplash.com/photo-1513104890138-7c749659a591?auto=format&fit=crop&w=600&q=80"
                                    )
                                    onAddToCart(cartItem)
                                }
                            },
                            enabled = isAllFlavorsSelected,
                            colors = ButtonDefaults.buttonColors(
                                containerColor = brandPrimary,
                                contentColor = Color.White,
                                disabledContainerColor = Color(0xFF42332C),
                                disabledContentColor = Color(0xFF8A6B60)
                            ),
                            shape = RoundedCornerShape(14.dp),
                            contentPadding = PaddingValues(horizontal = 20.dp, vertical = 12.dp)
                        ) {
                            Icon(
                                imageVector = Icons.Default.ShoppingBag,
                                contentDescription = null,
                                modifier = Modifier.size(18.dp)
                            )
                            Spacer(modifier = Modifier.width(8.dp))
                            Text(
                                text = if (isAllFlavorsSelected) "Adicionar ao Carrinho" else "Escolha todos os sabores",
                                fontSize = 13.sp,
                                fontWeight = FontWeight.Bold
                            )
                        }
                    }
                }
            }
        }
    }
}

/**
 * Visualizador Gráfico em Canvas Compose da Pizza Fracionada
 *
 * Desenha a massa no forno a lenha, o queijo derretido, divide as fatias proporcionalmente
 * aos sabores configurados e altera as cores dos quadrantes em tempo real.
 * Suporta toque no canvas para selecionar o quadrante ativo.
 */
@Composable
fun PizzaCanvasInteractive(
    slots: List<FractionSlot>,
    activeSlotIndex: Int,
    onSelectSlot: (Int) -> Unit,
    modifier: Modifier = Modifier
) {
    val infiniteTransition = rememberInfiniteTransition(label = "pulse_active_wedge")
    val pulseAlpha by infiniteTransition.animateFloat(
        initialValue = 0.4f,
        targetValue = 0.95f,
        animationSpec = infiniteRepeatable(
            animation = tween(900, easing = FastOutSlowInEasing),
            repeatMode = RepeatMode.Reverse
        ),
        label = "pulse_alpha"
    )

    Canvas(
        modifier = modifier
            .pointerInput(slots.size) {
                detectTapGestures { offset ->
                    val cx = size.width.toFloat() / 2f
                    val cy = size.height.toFloat() / 2f
                    val dx = offset.x - cx
                    val dy = offset.y - cy
                    val distance = sqrt(dx * dx + dy * dy)
                    val minDim = minOf(size.width, size.height).toFloat()
                    val radius = (minDim / 2f) * 0.92f

                    if (distance <= radius && slots.isNotEmpty()) {
                        // Calcula ângulo em graus a partir das 12h (-90 graus)
                        var angleDeg = Math.toDegrees(atan2(dy.toDouble(), dx.toDouble())).toFloat()
                        // Normaliza para [0, 360) a partir do topo (-90°)
                        val normalizedAngle = (angleDeg - (-90f) + 360f) % 360f
                        val sliceDeg = 360f / slots.size
                        val tappedSlot = (normalizedAngle / sliceDeg).toInt().coerceIn(0, slots.size - 1)
                        onSelectSlot(tappedSlot)
                    }
                }
            }
    ) {
        val cx = size.width / 2f
        val cy = size.height / 2f
        val centerOffset = Offset(cx, cy)
        val outerRadius = (size.minDimension / 2f) * 0.92f
        val crustThickness = outerRadius * 0.16f
        val innerRadius = outerRadius - crustThickness
        val count = slots.size.coerceAtLeast(1)
        val sweepAngle = 360f / count

        // 1. Borda Dourada Crocante de Forno a Lenha (Neapolitan Wood-fired Crust)
        drawCircle(
            brush = Brush.radialGradient(
                colors = listOf(
                    Color(0xFFE59866),
                    Color(0xFFC06D32),
                    Color(0xFF873600),
                    Color(0xFF4E1D05)
                ),
                center = centerOffset,
                radius = outerRadius
            ),
            radius = outerRadius,
            center = centerOffset
        )

        // Marcas rústicas de tostado do forno ao redor da borda
        val speckCount = 16
        for (i in 0 until speckCount) {
            val speckAngle = Math.toRadians((i * (360.0 / speckCount) + (i * 7)).toDouble())
            val speckDist = outerRadius - (crustThickness * 0.45f)
            val sx = cx + (speckDist * cos(speckAngle)).toFloat()
            val sy = cy + (speckDist * sin(speckAngle)).toFloat()
            drawCircle(
                color = Color(0xFF2A0D02).copy(alpha = 0.75f),
                radius = 3.5f,
                center = Offset(sx, sy)
            )
        }

        // 2. Base de Molho e Queijo Derretido Central
        drawCircle(
            brush = Brush.radialGradient(
                colors = listOf(
                    Color(0xFFFFF3CD),
                    Color(0xFFF9E79F),
                    Color(0xFFE67E22),
                    Color(0xFFC0392B)
                ),
                center = centerOffset,
                radius = innerRadius
            ),
            radius = innerRadius,
            center = centerOffset
        )

        // 3. Desenho de cada fração/quadrante proporcional
        slots.forEachIndexed { index, slot ->
            val startAngle = -90f + (index * sweepAngle)
            val hasFlavor = slot.flavor != null
            val wedgeColor = slot.flavor?.sliceColor ?: Color(0xFFFFF0D4).copy(alpha = 0.25f)

            // Camada de cor do sabor correspondente
            drawArc(
                color = if (hasFlavor) wedgeColor.copy(alpha = 0.85f) else Color(0x33FFFFFF),
                startAngle = startAngle,
                sweepAngle = sweepAngle,
                useCenter = true,
                topLeft = Offset(cx - innerRadius, cy - innerRadius),
                size = Size(innerRadius * 2f, innerRadius * 2f)
            )

            // Efeito visual de ingredientes / pedacinhos desenhados no quadrante
            if (hasFlavor) {
                val midAngle = Math.toRadians((startAngle + sweepAngle / 2f).toDouble())
                val toppingDist = innerRadius * 0.55f
                val tx = cx + (toppingDist * cos(midAngle)).toFloat()
                val ty = cy + (toppingDist * sin(midAngle)).toFloat()

                // Toppings representativos
                drawCircle(
                    color = Color.White.copy(alpha = 0.9f),
                    radius = 5.dp.toPx(),
                    center = Offset(tx, ty)
                )
                drawCircle(
                    color = Color(0xFF27AE60),
                    radius = 3.dp.toPx(),
                    center = Offset(tx + 12f, ty - 8f)
                )
            }

            // Destaque do quadrante atualmente ativo
            if (index == activeSlotIndex) {
                drawArc(
                    color = Color.White.copy(alpha = pulseAlpha),
                    startAngle = startAngle,
                    sweepAngle = sweepAngle,
                    useCenter = true,
                    style = Stroke(width = 3.5.dp.toPx()),
                    topLeft = Offset(cx - innerRadius, cy - innerRadius),
                    size = Size(innerRadius * 2f, innerRadius * 2f)
                )
            }
        }

        // 4. Linhas de corte das fatias entre os sabores
        for (i in 0 until count) {
            val cutAngleRad = Math.toRadians((-90f + i * sweepAngle).toDouble())
            val lineEnd = Offset(
                cx + (outerRadius * cos(cutAngleRad)).toFloat(),
                cy + (outerRadius * sin(cutAngleRad)).toFloat()
            )
            drawLine(
                color = Color(0xFF2C1306),
                start = centerOffset,
                end = lineEnd,
                strokeWidth = 3.dp.toPx()
            )
        }

        // Ponto central de corte
        drawCircle(
            color = Color(0xFF3E1A08),
            radius = 5.dp.toPx(),
            center = centerOffset
        )
    }
}
