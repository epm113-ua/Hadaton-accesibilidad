# Especificación: identificación de la Contratación asistida (Sabadell te guía)

Etiqueta: `ready-for-agent`

## Problem Statement

Una persona ciega quiere hacerse clienta de Sabadell desde el móvil, sola y con TalkBack (o VoiceOver en iPhone) activo todo el rato. El alta actual tiene seis pasos; en el 3/6, «Identifícate», le pide lo que más depende de la vista: una pantalla de «Consejos para que tu foto salga perfecta» que son cuatro imágenes de ejemplo, una foto del DNI y un vídeo de su cara. No puede comprobar si la foto vale, no sabe qué datos recibe el banco y, si se atasca, depende de otra persona. Sabadell, además, debe cumplir desde el 28/06/2025 la Ley 11/2023, que exige que los métodos de identificación sean accesibles, y no tiene datos de cómo va este paso para personas ciegas.

## Solution

Sabadell te guía es la **Contratación asistida**: se incluye en el alta que Sabadell ya tiene, sin crear otro proceso y con su mismo diseño, y hace accesible la **Identificación** con voz y vibraciones. Su punto fuerte es sustituir la foto del DNI por la **Lectura del chip**:

1. **CAN.** Se supone que la persona conoce su CAN y lo escribe en seis casillas como las del código SMS del paso 2. Si no lo conoce, la **Captura guiada** del anverso lo localiza con la cámara y reconocimiento de texto; el móvil dice «Tu código CAN es el siguiente: …» y lo escribe solo en las casillas.
2. **Lectura del chip.** La persona acerca el DNI al móvil. Las vibraciones le dicen si se está buscando el chip, si ya lo ha encontrado y debe quedarse quieta, y cuándo ha terminado. El lector de pantalla le lee sus datos para que sepa qué recibe el banco y los confirme.
3. **Vídeo-identificación guiada.** La **Prueba de vida** se hace con indicaciones habladas y vibraciones que ayudan a colocar la cara.

El botón flotante de ayuda que el alta ya tiene sigue siendo la **Ayuda humana** en todo momento. Si el chip no se puede leer, la persona vuelve a la pantalla de consejos y a la foto de siempre. Al terminar, el alta sigue en su paso 4/6 como hasta ahora.

## User Stories

### Inclusión en el alta existente

1. Como equipo de desarrollo de Sabadell, quiero incluir Sabadell te guía en el paso 3/6 con un único punto de entrada, so that no tenga que reescribir el alta.
2. Como equipo de desarrollo de Sabadell, quiero que Sabadell te guía entre después de «Verificar identidad» y sustituya la pantalla de consejos y la foto del DNI, so that el resto del alta no cambie.
3. Como equipo de desarrollo de Sabadell, quiero que Sabadell te guía me entregue el resultado en un formato definido, so that el alta siga en el paso 4/6.
4. Como equipo de desarrollo de Sabadell, quiero que las pantallas de Sabadell te guía usen los mismos componentes y estilos del alta, so that la persona no note que cambia de sistema.
5. Como equipo de la app, quiero un único componente nativo para la lectura del chip y las vibraciones, so that la parte web no necesite más cambios.
6. Como equipo de desarrollo de Sabadell, quiero saber si el móvil tiene NFC y si está activado antes de empezar, so that la persona no empiece un camino que no puede terminar.
7. Como persona usuaria, quiero que Sabadell te guía esté disponible para cualquiera y no solo si declaro una discapacidad, so that no tenga que revelar datos sensibles.
8. Como persona usuaria, quiero que la cabecera «Hazte cliente de Banco Sabadell» y el progreso «3/6 Identifícate» se mantengan en todas las pantallas, so that sepa en qué punto del alta estoy.

### Lector de pantalla

