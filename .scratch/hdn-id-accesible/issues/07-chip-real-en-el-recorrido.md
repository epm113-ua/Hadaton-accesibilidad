# 07: La Lectura del chip real dentro del recorrido

**Responsable:** Informático B · **Tiempo orientativo:** 4 h (domingo)

**Qué construir:** el recorrido del ticket 01, funcionando en la app del ticket 02 con la Lectura del chip real en lugar de la simulada. La persona escribe su CAN, acerca el DNI y nota las vibraciones de buscar, cerca, quieto, hecho y error. En «¿Son correctos tus datos?» oye sus datos reales.

**Bloqueado por:** 01 (camino completo simulado) y 02 (lectura real del chip).

**Estado:** ready-for-agent

- [ ] El puerto real del lector del chip sustituye al simulado sin cambiar la lógica del módulo.
- [ ] Se comprueba si vibrar durante la lectura mueve el DNI y la corta (propuesta pendiente del 28/11). Si la corta, solo se vibra con un toque al detectar el chip y otro al terminar.
- [ ] Si el DNI se separa a mitad, se avisa y se vuelve a buscar el chip.
- [ ] Tras tres fallos de lectura aparece «No hemos podido leer el chip», y su botón lleva a la réplica de «Consejos para que tu foto salga perfecta».
- [ ] Con el NFC apagado aparece «Activa el NFC de tu móvil», con «Abrir ajustes» y «Ya lo he activado».
- [ ] La pantalla de datos dice «DNI verificado» solo si la firma se comprobó.
- [ ] El recorrido completo funciona con TalkBack activo en el móvil de la demo.
