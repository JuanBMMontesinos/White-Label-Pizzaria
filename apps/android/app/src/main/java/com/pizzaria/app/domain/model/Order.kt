package com.pizzaria.app.domain.model

import kotlinx.serialization.Serializable

@Serializable
enum class OrderStatus {
    PENDING,
    PREPARING,
    IN_TRANSIT,
    DELIVERED,
    CANCELLED
}

@Serializable
data class OrderItem(
    val pizzaId: String,
    val pizzaName: String,
    val quantity: Int,
    val unitPrice: Double
)

@Serializable
data class Order(
    val id: String,
    val orderNumber: String,
    val status: OrderStatus,
    val totalAmount: Double,
    val items: List<OrderItem>,
    val createdAt: String,
    val tenantSlug: String
)
