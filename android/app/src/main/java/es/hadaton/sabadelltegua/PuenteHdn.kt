package es.hadaton.sabadelltegua

import android.Manifest
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.PackageManager
import android.nfc.NfcAdapter
import android.nfc.Tag
import android.os.Build
import android.os.Bundle
import android.provider.Settings
import android.util.Log
import android.webkit.JavascriptInterface
import android.webkit.WebView
import androidx.activity.ComponentActivity
import org.json.JSONArray
import org.json.JSONObject

/**
 * Lo que la página ve como window.HdnPuente. Los métodos @JavascriptInterface llegan en un hilo de la vista web,
 * no en el principal. Las respuestas van a la página con window.hdnNativo.recibir('<json>').
 * Contrato con la web: web/src/nativo.ts
 */
class PuenteHdn(private val actividad: ComponentActivity, private val vista: WebView) {

    private val nfc: NfcAdapter? = NfcAdapter.getDefaultAdapter(actividad)
    private val preferencias = actividad.getSharedPreferences("hdn", Context.MODE_PRIVATE)
    private val vibracion = Vibracion(actividad)
    private val lector = LectorDni(actividad.assets, ::enviar)
    private val camaraCan = CamaraCanNativa(actividad, ::enviar)

    /** La web quiere la cámara del CAN abierta (si se cierra mientras se pide el permiso, al concederlo no se abre). */
    @Volatile
    private var camaraCanQuerida = false

    /**
     * CAN de la lectura en curso (null si no se está leyendo) y número de la última lectura que ha pedido la web.
     * Van juntos bajo el cerrojo: si la web pide otra lectura justo cuando termina una, la nueva no se borra.
     */
    private val cerrojo = Any()
    private var canPendiente: String? = null
    private var lecturaPedida = 0

    /** Si se apaga el NFC mientras se busca el chip (por ejemplo, desde los ajustes rápidos), se avisa a la web. */
    private val receptorNfc = object : BroadcastReceiver() {
        override fun onReceive(context: Context, intent: Intent) {
            val estado = intent.getIntExtra(NfcAdapter.EXTRA_ADAPTER_STATE, NfcAdapter.STATE_ON)
            if (estado != NfcAdapter.STATE_TURNING_OFF && estado != NfcAdapter.STATE_OFF) return
            val habiaLectura = synchronized(cerrojo) {
                val habia = canPendiente != null
                canPendiente = null
                habia
            }
            if (habiaLectura) enviar(LectorDni.fallo("nfcApagado", "NFC apagado durante la búsqueda"))
        }
    }

    @JavascriptInterface
    fun estadoNfc(): String {
        val adaptador = nfc ?: return "sinNfc"
        return if (adaptador.isEnabled) "activado" else "apagado"
    }

    @JavascriptInterface
    fun leerChip(can: String) {
        synchronized(cerrojo) {
            canPendiente = can
            lecturaPedida++
        }
        actividad.runOnUiThread { activarLectura() }
    }

    @JavascriptInterface
    fun cancelarLectura() {
        synchronized(cerrojo) {
            canPendiente = null
            lecturaPedida++
        }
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

    /** Cámara de atrás para leer el CAN (ticket 08). Si falta el permiso, se pide; la respuesta llega a alPermisoCamaraCan. */
    @JavascriptInterface
    fun abrirCamaraCan() {
        camaraCanQuerida = true
        actividad.runOnUiThread {
            if (actividad.checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED) {
                camaraCan.abrir()
            } else {
                actividad.requestPermissions(arrayOf(Manifest.permission.CAMERA), MainActivity.PEDIR_CAMARA_CAN)
            }
        }
    }

    @JavascriptInterface
    fun cerrarCamaraCan() {
        camaraCanQuerida = false
        actividad.runOnUiThread { camaraCan.cerrar() }
    }

    fun alPermisoCamaraCan(concedido: Boolean) {
        if (!camaraCanQuerida) return
        if (concedido) camaraCan.abrir() else enviar(JSONObject().put("tipo", "camaraFallida").put("motivo", "sinPermiso"))
    }

    fun alDestruir() {
        camaraCan.liberar()
    }

    /** Abre los ajustes del NFC; si el móvil no tiene esa pantalla, los de conexiones inalámbricas. */
    @JavascriptInterface
    fun abrirAjustesNfc() {
        actividad.runOnUiThread {
            runCatching { actividad.startActivity(Intent(Settings.ACTION_NFC_SETTINGS)) }
                .recoverCatching { actividad.startActivity(Intent(Settings.ACTION_WIRELESS_SETTINGS)) }
                .onFailure { Log.w(ETIQUETA, "No se han podido abrir los ajustes del NFC", it) }
        }
    }

    fun alReanudar() {
        val filtro = IntentFilter(NfcAdapter.ACTION_ADAPTER_STATE_CHANGED)
        // Es un aviso protegido: solo lo puede enviar el servicio NFC del sistema, aunque el receptor quede exportado.
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            actividad.registerReceiver(receptorNfc, filtro, Context.RECEIVER_EXPORTED)
        } else {
            actividad.registerReceiver(receptorNfc, filtro)
        }
        if (synchronized(cerrojo) { canPendiente != null }) activarLectura()
    }

    fun alPausar() {
        runCatching { actividad.unregisterReceiver(receptorNfc) }
        desactivarLectura()
    }

    private fun activarLectura() {
        val adaptador = nfc
        if (adaptador == null || !adaptador.isEnabled) {
            synchronized(cerrojo) { canPendiente = null }
            // No cuenta como fallo de lectura: la web pide activar el NFC (o, sin NFC, ofrece la foto del DNI).
            enviar(if (adaptador == null) LectorDni.fallo("sinNfc", "Este móvil no tiene NFC") else LectorDni.fallo("nfcApagado", "NFC apagado"))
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
        val (can, esta) = synchronized(cerrojo) { (canPendiente ?: return) to lecturaPedida }
        if (!lector.leerSiEsDni(tag, can)) return
        // El resultado ya ha salido hacia la web, que puede haber pedido otra lectura: entonces no se toca nada.
        val terminada = synchronized(cerrojo) {
            if (lecturaPedida == esta) canPendiente = null
            lecturaPedida == esta
        }
        if (terminada) actividad.runOnUiThread { if (synchronized(cerrojo) { canPendiente == null }) desactivarLectura() }
    }

    private companion object {
        const val ETIQUETA = "HdnPuente"
    }

    private fun enviar(evento: JSONObject) {
        val texto = JSONObject.quote(evento.toString())
        vista.post { vista.evaluateJavascript("window.hdnNativo && window.hdnNativo.recibir($texto)", null) }
    }
}
