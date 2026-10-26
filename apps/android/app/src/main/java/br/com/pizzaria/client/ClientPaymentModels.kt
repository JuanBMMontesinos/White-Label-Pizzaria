package br.com.pizzaria.client

import androidx.compose.ui.graphics.Color
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import java.text.Normalizer
import java.util.Calendar
import java.util.Locale
import java.util.UUID
import kotlin.math.max

/**
 * Formas de Pagamento disponíveis no Checkout Mobile
 */
enum class PaymentMethodOption(
    val id: String,
    val title: String,
    val subtitle: String,
    val iconName: String
) {
    PIX(
        id = "pix",
        title = "Pix Instantâneo",
        subtitle = "Aprovação em segundos com QR Code dinâmico",
        iconName = "pix"
    ),
    CREDIT_CARD(
        id = "credit_card",
        title = "Cartão Online",
        subtitle = "Pague com segurança em até 3x sem juros",
        iconName = "credit_card"
    ),
    GOOGLE_PAY(
        id = "google_pay",
        title = "Google Pay",
        subtitle = "Pagamento rápido e criptografado com 1 toque",
        iconName = "google_pay"
    ),
    CASH_ON_DELIVERY(
        id = "cash_on_delivery",
        title = "Na Entrega",
        subtitle = "Maquininha ou Dinheiro",
        iconName = "payments"
    )
}

typealias ClientPaymentMethod = PaymentMethodOption

/**
 * Bandeiras de Cartão suportadas com detecção automática por BIN
 */
enum class CardBrand(
    val brandName: String,
    val brandColor: Color,
    val maxLength: Int = 16,
    val cvvLength: Int = 3
) {
    VISA("Visa", Color(0xFF1A1F71), maxLength = 16, cvvLength = 3),
    MASTERCARD("Mastercard", Color(0xFFEB001B), maxLength = 16, cvvLength = 3),
    ELO("Elo", Color(0xFFFFB300), maxLength = 16, cvvLength = 3),
    AMEX("American Express", Color(0xFF007BC1), maxLength = 15, cvvLength = 4),
    HIPERCARD("Hipercard", Color(0xFFB31B1B), maxLength = 16, cvvLength = 3),
    UNKNOWN("Cartão de Crédito", Color(0xFF757575), maxLength = 16, cvvLength = 3)
}

data class DeliveryFreightResult(
    val fee: Double,
    val baseFee: Double,
    val peakSurcharge: Double,
    val estimatedMinutes: Int,
    val isFreeShipping: Boolean
)

data class CouponValidationResult(
    val isValid: Boolean,
    val code: String,
    val discountPercent: Int,
    val discountAmount: Double,
    val message: String
)

data class CepLookupResult(
    val cep: String,
    val street: String,
    val neighborhood: String,
    val city: String,
    val state: String,
    val complement: String = ""
)

/**
 * Utilitários de validação de cartão, cálculo de frete, cupons, CEP e geração de Pix BRCode EMV
 */
object PaymentValidationUtils {

    /**
     * Validação do número do cartão via Algoritmo de Luhn (Módulo 10)
     * Rejeita sequências de dígitos todos iguais/zeros e valida de 13 a 19 dígitos.
     */
    fun isValidLuhn(cardNumber: String): Boolean {
        val cleanNumber = cardNumber.replace("\\D".toRegex(), "")
        if (cleanNumber.length !in 13..19) return false
        if (cleanNumber.toSet().size == 1) return false

        var sum = 0
        var alternate = false
        for (i in cleanNumber.length - 1 downTo 0) {
            var n = cleanNumber[i] - '0'
            if (alternate) {
                n *= 2
                if (n > 9) {
                    n -= 9
                }
            }
            sum += n
            alternate = !alternate
        }
        return (sum % 10 == 0)
    }

    fun validateLuhn(cardNumber: String): Boolean = isValidLuhn(cardNumber)

