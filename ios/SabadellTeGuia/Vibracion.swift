import CoreHaptics
import UIKit

/// Vibración con el motor háptico del iPhone. El patrón es el mismo que en Android (web/src/logica.ts): alterna
/// vibración y pausa, en milisegundos.
final class Vibracion {
    private var motor: CHHapticEngine?

    init() {
        guard CHHapticEngine.capabilitiesForHardware().supportsHaptics else { return }
        motor = try? CHHapticEngine()
        motor?.isAutoShutdownEnabled = true
        motor?.resetHandler = { [weak self] in try? self?.motor?.start() }
    }

    func vibrar(patronJson: String) {
        guard let datos = patronJson.data(using: .utf8),
              let numeros = (try? JSONSerialization.jsonObject(with: datos)) as? [NSNumber],
              !numeros.isEmpty else { return }
        guard let motor else {
            UINotificationFeedbackGenerator().notificationOccurred(.warning)
            return
        }
        var eventos: [CHHapticEvent] = []
        var instante = 0.0
        for (i, ms) in numeros.map({ $0.doubleValue / 1000 }).enumerated() {
            if i % 2 == 0 {
                eventos.append(CHHapticEvent(
                    eventType: .hapticContinuous,
                    parameters: [
                        CHHapticEventParameter(parameterID: .hapticIntensity, value: 1),
                        CHHapticEventParameter(parameterID: .hapticSharpness, value: 0.5),
                    ],
                    relativeTime: instante, duration: ms))
            }
            instante += ms
        }
        do {
            try motor.start()
            let reproductor = try motor.makePlayer(with: CHHapticPattern(events: eventos, parameters: []))
            try reproductor.start(atTime: CHHapticTimeImmediate)
        } catch {
            UINotificationFeedbackGenerator().notificationOccurred(.warning)
        }
    }
}
