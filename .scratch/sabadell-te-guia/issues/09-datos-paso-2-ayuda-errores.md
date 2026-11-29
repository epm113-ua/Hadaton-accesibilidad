# 09: Datos del chip frente al paso 2, Ayuda humana y errores

**Responsable:** Informático A · **Tiempo orientativo:** 4 h (domingo)

**Qué construir:**

- **Comparación con el paso 2:** si los datos del chip no coinciden con los que la persona escribió en el paso 2 (nombre, apellidos, fecha de nacimiento y nacionalidad), se avisa con el estilo de error del alta: «No coincide con lo que escribiste: Segundo apellido».
- **«No son mis datos»:** lleva a cambiar de DNI y borra el CAN.
- **Ayuda humana:**
  - el botón flotante de ayuda se anuncia como «Hablar con una persona»;
  - no tapa ningún contenido;
  - pide Ayuda humana sin perder la pantalla.
- **Retomar el alta:** se vuelve a la misma pantalla con un recordatorio de dónde estaba la persona.
- **Ayuda progresiva:** las pantallas de espera tienen dos niveles de ayuda y ningún límite de tiempo.

**Bloqueado por:** 01 (camino completo simulado).

**Estado:** código hecho, con tests por la API pública y probado en Chrome. Falta probarlo con TalkBack en el móvil.

- **Paso 2:** el alta pasa `datosPaso2` (nombre, apellidos, fecha AAAA-MM-DD y nacionalidad ISO, como «ESP») al arrancar. Se compara sin mayúsculas, tildes ni signos, porque el chip trae la MRZ en mayúsculas y sin tildes. El resultado trae `coincidencias` (o `null` si no se pasaron). Si algo no coincide, se avisa como un error del alta (vibración de error, urgente, «Es necesario que lo revises: si este DNI no es el tuyo, pulsa «No son mis datos»»), pero se puede seguir: decide Cumplimiento con el resultado. **Por decidir:** la regla del prototipo del 27/11 era no dejar seguir con ese DNI; la pantalla 5 de la especificación solo pide la nota. Un nombre muy largo puede salir cortado en la MRZ y no coincidir; el DG11 trae el nombre completo, pero no se lee.
- **En la demo:** con el chip simulado se pasan los datos de ejemplo (`?paso2=distinto` para ver el aviso). En la app, con un DNI de verdad, no se pasan, porque no coincidirían: para enseñarlo en directo hace falta la réplica del paso 2 (ticket 12).
- **Ayuda humana y pausa:** `sesion.pedirAyudaHumana()` (el botón flotante) y `sesion.pausar()` / `sesion.retomar()` (la demo pausa cuando la app pasa a segundo plano). El evento `ayudaHumana` dice desde qué pantalla se pidió. Al volver: «Seguimos donde lo dejaste: …». Desde la lectura del chip se vuelve a buscarlo; desde la grabación, a «Ahora, un breve vídeo» (un vídeo interrumpido que acabe tarde no cuenta); desde «Activa el NFC», a donde iba la persona, mirando otra vez el NFC. El CAN a medio escribir se guarda. En pausa, el botón de ayuda pasa a la Ayuda humana. Retomar tras cerrar del todo la app no está: haría falta guardar el estado, con datos personales, fuera de la memoria.
- **Ayuda progresiva:** en «Acerca tu DNI al móvil», a los 15 y a los 30 segundos sin encontrar el chip; se oye y se ve en la línea de estado. No hay límite de tiempo. La vídeo-identificación guiada tiene la suya (ticket 03), pero en el recorrido se une en el ticket 12: hasta entonces, el vídeo del recorrido es el simulado.

- [x] Los datos del paso 2 llegan en la configuración del módulo, y el resultado dice qué campos coincidían.
- [x] El aviso de que algo no coincide se ve y se anuncia.
- [x] Ayuda humana y pausa guardan la pantalla de vuelta. Desde la lectura del chip se vuelve a buscar el chip.
- [x] Hay tests por la API pública: datos que no coinciden, datos que no son de la persona, persona atascada con ayuda progresiva y Ayuda humana desde cada pantalla.
