// Lo que «ve» la cámara del CAN en las pruebas: líneas de texto de un DNI inventado, con su posición en la imagen.
import type { LineaTexto } from '../src/puertos';

const linea = (texto: string, x: number, y: number, ancho = 0.2, alto = 0.025): LineaTexto => ({ texto, x, y, ancho, alto });

/** Anverso entero y centrado, con el CAN abajo a la derecha. */
export const ANVERSO: LineaTexto[] = [
  linea('ESPAÑA', 0.22, 0.32, 0.16),
  linea('DOCUMENTO NACIONAL DE IDENTIDAD', 0.4, 0.32, 0.38),
  linea('APELLIDOS', 0.45, 0.38, 0.12),
  linea('MARTIN PEREZ', 0.45, 0.41, 0.2),
  linea('NOMBRE', 0.45, 0.46, 0.1),
  linea('LUCIA', 0.45, 0.49, 0.1),
  linea('DNI 12345678Z', 0.22, 0.6, 0.2),
  linea('VALIDEZ 02 07 2031', 0.45, 0.56, 0.22),
  linea('123456', 0.66, 0.64, 0.12),
];

/** Reverso: lleva la zona de lectura mecánica (MRZ). */
export const REVERSO: LineaTexto[] = [
  linea('LUGAR DE NACIMIENTO', 0.25, 0.35, 0.3),
  linea('MADRID', 0.25, 0.39, 0.12),
  linea('IDESPBAA000589512345678Z<<<<<<', 0.2, 0.55, 0.6),
  linea('9003145F3107022ESP<<<<<<<<<<<6', 0.2, 0.59, 0.6),
  linea('MARTIN<PEREZ<<LUCIA<<<<<<<<<<<', 0.2, 0.63, 0.6),
];

/** El mismo anverso, movido o a otra distancia. */
export const desplazado = (lineas: LineaTexto[], dx: number, dy: number) =>
  lineas.map((l) => ({ ...l, x: l.x + dx, y: l.y + dy }));
export const aEscala = (lineas: LineaTexto[], factor: number) =>
  lineas.map((l) => ({ ...l, x: 0.5 + (l.x - 0.5) * factor, y: 0.5 + (l.y - 0.5) * factor, ancho: l.ancho * factor, alto: l.alto * factor }));
export const cambiarCan = (lineas: LineaTexto[], texto: string, x = 0.66, y = 0.64) =>
  [...lineas.filter((l) => l.texto !== '123456'), { texto, x, y, ancho: 0.12, alto: 0.025 }];
