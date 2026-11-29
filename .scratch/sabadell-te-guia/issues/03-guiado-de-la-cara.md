# 03: Guiado de la cara con voz y vibración

**Responsable:** Informático C · **Tiempo orientativo:** 6 h (sábado noche y domingo por la mañana)

**Qué construir:** una pantalla independiente con la cámara frontal. Detecta la cara en el propio móvil y guía a la persona por voz y vibración hasta colocarla bien («Sube un poco el móvil», «Acércate», «Mueve el móvil a tu izquierda», «No te muevas»). Cuando la cara está bien colocada, graba sola un vídeo corto y anuncia cuánto dura y cuándo termina. Las imágenes no salen del móvil.

Las indicaciones se dan desde el punto de vista de la persona y hablan de mover el móvil. Ojo: la imagen de la cámara frontal está en espejo.

**Bloqueado por:** ninguno (se puede empezar ya).

**Estado:** código hecho (lógica en `web/src/guiadoCara.ts`, cámara en `web/src/camaraFrontal.ts`, página `web/demo/cara.html`, permiso de cámara en la app de `android/`). Probado en Chrome con una cámara falsa. Falta la prueba con los ojos cerrados de dos personas del equipo y probarlo en un móvil con TalkBack.

- **Cómo se detecta la cara:** MediaPipe Face Detection, en el propio móvil. Los archivos del modelo van dentro de la página (`npm run build` los copia a `dist/mediapipe`), así que no descarga nada.
- **El vídeo** se queda en la memoria de la página: no se sube a ningún sitio.
- **Contrato:** el puerto `VideoIdentificacion` (`web/src/puertos.ts`) ya es el de la especificación: se abre al crearlo, informa de la posición de la cara (`seguirCara`) y graba (`grabar`). El ticket 12 solo tiene que llamar a `guiarCara` en el paso del vídeo.
- **Reglas añadidas en la revisión:** cada indicación vibra; la ayuda respeta los 2 s; no graba sin haber dicho «No te muevas»; el vídeo solo termina con la cara bien colocada (si no, lo repite); si la grabación falla, lo dice y vuelve a guiar.

- [x] Se dan indicaciones de arriba/abajo, izquierda/derecha y cerca/lejos. Solo se avisa cuando la indicación cambia, y nunca más de una vez cada 2 segundos.
- [x] Vibra con la señal «cerca» cuando la cara está casi bien y con «quieto» cuando está bien.
- [x] Tras un momento bien colocada, empieza a grabar sola y anuncia «Grabando. Son 5 segundos» y, al acabar, «Listo».
- [x] No hay límite de tiempo. Si no hay avance, la ayuda aumenta en dos niveles y después se ofrece la Ayuda humana.
- [ ] Los avisos no se pisan con la voz de TalkBack. (Hecho en el código: regiones vivas y un aviso cada 2 s como mucho. Falta oírlo en un móvil con TalkBack.)
- [x] La posición de la cara se expone con el contrato del puerto de vídeo-identificación de la especificación, para conectarlo en el ticket 12.
- [ ] Lo han probado con los ojos cerrados dos personas del equipo que no lo han programado.
