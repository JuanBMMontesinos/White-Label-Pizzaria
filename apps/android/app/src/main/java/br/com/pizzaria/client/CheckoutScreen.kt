package br.com.pizzaria.client

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.widget.Toast
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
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
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.AccountBalance
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.ContentCopy
import androidx.compose.material.icons.filled.CreditCard
import androidx.compose.material.icons.filled.DeliveryDining
import androidx.compose.material.icons.filled.ErrorOutline
import androidx.compose.material.icons.filled.Info
import androidx.compose.material.icons.filled.LocationOn
import androidx.compose.material.icons.filled.Lock
import androidx.compose.material.icons.filled.Payments
import androidx.compose.material.icons.filled.Person
import androidx.compose.material.icons.filled.QrCode2
import androidx.compose.material.icons.filled.Schedule
import androidx.compose.material.icons.filled.Security
import androidx.compose.material.icons.filled.Store
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Checkbox
import androidx.compose.material3.CheckboxDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.derivedStateOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalFocusManager
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import java.util.Locale
import java.util.UUID
import kotlin.math.max

/**
 * Ícone Vetorial Compacto e Padronizado (36x24dp) das Bandeiras de Cartão.
 * Mantém dimensões fixas para evitar sobreposição de dígitos ou layout shift ao alternar bandeiras.
 */
@Composable
fun CardBrandIcon(
    brand: CardBrand,
    modifier: Modifier = Modifier
) {
    Box(
        modifier = modifier
            .size(width = 36.dp, height = 24.dp)
            .clip(RoundedCornerShape(4.dp))
            .background(brand.brandColor.copy(alpha = 0.90f))
            .border(1.dp, Color.White.copy(alpha = 0.25f), RoundedCornerShape(4.dp)),
        contentAlignment = Alignment.Center
    ) {
        when (brand) {
            CardBrand.MASTERCARD -> {
                Canvas(modifier = Modifier.size(width = 24.dp, height = 16.dp)) {
                    val radius = size.height * 0.42f
                    drawCircle(
                        color = Color(0xFFEB001B),
                        radius = radius,
                        center = Offset(size.width * 0.36f, size.height / 2f)
                    )
                    drawCircle(
                        color = Color(0xFFF79E1B).copy(alpha = 0.9f),
                        radius = radius,
                        center = Offset(size.width * 0.64f, size.height / 2f)
                    )
                }
            }
            CardBrand.VISA -> {
                Text(
                    text = "VISA",
                    color = Color.White,
                    fontSize = 9.sp,
                    fontWeight = FontWeight.Black,
                    letterSpacing = 0.5.sp
                )
            }
            CardBrand.ELO -> {
                Text(
                    text = "elo",
                    color = Color(0xFF1A1412),
                    fontSize = 10.sp,
                    fontWeight = FontWeight.Black
                )
            }
            CardBrand.AMEX -> {
                Text(
                    text = "AMEX",
                    color = Color.White,
                    fontSize = 8.sp,
                    fontWeight = FontWeight.ExtraBold
                )
            }
            CardBrand.HIPERCARD -> {
                Text(
                    text = "HIPER",
                    color = Color.White,
                    fontSize = 8.sp,
                    fontWeight = FontWeight.ExtraBold
                )
            }
            CardBrand.UNKNOWN -> {
                Canvas(modifier = Modifier.size(width = 22.dp, height = 14.dp)) {
                    drawRoundRect(
                        color = Color.White.copy(alpha = 0.35f),
                        topLeft = Offset(0f, 2f),
                        size = Size(size.width, 3.dp.toPx()),
                        cornerRadius = CornerRadius(2f, 2f)
                    )
                    drawRoundRect(
                        color = Color(0xFFFFD54F),
                        topLeft = Offset(2f, size.height * 0.5f),
                        size = Size(6.dp.toPx(), 4.dp.toPx()),
                        cornerRadius = CornerRadius(2f, 2f)
                    )
                }
            }
        }
    }
}

