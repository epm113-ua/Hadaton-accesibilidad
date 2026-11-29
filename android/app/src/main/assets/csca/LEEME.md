# Certificados raíz del país (CSCA)

Para que la app diga «DNI verificado», la firma del chip tiene que llegar hasta un certificado raíz de España (CSCA). Si esta carpeta no tiene ninguno, la lectura funciona igual, pero la app dirá siempre «DNI leído», que es lo honesto.

## Qué poner aquí

Uno o varios certificados CSCA de España (C=ES), en DER (`.cer`, `.der`) o PEM (`.pem`, `.crt`). Se cargan todos los archivos de esta carpeta, salvo los `.md`.

## De dónde sacarlos

Los CSCA de cada país se publican en las «Master List» de CSCA:

- la Master List alemana que publica la BSI en su web;
- el directorio de claves públicas de la OACI (ICAO PKD).

Una Master List es una firma CMS que contiene los certificados. Hay que sacar los de España (C=ES) y guardarlos aquí.

## Cómo comprobar que funciona

Al leer un DNI, Logcat (etiqueta `HdnFirma`) muestra las tres comprobaciones: `Resumen DG1: true · Firma SOD: true · Certificado del país: true`. Si la última sale `false`, falta el CSCA que firmó ese DNI.
