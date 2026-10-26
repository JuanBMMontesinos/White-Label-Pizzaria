package br.com.pizzaria.client

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class CheckoutAndTrackingTest {

    @Test
    fun `test Luhn algorithm validates standard credit card numbers and rejects repeated digits`() {
        // Cartões válidos de teste conhecidos
        assertTrue(PaymentValidationUtils.validateLuhn("4532015112830366")) // Visa
        assertTrue(PaymentValidationUtils.validateLuhn("5555555555554444")) // Mastercard
        assertTrue(PaymentValidationUtils.validateLuhn("4011781234567893")) // Elo

        // Cartões com dígito verificador inválido ou dígitos todos repetidos
        assertFalse(PaymentValidationUtils.validateLuhn("4532015112830367"))
        assertFalse(PaymentValidationUtils.validateLuhn("1234567890123456"))
        assertFalse(PaymentValidationUtils.validateLuhn("0000000000000000"))
        assertFalse(PaymentValidationUtils.validateLuhn("4444444444444444"))
    }

    @Test
    fun `test card brand automatic detection by BIN prefix with Elo and Hipercard priority`() {
        // Elo (deve ser avaliado antes do Visa quando começa com 4011, 4312, 4389, etc.)
        assertEquals(CardBrand.ELO, PaymentValidationUtils.detectCardBrand("4011 7812 3456 7890"))
        assertEquals(CardBrand.ELO, PaymentValidationUtils.detectCardBrand("5067 1234 5678 9012"))
        assertEquals(CardBrand.ELO, PaymentValidationUtils.detectCardBrand("6363 6812 3456 7890"))

        // Hipercard (606282, 3841)
        assertEquals(CardBrand.HIPERCARD, PaymentValidationUtils.detectCardBrand("6062 8212 3456 7890"))
        assertEquals(CardBrand.HIPERCARD, PaymentValidationUtils.detectCardBrand("3841 0012 3456 7890"))

        // American Express (34, 37)
        assertEquals(CardBrand.AMEX, PaymentValidationUtils.detectCardBrand("3782 8224 6310 005"))
        assertEquals(CardBrand.AMEX, PaymentValidationUtils.detectCardBrand("3400 1234 5678 901"))

        // Visa (inicia com 4)
        assertEquals(CardBrand.VISA, PaymentValidationUtils.detectCardBrand("4111 2222 3333 4444"))

        // Mastercard (51-55 e 2221-2720)
        assertEquals(CardBrand.MASTERCARD, PaymentValidationUtils.detectCardBrand("5200 1234 5678 9012"))
        assertEquals(CardBrand.MASTERCARD, PaymentValidationUtils.detectCardBrand("2221 0012 3456 7890"))

        // Desconhecido
        assertEquals(CardBrand.UNKNOWN, PaymentValidationUtils.detectCardBrand("9999 1234 5678 9012"))
    }

    @Test
    fun `test CVV validation enforces 4 digits for Amex and 3 digits for others`() {
        assertTrue(PaymentValidationUtils.isValidCvv("1234", CardBrand.AMEX))
        assertFalse(PaymentValidationUtils.isValidCvv("123", CardBrand.AMEX))

        assertTrue(PaymentValidationUtils.isValidCvv("123", CardBrand.VISA))
        assertTrue(PaymentValidationUtils.isValidCvv("987", CardBrand.MASTERCARD))
        assertFalse(PaymentValidationUtils.isValidCvv("1234", CardBrand.VISA))
    }

    @Test
    fun `test expiry date validation`() {
        // Futuro válido (ex: 12/35)
        assertTrue(PaymentValidationUtils.validateExpiry("12/35"))
        assertTrue(PaymentValidationUtils.validateExpiry("06/30"))

        // Mês inválido
        assertFalse(PaymentValidationUtils.validateExpiry("13/30"))
        assertFalse(PaymentValidationUtils.validateExpiry("00/30"))

        // Passado expirado
        assertFalse(PaymentValidationUtils.validateExpiry("01/20"))
        assertFalse(PaymentValidationUtils.validateExpiry("05/19"))

        // Formato incompleto
        assertFalse(PaymentValidationUtils.validateExpiry("12"))
    }

    @Test
    fun `test Pix dynamic BRCode generation contains EMV standard fields and deterministic CRC16-CCITT`() {
        val pixCode = PaymentValidationUtils.generatePixBrCode(
            pixKey = "contato@pizzariabellanapoli.com.br",
            amount = 89.90,
            merchantName = "Pizzaria São Paulo",
            merchantCity = "São Paulo",
            txId = "PED1042"
        )

        // Verifica cabeçalhos, remoção de acentos e tags EMV Pix obrigatórios
        assertTrue(pixCode.startsWith("000201"))
        assertTrue(pixCode.contains("BR.GOV.BCB.PIX"))
        assertTrue(pixCode.contains("contato@pizzariabellanapoli.com.br"))
        assertTrue(pixCode.contains("5303986")) // BRL
        assertTrue(pixCode.contains("540589.90")) // R$ 89.90
        assertTrue(pixCode.contains("5802BR")) // Brasil
        assertTrue(pixCode.contains("Pizzaria Sao Paulo"))
        assertTrue(pixCode.contains("Sao Paulo"))
        assertTrue(pixCode.contains("6304")) // Tag do CRC16

        // Verifica determinismo do CRC16-CCITT (0x1021)
        val payloadWithoutCrc = pixCode.dropLast(4)
        val expectedCrc = PaymentValidationUtils.crc16(payloadWithoutCrc)
        val actualCrc = pixCode.takeLast(4)
        assertEquals(expectedCrc, actualCrc)
        assertTrue(actualCrc.matches("[0-9A-F]{4}".toRegex()))
    }

    @Test
    fun `test dynamic delivery freight calculation for delivery, takeaway, free threshold and peak surcharge`() {
        // Retirada na loja = R$ 0,00
        val takeawayFreight = PaymentValidationUtils.calculateDeliveryFreight(
            subtotal = 70.0,
            cep = "01310-100",
            baseFee = 6.90,
            peakSurcharge = 0.0,
            deliveryMode = DeliveryMode.TAKEAWAY
        )
        assertEquals(0.0, takeawayFreight.fee, 0.001)
        assertTrue(takeawayFreight.isFreeShipping)

        // Entrega com subtotal >= R$ 120,00 -> frete base grátis
        val freeFreight = PaymentValidationUtils.calculateDeliveryFreight(
            subtotal = 135.0,
            cep = "01310-100",
            baseFee = 6.90,
            peakSurcharge = 0.0,
            deliveryMode = DeliveryMode.DELIVERY
        )
        assertEquals(0.0, freeFreight.baseFee, 0.001)
        assertTrue(freeFreight.isFreeShipping)

        // Entrega em horário de pico (PEAK_MODULATION +R$ 3,50)
        val peakFreight = PaymentValidationUtils.calculateDeliveryFreight(
            subtotal = 140.0,
            cep = "01310-100",
            baseFee = 8.90,
            peakSurcharge = 3.50,
            deliveryMode = DeliveryMode.DELIVERY
        )
        assertEquals(0.0, peakFreight.baseFee, 0.001)
        assertEquals(3.50, peakFreight.peakSurcharge, 0.001)
        assertEquals(3.50, peakFreight.fee, 0.001)
    }

    @Test
    fun `test promotional coupon validation rules`() {
        // PIZZA10 -> 10% de desconto
        val pizza10 = PaymentValidationUtils.validateCoupon("PIZZA10", subtotal = 80.0)
        assertTrue(pizza10.isValid)
        assertEquals(8.0, pizza10.discountAmount, 0.001)

        // PRIMEIRACOMPRA -> 10% de desconto
        val primeira = PaymentValidationUtils.validateCoupon("PRIMEIRACOMPRA", subtotal = 75.0)
        assertTrue(primeira.isValid)
        assertEquals(7.5, primeira.discountAmount, 0.001)

        // FRETEGRATIS -> 5% de desconto
        val freteGratis = PaymentValidationUtils.validateCoupon("FRETEGRATIS", subtotal = 100.0)
        assertTrue(freteGratis.isValid)
        assertEquals(5.0, freteGratis.discountAmount, 0.001)

        // Cupom inválido
        val invalid = PaymentValidationUtils.validateCoupon("DESCONTO99", subtotal = 100.0)
        assertFalse(invalid.isValid)
    }

    @Test
    fun `test takeaway anti-fraud rule blocks cash on delivery`() {
        assertTrue(
            PaymentValidationUtils.isPaymentMethodAllowedForDeliveryMode(
                PaymentMethodOption.CASH_ON_DELIVERY,
                DeliveryMode.DELIVERY
            )
        )
        assertFalse(
            PaymentValidationUtils.isPaymentMethodAllowedForDeliveryMode(
                PaymentMethodOption.CASH_ON_DELIVERY,
                DeliveryMode.TAKEAWAY
            )
        )
        assertTrue(
            PaymentValidationUtils.isPaymentMethodAllowedForDeliveryMode(
                PaymentMethodOption.PIX,
                DeliveryMode.TAKEAWAY
            )
        )
    }

    @Test
    fun `test order timeline step conversion and takeaway labels`() {
        assertEquals(OrderTimelineStep.CONFIRMED, OrderTimelineStep.fromStatusString("pending_payment"))
        assertEquals(OrderTimelineStep.CONFIRMED, OrderTimelineStep.fromStatusString("received"))
        assertEquals(OrderTimelineStep.CONFIRMED, OrderTimelineStep.fromStatusString("confirmed"))

        assertEquals(OrderTimelineStep.KITCHEN, OrderTimelineStep.fromStatusString("preparing"))

        assertEquals(OrderTimelineStep.IN_TRANSIT, OrderTimelineStep.fromStatusString("ready_for_pickup"))
        assertEquals(OrderTimelineStep.IN_TRANSIT, OrderTimelineStep.fromStatusString("in_transit"))

        assertEquals(OrderTimelineStep.DELIVERED, OrderTimelineStep.fromStatusString("delivered"))
        assertEquals(OrderTimelineStep.DELIVERED, OrderTimelineStep.fromStatusString("completed"))

        // Verifica títulos adaptativos para Retirada no Balcão vs Delivery
        assertEquals("Saiu para Entrega", OrderTimelineStep.IN_TRANSIT.titleForMode(DeliveryMode.DELIVERY))
        assertEquals("Pronto para Retirada", OrderTimelineStep.IN_TRANSIT.titleForMode(DeliveryMode.TAKEAWAY))
    }

    @Test
    fun `test card number formatting with spacing`() {
        val formatted = PaymentValidationUtils.formatCardNumber("1234567890123456")
        assertEquals("1234 5678 9012 3456", formatted)

        val partial = PaymentValidationUtils.formatCardNumber("123456")
        assertEquals("1234 56", partial)
    }

    @Test
    fun `test card expiry formatting with slash`() {
        assertEquals("12/28", PaymentValidationUtils.formatExpiryDate("1228"))
        assertEquals("12", PaymentValidationUtils.formatExpiryDate("12"))
    }
}
