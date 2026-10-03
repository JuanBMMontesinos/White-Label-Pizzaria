package com.pizzaria.app.presentation.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Business
import androidx.compose.material.icons.filled.Person
import androidx.compose.material.icons.filled.ShoppingBag
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.TopAppBarDefaults
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.pizzaria.app.presentation.components.OrderStatusBadge
import com.pizzaria.app.presentation.components.PizzaCard
import com.pizzaria.app.presentation.theme.PizzaColorTokens
import com.pizzaria.app.presentation.theme.pizzaColors
import com.pizzaria.app.presentation.viewmodel.HomeViewModel
import java.util.Locale

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun HomeScreen(
    viewModel: HomeViewModel,
    modifier: Modifier = Modifier
) {
    val uiState by viewModel.uiState.collectAsState()
    val pizzaColors = MaterialTheme.pizzaColors

    Scaffold(
        topBar = {
            TopAppBar(
                title = {
                    Column {
                        Text(
                            text = "🍕 Pizzaria Artesanal",
                            style = MaterialTheme.typography.titleLarge,
                            fontWeight = FontWeight.Bold,
                            color = pizzaColors.textMain
                        )
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(4.dp)
                        ) {
                            Icon(
                                imageVector = Icons.Default.Business,
                                contentDescription = "Tenant",
                                tint = pizzaColors.primary,
                                modifier = Modifier.size(14.dp)
                            )
                            Text(
                                text = "Tenant: ${uiState.tenantSlug}",
                                style = MaterialTheme.typography.labelSmall,
                                color = pizzaColors.textSecondary
                            )
                        }
                    }
                },
                actions = {
                    IconButton(onClick = {
                        if (uiState.userSession == null) {
                            viewModel.signInDemo()
                        } else {
                            viewModel.signOut()
                        }
                    }) {
                        Icon(
                            imageVector = Icons.Default.Person,
                            contentDescription = "Perfil",
                            tint = if (uiState.userSession != null) pizzaColors.primary else pizzaColors.textMuted
                        )
                    }
                },
                colors = TopAppBarDefaults.topAppBarColors(
                    containerColor = pizzaColors.background
                )
            )
        },
        bottomBar = {
            if (uiState.cartItemCount > 0) {
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .background(pizzaColors.background)
                        .padding(16.dp)
                ) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(16.dp))
                            .background(PizzaColorTokens.BrandPrimary)
                            .padding(horizontal = 20.dp, vertical = 14.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(10.dp)
                        ) {
                            Icon(
                                imageVector = Icons.Default.ShoppingBag,
                                contentDescription = "Carrinho",
                                tint = MaterialTheme.colorScheme.onPrimary
                            )
                            Text(
                                text = "${uiState.cartItemCount} itens no carrinho",
                                color = MaterialTheme.colorScheme.onPrimary,
                                style = MaterialTheme.typography.titleMedium,
                                fontWeight = FontWeight.SemiBold
                            )
                        }

                        Text(
                            text = String.format(Locale.getDefault(), "R$ %.2f", uiState.cartTotal),
                            color = MaterialTheme.colorScheme.onPrimary,
                            style = MaterialTheme.typography.titleMedium,
                            fontWeight = FontWeight.Bold
                        )
                    }
                }
            }
        },
        containerColor = pizzaColors.background,
        modifier = modifier.fillMaxSize()
    ) { paddingValues ->
        if (uiState.isLoading) {
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .padding(paddingValues),
                contentAlignment = Alignment.Center
            ) {
                CircularProgressIndicator(color = pizzaColors.primary)
            }
        } else {
            LazyColumn(
                contentPadding = PaddingValues(
                    top = paddingValues.calculateTopPadding() + 8.dp,
                    bottom = paddingValues.calculateBottomPadding() + 16.dp,
                    start = 16.dp,
                    end = 16.dp
                ),
                verticalArrangement = Arrangement.spacedBy(16.dp),
                modifier = Modifier.fillMaxSize()
            ) {
                // Seletor de Tenant (para alternar X-Tenant-Slug em tempo real)
                item {
                    Text(
                        text = "Unidade / Inquilino Selecionado",
                        style = MaterialTheme.typography.labelSmall,
                        color = pizzaColors.textSecondary
                    )
                    Spacer(modifier = Modifier.height(6.dp))
                    LazyRow(
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        items(uiState.availableTenants) { tenant ->
                            val isSelected = tenant == uiState.tenantSlug
                            Box(
                                modifier = Modifier
                                    .clip(RoundedCornerShape(8.dp))
                                    .background(if (isSelected) pizzaColors.primarySubtle else pizzaColors.surfaceCard)
                                    .border(
                                        width = 1.dp,
                                        color = if (isSelected) pizzaColors.primary else pizzaColors.borderSubtle,
                                        shape = RoundedCornerShape(8.dp)
                                    )
                                    .clickable { viewModel.switchTenant(tenant) }
                                    .padding(horizontal = 12.dp, vertical = 6.dp)
                            ) {
                                Text(
                                    text = tenant,
                                    color = if (isSelected) pizzaColors.primary else pizzaColors.textSecondary,
                                    style = MaterialTheme.typography.labelSmall,
                                    fontWeight = if (isSelected) FontWeight.Bold else FontWeight.Normal
                                )
                            }
                        }
                    }
                }

                // Pedidos Ativos (Se houver)
                if (uiState.activeOrders.isNotEmpty()) {
                    item {
                        Text(
                            text = "Acompanhamento em Tempo Real",
                            style = MaterialTheme.typography.titleMedium,
                            fontWeight = FontWeight.Bold,
                            color = pizzaColors.textMain
                        )
                    }

                    items(uiState.activeOrders) { order ->
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(12.dp))
                                .background(pizzaColors.surfaceCard)
                                .border(1.dp, pizzaColors.borderSubtle, RoundedCornerShape(12.dp))
                                .padding(12.dp),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Column {
                                Text(
                                    text = "Pedido ${order.orderNumber}",
                                    style = MaterialTheme.typography.titleMedium,
                                    color = pizzaColors.textMain,
                                    fontWeight = FontWeight.Bold
                                )
                                Text(
                                    text = "${order.items.size} itens • R$ ${String.format(Locale.getDefault(), "%.2f", order.totalAmount)}",
                                    style = MaterialTheme.typography.bodyMedium,
                                    color = pizzaColors.textSecondary
                                )
                            }
                            OrderStatusBadge(status = order.status)
                        }
                    }
                }

                // Categorias de Cardápio
                item {
                    Text(
                        text = "Cardápio Artesanal",
                        style = MaterialTheme.typography.titleLarge,
                        fontWeight = FontWeight.Bold,
                        color = pizzaColors.textMain
                    )
                    Spacer(modifier = Modifier.height(8.dp))
                    LazyRow(
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        items(uiState.categories) { category ->
                            val isSelected = category == uiState.selectedCategory
                            FilterChip(
                                selected = isSelected,
                                onClick = { viewModel.selectCategory(category) },
                                label = { Text(text = category) },
                                colors = FilterChipDefaults.filterChipColors(
                                    selectedContainerColor = pizzaColors.primary,
                                    selectedLabelColor = MaterialTheme.colorScheme.onPrimary,
                                    containerColor = pizzaColors.surfaceCard,
                                    labelColor = pizzaColors.textSecondary
                                )
                            )
                        }
                    }
                }

                // Lista de Pizzas
                items(uiState.filteredPizzas) { pizza ->
                    PizzaCard(
                        pizza = pizza,
                        onAddToCart = { viewModel.addToCart(it) }
                    )
                }
            }
        }
    }
}
