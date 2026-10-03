package br.com.pizzaria.client

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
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
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.AutoAwesome
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.LocalPizza
import androidx.compose.material.icons.filled.Search
import androidx.compose.material.icons.filled.ShoppingBag
import androidx.compose.material.icons.filled.Star
import androidx.compose.material.icons.filled.Tune
import androidx.compose.material3.Badge
import androidx.compose.material3.BadgedBox
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil.compose.SubcomposeAsyncImage
import coil.request.CachePolicy
import coil.request.ImageRequest
import java.util.Locale

/**
 * Tela 2: Cardápio do Cliente (MenuScreen.kt)
 *
 * Inclui:
 * - Header com identificação do tenant e badge dinâmico de status (Aberta agora / Fechada).
 * - Filtro de categorias em LazyRow horizontal com chips estilizados.
 * - Banner CTA para o Montador de Pizza Fracionada.
 * - Listagem de produtos (LazyColumn) com cards otimizados via Coil (cache e placeholders),
 *   preço base formatado, descrição e botão "Montar / Escolher".
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun MenuScreen(
    tenant: TenantBrand = ClientMockData.defaultTenant,
    products: List<PizzaProductItem> = ClientMockData.menuProducts,
    cartItemCount: Int = 0,
    onOpenPizzaBuilder: (ClientPizzaFlavor?) -> Unit = {},
    onOpenCart: () -> Unit = {}
) {
    var selectedCategory by remember { mutableStateOf(FlavorCategory.TODAS) }
    var searchQuery by remember { mutableStateOf("") }

    val brandPrimary = Color(0xFFFA6F29)
    val surfaceDark = Color(0xFF1E1714)
    val cardBg = Color(0xFF291E19)
    val textMain = Color.White
    val textSec = Color(0xFFDCCAC3)

    // Filtragem de produtos por categoria e busca
    val filteredProducts = remember(selectedCategory, searchQuery, products) {
        products.filter { product ->
            val matchesCategory = when (selectedCategory) {
                FlavorCategory.TODAS -> true
                else -> product.category == selectedCategory
            }
            val matchesSearch = if (searchQuery.isBlank()) {
                true
            } else {
                product.name.contains(searchQuery, ignoreCase = true) ||
                        product.description.contains(searchQuery, ignoreCase = true)
            }
            matchesCategory && matchesSearch
        }
    }

    Surface(
        modifier = Modifier.fillMaxSize(),
        color = Color(0xFF140F0D)
    ) {
        Column(modifier = Modifier.fillMaxSize()) {
            // =================================================================
            // TOP BAR DO TENANT & STATUS DINÂMICO
            // =================================================================
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(surfaceDark)
                    .padding(horizontal = 16.dp, vertical = 12.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                // Info do Tenant & Badge Aberta/Fechada
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = tenant.name,
                        color = textMain,
                        fontSize = 18.sp,
                        fontWeight = FontWeight.Bold
                    )

                    Spacer(modifier = Modifier.height(3.dp))

                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        // Badge dinâmico de status
                        Box(
                            modifier = Modifier
                                .clip(RoundedCornerShape(12.dp))
                                .background(if (tenant.isOpen) Color(0xFF0D3319) else Color(0xFF450A0A))
                                .border(
                                    1.dp,
                                    if (tenant.isOpen) Color(0xFF22C55E) else Color(0xFFEF4444),
                                    RoundedCornerShape(12.dp)
                                )
                                .padding(horizontal = 8.dp, vertical = 2.dp)
                        ) {
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Box(
                                    modifier = Modifier
                                        .size(6.dp)
                                        .clip(CircleShape)
                                        .background(if (tenant.isOpen) Color(0xFF22C55E) else Color(0xFFEF4444))
                                )
                                Spacer(modifier = Modifier.width(4.dp))
                                Text(
                                    text = tenant.statusMessage,
                                    color = if (tenant.isOpen) Color(0xFF86EFAC) else Color(0xFFFCA5A5),
                                    fontSize = 11.sp,
                                    fontWeight = FontWeight.Bold
                                )
                            }
                        }

                        Text(
                            text = "• ${tenant.estimatedDeliveryTime}",
                            color = Color(0xFFA08C82),
                            fontSize = 11.sp
                        )
                    }
                }

                // Botão do Carrinho de Compras com Contador
                BadgedBox(
                    badge = {
                        if (cartItemCount > 0) {
                            Badge(
                                containerColor = brandPrimary,
                                contentColor = Color.White
                            ) {
                                Text(
                                    text = cartItemCount.toString(),
                                    fontWeight = FontWeight.Bold,
                                    fontSize = 11.sp
                                )
                            }
                        }
                    }
                ) {
                    IconButton(
                        onClick = onOpenCart,
                        modifier = Modifier
                            .clip(CircleShape)
                            .background(Color(0xFF33231D))
                    ) {
                        Icon(
                            imageVector = Icons.Default.ShoppingBag,
                            contentDescription = "Carrinho de compras",
                            tint = Color.White
                        )
                    }
                }
            }

            // =================================================================
            // CAMPO DE BUSCA RÁPIDA
            // =================================================================
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 16.dp, vertical = 8.dp)
            ) {
                OutlinedTextField(
                    value = searchQuery,
                    onValueChange = { searchQuery = it },
                    placeholder = {
                        Text("Buscar por sabor, ingrediente...", color = Color(0xFF8A6B60), fontSize = 13.sp)
                    },
                    leadingIcon = {
                        Icon(Icons.Default.Search, contentDescription = null, tint = brandPrimary)
                    },
                    trailingIcon = {
                        if (searchQuery.isNotEmpty()) {
                            IconButton(onClick = { searchQuery = "" }) {
                                Icon(Icons.Default.Close, contentDescription = "Limpar busca", tint = Color.Gray)
                            }
                        }
                    },
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(52.dp),
                    shape = RoundedCornerShape(16.dp),
                    colors = OutlinedTextFieldDefaults.colors(
                        focusedContainerColor = surfaceDark,
                        unfocusedContainerColor = surfaceDark,
                        focusedBorderColor = brandPrimary,
                        unfocusedBorderColor = Color(0xFF3A2D29),
                        focusedTextColor = Color.White,
                        unfocusedTextColor = Color.White
                    ),
                    singleLine = true
                )
            }

            // =================================================================
            // LINHA DE CATEGORIAS HORIZONTAL (LazyRow) COM CHIPS ESTILIZADOS
            // =================================================================
            LazyRow(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(vertical = 4.dp),
                contentPadding = PaddingValues(horizontal = 16.dp),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                items(FlavorCategory.values()) { category ->
                    val isSelected = selectedCategory == category

                    Box(
                        modifier = Modifier
                            .clip(RoundedCornerShape(16.dp))
                            .background(
                                if (isSelected) brandPrimary else Color(0xFF2B201A)
                            )
                            .border(
                                1.dp,
                                if (isSelected) Color(0xFFFF9D66) else Color(0xFF3E2F27),
                                RoundedCornerShape(16.dp)
                            )
                            .clickable { selectedCategory = category }
                            .padding(horizontal = 16.dp, vertical = 8.dp),
                        contentAlignment = Alignment.Center
                    ) {
                        Text(
                            text = category.displayName,
                            color = if (isSelected) Color.White else textSec,
                            fontWeight = if (isSelected) FontWeight.Bold else FontWeight.Medium,
                            fontSize = 13.sp
                        )
                    }
                }
            }

            // =================================================================
            // LISTA DE PRODUTOS & BANNER MONTADOR (LazyColumn)
            // =================================================================
            LazyColumn(
                modifier = Modifier.fillMaxSize(),
                contentPadding = PaddingValues(16.dp),
                verticalArrangement = Arrangement.spacedBy(14.dp)
            ) {
                // BANNER HERO: MONTADOR DE PIZZA FRACIONADA
                item {
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(20.dp))
                            .background(
                                brush = Brush.horizontalGradient(
                                    colors = listOf(
                                        Color(0xFFE05A18),
                                        Color(0xFF8B2500)
                                    )
                                )
                            )
                            .border(1.dp, Color(0xFFFF8A4C), RoundedCornerShape(20.dp))
                            .clickable { onOpenPizzaBuilder(null) }
                            .padding(16.dp)
                    ) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.SpaceBetween
                        ) {
                            Column(modifier = Modifier.weight(1f)) {
                                Row(
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(4.dp)
                                ) {
                                    Icon(
                                        imageVector = Icons.Default.AutoAwesome,
                                        contentDescription = null,
                                        tint = Color(0xFFFFE066),
                                        modifier = Modifier.size(16.dp)
                                    )
                                    Text(
                                        text = "EXPERIÊNCIA EXCLUSIVA",
                                        color = Color(0xFFFFE066),
                                        fontSize = 11.sp,
                                        fontWeight = FontWeight.ExtraBold,
                                        letterSpacing = 1.sp
                                    )
                                }

                                Spacer(modifier = Modifier.height(4.dp))

                                Text(
                                    text = "Monte sua Pizza 1/2 a 1/2",
                                    color = Color.White,
                                    fontSize = 18.sp,
                                    fontWeight = FontWeight.ExtraBold
                                )

                                Spacer(modifier = Modifier.height(4.dp))

                                Text(
                                    text = "Combine até 4 sabores e escolha sua borda recheada favorita.",
                                    color = Color(0xFFFFD9C7),
                                    fontSize = 12.sp
                                )

                                Spacer(modifier = Modifier.height(10.dp))

                                Button(
                                    onClick = { onOpenPizzaBuilder(null) },
                                    colors = ButtonDefaults.buttonColors(
                                        containerColor = Color.White,
                                        contentColor = Color(0xFFC2410C)
                                    ),
                                    shape = RoundedCornerShape(12.dp),
                                    contentPadding = PaddingValues(horizontal = 14.dp, vertical = 6.dp)
                                ) {
                                    Text(
                                        text = "Montar Pizza Agora",
                                        fontWeight = FontWeight.Bold,
                                        fontSize = 12.sp
                                    )
                                }
                            }

                            Spacer(modifier = Modifier.width(12.dp))

                            // Ícone visual decorativo de pizza
                            Box(
                                modifier = Modifier
                                    .size(76.dp)
                                    .clip(CircleShape)
                                    .background(Color.White.copy(alpha = 0.15f)),
                                contentAlignment = Alignment.Center
                            ) {
                                Icon(
                                    imageVector = Icons.Default.LocalPizza,
                                    contentDescription = null,
                                    tint = Color.White,
                                    modifier = Modifier.size(46.dp)
                                )
                            }
                        }
                    }
                }

                // Título de Seção
                item {
                    Text(
                        text = if (selectedCategory == FlavorCategory.TODAS) "Cardápio Principal" else selectedCategory.displayName,
                        color = Color.White,
                        fontSize = 16.sp,
                        fontWeight = FontWeight.Bold,
                        modifier = Modifier.padding(top = 4.dp, bottom = 2.dp)
                    )
                }

                // Cards de Produtos com Coil Image e Botão Montar/Escolher
                if (filteredProducts.isEmpty()) {
                    item {
                        Box(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(vertical = 32.dp),
                            contentAlignment = Alignment.Center
                        ) {
                            Text(
                                text = "Nenhum sabor encontrado para sua busca.",
                                color = Color(0xFFA08C82),
                                fontSize = 14.sp
                            )
                        }
                    }
                } else {
                    items(filteredProducts, key = { it.id }) { product ->
                        ProductPizzaCard(
                            product = product,
                            onChoose = { onOpenPizzaBuilder(product.associatedFlavor) }
                        )
                    }
                }
            }
        }
    }
}

/**
 * Card de Pizza Otimizado com Coil, Cache, Placeholder e Botão Montar/Escolher
 */
