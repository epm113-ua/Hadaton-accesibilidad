// Copia a dist/mediapipe los archivos de MediaPipe Face Detection que necesita la cámara frontal.
// Se sirven desde la propia página (o desde la app): la detección no descarga nada de Internet.
import { cpSync, mkdirSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const origen = 'node_modules/@mediapipe/face_detection';
const destino = 'dist/mediapipe';
mkdirSync(destino, { recursive: true });

// Modelo de corto alcance (cara a menos de 2 m), el cargador y los binarios WebAssembly.
const necesarios = (archivo) =>
  archivo === 'face_detection.js' ||
  archivo.startsWith('face_detection_short') ||
  archivo.startsWith('face_detection_solution_');

const copiados = readdirSync(origen).filter(necesarios);
for (const archivo of copiados) cpSync(join(origen, archivo), join(destino, archivo));
console.log(`MediaPipe: ${copiados.length} archivos en ${destino}`);
