# Decisiones del diseño (registro)

Última actualización: 29/11/2026, 18:00. El glosario está en «CONTEXT.md».

**Perfiles (28/11, 20:30):** solo persona ciega y persona con baja visión. Se descarta el perfil de persona sordociega en todo el proyecto.

## Ronda 1 del interrogatorio: aceptadas todas las opciones B

1. **Identidad.** Se verifica con el DNI y un selfie con prueba de vida del proveedor certificado del banco (Entrust, antes Onfido; Sabadell lo ha confirmado). WebAuthn solo sirve para crear una passkey o firmar cuando la identidad ya está verificada. Nuestra captura guiada es una capa sobre el proveedor, no su sustituta.
2. **Estructura.** El recorrido y el pitch siguen los cuatro momentos que plantea Sabadell: entender, comparar, aceptar y superar los controles, y confirmar sintiéndose seguro. Falta añadir una comparación real, con escenarios en euros.
3. **Alcance del alta.** Entran los datos personales, el cuestionario de prevención de blanqueo, el consentimiento de grabación y las credenciales. En la demo pueden ir en versión mínima.
4. **Usuarios.** Sustituida por la decisión de perfil de abajo.
5. **Canal.** «Contratación guiada» es un flujo nuevo para cualquier persona. Se despliega primero en paralelo y va sustituyendo al antiguo por partes (strangler fig). Los textos hablan del beneficio, nunca de discapacidad.
6. **Dispositivos.** Todo el proceso funciona solo con el móvil. Si se empieza en el ordenador, se pasa al móvil para identificarse y firmar.
7. **Tarjetas.** Explican el contrato, no lo sustituyen: nivel B2 y deber de explicación de la directiva de contratos a distancia. El contrato completo sigue accesible.
8. **Adaptación.** Multimodal de serie y sin detectar discapacidades. Las preferencias se guardan solo en el dispositivo. El enlace «Contratación guiada» es el primer elemento de la página.
9. **Ayuda humana.** Un botón «Hablar con una persona» siempre disponible, que no interrumpe el proceso.

## Conversación con el Digital Accessibility Manager de Sabadell (26/11)

- Confirmado: Sabadell trabaja con Entrust (Onfido).
- **Perfil principal: discapacidad visual**, en dos variantes: persona ciega con lector de pantalla y persona con baja visión que usa zoom y contraste.
- **Propuestas principales:**
  - NFC para verificar el DNI (al manager le gustó mucho).
  - Guiado háptico y sonoro para colocar la cámara en la vídeo-identificación.
- Tenemos contacto directo con el manager para hacerle preguntas.

## Respuestas de Nico al cuestionario (27/11)

- El alta de la Cuenta Online en el móvil se hace **en la web**, no en la app.
- La lectura NFC del DNI **no está activada** en su flujo de Entrust.
- Hoy su procedimiento de vídeo-identificación **no admite** la lectura NFC en lugar de las fotos de las dos caras. Aun así: «si tiene valor, lo empujaremos», así que podemos contar con que Cumplimiento lo aceptaría.
- La prueba de vida es un **selfie**. No saben nada del uso del alta por personas ciegas.
- No tienen datos de abandono ni de peticiones de ayuda en la identificación.
- Más tarde: la app de Sabadell **no es 100 % nativa**, tiene partes en HTML (es híbrida).

## Propuesta de una compañera: «Sabadell Accessible ID» (27/11)

- MVP web móvil, 72 horas, 4 integrantes.
- Capa de asistencia para la identificación: guía por voz, vibración y navegación accesible para orientar el DNI, colocar la cara ante la cámara, entender los errores y decidir sin depender de nadie.
- Usuario principal: persona con ceguera total con Android y TalkBack. También baja visión: alto contraste, letra ajustable, botones grandes, compatibilidad con la ampliación e instrucciones por voz opcionales.
- Las pantallas de ejemplo de su documento son de dribbble.com, de otro producto: solo inspiración.

## Plan del equipo (27/11, mediodía)

- Equipo: 5 personas, 3 de Ingeniería Informática y 2 de Finanzas. **Entrega: lunes 30/11, a la 1 y poco más.**
- Un botón en la página principal de Sabadell lleva a la contratación guiada (el equipo dijo «contratación asistida»; en el glosario el término es «Contratación guiada»).
- Se cubren todos los pasos del proceso. Foco técnico: identificación con lectura del chip, guiada por voz y vibraciones, para personas ciegas.
- Implicación de que la app sea híbrida: el mismo recorrido web puede correr dentro de la app, y la lectura del chip puede entrar por un puente nativo de la app.

