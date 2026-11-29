# 12: Recorrido completo en el móvil y ensayo del directo

**Responsable:** Informático A, con todo el equipo en el ensayo · **Tiempo orientativo:** 4 h (domingo por la tarde)

**Qué construir:** el recorrido entero en el móvil de la demo: réplica del paso 3/6 → CAN (escrito o leído con la cámara) → Lectura del chip real → datos → vídeo guiado (ticket 03 conectado como puerto de vídeo-identificación) → «Hemos recibido tu identificación». Y el directo, ensayado.

**Bloqueado por:** 03 (guiado de la cara), 07 (chip real en el recorrido), 08 (CAN con la cámara) y 09 (datos del paso 2, ayuda y errores).

**Estado:** código hecho. El recorrido entero funciona en Chrome (cámara frontal falsa con la detección de caras de verdad, y `?directo` con un puente de la app falso) y tiene tests por la API pública y por la página. Lo que queda es del equipo, en el móvil: compilar la app, el ensayo y el clip de respaldo (`docs/ensayo-del-directo.md`).

- **Vídeo guiado en el recorrido:** el puerto de vídeo-identificación pasa a tener `abrir()`. «Ahora, un breve vídeo» avisa en pantalla, antes de pulsar, de que el móvil puede pedir permiso para la cámara. El módulo abre la cámara frontal al pulsar «Empezar el vídeo», guía la cara con `guiarCara` (lo que dice también se ve en la línea de estado) y la cierra al salir del vídeo por cualquier motivo. Sin permiso, o si la cámara falla, vuelve a «Ahora, un breve vídeo» con el error del alta. Si tras la ayuda progresiva no avanza, aparece el botón «Hablar con una persona» bajo «Empezar el vídeo». Al terminar se dice una sola vez «Listo. El banco revisará tu identidad.», con una sola vibración.
- **Directo (`index.html?directo`):** usa el CAN guardado en el móvil (se guarda en `lectura.html`, que tiene el enlace «Ir al recorrido del directo»): «Empezar» va directo a «Acerca tu DNI al móvil». Si el chip no lo acepta, se pide escribirlo; si no hay CAN guardado, la página lo avisa. En «¿Son correctos tus datos?» se tapan el número del DNI y las fechas («Oculto en la demo»), también para TalkBack. `?tapar` solo tapa los datos, para grabar el vídeo.
- **Vibraciones visibles:** el indicador de la demo enseña cada señal con su ritmo (`web/src/demo/vibracionVisible.ts`), también en `cara.html` y `lectura.html`.
- **Página testable:** la lógica de `index.html` está en `web/src/demo/recorrido.ts` (bundle `dist/demo.js`). `?video=simulado` usa una cara simulada en lugar de la cámara.
- **No se hace:** la réplica del paso 2. Con los datos de una persona del equipo coincidiría todo y no se vería nada distinto; el aviso de que algo no coincide se enseña con el chip simulado (`?paso2=distinto`).

- [ ] Alguien que no lo ha programado hace el recorrido completo con TalkBack y los ojos cerrados. (Pasos en `docs/ensayo-del-directo.md`.)
- [x] Todos los tests de los escenarios pasan. (Recorrido completo, directo, vídeo guiado y página de la demo, además de los de los tickets anteriores.)
- [ ] Para el directo, el CAN está ya guardado y se usan el mismo móvil y el mismo DNI, sin funda. (Hecho en el código: `?directo`. Falta prepararlo en el móvil.)
- [ ] La pantalla del móvil se proyecta (scrcpy) con las vibraciones visibles en pantalla. (Hecho en el código: el indicador con el ritmo. Falta probar scrcpy.)
- [x] No se ve el número del DNI ni otros datos sensibles en la proyección. (Con `?directo`; no hay que abrir `lectura.html` con la proyección encendida.)
- [ ] Hay un clip de respaldo grabado de la lectura del chip. (Cómo grabarlo, en la guía.)
