# Contratación asistida

Glosario del equipo Hadatón para el reto de Banco Sabadell: hacer accesible el alta actual para hacerse cliente y abrir la Cuenta Online, de forma que una persona con discapacidad visual pueda completarla sola, entendiendo lo que hace y sintiéndose segura.

## Lenguaje

### Recorrido

**Contratación asistida**:
Proceso que se incluye en el alta que Sabadell ya tiene, sin crear otro, y la hace accesible con voz y vibraciones; empieza por la identificación. Su producto se llama Sabadell te guía.
_Evitar_: contratación guiada, canal accesible, versión accesible, pasarela

**Momento**:
Cada una de las cuatro etapas en que Sabadell divide la contratación: entender, comparar, aceptar y confirmar.
_Evitar_: fase

**Tarjeta**:
Explicación breve, en nivel B2, de una condición del contrato y de su efecto en euros, enlazada a la cláusula que explica.
_Evitar_: resumen del contrato, contrato simplificado

**Salto**:
Paso al móvil de un recorrido empezado en el ordenador, para identificarse y firmar.
_Evitar_: handoff, traspaso

**Ayuda humana**:
Atención de una persona del banco que se puede pedir en cualquier momento sin perder el punto del recorrido.
_Evitar_: soporte, asistencia

### Identidad

**Identificación**:
Demostración ante el banco, la primera vez, de quién es la persona, con su DNI y una prueba de vida, según el procedimiento autorizado por el SEPBLAC.
_Evitar_: verificación, autenticación, KYC

**Autenticación**:
Comprobación de que quien vuelve es la misma persona que ya se identificó, por ejemplo con la huella o la cara de su propio móvil.
_Evitar_: identificación, verificación

**Firma**:
Acto con el que la persona acepta el contrato.
_Evitar_: firma biométrica

**Prueba de vida**:
Comprobación de que ante la cámara hay una persona real y presente; en Sabadell, un selfie.
_Evitar_: liveness

**Proveedor de identificación**:
Empresa certificada que hace la identificación por encargo del banco; en Sabadell, Entrust (antes Onfido).
_Evitar_: Onfido, SDK

**Lectura del chip**:
Obtención de los datos y la foto guardados en el chip del DNI al acercarlo al móvil.
_Evitar_: NFC, escaneo del DNI (excepción: el ajuste del móvil se llama «NFC», así que se dice «Activa el NFC en los ajustes»)

**CAN**:
Número de seis dígitos impreso en el anverso del DNI que hace falta para abrir su chip. Si la persona no lo sabe, lo lee la cámara del anverso y se le dicta.
_Evitar_: PIN, código del DNI

**DNI leído**:
Resultado de la lectura del chip cuando se han obtenido sus datos. Solo se dice **DNI verificado** si además se ha comprobado la firma del Estado sobre esos datos.
_Evitar_: DNI auténtico (sin comprobar la firma)

### Guiado

**Capa de guiado**:
Parte propia del sistema que acompaña a la persona mientras usa la captura del proveedor de identificación, sin sustituirla.
_Evitar_: asistente, plugin

**Captura guiada**:
Obtención de una imagen válida (una cara del DNI o el selfie) con ayuda de la capa de guiado y disparo automático.
_Evitar_: escaneo, foto

**Voz de la app**:
Voz propia de Sabadell te guía que dice cada pantalla, aviso e indicación al momento, sin esperar al lector de pantalla.
_Evitar_: TTS, locución

**Tocar para oír**:
Forma de manejar la app sin lector de pantalla: un toque dice lo que hay bajo el dedo y otro toque lo pulsa.
_Evitar_: modo accesible, exploración táctil (es el nombre de la función de TalkBack)

**Pitido de guía**:
Sonido que se repite más rápido cuanto más cerca está la posición buena del móvil, del DNI o de la cara.
_Evitar_: sonar, beep

### Personas

**Persona ciega**:
Persona que completa el recorrido sin información visual, con la voz de la app o con lector de pantalla.
_Evitar_: invidente

**Persona con baja visión**:
Persona que usa información visual con ayudas como ampliación, contraste o letra grande. Es un perfil distinto de la persona ciega.

Solo hay dos perfiles: persona ciega y persona con baja visión.