## Decisiones del sábado (28/11)

- **Nombre:** lo decide el equipo al final.
- **Sin pruebas con usuarios:** no vendrán personas ciegas; se da por hecho que funciona. En el pitch no se dirá que está probado con personas ciegas, sino que está diseñado para ellas.
- **Presentación de 3 minutos:** un vídeo para el recorrido y la **lectura del chip en directo**, que es el núcleo de la candidatura. Se lleva grabado ese mismo tramo como respaldo.
- **CAN en la demo:** se escribe a mano. La lectura del CAN con la cámara se cuenta como siguiente paso.
- **Propuesta pendiente de probar:** no vibrar mientras se lee el chip, porque la vibración puede mover el DNI y cortar la lectura. Un toque al detectarlo y otro al terminar.

## Recorrido completo y directo (29/11, ticket 12)

- **CAN en el directo:** ya guardado en el móvil. Con `?directo`, «Empezar» va directo a «Acerca tu DNI al móvil». Cómo se escribe o se lee con la cámara se enseña en el vídeo. Guardar el CAN sigue fuera del producto: es solo para la demo.
- **Datos en la proyección:** con `?directo` (o `?tapar`, para grabar el vídeo) se tapan el número del DNI, la fecha de nacimiento y la fecha de validez, también para TalkBack («Oculto en la demo»). El nombre y los apellidos se ven y se oyen.
- **Vídeo del recorrido:** la cámara frontal de verdad, con la detección de caras en el móvil (ticket 03). El puerto de vídeo-identificación se abre al pulsar «Empezar el vídeo» y el módulo lo cierra al salir del vídeo (terminado, Ayuda humana, pausa o cancelación). Si no hay permiso de cámara, se dice como un error del alta y se puede volver a intentar.
- **Vibraciones en la proyección:** el indicador de la demo enseña el nombre de cada señal y su ritmo (se resalta en cada vibración y se apaga en cada pausa).
- Guía del ensayo: `docs/ensayo-del-directo.md`.

## Nombre, voz propia y APK (29/11, tarde)

- **Nombre definitivo: «Sabadell te guía»** (firma: «Sabadell te guía by HDN»). Cambia en la app (paquete `es.hadaton.sabadelltegua`), la web, los tickets y la documentación. La marca «Prototipo HDN» se mantiene en la réplica.
- **Voz propia de la app en vez de depender de TalkBack**, que a veces llegaba tarde o leía otro elemento. La app dice cada pantalla, cada aviso y cada indicación al momento (cada aviso nuevo corta el anterior).
  - Sin TalkBack: tocar para oír y tocar otra vez para pulsar (o dos toques rápidos en cualquier sitio); deslizar a los lados recorre la pantalla. El CAN se escribe con un teclado de números grande que dice cada número.
  - Con TalkBack: TalkBack navega y la voz de la app dice los avisos y la guía; se calla en cuanto se toca la pantalla. El foco ya no salta al título.
- **Sonidos como en un videojuego:** uno por señal háptica y un pitido de guía más rápido cuanto más cerca de la posición buena. Con el DNI apoyado no se vibra (podría moverlo), pero suena un tic por segundo.
- **Vista previa de la cámara del CAN** (antes no había), y las dos cámaras se ajustan y se centran en la pantalla: sin cabecera ni desplazamiento, entre la indicación y los botones.
- **APK para compartir sin Android Studio:** GitHub compila la app en cada cambio, comprueba que no pide permiso de Internet y publica `SabadellTeGuia.apk` en Releases. Se firma con una clave de prueba del prototipo (sin valor fuera de la demo).

## Versión de iPhone (29/11, noche, rama `SabadellTeGuía_IOS`)

