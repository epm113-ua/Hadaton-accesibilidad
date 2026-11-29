# App Android de Sabadell te guía (tickets 02, 03, 07, 08 y 12)

Una vista web con las páginas de Sabadell te guía y un puente nativo (`window.HdnPuente`) para lo que la web no puede hacer:

- leer el chip del DNI (PACE con CAN, jMRTD);
- comprobar la firma del Estado sobre los datos;
- vibrar en cualquier móvil;
- hablar con la voz propia de la app (TextToSpeech de Android, en español), al momento y sin esperar a TalkBack;
- enseñar la vista previa de la cámara del CAN (CameraX) en el hueco que deja la página.

La cámara frontal de la vídeo-identificación guiada la usa la propia web, también dentro del recorrido completo; la app solo le da el permiso, y únicamente a sus páginas.

**Para instalarla sin compilar:** el APK de cada versión está en Releases del repositorio (ver el README principal). GitHub lo compila con `.github/workflows/apk.yml`, comprueba que no pide permiso de Internet y lo firma con la clave de prueba del prototipo (`app/firma-prototipo.jks`), la misma que usa Android Studio, así que una versión se instala encima de otra. El paquete es `es.hadaton.sabadelltegua`: la versión antigua («HDN ID Accesible», `es.hadaton.hdnid`) se instala aparte y conviene desinstalarla.

La app no pide permiso de Internet: ni los datos del DNI ni el vídeo salen del móvil. ML Kit trae una biblioteca de estadísticas que añade ese permiso; el manifiesto lo quita (compruébalo en el manifiesto final: *Build → Analyze APK*).

## Compilar y abrir

1. Compila la web, que la app copia dentro de sí al compilar:
   ```bash
   cd web && npm ci && npm run build
   ```
2. Abre la carpeta `android/` en Android Studio (Koala o posterior; usa Gradle 8.7 y AGP 8.5).
3. Conecta un Android con NFC (8.0 o posterior) y pulsa Run.

La app abre el recorrido completo (`web/demo/index.html`) con la Lectura del chip real. Para abrir otras páginas:

```bash
# Página mínima de lectura (ticket 02)
adb shell am start -n es.hadaton.sabadelltegua/.MainActivity --es pagina https://appassets.androidplatform.net/assets/web/demo/lectura.html
# Vídeo-identificación guiada (ticket 03)
adb shell am start -n es.hadaton.sabadelltegua/.MainActivity --es pagina https://appassets.androidplatform.net/assets/web/demo/cara.html
# Recorrido del directo, con el CAN guardado y los datos tapados (ticket 12)
adb shell am start -n es.hadaton.sabadelltegua/.MainActivity --es pagina "https://appassets.androidplatform.net/assets/web/demo/index.html?directo"
```

## Probar la lectura (criterio del ticket 02)

1. Activa el NFC del móvil y, para probarlo como una persona ciega, TalkBack.
2. Escribe el CAN del DNI del escenario y pulsa «Leer el DNI». El CAN se queda guardado en el móvil.
3. Quita la funda y apoya el DNI en la parte de atrás del móvil, donde está la antena NFC: suele estar en el centro o cerca de la cámara.
4. Al detectar el chip, el móvil da un toque corto y dice «Chip encontrado. No lo muevas.». Al terminar, vibra dos veces y dice «DNI verificado: …» o «DNI leído: …».
5. La página cuenta las lecturas seguidas sin fallo y cuánto tarda cada una. Hacen falta **diez seguidas** para hacerla en directo.

## ¿Vibrar mientras se lee corta la lectura? (ticket 07)

Por defecto, al detectar el chip el móvil solo da **un toque corto** (y dos vibraciones al terminar), para que la vibración no mueva el DNI. Hay que comprobar si la vibración larga de «quieto» (1,2 s) corta la lectura:

1. En `lectura.html`, haz diez lecturas seguidas tal cual (toques).
2. Abre `lectura.html?vibracion=completa` y haz otras diez:
   ```bash
   adb shell am start -n es.hadaton.sabadelltegua/.MainActivity --es pagina "https://appassets.androidplatform.net/assets/web/demo/lectura.html?vibracion=completa"
   ```
3. Si con la vibración completa hay fallos («Se ha separado») que con toques no hay, se queda con toques. Si no hay diferencia, se puede usar la completa en el recorrido abriendo `index.html?vibracion=completa`.

Apunta el resultado en `docs/decisiones-del-diseno.md` (la propuesta pendiente del 28/11).

## Probar el recorrido completo con el chip real (criterio del ticket 07)

