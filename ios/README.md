# App de iPhone de Sabadell te guía

La misma web que en Android (`web/`), dentro de una app nativa de iPhone con un puente para lo que la web no puede hacer. La página ve el mismo `window.HdnPuente` que en Android (contrato en `web/src/nativo.ts`), así que las pantallas, la voz, los sonidos, el teclado grande y las guías del CAN y de la cara son las mismas.

| Pieza | Android | iPhone |
|---|---|---|
| Páginas | Vista web, `https://appassets.androidplatform.net/assets/…` | WKWebView, `app://local/web/…` (`EsquemaApp.swift`) |
| Puente | `addJavascriptInterface` | `web/dist/puente-ios.js`, que la app inyecta antes de cada página y manda cada llamada con un mensaje (`VistaPrincipal.swift`) |
| Chip del DNI | jMRTD, PACE con CAN | Core NFC con [NFCPassportReader](https://github.com/AndyQ/NFCPassportReader), PACE con CAN (`LectorDni.swift`) |
| CAN con la cámara | CameraX y ML Kit | AVFoundation y Vision, con vista previa (`Camaras.swift`) |
| Vídeo-identificación | La web (getUserMedia y MediaPipe) | Cámara frontal nativa con Vision y grabación (`Camaras.swift`) |
| Voz propia | TextToSpeech | AVSpeechSynthesizer; con VoiceOver, anuncios de VoiceOver (`Voz.swift`) |
| Vibración | Vibrador | Core Haptics (`Vibracion.swift`) |
| Lector de pantalla | TalkBack: los toques son suyos y la voz se calla al tocar | VoiceOver: los toques son suyos y la voz de la app habla a través de VoiceOver, sin pisarse |

Diferencias que se notan en el iPhone:

- **La lectura del chip** la enseña el sistema en su propia hoja («Listo para escanear»), que VoiceOver lee. La antena está arriba, por detrás, junto a la cámara. La hoja dura como mucho un minuto; si se acaba, la app abre otra. Si la persona la cierra, cuenta como un intento fallido y se vuelve a buscar; al tercero se ofrece la foto del DNI.
- **El NFC no se apaga** en iPhone: la pantalla «Activa el NFC» no sale. Del iPhone 7 en adelante todos pueden leer el chip.
- **«DNI verificado»** solo si en `SabadellTeGuia/csca/masterList.pem` están los CSCA de España (ver `csca/LEEME.md`). Sin ellos, «DNI leído».
- La app no tiene ningún acceso a Internet que usar: las páginas van dentro y nada sale del iPhone. El vídeo se graba en el iPhone y se borra al cerrar la cámara.

## Cómo se compila

GitHub lo compila en cada cambio (`.github/workflows/apk.yml`, en un Mac de GitHub) y publica `SabadellTeGuia-iPhone.ipa` en Releases, junto al APK. **Ese IPA no está firmado**: un iPhone no lo instala hasta que alguien lo firma con una cuenta de Apple.

Para compilarla y ponerla en un iPhone hace falta un Mac con Xcode:

```bash
cd web && npm ci && npm run build && cd ..
sh ios/preparar-web.sh          # copia la web en ios/SabadellTeGuia/web
brew install xcodegen
cd ios && xcodegen generate     # crea SabadellTeGuia.xcodeproj
open SabadellTeGuia.xcodeproj
```

En Xcode:

1. Proyecto → *Signing & Capabilities* → elige tu cuenta en *Team*. Si el identificador `es.hadaton.sabadelltegua` está cogido, cámbialo por otro (por ejemplo, con tu nombre al final).
2. Comprueba que está la capacidad *Near Field Communication Tag Reading*. Si tu cuenta gratuita no la permite, hace falta la cuenta de pago del Apple Developer Program.
3. Conecta el iPhone por cable, activa en él *Ajustes → Privacidad y seguridad → Modo de desarrollador* y pulsa Run.
4. La primera vez, en el iPhone: *Ajustes → General → VPN y gestión de dispositivos* → confía en tu cuenta.

Con una cuenta gratuita, la app deja de abrirse a los 7 días y hay que volver a instalarla desde Xcode. Para repartirla al equipo sin cables está TestFlight, que pide la cuenta de pago.

Para depurar la web dentro de la app: en el Mac, Safari → Desarrollo → el iPhone → la página.

## Qué está probado y qué no

- La parte web (puente de iPhone, vídeo-identificación nativa por el puente, hueco de la cámara) tiene tests (`web/test/ios.test.ts`).
- La app de iPhone compila en GitHub. **No se ha probado en un iPhone**: hay que comprobar la lectura del chip con un DNI de verdad, que la vista previa caiga en su hueco, la dirección de las indicaciones de la cara (derecha/izquierda) y la lectura del CAN con Vision.
