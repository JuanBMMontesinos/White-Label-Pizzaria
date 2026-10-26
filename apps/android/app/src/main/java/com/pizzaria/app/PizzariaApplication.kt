package com.pizzaria.app

import android.app.Application
import com.pizzaria.app.core.network.SupabaseClientManager
import com.pizzaria.app.core.notification.NotificationChannelManager
import com.pizzaria.app.core.security.SecureStorage
import com.pizzaria.app.data.repository.PizzariaRepositoryImpl
import com.pizzaria.app.domain.repository.PizzariaRepository

class PizzariaApplication : Application() {

    lateinit var secureStorage: SecureStorage
        private set

    lateinit var supabaseManager: SupabaseClientManager
        private set

    lateinit var repository: PizzariaRepository
        private set

    override fun onCreate() {
        super.onCreate()
        NotificationChannelManager.createNotificationChannels(this)
        secureStorage = SecureStorage.getInstance(this)

        // Se for um app dedicado (White-Label) ou se nenhum tenant estiver previamente salvo,
        // inicializa com o DEFAULT_TENANT_SLUG configurado no flavor (BuildConfig).
        val currentSaved = secureStorage.getTenantSlug()
        if (BuildConfig.IS_DEDICATED_APP || currentSaved.isBlank() || currentSaved == "bella-napoli") {
            secureStorage.saveTenantSlug(BuildConfig.DEFAULT_TENANT_SLUG)
        }

        supabaseManager = SupabaseClientManager.getInstance(this)
        supabaseManager.setTenantSlug(BuildConfig.DEFAULT_TENANT_SLUG)
        repository = PizzariaRepositoryImpl(this, supabaseManager, secureStorage)
    }
}