1. Activa TalkBack. Abre la app: sale la réplica del paso 3/6. Pulsa «Leer», «Verificar identidad» y «Empezar».
2. Escribe el CAN y pulsa «Continuar». Apoya el DNI: «Chip encontrado. No lo muevas.» y, al terminar, «¿Son correctos tus datos?» con tus datos reales. «DNI verificado» solo sale si la firma se ha comprobado.
3. Separa el DNI a mitad de lectura: dice «Se ha separado el DNI. Vuelve a apoyarlo detrás del móvil.» y vuelve a buscarlo sin cambiar de pantalla.
4. Con tres fallos de lectura sale «No hemos podido leer el chip»; «Hacer una foto del DNI» lleva a «Consejos para que tu foto salga perfecta».
5. Un CAN equivocado vuelve a «Escribe el CAN de tu DNI» con el aviso y no cuenta como fallo de lectura.
6. Apaga el NFC antes de «Continuar»: sale «Activa el NFC de tu móvil». «Abrir ajustes» abre los ajustes del NFC; actívalo, vuelve y pulsa «Ya lo he activado».

## Probar el CAN con la cámara (criterio del ticket 08)

La cámara de atrás se abre con su vista previa, centrada y ajustada a la pantalla, y ML Kit reconoce el texto en el propio móvil (el modelo va dentro de la app: no necesita Internet). La vista previa la pinta la app encima del hueco que deja la página (la página le dice dónde está cada vez que cambia) y tiene la misma proporción que la imagen que se analiza: se ve exactamente lo que lee ML Kit. A la web solo llegan las líneas de texto con su posición; la imagen ni se guarda ni se envía.

1. En «Escribe el CAN de tu DNI», pulsa «No sé mi CAN» y luego «Abrir la cámara» (la primera vez pide el permiso).
2. Pon el DNI en la mesa, con la foto hacia arriba, y el móvil encima, en vertical. La voz guía: «No veo el DNI…», «Esa es la parte de atrás…», «Sube un poco el móvil…», «Baja un poco el móvil», «Así está bien. No muevas el móvil.».
3. Cuando dos imágenes seguidas dan el mismo número de 6 cifras de abajo a la derecha, vuelve a «Escribe el CAN de tu DNI» con las casillas rellenas y dice «Tu código CAN es el siguiente: 1, 2, 3, 4, 5, 6.».
4. Hazlo con **tres DNI distintos del equipo** y apunta cuánto tarda y si se equivoca en algún dígito.

Si se queda en «Así está bien» sin leer el CAN, prueba con más luz o acercando un poco el móvil: los números del CAN son pequeños. Los umbrales de la guía están en `web/src/guiaCan.ts`.

## Probar la vídeo-identificación guiada (criterio del ticket 03)

1. Abre `cara.html` como arriba (o en el Chrome del móvil, ver el README principal) y activa TalkBack.
2. Pulsa «Empezar el vídeo» y acepta el permiso de la cámara.
3. Con los ojos cerrados, sigue las indicaciones: «Mueve el móvil a tu derecha», «Sube un poco el móvil», «Acerca el móvil a tu cara»… Cada indicación vibra corto; vibra con la señal «cerca» cuando estás casi bien y con una vibración larga («quieto») cuando estás bien.
4. Tras un segundo quieto dice «Grabando. Son 5 segundos.» y, al acabar, «Listo.». Si al acabar la cara no está bien colocada, lo dice y repite el vídeo.
5. Si no avanzas, cada 15 segundos da una ayuda más y al final ofrece «Hablar con una persona». No hay límite de tiempo.
6. Hazlo con **dos personas del equipo que no lo hayan programado**.

## «DNI verificado» o «DNI leído»

Solo dice «verificado» si se cumplen tres cosas:

- el resumen del DG1 coincide con el del EF.SOD;
- la firma del EF.SOD es válida;
- el certificado que la firma está firmado por un CSCA de España.

Esos certificados hay que ponerlos en `app/src/main/assets/csca/` (ver el `LEEME.md` de esa carpeta). Sin ellos, la app dice «DNI leído».

## Lo que hay dentro

