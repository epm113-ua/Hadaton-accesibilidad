# 08: CAN leído con la cámara

**Responsable:** Informático C · **Tiempo orientativo:** 4-5 h (domingo)

**Qué construir:** la persona que no sabe su CAN pulsa «No sé mi CAN» y llega a «Leemos tu CAN con la cámara». Con la Captura guiada del anverso (voz y vibración), el móvil reconoce los seis números de abajo a la derecha con OCR en el propio dispositivo (ML Kit). Después vuelve a «Escribe el CAN de tu DNI» con las casillas rellenas y dice «Tu código CAN es el siguiente: 1, 2, 3, 4, 5, 6».

**Bloqueado por:** 01 (camino completo simulado) y 02 (lectura real del chip; la app y su puente).

**Estado:** ready-for-agent

- [ ] Se guía por voz y vibración hasta que el DNI está boca arriba y entero en la imagen.
- [ ] Solo se acepta un número de seis dígitos de la zona inferior derecha del anverso.
- [ ] El CAN se dicta dígito a dígito y se escribe en las casillas, y la persona puede corregirlo.
- [ ] Si el chip rechaza el CAN dos veces, se propone el otro método (escribirlo o volver a leerlo).
- [ ] La imagen ni se guarda ni se envía.
- [ ] Se ha probado con tres DNI distintos del equipo.
