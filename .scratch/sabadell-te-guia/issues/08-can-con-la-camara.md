# 08: CAN leído con la cámara

**Responsable:** Informático C · **Tiempo orientativo:** 4-5 h (domingo)

**Qué construir:** la persona que no sabe su CAN pulsa «No sé mi CAN» y llega a «Leemos tu CAN con la cámara». Con la Captura guiada del anverso (voz y vibración), el móvil reconoce los seis números de abajo a la derecha con OCR en el propio dispositivo (ML Kit). Después vuelve a «Escribe el CAN de tu DNI» con las casillas rellenas y dice «Tu código CAN es el siguiente: 1, 2, 3, 4, 5, 6».

**Bloqueado por:** 01 (camino completo simulado) y 02 (lectura real del chip; la app y su puente).

**Estado:** código hecho. La parte web tiene tests y está probada en Chrome con la cámara simulada. La parte Android (CameraX + ML Kit) está escrita pero sin compilar aquí: falta compilarla y probarla con tres DNI.

- **Reparto:** la app solo abre la cámara de atrás (sin vista previa) y envía a la web las líneas de texto que reconoce ML Kit, con su posición (`android/.../CamaraCanNativa.kt`). La web decide la guía y qué número vale (`web/src/guiaCan.ts`), así que la misma lógica serviría con Vision en iPhone.
- **Guía:** «No veo el DNI…» (vibración buscando), «Esa es la parte de atrás. Dale la vuelta al DNI.» (si ve la zona de lectura mecánica), «El DNI está del revés. Gíralo, con la foto a la izquierda.» (si el número de 6 cifras sale arriba a la izquierda), «Sube un poco el móvil: no se ve el DNI entero.», «Baja un poco el móvil.», «Mueve el móvil para que el DNI quede justo debajo.», «Así está bien. No muevas el móvil.» (vibración cerca). Un aviso cada 2 s como mucho y solo si cambia.
- **CAN:** solo vale una línea que sea exactamente un número de 6 cifras con el centro en la zona de abajo a la derecha del texto del DNI. Se acepta cuando dos imágenes seguidas dan el mismo número.
- **Supuesto:** el DNI se ve derecho en la imagen (móvil en vertical encima del DNI en horizontal). Si está del revés, lo dice; si está girado 90°, la zona de abajo a la derecha no coincide y no lo lee.
- **Ayuda progresiva:** si no avanza en 15 s, dos niveles («Prueba con más luz…», «Si no lo consigues, alguien puede leerte los 6 números, o puedes hablar con una persona.»). Sin límite de tiempo. La Ayuda humana cierra la cámara.
- **Al volver de la cámara** no se mira el NFC (se mira antes de buscar el chip), para que el CAN leído se dicte siempre.
- **Sin Internet:** ML Kit añade el permiso de Internet con su biblioteca de estadísticas; el manifiesto lo quita. Hay que comprobarlo en el APK.
- **Pendiente:** con el permiso de cámara denegado, el aviso dice que se dé en los ajustes, pero no hay botón para abrirlos.

- [x] Se guía por voz y vibración hasta que el DNI está boca arriba y entero en la imagen.
- [x] Solo se acepta un número de seis dígitos de la zona inferior derecha del anverso.
- [x] El CAN se dicta dígito a dígito y se escribe en las casillas, y la persona puede corregirlo.
- [x] Si el chip rechaza el CAN dos veces, se propone el otro método (escribirlo o volver a leerlo).
- [x] La imagen ni se guarda ni se envía.
- [ ] Se ha probado con tres DNI distintos del equipo.
