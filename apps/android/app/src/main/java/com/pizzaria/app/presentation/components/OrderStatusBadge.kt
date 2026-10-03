package com.pizzaria.app.presentation.components

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.unit.dp
import com.pizzaria.app.domain.model.OrderStatus
import com.pizzaria.app.presentation.theme.pizzaColors

@Composable
fun OrderStatusBadge(
    status: OrderStatus,
    modifier: Modifier = Modifier
) {
    val pizzaColors = MaterialTheme.pizzaColors

    val (bg, textColor, label) = when (status) {
        OrderStatus.PENDING -> Triple(
            pizzaColors.statusPendingBg,
            pizzaColors.statusPendingText,
            "Pendente"
        )
        OrderStatus.PREPARING -> Triple(
            pizzaColors.statusPreparingBg,
            pizzaColors.statusPreparingText,
            "No Forno"
        )
        OrderStatus.IN_TRANSIT -> Triple(
            pizzaColors.statusInTransitBg,
            pizzaColors.statusInTransitText,
            "A Caminho"
        )
        OrderStatus.DELIVERED -> Triple(
            pizzaColors.statusDeliveredBg,
            pizzaColors.statusDeliveredText,
            "Entregue"
        )
        OrderStatus.CANCELLED -> Triple(
            pizzaColors.statusCancelledBg,
            pizzaColors.statusCancelledText,
            "Cancelado"
        )
    }

    Box(
        modifier = modifier
            .clip(RoundedCornerShape(8.dp))
            .background(bg)
            .padding(horizontal = 10.dp, vertical = 4.dp)
    ) {
        Text(
            text = label,
            color = textColor,
            style = MaterialTheme.typography.labelSmall
        )
    }
}
