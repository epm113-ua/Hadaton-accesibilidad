# Sabadell te guía

**Sabadell te guía by HDN** · Equipo Hadatón · I Hackathon de Tecnologías Accesibles e Inclusivas (Alicante, 2026) · Reto de Banco Sabadell.

Sabadell te guía es la **Contratación asistida**: una capa que se incluye en el alta que Sabadell ya tiene y hace accesible la identificación para personas con discapacidad visual, con su propia voz, sonidos y vibraciones. En lugar de fotografiar el DNI, la persona lo acerca al móvil y se lee su chip; el CAN se escribe o lo lee la cámara, y la vídeo-identificación se guía con voz, sonidos y vibraciones.

Perfiles: persona ciega (con la voz de la app, con o sin TalkBack o VoiceOver) y persona con baja visión.

Funciona en **Android** (`android/`) y, en la rama `SabadellTeGuía_IOS`, también en **iPhone** (`ios/`): las dos apps llevan la misma web dentro y cambian solo la capa nativa (chip, cámaras, voz y vibración).

## Instalar la app sin Android Studio

Cada cambio en `main` compila la app en GitHub y la publica en **Releases** del repositorio como `SabadellTeGuia.apk` (las ramas publican versiones de prueba, marcadas como «Pre-release»).

1. Descarga `SabadellTeGuia.apk` de la última versión de Releases (hay que entrar con una cuenta con acceso al repositorio).
2. Compártelo por WhatsApp **como documento** (clip → Documento), no como foto ni como enlace.
3. En el móvil Android que lo recibe, abre el archivo desde WhatsApp y acepta «Instalar apps desconocidas» para WhatsApp (o para Mis archivos) cuando el móvil lo pida. Play Protect puede avisar de que es una app desconocida: es un prototipo sin publicar en Google Play.
4. Si ya tenías la versión antigua, «HDN ID Accesible», desinstálala: la nueva se llama «Sabadell te guía» y se instala aparte.

**iPhone:** Releases también trae `SabadellTeGuia-iPhone.ipa`, pero sin firmar: un iPhone no instala apps por WhatsApp ni sin firma. Para ponerla en un iPhone hace falta un Mac con Xcode y una cuenta de Apple (ver `ios/README.md`).

La app no pide permiso de Internet (GitHub lo comprueba en cada compilación) y los datos del DNI no salen del móvil. Va firmada con una clave de prueba del prototipo (`android/app/firma-prototipo.jks`, sin valor fuera de la demo), así que las versiones nuevas se instalan encima de las anteriores.

Entrega: lunes 30/11, a la 1 y poco más.

## Qué hay aquí

| Ruta | Contenido |
|---|---|
| `CONTEXT.md` | Glosario del equipo. Usad estos términos en código, tickets y presentación. |
| `docs/especificacion-identificacion.md` | Especificación de la identificación: historias de usuario, API, diseño idéntico al alta, pruebas y alcance. |
| `docs/decisiones-del-diseno.md` | Registro de decisiones y hechos comprobados. |
| `docs/ensayo-del-directo.md` | Cómo preparar el móvil, proyectarlo con scrcpy, grabar el clip de respaldo y ensayar el directo. |
| `.scratch/sabadell-te-guia/issues/` | Los 13 tickets, numerados por dependencias, con responsable y criterios de aceptación. |
| `web/` | Sabadell te guía: el módulo web (API, lógica, pantallas), sus tests y la demo (`web/src/demo/`, `web/demo/`). |
| `android/` | La app de la demo: la misma web con la lectura real del chip, la cámara del CAN con vista previa (ML Kit), la voz de Android y la vibración nativa. |
| `ios/` | La app de iPhone: la misma web con la lectura del chip por Core NFC, las cámaras con Vision, la voz de iOS y los hápticos. |
| `.github/workflows/apk.yml` | Compila las apps en GitHub y publica el APK y el IPA en Releases. |
| `prototipos/prototipo-estados-identificacion.html` | Prototipo anterior de la lógica de estados, con recorridos y señales hápticas. Su panel braille era del perfil sordociego, ya descartado; la lógica vigente está en `web/`. |
| `scripts/` | Comprobación del prototipo (`node scripts/comprobar_prototipo.js prototipos/prototipo-estados-identificacion.html`) y capturas con Playwright. |

## Cómo probar la demo

```bash
cd web
npm install
npm test           # tests por la API pública, con piezas simuladas
npm run typecheck
npm run build      # genera dist/, que carga la demo
python3 -m http.server 8765 --bind 127.0.0.1   # solo en tu ordenador, nunca abierta a la red
```