@Composable
fun ProductPizzaCard(
    product: PizzaProductItem,
    onChoose: () -> Unit
) {
    val brandPrimary = Color(0xFFFA6F29)
    val cardBg = Color(0xFF231A16)
    val textMain = Color.White
    val textSec = Color(0xFFDCCAC3)
    val context = LocalContext.current

    Box(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(18.dp))
            .background(cardBg)
            .border(1.dp, Color(0xFF382B24), RoundedCornerShape(18.dp))
            .clickable { onChoose() }
            .padding(14.dp)
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(14.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            // Imagem Otimizada com Coil (Cache em memória e disco com placeholders)
            Box(
                modifier = Modifier
                    .size(96.dp)
                    .clip(RoundedCornerShape(14.dp))
                    .background(Color(0xFF191310)),
                contentAlignment = Alignment.Center
            ) {
                SubcomposeAsyncImage(
                    model = ImageRequest.Builder(context)
                        .data(product.imageUrl)
                        .crossfade(true)
                        .diskCachePolicy(CachePolicy.ENABLED)
                        .memoryCachePolicy(CachePolicy.ENABLED)
                        .build(),
                    contentDescription = product.name,
                    contentScale = ContentScale.Crop,
                    modifier = Modifier.fillMaxSize(),
                    loading = {
                        Box(
                            modifier = Modifier.fillMaxSize(),
                            contentAlignment = Alignment.Center
                        ) {
                            CircularProgressIndicator(
                                modifier = Modifier.size(24.dp),
                                color = brandPrimary,
                                strokeWidth = 2.dp
                            )
                        }
                    },
                    error = {
                        Box(
                            modifier = Modifier
                                .fillMaxSize()
                                .background(Color(0xFF332018)),
                            contentAlignment = Alignment.Center
                        ) {
                            Icon(
                                imageVector = Icons.Default.LocalPizza,
                                contentDescription = null,
                                tint = brandPrimary,
                                modifier = Modifier.size(36.dp)
                            )
                        }
                    }
                )

                if (product.isPopular) {
                    Box(
                        modifier = Modifier
                            .align(Alignment.TopStart)
                            .padding(4.dp)
                            .clip(RoundedCornerShape(6.dp))
                            .background(brandPrimary)
                            .padding(horizontal = 5.dp, vertical = 2.dp)
                    ) {
                        Text(
                            text = "TOP",
                            color = Color.White,
                            fontSize = 9.sp,
                            fontWeight = FontWeight.ExtraBold
                        )
                    }
                }
            }

            // Informações do Produto
            Column(
                modifier = Modifier.weight(1f),
                verticalArrangement = Arrangement.Center
            ) {
                Text(
                    text = product.name,
                    color = textMain,
                    fontSize = 15.sp,
                    fontWeight = FontWeight.Bold,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )

                Spacer(modifier = Modifier.height(4.dp))

                Text(
                    text = product.description,
                    color = textSec,
                    fontSize = 12.sp,
                    maxLines = 2,
                    overflow = TextOverflow.Ellipsis,
                    lineHeight = 16.sp
                )

                Spacer(modifier = Modifier.height(10.dp))

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Column {
                        Text(
                            text = "A partir de",
                            color = Color(0xFFA08C82),
                            fontSize = 10.sp
                        )
                        Text(
                            text = String.format(Locale("pt", "BR"), "R$ %.2f", product.basePrice),
                            color = brandPrimary,
                            fontSize = 15.sp,
                            fontWeight = FontWeight.ExtraBold
                        )
                    }

                    // Botão Montar / Escolher
                    Button(
                        onClick = onChoose,
                        colors = ButtonDefaults.buttonColors(
                            containerColor = brandPrimary,
                            contentColor = Color.White
                        ),
                        shape = RoundedCornerShape(12.dp),
                        contentPadding = PaddingValues(horizontal = 14.dp, vertical = 6.dp)
                    ) {
                        Text(
                            text = "Montar / Escolher",
                            fontSize = 11.sp,
                            fontWeight = FontWeight.Bold
                        )
                    }
                }
            }
        }
    }
}