    /**
     * Detecção automática da bandeira através do BIN do cartão.
     * IMPORTANTE: Elo e Hipercard são checados antes de Amex, Visa e Mastercard.
     */
    fun detectCardBrand(cardNumber: String): CardBrand {
        val clean = cardNumber.replace("\\D".toRegex(), "")
        if (clean.isEmpty()) return CardBrand.UNKNOWN

        // 1. Elo: BINs conhecidos brasileiros (inclui prefixos iniciados por 4 como 4011, 4389, 4514, 4576)
        val eloPrefixes = listOf(
            "4011", "431274", "4389", "4514", "4576", "5041", "506699", "5067",
            "5090", "6277", "6362", "6363", "6500", "6504", "6505", "6507",
            "6509", "6516", "6550"
        )
        if (eloPrefixes.any { clean.startsWith(it) }) {
            return CardBrand.ELO
        }

        // 2. Hipercard: 606282 ou 3841
        if (clean.startsWith("606282") || clean.startsWith("3841")) {
            return CardBrand.HIPERCARD
        }

        // 3. American Express: 34 ou 37
        if (clean.startsWith("34") || clean.startsWith("37")) {
            return CardBrand.AMEX
        }

        // 4. Visa: começa com 4 (e não é Elo)
        if (clean.startsWith("4")) {
            return CardBrand.VISA
        }

        // 5. Mastercard: 51-55 ou 2221-2720
        if (clean.length >= 2) {
            val prefix2 = clean.substring(0, 2).toIntOrNull() ?: 0
            if (prefix2 in 51..55) return CardBrand.MASTERCARD
        }
        if (clean.length >= 4) {
            val prefix4 = clean.substring(0, 4).toIntOrNull() ?: 0
            if (prefix4 in 2221..2720) return CardBrand.MASTERCARD
        }

        return CardBrand.UNKNOWN
    }

    /**
     * Valida CVV de acordo com a bandeira: 4 dígitos para AMEX, 3 dígitos para as demais.
     */
    fun isValidCvv(cvv: String, brand: CardBrand = CardBrand.UNKNOWN): Boolean {
        val clean = cvv.replace("\\D".toRegex(), "")
        return if (brand == CardBrand.AMEX) {
            clean.length == 4
        } else {
            clean.length == 3
        }
    }

    /**
     * Valida data de validade no formato MM/YY
     */
    fun validateExpiry(expiry: String): Boolean {
        val clean = expiry.replace("\\D".toRegex(), "")
        if (clean.length != 4) return false

        val month = clean.substring(0, 2).toIntOrNull() ?: return false
        val year2Digits = clean.substring(2, 4).toIntOrNull() ?: return false

        if (month !in 1..12) return false

        val currentYear = Calendar.getInstance().get(Calendar.YEAR) % 100
        val currentMonth = Calendar.getInstance().get(Calendar.MONTH) + 1

        return when {
            year2Digits > currentYear -> true
            year2Digits == currentYear -> month >= currentMonth
            else -> false
        }
    }

    fun isValidExpiry(expiry: String): Boolean = validateExpiry(expiry)

    /**
     * Formata número do cartão com espaçamento a cada 4 dígitos
     */
    fun formatCardNumber(input: String): String {
        val digits = input.replace("\\D".toRegex(), "").take(16)
        return digits.chunked(4).joinToString(" ")
    }

    /**
     * Formata validade adicionando barra MM/YY
     */
    fun formatExpiryDate(input: String): String {
        val digits = input.replace("\\D".toRegex(), "").take(4)
        return if (digits.length > 2) {
            "${digits.substring(0, 2)}/${digits.substring(2)}"
        } else {
            digits
        }
    }

    /**
     * Calcula o CRC16-CCITT (0x1021) padrão BACEN para BRCode EMV Pix
     */
    fun crc16(payload: String): String {
        var crc = 0xFFFF
        for (char in payload) {
            crc = crc xor (char.code shl 8)
            for (j in 0 until 8) {
                crc = if ((crc and 0x8000) != 0) {
                    (crc shl 1) xor 0x1021
                } else {
                    crc shl 1
                }
            }
        }
        val hex = (crc and 0xFFFF).toString(16).uppercase(Locale.ROOT)
        return hex.padStart(4, '0')
    }

    private fun formatTlv(tag: String, value: String): String {
        val len = value.length.toString().padStart(2, '0')
        return "$tag$len$value"
    }

