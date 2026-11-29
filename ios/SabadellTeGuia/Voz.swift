import AVFoundation
import UIKit

/// La voz propia de la app: dice cada pantalla, aviso e indicación al momento. Con «interrumpir», corta lo que estuviera
/// diciendo. Con VoiceOver encendido, lo dice a través de VoiceOver (un anuncio): así la voz de la app y VoiceOver no se
/// pisan, y suena con la voz y la velocidad que la persona tiene elegidas.
@MainActor
final class Voz {
    private let sintetizador = AVSpeechSynthesizer()
    private let espanol = AVSpeechSynthesisVoice(language: "es-ES")

    func hablar(_ texto: String, interrumpir: Bool) {
        guard !texto.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty else { return }
        if UIAccessibility.isVoiceOverRunning {
            let anuncio = NSAttributedString(
                string: texto, attributes: [.accessibilitySpeechQueueAnnouncement: !interrumpir])
            UIAccessibility.post(notification: .announcement, argument: anuncio)
            return
        }
        if interrumpir { sintetizador.stopSpeaking(at: .immediate) }
        let frase = AVSpeechUtterance(string: texto)
        frase.voice = espanol
        // Algo más rápida que la normal: las indicaciones de la guía son cortas y tienen que llegar a tiempo.
        frase.rate = min(AVSpeechUtteranceMaximumSpeechRate, AVSpeechUtteranceDefaultSpeechRate * 1.05)
        sintetizador.speak(frase)
    }

    func callar() {
        sintetizador.stopSpeaking(at: .immediate)
    }
}