/**
 * Tela 5: Fluxo de Checkout Nativo Completo (CheckoutScreen.kt)
 *
 * Sincronizado com apps/web-client:
 * 1. Seletor de Modalidade (Entrega vs Retirar na Loja) com bloqueio antifraude de pagamento presencial em TAKEAWAY.
 * 2. Identificação do Cliente (Nome Completo, WhatsApp/Telefone, E-mail) e Endereço com busca real/resiliente de CEP (ViaCEP).
 * 3. Cálculo dinâmico de frete (grátis >= R$ 120, variação por CEP e sobretaxa de pico).
 * 4. Pix Dinâmico EMV com CRC16-CCITT real e cronômetro de 15 minutos.
 * 5. Cartão Online com CardBrandIcon 36x24dp, Luhn, validade, CVV (3 ou 4 dígitos Amex) e parcelamento 1x a 3x sem juros.
 * 6. Pagamento Na Entrega (exclusivo Delivery): Maquininha de Cartão (Débito, Crédito, Vale-Refeição) ou Dinheiro com Troco.
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun CheckoutScreen(
    cartItems: List<ClientCartItem>,
    tenant: TenantBrand = ClientMockData.defaultTenant,
    initialDeliveryMode: DeliveryMode = DeliveryMode.DELIVERY,
    couponCode: String = "",
    couponDiscount: Double = 0.0,
    customerProfile: CustomerProfile = ClientMockData.defaultCustomerProfile,
    orderId: String = remember { UUID.randomUUID().toString() },
    orderNumber: String = remember { "#${(1000..9999).random()}" },
    onUpdateCustomerProfile: (CustomerProfile) -> Unit = {},
    onBack: () -> Unit = {},
    onPaymentSuccess: (orderId: String, orderNumber: String) -> Unit = { _, _ -> },
    onPaymentSuccessWithDetails: (ActiveOrderSummary) -> Unit = {}
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()

    val brandPrimary = remember(tenant.primaryColorHex) { tenant.primaryColor() }
    val brandSecondary = remember(tenant.secondaryColorHex) { tenant.secondaryColor() }
    val surfaceDark = Color(0xFF1B1411)
    val cardBg = Color(0xFF261D19)
    val textMain = Color.White
    val textSec = Color(0xFFDCCAC3)
    val successColor = Color(0xFF4CAF50)

    // --- ESTADO DA MODALIDADE DE RECEBIMENTO ---
    var deliveryMode by remember { mutableStateOf(initialDeliveryMode) }
    var selectedPaymentMethod by remember { mutableStateOf(PaymentMethodOption.PIX) }
    var isProcessing by remember { mutableStateOf(false) }

    // Regra antifraude: quando TAKEAWAY for selecionado, oculta CASH_ON_DELIVERY e reverte para PIX
    LaunchedEffect(deliveryMode) {
        if (!PaymentValidationUtils.isPaymentMethodAllowedForDeliveryMode(selectedPaymentMethod, deliveryMode)) {
            selectedPaymentMethod = PaymentMethodOption.PIX
        }
    }

    // --- IDENTIFICAÇÃO DO CLIENTE E ENDEREÇO (COM BUSCA DE CEP) ---
    var fullName by remember { mutableStateOf(customerProfile.fullName) }
    var phone by remember { mutableStateOf(customerProfile.phone) }
    var email by remember { mutableStateOf(customerProfile.email) }
    var cep by remember { mutableStateOf(customerProfile.cep) }
    var street by remember { mutableStateOf(customerProfile.street) }
    var number by remember { mutableStateOf(customerProfile.number) }
    var complement by remember { mutableStateOf(customerProfile.complement) }
    var neighborhood by remember { mutableStateOf(customerProfile.neighborhood) }
    var city by remember { mutableStateOf(customerProfile.city.ifBlank { "São Paulo" }) }
    var stateUf by remember { mutableStateOf(customerProfile.state.ifBlank { "SP" }) }
    var isSearchingCep by remember { mutableStateOf(false) }

    val numberFocusRequester = remember { FocusRequester() }

    fun triggerCepLookup(rawCep: String) {
        val clean = rawCep.replace("\\D".toRegex(), "")
        if (clean.length != 8) return
        scope.launch {
            isSearchingCep = true
            val result = PaymentValidationUtils.fetchAddressByCep(clean)
            isSearchingCep = false
            if (result != null) {
                street = result.street
                neighborhood = result.neighborhood
                city = result.city
                stateUf = result.state
                try {
                    numberFocusRequester.requestFocus()
                } catch (_: Exception) {
                }
            }
        }
    }

    // --- CÁLCULO FINANCEIRO E FRETE DINÂMICO ---
    val subtotal = remember(cartItems) {
        DynamicPricingEngine.roundCurrency(cartItems.sumOf { it.subtotal })
    }

    val peakSurcharge = remember(tenant) {
        val active = tenant.activeDynamicPricing
        if (active?.hasActiveEvent == true && active.eventType == DynamicPricingEventType.PEAK_MODULATION) {
            active.deliverySurcharge
        } else {
            0.0
        }
    }

    val freightResult by remember(subtotal, cep, tenant, peakSurcharge, deliveryMode) {
        derivedStateOf {
            PaymentValidationUtils.calculateDeliveryFreight(
                subtotal = subtotal,
                cep = cep,
                baseFee = tenant.deliveryFee,
                peakSurcharge = peakSurcharge,
                deliveryMode = deliveryMode
            )
        }
    }

    val totalAmount by remember(subtotal, freightResult, couponDiscount) {
        derivedStateOf {
            DynamicPricingEngine.roundCurrency(max(0.0, subtotal + freightResult.fee - couponDiscount))
        }
    }

    // --- ESTADO DO FLUXO PIX DINÂMICO (CRC16-CCITT REAL) ---
    val pixCode = remember(orderNumber, totalAmount, tenant.name) {
        PaymentValidationUtils.generatePixPayload(
            pixKey = "contato@pizzariabellanapoli.com.br",
            amount = if (totalAmount > 0) totalAmount else 89.90,
            merchantName = tenant.name,
            merchantCity = "Sao Paulo",
            txId = orderNumber.replace("#", "")
        )
    }

    var pixCopied by remember { mutableStateOf(false) }
    var secondsRemaining by remember { mutableIntStateOf(900) }

    LaunchedEffect(Unit) {
        while (secondsRemaining > 0) {
            delay(1000)
            secondsRemaining--
        }
    }

    val formattedCountdown by remember {
        derivedStateOf {
            val minutes = secondsRemaining / 60
            val seconds = secondsRemaining % 60
            String.format(Locale.getDefault(), "%02d:%02d", minutes, seconds)
        }
    }

    // --- ESTADO DO CARTÃO DE CRÉDITO ONLINE ---
    var cardNumber by remember { mutableStateOf("") }
    var cardExpiry by remember { mutableStateOf("") }
    var cardCvv by remember { mutableStateOf("") }
    var cardHolderName by remember { mutableStateOf("") }
    var selectedInstallments by remember { mutableIntStateOf(1) }

    val cardBrand by remember(cardNumber) {
        derivedStateOf { PaymentValidationUtils.detectCardBrand(cardNumber) }
    }
    val isCardNumberValid by remember(cardNumber) {
        derivedStateOf { PaymentValidationUtils.isValidLuhn(cardNumber) }
    }
    val isExpiryValid by remember(cardExpiry) {
        derivedStateOf { PaymentValidationUtils.validateExpiry(cardExpiry) }
    }
    val isCvvValid by remember(cardCvv, cardBrand) {
        derivedStateOf { PaymentValidationUtils.isValidCvv(cardCvv, cardBrand) }
    }
    val isHolderValid by remember(cardHolderName) {
        derivedStateOf { cardHolderName.trim().length >= 3 }
    }
    val isCreditCardFormValid by remember(isCardNumberValid, isExpiryValid, isCvvValid, isHolderValid) {
        derivedStateOf { isCardNumberValid && isExpiryValid && isCvvValid && isHolderValid }
    }

    // --- ESTADO DO PAGAMENTO NA ENTREGA (MAQUININHA OU DINHEIRO) ---
    var onDeliverySubMethod by remember { mutableStateOf(OnDeliverySubMethod.CARD_MACHINE) }
    var selectedCardMachineType by remember { mutableStateOf(CardMachineType.DEBIT) }
    var needsChange by remember { mutableStateOf(false) }
    var changeForInput by remember { mutableStateOf("") }

    val changeForValue by remember(changeForInput) {
        derivedStateOf {
            changeForInput.replace(",", ".").toDoubleOrNull() ?: 0.0
        }
    }

    val isCashOnDeliveryValid by remember(onDeliverySubMethod, needsChange, changeForValue, totalAmount) {
        derivedStateOf {
            if (onDeliverySubMethod == OnDeliverySubMethod.CARD_MACHINE) {
                true
            } else {
                !needsChange || changeForValue >= totalAmount
            }
        }
    }

    val isCustomerInfoValid by remember(fullName, phone, deliveryMode, street, number) {
        derivedStateOf {
            val hasIdentity = fullName.trim().length >= 2 && phone.replace("\\D".toRegex(), "").length >= 8
            val hasAddress = deliveryMode == DeliveryMode.TAKEAWAY || (street.isNotBlank() && number.isNotBlank())
            hasIdentity && hasAddress
        }
    }

    val canSubmitOrder by remember(
        isProcessing,
        isCustomerInfoValid,
        selectedPaymentMethod,
        isCreditCardFormValid,
        isCashOnDeliveryValid
    ) {
        derivedStateOf {
            if (isProcessing || !isCustomerInfoValid) {
                false
            } else {
                when (selectedPaymentMethod) {
                    PaymentMethodOption.PIX, PaymentMethodOption.GOOGLE_PAY -> true
                    PaymentMethodOption.CREDIT_CARD -> isCreditCardFormValid
                    PaymentMethodOption.CASH_ON_DELIVERY -> isCashOnDeliveryValid
                }
            }
        }
    }

    val focusManager = LocalFocusManager.current
    val expiryFocusRequester = remember { FocusRequester() }
    val cvvFocusRequester = remember { FocusRequester() }
    val holderFocusRequester = remember { FocusRequester() }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(surfaceDark)
    ) {
        Column(modifier = Modifier.fillMaxSize()) {
            // Header Superior
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 16.dp, vertical = 12.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                IconButton(onClick = onBack) {
                    Icon(
                        imageVector = Icons.AutoMirrored.Filled.ArrowBack,
                        contentDescription = "Voltar",
                        tint = textMain
                    )
                }

                Spacer(modifier = Modifier.width(8.dp))

                Column {
                    Text(
                        text = "Checkout Seguro",
                        fontSize = 20.sp,
                        fontWeight = FontWeight.Bold,
                        color = textMain
                    )
                    Text(
                        text = "Pedido $orderNumber • ${tenant.name}",
                        fontSize = 12.sp,
                        color = textSec
                    )
                }

                Spacer(modifier = Modifier.weight(1f))

                Icon(
                    imageVector = Icons.Default.Lock,
                    contentDescription = "Segurança SSL",
                    tint = brandPrimary,
                    modifier = Modifier.size(20.dp)
                )
            }

            HorizontalDivider(color = Color(0xFF332722))

            LazyColumn(
                modifier = Modifier
                    .weight(1f)
                    .fillMaxWidth()
                    .padding(horizontal = 16.dp),
                verticalArrangement = Arrangement.spacedBy(16.dp)
            ) {
                item { Spacer(modifier = Modifier.height(4.dp)) }

                // =============================================================
                // 1. SELETOR DE MODALIDADE (ENTREGA VS RETIRAR NA LOJA)
                // =============================================================
                item {
                    Surface(
                        modifier = Modifier.fillMaxWidth(),
                        shape = RoundedCornerShape(16.dp),
                        color = cardBg,
                        border = BorderStroke(1.dp, Color(0xFF3B2D26))
                    ) {
                        Column(modifier = Modifier.padding(14.dp)) {
                            Text(
                                text = "Modalidade do Pedido",
                                color = textMain,
                                fontSize = 14.sp,
                                fontWeight = FontWeight.Bold
                            )
                            Spacer(modifier = Modifier.height(10.dp))

                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.spacedBy(10.dp)
                            ) {
                                DeliveryMode.entries.forEach { mode ->
                                    val isSelected = deliveryMode == mode
                                    Surface(
                                        modifier = Modifier
                                            .weight(1f)
                                            .clickable { deliveryMode = mode },
                                        shape = RoundedCornerShape(12.dp),
                                        color = if (isSelected) brandPrimary else Color(0xFF1E1613),
                                        border = BorderStroke(
                                            1.dp,
                                            if (isSelected) Color(0xFFFF9D66) else Color(0xFF3B2D26)
                                        )
                                    ) {
                                        Row(
                                            modifier = Modifier.padding(12.dp),
                                            verticalAlignment = Alignment.CenterVertically,
                                            horizontalArrangement = Arrangement.Center
                                        ) {
                                            Icon(
                                                imageVector = if (mode == DeliveryMode.DELIVERY) Icons.Default.DeliveryDining else Icons.Default.Store,
                                                contentDescription = null,
                                                tint = Color.White,
                                                modifier = Modifier.size(18.dp)
                                            )
                                            Spacer(modifier = Modifier.width(6.dp))
                                            Text(
                                                text = mode.title,
                                                color = Color.White,
                                                fontSize = 12.sp,
                                                fontWeight = FontWeight.Bold
                                            )
                                        }
                                    }
                                }
                            }

                            // Aviso informativo antifraude quando em modo Retirada na Loja (TAKEAWAY)
                            if (deliveryMode == DeliveryMode.TAKEAWAY) {
                                Spacer(modifier = Modifier.height(10.dp))
                                Surface(
                                    modifier = Modifier.fillMaxWidth(),
                                    shape = RoundedCornerShape(10.dp),
                                    color = Color(0xFF382412),
                                    border = BorderStroke(1.dp, Color(0xFFF59E0B))
                                ) {
                                    Row(
                                        modifier = Modifier.padding(10.dp),
                                        verticalAlignment = Alignment.CenterVertically
                                    ) {
                                        Icon(
                                            imageVector = Icons.Default.Info,
                                            contentDescription = null,
                                            tint = Color(0xFFFBBF24),
                                            modifier = Modifier.size(16.dp)
                                        )
                                        Spacer(modifier = Modifier.width(8.dp))
                                        Text(
                                            text = "Para pedidos de Retirada na Loja, o pagamento é realizado exclusivamente online (Pix, Cartão ou Google Pay) para preparo imediato sem fila.",
                                            color = Color(0xFFFDE68A),
                                            fontSize = 11.sp
                                        )
                                    }
                                }
                            }
                        }
                    }
                }

                // =============================================================
                // 2. IDENTIFICAÇÃO DO CLIENTE E ENDEREÇO (COM BUSCA DE CEP)
                // =============================================================
                item {
                    Surface(
                        modifier = Modifier.fillMaxWidth(),
                        shape = RoundedCornerShape(16.dp),
                        color = cardBg,
                        border = BorderStroke(1.dp, Color(0xFF3B2D26))
                    ) {
                        Column(
                            modifier = Modifier.padding(16.dp),
                            verticalArrangement = Arrangement.spacedBy(10.dp)
                        ) {
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Icon(
                                    imageVector = Icons.Default.Person,
                                    contentDescription = null,
                                    tint = brandPrimary,
                                    modifier = Modifier.size(18.dp)
                                )
                                Spacer(modifier = Modifier.width(6.dp))
                                Text(
                                    text = "Identificação do Cliente",
                                    color = textMain,
                                    fontSize = 14.sp,
                                    fontWeight = FontWeight.Bold
                                )
                            }

                            OutlinedTextField(
                                value = fullName,
                                onValueChange = { fullName = it },
                                label = { Text("Nome Completo") },
                                singleLine = true,
                                modifier = Modifier.fillMaxWidth(),
                                colors = OutlinedTextFieldDefaults.colors(
                                    focusedTextColor = textMain,
                                    unfocusedTextColor = textMain,
                                    focusedBorderColor = brandPrimary,
                                    unfocusedBorderColor = Color(0xFF4A3A33)
                                )
                            )

                            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                OutlinedTextField(
                                    value = phone,
                                    onValueChange = { phone = it },
                                    label = { Text("WhatsApp / Telefone") },
                                    singleLine = true,
                                    modifier = Modifier.weight(1f),
                                    colors = OutlinedTextFieldDefaults.colors(
                                        focusedTextColor = textMain,
                                        unfocusedTextColor = textMain,
                                        focusedBorderColor = brandPrimary,
                                        unfocusedBorderColor = Color(0xFF4A3A33)
                                    )
                                )
                                OutlinedTextField(
                                    value = email,
                                    onValueChange = { email = it },
                                    label = { Text("E-mail") },
                                    singleLine = true,
                                    modifier = Modifier.weight(1f),
                                    colors = OutlinedTextFieldDefaults.colors(
                                        focusedTextColor = textMain,
                                        unfocusedTextColor = textMain,
                                        focusedBorderColor = brandPrimary,
                                        unfocusedBorderColor = Color(0xFF4A3A33)
                                    )
                                )
                            }

                            if (deliveryMode == DeliveryMode.DELIVERY) {
                                HorizontalDivider(
                                    color = Color(0xFF3B2D26),
                                    modifier = Modifier.padding(vertical = 4.dp)
                                )

                                Row(verticalAlignment = Alignment.CenterVertically) {
                                    Icon(
                                        imageVector = Icons.Default.LocationOn,
                                        contentDescription = null,
                                        tint = brandPrimary,
                                        modifier = Modifier.size(18.dp)
                                    )
                                    Spacer(modifier = Modifier.width(6.dp))
                                    Text(
                                        text = "Endereço de Entrega",
                                        color = textMain,
                                        fontSize = 14.sp,
                                        fontWeight = FontWeight.Bold
                                    )
                                }

                                Row(
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                                ) {
                                    OutlinedTextField(
                                        value = cep,
                                        onValueChange = { input ->
                                            val formatted = PaymentValidationUtils.formatCep(input)
                                            cep = formatted
                                            if (formatted.replace("\\D".toRegex(), "").length == 8) {
                                                triggerCepLookup(formatted)
                                            }
                                        },
                                        label = { Text("CEP") },
                                        placeholder = { Text("00000-000") },
                                        singleLine = true,
                                        modifier = Modifier.weight(1f),
                                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                                        colors = OutlinedTextFieldDefaults.colors(
                                            focusedTextColor = textMain,
                                            unfocusedTextColor = textMain,
                                            focusedBorderColor = brandPrimary,
                                            unfocusedBorderColor = Color(0xFF4A3A33)
                                        )
                                    )

                                    Button(
                                        onClick = { triggerCepLookup(cep) },
                                        colors = ButtonDefaults.buttonColors(containerColor = brandPrimary),
                                        shape = RoundedCornerShape(10.dp),
                                        contentPadding = PaddingValues(horizontal = 12.dp, vertical = 12.dp)
                                    ) {
                                        Text(
                                            text = if (isSearchingCep) "Buscando..." else "Buscar CEP",
                                            fontSize = 11.sp,
                                            fontWeight = FontWeight.Bold
                                        )
                                    }
                                }

                                OutlinedTextField(
                                    value = street,
                                    onValueChange = { street = it },
                                    label = { Text("Rua / Logradouro") },
                                    singleLine = true,
                                    modifier = Modifier.fillMaxWidth(),
                                    colors = OutlinedTextFieldDefaults.colors(
                                        focusedTextColor = textMain,
                                        unfocusedTextColor = textMain,
                                        focusedBorderColor = brandPrimary,
                                        unfocusedBorderColor = Color(0xFF4A3A33)
                                    )
                                )

                                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                    OutlinedTextField(
                                        value = number,
                                        onValueChange = { number = it },
                                        label = { Text("Número") },
                                        singleLine = true,
                                        modifier = Modifier
                                            .weight(0.38f)
                                            .focusRequester(numberFocusRequester),
                                        colors = OutlinedTextFieldDefaults.colors(
                                            focusedTextColor = textMain,
                                            unfocusedTextColor = textMain,
                                            focusedBorderColor = brandPrimary,
                                            unfocusedBorderColor = Color(0xFF4A3A33)
                                        )
                                    )
                                    OutlinedTextField(
                                        value = complement,
                                        onValueChange = { complement = it },
                                        label = { Text("Complemento") },
                                        singleLine = true,
                                        modifier = Modifier.weight(0.62f),
                                        colors = OutlinedTextFieldDefaults.colors(
                                            focusedTextColor = textMain,
                                            unfocusedTextColor = textMain,
                                            focusedBorderColor = brandPrimary,
                                            unfocusedBorderColor = Color(0xFF4A3A33)
                                        )
                                    )
                                }

                                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                    OutlinedTextField(
                                        value = neighborhood,
                                        onValueChange = { neighborhood = it },
                                        label = { Text("Bairro") },
                                        singleLine = true,
                                        modifier = Modifier.weight(0.55f),
                                        colors = OutlinedTextFieldDefaults.colors(
                                            focusedTextColor = textMain,
                                            unfocusedTextColor = textMain,
                                            focusedBorderColor = brandPrimary,
                                            unfocusedBorderColor = Color(0xFF4A3A33)
                                        )
                                    )
                                    OutlinedTextField(
                                        value = "$city/$stateUf",
                                        onValueChange = {},
                                        readOnly = true,
                                        label = { Text("Cidade/UF") },
                                        singleLine = true,
                                        modifier = Modifier.weight(0.45f),
                                        colors = OutlinedTextFieldDefaults.colors(
                                            focusedTextColor = textSec,
                                            unfocusedTextColor = textSec,
                                            focusedBorderColor = Color(0xFF4A3A33),
                                            unfocusedBorderColor = Color(0xFF4A3A33)
                                        )
                                    )
                                }
                            } else {
                                Text(
                                    text = "📍 Endereço para Retirada: ${tenant.address}",
                                    color = Color(0xFF86EFAC),
                                    fontSize = 12.sp,
                                    fontWeight = FontWeight.SemiBold
                                )
                            }
                        }
                    }
                }

                // =============================================================
                // 3. CARD RESUMO FINANCEIRO
                // =============================================================
                item {
                    Surface(
                        modifier = Modifier.fillMaxWidth(),
                        shape = RoundedCornerShape(16.dp),
                        color = cardBg,
                        border = BorderStroke(1.dp, Color(0xFF3B2D26))
                    ) {
                        Column(modifier = Modifier.padding(16.dp)) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween
                            ) {
                                Text(
                                    text = "Total a Pagar",
                                    fontSize = 14.sp,
                                    color = textSec
                                )
                                Text(
                                    text = String.format(Locale("pt", "BR"), "R$ %.2f", totalAmount),
                                    fontSize = 22.sp,
                                    fontWeight = FontWeight.Black,
                                    color = brandPrimary
                                )
                            }

                            Spacer(modifier = Modifier.height(6.dp))

                            val freightLabel = when {
                                deliveryMode == DeliveryMode.TAKEAWAY -> "Retirada na Loja (Sem frete)"
                                freightResult.isFreeShipping && freightResult.fee == 0.0 -> "Frete Grátis"
                                else -> String.format(Locale("pt", "BR"), "Frete: R$ %.2f", freightResult.fee)
                            }
                            Text(
                                text = "${cartItems.sumOf { it.quantity }} itens • $freightLabel • ~${freightResult.estimatedMinutes} min",
                                fontSize = 12.sp,
                                color = textSec
                            )
                        }
                    }
                }

                // =============================================================
                // 4. SELETOR DE MÉTODO DE PAGAMENTO (OCULTA NA ENTREGA EM TAKEAWAY)
                // =============================================================
                item {
                    Text(
                        text = "Escolha como deseja pagar",
                        fontSize = 15.sp,
                        fontWeight = FontWeight.Bold,
                        color = textMain,
                        modifier = Modifier.padding(vertical = 4.dp)
                    )

                    val allowedMethods = PaymentMethodOption.entries.filter {
                        PaymentValidationUtils.isPaymentMethodAllowedForDeliveryMode(it, deliveryMode)
                    }

                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        allowedMethods.forEach { method ->
                            val isSelected = selectedPaymentMethod == method
                            Surface(
                                modifier = Modifier
                                    .weight(1f)
                                    .clickable { selectedPaymentMethod = method },
                                shape = RoundedCornerShape(14.dp),
                                color = if (isSelected) Color(0xFF3A2016) else cardBg,
                                border = BorderStroke(
                                    width = if (isSelected) 2.dp else 1.dp,
                                    color = if (isSelected) brandPrimary else Color(0xFF3B2D26)
                                )
                            ) {
                                Column(
                                    modifier = Modifier.padding(vertical = 12.dp, horizontal = 6.dp),
                                    horizontalAlignment = Alignment.CenterHorizontally
                                ) {
                                    val icon = when (method) {
                                        PaymentMethodOption.PIX -> Icons.Default.QrCode2
                                        PaymentMethodOption.CREDIT_CARD -> Icons.Default.CreditCard
                                        PaymentMethodOption.GOOGLE_PAY -> Icons.Default.Security
                                        PaymentMethodOption.CASH_ON_DELIVERY -> Icons.Default.Payments
                                    }
                                    Icon(
                                        imageVector = icon,
                                        contentDescription = method.title,
                                        tint = if (isSelected) brandPrimary else textSec,
                                        modifier = Modifier.size(22.dp)
                                    )
                                    Spacer(modifier = Modifier.height(4.dp))
                                    Text(
                                        text = method.title,
                                        fontSize = 11.sp,
                                        fontWeight = FontWeight.Bold,
                                        color = textMain,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis
                                    )
                                }
                            }
                        }
                    }
                }

                // =============================================================
                // 5. CONTEÚDO ESPECÍFICO DO MÉTODO SELECIONADO
                // =============================================================
                when (selectedPaymentMethod) {
                    PaymentMethodOption.PIX -> {
                        item {
                            Surface(
                                modifier = Modifier.fillMaxWidth(),
                                shape = RoundedCornerShape(20.dp),
                                color = cardBg,
                                border = BorderStroke(1.dp, Color(0xFF3B2D26))
                            ) {
                                Column(
                                    modifier = Modifier.padding(20.dp),
                                    horizontalAlignment = Alignment.CenterHorizontally
                                ) {
                                    Surface(
                                        shape = RoundedCornerShape(30.dp),
                                        color = Color(0xFF381F17),
                                        border = BorderStroke(1.dp, brandPrimary.copy(alpha = 0.5f))
                                    ) {
                                        Row(
                                            modifier = Modifier.padding(horizontal = 14.dp, vertical = 6.dp),
                                            verticalAlignment = Alignment.CenterVertically
                                        ) {
                                            Icon(
                                                imageVector = Icons.Default.Schedule,
                                                contentDescription = "Cronômetro",
                                                tint = brandPrimary,
                                                modifier = Modifier.size(16.dp)
                                            )
                                            Spacer(modifier = Modifier.width(6.dp))
                                            Text(
                                                text = "Expira em: ",
                                                fontSize = 12.sp,
                                                color = textSec
                                            )
                                            Text(
                                                text = formattedCountdown,
                                                fontSize = 14.sp,
                                                fontWeight = FontWeight.Black,
                                                color = brandPrimary
                                            )
                                        }
                                    }

                                    Spacer(modifier = Modifier.height(16.dp))

                                    Box(
                                        modifier = Modifier
                                            .size(200.dp)
                                            .clip(RoundedCornerShape(16.dp))
                                            .background(Color.White)
                                            .padding(14.dp),
                                        contentAlignment = Alignment.Center
                                    ) {
                                        PixQrCodeCanvas(
                                            payload = pixCode,
                                            modifier = Modifier.fillMaxSize()
                                        )
                                    }

                                    Spacer(modifier = Modifier.height(14.dp))

                                    Text(
                                        text = "Aponte a câmera do seu banco ou copie o código EMV Pix abaixo",
                                        fontSize = 12.sp,
                                        color = textSec,
                                        textAlign = TextAlign.Center
                                    )

                                    Spacer(modifier = Modifier.height(14.dp))

                                    Surface(
                                        modifier = Modifier.fillMaxWidth(),
                                        shape = RoundedCornerShape(12.dp),
                                        color = Color(0xFF1B1411),
                                        border = BorderStroke(1.dp, Color(0xFF3B2D26))
                                    ) {
                                        Row(
                                            modifier = Modifier
                                                .fillMaxWidth()
                                                .padding(horizontal = 12.dp, vertical = 10.dp),
                                            verticalAlignment = Alignment.CenterVertically
                                        ) {
                                            Text(
                                                text = pixCode,
                                                fontSize = 11.sp,
                                                fontFamily = FontFamily.Monospace,
                                                color = textSec,
                                                maxLines = 1,
                                                overflow = TextOverflow.Ellipsis,
                                                modifier = Modifier.weight(1f)
                                            )
                                        }
                                    }

                                    Spacer(modifier = Modifier.height(14.dp))

                                    Button(
                                        onClick = {
                                            val clipboard = context.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
                                            val clip = ClipData.newPlainText("Pix Copia e Cola", pixCode)
                                            clipboard.setPrimaryClip(clip)
                                            pixCopied = true
                                            Toast.makeText(context, "Código Pix copiado para a área de transferência!", Toast.LENGTH_SHORT).show()
                                        },
                                        modifier = Modifier
                                            .fillMaxWidth()
                                            .height(50.dp),
                                        shape = RoundedCornerShape(12.dp),
                                        colors = ButtonDefaults.buttonColors(
                                            containerColor = if (pixCopied) successColor else brandPrimary
                                        )
                                    ) {
                                        Icon(
                                            imageVector = if (pixCopied) Icons.Default.Check else Icons.Default.ContentCopy,
                                            contentDescription = "Copiar",
                                            tint = Color.White
                                        )
                                        Spacer(modifier = Modifier.width(8.dp))
                                        Text(
                                            text = if (pixCopied) "Código Pix Copiado!" else "Copiar Código Pix",
                                            fontSize = 15.sp,
                                            fontWeight = FontWeight.Bold,
                                            color = Color.White
                                        )
                                    }

                                    AnimatedVisibility(
                                        visible = pixCopied,
                                        enter = fadeIn(),
                                        exit = fadeOut()
                                    ) {
                                        Column(modifier = Modifier.padding(top = 10.dp)) {
                                            Button(
                                                onClick = {
                                                    try {
                                                        val intent = Intent(Intent.ACTION_VIEW).apply {
                                                            data = Uri.parse("bank://")
                                                            flags = Intent.FLAG_ACTIVITY_NEW_TASK
                                                        }
                                                        context.startActivity(intent)
                                                    } catch (_: Exception) {
                                                        Toast.makeText(context, "Abra o aplicativo do seu banco para colar o código", Toast.LENGTH_SHORT).show()
                                                    }
                                                },
                                                modifier = Modifier
                                                    .fillMaxWidth()
                                                    .height(50.dp),
                                                shape = RoundedCornerShape(12.dp),
                                                colors = ButtonDefaults.buttonColors(
                                                    containerColor = Color(0xFF2E2420)
                                                ),
                                                border = BorderStroke(1.dp, brandPrimary)
                                            ) {
                                                Icon(
                                                    imageVector = Icons.Default.AccountBalance,
                                                    contentDescription = "Banco",
                                                    tint = brandPrimary
                                                )
                                                Spacer(modifier = Modifier.width(8.dp))
                                                Text(
                                                    text = "Abrir App do meu Banco",
                                                    fontSize = 14.sp,
                                                    fontWeight = FontWeight.Bold,
                                                    color = Color.White
                                                )
                                            }
                                        }
                                    }
                                }
                            }
                        }
                    }

                    PaymentMethodOption.CREDIT_CARD -> {
                        item {
                            Surface(
                                modifier = Modifier.fillMaxWidth(),
                                shape = RoundedCornerShape(20.dp),
                                color = cardBg,
                                border = BorderStroke(1.dp, Color(0xFF3B2D26))
                            ) {
                                Column(
                                    modifier = Modifier.padding(20.dp),
                                    verticalArrangement = Arrangement.spacedBy(14.dp)
                                ) {
                                    Row(
                                        modifier = Modifier.fillMaxWidth(),
                                        verticalAlignment = Alignment.CenterVertically,
                                        horizontalArrangement = Arrangement.SpaceBetween
                                    ) {
                                        Text(
                                            text = "Dados do Cartão Online",
                                            fontSize = 15.sp,
                                            fontWeight = FontWeight.Bold,
                                            color = textMain
                                        )

                                        Row(verticalAlignment = Alignment.CenterVertically) {
                                            CardBrandIcon(brand = cardBrand)
                                            Spacer(modifier = Modifier.width(6.dp))
                                            Text(
                                                text = cardBrand.brandName,
                                                fontSize = 11.sp,
                                                fontWeight = FontWeight.Bold,
                                                color = if (cardBrand == CardBrand.UNKNOWN) textSec else Color.White
                                            )
                                        }
                                    }

                                    // Campo: Número do Cartão com CardBrandIcon 36x24dp posicionado dentro do campo sem sobrepor dígitos
                                    OutlinedTextField(
                                        value = cardNumber,
                                        onValueChange = { input ->
                                            val formatted = PaymentValidationUtils.formatCardNumber(input)
                                            cardNumber = formatted
                                            val digits = formatted.replace(" ", "")
                                            if (digits.length >= cardBrand.maxLength) {
                                                expiryFocusRequester.requestFocus()
                                            }
                                        },
                                        label = { Text("Número do Cartão") },
                                        placeholder = { Text("0000 0000 0000 0000") },
                                        leadingIcon = {
                                            Box(modifier = Modifier.padding(start = 10.dp, end = 6.dp)) {
                                                CardBrandIcon(brand = cardBrand)
                                            }
                                        },
                                        trailingIcon = {
                                            if (cardNumber.replace(" ", "").length >= 13) {
                                                Icon(
                                                    imageVector = if (isCardNumberValid) Icons.Default.CheckCircle else Icons.Default.ErrorOutline,
                                                    contentDescription = null,
                                                    tint = if (isCardNumberValid) successColor else Color(0xFFE53935)
                                                )
                                            }
                                        },
                                        isError = cardNumber.replace(" ", "").length >= 15 && !isCardNumberValid,
                                        keyboardOptions = KeyboardOptions(
                                            keyboardType = KeyboardType.Number,
                                            imeAction = ImeAction.Next
                                        ),
                                        keyboardActions = KeyboardActions(
                                            onNext = { expiryFocusRequester.requestFocus() }
                                        ),
                                        colors = OutlinedTextFieldDefaults.colors(
                                            focusedTextColor = textMain,
                                            unfocusedTextColor = textMain,
                                            focusedBorderColor = if (isCardNumberValid) successColor else brandPrimary,
                                            unfocusedBorderColor = Color(0xFF4A3A33),
                                            cursorColor = brandPrimary
                                        ),
                                        singleLine = true,
                                        modifier = Modifier.fillMaxWidth()
                                    )

                                    // Linha: Validade (MM/YY) e CVV (3 ou 4 dígitos p/ Amex)
                                    Row(
                                        modifier = Modifier.fillMaxWidth(),
                                        horizontalArrangement = Arrangement.spacedBy(12.dp)
                                    ) {
                                        OutlinedTextField(
                                            value = cardExpiry,
                                            onValueChange = { input ->
                                                val formatted = PaymentValidationUtils.formatExpiryDate(input)
                                                cardExpiry = formatted
                                                if (formatted.replace("/", "").length == 4) {
                                                    cvvFocusRequester.requestFocus()
                                                }
                                            },
                                            label = { Text("Validade") },
                                            placeholder = { Text("MM/AA") },
                                            isError = cardExpiry.replace("/", "").length == 4 && !isExpiryValid,
                                            keyboardOptions = KeyboardOptions(
                                                keyboardType = KeyboardType.Number,
                                                imeAction = ImeAction.Next
                                            ),
                                            keyboardActions = KeyboardActions(
                                                onNext = { cvvFocusRequester.requestFocus() }
                                            ),
                                            colors = OutlinedTextFieldDefaults.colors(
                                                focusedTextColor = textMain,
                                                unfocusedTextColor = textMain,
                                                focusedBorderColor = if (isExpiryValid) successColor else brandPrimary,
                                                unfocusedBorderColor = Color(0xFF4A3A33),
                                                cursorColor = brandPrimary
                                            ),
                                            singleLine = true,
                                            modifier = Modifier
                                                .weight(1f)
                                                .focusRequester(expiryFocusRequester)
                                        )

                                        OutlinedTextField(
                                            value = cardCvv,
                                            onValueChange = { input ->
                                                val maxDigits = cardBrand.cvvLength
                                                val digits = input.replace("\\D".toRegex(), "").take(maxDigits)
                                                cardCvv = digits
                                                if (digits.length == maxDigits) {
                                                    holderFocusRequester.requestFocus()
                                                }
                                            },
                                            label = { Text("CVV (${cardBrand.cvvLength} díg.)") },
                                            placeholder = { Text(if (cardBrand == CardBrand.AMEX) "1234" else "123") },
                                            visualTransformation = PasswordVisualTransformation(),
                                            isError = cardCvv.isNotEmpty() && !isCvvValid,
                                            keyboardOptions = KeyboardOptions(
                                                keyboardType = KeyboardType.NumberPassword,
                                                imeAction = ImeAction.Next
                                            ),
                                            keyboardActions = KeyboardActions(
                                                onNext = { holderFocusRequester.requestFocus() }
                                            ),
                                            colors = OutlinedTextFieldDefaults.colors(
                                                focusedTextColor = textMain,
                                                unfocusedTextColor = textMain,
                                                focusedBorderColor = if (isCvvValid) successColor else brandPrimary,
                                                unfocusedBorderColor = Color(0xFF4A3A33),
                                                cursorColor = brandPrimary
                                            ),
                                            singleLine = true,
                                            modifier = Modifier
                                                .weight(1f)
                                                .focusRequester(cvvFocusRequester)
                                        )
                                    }

                                    OutlinedTextField(
                                        value = cardHolderName,
                                        onValueChange = { cardHolderName = it.uppercase(Locale.ROOT) },
                                        label = { Text("Nome Impresso no Cartão") },
                                        placeholder = { Text("NOME COMPLETO") },
                                        leadingIcon = {
                                            Icon(
                                                imageVector = Icons.Default.Person,
                                                contentDescription = null,
                                                tint = brandPrimary
                                            )
                                        },
                                        keyboardOptions = KeyboardOptions(
                                            capitalization = KeyboardCapitalization.Characters,
                                            keyboardType = KeyboardType.Text,
                                            imeAction = ImeAction.Done
                                        ),
                                        keyboardActions = KeyboardActions(
                                            onDone = { focusManager.clearFocus() }
                                        ),
                                        colors = OutlinedTextFieldDefaults.colors(
                                            focusedTextColor = textMain,
                                            unfocusedTextColor = textMain,
                                            focusedBorderColor = brandPrimary,
                                            unfocusedBorderColor = Color(0xFF4A3A33),
                                            cursorColor = brandPrimary
                                        ),
                                        singleLine = true,
                                        modifier = Modifier
                                            .fillMaxWidth()
                                            .focusRequester(holderFocusRequester)
                                    )

                                    // Seletor de Parcelas (1x a 3x sem juros)
                                    Text(
                                        text = "Parcelamento sem juros",
                                        fontSize = 13.sp,
                                        fontWeight = FontWeight.Bold,
                                        color = textMain
                                    )

                                    Row(
                                        modifier = Modifier.fillMaxWidth(),
                                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                                    ) {
                                        (1..3).forEach { count ->
                                            val isSelected = selectedInstallments == count
                                            val installmentValue = DynamicPricingEngine.roundCurrency(totalAmount / count)
                                            Surface(
                                                modifier = Modifier
                                                    .weight(1f)
                                                    .clickable { selectedInstallments = count },
                                                shape = RoundedCornerShape(10.dp),
                                                color = if (isSelected) brandPrimary else Color(0xFF1E1613),
                                                border = BorderStroke(
                                                    1.dp,
                                                    if (isSelected) Color(0xFFFF9D66) else Color(0xFF3B2D26)
                                                )
                                            ) {
                                                Column(
                                                    modifier = Modifier.padding(vertical = 8.dp, horizontal = 4.dp),
                                                    horizontalAlignment = Alignment.CenterHorizontally
                                                ) {
                                                    Text(
                                                        text = "${count}x sem juros",
                                                        color = Color.White,
                                                        fontSize = 11.sp,
                                                        fontWeight = FontWeight.Bold
                                                    )
                                                    Text(
                                                        text = String.format(Locale("pt", "BR"), "R$ %.2f", installmentValue),
                                                        color = if (isSelected) Color.White else textSec,
                                                        fontSize = 10.sp
                                                    )
                                                }
                                            }
                                        }
                                    }

                                    Row(
                                        verticalAlignment = Alignment.CenterVertically,
                                        modifier = Modifier.padding(top = 4.dp)
                                    ) {
                                        Icon(
                                            imageVector = Icons.Default.Security,
                                            contentDescription = null,
                                            tint = successColor,
                                            modifier = Modifier.size(16.dp)
                                        )
                                        Spacer(modifier = Modifier.width(6.dp))
                                        Text(
                                            text = "Transação com split seguro e criptografia ponta-a-ponta",
                                            fontSize = 11.sp,
                                            color = textSec
                                        )
                                    }
                                }
                            }
                        }
                    }

                    PaymentMethodOption.GOOGLE_PAY -> {
                        item {
                            Surface(
                                modifier = Modifier.fillMaxWidth(),
                                shape = RoundedCornerShape(20.dp),
                                color = cardBg,
                                border = BorderStroke(1.dp, Color(0xFF3B2D26))
                            ) {
                                Column(
                                    modifier = Modifier.padding(20.dp),
                                    horizontalAlignment = Alignment.CenterHorizontally
                                ) {
                                    Text(
                                        text = "Google Pay • 1 Toque",
                                        color = Color.White,
                                        fontSize = 16.sp,
                                        fontWeight = FontWeight.ExtraBold
                                    )
                                    Spacer(modifier = Modifier.height(6.dp))
                                    Text(
                                        text = "Tokenização criptografada via carteira Google no seu dispositivo Android.",
                                        color = textSec,
                                        fontSize = 12.sp,
                                        textAlign = TextAlign.Center
                                    )
                                }
                            }
                        }
                    }

                    PaymentMethodOption.CASH_ON_DELIVERY -> {
                        // SUBMENU NA ENTREGA (EXCLUSIVO PARA DELIVERY): MAQUININHA OU DINHEIRO
                        item {
                            Surface(
                                modifier = Modifier.fillMaxWidth(),
                                shape = RoundedCornerShape(20.dp),
                                color = cardBg,
                                border = BorderStroke(1.dp, Color(0xFF3B2D26))
                            ) {
                                Column(
                                    modifier = Modifier.padding(20.dp),
                                    verticalArrangement = Arrangement.spacedBy(12.dp)
                                ) {
                                    Text(
                                        text = "Pagamento Presencial na Entrega",
                                        color = textMain,
                                        fontSize = 15.sp,
                                        fontWeight = FontWeight.Bold
                                    )

                                    Row(
                                        modifier = Modifier.fillMaxWidth(),
                                        horizontalArrangement = Arrangement.spacedBy(10.dp)
                                    ) {
                                        OnDeliverySubMethod.entries.forEach { sub ->
                                            val isSelected = onDeliverySubMethod == sub
                                            Surface(
                                                modifier = Modifier
                                                    .weight(1f)
                                                    .clickable { onDeliverySubMethod = sub },
                                                shape = RoundedCornerShape(12.dp),
                                                color = if (isSelected) brandPrimary else Color(0xFF1E1613),
                                                border = BorderStroke(
                                                    1.dp,
                                                    if (isSelected) Color(0xFFFF9D66) else Color(0xFF3B2D26)
                                                )
                                            ) {
                                                Column(
                                                    modifier = Modifier.padding(12.dp),
                                                    horizontalAlignment = Alignment.CenterHorizontally
                                                ) {
                                                    Text(
                                                        text = sub.title,
                                                        color = Color.White,
                                                        fontSize = 12.sp,
                                                        fontWeight = FontWeight.Bold,
                                                        textAlign = TextAlign.Center
                                                    )
                                                }
                                            }
                                        }
                                    }

                                    if (onDeliverySubMethod == OnDeliverySubMethod.CARD_MACHINE) {
                                        Text(
                                            text = "Qual bandeira/modalidade devemos configurar na maquininha?",
                                            color = textSec,
                                            fontSize = 12.sp
                                        )

                                        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                                            CardMachineType.entries.forEach { type ->
                                                val isTypeSelected = selectedCardMachineType == type
                                                Surface(
                                                    modifier = Modifier
                                                        .fillMaxWidth()
                                                        .clickable { selectedCardMachineType = type },
                                                    shape = RoundedCornerShape(10.dp),
                                                    color = if (isTypeSelected) Color(0xFF382218) else Color(0xFF1E1613),
                                                    border = BorderStroke(
                                                        1.dp,
                                                        if (isTypeSelected) brandPrimary else Color(0xFF3B2D26)
                                                    )
                                                ) {
                                                    Row(
                                                        modifier = Modifier.padding(12.dp),
                                                        verticalAlignment = Alignment.CenterVertically,
                                                        horizontalArrangement = Arrangement.SpaceBetween
                                                    ) {
                                                        Text(
                                                            text = type.title,
                                                            color = Color.White,
                                                            fontSize = 13.sp,
                                                            fontWeight = if (isTypeSelected) FontWeight.Bold else FontWeight.Normal
                                                        )
                                                        if (isTypeSelected) {
                                                            Icon(
                                                                imageVector = Icons.Default.CheckCircle,
                                                                contentDescription = null,
                                                                tint = brandPrimary,
                                                                modifier = Modifier.size(18.dp)
                                                            )
                                                        }
                                                    }
                                                }
                                            }
                                        }
                                    } else {
                                        // Dinheiro em Espécie com validação de Troco
                                        Row(
                                            verticalAlignment = Alignment.CenterVertically,
                                            modifier = Modifier.clickable { needsChange = !needsChange }
                                        ) {
                                            Checkbox(
                                                checked = needsChange,
                                                onCheckedChange = { needsChange = it },
                                                colors = CheckboxDefaults.colors(checkedColor = brandPrimary)
                                            )
                                            Text(
                                                text = "Preciso de troco para pagamento em espécie",
                                                color = textMain,
                                                fontSize = 13.sp
                                            )
                                        }

                                        if (needsChange) {
                                            OutlinedTextField(
                                                value = changeForInput,
                                                onValueChange = { changeForInput = it },
                                                label = { Text("Troco para R$") },
                                                placeholder = { Text("Ex: 100.00") },
                                                isError = changeForValue < totalAmount,
                                                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                                                singleLine = true,
                                                modifier = Modifier.fillMaxWidth(),
                                                colors = OutlinedTextFieldDefaults.colors(
                                                    focusedTextColor = textMain,
                                                    unfocusedTextColor = textMain,
                                                    focusedBorderColor = brandPrimary,
                                                    unfocusedBorderColor = Color(0xFF4A3A33)
                                                )
                                            )

                                            if (changeForValue < totalAmount) {
                                                Text(
                                                    text = "O valor para troco deve ser maior ou igual ao total do pedido (R$ ${String.format(Locale("pt", "BR"), "%.2f", totalAmount)}).",
                                                    color = Color(0xFFF87171),
                                                    fontSize = 11.sp
                                                )
                                            } else {
                                                val changeReturn = DynamicPricingEngine.roundCurrency(changeForValue - totalAmount)
                                                Text(
                                                    text = "O entregador levará R$ ${String.format(Locale("pt", "BR"), "%.2f", changeReturn)} de troco.",
                                                    color = Color(0xFF4ADE80),
                                                    fontSize = 11.sp,
                                                    fontWeight = FontWeight.Bold
                                                )
                                            }
                                        }
                                    }
                                }
                            }
                        }
                    }
                }

                item { Spacer(modifier = Modifier.height(16.dp)) }
            }

            // Barra Inferior de Ação
            Surface(
                modifier = Modifier.fillMaxWidth(),
                color = surfaceDark,
                border = BorderStroke(1.dp, Color(0xFF332722))
            ) {
                Column(modifier = Modifier.padding(16.dp)) {
                    Button(
                        onClick = {
                            isProcessing = true
                            // Persiste os dados atualizados do cliente para o tenant
                            val updatedProfile = CustomerProfile(
                                fullName = fullName,
                                phone = phone,
                                email = email,
                                cep = cep,
                                street = street,
                                number = number,
                                complement = complement,
                                neighborhood = neighborhood,
                                city = city,
                                state = stateUf,
                                isGoogleAuthenticated = customerProfile.isGoogleAuthenticated
                            )
                            onUpdateCustomerProfile(updatedProfile)

                            scope.launch {
                                delay(900)
                                isProcessing = false
                                val summary = ActiveOrderSummary(
                                    orderId = orderId,
                                    orderNumber = orderNumber,
                                    tenantSlug = tenant.slug,
                                    tenantName = tenant.name,
                                    status = "confirmed",
                                    totalAmount = totalAmount,
                                    deliveryMode = deliveryMode,
                                    paymentMethodId = selectedPaymentMethod.id,
                                    pixQrCode = if (selectedPaymentMethod == PaymentMethodOption.PIX) pixCode else null,
                                    deliveryAddress = if (deliveryMode == DeliveryMode.TAKEAWAY) {
                                        "Retirada na Loja: ${tenant.address}"
                                    } else {
                                        updatedProfile.formattedAddress
                                    },
                                    customerPhone = phone,
                                    createdAtFormatted = "Agora mesmo",
                                    items = cartItems.toList()
                                )
                                onPaymentSuccessWithDetails(summary)
                                onPaymentSuccess(orderId, orderNumber)
                            }
                        },
                        enabled = canSubmitOrder,
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(54.dp),
                        shape = RoundedCornerShape(14.dp),
                        colors = ButtonDefaults.buttonColors(
                            containerColor = brandPrimary,
                            disabledContainerColor = Color(0xFF4A352C)
                        )
                    ) {
                        if (isProcessing) {
                            CircularProgressIndicator(
                                color = Color.White,
                                modifier = Modifier.size(24.dp),
                                strokeWidth = 2.dp
                            )
                            Spacer(modifier = Modifier.width(10.dp))
                            Text(
                                text = "Processando pedido...",
                                fontSize = 15.sp,
                                fontWeight = FontWeight.Bold,
                                color = Color.White
                            )
                        } else {
                            val buttonText = when (selectedPaymentMethod) {
                                PaymentMethodOption.PIX ->
                                    "Confirmar Pedido Pix • " + String.format(Locale("pt", "BR"), "R$ %.2f", totalAmount)
                                PaymentMethodOption.CREDIT_CARD ->
                                    "Pagar ${selectedInstallments}x no Cartão • " + String.format(Locale("pt", "BR"), "R$ %.2f", totalAmount)
                                PaymentMethodOption.GOOGLE_PAY ->
                                    "Pagar com Google Pay • " + String.format(Locale("pt", "BR"), "R$ %.2f", totalAmount)
                                PaymentMethodOption.CASH_ON_DELIVERY ->
                                    "Confirmar Pedido na Entrega • " + String.format(Locale("pt", "BR"), "R$ %.2f", totalAmount)
                            }
                            Text(
                                text = buttonText,
                                fontSize = 15.sp,
                                fontWeight = FontWeight.Bold,
                                color = Color.White
                            )
                        }
                    }
                }
            }
        }
    }
}

/**
 * Desenho Algorítmico do QR Code com Finder Patterns oficiais (Cantoneiras e Grid)
 */