    private fun stripAccents(value: String): String {
        return Normalizer.normalize(value.trim(), Normalizer.Form.NFD)
            .replace("\\p{InCombiningDiacriticalMarks}+".toRegex(), "")
    }

    /**
     * Gera o código Pix Copia-e-Cola Dinâmico no padrão Banco Central do Brasil (EMV + CRC16-CCITT)
     */
    fun generatePixPayload(
        pixKey: String = "contato@pizzariabellanapoli.com.br",
        amount: Double,
        merchantName: String = "Bella Napoli",
        merchantCity: String = "Sao Paulo",
        txId: String = "PEDIDOPIZZA"
    ): String {
        val cleanKey = pixKey.trim().ifEmpty { "contato@pizzariabellanapoli.com.br" }
        val cleanName = stripAccents(merchantName).take(25).ifEmpty { "PIZZARIA" }
        val cleanCity = stripAccents(merchantCity).take(15).ifEmpty { "SAO PAULO" }
        val cleanTxId = txId.replace("[^A-Za-z0-9]".toRegex(), "").take(25).ifEmpty { "PEDIDOPIZZA" }
        val formattedAmount = String.format(Locale.US, "%.2f", max(0.0, amount))

        val guiTlv = formatTlv("00", "BR.GOV.BCB.PIX")
        val keyTlv = formatTlv("01", cleanKey)
        val merchantAccountInfo = formatTlv("26", "$guiTlv$keyTlv")

        val payloadNoCrc =
            formatTlv("00", "01") + // Payload Format Indicator
            merchantAccountInfo +
            formatTlv("52", "0000") + // Merchant Category Code
            formatTlv("53", "986") + // Currency BRL (986)
            formatTlv("54", formattedAmount) +
            formatTlv("58", "BR") +
            formatTlv("59", cleanName) +
            formatTlv("60", cleanCity) +
            formatTlv("62", formatTlv("05", cleanTxId)) +
            "6304"

        val checksum = crc16(payloadNoCrc)
        return "$payloadNoCrc$checksum"
    }

    fun generatePixBrCode(
        pixKey: String = "contato@pizzariabellanapoli.com.br",
        amount: Double,
        merchantName: String = "Bella Napoli",
        merchantCity: String = "Sao Paulo",
        txId: String = "PEDIDOPIZZA"
    ): String = generatePixPayload(
        pixKey = pixKey,
        amount = amount,
        merchantName = merchantName,
        merchantCity = merchantCity,
        txId = txId
    )

    /**
     * Calcula o frete dinâmico de entrega considerando:
     * - Modalidade TAKEAWAY (Retirada na Loja): frete sempre R$ 0,00
     * - Frete base grátis para compras com subtotal >= R$ 120,00 (somando peakSurcharge se houver)
     * - Variação pelo último dígito do CEP + sobretaxa de pico se ativa
     */
    fun calculateDeliveryFreight(
        subtotal: Double,
        cep: String = "",
        baseFee: Double = 7.50,
        peakSurcharge: Double = 0.0,
        deliveryMode: DeliveryMode = DeliveryMode.DELIVERY
    ): DeliveryFreightResult {
        if (deliveryMode == DeliveryMode.TAKEAWAY) {
            return DeliveryFreightResult(
                fee = 0.0,
                baseFee = 0.0,
                peakSurcharge = 0.0,
                estimatedMinutes = 25,
                isFreeShipping = true
            )
        }

        val safeSurcharge = DynamicPricingEngine.roundCurrency(max(0.0, peakSurcharge))

        if (subtotal >= 120.0) {
            return DeliveryFreightResult(
                fee = safeSurcharge,
                baseFee = 0.0,
                peakSurcharge = safeSurcharge,
                estimatedMinutes = 40,
                isFreeShipping = true
            )
        }

        val cleanCep = cep.replace("\\D".toRegex(), "")
        val lastDigit = cleanCep.lastOrNull()?.digitToIntOrNull() ?: 0
        val variation = (lastDigit % 3) * 1.50
        val computedBase = DynamicPricingEngine.roundCurrency(max(0.0, baseFee) + variation)
        val finalFee = DynamicPricingEngine.roundCurrency(computedBase + safeSurcharge)
        val estimatedMinutes = 35 + (lastDigit % 4) * 5

        return DeliveryFreightResult(
            fee = finalFee,
            baseFee = computedBase,
            peakSurcharge = safeSurcharge,
            estimatedMinutes = estimatedMinutes,
            isFreeShipping = false
        )
    }

