# 12: Recorrido completo en el móvil y ensayo del directo

**Responsable:** Informático A, con todo el equipo en el ensayo · **Tiempo orientativo:** 4 h (domingo por la tarde)

**Qué construir:** el recorrido entero en el móvil de la demo: réplica del paso 3/6 → CAN (escrito o leído con la cámara) → Lectura del chip real → datos → vídeo guiado (ticket 03 conectado como puerto de vídeo-identificación) → «Hemos recibido tu identificación». Y el directo, ensayado.

**Bloqueado por:** 03 (guiado de la cara), 07 (chip real en el recorrido), 08 (CAN con la cámara) y 09 (datos del paso 2, ayuda y errores).

**Estado:** ready-for-agent

- [ ] Alguien que no lo ha programado hace el recorrido completo con TalkBack y los ojos cerrados.
- [ ] Todos los tests de los escenarios pasan.
- [ ] Para el directo, el CAN está ya guardado y se usan el mismo móvil y el mismo DNI, sin funda.
- [ ] La pantalla del móvil se proyecta (scrcpy) con las vibraciones visibles en pantalla.
- [ ] No se ve el número del DNI ni otros datos sensibles en la proyección.
- [ ] Hay un clip de respaldo grabado de la lectura del chip.
- [ ] El código queda congelado el domingo a las 20:00.