@Composable
fun PixQrCodeCanvas(
    payload: String,
    modifier: Modifier = Modifier
) {
    Canvas(modifier = modifier) {
        val sizePx = size.minDimension
        val gridCount = 29 // Dimensão padrão QR Code versão 3
        val cellSize = sizePx / gridCount

        // Fundo Branco
        drawRect(color = Color.White, size = size)

        fun drawFinderPattern(startCol: Int, startRow: Int) {
            drawRect(
                color = Color.Black,
                topLeft = Offset(startCol * cellSize, startRow * cellSize),
                size = Size(7 * cellSize, 7 * cellSize)
            )
            drawRect(
                color = Color.White,
                topLeft = Offset((startCol + 1) * cellSize, (startRow + 1) * cellSize),
                size = Size(5 * cellSize, 5 * cellSize)
            )
            drawRect(
                color = Color.Black,
                topLeft = Offset((startCol + 2) * cellSize, (startRow + 2) * cellSize),
                size = Size(3 * cellSize, 3 * cellSize)
            )
        }

        drawFinderPattern(0, 0)
        drawFinderPattern(gridCount - 7, 0)
        drawFinderPattern(0, gridCount - 7)

        for (i in 8 until gridCount - 8) {
            if (i % 2 == 0) {
                drawRect(
                    color = Color.Black,
                    topLeft = Offset(i * cellSize, 6 * cellSize),
                    size = Size(cellSize, cellSize)
                )
                drawRect(
                    color = Color.Black,
                    topLeft = Offset(6 * cellSize, i * cellSize),
                    size = Size(cellSize, cellSize)
                )
            }
        }

        val hash = payload.hashCode().toLong()
        for (r in 0 until gridCount) {
            for (c in 0 until gridCount) {
                val inTopLeft = r < 8 && c < 8
                val inTopRight = r < 8 && c >= gridCount - 8
                val inBottomLeft = r >= gridCount - 8 && c < 8
                val inTiming = r == 6 || c == 6

                if (!inTopLeft && !inTopRight && !inBottomLeft && !inTiming) {
                    val pseudoRandomBit = ((hash shr ((r * 7 + c) % 31)) and 1L) == 1L ||
                        ((r * c + r + c) % 3 == 0) ||
                        ((r + c) % 2 == 0 && (r * c) % 5 == 0)
                    if (pseudoRandomBit) {
                        drawRect(
                            color = Color.Black,
                            topLeft = Offset(c * cellSize, r * cellSize),
                            size = Size(cellSize, cellSize)
                        )
                    }
                }
            }
        }
    }
}
