package com.pizzaria.app.presentation.components

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.LocalPizza
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.pizzaria.app.domain.model.Pizza
import com.pizzaria.app.presentation.theme.PizzaColorTokens
import com.pizzaria.app.presentation.theme.pizzaColors
import java.util.Locale

@Composable
fun PizzaCard(
    pizza: Pizza,
    onAddToCart: (Pizza) -> Unit,
    modifier: Modifier = Modifier
) {
    val pizzaColors = MaterialTheme.pizzaColors

    Box(
        modifier = modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(16.dp))
            .background(pizzaColors.surfaceCard)
            .border(1.dp, pizzaColors.borderSubtle, RoundedCornerShape(16.dp))
            .padding(16.dp)
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(16.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            // Placeholder / Ícone Estilizado da Pizza
            Box(
                modifier = Modifier
                    .size(72.dp)
                    .clip(RoundedCornerShape(12.dp))
                    .background(pizzaColors.primarySubtle),
                contentAlignment = Alignment.Center
            ) {
                Icon(
                    imageVector = Icons.Default.LocalPizza,
                    contentDescription = pizza.name,
                    tint = pizzaColors.primary,
                    modifier = Modifier.size(36.dp)
                )
            }

            // Informações da Pizza
            Column(
                modifier = Modifier.weight(1f)
            ) {
                Text(
                    text = pizza.name,
                    style = MaterialTheme.typography.titleMedium,
                    color = pizzaColors.textMain,
                    fontWeight = FontWeight.Bold,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )

                Spacer(modifier = Modifier.height(4.dp))

                Text(
                    text = pizza.description,
                    style = MaterialTheme.typography.bodyMedium,
                    color = pizzaColors.textSecondary,
                    maxLines = 2,
                    overflow = TextOverflow.Ellipsis
                )

                Spacer(modifier = Modifier.height(8.dp))

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = String.format(Locale.getDefault(), "R$ %.2f", pizza.price),
                        style = MaterialTheme.typography.titleMedium,
                        color = pizzaColors.primary,
                        fontWeight = FontWeight.ExtraBold
                    )

                    Button(
                        onClick = { onAddToCart(pizza) },
                        colors = ButtonDefaults.buttonColors(
                            containerColor = PizzaColorTokens.BrandPrimary,
                            contentColor = MaterialTheme.colorScheme.onPrimary
                        ),
                        shape = RoundedCornerShape(8.dp),
                        modifier = Modifier.height(36.dp)
                    ) {
                        Icon(
                            imageVector = Icons.Default.Add,
                            contentDescription = "Adicionar",
                            modifier = Modifier.size(16.dp)
                        )
                        Spacer(modifier = Modifier.size(4.dp))
                        Text(
                            text = "Pedir",
                            style = MaterialTheme.typography.labelSmall
                        )
                    }
                }
            }
        }
    }
}
