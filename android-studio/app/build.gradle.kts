plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

// versionCode = numéro d'exécution GitHub Actions (VERSION_CODE), 1 en local.
val vc = (System.getenv("VERSION_CODE") ?: "1").toIntOrNull() ?: 1

android {
    namespace = "fr.neodrive.studio"
    compileSdk = 35

    defaultConfig {
        applicationId = "fr.neodrive.studio"
        minSdk = 26
        // 34 et pas 35 : sous Android 15, les apps qui ciblent 35 voient leur service « dataSync » coupé après 6 h par jour.
        targetSdk = 34
        versionCode = vc
        versionName = "1.2.$vc"
    }

    buildTypes {
        release {
            // Pas de R8 : appli minuscule, et aucun risque de casser WorkManager/Room/Tink par réflexion.
            isMinifyEnabled = false
            isShrinkResources = false
            // APK non signé ici : la signature est faite hors de GitHub (voir android-studio/README.md).
        }
    }
    buildFeatures { buildConfig = true }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions { jvmTarget = "17" }
    lint {
        checkReleaseBuilds = false
        abortOnError = false
    }
    packaging {
        resources.excludes += setOf("META-INF/*.kotlin_module", "META-INF/versions/9/previous-compilation-data.bin")
    }
}

dependencies {
    implementation("androidx.core:core-ktx:1.15.0")
    implementation("androidx.activity:activity-ktx:1.9.3")
    implementation("androidx.webkit:webkit:1.12.1")
    implementation("androidx.swiperefreshlayout:swiperefreshlayout:1.1.0")
    implementation("androidx.work:work-runtime-ktx:2.10.0")
    implementation("androidx.security:security-crypto:1.1.0-alpha06")
    implementation("org.jetbrains.kotlinx:kotlinx-coroutines-android:1.8.1")
    implementation("com.squareup.okhttp3:okhttp:4.12.0")
}
