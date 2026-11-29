# 02: Lectura real del chip en Android

**Responsable:** Informático B · **Tiempo orientativo:** 6-8 h (sábado noche y domingo por la mañana)

**Qué construir:** la app Android de la demo: una vista web con un puente nativo. En una página mínima, con el CAN ya guardado, la persona acerca su DNI real al móvil, el móvil vibra y TalkBack dice «DNI verificado: Nombre Apellido» o, si la firma no se ha podido comprobar, «DNI leído: Nombre Apellido».

Para la **Lectura del chip** se usan PACE con el CAN y jMRTD. Se leen solo los datos personales; la foto del chip es lenta y queda fuera del directo. Después se comprueba la firma del documento con el certificado del país emisor.

Esta es la pieza en la que se apoya la candidatura: la que se enseña en directo.

**Bloqueado por:** ninguno (se puede empezar ya).

**Estado:** código escrito (app en `android/`, puente web en `web/src/nativo.ts`, página `web/demo/lectura.html`). Falta compilarla en Android Studio y hacer las diez lecturas con el DNI real.

- [ ] PACE con CAN y lectura de los datos personales del chip. Hay que medir y apuntar cuánto tarda.
- [ ] Se comprueba la firma del documento. Si falla o no se puede comprobar, el resultado dice «DNI leído», nunca «verificado».
- [ ] El puente avisa a la página web de cada momento: chip detectado, chip perdido, leyendo, hecho y error, con motivo (CAN incorrecto, DNI separado u otro).
- [ ] El vibrador nativo reproduce los patrones de señal del prototipo; funciona aunque la página no tenga la API de vibración.
- [ ] Se detecta si el NFC está apagado o si el móvil no lo tiene, y se avisa.
- [ ] Salen diez lecturas seguidas sin fallo con el móvil y el DNI del escenario, sin funda.
- [ ] El CAN y los datos se quedan en el móvil de la demo; no se envían a ningún servidor.
