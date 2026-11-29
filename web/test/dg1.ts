// Construye un DG1 como el del chip del DNI (ICAO Doc 9303): 61 L { 5F1F L <MRZ de 90 caracteres> }.

/** MRZ TD1 (DNI) de 3 líneas de 30 caracteres, de Lucía Martín Pérez, con datos de ejemplo. */
export const MRZ_LUCIA =
  'IDESPBAA000589512345678Z<<<<<<' + // tipo, país, número de soporte, control, DNI
  '9003141F3107024ESP<<<<<<<<<<<0' + // nacimiento, control, sexo, caducidad, control, nacionalidad
  'MARTIN<PEREZ<<LUCIA<<<<<<<<<<<'; // apellidos << nombre

export function dg1Base64(mrz: string): string {
  const texto = [...mrz].map((c) => c.charCodeAt(0));
  const interior = [0x5f, 0x1f, texto.length, ...texto];
  const bytes = [0x61, interior.length, ...interior];
  return btoa(String.fromCharCode(...bytes));
}
