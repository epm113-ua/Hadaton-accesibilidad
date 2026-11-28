package es.hadaton.hdnid

import android.app.Activity
import android.content.Context
import android.nfc.NfcAdapter
import android.nfc.Tag
import android.os.Bundle
import android.webkit.JavascriptInterface
import android.webkit.WebView
import org.json.JSONArray
import org.json.JSONObject

/**
 * Lo que la página ve como window.HdnPuente. Los métodos @JavascriptInterface llegan en un hilo de la vista web,
 * no en el principal. Las respuestas van a la página con window.hdnNativo.recibir('<json>').
 * Contrato con la web: web/src/nativo.ts
 */
class PuenteHdn(private val actividad: Activity, private val vista: WebView) {

    private val nfc: NfcAdapter? = NfcAdapter.getDefaultAdapter(actividad)
    private val preferencias = actividad.getSharedPreferences("hdn", Context.MODE_PRIVATE)
    private val vibracion = Vibracion(actividad)
    private val lector = LectorDni(actividad.assets, ::enviar)

    /** CAN de la lectura en curso; null si no se está leyendo. */
    @Volatile
    private var canPendiente: String? = null

    @JavascriptInterface
    fun estadoNfc(): String {
        val adaptador = nfc ?: return "sinNfc"
        return if (adaptador.isEnabled) "activado" else "apagado"
    }

    @JavascriptInterface
    fun leerChip(can: String) {
        canPendiente = can
        actividad.runOnUiThread { activarLectura() }
    }

    @JavascriptInterface
    fun cancelarLectura() {
        canPendiente = null
        lector.cancelar()
        actividad.runOnUiThread { desactivarLectura() }
    }

    @JavascriptInterface
    fun vibrar(patronJson: String) {
        val patron = JSONArray(patronJson)
        vibracion.vibrar(LongArray(patron.length()) { patron.getLong(it) })
    }

    /** El CAN se guarda solo en este móvil, en el almacenamiento privado de la app. */
    @JavascriptInterface
    fun canGuardado(): String = preferencias.getString("can", "") ?: ""

    @JavascriptInterface
    fun guardarCan(can: String) {
        if (can.matches(Regex("\\d{6}"))) preferencias.edit().putString("can", can).apply()
    }

    fun alReanudar() {
        if (canPendiente != null) activarLectura()
    }

    fun alPausar() {
        desactivarLectura()
    }

    private fun activarLectura() {
        val adaptador = nfc
        if (adaptador == null || !adaptador.isEnabled) {
            canPendiente = null
            enviar(LectorDni.fallo("error", "NFC no disponible"))
            return
        }
        val opciones = Bundle().apply { putInt(NfcAdapter.EXTRA_READER_PRESENCE_CHECK_DELAY, 1000) }
        adaptador.enableReaderMode(
            actividad,
            NfcAdapter.ReaderCallback { tag -> alDetectar(tag) },
            NfcAdapter.FLAG_READER_NFC_A or NfcAdapter.FLAG_READER_NFC_B or NfcAdapter.FLAG_READER_SKIP_NDEF_CHECK,
            opciones,
        )
    }

    private fun desactivarLectura() {
        nfc?.disableReaderMode(actividad)
    }

    /** Llega en un hilo del sistema NFC: aquí se puede bloquear mientras se lee el chip. */
    private fun alDetectar(tag: Tag) {
        val can = canPendiente ?: return
        val terminada = lector.leer(tag, can)
        if (terminada) {
            canPendiente = null
            actividad.runOnUiThread { desactivarLectura() }
        }
    }

    private fun enviar(evento: JSONObject) {
        val texto = JSONObject.quote(evento.toString())
        vista.post { vista.evaluateJavascript("window.hdnNativo && window.hdnNativo.recibir($texto)", null) }
    }
}
