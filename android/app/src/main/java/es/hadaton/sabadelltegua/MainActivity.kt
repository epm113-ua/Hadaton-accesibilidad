package es.hadaton.sabadelltegua

import android.Manifest
import android.content.pm.PackageManager
import android.os.Bundle
import android.webkit.PermissionRequest
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.ComponentActivity
import androidx.webkit.WebViewAssetLoader

/**
 * App de la demo: una vista web con las páginas de Sabadell te guía y un puente nativo
 * (window.HdnPuente) para lo que la web no puede hacer: leer el chip del DNI y vibrar en cualquier móvil.
 * La cámara frontal (vídeo-identificación guiada) la usa la propia web; la app solo le da el permiso.
 */
// ComponentActivity (y no Activity) porque la cámara del CAN (CameraX) se ata a su ciclo de vida.
class MainActivity : ComponentActivity() {

    private lateinit var vista: WebView
    private lateinit var puente: PuenteHdn

    /** Petición de cámara de la web que espera a que la persona conteste el permiso de Android. */
    private var camaraPendiente: PermissionRequest? = null

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        Criptografia.instalarBouncyCastle()

        // Sirve los archivos de assets/ como https://appassets.androidplatform.net/assets/...
        val cargador = WebViewAssetLoader.Builder()
            .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(this))
            .build()

        vista = WebView(this)
        vista.settings.javaScriptEnabled = true
        vista.settings.domStorageEnabled = true
        vista.settings.allowFileAccess = false
        vista.settings.allowContentAccess = false
        // La vista previa de la cámara empieza tras pulsar «Empezar el vídeo», pero ya fuera del gesto.
        vista.settings.mediaPlaybackRequiresUserGesture = false
        vista.webViewClient = object : WebViewClient() {
            override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? =
                cargador.shouldInterceptRequest(request.url)

            // La vista no sale de las páginas de la app.
            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean =
                request.url.host != HOST
        }

        vista.webChromeClient = object : WebChromeClient() {
            override fun onPermissionRequest(request: PermissionRequest) = pedirCamara(request)

            override fun onPermissionRequestCanceled(request: PermissionRequest) {
                if (camaraPendiente == request) camaraPendiente = null
            }
        }

        puente = PuenteHdn(this, vista)
        vista.addJavascriptInterface(puente, "HdnPuente")
        setContentView(vista)
        // Solo se abren páginas de la propia app: el puente da acceso al chip y al CAN guardado.
        val pedida = intent.getStringExtra(EXTRA_PAGINA)
        vista.loadUrl(if (pedida != null && pedida.startsWith("https://$HOST/assets/")) pedida else PAGINA_INICIAL)
    }

    /** Solo las páginas de la propia app pueden usar la cámara, y solo la imagen (sin micrófono). */
    private fun pedirCamara(request: PermissionRequest) {
        val propia = request.origin.scheme == "https" && request.origin.host == HOST
        val soloImagen = request.resources.isNotEmpty() && request.resources.all { it == PermissionRequest.RESOURCE_VIDEO_CAPTURE }
        when {
            !propia || !soloImagen -> request.deny()
            checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED ->
                request.grant(arrayOf(PermissionRequest.RESOURCE_VIDEO_CAPTURE))
            else -> {
                camaraPendiente?.deny()
                camaraPendiente = request
                requestPermissions(arrayOf(Manifest.permission.CAMERA), PEDIR_CAMARA)
            }
        }
    }

    @Deprecated("Se mantiene: la vista web pide la cámara sin pasar por las API de resultados de ComponentActivity.")
    override fun onRequestPermissionsResult(requestCode: Int, permissions: Array<String>, grantResults: IntArray) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults)
        val concedido = grantResults.firstOrNull() == PackageManager.PERMISSION_GRANTED
        when (requestCode) {
            PEDIR_CAMARA_CAN -> puente.alPermisoCamaraCan(concedido)
            PEDIR_CAMARA -> {
                val pendiente = camaraPendiente ?: return
                camaraPendiente = null
                if (concedido) pendiente.grant(arrayOf(PermissionRequest.RESOURCE_VIDEO_CAPTURE)) else pendiente.deny()
            }
        }
    }

    override fun onResume() {
        super.onResume()
        puente.alReanudar()
    }

    override fun onDestroy() {
        puente.alDestruir()
        super.onDestroy()
    }

    override fun onPause() {
        puente.alPausar()
        super.onPause()
    }

    @Deprecated("Se mantiene para volver atrás dentro de la vista web en todas las versiones de Android.")
    override fun onBackPressed() {
        if (vista.canGoBack()) vista.goBack() else super.onBackPressed()
    }

    companion object {
        const val HOST = "appassets.androidplatform.net"
        const val EXTRA_PAGINA = "pagina"
        private const val PEDIR_CAMARA = 1
        const val PEDIR_CAMARA_CAN = 2

        /** El recorrido completo (ticket 07). La página mínima de lectura del ticket 02 es .../web/demo/lectura.html */
        const val PAGINA_INICIAL = "https://$HOST/assets/web/demo/index.html"
    }
}
