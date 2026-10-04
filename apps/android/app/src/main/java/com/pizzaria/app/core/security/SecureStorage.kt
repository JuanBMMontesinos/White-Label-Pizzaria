package com.pizzaria.app.core.security

import android.content.Context
import android.content.SharedPreferences
import android.util.Log
import androidx.security.crypto.EncryptedSharedPreferences
import androidx.security.crypto.MasterKey
import com.pizzaria.app.domain.model.UserSession
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json
import java.io.File
import java.security.GeneralSecurityException

/**
 * Gerenciador de armazenamento criptografado e seguro para tokens JWT,
 * sessões de usuário e identificador do inquilino (Tenant Slug).
 *
 * Utiliza EncryptedSharedPreferences respaldado pelo Android Keystore
 * com criptografia de chaves AES-256 SIV e valores AES-256 GCM.
 */
class SecureStorage(private val context: Context) {

    companion object {
        private const val TAG = "SecureStorage"
        private const val PREFS_FILE_NAME = "pizzaria_secure_prefs"

        private const val KEY_ACCESS_TOKEN = "jwt_access_token"
        private const val KEY_REFRESH_TOKEN = "jwt_refresh_token"
        private const val KEY_EXPIRES_AT = "jwt_expires_at"
        private const val KEY_TENANT_SLUG = "tenant_slug"
        private const val KEY_USER_SESSION = "user_session_payload"
        private const val KEY_FCM_TOKEN = "fcm_device_token"

        private const val DEFAULT_TENANT_SLUG = "bella-napoli"

        @Volatile
        private var instance: SecureStorage? = null

        fun getInstance(context: Context): SecureStorage {
            return instance ?: synchronized(this) {
                instance ?: SecureStorage(context.applicationContext).also { instance = it }
            }
        }
    }

    private val json = Json {
        ignoreUnknownKeys = true
        encodeDefaults = true
    }

    private var sharedPreferences: SharedPreferences = initializePreferences()

    private val _sessionState = MutableStateFlow<UserSession?>(getUserSession())
    val sessionState: StateFlow<UserSession?> = _sessionState.asStateFlow()

    private fun initializePreferences(): SharedPreferences {
        return try {
            val masterKey = MasterKey.Builder(context)
                .setKeyScheme(MasterKey.KeyScheme.AES256_GCM)
                .build()

            EncryptedSharedPreferences.create(
                context,
                PREFS_FILE_NAME,
                masterKey,
                EncryptedSharedPreferences.PrefKeyEncryptionScheme.AES256_SIV,
                EncryptedSharedPreferences.PrefValueEncryptionScheme.AES256_GCM
            )
        } catch (e: Exception) {
            Log.e(TAG, "Falha na inicialização do EncryptedSharedPreferences. Resetando chaves corrompidas.", e)
            resetCorruptedPreferences()
            val masterKey = MasterKey.Builder(context)
                .setKeyScheme(MasterKey.KeyScheme.AES256_GCM)
                .build()

            EncryptedSharedPreferences.create(
                context,
                PREFS_FILE_NAME,
                masterKey,
                EncryptedSharedPreferences.PrefKeyEncryptionScheme.AES256_SIV,
                EncryptedSharedPreferences.PrefValueEncryptionScheme.AES256_GCM
            )
        }
    }

    private fun resetCorruptedPreferences() {
        try {
            val sharedPrefsFile = File(context.filesDir.parent, "shared_prefs/$PREFS_FILE_NAME.xml")
            if (sharedPrefsFile.exists()) {
                sharedPrefsFile.delete()
            }
        } catch (e: Exception) {
            Log.e(TAG, "Erro ao remover arquivo corrompido de SharedPreferences", e)
        }
    }

    // ========================================================================
    // TOKENS JWT
    // ========================================================================

