import AVFoundation
import UIKit
import Vision

/// Las dos cámaras de la app de iPhone, con Vision en el propio móvil:
/// - la de atrás, para leer el CAN: manda a la web las líneas de texto con su caja (como ML Kit en Android);
/// - la frontal, para la vídeo-identificación: manda dónde está la cara en cada fotograma y graba el vídeo.
/// La guía (qué decir y cuándo grabar) la decide la web, igual que en Android. Las imágenes no salen del iPhone y el
/// vídeo se borra al cerrar la cámara.
final class Camaras: NSObject, AVCaptureVideoDataOutputSampleBufferDelegate {
    enum Modo { case can, cara }

    private enum ErrorCamara: Error { case sinCamara }

    private let sesion = AVCaptureSession()
    private let salida = AVCaptureVideoDataOutput()
    private let cola = DispatchQueue(label: "es.hadaton.sabadelltegua.camaras")
    private let vistaPrevia: VistaPrevia
    private let enviar: ([String: Any]) -> Void

    /// Qué cámara quiere abierta la web. Solo en el hilo principal.
    private(set) var abierta: Modo?

    // Solo en `cola`.
    private var modo: Modo?
    private var ultimoAnalisis = Date.distantPast
    private var grabacion: Grabacion?
    private var videos: [URL] = []

    init(vistaPrevia: VistaPrevia, enviar: @escaping ([String: Any]) -> Void) {
        self.vistaPrevia = vistaPrevia
        self.enviar = enviar
        super.init()
        vistaPrevia.capaPrevia.session = sesion
    }

    /// En el hilo principal. Si falta el permiso, se pide; sin él, la web recibe «sinPermiso».
    func abrir(_ modo: Modo) {
        abierta = modo
        switch AVCaptureDevice.authorizationStatus(for: .video) {
        case .authorized:
            configurar(modo)
        case .notDetermined:
            AVCaptureDevice.requestAccess(for: .video) { concedido in
                DispatchQueue.main.async {
                    guard self.abierta == modo else { return }
                    if concedido { self.configurar(modo) } else { self.fallar(modo, "sinPermiso") }
                }
            }
        default:
            fallar(modo, "sinPermiso")
        }
    }

    /// En el hilo principal.
    func cerrar(_ modo: Modo) {
        guard abierta == modo else { return }
        abierta = nil
        vistaPrevia.isHidden = true
        cola.async {
            self.modo = nil
            self.grabacion?.cancelar()
            self.grabacion = nil
            if self.sesion.isRunning { self.sesion.stopRunning() }
            self.borrarVideos()
        }
    }

    /// En el hilo principal: graba con la cámara frontal durante ese tiempo; responde «videoGrabado» o «videoFallido».
    func grabar(duracionMs: Double) {
        guard abierta == .cara else {
            enviar(["tipo": "videoFallido"])
            return
        }
        cola.async {
            let url = FileManager.default.temporaryDirectory.appendingPathComponent("video-\(UUID().uuidString).mov")
            do {
                self.grabacion?.cancelar()
                self.grabacion = try Grabacion(url: url, duracionMs: duracionMs) { correcta in
                    DispatchQueue.main.async {
                        guard self.abierta == .cara else { return }
                        self.enviar(correcta
                            ? ["tipo": "videoGrabado", "referencia": url.lastPathComponent]
                            : ["tipo": "videoFallido"])
                    }
                }
                self.videos.append(url)
            } catch {
                DispatchQueue.main.async { self.enviar(["tipo": "videoFallido"]) }
            }
        }
    }

    private func fallar(_ modo: Modo, _ motivo: String) {
        abierta = nil
        enviar(["tipo": modo == .can ? "camaraFallida" : "camaraFrontalFallida", "motivo": motivo])
    }

    private func configurar(_ modo: Modo) {
        cola.async {
            do {
                try self.prepararSesion(modo)
                self.modo = modo
                if !self.sesion.isRunning { self.sesion.startRunning() }
                DispatchQueue.main.async {
                    guard self.abierta == modo else { return }
                    if modo == .cara { self.enviar(["tipo": "camaraFrontalAbierta"]) }
                }
            } catch {
                DispatchQueue.main.async {
                    guard self.abierta == modo else { return }
                    self.fallar(modo, "error")
                }
            }
        }
    }

