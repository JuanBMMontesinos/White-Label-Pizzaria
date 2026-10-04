package com.pizzaria.app.core.notification

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Test

class NotificationChannelManagerTest {

    @Test
    fun testOrderStatusChannelConstants() {
        assertEquals("pizzaria_order_status", NotificationChannelManager.CHANNEL_ORDER_STATUS_ID)
        assertEquals("Status de Pedidos", NotificationChannelManager.CHANNEL_ORDER_STATUS_NAME)
        assertNotNull(NotificationChannelManager.CHANNEL_ORDER_STATUS_DESC)
    }

    @Test
    fun testPromotionsChannelConstants() {
        assertEquals("pizzaria_promotions", NotificationChannelManager.CHANNEL_PROMOTIONS_ID)
        assertEquals("Promoções e Cupons", NotificationChannelManager.CHANNEL_PROMOTIONS_NAME)
        assertNotNull(NotificationChannelManager.CHANNEL_PROMOTIONS_DESC)
    }

    @Test
    fun testFirebaseServiceExtrasConstants() {
        assertEquals("order_id", PizzariaFirebaseService.EXTRA_ORDER_ID)
        assertEquals("order_status", PizzariaFirebaseService.EXTRA_ORDER_STATUS)
        assertEquals("notification_type", PizzariaFirebaseService.EXTRA_NOTIFICATION_TYPE)
        assertEquals("com.pizzaria.app.ACTION_VIEW_ORDER", PizzariaFirebaseService.ACTION_VIEW_ORDER)
    }
}
