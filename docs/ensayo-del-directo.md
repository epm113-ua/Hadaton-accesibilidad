# Ensayo del directo (ticket 12)

Guía para preparar el móvil, proyectarlo y ensayar los 30 segundos de directo de la presentación. El guion (ticket 11) dice qué se cuenta; esta guía dice cómo tener el móvil listo.

## Qué se enseña en directo

En el móvil de la demo, con la app y el CAN ya guardado:

1. Réplica del paso 3/6: «Leer» y «Verificar identidad».
2. «Vamos a leer el chip de tu DNI» → «Empezar». Con el CAN guardado no se pide escribirlo: va directo a «Acerca tu DNI al móvil» y dice «Usamos el CAN guardado en este móvil.».
3. Se apoya el DNI: toque corto al detectar el chip, «Chip encontrado. No lo muevas.» y dos vibraciones al terminar.
4. «¿Son correctos tus datos?»: se oyen el nombre y «DNI verificado» (o «DNI leído», si la firma no se ha podido comprobar). El número del DNI y las fechas salen tapados («Oculto en la demo»).
5. «Ahora, un breve vídeo» → «Empezar el vídeo»: la voz y la vibración guían la cara; con la cara bien colocada graba sola 5 segundos.
6. «Hemos recibido tu identificación».

Cómo se escribe el CAN o cómo lo lee la cámara se enseña en el vídeo (ticket 13), no en directo.

## Preparar el móvil (el día antes)

1. **App instalada**: la última `SabadellTeGuia.apk` de Releases (ver el README principal), o compilada en Android Studio con la web al día.
2. **El mismo móvil y el mismo DNI, sin funda.** Buscad dónde lee el chip ese móvil y marcadlo con una pegatina en la parte de atrás.
3. **Guardar el CAN** en la página de lectura (`lectura.html`): se escribe, se pulsa «Leer el DNI» y queda guardado. Ahí mismo, las **diez lecturas seguidas sin fallo** del ticket 02.
4. **Abrir el recorrido del directo:** en `lectura.html`, el enlace «Ir al recorrido del directo», o con el móvil conectado:
   ```bash
   adb shell am start -n es.hadaton.sabadelltegua/.MainActivity --es pagina "https://appassets.androidplatform.net/assets/web/demo/index.html?directo"
   ```
   Si no hay CAN guardado, la página lo avisa («no hay ningún CAN guardado») y pide escribirlo.
5. **Dar el permiso de la cámara** haciendo un recorrido completo de ensayo, para que en directo no salga el diálogo del permiso.
6. **TalkBack apagado**: habla la voz de la app, que no se retrasa. Subid el **volumen multimedia** (los botones de volumen con la app abierta) hasta que se entienda en la sala. Si alguien prefiere TalkBack, también funciona: la voz de la app se calla al tocar la pantalla.
7. **No molestar** activado, para que no aparezcan notificaciones en la proyección.

## Proyectar con scrcpy

Con el móvil conectado por USB y la depuración USB activada:

```bash
scrcpy --stay-awake --show-touches
```

- `--stay-awake` impide que la pantalla se apague mientras está conectado; `--show-touches` enseña los toques en la pantalla del móvil.
- Las vibraciones se ven en la pantalla de la demo: el indicador «📳 Buscando», «📳 Hecho»… se resalta en cada vibración y se apaga en cada pausa, con el ritmo de la señal.
- La voz y los sonidos de la app tienen que oírse en la sala. Salen por el volumen multimedia; las versiones recientes de scrcpy pueden llevar ese sonido al portátil. Comprobad en el ensayo por dónde sale (portátil o altavoz del móvil cerca del micrófono).
- Con la cámara abierta (CAN o vídeo), la pantalla se ajusta sola: la imagen queda en el centro y entera, sin desplazarse.

## Que no se vean datos sensibles

- Con `?directo`, «¿Son correctos tus datos?» tapa el número del DNI, la fecha de nacimiento y la fecha de validez. El nombre y los apellidos sí se ven y se oyen: los de quien presenta, que ha dado su permiso.
- El CAN no aparece: con el CAN guardado no se pasa por «Escribe el CAN de tu DNI».
- **No abráis `lectura.html` con la proyección encendida:** enseña el CAN y todos los datos del DNI.
- No enseñéis el anverso del DNI a la cámara ni al público.
- La vista previa de la cámara frontal enseña la cara de quien presenta. El vídeo grabado se queda en la memoria de la página y no se guarda.

Para grabar el vídeo del ticket 13 con un DNI de verdad, `index.html?tapar` tapa los mismos datos pero pide el CAN como siempre.

## Clip de respaldo

Si la lectura falla en directo, se pone el clip (plan B del guion, ticket 11). Para grabarlo, haced un recorrido completo igual que el del directo mientras scrcpy graba:

```bash
scrcpy --stay-awake --show-touches --record respaldo-lectura.mp4
```

- Guardadlo en el portátil de la presentación y comprobad que se reproduce con sonido.
- No lo subáis al repositorio.

## Prueba con los ojos cerrados

Criterio del ticket: alguien que no lo ha programado hace el recorrido completo con los ojos cerrados, guiándose solo por la voz y los sonidos de la app (sin TalkBack).

1. Abre la app sin `?directo` (el recorrido normal): así también escribe el CAN con el teclado grande o lo lee con la cámara («No sé mi CAN»). Recordatorio: un toque para oír, otro para pulsar; deslizar por el centro para pasar de una cosa a otra.
2. Quien observa no ayuda, salvo que la persona lo pida (eso cuenta como Ayuda humana).
3. Apuntad dónde se atasca, cuánto tarda, si entiende cada vibración y cada sonido, y si algún aviso llega tarde o se corta.
4. Apuntad lo que haya que cambiar en `docs/decisiones-del-diseno.md`.

## Lista para el ensayo general

- [ ] Diez lecturas seguidas sin fallo con el móvil y el DNI del directo, sin funda.
- [ ] CAN guardado y recorrido abierto con `?directo`.
- [ ] Permiso de cámara ya dado.
- [ ] scrcpy proyectando, con las vibraciones visibles y la voz y los sonidos audibles en la sala.
- [ ] En la proyección no se ve el número del DNI ni otros datos sensibles.
- [ ] Clip de respaldo grabado y probado en el portátil de la presentación.
- [ ] Recorrido completo con los ojos cerrados y la voz de la app, por alguien que no lo ha programado.