    /// En `cola`.
    private func prepararSesion(_ modo: Modo) throws {
        sesion.beginConfiguration()
        defer { sesion.commitConfiguration() }
        sesion.inputs.forEach { sesion.removeInput($0) }
        sesion.outputs.forEach { sesion.removeOutput($0) }
        // CAN: 1280×720, como en Android (con menos, los números salen demasiado pequeños). Cara: 640×480 basta.
        sesion.sessionPreset = modo == .can ? .hd1280x720 : .vga640x480

        let posicion: AVCaptureDevice.Position = modo == .can ? .back : .front
        guard let camara = AVCaptureDevice.default(.builtInWideAngleCamera, for: .video, position: posicion) else {
            throw ErrorCamara.sinCamara
        }
        let entrada = try AVCaptureDeviceInput(device: camara)
        guard sesion.canAddInput(entrada) else { throw ErrorCamara.sinCamara }
        sesion.addInput(entrada)

        salida.alwaysDiscardsLateVideoFrames = true
        salida.videoSettings = [kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_420YpCbCr8BiPlanarFullRange]
        salida.setSampleBufferDelegate(self, queue: cola)
        guard sesion.canAddOutput(salida) else { throw ErrorCamara.sinCamara }
        sesion.addOutput(salida)

        // Imágenes ya derechas (en vertical) y sin espejo, tal como las capta el sensor: Vision trabaja con ellas tal
        // cual. La vista previa de la cámara frontal sí sale en espejo, como un selfie.
        if let conexion = salida.connection(with: .video) {
            if conexion.isVideoOrientationSupported { conexion.videoOrientation = .portrait }
            if conexion.isVideoMirroringSupported {
                conexion.automaticallyAdjustsVideoMirroring = false
                conexion.isVideoMirrored = false
            }
        }
        if modo == .can, camara.isFocusModeSupported(.continuousAutoFocus), (try? camara.lockForConfiguration()) != nil {
            camara.focusMode = .continuousAutoFocus
            camara.unlockForConfiguration()
        }
    }

    func captureOutput(_ output: AVCaptureOutput, didOutput sampleBuffer: CMSampleBuffer, from connection: AVCaptureConnection) {
        guard let modo = modo else { return }
        grabacion?.anadir(sampleBuffer)
        // Unas tres imágenes por segundo bastan para el CAN; ocho para la cara (como en la web).
        let entre: TimeInterval = modo == .can ? 0.3 : 0.125
        let ahora = Date()
        guard ahora.timeIntervalSince(ultimoAnalisis) >= entre,
              let imagen = CMSampleBufferGetImageBuffer(sampleBuffer) else { return }
        ultimoAnalisis = ahora
        let manejador = VNImageRequestHandler(cvPixelBuffer: imagen, orientation: .up, options: [:])
        switch modo {
        case .can: leerTexto(manejador)
        case .cara: buscarCara(manejador)
        }
    }

    /// Las líneas de texto con su caja en fracciones de la imagen, desde arriba a la izquierda (como en Android).
    private func leerTexto(_ manejador: VNImageRequestHandler) {
        let peticion = VNRecognizeTextRequest()
        peticion.recognitionLevel = .accurate
        peticion.usesLanguageCorrection = false
        peticion.recognitionLanguages = ["es-ES"]
        guard (try? manejador.perform([peticion])) != nil else { return }
        let lineas: [[String: Any]] = (peticion.results ?? []).compactMap { observacion in
            guard let texto = observacion.topCandidates(1).first?.string else { return nil }
            let caja = observacion.boundingBox
            // Vision mide desde abajo a la izquierda.
            return [
                "texto": texto,
                "x": Double(caja.minX), "y": Double(1 - caja.maxY),
                "ancho": Double(caja.width), "alto": Double(caja.height),
            ]
        }
        DispatchQueue.main.async {
            guard self.abierta == .can else { return }
            self.enviar(["tipo": "textoCamara", "lineas": lineas])
        }
    }

