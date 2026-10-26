plugins {
    alias(libs.plugins.android.application)
    alias(libs.plugins.kotlin.android)
    alias(libs.plugins.kotlin.compose)
    alias(libs.plugins.kotlin.serialization)
}

android {
    namespace = "com.pizzaria.app"
    compileSdk = 34

    defaultConfig {
        applicationId = "com.pizzaria.app"
        minSdk = 26
        targetSdk = 34
        versionCode = 1
        versionName = "1.0.0"

        manifestPlaceholders["appName"] = "Pizzaria"
        manifestPlaceholders["deepLinkHost"] = "app.pizzaria.com.br"
        buildConfigField("String", "DEFAULT_TENANT_SLUG", "\"bella-napoli\"")
        buildConfigField("Boolean", "IS_DEDICATED_APP", "false")

        testInstrumentationRunner = "androidx.test.runner.AndroidJUnitRunner"
        vectorDrawables {
            useSupportLibrary = true
        }
    }

    flavorDimensions += "brand"

    productFlavors {
        create("pizzariaGlobal") {
            dimension = "brand"
            applicationId = "com.pizzaria.app"
            manifestPlaceholders["appName"] = "Pizzaria"
            manifestPlaceholders["deepLinkHost"] = "app.pizzaria.com.br"
            buildConfigField("String", "DEFAULT_TENANT_SLUG", "\"bella-napoli\"")
            buildConfigField("Boolean", "IS_DEDICATED_APP", "false")
        }

        create("forneriaNapoletana") {
            dimension = "brand"
            applicationId = "br.com.fornerianapoletana.app"
            manifestPlaceholders["appName"] = "Forneria Napoletana"
            manifestPlaceholders["deepLinkHost"] = "forneria-napoletana.vercel.app"
            buildConfigField("String", "DEFAULT_TENANT_SLUG", "\"forneria-napoletana\"")
            buildConfigField("Boolean", "IS_DEDICATED_APP", "true")
        }

        create("donCorleone") {
            dimension = "brand"
            applicationId = "br.com.doncorleonepizzaria.app"
            manifestPlaceholders["appName"] = "Don Corleone"
            manifestPlaceholders["deepLinkHost"] = "don-corleone-pizzaria.vercel.app"
            buildConfigField("String", "DEFAULT_TENANT_SLUG", "\"don-corleone-pizzaria\"")
            buildConfigField("Boolean", "IS_DEDICATED_APP", "true")
        }

        create("pizzariaTeste") {
            dimension = "brand"
            applicationId = "br.com.pizzariateste.app"
            manifestPlaceholders["appName"] = "Pizzaria Teste"
            manifestPlaceholders["deepLinkHost"] = "pizzaria-teste-online.vercel.app"
            buildConfigField("String", "DEFAULT_TENANT_SLUG", "\"pizzaria-teste-online\"")
            buildConfigField("Boolean", "IS_DEDICATED_APP", "true")
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
        }
        debug {
            applicationIdSuffix = ".debug"
            isDebuggable = true
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlin {
        compilerOptions {
            jvmTarget.set(org.jetbrains.kotlin.gradle.dsl.JvmTarget.JVM_17)
            optIn.add("io.github.jan.supabase.annotations.SupabaseInternal")
        }
    }


    buildFeatures {
        compose = true
        buildConfig = true
    }

    packaging {
        resources {
            excludes += "/META-INF/{AL2.0,LGPL2.1}"
        }
    }

    testOptions {
        unitTests {
            isIncludeAndroidResources = true
        }
    }
}

dependencies {
    // AndroidX & Lifecycle
    implementation(libs.androidx.core.ktx)
    implementation(libs.androidx.lifecycle.runtime.ktx)
    implementation(libs.androidx.lifecycle.viewmodel.compose)
    implementation(libs.androidx.activity.compose)

    // Jetpack Compose & Material 3
    val composeBom = platform(libs.androidx.compose.bom)
    implementation(composeBom)
    androidTestImplementation(composeBom)

    implementation(libs.androidx.compose.ui)
    implementation(libs.androidx.compose.ui.graphics)
    implementation(libs.androidx.compose.ui.tooling.preview)
    implementation(libs.androidx.compose.material3)
    implementation(libs.androidx.compose.material.icons)
    implementation(libs.androidx.navigation.compose)
    implementation(libs.coil.compose)

    // Armazenamento Seguro - EncryptedSharedPreferences (AndroidX Security Crypto)
    implementation(libs.androidx.security.crypto)

    // Cliente Supabase Kotlin & Ktor
    implementation(platform(libs.supabase.bom))
    implementation(libs.supabase.postgrest)
    implementation(libs.supabase.auth)
    implementation(libs.supabase.realtime)
    implementation(libs.ktor.client.android)
    implementation(libs.ktor.client.core)

    // Coroutines & Serialization
    implementation(libs.kotlinx.coroutines.core)
    implementation(libs.kotlinx.coroutines.android)
    implementation(libs.kotlinx.serialization.json)

    // Firebase Cloud Messaging (FCM)
    implementation(libs.firebase.messaging)

    // Testes Unitários e Instrumentados
    testImplementation(libs.junit)
    testImplementation("org.jetbrains.kotlinx:kotlinx-coroutines-test:1.9.0")
    androidTestImplementation(libs.androidx.junit)
    androidTestImplementation(libs.androidx.espresso.core)
    androidTestImplementation(libs.androidx.compose.ui.test.junit4)
    debugImplementation(libs.androidx.compose.ui.tooling)
    debugImplementation(libs.androidx.compose.ui.test.manifest)
}
