import Foundation
import UniformTypeIdentifiers
import WebKit

/// Sirve las páginas que van dentro de la app (la carpeta «web» del paquete) como app://local/web/…, sin Internet.
/// Solo sirve archivos de esa carpeta.
final class EsquemaApp: NSObject, WKURLSchemeHandler {
    private let raiz = Bundle.main.resourceURL!.standardizedFileURL

    private static let tipos: [String: String] = [
        "html": "text/html; charset=utf-8",
        "js": "text/javascript; charset=utf-8",
        "mjs": "text/javascript; charset=utf-8",
        "css": "text/css; charset=utf-8",
        "json": "application/json",
        "wasm": "application/wasm",
        "svg": "image/svg+xml",
        "png": "image/png",
    ]

    func webView(_ webView: WKWebView, start tarea: WKURLSchemeTask) {
        guard let url = tarea.request.url else { return }
        let ruta = String(url.path.drop(while: { $0 == "/" }))
        let archivo = raiz.appendingPathComponent(ruta).standardizedFileURL
        guard archivo.path.hasPrefix(raiz.appendingPathComponent("web").path + "/"),
              let datos = try? Data(contentsOf: archivo) else {
            tarea.didFailWithError(URLError(.fileDoesNotExist))
            return
        }
        let extension_ = archivo.pathExtension.lowercased()
        let tipo = Self.tipos[extension_]
            ?? UTType(filenameExtension: extension_)?.preferredMIMEType
            ?? "application/octet-stream"
        let respuesta = HTTPURLResponse(
            url: url, statusCode: 200, httpVersion: "HTTP/1.1",
            headerFields: ["Content-Type": tipo, "Content-Length": String(datos.count), "Cache-Control": "no-cache"])!
        tarea.didReceive(respuesta)
        tarea.didReceive(datos)
        tarea.didFinish()
    }

    func webView(_ webView: WKWebView, stop tarea: WKURLSchemeTask) {}
}
