package es.hadaton.hdnid

import android.app.Activity
import android.os.Bundle
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.webkit.WebViewAssetLoader

/**
 * App de la demo: una vista web con las páginas de HDN ID Accesible y un puente nativo
 * (window.HdnPuente) para lo que la web no puede hacer: leer el chip del DNI y vibrar en cualquier móvil.
 */
class MainActivity : Activity() {

    private lateinit var vista: WebView
    private lateinit var puente: PuenteHdn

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
        vista.webViewClient = object : WebViewClient() {
            override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? =
                cargador.shouldInterceptRequest(request.url)

            // La vista no sale de las páginas de la app.
            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean =
                request.url.host != HOST
        }

        puente = PuenteHdn(this, vista)
        vista.addJavascriptInterface(puente, "HdnPuente")
        setContentView(vista)
        // Solo se abren páginas de la propia app: el puente da acceso al chip y al CAN guardado.
        val pedida = intent.getStringExtra(EXTRA_PAGINA)
        vista.loadUrl(if (pedida != null && pedida.startsWith("https://$HOST/assets/")) pedida else PAGINA_INICIAL)
    }

    override fun onResume() {
        super.onResume()
        puente.alReanudar()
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

        /** Página mínima del ticket 02. La demo completa está en .../web/demo/index.html */
        const val PAGINA_INICIAL = "https://$HOST/assets/web/demo/lectura.html"
    }
}
