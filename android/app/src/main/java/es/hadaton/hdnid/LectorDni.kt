package es.hadaton.hdnid

import android.content.res.AssetManager
import android.nfc.Tag
import android.nfc.TagLostException
import android.nfc.tech.IsoDep
import android.util.Base64
import android.util.Log
import net.sf.scuba.smartcards.CardService
import org.jmrtd.PACEKeySpec
import org.jmrtd.PassportService
import org.jmrtd.lds.CardAccessFile
import org.jmrtd.lds.PACEInfo
import org.json.JSONObject

/**
 * Lectura del chip del DNI: abre el canal seguro con el CAN (PACE), lee el DG1 (la MRZ con los datos personales)
 * y el EF.SOD (la firma del Estado), y comprueba esa firma. La foto (DG2) no se lee: es lenta.
 * Envía a la página: chipDetectado y después lectura (ok con el DG1 en base64, o el motivo del fallo).
 */
class LectorDni(assets: AssetManager, private val enviar: (JSONObject) -> Unit) {

    private val autenticacion = AutenticacionPasiva(assets)

    @Volatile
    private var isoDepActual: IsoDep? = null

    @Volatile
    private var cancelado = false

    /** Bloquea mientras lee. Devuelve false si la tarjeta no es un DNI electrónico y hay que seguir esperando. */
    fun leer(tag: Tag, can: String): Boolean {
        val isoDep = IsoDep.get(tag) ?: return false
        cancelado = false
        isoDepActual = isoDep
        enviar(JSONObject().put("tipo", "chipDetectado"))
        try {
            isoDep.timeout = 10_000
            val tarjeta = CardService.getInstance(isoDep)
            tarjeta.open()
            val servicio = PassportService(
                tarjeta,
                PassportService.NORMAL_MAX_TRANCEIVE_LENGTH,
                PassportService.DEFAULT_MAX_BLOCKSIZE,
                false,
                false,
            )
            servicio.open()

            val acceso = CardAccessFile(servicio.getInputStream(PassportService.EF_CARD_ACCESS, PassportService.DEFAULT_MAX_BLOCKSIZE))
            val pace = acceso.securityInfos.filterIsInstance<PACEInfo>().firstOrNull()
                ?: throw IllegalStateException("El chip no ofrece PACE")
            servicio.doPACE(
                PACEKeySpec.createCANKey(can),
                pace.objectIdentifier,
                PACEInfo.toParameterSpec(pace.parameterId),
                pace.parameterId,
            )
            servicio.sendSelectApplet(true)

            // Se leen los bytes tal cual: la comprobación de la firma necesita los originales.
            val dg1 = servicio.getInputStream(PassportService.EF_DG1, PassportService.DEFAULT_MAX_BLOCKSIZE).readBytes()
            val sod = servicio.getInputStream(PassportService.EF_SOD, PassportService.DEFAULT_MAX_BLOCKSIZE).readBytes()
            val firmaComprobada = autenticacion.comprobar(sod, dg1)

            enviar(
                JSONObject()
                    .put("tipo", "lectura")
                    .put("ok", true)
                    .put("dg1", Base64.encodeToString(dg1, Base64.NO_WRAP))
                    .put("firmaComprobada", firmaComprobada),
            )
        } catch (e: Exception) {
            Log.w(ETIQUETA, "Lectura del chip fallida", e)
            if (!cancelado) enviar(fallo(motivoDe(e), e.message ?: e.javaClass.simpleName))
        } finally {
            runCatching { isoDep.close() }
            isoDepActual = null
        }
        return true
    }

    fun cancelar() {
        cancelado = true
        runCatching { isoDepActual?.close() }
    }

    companion object {
        private const val ETIQUETA = "HdnLectorDni"

        fun fallo(motivo: String, detalle: String): JSONObject =
            JSONObject().put("tipo", "lectura").put("ok", false).put("motivo", motivo).put("detalle", detalle)

        /** canIncorrecto si falla el canal seguro (PACE); dniSeparado si se pierde la tarjeta; error en otro caso. */
        fun motivoDe(e: Throwable): String {
            val cadena = generateSequence(e) { it.cause }.toList()
            if (cadena.any { it.javaClass.simpleName == "PACEException" }) return "canIncorrecto"
            if (cadena.any { it is TagLostException || it.message?.contains("Tag was lost", ignoreCase = true) == true }) {
                return "dniSeparado"
            }
            return "error"
        }
    }
}
