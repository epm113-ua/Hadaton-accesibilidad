package es.hadaton.sabadelltegua

import org.bouncycastle.jce.provider.BouncyCastleProvider
import java.security.Provider
import java.security.Security

/**
 * El DNI usa curvas Brainpool para PACE, que el Bouncy Castle recortado de Android no trae.
 * Se sustituye por el completo, que es el que usan jMRTD y la comprobación de la firma.
 */
object Criptografia {
    val bc: Provider = BouncyCastleProvider()

    fun instalarBouncyCastle() {
        if (Security.getProvider(BouncyCastleProvider.PROVIDER_NAME) === bc) return
        Security.removeProvider(BouncyCastleProvider.PROVIDER_NAME)
        Security.insertProviderAt(bc, 1)
    }
}
