# App Android de la demo (ticket 02)

Una vista web con las páginas de HDN ID Accesible y un puente nativo (`window.HdnPuente`) para lo que la web no puede hacer:

- leer el chip del DNI (PACE con CAN, jMRTD);
- comprobar la firma del Estado sobre los datos;
- vibrar en cualquier móvil.

La app no pide permiso de Internet: los datos del DNI no salen del móvil.

## Compilar y abrir

1. Compila la web, que la app copia dentro de sí al compilar:
   ```bash
   cd web && npm ci && npm run build
   ```
2. Abre la carpeta `android/` en Android Studio (Koala o posterior; usa Gradle 8.7 y AGP 8.5).
3. Conecta un Android con NFC (8.0 o posterior) y pulsa Run.

La app abre la página mínima de lectura (`web/demo/lectura.html`).

## Probar la lectura (criterio del ticket 02)

1. Activa el NFC del móvil y, para probarlo como una persona ciega, TalkBack.
2. Escribe el CAN del DNI del escenario y pulsa «Leer el DNI». El CAN se queda guardado en el móvil.
3. Quita la funda y apoya el DNI en la parte de atrás del móvil, donde está la antena NFC: suele estar en el centro o cerca de la cámara.
4. Al detectar el chip, el móvil vibra y dice «Chip encontrado. No lo muevas.». Al terminar, dice «DNI verificado: …» o «DNI leído: …».
5. La página cuenta las lecturas seguidas sin fallo y cuánto tarda cada una. Hacen falta **diez seguidas** para hacerla en directo.

## «DNI verificado» o «DNI leído»

Solo dice «verificado» si se cumplen tres cosas:

- el resumen del DG1 coincide con el del EF.SOD;
- la firma del EF.SOD es válida;
- el certificado que la firma está firmado por un CSCA de España.

Esos certificados hay que ponerlos en `app/src/main/assets/csca/` (ver el `LEEME.md` de esa carpeta). Sin ellos, la app dice «DNI leído».

## Lo que hay dentro

| Archivo | Qué hace |
|---|---|
| `MainActivity.kt` | Vista web que sirve `assets/` como `https://appassets.androidplatform.net/assets/…`, sin acceso a archivos ni a Internet. Solo abre páginas de la propia app. |
| `PuenteHdn.kt` | `window.HdnPuente`: estado del NFC, leer y cancelar, vibrar, guardar el CAN. El contrato con la web está en `web/src/nativo.ts`. |
| `LectorDni.kt` | Lectura del chip: PACE con el CAN, DG1 y EF.SOD. Avisa de «chip detectado» (solo si es un DNI) y de «leyendo» (el CAN lo ha abierto). Distingue el DNI separado, el CAN incorrecto y otros errores. |
| `ComprobacionFirma.kt` | Las tres comprobaciones de la firma («passive authentication» de ICAO). |
| `Criptografia.kt` | Bouncy Castle completo: el DNI usa curvas Brainpool que el de Android no trae. |
| `Vibracion.kt` | Reproduce el patrón que le manda la web (los patrones están en `web/src/logica.ts`). |

## Si no compila o no lee

Esta app se escribió sin poder compilarla, porque en el entorno donde se hizo no había SDK de Android. Lo más probable es que falle en estos puntos:

- **Versión de jMRTD.** Está fijada en la 0.7.42, junto con `scuba-sc-android` 0.0.26.
- **Clases de Bouncy Castle duplicadas.** El `build.gradle.kts` ya excluye las de `jdk15on`.
- **«PACE failed» con el CAN bien escrito.** Revisa que se llame a `Criptografia.instalarBouncyCastle()` antes de leer.
- **Detalle del fallo.** Logcat lo muestra con las etiquetas `HdnLectorDni` y `HdnFirma`.
