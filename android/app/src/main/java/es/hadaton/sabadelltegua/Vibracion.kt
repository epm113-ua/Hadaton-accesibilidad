package es.hadaton.sabadelltegua

import android.content.Context
import android.os.Build
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager

/** Vibración nativa: funciona aunque la vista web no tenga la API de vibración. */
class Vibracion(contexto: Context) {

    private val vibrador: Vibrator? =
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            contexto.getSystemService(VibratorManager::class.java)?.defaultVibrator
        } else {
            contexto.getSystemService(Vibrator::class.java)
        }

    /** El patrón alterna vibración y pausa (ms), como en la web. Android empieza por una pausa: se añade un 0. */
    fun vibrar(patron: LongArray) {
        val v = vibrador ?: return
        if (patron.isEmpty() || !v.hasVibrator()) return
        v.vibrate(VibrationEffect.createWaveform(longArrayOf(0L) + patron, -1))
    }
}
