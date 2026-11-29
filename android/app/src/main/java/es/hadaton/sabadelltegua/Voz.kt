package es.hadaton.sabadelltegua

import android.content.Context
import android.os.Bundle
import android.speech.tts.TextToSpeech
import android.util.Log
import java.util.Locale

/**
 * La voz propia de la app (TextToSpeech de Android, en español). Habla al momento, sin esperar al lector de pantalla:
 * cada aviso nuevo de la guía corta el anterior, para que nunca llegue tarde. Lo que se pide antes de que el motor de voz
 * esté listo se dice en cuanto lo está.
 */
class Voz(contexto: Context) {

    private val pendientes = mutableListOf<Pair<String, Boolean>>()

    @Volatile
    private var lista = false
    private var numero = 0

    private val motor: TextToSpeech = TextToSpeech(contexto.applicationContext) { estado ->
        if (estado != TextToSpeech.SUCCESS) {
            Log.w(ETIQUETA, "No hay motor de voz en este móvil")
            return@TextToSpeech
        }
        prepararEspanol()
        val esperando = synchronized(pendientes) {
            lista = true
            pendientes.toList().also { pendientes.clear() }
        }
        esperando.forEach { (texto, interrumpir) -> hablar(texto, interrumpir) }
    }

    private fun prepararEspanol() {
        val espana = Locale("es", "ES")
        val disponible = motor.isLanguageAvailable(espana)
        if (disponible >= TextToSpeech.LANG_AVAILABLE) motor.language = espana
        else if (motor.isLanguageAvailable(Locale("es")) >= TextToSpeech.LANG_AVAILABLE) motor.language = Locale("es")
        else Log.w(ETIQUETA, "No hay voz en español: se usa la del móvil")
        // Algo más rápida que la normal: las indicaciones de la guía son cortas y tienen que llegar a tiempo.
        motor.setSpeechRate(1.1f)
    }

    /** Con «interrumpir», calla lo que estuviera diciendo; si no, lo dice después. */
    fun hablar(texto: String, interrumpir: Boolean) {
        if (texto.isBlank()) return
        synchronized(pendientes) {
            if (!lista) {
                if (interrumpir) pendientes.clear()
                pendientes += texto to interrumpir
                return
            }
        }
        val modo = if (interrumpir) TextToSpeech.QUEUE_FLUSH else TextToSpeech.QUEUE_ADD
        motor.speak(texto, modo, Bundle(), "voz-${numero++}")
    }

    fun callar() {
        synchronized(pendientes) { pendientes.clear() }
        if (lista) motor.stop()
    }

    fun liberar() {
        motor.stop()
        motor.shutdown()
    }

    private companion object {
        const val ETIQUETA = "SabadellVoz"
    }
}
