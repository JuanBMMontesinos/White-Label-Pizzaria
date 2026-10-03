package com.pizzaria.app.domain.repository

import com.pizzaria.app.domain.model.Order
import com.pizzaria.app.domain.model.Pizza
import com.pizzaria.app.domain.model.UserSession
import kotlinx.coroutines.flow.StateFlow

/**
 * Interface de repositório de domínio para isolamento Clean Architecture.
 */
interface PizzariaRepository {
    fun observeUserSession(): StateFlow<UserSession?>
    fun observeTenantSlug(): StateFlow<String>
    fun setTenantSlug(slug: String)
    suspend fun getMenu(tenantSlug: String? = null): Result<List<Pizza>>
    suspend fun getActiveOrders(tenantSlug: String? = null): Result<List<Order>>
    suspend fun signIn(email: String, password: String): Result<UserSession>
    suspend fun signOut(): Result<Unit>
}