    /// El centro y el ancho de la cara más grande, en fracciones de la imagen sin espejo; null si no hay ninguna.
    private func buscarCara(_ manejador: VNImageRequestHandler) {
        let peticion = VNDetectFaceRectanglesRequest()
        guard (try? manejador.perform([peticion])) != nil else { return }
        let cara: Any
        if let mayor = (peticion.results ?? []).max(by: { $0.boundingBox.width < $1.boundingBox.width }) {
            let caja = mayor.boundingBox
            cara = ["x": Double(caja.midX), "y": Double(1 - caja.midY), "ancho": Double(caja.width)]
        } else {
            cara = NSNull()
        }
        DispatchQueue.main.async {
            guard self.abierta == .cara else { return }
            self.enviar(["tipo": "cara", "cara": cara])
        }
    }

    /// En `cola`: el vídeo solo existía para la prueba de vida de la demo.
    private func borrarVideos() {
        videos.forEach { try? FileManager.default.removeItem(at: $0) }
        videos.removeAll()
    }
}

/// Un vídeo de la cámara frontal: se graban las imágenes que llegan hasta cumplir la duración.
private final class Grabacion {
    private let escritor: AVAssetWriter
    private let duracion: CMTime
    private let alTerminar: (Bool) -> Void
    private var entrada: AVAssetWriterInput?
    private var inicio: CMTime?
    private var terminada = false

    init(url: URL, duracionMs: Double, alTerminar: @escaping (Bool) -> Void) throws {
        escritor = try AVAssetWriter(outputURL: url, fileType: .mov)
        duracion = CMTime(seconds: duracionMs / 1000, preferredTimescale: 600)
        self.alTerminar = alTerminar
    }

    /// En la cola de la cámara.
    func anadir(_ muestra: CMSampleBuffer) {
        guard !terminada, let imagen = CMSampleBufferGetImageBuffer(muestra) else { return }
        let instante = CMSampleBufferGetPresentationTimeStamp(muestra)
        if entrada == nil {
            let ajustes: [String: Any] = [
                AVVideoCodecKey: AVVideoCodecType.h264,
                AVVideoWidthKey: CVPixelBufferGetWidth(imagen),
                AVVideoHeightKey: CVPixelBufferGetHeight(imagen),
            ]
            let nueva = AVAssetWriterInput(mediaType: .video, outputSettings: ajustes)
            nueva.expectsMediaDataInRealTime = true
            guard escritor.canAdd(nueva) else { return fallar() }
            escritor.add(nueva)
            guard escritor.startWriting() else { return fallar() }
            escritor.startSession(atSourceTime: instante)
            entrada = nueva
            inicio = instante
        }
        guard let entrada = entrada, let inicio = inicio else { return }
        if CMTimeCompare(CMTimeSubtract(instante, inicio), duracion) >= 0 {
            terminada = true
            entrada.markAsFinished()
            let escritor = self.escritor
            let alTerminar = self.alTerminar
            escritor.finishWriting { alTerminar(escritor.status == .completed) }
            return
        }
        if entrada.isReadyForMoreMediaData { entrada.append(muestra) }
    }

    func cancelar() {
        guard !terminada else { return }
        terminada = true
        if escritor.status == .writing { escritor.cancelWriting() }
    }

    private func fallar() {
        terminada = true
        alTerminar(false)
    }
}

/// La vista previa de las cámaras, encima de la vista web. No recibe toques (pasan a la web) y VoiceOver no la ve: la
/// guía es la voz.
final class VistaPrevia: UIView {
    override class var layerClass: AnyClass { AVCaptureVideoPreviewLayer.self }

    var capaPrevia: AVCaptureVideoPreviewLayer {
        // swiftlint:disable:next force_cast
        layer as! AVCaptureVideoPreviewLayer
    }

    override init(frame: CGRect) {
        super.init(frame: frame)
        backgroundColor = .black
        layer.cornerRadius = 12
        clipsToBounds = true
        isUserInteractionEnabled = false
        accessibilityElementsHidden = true
        // Entera, sin recortar: se ve exactamente lo que se analiza.
        capaPrevia.videoGravity = .resizeAspect
    }

    required init?(coder: NSCoder) {
        fatalError("init(coder:) no se usa")
    }
}
