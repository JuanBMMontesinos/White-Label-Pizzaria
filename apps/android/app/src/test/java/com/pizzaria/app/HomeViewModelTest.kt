package com.pizzaria.app

import com.pizzaria.app.domain.model.Order
import com.pizzaria.app.domain.model.OrderStatus
import com.pizzaria.app.domain.model.Pizza
import com.pizzaria.app.domain.model.UserSession
import com.pizzaria.app.domain.repository.PizzariaRepository
import com.pizzaria.app.presentation.viewmodel.HomeViewModel
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.test.StandardTestDispatcher
import kotlinx.coroutines.test.resetMain
import kotlinx.coroutines.test.runTest
import kotlinx.coroutines.test.setMain
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test

@OptIn(ExperimentalCoroutinesApi::class)
class HomeViewModelTest {

    private val testDispatcher = StandardTestDispatcher()
    private val fakeUserSessionFlow = MutableStateFlow<UserSession?>(null)
    private val fakeTenantSlugFlow = MutableStateFlow("bella-napoli")

    private val fakeRepository = object : PizzariaRepository {
        override fun observeUserSession(): StateFlow<UserSession?> = fakeUserSessionFlow
        override fun observeTenantSlug(): StateFlow<String> = fakeTenantSlugFlow
        override fun setTenantSlug(slug: String) {
            fakeTenantSlugFlow.value = slug
        }

        override suspend fun getMenu(tenantSlug: String?): Result<List<Pizza>> {
            return Result.success(
                listOf(
                    Pizza("1", "Margherita", "Tradicional", 60.0, "", "Tradicionais"),
                    Pizza("2", "Burrata", "Especial", 85.0, "", "Especiais")
                )
            )
        }

        override suspend fun getActiveOrders(tenantSlug: String?): Result<List<Order>> {
            return Result.success(
                listOf(
                    Order("ord-1", "#1001", OrderStatus.PREPARING, 60.0, emptyList(), "2026-10-03", "bella-napoli")
                )
            )
        }

        override suspend fun signIn(email: String, password: String): Result<UserSession> {
            val session = UserSession("usr-1", email, "User Demo", "customer", "bella-napoli", "token", "refresh", 1000L)
            fakeUserSessionFlow.value = session
            return Result.success(session)
        }

        override suspend fun signOut(): Result<Unit> {
            fakeUserSessionFlow.value = null
            return Result.success(Unit)
        }
    }

    @Before
    fun setUp() {
        Dispatchers.setMain(testDispatcher)
    }

    @After
    fun tearDown() {
        Dispatchers.resetMain()
    }

    @Test
    fun testInitialLoadingAndDataFetch() = runTest(testDispatcher) {
        val viewModel = HomeViewModel(fakeRepository)
        testDispatcher.scheduler.advanceUntilIdle()

        val state = viewModel.uiState.value
        assertEquals("bella-napoli", state.tenantSlug)
        assertEquals(2, state.pizzas.size)
        assertEquals(1, state.activeOrders.size)
    }

    @Test
    fun testCategoryFiltering() = runTest(testDispatcher) {
        val viewModel = HomeViewModel(fakeRepository)
        testDispatcher.scheduler.advanceUntilIdle()

        viewModel.selectCategory("Especiais")
        testDispatcher.scheduler.advanceUntilIdle()

        val state = viewModel.uiState.value
        assertEquals(1, state.filteredPizzas.size)
        assertEquals("Burrata", state.filteredPizzas.first().name)
    }

    @Test
    fun testAddToCart() = runTest(testDispatcher) {
        val viewModel = HomeViewModel(fakeRepository)
        testDispatcher.scheduler.advanceUntilIdle()

        val pizza = viewModel.uiState.value.pizzas.first()
        viewModel.addToCart(pizza)

        val state = viewModel.uiState.value
        assertEquals(1, state.cartItemCount)
        assertEquals(60.0, state.cartTotal, 0.01)
    }

    @Test
    fun testTenantSwitching() = runTest(testDispatcher) {
        val viewModel = HomeViewModel(fakeRepository)
        testDispatcher.scheduler.advanceUntilIdle()

        viewModel.switchTenant("fornalha-artesanal")
        testDispatcher.scheduler.advanceUntilIdle()

        assertEquals("fornalha-artesanal", viewModel.uiState.value.tenantSlug)
    }
}
