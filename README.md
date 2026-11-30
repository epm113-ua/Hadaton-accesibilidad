# Sabadell te guía

**Sabadell te guía by HDN** · Equipo Hadatón · I Hackathon de Tecnologías Accesibles e Inclusivas (Alicante, 2026) · Reto de Banco Sabadell.

## Qué es

Sabadell te guía hace accesible la identificación del alta online de Banco Sabadell para personas ciegas o con baja visión. Es una capa que se añade al alta que el banco ya tiene. Guía a la persona con voz propia, sonidos y vibraciones, de modo que no necesita ver la pantalla ni depender de un lector de pantalla.

En lugar de pedir una foto del DNI que la persona no puede encuadrar, la app:

1. **Lee el chip del DNI por NFC.** La persona acerca el DNI a la parte de atrás del móvil. La app avisa cuando encuentra el chip, pide que no lo mueva y dice los datos leídos. Para abrir el chip hace falta el CAN, el número de 6 cifras impreso en el DNI.
2. **Obtiene el CAN** con un teclado numérico grande que dice cada número, o leyéndolo con la cámara. En este caso, la voz y un pitido guían el móvil hasta que el número se ve bien («Sube un poco el móvil», «Así está bien. No muevas el móvil.»).
3. **Muestra los datos leídos** y los compara con los que la persona escribió antes en el alta.
4. **Guía la vídeo-identificación.** Con la cámara frontal, la app detecta la cara y dice cómo mover el móvil («Mueve el móvil a tu derecha», «Acerca el móvil a tu cara»). Cuando la cara está bien colocada, graba sola 5 segundos.

En todo momento hay un botón de **Ayuda humana**. Si la persona no avanza, la ayuda aumenta poco a poco y no hay límite de tiempo.

### Cómo se maneja

- **Sin lector de pantalla:** un toque dice lo que hay bajo el dedo y otro toque sobre lo mismo lo pulsa. También vale tocar dos veces rápido en cualquier sitio. Deslizar a la derecha o a la izquierda pasa a lo siguiente o a lo anterior.
- **Con TalkBack:** los toques los gestiona TalkBack. La voz de la app dice los avisos y la guía, y se calla al tocar la pantalla para que no se pisen.
- **Sonidos:** cada aviso tiene su sonido (atención, buscando, cerca, quieto, hecho, error). Un pitido de guía va más rápido cuanto más cerca está la posición buena.
- **Vibraciones:** cada señal tiene su patrón. Con el DNI apoyado no vibra, para no moverlo.

### Privacidad

- La app **no pide permiso de Internet**: los datos del DNI, las imágenes y el vídeo no salen del móvil. La compilación en GitHub lo comprueba cada vez.
- El texto de la cámara y la detección de la cara se procesan en el propio móvil (ML Kit y MediaPipe, sin conexión).
- La app solo dice «DNI verificado» si comprueba la firma del chip hasta un certificado raíz de España (CSCA). Si no, dice «DNI leído».

## Instalación (Android)

Requisitos: un móvil Android 8.0 o posterior con NFC.

1. Descarga `SabadellTeGuia.apk` de la última versión publicada en **Releases** del repositorio.
2. Abre el archivo en el móvil. Si lo envías por WhatsApp, mándalo **como documento** (clip → Documento).
3. Acepta «Instalar apps desconocidas» cuando el móvil lo pida. Play Protect puede avisar de que es una app desconocida porque es un prototipo sin publicar en Google Play.
4. Activa el NFC del móvil y abre «Sabadell te guía».

Las versiones nuevas se instalan encima de las anteriores. Si tienes la versión antigua, «HDN ID Accesible», desinstálala.

## Compilar desde el código

Hacen falta Node.js 20 o posterior y Android Studio (Koala o posterior).

```bash
cd web
npm ci
npm test            # tests
npm run typecheck   # tipos
npm run build       # genera web/dist, que la app copia dentro de sí
```

Después abre la carpeta `android/` en Android Studio, conecta un Android con NFC y pulsa Run.

Cada cambio en `main` compila el APK en GitHub Actions (`.github/workflows/apk.yml`) y lo publica en Releases. Va firmado con una clave de prueba del prototipo (`android/app/firma-prototipo.jks`), que no sirve fuera de la demo.

### Certificados para «DNI verificado»

Pon los certificados CSCA de España en `android/app/src/main/assets/csca/`. El `LEEME.md` de esa carpeta explica de dónde sacarlos. Sin ellos, la lectura funciona igual y la app dice «DNI leído».

## Probar la demo en el navegador

```bash
cd web
npm run build
python3 -m http.server 8765 --bind 127.0.0.1
```

Abre http://localhost:8765/demo/?voz con el ancho de un móvil. En el navegador, el chip y la cámara del CAN son simulados, con datos de ejemplo (CAN 123456). La vídeo-identificación usa la cámara real.

Opciones que se añaden a la dirección:

| Opción | Qué hace |
|---|---|
| `?voz` | Activa la voz y los sonidos de la app en el navegador. En la app están siempre activos; `?voz=no` los quita. |
| `?fallos=dniSeparado,error,error` | El chip simulado falla en ese orden. También admite `canIncorrecto`. |
| `?nfc=apagado` / `?nfc=sinNfc` | Simula el NFC apagado o un móvil sin NFC. |
| `?firma=no` | El chip se lee sin comprobar la firma («DNI leído»). |
| `?paso2=distinto` / `?paso2=no` | Los datos del alta no coinciden con el chip, o no se comparan. |
| `?video=simulado` | El vídeo no usa la cámara. |
| `?directo` | Usa el CAN guardado en el móvil y tapa el número del DNI y las fechas. Sirve para proyectar la demo. |
| `?tapar` | Solo tapa esos datos. |

## Estructura

| Ruta | Contenido |
|---|---|
| `web/src/` | El módulo de la identificación: lógica de estados, pantallas, guía del CAN y de la cara, voz, sonidos y guía táctil. |
| `web/demo/` | Las páginas de la demo: réplica del alta, recorrido completo, lectura del chip y vídeo-identificación guiada. |
| `web/test/` | Tests de la API pública con piezas simuladas. |
| `android/` | App Android: vista web con un puente nativo para leer el chip (jMRTD, PACE con CAN), comprobar la firma, la cámara del CAN (CameraX y ML Kit), la voz (TextToSpeech) y la vibración. |
| `.github/workflows/apk.yml` | Compila y publica el APK. |

## Aviso

Es un prototipo para un hackathon y no es una aplicación de Banco Sabadell. La réplica del alta lleva la marca «Prototipo HDN», usa datos de ejemplo y nunca pide la clave personal real.
