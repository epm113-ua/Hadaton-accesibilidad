package es.hadaton.sabadelltegua

import android.os.SystemClock
import android.util.Log
import android.util.Size
import androidx.activity.ComponentActivity
import androidx.camera.core.CameraSelector
import androidx.camera.core.ExperimentalGetImage
import androidx.camera.core.ImageAnalysis
import androidx.camera.core.ImageProxy
import androidx.camera.core.Preview
import androidx.camera.core.resolutionselector.AspectRatioStrategy
import androidx.camera.core.resolutionselector.ResolutionSelector
import androidx.camera.core.resolutionselector.ResolutionStrategy
import androidx.camera.lifecycle.ProcessCameraProvider
import androidx.camera.view.PreviewView
import androidx.core.content.ContextCompat
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.text.Text
import com.google.mlkit.vision.text.TextRecognition
import com.google.mlkit.vision.text.latin.TextRecognizerOptions
import org.json.JSONArray
import org.json.JSONObject
import java.util.concurrent.Executors

/**
 * Cámara de atrás con reconocimiento de texto en el propio móvil (ML Kit, modelo incluido en la app), para leer el CAN
 * del anverso (ticket 08). La imagen se ve en la vista previa (para quien acompaña o tiene resto visual) y no se guarda
 * nada: cada imagen se analiza en memoria y a la web solo le llegan las líneas de texto reconocidas, con su caja en
 * fracciones de la imagen derecha. La guía de voz, sonidos y vibración y la elección del CAN las decide la web
 * (web/src/guiaCan.ts). Dónde se ve la vista previa lo decide la web (PuenteHdn.colocarVistaCamara).
 */
class CamaraCanNativa(
    private val actividad: ComponentActivity,
    private val vistaPrevia: PreviewView,
    private val enviar: (JSONObject) -> Unit,
) {
    private val ejecutor = Executors.newSingleThreadExecutor()
    private val reconocedor = TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS)
    private var proveedor: ProcessCameraProvider? = null

    @Volatile
    private var abierta = false

    @Volatile
    private var ultimoAnalisis = 0L

    /** En el hilo principal y con el permiso de cámara concedido. */
    fun abrir() {
        abierta = true
        val futuro = ProcessCameraProvider.getInstance(actividad)
        futuro.addListener({
            if (!abierta) return@addListener
            try {
                val camaras = futuro.get()
                proveedor = camaras
                // 1280×720 o lo más parecido: con menos, los números del CAN salen demasiado pequeños para leerlos bien.
                // La vista previa tiene la misma proporción (16:9): se ve exactamente lo que se analiza.
                val proporcion = AspectRatioStrategy.RATIO_16_9_FALLBACK_AUTO_STRATEGY
                val resolucion = ResolutionSelector.Builder()
                    .setAspectRatioStrategy(proporcion)
                    .setResolutionStrategy(
                        ResolutionStrategy(Size(1280, 720), ResolutionStrategy.FALLBACK_RULE_CLOSEST_HIGHER_THEN_LOWER),
                    )
                    .build()
                val previa = Preview.Builder()
                    .setResolutionSelector(ResolutionSelector.Builder().setAspectRatioStrategy(proporcion).build())
                    .build()
                previa.setSurfaceProvider(vistaPrevia.surfaceProvider)
                val analisis = ImageAnalysis.Builder()
                    .setResolutionSelector(resolucion)
                    .setBackpressureStrategy(ImageAnalysis.STRATEGY_KEEP_ONLY_LATEST)
                    .build()
                analisis.setAnalyzer(ejecutor) { imagen -> analizar(imagen) }
                camaras.unbindAll()
                camaras.bindToLifecycle(actividad, CameraSelector.DEFAULT_BACK_CAMERA, previa, analisis)
            } catch (e: Exception) {
                Log.w(ETIQUETA, "No se ha podido abrir la cámara", e)
                abierta = false
                enviar(JSONObject().put("tipo", "camaraFallida").put("motivo", "error"))
            }
        }, ContextCompat.getMainExecutor(actividad))
    }

    /** En el hilo principal. */
    fun cerrar() {
        abierta = false
        proveedor?.unbindAll()
        proveedor = null
    }

    /** Al cerrar la app: suelta el reconocedor y el hilo de análisis. */
    fun liberar() {
        cerrar()
        reconocedor.close()
        ejecutor.shutdown()
    }

    @androidx.annotation.OptIn(ExperimentalGetImage::class)
    private fun analizar(proxy: ImageProxy) {
        val ahora = SystemClock.elapsedRealtime()
        val imagen = proxy.image
        // Unas tres imágenes por segundo bastan para guiar, y así el móvil no se calienta.
        if (!abierta || imagen == null || ahora - ultimoAnalisis < ENTRE_ANALISIS_MS) {
            proxy.close()
            return
        }
        ultimoAnalisis = ahora
        val giro = proxy.imageInfo.rotationDegrees
        // ML Kit da las cajas en la imagen ya girada (derecha): si gira 90° o 270°, ancho y alto se intercambian.
        val ancho = if (giro % 180 == 0) proxy.width else proxy.height
        val alto = if (giro % 180 == 0) proxy.height else proxy.width
        reconocedor.process(InputImage.fromMediaImage(imagen, giro))
            .addOnSuccessListener { texto -> if (abierta) enviar(lineasDe(texto, ancho, alto)) }
            .addOnFailureListener { e -> Log.w(ETIQUETA, "No se ha podido reconocer el texto", e) }
            .addOnCompleteListener { proxy.close() }
    }

    private fun lineasDe(texto: Text, ancho: Int, alto: Int): JSONObject {
        val lineas = JSONArray()
        for (bloque in texto.textBlocks) {
            for (linea in bloque.lines) {
                val caja = linea.boundingBox ?: continue
                lineas.put(
                    JSONObject()
                        .put("texto", linea.text)
                        .put("x", caja.left.toDouble() / ancho)
                        .put("y", caja.top.toDouble() / alto)
                        .put("ancho", caja.width().toDouble() / ancho)
                        .put("alto", caja.height().toDouble() / alto),
                )
            }
        }
        return JSONObject().put("tipo", "textoCamara").put("lineas", lineas)
    }

    private companion object {
        const val ETIQUETA = "HdnCamaraCan"
        const val ENTRE_ANALISIS_MS = 300L
    }
}
