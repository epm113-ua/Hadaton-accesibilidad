plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

// La web (módulo y páginas de la demo) se copia dentro de la app. Antes hay que hacer «npm run build» en ../web.
val webGenerada = layout.buildDirectory.dir("generated/web")

android {
    namespace = "es.hadaton.sabadelltegua"
    compileSdk = 34

    defaultConfig {
        applicationId = "es.hadaton.sabadelltegua"
        minSdk = 26
        targetSdk = 34
        versionCode = 2
        versionName = "1.0"
    }

    // Clave de prueba del prototipo, no secreta (su contraseña está aquí). Sirve para que el APK que se comparte y el
    // que se compila en Android Studio lleven la misma firma y se puedan instalar uno encima del otro.
    // No vale para publicar en Google Play.
    signingConfigs {
        create("prototipo") {
            storeFile = file("firma-prototipo.jks")
            storePassword = "prototipo-hdn"
            keyAlias = "prototipo"
            keyPassword = "prototipo-hdn"
        }
    }

    buildTypes {
        debug {
            signingConfig = signingConfigs.getByName("prototipo")
        }
        release {
            isMinifyEnabled = false
            signingConfig = signingConfigs.getByName("prototipo")
        }
    }

    // Que un aviso del análisis de código no impida generar el APK del prototipo.
    lint {
        checkReleaseBuilds = false
        abortOnError = false
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = "17"
    }

    packaging {
        resources {
            excludes += setOf(
                "META-INF/versions/9/OSGI-INF/MANIFEST.MF",
                "META-INF/DEPENDENCIES",
                "META-INF/LICENSE*",
                "META-INF/NOTICE*",
            )
        }
    }

    sourceSets.getByName("main").assets.srcDir(webGenerada.get().asFile)
}

val copiarWeb by tasks.registering(Copy::class) {
    from(rootProject.file("../web")) {
        include("dist/**", "demo/*.html", "demo/*.css", "demo/*.js")
    }
    into(webGenerada.map { it.dir("web") })
}

tasks.named("preBuild") {
    dependsOn(copiarWeb)
}

dependencies {
    implementation("androidx.webkit:webkit:1.11.0")
    implementation("androidx.activity:activity-ktx:1.9.3")

    // CAN leído con la cámara (ticket 08): CameraX y reconocimiento de texto de ML Kit con el modelo dentro de la app
    // (funciona sin Internet y sin Google Play Services).
    implementation("androidx.camera:camera-camera2:1.3.4")
    implementation("androidx.camera:camera-lifecycle:1.3.4")
    // Vista previa de la cámara del CAN.
    implementation("androidx.camera:camera-view:1.3.4")
    implementation("com.google.mlkit:text-recognition:16.0.1")

    // Lectura del chip del DNI (PACE con CAN) y comprobación de su firma.
    implementation("org.jmrtd:jmrtd:0.7.42")
    implementation("net.sf.scuba:scuba-sc-android:0.0.26")
    implementation("net.sf.scuba:scuba-smartcards:0.0.20")
    implementation("org.bouncycastle:bcprov-jdk18on:1.78.1")
    implementation("org.bouncycastle:bcpkix-jdk18on:1.78.1")
}

// Evita clases de Bouncy Castle duplicadas si alguna dependencia trae la versión antigua.
configurations.all {
    exclude(group = "org.bouncycastle", module = "bcprov-jdk15on")
    exclude(group = "org.bouncycastle", module = "bcutil-jdk15on")
    exclude(group = "org.bouncycastle", module = "bcpkix-jdk15on")
}