- **Mismo producto, otra capa nativa:** la web (pantallas, lógica, voz, sonidos, guías) es la misma; la app de iPhone (`ios/`) le da el mismo `window.HdnPuente` que Android. En iPhone el puente lo construye `web/dist/puente-ios.js`, porque WKWebView solo manda mensajes sin respuesta inmediata: lo que la web pregunta al momento (NFC, CAN guardado, VoiceOver) lo guarda el puente y la app lo pone al día.
- **Chip:** Core NFC con NFCPassportReader (PACE con CAN, fijado a un commit). El sistema enseña su propia hoja de lectura; cerrarla cuenta como un intento fallido.
- **Vídeo-identificación nativa en iPhone** (cámara frontal y Vision), en vez de la de la web: en WKWebView, la cámara y MediaPipe de la web no son fiables con páginas servidas desde la propia app.
- **Con VoiceOver,** la voz de la app habla mediante anuncios de VoiceOver, para no pisarse.
- **Sin probar en un iPhone:** compila en GitHub, pero hay que probarla con un iPhone, un Mac con Xcode y una cuenta de Apple. El IPA que publica GitHub no está firmado.

## Prototipo de estados de la identificación (27/11)

- Página: https://claude.ai/artifact/L4FinDfja5nMRV8ynWnBvu (privada hasta que se comparta). Lógica en un módulo puro, listo para llevar al código real.
- Pregunta: ¿el modelo de estados deja a una persona ciega acreditar el DNI con el chip y hacerse el selfie sola, con un aviso y una vibración por paso, y cubre los casos difíciles?
- Reglas que propone el prototipo (se quedan así salvo que el equipo diga otra cosa):
  - Antes del selfie, la app dice el nombre leído del chip y pregunta «¿Eres tú?». Si no coincide con el formulario, no deja seguir con ese DNI.
  - Si el DNI se separa o la lectura falla, se vuelve a «Acercar el DNI». Tres lecturas fallidas llevan solas a la ruta de fotos de las dos caras.
  - Un CAN rechazado no gasta los intentos del chip; al segundo rechazo se sugiere el otro método (escribirlo o leerlo con la cámara).
  - Cambiar de DNI obliga a dar el CAN del nuevo.
  - Al volver de la ayuda humana o de una pausa, el aviso recuerda qué tocaba. Si se estaba leyendo el chip, se vuelve a «Acercar el DNI»; si se estaba en el selfie, se vuelve a buscar la cara.
  - Ayuda progresiva en dos niveles en cada paso de espera; nunca expulsa ni etiqueta a la persona.
  - Seis señales: atención, buscando, casi, quieto, hecho y error.
  - Al final, la app dice que el banco revisará la identidad; no promete la cuenta abierta al momento.

## Hechos comprobados que condicionan las propuestas

- Web NFC solo lee etiquetas NDEF y no admite ISO-DEP, así que no puede leer el chip del DNIe. La lectura del chip exige una app nativa.
- El CAN no se puede obtener por NFC: es la clave que abre el canal seguro con el chip antes de leer ningún dato. La alternativa son los datos de la MRZ, también impresos.
- La vibración web (navigator.vibrate) solo funciona en navegadores Chromium de Android y exige que la persona haya tocado antes la página. Safari y WebKit nunca la han implementado.
- Entre usuarios de lector de pantalla (encuesta mundial de WebAIM, 2026), el 73,3 % usa iOS como plataforma principal y el 24 % Android. En España, en la población general, el 78,8 % usa Android (CNMC, 2023).
- Entrust ofrece NFC en sus SDK de iOS, Android, React Native y Flutter, y el DNI español está entre los documentos compatibles. Su flujo captura primero el documento y después lee el chip. En el modo «If possible», tras 3 intentos fallidos usa la imagen capturada. La foto del chip se usa para la comparación facial.
- Para abrir el chip hace falta el CAN (6 dígitos impresos en el anverso, abajo a la derecha) o los datos de la MRZ. BBVA (mayo de 2026, para activar la firma en su app) empieza su flujo NFC fotografiando el reverso para leer la MRZ.
- Según un análisis del marco español, la vídeo-identificación no asistida autorizada por el SEPBLAC exige una foto de alta calidad de las dos caras.
- Desde el 10/07/2027, el reglamento europeo antiblanqueo (AMLR) admite como verificación la identificación electrónica de nivel sustancial o alto, como el DNIe.
- En un experimento con 19 personas ciegas, el guiado háptico y el sonoro rindieron de forma parecida, y el sonido interfiere con la voz del lector de pantalla.

## Pendiente de decidir

- Plataforma: confirmar recorrido web más lectura del chip por un puente nativo, y con qué tecnología.
- Integración de la capa de guiado con la captura de Entrust (para el pitch).
- Guion del pitch de 3 minutos y del vídeo.
