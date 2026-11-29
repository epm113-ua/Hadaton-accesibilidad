// Datos personales a partir del DG1 del chip del DNI (ICAO Doc 9303).
// El DG1 es 61 L { 5F1F L <MRZ> } y la MRZ del DNI es TD1: tres líneas de 30 caracteres.
// La MRZ va en mayúsculas y sin tildes: «Martín» llega como «MARTIN».
import type { DatosChip } from './puertos';

function bytesDesdeBase64(base64: string): Uint8Array {
  const binario = atob(base64);
  return Uint8Array.from(binario, (c) => c.charCodeAt(0));
}

/** Lee una etiqueta BER-TLV en la posición dada y devuelve dónde empieza y acaba su valor. */
function leerTlv(bytes: Uint8Array, posicion: number, etiqueta: number[]): { inicio: number; fin: number } {
  etiqueta.forEach((b, i) => {
    if (bytes[posicion + i] !== b) throw new Error('El DG1 no tiene la estructura esperada.');
  });
  let i = posicion + etiqueta.length;
  const primero = bytes[i++];
  let largo = primero;
  if (primero & 0x80) {
    largo = 0;
    for (let n = primero & 0x7f; n > 0; n--) largo = (largo << 8) | bytes[i++];
  }
  if (i + largo > bytes.length) throw new Error('El DG1 está cortado.');
  return { inicio: i, fin: i + largo };
}

const PARTICULAS = new Set(['DE', 'DEL', 'LA', 'LAS', 'LOS', 'Y', 'I']);

/** «MARIA<DEL<CARMEN» → «Maria del Carmen» */
function nombrePropio(partes: string[]): string {
  return partes
    .map((p, i) => (i > 0 && PARTICULAS.has(p) ? p.toLowerCase() : p.charAt(0) + p.slice(1).toLowerCase()))
    .join(' ');
}

/** AAMMDD → AAAA-MM-DD. Nacimiento: el siglo que no deja la fecha en el futuro. Caducidad: siempre 20AA. */
function fechaMrz(aammdd: string, tipo: 'nacimiento' | 'caducidad', hoy: Date): string {
  const aa = Number(aammdd.slice(0, 2));
  const actual = hoy.getUTCFullYear() % 100;
  const siglo = tipo === 'caducidad' || aa <= actual ? 2000 : 1900;
  return `${siglo + aa}-${aammdd.slice(2, 4)}-${aammdd.slice(4, 6)}`;
}

const sinRelleno = (campo: string) => campo.replace(/<+$/, '').replace(/</g, ' ').trim();

export function datosDesdeDg1(dg1Base64: string, hoy: Date = new Date()): DatosChip {
  const bytes = bytesDesdeBase64(dg1Base64);
  const exterior = leerTlv(bytes, 0, [0x61]);
  const mrz = leerTlv(bytes, exterior.inicio, [0x5f, 0x1f]);
  const texto = String.fromCharCode(...bytes.slice(mrz.inicio, mrz.fin));
  if (texto.length !== 90 || !texto.startsWith('I')) throw new Error('La MRZ no es la de un DNI (TD1).');

  const [linea1, linea2, linea3] = [texto.slice(0, 30), texto.slice(30, 60), texto.slice(60, 90)];
  const [apellidos, nombre = ''] = linea3.split('<<');
  const partesApellidos = apellidos.split('<').filter(Boolean);
  const partesNombre = nombre.split('<').filter(Boolean);
  // La MRZ no separa los dos apellidos. Las partículas iniciales van con la palabra que las sigue
  // («DE LA FUENTE GARCIA» → «De la Fuente» y «Garcia»). Con apellidos compuestos sin partícula puede fallar.
  const finPrimero = partesApellidos.findIndex((p) => !PARTICULAS.has(p)) + 1 || partesApellidos.length;

  return {
    nombre: nombrePropio(partesNombre),
    primerApellido: nombrePropio(partesApellidos.slice(0, finPrimero)),
    segundoApellido: nombrePropio(partesApellidos.slice(finPrimero)),
    numeroDni: sinRelleno(linea1.slice(15, 30)),
    fechaNacimiento: fechaMrz(linea2.slice(0, 6), 'nacimiento', hoy),
    caducidad: fechaMrz(linea2.slice(8, 14), 'caducidad', hoy),
    nacionalidad: linea2.slice(15, 18),
  };
}
