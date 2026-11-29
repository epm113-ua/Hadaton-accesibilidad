import AVFoundation
import UIKit
import WebKit

/// La app de Sabadell te guía en iPhone: las mismas páginas que en Android, en una vista web, con un puente nativo para
/// lo que la web no puede hacer: leer el chip del DNI, hablar, vibrar y las cámaras (con Vision).
///
/// La página ve el puente como window.HdnPuente, con el mismo contrato que en Android (web/src/nativo.ts). En iPhone lo
/// construye web/dist/puente-ios.js, que se inyecta antes de cada página y manda cada llamada aquí con un mensaje
/// («hdn»). Las respuestas van a la página con window.hdnNativo.recibir('<json>'), igual que en Android.
final class VistaPrincipal: UIViewController, WKNavigationDelegate, WKScriptMessageHandler {
    static let esquema = "app"
    static let paginaInicial = URL(string: "app://local/web/demo/index.html")!

    private var web: WKWebView!
    private let vistaPrevia = VistaPrevia()
    private let voz = Voz()
    private let vibracion = Vibracion()
    private let preferencias = UserDefaults.standard
    private lazy var lector = LectorDni { [weak self] evento in self?.enviar(evento) }
    private lazy var camaras = Camaras { [weak self] evento in self?.enviar(evento) }

    override var preferredStatusBarStyle: UIStatusBarStyle { .darkContent }

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = .white
        prepararAudio()

        let configuracion = WKWebViewConfiguration()
        configuracion.setURLSchemeHandler(EsquemaApp(), forURLScheme: Self.esquema)
        configuracion.allowsInlineMediaPlayback = true
        // Los sonidos de la app suenan desde el principio, sin esperar a un toque.
        configuracion.mediaTypesRequiringUserActionForPlayback = []
        configuracion.userContentController.add(MensajeroDebil(self), name: "hdn")

