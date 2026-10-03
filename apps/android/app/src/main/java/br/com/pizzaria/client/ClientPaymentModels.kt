package br.com.pizzaria.client

import androidx.compose.ui.graphics.Color
import java.util.Calendar
import java.util.UUID

/**
 * Formas de Pagamento disponíveis no Checkout Mobile
 */
enum class ClientPaymentMethod(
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
        title = "Cartão de Crédito",
        subtitle = "Pague com segurança em até 3x sem juros",
        iconName = "credit_card"
    )
}

/**
 * Bandeiras de Cartão suportadas com detecção automática por BIN
 */
enum class CardBrand(
    val brandName: String,
    val brandColor: Color
) {
    VISA("Visa", Color(0xFF1A1F71)),
    MASTERCARD("Mastercard", Color(0xFFEB001B)),
    ELO("Elo", Color(0xFFFFB300)),
    AMEX("American Express", Color(0xFF007BC1)),
    HIPERCARD("Hipercard", Color(0xFFB31B1B)),
    UNKNOWN("Cartão de Crédito", Color(0xFF757575))
}

/**
 * Utilitários de validação de cartão e geração de Pix BRCode
 */
object PaymentValidationUtils {

    /**
     * Validação do número do cartão via Algoritmo de Luhn (Módulo 10)
     */
    fun validateLuhn(cardNumber: String): Boolean {
        val cleanNumber = cardNumber.replace("\\D".toRegex(), "")
        if (cleanNumber.length < 13 || cleanNumber.length > 19) return false
        if (cleanNumber.all { it == '0' }) return false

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

    /**
     * Detecção automática da bandeira através do BIN do cartão
     */
    fun detectCardBrand(cardNumber: String): CardBrand {
        val clean = cardNumber.replace("\\D".toRegex(), "")
        if (clean.isEmpty()) return CardBrand.UNKNOWN

        // Elo: BINs conhecidos brasileiros
        val eloPrefixes = listOf(
            "4011", "4389", "5041", "5067", "5090", "6277", "6362", "6363",
            "6504", "6509", "506699", "6550", "6516"
        )
        if (eloPrefixes.any { clean.startsWith(it) }) {
            return CardBrand.ELO
        }

        // Hipercard: 606282 ou 3841
        if (clean.startsWith("606282") || clean.startsWith("3841")) {
            return CardBrand.HIPERCARD
        }

        // Amex: 34 ou 37
        if (clean.startsWith("34") || clean.startsWith("37")) {
            return CardBrand.AMEX
        }

        // Visa: começa com 4
        if (clean.startsWith("4")) {
            return CardBrand.VISA
        }

        // Mastercard: 51-55 ou 2221-2720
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
     * Calcula o CRC16-CCITT padrão para BRCode EMV Pix
     */
    private fun crc16(payload: String): String {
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
        val hex = (crc and 0xFFFF).toString(16).uppercase()
        return hex.padStart(4, '0')
    }

    private fun formatTlv(tag: String, value: String): String {
        val len = value.length.toString().padStart(2, '0')
        return "$tag$len$value"
    }

    /**
     * Gera o código Pix Copia-e-Cola Dinâmico no padrão Banco Central do Brasil
     */
    fun generatePixBrCode(
        pixKey: String,
        amount: Double,
        merchantName: String,
        merchantCity: String,
        txId: String
    ): String {
        val cleanKey = pixKey.trim()
        val cleanName = merchantName.take(25).ifEmpty { "PIZZARIA" }
        val cleanCity = merchantCity.take(15).ifEmpty { "SAO PAULO" }
        val cleanTxId = txId.replace("[^A-Za-z0-9]".toRegex(), "").take(25).ifEmpty { "PEDIDOPIZZA" }
        val formattedAmount = String.format(java.util.Locale.US, "%.2f", amount)

        val guiTlv = formatTlv("00", "BR.GOV.BCB.PIX")
        val keyTlv = formatTlv("01", cleanKey)
        val merchantAccountInfo = formatTlv("26", "$guiTlv$keyTlv")

        val payloadNoCrc =
            formatTlv("00", "01") + // Format indicator
            merchantAccountInfo +
            formatTlv("52", "0000") + // Merchant Category
            formatTlv("53", "986") + // BRL Currency
            formatTlv("54", formattedAmount) +
            formatTlv("58", "BR") +
            formatTlv("59", cleanName) +
            formatTlv("60", cleanCity) +
            formatTlv("62", formatTlv("05", cleanTxId)) +
            "6304"

        val checksum = crc16(payloadNoCrc)
        return "$payloadNoCrc$checksum"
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

    companion object {
        fun fromStatusString(status: String): OrderTimelineStep {
            return when (status.lowercase()) {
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
    val courier: CourierDetails? = null,
    val estimatedMinutes: Int = 35,
    val totalAmount: Double = 89.90,
    val deliveryAddress: String = "Rua das Laranjeiras, 320 - Jardins",
    val isLive: Boolean = true,
    val lastUpdateFormatted: String = "Agora mesmo"
)
