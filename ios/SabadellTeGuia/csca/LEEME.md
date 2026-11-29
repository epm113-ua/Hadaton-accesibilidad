# Certificados CSCA de España (iPhone)

Para que la app diga «DNI verificado», la firma del chip tiene que estar hecha con un certificado que firme un CSCA de España. Pon aquí esos certificados en un solo archivo PEM llamado `masterList.pem` (los mismos que en Android, `android/app/src/main/assets/csca/`).

Sin ese archivo, la app lee el chip igual pero dice «DNI leído», nunca «DNI verificado».