        web = WKWebView(frame: .zero, configuration: configuracion)
        web.navigationDelegate = self
        web.scrollView.contentInsetAdjustmentBehavior = .never
        web.translatesAutoresizingMaskIntoConstraints = false
        if #available(iOS 16.4, *) {
            // Se puede depurar desde Safari en un Mac (Desarrollo → este iPhone).
            web.isInspectable = true
        }
        view.addSubview(web)
        NSLayoutConstraint.activate([
            web.topAnchor.constraint(equalTo: view.safeAreaLayoutGuide.topAnchor),
            web.bottomAnchor.constraint(equalTo: view.safeAreaLayoutGuide.bottomAnchor),
            web.leadingAnchor.constraint(equalTo: view.leadingAnchor),
            web.trailingAnchor.constraint(equalTo: view.trailingAnchor),
        ])
        // La vista previa de las cámaras va encima de la web, en el hueco que deja la página (colocarVistaCamara).
        vistaPrevia.isHidden = true
        vistaPrevia.capaPrevia.session = camaras.sesion
        view.addSubview(vistaPrevia)

        NotificationCenter.default.addObserver(
            self, selector: #selector(cambioDeVoiceOver),
            name: UIAccessibility.voiceOverStatusDidChangeNotification, object: nil)

        prepararScripts()
        web.load(URLRequest(url: Self.paginaInicial))
    }

    // MARK: - Puente con la web

    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        // Solo las páginas de la propia app pueden usar el puente.
        guard message.frameInfo.isMainFrame,
              message.frameInfo.securityOrigin.protocol == Self.esquema,
              let cuerpo = message.body as? [String: Any],
              let metodo = cuerpo["metodo"] as? String else { return }
        let args = cuerpo["args"] as? [Any] ?? []
        let texto = { (i: Int) -> String in args.indices.contains(i) ? (args[i] as? String ?? "") : "" }

        switch metodo {
        case "leerChip": lector.leer(can: texto(0))
        case "cancelarLectura": lector.cancelar()
        case "vibrar": vibracion.vibrar(patronJson: texto(0))
        case "guardarCan":
            // El CAN se guarda solo en este iPhone.
            let can = texto(0)
            if can.range(of: "^[0-9]{6}$", options: .regularExpression) != nil { preferencias.set(can, forKey: "can") }
        case "abrirAjustesNfc":
            // En iPhone el NFC no se apaga: se abren los ajustes de la app.
            if let ajustes = URL(string: UIApplication.openSettingsURLString) { UIApplication.shared.open(ajustes) }
        case "abrirCamaraCan": camaras.abrir(.can)
        case "cerrarCamaraCan":
            camaras.cerrar(.can)
            vistaPrevia.isHidden = true
        case "colocarVistaCamara": colocarVistaPrevia(json: texto(0))
        case "hablar":
            let interrumpir = args.count > 1 ? (args[1] as? Bool ?? true) : true
            voz.hablar(texto(0), interrumpir: interrumpir)
        case "callar": voz.callar()
        case "abrirCamaraFrontal": camaras.abrir(.cara)
        case "cerrarCamaraFrontal":
            camaras.cerrar(.cara)
            vistaPrevia.isHidden = true
        case "grabarVideo": camaras.grabar(duracionMs: (args.first as? NSNumber)?.doubleValue ?? 5000)
        default: break
        }
    }

    /// Lo que la web pregunta y necesita al momento: el puente de la página lo guarda y la app lo pone al día.
    private func estadoParaLaWeb() -> [String: Any] {
        [
            "nfc": LectorDni.disponible ? "activado" : "sinNfc",
            "can": preferencias.string(forKey: "can") ?? "",
            "lectorDePantalla": UIAccessibility.isVoiceOverRunning,
        ]
    }

    /// Antes de cada página: el estado actual y el puente (web/dist/puente-ios.js).
    private func prepararScripts() {
        let controlador = web.configuration.userContentController
        controlador.removeAllUserScripts()
        let estado = Self.json(estadoParaLaWeb()) ?? "{}"
        controlador.addUserScript(WKUserScript(
            source: "window.__hdnEstadoInicial = \(estado);", injectionTime: .atDocumentStart, forMainFrameOnly: true))
        if let url = Bundle.main.url(forResource: "puente-ios", withExtension: "js", subdirectory: "web/dist"),
           let puente = try? String(contentsOf: url, encoding: .utf8) {
            controlador.addUserScript(WKUserScript(source: puente, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        }
    }

    private func enviar(_ evento: [String: Any]) {
        guard let json = Self.json(evento), let literal = Self.literal(json) else { return }
        ejecutar("window.hdnNativo && window.hdnNativo.recibir(\(literal))")
    }

    private func actualizarEstado(_ cambios: [String: Any]) {
        guard let json = Self.json(cambios) else { return }
        ejecutar("window.hdnIos && window.hdnIos.estado(\(json))")
    }

    private func ejecutar(_ codigo: String) {
        let hacer = { [weak self] in self?.web.evaluateJavaScript(codigo, completionHandler: nil) }
        if Thread.isMainThread { hacer() } else { DispatchQueue.main.async { hacer() } }
    }

    @objc private func cambioDeVoiceOver() {
        let activo = UIAccessibility.isVoiceOverRunning
        actualizarEstado(["lectorDePantalla": activo])
        enviar(["tipo": "lectorDePantalla", "activo": activo])
    }

    // MARK: - Vista previa de las cámaras

    /// Pone la vista previa encima del hueco que deja la página ({"x","y","ancho","alto","anchoVentana"}, en píxeles de
    /// la página). Con «», la oculta.
    private func colocarVistaPrevia(json: String) {
        guard camaras.abierta != nil,
              let datos = json.data(using: .utf8),
              let hueco = (try? JSONSerialization.jsonObject(with: datos)) as? [String: Any],
              let anchoVentana = (hueco["anchoVentana"] as? NSNumber)?.doubleValue, anchoVentana > 0 else {
            vistaPrevia.isHidden = true
            return
        }
        let valor = { (clave: String) -> CGFloat in CGFloat((hueco[clave] as? NSNumber)?.doubleValue ?? 0) }
        let escala = web.bounds.width / CGFloat(anchoVentana)
        let origen = web.frame.origin
        vistaPrevia.frame = CGRect(
            x: origen.x + valor("x") * escala, y: origen.y + valor("y") * escala,
            width: valor("ancho") * escala, height: valor("alto") * escala)
        vistaPrevia.isHidden = false
    }

    // MARK: - Navegación

    func webView(_ webView: WKWebView, decidePolicyFor navigationAction: WKNavigationAction) async -> WKNavigationActionPolicy {
        // La vista no sale de las páginas de la app.
        guard navigationAction.request.url?.scheme == Self.esquema else { return .cancel }
        // El estado de ahora (por ejemplo, el CAN recién guardado) para la página que va a cargar.
        if navigationAction.targetFrame?.isMainFrame ?? true { prepararScripts() }
        return .allow
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        actualizarEstado(estadoParaLaWeb())
    }

    // MARK: - Audio

    /// La voz y los sonidos suenan aunque el iPhone esté en silencio, y bajan la música de otras apps mientras tanto.
    private func prepararAudio() {
        let sesion = AVAudioSession.sharedInstance()
        try? sesion.setCategory(.playback, mode: .default, options: [.duckOthers])
        try? sesion.setActive(true)
    }

    // MARK: - JSON

    private static func json(_ objeto: [String: Any]) -> String? {
        guard let datos = try? JSONSerialization.data(withJSONObject: objeto) else { return nil }
        return String(data: datos, encoding: .utf8)
    }

    /// El texto como literal de JavaScript (entre comillas y escapado).
    private static func literal(_ texto: String) -> String? {
        guard let datos = try? JSONEncoder().encode(texto) else { return nil }
        return String(data: datos, encoding: .utf8)
    }
}

/// WKUserContentController retiene a quien recibe los mensajes: este intermediario evita que la vista no se libere nunca.
private final class MensajeroDebil: NSObject, WKScriptMessageHandler {
    private weak var destino: WKScriptMessageHandler?

    init(_ destino: WKScriptMessageHandler) {
        self.destino = destino
    }

    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        destino?.userContentController(userContentController, didReceive: message)
    }
}
