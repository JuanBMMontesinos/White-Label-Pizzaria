package com.pizzaria.app

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.material3.Surface
import androidx.compose.ui.Modifier
import br.com.pizzaria.client.ClientAppNavigation
import br.com.pizzaria.client.ClientMockData
import com.pizzaria.app.presentation.theme.PizzariaTheme

class MainActivity : ComponentActivity() {

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        val app = application as? PizzariaApplication
        val tenantSlug = app?.secureStorage?.getTenantSlug() ?: BuildConfig.DEFAULT_TENANT_SLUG
        val initialTenant = ClientMockData.getTenant(tenantSlug).copy(
            isDedicatedApp = BuildConfig.IS_DEDICATED_APP
        )

        setContent {
            PizzariaTheme(
                darkTheme = isSystemInDarkTheme(),
                tenant = initialTenant
            ) {
                Surface(
                    modifier = Modifier.fillMaxSize()
                ) {
                    ClientAppNavigation(
                        tenant = initialTenant
                    )
                }
            }
        }
    }
}