    /**
     * Valida cupons promocionais ('PIZZA10', 'PRIMEIRACOMPRA' = 10%, 'FRETEGRATIS' = 5%)
     */
    fun validateCoupon(code: String, subtotal: Double): CouponValidationResult {
        val cleanCode = code.trim().uppercase(Locale.ROOT)
        if (cleanCode.isEmpty()) {
            return CouponValidationResult(false, "", 0, 0.0, "Digite um código de cupom")
        }

        return when (cleanCode) {
            "PIZZA10", "PRIMEIRACOMPRA" -> {
                val amount = DynamicPricingEngine.roundCurrency(max(0.0, subtotal) * 0.10)
                CouponValidationResult(
                    isValid = true,
                    code = cleanCode,
                    discountPercent = 10,
                    discountAmount = amount,
                    message = "Cupom $cleanCode aplicado: 10% de desconto!"
                )
            }
            "FRETEGRATIS" -> {
                val amount = DynamicPricingEngine.roundCurrency(max(0.0, subtotal) * 0.05)
                CouponValidationResult(
                    isValid = true,
                    code = cleanCode,
                    discountPercent = 5,
                    discountAmount = amount,
                    message = "Cupom FRETEGRATIS aplicado: 5% de desconto!"
                )
            }
            else -> CouponValidationResult(
                isValid = false,
                code = cleanCode,
                discountPercent = 0,
                discountAmount = 0.0,
                message = "Cupom inválido ou expirado"
            )
        }
    }

    /**
     * Regra antifraude: bloqueia pagamento presencial (CASH_ON_DELIVERY) quando em modo TAKEAWAY (Retirada na Loja).
     */
    fun isPaymentMethodAllowedForDeliveryMode(
        method: PaymentMethodOption,
        deliveryMode: DeliveryMode
    ): Boolean {
        if (deliveryMode == DeliveryMode.TAKEAWAY && method == PaymentMethodOption.CASH_ON_DELIVERY) {
            return false
        }
        return true
    }

    /**
     * Formata CEP no padrão 00000-000
     */
    fun formatCep(input: String): String {
        val digits = input.replace("\\D".toRegex(), "").take(8)
        return if (digits.length > 5) {
            "${digits.substring(0, 5)}-${digits.substring(5)}"
        } else {
            digits
        }
    }

    /**
     * Busca de endereço por CEP via HTTP no ViaCEP com fallback resiliente local quando offline.
     */
    suspend fun fetchAddressByCep(rawCep: String): CepLookupResult? = withContext(Dispatchers.IO) {
        val cleanCep = rawCep.replace("\\D".toRegex(), "")
        if (cleanCep.length != 8) return@withContext null

        try {
            val url = URL("https://viacep.com.br/ws/$cleanCep/json/")
            val connection = (url.openConnection() as HttpURLConnection).apply {
                requestMethod = "GET"
                connectTimeout = 2500
                readTimeout = 2500
                setRequestProperty("Accept", "application/json")
            }
            if (connection.responseCode == 200) {
                val body = connection.inputStream.bufferedReader().use { it.readText() }
                val json = JSONObject(body)
                if (!json.optBoolean("erro", false)) {
                    return@withContext CepLookupResult(
                        cep = formatCep(cleanCep),
                        street = json.optString("logradouro", ""),
                        neighborhood = json.optString("bairro", ""),
                        city = json.optString("localidade", "São Paulo"),
                        state = json.optString("uf", "SP"),
                        complement = json.optString("complemento", "")
                    )
                }
            }
        } catch (_: Exception) {
            // Ignora falha de rede e aciona fallback resiliente local
        }

        resolveFallbackCep(cleanCep)
    }

