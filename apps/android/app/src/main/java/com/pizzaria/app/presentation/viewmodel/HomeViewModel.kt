package com.pizzaria.app.presentation.viewmodel

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.pizzaria.app.domain.model.Order
import com.pizzaria.app.domain.model.Pizza
import com.pizzaria.app.domain.model.UserSession
import com.pizzaria.app.domain.repository.PizzariaRepository
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

data class HomeUiState(
    val isLoading: Boolean = false,
    val tenantSlug: String = "bella-napoli",
    val availableTenants: List<String> = listOf("bella-napoli", "fornalha-artesanal", "roma-pizzas"),
    val pizzas: List<Pizza> = emptyList(),
    val filteredPizzas: List<Pizza> = emptyList(),
    val selectedCategory: String = "Todas",
    val categories: List<String> = listOf("Todas", "Tradicionais", "Especiais", "Picantes"),
    val activeOrders: List<Order> = emptyList(),
    val userSession: UserSession? = null,
    val cartItemCount: Int = 0,
    val cartTotal: Double = 0.0,
    val errorMessage: String? = null
)

class HomeViewModel(
    private val repository: PizzariaRepository
) : ViewModel() {

    private val _uiState = MutableStateFlow(HomeUiState())
    val uiState: StateFlow<HomeUiState> = _uiState.asStateFlow()

    init {
        observeTenant()
        observeSession()
        loadData()
    }

    private fun observeTenant() {
        viewModelScope.launch {
            repository.observeTenantSlug().collect { slug ->
                _uiState.update { it.copy(tenantSlug = slug) }
                loadData()
            }
        }
    }

    private fun observeSession() {
        viewModelScope.launch {
            repository.observeUserSession().collect { session ->
                _uiState.update { it.copy(userSession = session) }
            }
        }
    }

    fun loadData() {
        viewModelScope.launch {
            _uiState.update { it.copy(isLoading = true, errorMessage = null) }

            val currentTenant = _uiState.value.tenantSlug
            val menuResult = repository.getMenu(currentTenant)
            val ordersResult = repository.getActiveOrders(currentTenant)

            menuResult.onSuccess { pizzas ->
                _uiState.update { state ->
                    val filtered = if (state.selectedCategory == "Todas") {
                        pizzas
                    } else {
                        pizzas.filter { it.category == state.selectedCategory }
                    }
                    state.copy(
                        pizzas = pizzas,
                        filteredPizzas = filtered,
                        isLoading = false
                    )
                }
            }.onFailure { err ->
                _uiState.update { it.copy(isLoading = false, errorMessage = err.message) }
            }

            ordersResult.onSuccess { orders ->
                _uiState.update { it.copy(activeOrders = orders) }
            }
        }
    }

    fun selectCategory(category: String) {
        _uiState.update { state ->
            val filtered = if (category == "Todas") {
                state.pizzas
            } else {
                state.pizzas.filter { it.category == category }
            }
            state.copy(
                selectedCategory = category,
                filteredPizzas = filtered
            )
        }
    }

    fun switchTenant(slug: String) {
        repository.setTenantSlug(slug)
        _uiState.update { it.copy(cartItemCount = 0, cartTotal = 0.0) }
        loadData()
    }

    fun addToCart(pizza: Pizza) {
        _uiState.update { state ->
            state.copy(
                cartItemCount = state.cartItemCount + 1,
                cartTotal = state.cartTotal + pizza.price
            )
        }
    }

    fun signInDemo() {
        viewModelScope.launch {
            repository.signIn("cliente@pizzaria.com", "senha123")
        }
    }

    fun signOut() {
        viewModelScope.launch {
            repository.signOut()
        }
    }
}
