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
        supabaseManager = SupabaseClientManager.getInstance(this)
        repository = PizzariaRepositoryImpl(this, supabaseManager, secureStorage)
    }
}
