# 01: Camino completo de la identificación con piezas simuladas

**Responsable:** Informático A · **Tiempo orientativo:** 6 h (sábado noche y domingo por la mañana)

**Qué construir:** en el navegador del móvil, desde la réplica de la pantalla «Queremos asegurarnos que eres tú» (paso 3/6), al pulsar «Verificar identidad» arranca Sabadell te guía y la persona recorre, con TalkBack activo:

1. «Vamos a leer el chip de tu DNI»;
2. «Escribe el CAN de tu DNI», con seis casillas que son un solo campo;
3. «Acerca tu DNI al móvil», con un chip simulado;
4. «¿Son correctos tus datos?»;
5. «Ahora, un breve vídeo», con un vídeo simulado;
6. «Hemos recibido tu identificación».

Todas las pantallas llevan la cabecera «Hazte cliente de Banco Sabadell», el anillo «3/6 Identifícate» y el diseño del alta descrito en la especificación (apartado «Diseño: idéntico al alta»), además de una marca discreta «Prototipo HDN». Al terminar, el módulo entrega el resultado.

La lógica es la del prototipo de estados, con el nuevo orden: CAN → Lectura del chip → confirmación → vídeo. Del prototipo:

- **Estados implementados** (`web/src/logica.ts`): `inicio, escribeCan, buscaChip, leeChip, confirmaDatos, video, grabando, enviada, terminada`. Los del prototipo que aún faltan (`camaraCan`, `nfcApagado`, `noCoincide`, `ayudaHumana`, `pausa`, los fallos de lectura) los añaden los tickets 07, 08 y 09. La ruta de foto no es del módulo: devuelve el control al alta.
- **Señales (ms):** `atencion [100]`, `buscando [80,700,80,700,80]`, `cerca [60,110,60,110,60,110,60]`, `quieto [1200]`, `hecho [350,150,350]`, `error [120,100,120,100,120]`.
- **Función pura:** recibe el estado y una acción y devuelve el nuevo estado, el aviso y la señal. Las acciones no permitidas se rechazan con un motivo.

**Bloqueado por:** ninguno (se puede empezar ya).

**Estado:** hecho (código en `web/`; demo en `web/demo/`)

- [x] El módulo se arranca con una configuración y cinco puertos (lector del chip, cámara con OCR, vibrador, anunciador del lector de pantalla y vídeo-identificación) y avisa por eventos. En este ticket todos los puertos son simulados.
- [x] Al entrar en cada pantalla, el foco va al título y se anuncia. Con TalkBack se recorre todo sin encontrar controles sin nombre.
- [x] Las seis casillas del CAN son para el lector de pantalla un único campo «CAN, 6 dígitos», con teclado numérico.
- [x] Un «Continuar» desactivado anuncia su motivo (por ejemplo, «Faltan dígitos del CAN»).
- [x] Con la firma comprobada, la pantalla de datos dice «DNI verificado»; si no, «DNI leído».
- [x] Al terminar se entrega el resultado: ruta usada, datos del chip, si la firma se comprobó y referencia del vídeo.
- [x] Hay tests por la API pública con puertos simulados: camino feliz y acciones no permitidas.