    fun resolveFallbackCep(rawCep: String): CepLookupResult? {
        val cleanCep = rawCep.replace("\\D".toRegex(), "")
        if (cleanCep.length != 8) return null
        return when (cleanCep) {
            "01310100", "01310200" -> CepLookupResult(
                cep = formatCep(cleanCep),
                street = "Avenida Paulista",
                neighborhood = "Bela Vista",
                city = "São Paulo",
                state = "SP"
            )
            "01414001", "01414000" -> CepLookupResult(
                cep = formatCep(cleanCep),
                street = "Rua Haddock Lobo",
                neighborhood = "Cerqueira César",
                city = "São Paulo",
                state = "SP"
            )
            "04538132" -> CepLookupResult(
                cep = formatCep(cleanCep),
                street = "Avenida Brigadeiro Faria Lima",
                neighborhood = "Itaim Bibi",
                city = "São Paulo",
                state = "SP"
            )
            else -> CepLookupResult(
                cep = formatCep(cleanCep),
                street = "Rua das Laranjeiras",
                neighborhood = "Jardins",
                city = "São Paulo",
                state = "SP"
            )
        }
    }
}

/**
 * Dados de Pagamento Pix Dinâmico
 */
data class PixPaymentDetails(
    val qrCodeText: String,
    val qrCodeDataUrl: String? = null,
    val totalAmount: Double,
    val expiresAtTimestampSeconds: Long,
    val orderId: String,
    val orderNumber: String
)

/**
 * 4 Etapas da Linha do Tempo Visual do Pedido
 */
enum class OrderTimelineStep(
    val stepIndex: Int,
    val title: String,
    val subtitle: String
) {
    CONFIRMED(
        stepIndex = 0,
        title = "Pedido Confirmado",
        subtitle = "Pagamento recebido e comanda enviada à cozinha"
    ),
    KITCHEN(
        stepIndex = 1,
        title = "Na Cozinha / Forno",
        subtitle = "Massa aberta artesanalmente e assando no forno a lenha"
    ),
    IN_TRANSIT(
        stepIndex = 2,
        title = "Saiu para Entrega",
        subtitle = "Seu pedido está a caminho com embalagem térmica"
    ),
    DELIVERED(
        stepIndex = 3,
        title = "Pedido Entregue",
        subtitle = "Pedido concluído com sucesso. Bom apetite!"
    );

    fun titleForMode(deliveryMode: DeliveryMode): String {
        return when {
            this == IN_TRANSIT && deliveryMode == DeliveryMode.TAKEAWAY -> "Pronto para Retirada"
            this == DELIVERED && deliveryMode == DeliveryMode.TAKEAWAY -> "Pedido Retirado"
            else -> title
        }
    }

    fun subtitleForMode(deliveryMode: DeliveryMode): String {
        return when {
            this == IN_TRANSIT && deliveryMode == DeliveryMode.TAKEAWAY ->
                "Seu pedido está quentinho aguardando você no balcão da loja"
            this == DELIVERED && deliveryMode == DeliveryMode.TAKEAWAY ->
                "Pedido retirado no balcão com sucesso. Bom apetite!"
            else -> subtitle
        }
    }

    companion object {
        fun fromStatusString(status: String): OrderTimelineStep {
            return when (status.lowercase(Locale.ROOT)) {
                "pending_payment", "received", "confirmed" -> CONFIRMED
                "preparing" -> KITCHEN
                "ready_for_pickup", "in_transit" -> IN_TRANSIT
                "delivered", "completed" -> DELIVERED
                else -> CONFIRMED
            }
        }
    }
}

/**
 * Informações do Entregador
 */
data class CourierDetails(
    val id: String? = null,
    val name: String,
    val phone: String? = null,
    val vehicle: String? = null,
    val photoUrl: String? = null
)

/**
 * Estado Completo de Rastreamento de Pedido
 */
data class OrderTrackingState(
    val orderId: String = UUID.randomUUID().toString(),
    val orderNumber: String = "#1042",
    val status: String = "confirmed",
    val currentStep: OrderTimelineStep = OrderTimelineStep.CONFIRMED,
    val deliveryMode: DeliveryMode = DeliveryMode.DELIVERY,
    val courier: CourierDetails? = null,
    val estimatedMinutes: Int = 35,
    val totalAmount: Double = 89.90,
    val deliveryAddress: String = "Rua das Laranjeiras, 320 - Jardins",
    val isLive: Boolean = true,
    val lastUpdateFormatted: String = "Agora mesmo"
)