    @Synchronized
    fun saveTokens(accessToken: String, refreshToken: String, expiresInSeconds: Long? = null) {
        val expiresAt = if (expiresInSeconds != null) {
            System.currentTimeMillis() + (expiresInSeconds * 1000)
        } else {
            System.currentTimeMillis() + (3600 * 1000) // Default 1 hour
        }

        sharedPreferences.edit()
            .putString(KEY_ACCESS_TOKEN, accessToken)
            .putString(KEY_REFRESH_TOKEN, refreshToken)
            .putLong(KEY_EXPIRES_AT, expiresAt)
            .apply()

        // Atualiza a sessão ativa em memória se existir
        val currentSession = getUserSession()
        if (currentSession != null) {
            val updatedSession = currentSession.copy(
                accessToken = accessToken,
                refreshToken = refreshToken,
                expiresAt = expiresAt
            )
            saveUserSession(updatedSession)
        }
    }

    fun getAccessToken(): String? {
        return sharedPreferences.getString(KEY_ACCESS_TOKEN, null)
    }

    fun getRefreshToken(): String? {
        return sharedPreferences.getString(KEY_REFRESH_TOKEN, null)
    }

    fun isTokenExpired(): Boolean {
        val expiresAt = sharedPreferences.getLong(KEY_EXPIRES_AT, 0L)
        if (expiresAt == 0L) return true
        // Margem de segurança de 60 segundos antes da expiração
        return System.currentTimeMillis() >= (expiresAt - 60_000)
    }

    // ========================================================================
    // TENANT SLUG (MULTI-TENANCY ISOLATION)
    // ========================================================================

    @Synchronized
    fun saveTenantSlug(slug: String) {
        sharedPreferences.edit()
            .putString(KEY_TENANT_SLUG, slug.trim())
            .apply()
    }

    fun getTenantSlug(): String {
        return sharedPreferences.getString(KEY_TENANT_SLUG, null) ?: DEFAULT_TENANT_SLUG
    }

    // ========================================================================
    // FCM PUSH NOTIFICATION TOKEN
    // ========================================================================

    @Synchronized
    fun saveFcmToken(token: String) {
        sharedPreferences.edit()
            .putString(KEY_FCM_TOKEN, token.trim())
            .apply()
    }

    fun getFcmToken(): String? {
        return sharedPreferences.getString(KEY_FCM_TOKEN, null)
    }

    // ========================================================================
    // SESSÃO DE USUÁRIO
    // ========================================================================

    @Synchronized
    fun saveUserSession(session: UserSession) {
        try {
            val serialized = json.encodeToString(session)
            sharedPreferences.edit()
                .putString(KEY_USER_SESSION, serialized)
                .putString(KEY_ACCESS_TOKEN, session.accessToken)
                .putString(KEY_REFRESH_TOKEN, session.refreshToken)
                .putLong(KEY_EXPIRES_AT, session.expiresAt)
                .putString(KEY_TENANT_SLUG, session.tenantSlug)
                .apply()

            _sessionState.value = session
        } catch (e: Exception) {
            Log.e(TAG, "Erro ao serializar sessão do usuário", e)
        }
    }

    fun getUserSession(): UserSession? {
        val serialized = sharedPreferences.getString(KEY_USER_SESSION, null) ?: return null
        return try {
            json.decodeFromString<UserSession>(serialized)
        } catch (e: Exception) {
            Log.e(TAG, "Erro ao deserializar sessão do usuário", e)
            null
        }
    }

    // ========================================================================
    // LIMPEZA / LOGOUT
    // ========================================================================

    @Synchronized
    fun clearSession() {
        val currentTenant = getTenantSlug()
        sharedPreferences.edit()
            .remove(KEY_ACCESS_TOKEN)
            .remove(KEY_REFRESH_TOKEN)
            .remove(KEY_EXPIRES_AT)
            .remove(KEY_USER_SESSION)
            .apply()

        // Mantém o tenant slug selecionado mesmo após o logout
        saveTenantSlug(currentTenant)
        _sessionState.value = null
    }
}
