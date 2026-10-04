package com.pizzaria.app.core.notification

import android.app.NotificationChannel
import android.app.NotificationManager
import android.content.Context
import android.graphics.Color
import android.media.AudioAttributes
import android.media.RingtoneManager
import android.os.Build

/**
 * Gerenciador dos Canais de Notificação Nativos do Android (API 26+)
 * Garante a criação e categorização estrita dos canais de notificação do aplicativo.
 */
object NotificationChannelManager {

    /**
     * Canal: Status de Pedidos (Alta Importância, Som Customizado e Vibração)
     * Utilizado para eventos críticos de avanço na máquina de estados (ex: "Saiu para Entrega! 🛵💨")
     */
    const val CHANNEL_ORDER_STATUS_ID = "pizzaria_order_status"
    const val CHANNEL_ORDER_STATUS_NAME = "Status de Pedidos"
    const val CHANNEL_ORDER_STATUS_DESC = "Notificações em tempo real sobre preparo, saída para entrega e chegada de pedidos"

    /**
     * Canal: Promoções e Cupons (Importância Média/Baixa)
     * Utilizado para cupons de desconto, ofertas sazonais e novidades do cardápio
     */
    const val CHANNEL_PROMOTIONS_ID = "pizzaria_promotions"
    const val CHANNEL_PROMOTIONS_NAME = "Promoções e Cupons"
    const val CHANNEL_PROMOTIONS_DESC = "Cupons exclusivos, descontos relâmpago e novidades do cardápio da pizzaria"

    /**
     * Cria e registra todos os canais de notificação no NotificationManager do sistema.
     * Deve ser invocado no onCreate da Application.
     */
    fun createNotificationChannels(context: Context) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val notificationManager =
                context.getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager ?: return

            // 1. Configuração do Canal de Status de Pedidos
            val defaultSoundUri = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION)
            val audioAttributes = AudioAttributes.Builder()
                .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                .setUsage(AudioAttributes.USAGE_NOTIFICATION)
                .build()

            val orderStatusChannel = NotificationChannel(
                CHANNEL_ORDER_STATUS_ID,
                CHANNEL_ORDER_STATUS_NAME,
                NotificationManager.IMPORTANCE_HIGH
            ).apply {
                description = CHANNEL_ORDER_STATUS_DESC
                enableLights(true)
                lightColor = Color.rgb(230, 57, 70) // Vermelho pizza (#E63946)
                enableVibration(true)
                vibrationPattern = longArrayOf(0, 400, 200, 400) // Padrão vibratório de alerta
                setSound(defaultSoundUri, audioAttributes)
                lockscreenVisibility = android.app.Notification.VISIBILITY_PUBLIC
                setShowBadge(true)
            }

            // 2. Configuração do Canal de Promoções e Cupons
            val promotionsChannel = NotificationChannel(
                CHANNEL_PROMOTIONS_ID,
                CHANNEL_PROMOTIONS_NAME,
                NotificationManager.IMPORTANCE_DEFAULT
            ).apply {
                description = CHANNEL_PROMOTIONS_DESC
                enableLights(false)
                enableVibration(false)
                lockscreenVisibility = android.app.Notification.VISIBILITY_PRIVATE
                setShowBadge(false)
            }

            notificationManager.createNotificationChannels(listOf(orderStatusChannel, promotionsChannel))
        }
    }
}