9. Como persona ciega, quiero que cada pantalla se anuncie al llegar con su título y lo que tengo que hacer, so that no tenga que explorarla.
10. Como persona ciega, quiero que los avisos no me roben el foco ni corten a TalkBack salvo que sean urgentes, so that no me pierda.
11. Como persona ciega con VoiceOver, quiero el mismo comportamiento que con TalkBack, so that pueda usar un iPhone.
12. Como persona ciega, quiero que todos los controles tengan nombre, rol y estado, so that no haya botones mudos.
13. Como persona ciega, quiero que, si «Continuar» está desactivado, se me diga por qué, so that sepa qué me falta.
14. Como persona ciega, quiero que las seis casillas del CAN sean para mí un único campo «CAN, 6 dígitos», so that no tenga que saltar de casilla en casilla.
15. Como persona ciega, quiero que el botón flotante de ayuda se llame «Hablar con una persona» y no tape ningún contenido, so that lo encuentre y no me oculte nada.
16. Como persona ciega, quiero que las imágenes de ejemplo tengan una descripción o se sustituyan por instrucciones habladas, so that no me pierda información.
17. Como persona ciega, quiero poder repetir el último aviso, so that no tenga que adivinar si me lo perdí.
18. Como persona con baja visión, quiero que las pantallas se vean bien al ampliar la letra y con alto contraste, so that pueda usar la vista que tengo.
19. Como persona ciega, quiero que los avisos sean frases cortas, so that los entienda a la primera sin que TalkBack se alargue.
20. Como persona ciega, quiero que cada aviso llegue también como vibración, so that sepa qué ha pasado aunque TalkBack esté leyendo otra cosa.

### CAN

21. Como persona ciega que conoce su CAN, quiero escribirlo con el teclado numérico, so that empiece sin usar la cámara.
22. Como persona ciega, quiero que me digan dónde está el CAN («6 números, abajo a la derecha, en la cara de tu foto»), so that pueda buscarlo con otra app o con ayuda si lo prefiero.
23. Como persona ciega que no sabe su CAN, quiero el enlace «No sé mi CAN», so that la cámara lo lea por mí.
24. Como persona ciega, quiero que me guíen por voz y vibración mientras enfoco el anverso, so that no tenga que ver la pantalla.
25. Como persona ciega, quiero oír «Tu código CAN es el siguiente: …» dígito a dígito y que se escriba solo en las casillas, so that sepa qué se ha leído y pueda corregirlo.
26. Como persona ciega, quiero saber al momento si el CAN abre el chip, so that sepa que la lectura de la cámara era buena.
27. Como persona ciega, quiero que tras dos CAN que no abren el chip me propongan el otro método, so that no me quede atascada.
28. Como persona ciega, quiero que, si cambio de DNI, se olvide el CAN anterior, so that no se use uno equivocado.

### Lectura del chip

29. Como persona ciega, quiero poder practicar el gesto de acercar el DNI antes del intento real, so that sepa dónde está el lector del móvil.
30. Como persona ciega, quiero que me avisen si el NFC está apagado y me lleven a activarlo, so that pueda seguir sola.
31. Como persona ciega, quiero una vibración mientras se busca el chip y otra distinta cuando se encuentra, so that sepa cuándo dejar de mover el DNI.
32. Como persona ciega, quiero una señal de «quieto» mientras se leen los datos, so that no separe el DNI antes de tiempo.
33. Como persona ciega, quiero que, si separo el DNI a mitad, me digan que lo vuelva a acercar, so that no empiece de cero.
34. Como persona ciega, quiero oír mis datos (nombre, apellidos, número de DNI, fecha de nacimiento y caducidad) y confirmarlos, so that sepa qué recibe el banco.
35. Como persona ciega, quiero que me avisen si los datos del chip no coinciden con lo que escribí en el paso 2, so that pueda corregirlo antes de seguir.
36. Como persona ciega, quiero poder decir que los datos no son míos, so that pueda parar si he cogido otro DNI.
37. Como persona ciega, quiero que me digan «DNI verificado» solo si se ha comprobado la firma del Estado, y si no «DNI leído», so that no me prometan una seguridad que no hay.
38. Como persona ciega, quiero que tras tres fallos de lectura me ofrezcan hacer la foto del DNI como siempre, so that pueda terminar aunque el chip no funcione.
39. Como persona ciega, quiero poder elegir la foto del DNI en cualquier momento, so that decida yo cómo identificarme.

### Vídeo-identificación guiada

