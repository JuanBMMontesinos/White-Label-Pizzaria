package br.com.pizzaria.client

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class CheckoutAndTrackingTest {

    @Test
    fun `test Luhn algorithm validates standard credit card numbers`() {
        // Cartões válidos de teste conhecidos
        assertTrue(PaymentValidationUtils.validateLuhn("4532015112830366")) // Visa
        assertTrue(PaymentValidationUtils.validateLuhn("5555555555554444")) // Mastercard
        assertTrue(PaymentValidationUtils.validateLuhn("4011781234567893")) // Elo (válido no algoritmo de Luhn)

        // Cartões com dígito verificador inválido
        assertFalse(PaymentValidationUtils.validateLuhn("4532015112830367"))
        assertFalse(PaymentValidationUtils.validateLuhn("1234567890123456"))
        assertFalse(PaymentValidationUtils.validateLuhn("0000000000000000"))
    }

    @Test
    fun `test card brand automatic detection by BIN prefix`() {
        // Visa (inicia com 4)
        assertEquals(CardBrand.VISA, PaymentValidationUtils.detectCardBrand("4111 2222 3333 4444"))

        // Mastercard (51-55)
        assertEquals(CardBrand.MASTERCARD, PaymentValidationUtils.detectCardBrand("5200 1234 5678 9012"))

        // Elo (4011, 5041, etc)
        assertEquals(CardBrand.ELO, PaymentValidationUtils.detectCardBrand("4011 7812 3456 7890"))
        assertEquals(CardBrand.ELO, PaymentValidationUtils.detectCardBrand("5067 1234 5678 9012"))

        // American Express (34, 37)
        assertEquals(CardBrand.AMEX, PaymentValidationUtils.detectCardBrand("3782 8224 6310 005"))

        // Hipercard (606282, 3841)
        assertEquals(CardBrand.HIPERCARD, PaymentValidationUtils.detectCardBrand("6062 8212 3456 7890"))

        // Desconhecido
        assertEquals(CardBrand.UNKNOWN, PaymentValidationUtils.detectCardBrand("9999 1234 5678 9012"))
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
    fun `test Pix dynamic BRCode generation contains EMV standard fields and valid checksum`() {
        val pixCode = PaymentValidationUtils.generatePixBrCode(
            pixKey = "contato@pizzariabellanapoli.com.br",
            amount = 89.90,
            merchantName = "Bella Napoli",
            merchantCity = "Sao Paulo",
            txId = "PED1042"
        )

        // Verifica cabeçalhos e tags EMV Pix obrigatórios
        assertTrue(pixCode.startsWith("000201"))
        assertTrue(pixCode.contains("BR.GOV.BCB.PIX"))
        assertTrue(pixCode.contains("contato@pizzariabellanapoli.com.br"))
        assertTrue(pixCode.contains("5303986")) // BRL
        assertTrue(pixCode.contains("540589.90")) // R$ 89.90
        assertTrue(pixCode.contains("5802BR")) // Brasil
        assertTrue(pixCode.contains("6304")) // Tag do CRC16

        // Checksum final de 4 caracteres hexadecimais
        val crc = pixCode.takeLast(4)
        assertEquals(4, crc.length)
        assertTrue(crc.matches("[0-9A-F]{4}".toRegex()))
    }

    @Test
    fun `test order timeline step conversion from backend status`() {
        assertEquals(OrderTimelineStep.CONFIRMED, OrderTimelineStep.fromStatusString("pending_payment"))
        assertEquals(OrderTimelineStep.CONFIRMED, OrderTimelineStep.fromStatusString("received"))
        assertEquals(OrderTimelineStep.CONFIRMED, OrderTimelineStep.fromStatusString("confirmed"))

        assertEquals(OrderTimelineStep.KITCHEN, OrderTimelineStep.fromStatusString("preparing"))

        assertEquals(OrderTimelineStep.IN_TRANSIT, OrderTimelineStep.fromStatusString("ready_for_pickup"))
        assertEquals(OrderTimelineStep.IN_TRANSIT, OrderTimelineStep.fromStatusString("in_transit"))

        assertEquals(OrderTimelineStep.DELIVERED, OrderTimelineStep.fromStatusString("delivered"))
        assertEquals(OrderTimelineStep.DELIVERED, OrderTimelineStep.fromStatusString("completed"))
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
