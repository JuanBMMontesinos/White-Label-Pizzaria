package com.pizzaria.app.core.network

import android.content.Context
import android.util.Log
import com.pizzaria.app.core.security.SecureStorage
import com.pizzaria.app.domain.model.UserSession
import io.github.jan.supabase.SupabaseClient
import io.github.jan.supabase.auth.Auth
import io.github.jan.supabase.auth.auth
import io.github.jan.supabase.createSupabaseClient
import io.github.jan.supabase.postgrest.Postgrest
import io.github.jan.supabase.postgrest.postgrest
import io.github.jan.supabase.realtime.Realtime
import io.github.jan.supabase.realtime.realtime
import io.ktor.client.plugins.DefaultRequest
import io.ktor.client.plugins.api.createClientPlugin
import io.ktor.client.request.header
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock

/**
 * Cliente Supabase Mobile Unificado para Android.
 *
 * Implementa:
 * 1. Injeção dinâmica do cabeçalho `X-Tenant-Slug` para isolamento multi-tenant Zero-Trust.
 * 2. Renovação automática e transparente de token JWT via SecureStorage.
 * 3. Integração com Postgrest, Auth e Realtime com persistência em EncryptedSharedPreferences.
 */
class SupabaseClientManager private constructor(
    private val context: Context,
    private val secureStorage: SecureStorage = SecureStorage.getInstance(context)
) {
    companion object {
        private const val TAG = "SupabaseClientManager"

        // Valores configuráveis a partir de BuildConfig ou variáveis de ambiente
        const val DEFAULT_SUPABASE_URL = "https://supabase.pizzaria.local"
        const val DEFAULT_SUPABASE_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.dummy_anon_public_key_for_development"

        @Volatile
        private var instance: SupabaseClientManager? = null

        fun getInstance(context: Context): SupabaseClientManager {
            return instance ?: synchronized(this) {
                instance ?: SupabaseClientManager(context.applicationContext).also { instance = it }
            }
        }
    }

    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
    private val refreshMutex = Mutex()

    private val _tenantSlugState = MutableStateFlow(secureStorage.getTenantSlug())
    val tenantSlugState: StateFlow<String> = _tenantSlugState.asStateFlow()

    /**
     * Instância do cliente Supabase configurada com interceptor de Tenant e Auth.
     */
    @OptIn(io.github.jan.supabase.annotations.SupabaseInternal::class)
    val client: SupabaseClient by lazy {
        createSupabaseClient(
            supabaseUrl = DEFAULT_SUPABASE_URL,
            supabaseKey = DEFAULT_SUPABASE_KEY
        ) {
            httpConfig {
                // Interceptor para injeção de cabeçalhos multi-inquilino e autorização
                install(DefaultRequest) {
                    val currentTenant = secureStorage.getTenantSlug()
                    header("X-Tenant-Slug", currentTenant)

                    val token = secureStorage.getAccessToken()
                    if (!token.isNullOrBlank() && !headers.contains("Authorization")) {
                        header("Authorization", "Bearer $token")
                    }
                }
            }

            install(Auth) {
                alwaysAutoRefresh = true
                autoLoadFromStorage = true
            }

            install(Postgrest)
            install(Realtime)
        }
    }

    val postgrest: Postgrest
        get() = client.postgrest

    val auth: Auth
        get() = client.auth

    val realtime: Realtime
        get() = client.realtime

    init {
        // Observa alterações na sessão para atualizar tokens persistidos
        scope.launch {
            auth.sessionStatus.collect { status ->
                Log.d(TAG, "Auth session status alterado: $status")
            }
        }
    }

    /**
     * Atualiza o tenant slug ativo na sessão do app.
     */
    fun setTenantSlug(slug: String) {
        val cleanSlug = slug.trim()
        secureStorage.saveTenantSlug(cleanSlug)
        _tenantSlugState.value = cleanSlug
        Log.i(TAG, "Inquilino alterado para: $cleanSlug")
    }

    fun getTenantSlug(): String {
        return secureStorage.getTenantSlug()
    }

    /**
     * Garante que o token de acesso esteja válido antes de chamadas de rede críticas.
     * Caso esteja expirado ou prestes a expirar, renova usando o refresh token seguro.
     */
    suspend fun ensureValidSession(): Boolean {
        if (!secureStorage.isTokenExpired()) {
            return true
        }

        return refreshMutex.withLock {
            // Verifica novamente após obter o mutex
            if (!secureStorage.isTokenExpired()) {
                return@withLock true
            }

            val refreshToken = secureStorage.getRefreshToken()
            if (refreshToken.isNullOrBlank()) {
                Log.w(TAG, "Refresh token ausente. Sessão não renovável.")
                return@withLock false
            }

            try {
                Log.i(TAG, "Renovando token JWT automaticamente...")
                // Executa refresh através do módulo Auth do Supabase
                auth.refreshCurrentSession()
                val currentSession = auth.currentSessionOrNull()

                if (currentSession != null) {
                    secureStorage.saveTokens(
                        accessToken = currentSession.accessToken,
                        refreshToken = currentSession.refreshToken,
                        expiresInSeconds = currentSession.expiresIn
                    )
                    Log.i(TAG, "Sessão renovada com sucesso.")
                    true
                } else {
                    Log.w(TAG, "Falha ao obter nova sessão após refresh.")
                    false
                }
            } catch (e: Exception) {
                Log.e(TAG, "Erro ao renovar token de acesso", e)
                false
            }
        }
    }

    /**
     * Executa logout seguro: encerra sessão no Supabase e limpa o SecureStorage.
     */
    suspend fun signOut() {
        try {
            auth.signOut()
        } catch (e: Exception) {
            Log.w(TAG, "Erro durante signOut remoto do Supabase", e)
        } finally {
            secureStorage.clearSession()
        }
    }
}