40. Como persona ciega, quiero que me digan cómo sujetar el móvil antes de abrir la cámara frontal, so that empiece bien colocada.
41. Como persona ciega, quiero que me avisen antes de que el navegador me pida permiso para la cámara y el micrófono, so that entienda la ventana que aparece.
42. Como persona ciega, quiero indicaciones habladas y vibraciones según dónde esté mi cara, so that me coloque sin ver la imagen.
43. Como persona ciega, quiero una señal clara cuando mi cara está bien y debo quedarme quieta, so that la grabación salga bien.
44. Como persona ciega, quiero que la grabación empiece sola cuando estoy bien colocada, so that no tenga que buscar un botón.
45. Como persona ciega, quiero saber cuánto dura la grabación y cuándo termina, so that no me mueva antes.
46. Como persona ciega, quiero que se compare mi cara con la foto del chip, so that la identificación sea más fiable.
47. Como persona ciega, quiero ayuda progresiva si no consigo colocarme y luego la Ayuda humana, so that no me atasque.
48. Como persona ciega, quiero que me confirmen que mi identificación se ha recibido y qué pasará después, so that me sienta segura.

### Ayuda, pausa y errores

49. Como persona ciega, quiero pedir Ayuda humana desde cualquier pantalla con el botón de siempre, so that alguien me atienda sin perder lo hecho.
50. Como persona ciega, quiero que, si cierro y retomo el alta, vuelva a la misma pantalla con un aviso de dónde estaba, so that pueda parar si me interrumpen.
51. Como persona ciega, quiero que, si espero sin avanzar, la ayuda aumente poco a poco y sin límite de tiempo, so that no sienta prisa.
52. Como persona ciega, quiero que los errores se vean y se anuncien como los del alta («Es necesario que…») y digan qué hacer, so that no me quede sin salida.

### Banco

53. Como Cumplimiento de Sabadell, quiero recibir los datos del chip con su firma y la foto del chip, so that pueda comprobar autenticidad y correspondencia con la prueba de vida.
54. Como Cumplimiento de Sabadell, quiero saber por qué ruta se identificó la persona (chip o foto) y si los datos coincidían con el paso 2, so that pueda revisar cada caso.
55. Como Sabadell, quiero datos anónimos de en qué pantalla se atascan las personas, so that pueda demostrar que el paso es accesible.

## Implementation Decisions

### Punto de entrada en el alta

- El alta tiene seis pasos con progreso «n/6»: 1 Crea tu usuario, 2 Completa tus datos, 3 Identifícate, y otros tres que quedan fuera de esta especificación.
- En el paso 3/6, la pantalla «Queremos asegurarnos que eres tú» (permisos, foto, vídeo y la tarjeta «Tratamiento de datos biométricos» con «Leer» y «Verificar identidad») no se toca. Sabadell te guía empieza al pulsar «Verificar identidad» y sustituye a «Consejos para que tu foto salga perfecta» y a la foto del DNI.
- La ruta de foto, cuando hace falta, devuelve el control a esa pantalla de consejos y al proceso actual del proveedor de identificación, sin cambios.
- En las capturas, la pantalla de consejos y el permiso de micrófono vienen de otro origen (un subdominio de CDN de Sabadell), así que la identificación parece ya una pieza aparte. Ese es el sitio natural para cargar Sabadell te guía.

### API

- Un único módulo web. Expone: arrancar con una configuración (idioma, datos que la persona escribió en el paso 2, si se ofrece la ruta de foto, puertos del dispositivo), suscribirse a eventos (cambio de pantalla, aviso, señal, petición de Ayuda humana, resultado) y cancelar.
- Resultado: ruta usada (chip o foto); datos del chip con su firma y la foto del chip; si la firma se comprobó; qué campos coincidían con el paso 2; referencia de la prueba de vida.
- Cinco puertos sustituibles: lector del chip (abrir con CAN, leer datos y foto, comprobar firma, avisar de chip detectado o perdido, decir si el NFC está activado y abrir sus ajustes), cámara con reconocimiento de texto (leer el CAN del anverso con su posición), vibrador (reproducir un patrón), anunciador del lector de pantalla (prioridad normal o urgente) y vídeo-identificación (abrir, informar de la posición de la cara, grabar).

### Componente nativo

- La web no puede leer el chip del DNI. La lectura del chip (PACE con CAN; jMRTD en Android) y las vibraciones (la API de vibración web no existe en iPhone) van en un componente nativo.
- En las capturas, el alta se abre en una pestaña de Chrome dentro de la app (cabecera «Onboarding» con el dominio), no en una vista web propia. Desde esa pestaña no se puede llamar a código nativo. Hay dos opciones:
  - abrir el paso de identificación en una vista web de la app con un puente JavaScript;
  - o que la web abra el componente nativo con un enlace a la app y reciba el resultado por el servidor con un identificador de sesión.
