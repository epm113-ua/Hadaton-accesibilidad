import UIKit

/// Sabadell te guía en iPhone: una sola pantalla, la vista web con el recorrido (VistaPrincipal).
@main
final class AppDelegate: UIResponder, UIApplicationDelegate {
    var window: UIWindow?

    func application(
        _ application: UIApplication,
        didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil
    ) -> Bool {
        let ventana = UIWindow(frame: UIScreen.main.bounds)
        ventana.rootViewController = VistaPrincipal()
        ventana.makeKeyAndVisible()
        window = ventana
        return true
    }
}