Abre http://localhost:8765/demo/ con el ancho de un móvil. Para verla en el móvil Android conectado por USB, sin exponerla a la wifi: `adb reverse tcp:8765 tcp:8765` y abre la misma dirección en el Chrome del móvil.

El recorrido completo (ticket 12) va de la réplica del paso 3/6 a «Hemos recibido tu identificación»: CAN escrito o leído con la cámara, lectura del chip, datos y vídeo guiado. El vídeo usa la cámara frontal de verdad (el navegador pide permiso), detecta la cara en el propio móvil (MediaPipe, sin Internet) y graba 5 segundos que no salen del móvil. La vídeo-identificación guiada también está sola en http://localhost:8765/demo/cara.html.

En el navegador, el chip y la cámara del CAN son simulados (datos de ejemplo de «Lucía Martín Pérez», CAN 123456). Dentro de la app Android (`android/`), el mismo recorrido lee el chip de verdad y el CAN con ML Kit, con la vista previa de la cámara. En pantalla aparece también cada vibración, con su nombre y su ritmo.

### Voz de la app y sonidos

En la app, Sabadell te guía habla con su propia voz (la de Android): dice cada pantalla al llegar, cada aviso y cada indicación de la guía al momento, sin esperar a TalkBack. Cada aviso suena, y al buscar el chip, el CAN o la cara suena un **pitido de guía** que va más rápido cuanto más cerca está la posición buena (con el DNI apoyado, un tic por segundo: no vibra para no moverlo).

- **Sin TalkBack:** se toca para oír y se toca otra vez para pulsar (o dos toques rápidos en cualquier sitio pulsan lo último que se oyó). Deslizar a la derecha o a la izquierda pasa de una cosa a otra. El CAN se escribe con un teclado de números grande que dice cada número.
- **Con TalkBack:** los toques son de TalkBack; la voz de la app dice los avisos y la guía, y se calla en cuanto se toca la pantalla para que no se pisen.

En el navegador la voz y los sonidos están con `?voz`. En la app, `?voz=no` los quita y vuelve a avisar por TalkBack.

Para ensayar los avisos en el navegador, añade a la dirección:

- `?fallos=dniSeparado,error,error`: el chip simulado falla en ese orden (tres fallos llevan a «No hemos podido leer el chip»; también vale `canIncorrecto`);
- `?nfc=apagado` o `?nfc=sinNfc`: el NFC simulado está apagado («Abrir ajustes» lo activa) o no existe;
- `?firma=no`: el chip se lee sin la firma comprobada («DNI leído»);
- `?vibracion=completa`: al detectar el chip vibra «quieto» 1,2 s en vez de un toque corto.
- `?paso2=distinto` o `?paso2=no`: el paso 2 simulado tiene otro segundo apellido («No coincide con lo que escribiste: Segundo apellido.») o no se pasa (no se compara).
- `?video=simulado`: el vídeo no usa la cámara; una cara simulada acaba bien colocada.
- `?directo`: el directo (ver `docs/ensayo-del-directo.md`). Usa el CAN guardado en el móvil (en el navegador, 123456), así que «Empezar» va directo a «Acerca tu DNI al móvil», y tapa el número del DNI y las fechas en «¿Son correctos tus datos?».
- `?tapar`: solo tapa esos datos, para grabar el vídeo con un DNI de verdad.
- `?voz`: la voz propia y los sonidos de la app también en el navegador (en la app están siempre; `?voz=no` los quita).

La lógica de la página está en `web/src/demo/recorrido.ts`, con sus tests en `web/test/demo.test.ts`.

El botón flotante de ayuda pide la Ayuda humana sin perder la pantalla (en el prototipo no se llama a nadie). Si la app se va a segundo plano, el recorrido se pausa y, al volver, sigue donde estaba con un recordatorio.

## Reparto

| Persona | Tickets, en orden |
|---|---|
| Informático A | 01 → 09 → 12 |
| Informático B | 02 → 07 |
| Informático C | 03 → 08 |
| Financiero 1 | 04 → 06 → 11 |
| Financiero 2 | 05 → 10 → 13 |

El vídeo se graba el domingo por la noche.

## Reglas para la demo

- La réplica del alta funciona solo dentro de la app de la demo (o en local), nunca publicada en una web, con la marca «Prototipo HDN». Nunca pide la clave personal real.
- Los datos de la réplica son de ejemplo. La única excepción es el DNI que se lee con la app: sus datos se ven en el móvil y no salen de él (la app no tiene permiso de Internet, y la página no los guarda ni los escribe en la consola).
- No se suben al repositorio capturas con datos personales ni los documentos del banco.
- Sin comprobar la firma del chip, el móvil dice «DNI leído», nunca «DNI verificado».
