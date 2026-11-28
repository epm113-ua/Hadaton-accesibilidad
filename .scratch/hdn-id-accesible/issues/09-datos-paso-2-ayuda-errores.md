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

**Estado:** ready-for-agent

- [ ] Los datos del paso 2 llegan en la configuración del módulo, y el resultado dice qué campos coincidían.
- [ ] El aviso de que algo no coincide se ve y se anuncia.
- [ ] Ayuda humana y pausa guardan la pantalla de vuelta. Desde la lectura del chip se vuelve a buscar el chip.
- [ ] Hay tests por la API pública: datos que no coinciden, datos que no son de la persona, persona atascada con ayuda progresiva y Ayuda humana desde cada pantalla.
