package es.hadaton.sabadelltegua

import android.content.res.AssetManager
import android.util.Log
import org.bouncycastle.cms.CMSSignedData
import org.bouncycastle.cms.jcajce.JcaSimpleSignerInfoVerifierBuilder
import org.jmrtd.lds.SODFile
import java.io.ByteArrayInputStream
import java.security.MessageDigest
import java.security.cert.CertificateFactory
import java.security.cert.X509Certificate

/**
 * Comprueba la firma del Estado sobre los datos del chip («passive authentication» en ICAO Doc 9303):
 *  1. el resumen del DG1 coincide con el que guarda el EF.SOD;
 *  2. la firma CMS del EF.SOD es válida con el certificado del firmante (DS) que lleva dentro;
 *  3. ese certificado DS está firmado por un certificado raíz del país (CSCA) de assets/csca/.
 * Solo si se cumplen las tres el DNI está «verificado». Sin CSCA en assets/csca/, nunca lo está.
 */
class ComprobacionFirma(private val assets: AssetManager) {

    fun comprobar(sodCrudo: ByteArray, dg1Crudo: ByteArray): Boolean = try {
        val bc = Criptografia.bc
        val sod = SODFile(ByteArrayInputStream(sodCrudo))

        val resumenDg1 = MessageDigest.getInstance(sod.digestAlgorithm, bc).digest(dg1Crudo)
        val resumenOk = resumenDg1.contentEquals(sod.dataGroupHashes[1])

        val firmante = sod.docSigningCertificate
        val cms = CMSSignedData(sinEtiqueta77(sodCrudo))
        val firmaOk = cms.signerInfos.signers.first()
            .verify(JcaSimpleSignerInfoVerifierBuilder().setProvider(bc).build(firmante))

        // Sin proveedor explícito: Bouncy Castle va primero (Criptografia) y entiende las curvas del DNI.
        val paisOk = certificadosCsca().any { csca ->
            runCatching { firmante.verify(csca.publicKey) }.isSuccess
        }

        Log.i(ETIQUETA, "Resumen DG1: $resumenOk · Firma SOD: $firmaOk · Certificado del país: $paisOk")
        resumenOk && firmaOk && paisOk
    } catch (e: Exception) {
        Log.w(ETIQUETA, "No se pudo comprobar la firma del chip", e)
        false
    }

    /** Certificados CSCA de España en assets/csca/ (DER o PEM). Ver assets/csca/LEEME.md. */
    private fun certificadosCsca(): List<X509Certificate> {
        val fabrica = CertificateFactory.getInstance("X.509", Criptografia.bc)
        val nombres = assets.list("csca").orEmpty().filter { !it.endsWith(".md") }
        return nombres.flatMap { nombre ->
            runCatching {
                assets.open("csca/$nombre").use { fabrica.generateCertificates(it).filterIsInstance<X509Certificate>() }
            }.getOrElse {
                Log.w(ETIQUETA, "Certificado CSCA ilegible: $nombre", it)
                emptyList()
            }
        }
    }

    companion object {
        private const val ETIQUETA = "HdnFirma"

        /** El EF.SOD va envuelto en la etiqueta 0x77; dentro está el ContentInfo CMS. */
        fun sinEtiqueta77(bytes: ByteArray): ByteArray {
            require(bytes.isNotEmpty() && bytes[0] == 0x77.toByte()) { "El EF.SOD no empieza por 0x77" }
            var i = 1
            val primero = bytes[i].toInt() and 0xFF
            val largo: Int
            if (primero < 0x80) {
                largo = primero
                i += 1
            } else {
                val n = primero and 0x7F
                var l = 0
                for (k in 1..n) l = (l shl 8) or (bytes[i + k].toInt() and 0xFF)
                largo = l
                i += 1 + n
            }
            return bytes.copyOfRange(i, i + largo)
        }
    }
}
