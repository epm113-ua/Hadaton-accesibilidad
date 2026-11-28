# 03: Guiado de la cara con voz y vibración

**Responsable:** Informático C · **Tiempo orientativo:** 6 h (sábado noche y domingo por la mañana)

**Qué construir:** una pantalla independiente con la cámara frontal. Detecta la cara en el propio móvil y guía a la persona por voz y vibración hasta colocarla bien («Sube un poco el móvil», «Acércate», «Mueve el móvil a tu izquierda», «No te muevas»). Cuando la cara está bien colocada, graba sola un vídeo corto y anuncia cuánto dura y cuándo termina. Las imágenes no salen del móvil.

Las indicaciones se dan desde el punto de vista de la persona y hablan de mover el móvil. Ojo: la imagen de la cámara frontal está en espejo.

**Bloqueado por:** ninguno (se puede empezar ya).

**Estado:** ready-for-agent

- [ ] Se dan indicaciones de arriba/abajo, izquierda/derecha y cerca/lejos. Solo se avisa cuando la indicación cambia, y nunca más de una vez cada 2 segundos.
- [ ] Vibra con la señal «cerca» cuando la cara está casi bien y con «quieto» cuando está bien.
- [ ] Tras un momento bien colocada, empieza a grabar sola y anuncia «Grabando. Son 5 segundos» y, al acabar, «Listo».
- [ ] No hay límite de tiempo. Si no hay avance, la ayuda aumenta en dos niveles y después se ofrece la Ayuda humana.
- [ ] Los avisos no se pisan con la voz de TalkBack.
- [ ] La posición de la cara se expone con el contrato del puerto de vídeo-identificación de la especificación, para conectarlo en el ticket 12.
- [ ] Lo han probado con los ojos cerrados dos personas del equipo que no lo han programado.
