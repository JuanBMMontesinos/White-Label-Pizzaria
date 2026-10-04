package com.pizzaria.app.core.notification

import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.media.RingtoneManager
import android.util.Log
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import com.google.firebase.messaging.FirebaseMessagingService
import com.google.firebase.messaging.RemoteMessage
import com.pizzaria.app.MainActivity
import com.pizzaria.app.PizzariaApplication
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch

/**
 * Serviço Nativo do Firebase Cloud Messaging (FCM) da Pizzaria.
 * Responsável pela captura de novos tokens de dispositivo e recepção de mensagens push
 * em primeiro plano (foreground) e segundo plano (background).
 */
class PizzariaFirebaseService : FirebaseMessagingService() {

    companion object {
        private const val TAG = "PizzariaFCMService"
        const val PREF_FCM_TOKEN_KEY = "pizzaria_fcm_token"

        /**
         * Chaves de extras passadas para a MainActivity na abertura por notificação
         */
        const val EXTRA_ORDER_ID = "order_id"
        const val EXTRA_ORDER_STATUS = "order_status"
        const val EXTRA_NOTIFICATION_TYPE = "notification_type"
        const val ACTION_VIEW_ORDER = "com.pizzaria.app.ACTION_VIEW_ORDER"

        /**
         * Recupera o token FCM salvo localmente
         */
        fun getSavedToken(context: Context): String? {
            val prefs = context.getSharedPreferences("pizzaria_push_prefs", Context.MODE_PRIVATE)
            return prefs.getString(PREF_FCM_TOKEN_KEY, null)
        }

        /**
         * Salva o token FCM nas preferências locais
         */
        fun saveToken(context: Context, token: String) {
            val prefs = context.getSharedPreferences("pizzaria_push_prefs", Context.MODE_PRIVATE)
            prefs.edit().putString(PREF_FCM_TOKEN_KEY, token).apply()
        }
    }

    /**
     * Invocado quando um novo token FCM é emitido pelo Google Services.
     * Sincroniza o token com o backend multi-tenant da pizzaria.
     */
    override fun onNewToken(token: String) {
        super.onNewToken(token)
        Log.i(TAG, "Novo token FCM registrado: $token")
        saveToken(applicationContext, token)

        // Sincroniza com a infraestrutura da aplicação
        CoroutineScope(Dispatchers.IO).launch {
            try {
                val app = application as? PizzariaApplication
                app?.secureStorage?.saveFcmToken(token)
                Log.d(TAG, "Token FCM persistido com sucesso no SecureStorage.")
            } catch (e: Exception) {
                Log.e(TAG, "Erro ao persistir novo token FCM: ${e.message}", e)
            }
        }
    }

    /**
     * Invocado quando uma mensagem push é recebida.
     * Trata o payload tanto em FOREGROUND quanto em BACKGROUND,
     * garantindo que a notificação nativa apareça visualmente com alerta sonoro e vibração.
     */
    override fun onMessageReceived(remoteMessage: RemoteMessage) {
        super.onMessageReceived(remoteMessage)
        Log.d(TAG, "Mensagem push recebida de: ${remoteMessage.from}")

        // 1. Extração dos dados do payload (Data Payload tem prioridade sobre Notification Payload)
        val data = remoteMessage.data
        val notification = remoteMessage.notification

        val title = data["title"]
            ?: notification?.title
            ?: "Pizzaria"

        val body = data["body"]
            ?: notification?.body
            ?: "Atualização do seu pedido disponível!"

        val orderId = data["order_id"]
        val status = data["status"]
        val notificationType = data["type"] ?: "order_update"
        val explicitChannel = data["channel_id"]

        // 2. Determinação do Canal de Notificação apropriado
        val isPromotion = notificationType == "promotion" ||
                notificationType == "coupon" ||
                explicitChannel == NotificationChannelManager.CHANNEL_PROMOTIONS_ID

        val channelId = if (isPromotion) {
            NotificationChannelManager.CHANNEL_PROMOTIONS_ID
        } else {
            NotificationChannelManager.CHANNEL_ORDER_STATUS_ID
        }

        // 3. Montagem do Intent de clique na notificação para abertura da tela no aplicativo
        val intent = Intent(this, MainActivity::class.java).apply {
            action = if (orderId != null) ACTION_VIEW_ORDER else Intent.ACTION_MAIN
            flags = Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_SINGLE_TOP
            putExtra(EXTRA_ORDER_ID, orderId)
            putExtra(EXTRA_ORDER_STATUS, status)
            putExtra(EXTRA_NOTIFICATION_TYPE, notificationType)
        }

        val requestCode = (orderId?.hashCode() ?: System.currentTimeMillis().toInt()) and 0xffff
        val pendingIntent = PendingIntent.getActivity(
            this,
            requestCode,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        // 4. Construção da Notificação Nativa do Android
        val defaultSound = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION)

        val builder = NotificationCompat.Builder(this, channelId)
            .setSmallIcon(android.R.drawable.ic_dialog_info)
            .setContentTitle(title)
            .setContentText(body)
            .setStyle(NotificationCompat.BigTextStyle().bigText(body))
            .setAutoCancel(true)
            .setContentIntent(pendingIntent)

        if (!isPromotion) {
            // Alta prioridade para pedidos: Heads-up display, vibração e som ativo
            builder.setPriority(NotificationCompat.PRIORITY_HIGH)
                .setCategory(NotificationCompat.CATEGORY_STATUS)
                .setSound(defaultSound)
                .setVibrate(longArrayOf(0, 400, 200, 400))
        } else {
            // Prioridade média para marketing e cupons
            builder.setPriority(NotificationCompat.PRIORITY_DEFAULT)
                .setCategory(NotificationCompat.CATEGORY_PROMO)
        }

        val notificationId = (orderId?.hashCode() ?: System.currentTimeMillis().toInt())

        try {
            val notificationManager = NotificationManagerCompat.from(this)
            notificationManager.notify(notificationId, builder.build())
            Log.i(TAG, "Notificação exibida com sucesso: ID=$notificationId, Canal=$channelId")
        } catch (e: SecurityException) {
            Log.w(TAG, "Permissão POST_NOTIFICATIONS não concedida pelo usuário: ${e.message}")
        } catch (e: Exception) {
            Log.e(TAG, "Falha ao disparar notificação push: ${e.message}", e)
        }
    }
}
