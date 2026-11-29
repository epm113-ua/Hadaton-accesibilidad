# 07: La Lectura del chip real dentro del recorrido

**Responsable:** Informático B · **Tiempo orientativo:** 4 h (domingo)

**Qué construir:** el recorrido del ticket 01, funcionando en la app del ticket 02 con la Lectura del chip real en lugar de la simulada. La persona escribe su CAN, acerca el DNI y nota las vibraciones de buscar, cerca, quieto, hecho y error. En «¿Son correctos tus datos?» oye sus datos reales.

**Bloqueado por:** 01 (camino completo simulado) y 02 (lectura real del chip).

**Estado:** código hecho. La app abre el recorrido completo (`web/demo/index.html`) con la Lectura del chip real; en el navegador sigue el chip simulado. Probado con tests y en Chrome con un puente de la app falso. Falta compilar la app, probarlo con un DNI de verdad y con TalkBack, y comprobar si la vibración corta la lectura (pasos en `android/README.md`).

- **Vibración durante la lectura:** por defecto, un toque corto al detectar el chip y dos vibraciones al terminar; mientras se leen los datos, la línea dice «Leyendo tus datos…» sin voz ni vibración. Con `?vibracion=completa` (o `vibracionDuranteLectura: 'completa'` en la configuración) vibra «quieto» 1,2 s al detectar el chip. `lectura.html?vibracion=completa` sirve para comparar diez lecturas de cada forma. Tras un fallo, el chip se vuelve a buscar cuando acaba la vibración de error.
- **«Cerca» no existe en la lectura del chip:** el móvil no nota el DNI hasta que el chip responde, así que no hay un «casi». Las señales de la lectura son buscando, el toque de «chip encontrado», hecho y error.
- **NFC:** se mira al empezar (antes de escribir el CAN) y antes de buscar el chip. La app también avisa si se apaga mientras busca. Un móvil sin NFC va a «Tu móvil no puede leer el chip», con la foto del DNI.
- **CAN que no abre el chip:** vuelve a «Escribe el CAN de tu DNI» con el error visible (estilo del alta) y no cuenta como fallo de lectura. Lo de proponer el otro método al segundo rechazo es del ticket 08.
- **Errores visibles:** el de «DNI separado» o lectura fallida se ve en rojo en la línea de estado, además de anunciarse.

- [x] El puerto real del lector del chip sustituye al simulado sin cambiar la lógica del módulo.
- [ ] Se comprueba si vibrar durante la lectura mueve el DNI y la corta (propuesta pendiente del 28/11). Si la corta, solo se vibra con un toque al detectar el chip y otro al terminar. (Hecho: por defecto ya se vibra con toques y hay un interruptor para comparar. Falta la prueba con el DNI.)
- [x] Si el DNI se separa a mitad, se avisa y se vuelve a buscar el chip.
- [x] Tras tres fallos de lectura aparece «No hemos podido leer el chip», y su botón lleva a la réplica de «Consejos para que tu foto salga perfecta».
- [x] Con el NFC apagado aparece «Activa el NFC de tu móvil», con «Abrir ajustes» y «Ya lo he activado».
- [x] La pantalla de datos dice «DNI verificado» solo si la firma se comprobó.
- [ ] El recorrido completo funciona con TalkBack activo en el móvil de la demo.