- Para la demo: una app Android propia con una vista web que carga la réplica y el módulo, más el puente nativo. Si Sabadell abre el alta dentro de su app o en la pestaña de Chrome por defecto, hay que confirmarlo con Nico.

### Diseño: idéntico al alta

Sabadell te guía no trae estilo propio. En producción usa los componentes y estilos de la página; en la demo, una réplica medida de las capturas. Los colores son aproximados (se midieron en capturas comprimidas) y hay que confirmarlos, junto con la tipografía, en el CSS de la página.

- **Cabecera:** franja negra (#000000) con «Cuenta Online Sabadell» en regular y «Hazte cliente de Banco Sabadell» en negrita, en blanco, con la X de cerrar a la derecha.
- **Progreso:** banda gris muy clara (#fafafa) con un anillo «3/6»: verde (~#219c41) para los pasos hechos y negro para el actual. Al lado, «3. Identifícate» en negrita. Debajo, una línea gris (#e0e0e0).
- **Contenido:**
  - fondo blanco y márgenes laterales de unos 24 px a escala de la captura;
  - título grande en negrita negra, del tipo «Queremos asegurarnos que eres tú»;
  - texto de cuerpo negro con frases clave en negrita;
  - enlaces en azul (~#1a68cc).
- **Campos:**
  - fondo gris (#f5f5f5), etiqueta dentro del campo y línea inferior gris (#9f9f9f), negra cuando el campo está activo;
  - texto de ayuda gris (#767676) debajo;
  - en error, línea y texto rojos (~#9a0f2e), icono «!» en círculo a la derecha y el mensaje «Es necesario que…».
- **Código de seis casillas:** seis cuadrados grises (#f5f5f5) en fila, como en «Valida tu número de móvil». Se usa para el CAN.
- **Tarjeta informativa:** fondo gris (#f5f5f5), título en negrita y texto, con un botón azul interior o el estado «Leída y aceptada» con un check verde en círculo.
- **Lista con iconos:** iconos de línea a la izquierda (candado, documento, cámara) y texto con negritas, como en «¿Cómo lo haremos?».
- **Botón principal:** ancho completo, azul (#006efc), texto blanco «Continuar», esquinas poco redondeadas y sombra suave. Desactivado: azul claro (#97c6fe).
- **Botón secundario:** blanco con borde y texto azules, como «Añadir código».
- **Enlace de acción:** texto azul centrado bajo el botón, como «He escrito mal mi número de móvil».
- **Botón flotante de ayuda:** círculo blanco con borde azul e icono de auriculares, abajo a la derecha. Las pantallas dejan espacio inferior para que no tape contenido, cosa que hoy ocurre con algunos campos.
- **Tono:** de tú, frases cortas y cercanas, como el alta («¡No hay prisa!»).

### Pantallas del módulo

Todas llevan la cabecera y el progreso «3/6 Identifícate».

1. **«Vamos a leer el chip de tu DNI».**
   - Texto: «Así no tendrás que hacerle fotos. **Solo tienes que acercarlo al móvil.**»
   - Lista con iconos: «**Ten a mano tu DNI** y quítale la funda.» / «Necesitarás el **CAN**: los 6 números de abajo a la derecha, en la cara de tu foto.» / «Después, **un breve vídeo** para asegurarnos que eres tú.»
   - Botón «Empezar». Botón secundario «Prefiero hacer una foto del DNI».
2. **«Escribe el CAN de tu DNI».**
   - Texto: «**Son los 6 números** que aparecen abajo a la derecha, en la cara de tu foto.»
   - Seis casillas, que para el lector de pantalla son un único campo «CAN, 6 dígitos» con teclado numérico.
   - Botón «Continuar», desactivado hasta tener 6 dígitos y con el motivo anunciado. Enlace «No sé mi CAN».
3. **«Leemos tu CAN con la cámara».**
   - Texto: «Pon tu DNI boca arriba en la mesa y sujeta el móvil encima. **Te iremos guiando.**» Botón «Abrir la cámara».
   - Con la cámara abierta, guía por voz y vibración. Al leer el CAN vuelve a la pantalla 2 con las casillas rellenas y anuncia «Tu código CAN es el siguiente: 1, 2, 3, 4, 5, 6».
4. **«Acerca tu DNI al móvil».**
   - Texto: «Apóyalo en la parte de atrás del móvil y **no lo muevas hasta que vibre dos veces.**»
   - Estado en vivo: «Buscando el chip…», «Chip encontrado. No lo muevas.», «Leyendo tus datos…».
   - Enlace «Practicar primero». Botón secundario «Prefiero hacer una foto del DNI».
5. **«¿Son correctos tus datos?».**
   - Texto: «Los hemos leído del chip de tu DNI.»
   - Tarjeta con nombre, apellidos, número de DNI, fecha de nacimiento y «Válido hasta», más el estado «DNI verificado» (check verde, como «Leída y aceptada») o «DNI leído».
   - Si algo no coincide con el paso 2, una nota en el estilo de error: «No coincide con lo que escribiste: Segundo apellido».
   - Botón «Sí, son mis datos». Enlace «No son mis datos».
6. **«Ahora, un breve vídeo».**
   - Texto: «Sujeta el móvil a la altura de tu cara, con la pantalla hacia ti. **Te guiaremos con la voz y vibraciones.**»
   - Aviso previo al permiso de cámara y micrófono. Botón «Empezar el vídeo».
7. **Vídeo.** Vista de cámara con guía por voz y vibración, grabación automática y anuncio de su duración.
8. **«Hemos recibido tu identificación».** Texto: «La revisaremos y seguimos con el siguiente paso.» Botón «Continuar»: devuelve el resultado y el alta sigue en 4/6.

**Pantallas de error:**
- «Activa el NFC de tu móvil», con «Abrir ajustes» y «Ya lo he activado».
- «No hemos podido leer el chip» (tras 3 fallos), con «Hacer una foto del DNI», que lleva a la pantalla de consejos actual.

### Lector de pantalla

- Los avisos salen por una región viva educada. Solo los errores y la señal de «quieto» usan prioridad urgente.
- Al cambiar de pantalla, el foco va al título. Los avisos son frases cortas.

### Lógica

Es la del prototipo de estados: una función pura que recibe el estado y una acción y devuelve el nuevo estado, el aviso y la señal; las acciones no permitidas se rechazan con un motivo. Extracto del prototipo:

- **Estados:** `preparacion, practica, eligeCan, escribeCan, camaraCan, nfcApagado, buscaChip, leeChip, confirmaDatos, noCoincide, fotosAnverso, fotosReverso, selfie, enviada, ayudaHumana, pausa`.
- **Señales (ms):** `atencion [100]`, `buscando [80,700,80,700,80]`, `cerca [60,110,60,110,60,110,60]`, `quieto [1200]`, `hecho [350,150,350]`, `error [120,100,120,100,120]`.
- **Reglas:**
  - 3 fallos de lectura (error o DNI separado) llevan a la ruta de foto;
  - el CAN que no abre el chip tiene su propio contador, y a los 2 fallos se propone el otro método;
  - cambiar de DNI borra el CAN;
  - la Ayuda humana y la pausa guardan la pantalla de vuelta (desde la lectura se vuelve a buscar el chip), y al volver se repite su recordatorio;
  - la ayuda progresiva tiene dos niveles en cada pantalla de espera;
  - el vídeo solo termina si hay una cara bien colocada.
- **Cambios respecto al prototipo:**
  - el orden pasa a ser CAN → lectura del chip → confirmación → vídeo;
  - la ruta de foto ya no la implementa el módulo: es el proceso actual;
  - se añade la comparación con los datos del paso 2.

### Piezas técnicas

- **Comprobación de la firma:** tras leer los datos se verifica la firma del documento con el certificado del emisor. Solo entonces se dice «DNI verificado». En la demo se leen solo los datos personales; la foto del chip se lee después, porque es lenta.
- **CAN por cámara:** se busca un número de seis dígitos en la zona inferior derecha del anverso, con reconocimiento de texto en el dispositivo (ML Kit en Android, Vision en iOS). Si el chip acepta el CAN, eso confirma la lectura.
- **Guiado de la cara:** la posición de la cara llega por el puerto de vídeo-identificación. En la demo sale de la detección de caras en el dispositivo; en producción, el proveedor de identificación debe exponerla.
- **Tiempo:** no hay límite en las pantallas de espera; el único tiempo fijo es la duración del vídeo, que se anuncia.

### Réplica para la demo

- Para enseñarlo sin el código de Sabadell, la demo incluye una réplica de las pantallas del paso 3/6, y de las de los pasos 1 y 2 solo si se necesitan para el contexto, con el diseño de arriba.
- La réplica funciona solo dentro de la app de la demo, sin publicarse en ninguna web.
- Los pasos 1 y 2 llevan datos de ejemplo ya rellenos y no envían nada a ningún sitio. Nunca se pide la clave personal real.
- Una marca discreta «Prototipo HDN» identifica la demo. Los datos del chip no salen del móvil.

## Testing Decisions

- **Qué es un buen test:** usa solo la API pública. Arranca el módulo con puertos falsos, simula a la persona y al dispositivo, y comprueba lo que la persona percibe (pantalla, avisos, señales, foco) y el resultado entregado. No mira estados internos.
- **Qué se prueba:** un único módulo, Sabadell te guía, por su API. Los puertos falsos permiten provocar:
  - CAN erróneo;
  - NFC apagado;
  - chip perdido a mitad de la lectura;
  - firma inválida;
  - datos que no coinciden con el paso 2;
  - cara mal colocada;
  - Ayuda humana.
- **Escenarios mínimos**, heredados del prototipo:
  - camino feliz con CAN conocido;
  - sin CAN, leído por la cámara;
  - tres fallos de lectura hasta volver a la foto actual;
  - CAN erróneo dos veces;
  - datos que no son de la persona;
  - persona atascada con ayuda progresiva;
  - acciones no permitidas.
- **Además:**
  - «DNI verificado» solo aparece con la firma comprobada;
  - cada pantalla anuncia su título al entrar;
  - «Continuar» desactivado siempre anuncia el motivo.
- **Antecedentes:** el prototipo de estados y su script de comprobación, que ya recorre todos los escenarios.
- **Comparación visual:** capturas de cada pantalla de la réplica junto a las capturas reales del alta, a 400 px de ancho, con revisión a ojo. El script de capturas del prototipo sirve de base.
- **Pruebas manuales (no automatizables):**
  - lectura real del chip en el móvil de la demo: diez lecturas seguidas sin fallo;
  - recorrido completo con TalkBack y los ojos cerrados;
  - el mismo recorrido con VoiceOver, si hay un iPhone.

## Out of Scope

- Los pasos 1, 2, 4, 5 y 6 del alta, salvo la réplica de contexto para la demo.
- Cambiar la pantalla «Queremos asegurarnos que eres tú». Su lista dice «Con una foto de tu DNI»; se recomienda como único cambio de texto, pero no forma parte de esta especificación.
- Leer el chip antes del paso 2 para no tener que escribir los datos (es una propuesta de futuro).
- La integración real con Entrust y con la Ayuda humana de Sabadell: solo se definen el puerto y el evento.
- Guardar el CAN cifrado para identificaciones futuras.
- La identificación con la firma cualificada del DNI y la apertura por primer ingreso desde otra cuenta.
- Cambios de procedimiento ante el SEPBLAC.
- El perfil de persona sordociega: se descartó el 28/11. Solo hay dos perfiles, persona ciega y persona con baja visión.

## Further Notes

- Sustituir la foto del DNI por la lectura del chip es una decisión del equipo. Hoy Cumplimiento de Sabadell no lo acepta en lugar de las fotos, aunque su Digital Accessibility Manager dijo que lo empujarían. Por eso la ruta de foto actual sigue disponible.
- Entrust ya declara accesible su captura (acreditación WCAG 2.2 AA de febrero de 2026) y ya lee el chip en sus SDK nativos. El valor propio está en dos cosas que su documentación no describe: la guía no visual con vocabulario de vibraciones, y la lectura en voz alta de los datos del chip con su comparación con el paso 2.
- Problemas de accesibilidad del alta actual que estas pantallas no deben repetir, aunque se vean igual:
  - el botón flotante tapa campos;
  - los consejos son solo imágenes;
  - los botones desactivados no dicen por qué;
  - las casillas del código son un campo por dígito.
- Para el directo: mismo móvil y mismo DNI, sin funda, con el CAN ya guardado y el vídeo enseñando cómo entró.
- Entrega del hackathon: lunes 30/11, a la 1 y poco más.
