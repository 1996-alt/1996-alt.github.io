import java.util.Properties

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

val keystoreProps = Properties()
val keystoreFile = rootProject.file("keystore.properties")
if (keystoreFile.exists()) {
    keystoreFile.inputStream().use { keystoreProps.load(it) }
}

fun secret(name: String, env: String): String? {
    val fromFile = keystoreProps.getProperty(name)?.trim().orEmpty()
    if (fromFile.isNotEmpty()) return fromFile
    return System.getenv(env)?.trim()?.takeIf { it.isNotEmpty() }
}

android {
    namespace = "io.github.coating"
    compileSdk = 36

    defaultConfig {
        applicationId = "io.github.coating"
        minSdk = 26
        targetSdk = 36
        versionCode = 170700
        versionName = "17.7.0"
        testInstrumentationRunner = "androidx.test.runner.AndroidJUnitRunner"
    }

    signingConfigs {
        create("release") {
            val store = secret("storeFile", "COATING_STORE_FILE")
            val storePass = secret("storePassword", "COATING_STORE_PASSWORD")
            val alias = secret("keyAlias", "COATING_KEY_ALIAS")
            val keyPass = secret("keyPassword", "COATING_KEY_PASSWORD")
            if (store != null && storePass != null && alias != null && keyPass != null) {
                storeFile = file(store)
                storePassword = storePass
                keyAlias = alias
                keyPassword = keyPass
            }
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = true
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
            val releaseSigning = signingConfigs.getByName("release")
            if (releaseSigning.storeFile != null) {
                signingConfig = releaseSigning
            }
        }
        debug {
            applicationIdSuffix = ".debug"
            versionNameSuffix = "-debug"
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions {
        jvmTarget = "17"
    }
}

dependencies {
    implementation("androidx.core:core-ktx:1.15.0")
    implementation("androidx.appcompat:appcompat:1.7.0")
    implementation("androidx.activity:activity-ktx:1.9.3")
    implementation("androidx.webkit:webkit:1.12.1")
}
