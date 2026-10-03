package com.pizzaria.app.domain.model

import kotlinx.serialization.Serializable

@Serializable
data class Pizza(
    val id: String,
    val name: String,
    val description: String,
    val price: Double,
    val imageUrl: String,
    val category: String,
    val isAvailable: Boolean = true,
    val tenantSlug: String = "bella-napoli"
)
