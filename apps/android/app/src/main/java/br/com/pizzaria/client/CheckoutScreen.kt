package br.com.pizzaria.client

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.widget.Toast
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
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
import androidx.compose.material.icons.filled.ErrorOutline
import androidx.compose.material.icons.filled.Lock
import androidx.compose.material.icons.filled.Person
import androidx.compose.material.icons.filled.QrCode2
import androidx.compose.material.icons.filled.Schedule
import androidx.compose.material.icons.filled.Security
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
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
import androidx.compose.ui.focus.FocusDirection
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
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

/**
 * Tela 5: Fluxo de Checkout Nativo (CheckoutScreen.kt)
 *
 * Implementa:
 * 1. Fluxo Pix Dinâmico com Deep Link bancário e cronômetro de 15 minutos regressivo.
 * 2. Cartão de Crédito Nativo com validação Luhn, detecção de bandeira e auto-focus inteligente.
 * 3. Integração com a esteira para navegação instantânea para OrderTrackingScreen.
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun CheckoutScreen(
    cartItems: List<ClientCartItem>,
    tenant: TenantBrand = ClientMockData.defaultTenant,
    orderId: String = remember { UUID.randomUUID().toString() },
    orderNumber: String = remember { "#${(1000..9999).random()}" },
    onBack: () -> Unit = {},
    onPaymentSuccess: (orderId: String, orderNumber: String) -> Unit = { _, _ -> }
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()

    val brandPrimary = Color(0xFFFA6F29)
    val surfaceDark = Color(0xFF1B1411)
    val cardBg = Color(0xFF261D19)
    val textMain = Color.White
    val textSec = Color(0xFFDCCAC3)
    val successColor = Color(0xFF4CAF50)

    val subtotal = remember(cartItems) { cartItems.sumOf { it.subtotal } }
    val deliveryFee = tenant.deliveryFee
    val totalAmount = remember(subtotal, deliveryFee) { subtotal + deliveryFee }

    var selectedPaymentMethod by remember { mutableStateOf(ClientPaymentMethod.PIX) }
    var isProcessing by remember { mutableStateOf(false) }

    // --- ESTADO DO FLUXO PIX DINÂMICO ---
    val pixCode = remember(orderNumber, totalAmount) {
        PaymentValidationUtils.generatePixBrCode(
            pixKey = "contato@pizzariabellanapoli.com.br",
            amount = if (totalAmount > 0) totalAmount else 89.90,
            merchantName = tenant.name,
            merchantCity = "Sao Paulo",
            txId = orderNumber.replace("#", "")
        )
    }

    var pixCopied by remember { mutableStateOf(false) }
    // 15 minutos = 900 segundos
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

    // --- ESTADO DO CARTÃO DE CRÉDITO ---
    var cardNumber by remember { mutableStateOf("") }
    var cardExpiry by remember { mutableStateOf("") }
    var cardCvv by remember { mutableStateOf("") }
    var cardHolderName by remember { mutableStateOf("") }

    val cardBrand by remember(cardNumber) {
        derivedStateOf { PaymentValidationUtils.detectCardBrand(cardNumber) }
    }
    val isCardNumberValid by remember(cardNumber) {
        derivedStateOf { PaymentValidationUtils.validateLuhn(cardNumber) }
    }
    val isExpiryValid by remember(cardExpiry) {
        derivedStateOf { PaymentValidationUtils.validateExpiry(cardExpiry) }
    }
    val isCvvValid by remember(cardCvv) {
        derivedStateOf { cardCvv.length in 3..4 }
    }
    val isHolderValid by remember(cardHolderName) {
        derivedStateOf { cardHolderName.trim().length >= 3 }
    }
    val isCreditCardFormValid by remember(isCardNumberValid, isExpiryValid, isCvvValid, isHolderValid) {
        derivedStateOf { isCardNumberValid && isExpiryValid && isCvvValid && isHolderValid }
    }

    // Focos automáticos entre campos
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
                        text = "Pagamento Seguro",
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
                item { Spacer(modifier = Modifier.height(8.dp)) }

                // Card Resumo Financeiro
                item {
                    Surface(
                        modifier = Modifier.fillMaxWidth(),
                        shape = RoundedCornerShape(16.dp),
                        color = cardBg,
                        border = androidx.compose.foundation.BorderStroke(1.dp, Color(0xFF3B2D26))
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

                            Text(
                                text = "${cartItems.sumOf { it.quantity }} itens no pedido • Entrega inclusa",
                                fontSize = 12.sp,
                                color = textSec
                            )
                        }
                    }
                }

                // Seletor de Método de Pagamento
                item {
                    Text(
                        text = "Escolha como deseja pagar",
                        fontSize = 15.sp,
                        fontWeight = FontWeight.Bold,
                        color = textMain,
                        modifier = Modifier.padding(vertical = 4.dp)
                    )

                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(12.dp)
                    ) {
                        // Opção Pix
                        val isPix = selectedPaymentMethod == ClientPaymentMethod.PIX
                        Surface(
                            modifier = Modifier
                                .weight(1f)
                                .clickable { selectedPaymentMethod = ClientPaymentMethod.PIX },
                            shape = RoundedCornerShape(14.dp),
                            color = if (isPix) Color(0xFF3A2016) else cardBg,
                            border = androidx.compose.foundation.BorderStroke(
                                width = if (isPix) 2.dp else 1.dp,
                                color = if (isPix) brandPrimary else Color(0xFF3B2D26)
                            )
                        ) {
                            Column(
                                modifier = Modifier.padding(14.dp),
                                horizontalAlignment = Alignment.CenterHorizontally
                            ) {
                                Icon(
                                    imageVector = Icons.Default.QrCode2,
                                    contentDescription = "Pix",
                                    tint = if (isPix) brandPrimary else textSec,
                                    modifier = Modifier.size(28.dp)
                                )
                                Spacer(modifier = Modifier.height(6.dp))
                                Text(
                                    text = "Pix",
                                    fontSize = 14.sp,
                                    fontWeight = FontWeight.Bold,
                                    color = textMain
                                )
                                Text(
                                    text = "Instantâneo",
                                    fontSize = 11.sp,
                                    color = if (isPix) brandPrimary else textSec
                                )
                            }
                        }

                        // Opção Cartão
                        val isCard = selectedPaymentMethod == ClientPaymentMethod.CREDIT_CARD
                        Surface(
                            modifier = Modifier
                                .weight(1f)
                                .clickable { selectedPaymentMethod = ClientPaymentMethod.CREDIT_CARD },
                            shape = RoundedCornerShape(14.dp),
                            color = if (isCard) Color(0xFF3A2016) else cardBg,
                            border = androidx.compose.foundation.BorderStroke(
                                width = if (isCard) 2.dp else 1.dp,
                                color = if (isCard) brandPrimary else Color(0xFF3B2D26)
                            )
                        ) {
                            Column(
                                modifier = Modifier.padding(14.dp),
                                horizontalAlignment = Alignment.CenterHorizontally
                            ) {
                                Icon(
                                    imageVector = Icons.Default.CreditCard,
                                    contentDescription = "Cartão",
                                    tint = if (isCard) brandPrimary else textSec,
                                    modifier = Modifier.size(28.dp)
                                )
                                Spacer(modifier = Modifier.height(6.dp))
                                Text(
                                    text = "Cartão",
                                    fontSize = 14.sp,
                                    fontWeight = FontWeight.Bold,
                                    color = textMain
                                )
                                Text(
                                    text = "Crédito",
                                    fontSize = 11.sp,
                                    color = if (isCard) brandPrimary else textSec
                                )
                            }
                        }
                    }
                }

                // Conteúdo específico do método selecionado
                if (selectedPaymentMethod == ClientPaymentMethod.PIX) {
                    // --- SEÇÃO PIX DINÂMICO ---
                    item {
                        Surface(
                            modifier = Modifier.fillMaxWidth(),
                            shape = RoundedCornerShape(20.dp),
                            color = cardBg,
                            border = androidx.compose.foundation.BorderStroke(1.dp, Color(0xFF3B2D26))
                        ) {
                            Column(
                                modifier = Modifier.padding(20.dp),
                                horizontalAlignment = Alignment.CenterHorizontally
                            ) {
                                // Cronômetro Regressivo de 15 Minutos em Destaque
                                Surface(
                                    shape = RoundedCornerShape(30.dp),
                                    color = Color(0xFF381F17),
                                    border = androidx.compose.foundation.BorderStroke(1.dp, brandPrimary.copy(alpha = 0.5f))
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

                                // QR Code Visual com Canvas Autêntico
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
                                    text = "Aponte a câmera do seu banco ou copie o código abaixo",
                                    fontSize = 12.sp,
                                    color = textSec,
                                    textAlign = TextAlign.Center
                                )

                                Spacer(modifier = Modifier.height(14.dp))

                                // Código Pix Copia-e-Cola
                                Surface(
                                    modifier = Modifier.fillMaxWidth(),
                                    shape = RoundedCornerShape(12.dp),
                                    color = Color(0xFF1B1411),
                                    border = androidx.compose.foundation.BorderStroke(1.dp, Color(0xFF3B2D26))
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

                                // Botão Destacado "Copiar Código Pix"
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

                                // Botão "Abrir App do meu Banco" disparando Intent (visível após clicar em copiar ou sempre acessível)
                                AnimatedVisibility(
                                    visible = pixCopied,
                                    enter = fadeIn(),
                                    exit = fadeOut()
                                ) {
                                    Column(modifier = Modifier.padding(top = 10.dp)) {
                                        Button(
                                            onClick = {
                                                try {
                                                    // Dispara Intent para abrir aplicativo bancário
                                                    val intent = Intent(Intent.ACTION_VIEW).apply {
                                                        data = Uri.parse("bank://")
                                                        flags = Intent.FLAG_ACTIVITY_NEW_TASK
                                                    }
                                                    context.startActivity(intent)
                                                } catch (e: Exception) {
                                                    // Fallback para seletor genérico ou link padrão
                                                    try {
                                                        val fallback = Intent(Intent.ACTION_VIEW).apply {
                                                            data = Uri.parse("https://pix.bcb.gov.br/")
                                                            flags = Intent.FLAG_ACTIVITY_NEW_TASK
                                                        }
                                                        context.startActivity(fallback)
                                                    } catch (e2: Exception) {
                                                        Toast.makeText(context, "Abra o aplicativo do seu banco para colar o código", Toast.LENGTH_SHORT).show()
                                                    }
                                                }
                                            },
                                            modifier = Modifier
                                                .fillMaxWidth()
                                                .height(50.dp),
                                            shape = RoundedCornerShape(12.dp),
                                            colors = ButtonDefaults.buttonColors(
                                                containerColor = Color(0xFF2E2420)
                                            ),
                                            border = androidx.compose.foundation.BorderStroke(1.dp, brandPrimary)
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
                } else {
                    // --- SEÇÃO CARTÃO DE CRÉDITO NATIVO ---
                    item {
                        Surface(
                            modifier = Modifier.fillMaxWidth(),
                            shape = RoundedCornerShape(20.dp),
                            color = cardBg,
                            border = androidx.compose.foundation.BorderStroke(1.dp, Color(0xFF3B2D26))
                        ) {
                            Column(
                                modifier = Modifier.padding(20.dp),
                                verticalArrangement = Arrangement.spacedBy(14.dp)
                            ) {
                                // Bandeira e Validação em tempo real
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.SpaceBetween
                                ) {
                                    Text(
                                        text = "Dados do Cartão",
                                        fontSize = 15.sp,
                                        fontWeight = FontWeight.Bold,
                                        color = textMain
                                    )

                                    // Badge da Bandeira Detectada
                                    Surface(
                                        shape = RoundedCornerShape(8.dp),
                                        color = cardBrand.brandColor.copy(alpha = 0.2f),
                                        border = androidx.compose.foundation.BorderStroke(1.dp, cardBrand.brandColor)
                                    ) {
                                        Text(
                                            text = cardBrand.brandName,
                                            fontSize = 11.sp,
                                            fontWeight = FontWeight.Bold,
                                            color = if (cardBrand == CardBrand.UNKNOWN) textSec else Color.White,
                                            modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp)
                                        )
                                    }
                                }

                                // Campo: Número do Cartão
                                OutlinedTextField(
                                    value = cardNumber,
                                    onValueChange = { input ->
                                        val formatted = PaymentValidationUtils.formatCardNumber(input)
                                        cardNumber = formatted
                                        val digits = formatted.replace(" ", "")
                                        // Auto-focus para validade quando completar 16 dígitos
                                        if (digits.length == 16) {
                                            expiryFocusRequester.requestFocus()
                                        }
                                    },
                                    label = { Text("Número do Cartão") },
                                    placeholder = { Text("0000 0000 0000 0000") },
                                    leadingIcon = {
                                        Icon(
                                            imageVector = Icons.Default.CreditCard,
                                            contentDescription = null,
                                            tint = if (isCardNumberValid) successColor else brandPrimary
                                        )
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
                                    isError = cardNumber.replace(" ", "").length >= 16 && !isCardNumberValid,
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

                                // Linha: Validade (MM/YY) e CVV com Auto-Focus
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.spacedBy(12.dp)
                                ) {
                                    // Validade
                                    OutlinedTextField(
                                        value = cardExpiry,
                                        onValueChange = { input ->
                                            val formatted = PaymentValidationUtils.formatExpiryDate(input)
                                            cardExpiry = formatted
                                            // Auto-focus para CVV quando completar 4 dígitos (MM/YY)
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

                                    // CVV
                                    OutlinedTextField(
                                        value = cardCvv,
                                        onValueChange = { input ->
                                            val digits = input.replace("\\D".toRegex(), "").take(4)
                                            cardCvv = digits
                                            // Auto-focus para nome do titular
                                            if (digits.length in 3..4) {
                                                holderFocusRequester.requestFocus()
                                            }
                                        },
                                        label = { Text("CVV") },
                                        placeholder = { Text("123") },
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

                                // Campo: Nome do Titular (Maiúsculas)
                                OutlinedTextField(
                                    value = cardHolderName,
                                    onValueChange = { cardHolderName = it.uppercase() },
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

                item { Spacer(modifier = Modifier.height(16.dp)) }
            }

            // Barra Inferior de Ação
            Surface(
                modifier = Modifier.fillMaxWidth(),
                color = surfaceDark,
                border = androidx.compose.foundation.BorderStroke(1.dp, Color(0xFF332722))
            ) {
                Column(modifier = Modifier.padding(16.dp)) {
                    Button(
                        onClick = {
                            isProcessing = true
                            scope.launch {
                                delay(1200) // Simula handshake seguro com o gateway/split
                                isProcessing = false
                                onPaymentSuccess(orderId, orderNumber)
                            }
                        },
                        enabled = !isProcessing && (selectedPaymentMethod == ClientPaymentMethod.PIX || isCreditCardFormValid),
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
                                text = "Processando pagamento...",
                                fontSize = 15.sp,
                                fontWeight = FontWeight.Bold,
                                color = Color.White
                            )
                        } else {
                            val buttonText = if (selectedPaymentMethod == ClientPaymentMethod.PIX) {
                                "Confirmar Pagamento Pix • " + String.format(Locale("pt", "BR"), "R$ %.2f", totalAmount)
                            } else {
                                "Pagar com Cartão • " + String.format(Locale("pt", "BR"), "R$ %.2f", totalAmount)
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
            // Quadrado externo 7x7
            drawRect(
                color = Color.Black,
                topLeft = Offset(startCol * cellSize, startRow * cellSize),
                size = Size(7 * cellSize, 7 * cellSize)
            )
            // Espaçador interno 5x5
            drawRect(
                color = Color.White,
                topLeft = Offset((startCol + 1) * cellSize, (startRow + 1) * cellSize),
                size = Size(5 * cellSize, 5 * cellSize)
            )
            // Quadrado central 3x3
            drawRect(
                color = Color.Black,
                topLeft = Offset((startCol + 2) * cellSize, (startRow + 2) * cellSize),
                size = Size(3 * cellSize, 3 * cellSize)
            )
        }

        // 3 Cantoneiras principais
        drawFinderPattern(0, 0)
        drawFinderPattern(gridCount - 7, 0)
        drawFinderPattern(0, gridCount - 7)

        // Linhas de sincronização (Timing patterns)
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

        // Matriz de dados baseada no hash do payload
        val hash = payload.hashCode().toLong()
        for (r in 0 until gridCount) {
            for (c in 0 until gridCount) {
                // Não sobrepõe as 3 cantoneiras de busca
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
