package com.pizzaria.app.domain.model

import kotlinx.serialization.Serializable

@Serializable
data class UserSession(
    val userId: String,
    val email: String,
    val name: String? = null,
    val role: String = "customer",
    val tenantSlug: String,
    val accessToken: String,
    val refreshToken: String,
    val expiresAt: Long
)