| Archivo | Qué hace |
|---|---|
| `MainActivity.kt` | Vista web que sirve `assets/` como `https://appassets.androidplatform.net/assets/…`, sin acceso a archivos ni a Internet. Solo abre páginas de la propia app y solo a ellas les da la cámara (imagen, sin micrófono). Encima, la vista previa de la cámara del CAN (no recibe toques y TalkBack no la ve). Con TalkBack, al tocar la pantalla calla la voz de la app. |
| `PuenteHdn.kt` | `window.HdnPuente`: estado del NFC, abrir sus ajustes, leer y cancelar, vibrar, guardar el CAN, abrir y cerrar la cámara del CAN y colocar su vista previa, hablar y callar, y si TalkBack está encendido (avisa a la web si cambia). El contrato con la web está en `web/src/nativo.ts`. |
| `CamaraCanNativa.kt` | Cámara de atrás con vista previa (CameraX, 16:9) y reconocimiento de texto con ML Kit en el propio móvil. Envía a la web las líneas de texto con su posición; la guía y la elección del CAN están en `web/src/guiaCan.ts`. |
| `Voz.kt` | La voz propia de la app (TextToSpeech, español de España, algo más rápida que la normal). Cada aviso nuevo puede cortar el anterior. Suena por el volumen multimedia: los botones de volumen la suben y la bajan. |
| `LectorDni.kt` | Lectura del chip: PACE con el CAN, DG1 y EF.SOD. Avisa de «chip detectado» (solo si es un DNI) y de «leyendo» (el CAN lo ha abierto). Distingue el DNI separado, el CAN incorrecto y otros errores. |
| `ComprobacionFirma.kt` | Las tres comprobaciones de la firma («passive authentication» de ICAO). |
| `Criptografia.kt` | Bouncy Castle completo: el DNI usa curvas Brainpool que el de Android no trae. |
| `Vibracion.kt` | Reproduce el patrón que le manda la web (los patrones están en `web/src/logica.ts`). |

## Voz de la app, sonidos y TalkBack

- **Sin TalkBack** (lo normal en la demo): al abrir la app la voz explica cómo se maneja y lee la pantalla. Un toque dice lo que hay bajo el dedo (y se marca con un borde azul); otro toque sobre lo mismo lo pulsa, igual que dos toques rápidos en cualquier sitio. Deslizar a la derecha o a la izquierda, por el centro de la pantalla (no desde el borde, que en Android es «atrás»), pasa a lo siguiente o a lo anterior.
- **Con TalkBack**: los toques son de TalkBack. La voz de la app dice cada pantalla, los avisos y la guía al momento, y se calla en cuanto se toca la pantalla, para no pisarse con TalkBack. El foco ya no salta al título.
- **Sonidos**: cada aviso suena con su señal (atención, buscando, cerca, quieto, hecho, error) y suena un pitido de guía, más rápido cuanto más cerca de la posición buena: radar lento buscando el chip, tic por segundo con el DNI apoyado o grabando, y en las cámaras del CAN y de la cara, lento lejos, rápido cerca y muy rápido bien colocado.
- Para volver a los avisos por TalkBack, abre el recorrido con `?voz=no`.

## Si no compila o no lee

GitHub Actions compila la app en cada cambio. Si falla, abre una incidencia en el repositorio con los errores. Lo que más ha fallado o puede fallar:

- **Versión de jMRTD.** Está fijada en la 0.7.42, junto con `scuba-sc-android` 0.0.26.
- **Clases de Bouncy Castle duplicadas.** El `build.gradle.kts` ya excluye las de `jdk15on`.
- **«PACE failed» con el CAN bien escrito.** Revisa que se llame a `Criptografia.instalarBouncyCastle()` antes de leer.
- **La cámara no se abre en la app.** Comprueba que se ha aceptado el permiso de cámara y que en Logcat no hay errores de `getUserMedia`. En el Chrome del móvil debería funcionar igual.
- **Detalle del fallo.** Logcat lo muestra con las etiquetas `HdnLectorDni` y `HdnFirma`.

## Recorrido completo y directo (ticket 12)

El recorrido de la app (`index.html`) ya une todas las piezas: CAN escrito o leído con la cámara, Lectura del chip real, datos y vídeo guiado con la cámara frontal. Tras «Empezar el vídeo» la app pide el permiso de la cámara la primera vez; con la cara bien colocada graba sola 5 segundos y termina en «Hemos recibido tu identificación».

1. Recorre todo con TalkBack: la cámara frontal se abre en el vídeo y se apaga al terminar, al pedir Ayuda humana o al pasar la app a segundo plano.
2. Comprueba que la detección de caras funciona dentro de la vista web (la vista previa sale centrada y ajustada a la pantalla, entre la indicación y el botón, y la voz dice «No te muevas.» con la cara bien). Si no detecta nada, mira la consola de la vista web en `chrome://inspect`: los archivos de MediaPipe se sirven desde `assets/web/dist/mediapipe/`.
3. Para el directo, guarda el CAN en `lectura.html` y abre el recorrido con `?directo` (enlace «Ir al recorrido del directo» o el comando de arriba). Todo lo demás está en `docs/ensayo-del-directo.md`.

