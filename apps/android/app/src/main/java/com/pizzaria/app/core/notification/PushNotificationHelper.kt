package com.pizzaria.app.core.notification

import android.Manifest
import android.content.Context
import android.content.pm.PackageManager
import android.os.Build
import android.util.Log
import androidx.core.content.ContextCompat
import com.google.firebase.messaging.FirebaseMessaging
import io.ktor.client.HttpClient
import io.ktor.client.request.header
import io.ktor.client.request.post
import io.ktor.client.request.setBody
import io.ktor.http.ContentType
import io.ktor.http.contentType
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json

@Serializable
data class RegisterDevicePayload(
    val platform: String,
    val fcmToken: String? = null,
    val apnsToken: String? = null,
    val deviceName: String? = null,
    val deviceModel: String? = null,
    val osVersion: String? = null,
    val appVersion: String? = null
)

/**
 * Utilitário para gerenciamento de permissões e sincronização de token FCM com o backend.
 */
object PushNotificationHelper {
    private const val TAG = "PushNotificationHelper"

    /**
     * Verifica se o aplicativo possui a permissão de notificações (necessária a partir do Android 13 / Tiramisu / API 33).
     */
    fun hasNotificationPermission(context: Context): Boolean {
        return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            ContextCompat.checkSelfPermission(
                context,
                Manifest.permission.POST_NOTIFICATIONS
            ) == PackageManager.PERMISSION_GRANTED
        } else {
            true
        }
    }

    /**
     * Obtém o token FCM atual via FirebaseMessaging e persiste localmente.
     */
    fun fetchCurrentToken(context: Context, onTokenReceived: (String) -> Unit) {
        FirebaseMessaging.getInstance().token.addOnCompleteListener { task ->
            if (!task.isSuccessful) {
                Log.w(TAG, "Falha ao obter token FCM atual", task.exception)
                return@addOnCompleteListener
            }

            val token = task.result
            if (token != null) {
                Log.d(TAG, "Token FCM obtido: $token")
                PizzariaFirebaseService.saveToken(context, token)
                onTokenReceived(token)
            }
        }
    }

    /**
     * Registra o token FCM no backend /api/v1/devices
     */
    suspend fun syncDeviceTokenWithBackend(
        backendUrl: String,
        tenantId: String,
        authToken: String,
        fcmToken: String,
        httpClient: HttpClient = HttpClient()
    ): Boolean = withContext(Dispatchers.IO) {
        try {
            val payload = RegisterDevicePayload(
                platform = "android",
                fcmToken = fcmToken,
                deviceName = Build.MANUFACTURER + " " + Build.MODEL,
                deviceModel = Build.MODEL,
                osVersion = "Android " + Build.VERSION.RELEASE + " (API " + Build.VERSION.SDK_INT + ")",
                appVersion = "1.0.0"
            )

            val response = httpClient.post("$backendUrl/api/v1/devices") {
                header("x-tenant-id", tenantId)
                header("Authorization", "Bearer $authToken")
                contentType(ContentType.Application.Json)
                setBody(Json.encodeToString(RegisterDevicePayload.serializer(), payload))
            }

            Log.i(TAG, "Dispositivo Android sincronizado com sucesso no backend. Status: ${response.status}")
            true
        } catch (e: Exception) {
            Log.w(TAG, "Falha ao sincronizar token com o backend: ${e.message}")
            false
        }
    }
}
