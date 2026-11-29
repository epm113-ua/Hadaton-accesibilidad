import CoreNFC
import Foundation
import NFCPassportReader

/// Lectura del chip del DNI en iPhone (Core NFC con NFCPassportReader): abre el canal seguro con el CAN (PACE), lee el
/// DG1 (la MRZ con los datos personales) y el SOD, y comprueba la firma. Manda a la web lo mismo que la app Android
/// (contrato en web/src/nativo.ts): «chipDetectado», «leyendo» y «lectura» con el DG1 en base64 o el motivo del fallo.
///
/// En iPhone, mientras se busca el chip, el sistema enseña su propia hoja («Listo para escanear»), que VoiceOver lee. La
/// antena del iPhone está arriba, por detrás, junto a la cámara.
final class LectorDni {
    /// ¿Puede este iPhone leer el chip? (iPhone 7 o posterior.) En iPhone el NFC no se apaga.
    static var disponible: Bool { NFCTagReaderSession.readingAvailable }

    private let enviar: ([String: Any]) -> Void
    /// Número de la lectura que ha pedido la web: lo que llegue de otra (parada o sustituida) no cuenta.
    private var lecturaPedida = 0

    init(enviar: @escaping ([String: Any]) -> Void) {
        self.enviar = enviar
    }

    func leer(can: String) {
        lecturaPedida += 1
        let esta = lecturaPedida
        guard Self.disponible else {
            fallo("sinNfc", "Este iPhone no puede leer el chip")
            return
        }
        Task { @MainActor in await self.intentar(can: can, esta: esta) }
    }

    /// Lo que llegue de la lectura en curso ya no cuenta. (La hoja del sistema la cierra la persona o se cierra sola.)
    func cancelar() {
        lecturaPedida += 1
    }

    @MainActor
    private func intentar(can: String, esta: Int) async {
        let progreso = Progreso()
        // Los CSCA de España, si están en la app (csca/masterList.pem): sin ellos, «DNI leído» y nunca «verificado».
        let certificados = Bundle.main.url(forResource: "masterList", withExtension: "pem", subdirectory: "csca")
        let lector = PassportReader(masterListURL: certificados)
        do {
            let documento = try await lector.readPassport(
                accessKey: .can(can),
                tags: [.COM, .DG1, .SOD],
                skipCA: true,
                customDisplayMessage: { [weak self] mensaje in self?.mensaje(mensaje, progreso: progreso, esta: esta) })
            guard esta == lecturaPedida else { return }
            guard let dg1 = documento.dataGroupsRead[.DG1]?.data, !dg1.isEmpty else {
                fallo("error", "El chip no ha dado el DG1")
                return
            }
            // Las tres comprobaciones, como en Android: resúmenes, firma del SOD y certificado firmado por un CSCA.
            let firmaComprobada = documento.passportDataNotTampered
                && documento.passportCorrectlySigned
                && documento.documentSigningCertificateVerified
            enviar([
                "tipo": "lectura", "ok": true,
                "dg1": Data(dg1).base64EncodedString(),
                "firmaComprobada": firmaComprobada,
            ])
        } catch {
            guard esta == lecturaPedida else { return }
            switch error as? NFCPassportReaderError {
            case .TimeOutError?:
                // La hoja del sistema dura como mucho un minuto: se abre otra y se sigue buscando.
                await intentar(can: can, esta: esta)
            case .InvalidCAN?:
                fallo("canIncorrecto", "El chip no acepta el CAN")
            case .ConnectionError?:
                fallo(progreso.detectado ? "dniSeparado" : "error", "Se ha perdido el chip")
            case .NFCNotSupported?:
                fallo("sinNfc", "Este iPhone no puede leer el chip")
            case .UserCanceled?:
                // Si la persona cierra la hoja, cuenta como un intento fallido: la web vuelve a buscar y, al tercero,
                // ofrece la foto del DNI.
                fallo("error", "Hoja de lectura cerrada")
            default:
                fallo("error", String(describing: error))
            }
        }
    }

    /// Lo que dice la hoja del sistema en cada momento; de paso, avisa a la web del chip encontrado y de la lectura.
    private func mensaje(_ mensaje: NFCViewDisplayMessage, progreso: Progreso, esta: Int) -> String? {
        switch mensaje {
        case .requestPresentPassport:
            return "Apoya tu DNI en la parte de arriba del iPhone, por detrás, y no lo muevas."
        case .authenticatingWithPassport:
            if !progreso.detectado {
                progreso.detectado = true
                avisar("chipDetectado", esta: esta)
            }
            return "Chip encontrado. No lo muevas."
        case .readingDataGroupProgress:
            if !progreso.leyendo {
                progreso.leyendo = true
                avisar("leyendo", esta: esta)
            }
            return "Leyendo tus datos…"
        case .activeAuthentication:
            return "Comprobando el DNI…"
        case .successfulRead:
            return "Listo."
        case .error(let error):
            if case .InvalidCAN = error { return "Ese CAN no abre el chip." }
            return "No se ha podido leer el chip."
        }
    }

    private func avisar(_ tipo: String, esta: Int) {
        DispatchQueue.main.async {
            guard esta == self.lecturaPedida else { return }
            self.enviar(["tipo": tipo])
        }
    }

    private func fallo(_ motivo: String, _ detalle: String) {
        enviar(["tipo": "lectura", "ok": false, "motivo": motivo, "detalle": detalle])
    }
}

/// Lo que ya ha pasado en una lectura (la hoja del sistema avisa varias veces de lo mismo).
private final class Progreso {
    var detectado = false
    var leyendo = false
}
