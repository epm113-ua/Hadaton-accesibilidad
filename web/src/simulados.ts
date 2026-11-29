// Puertos simulados para la demo en el navegador: un chip y un vídeo que responden solos, con datos de ejemplo.
// Los tickets 02 (lectura real del chip) y 03 (guiado de la cara) los sustituyen por los de verdad.
import { motivoPorNfc } from './logica';
import type { CamaraCan, DatosChip, EstadoNfc, LectorChip, MotivoSinLectura, VideoIdentificacion } from './puertos';

export const DATOS_DE_EJEMPLO: DatosChip = {
  nombre: 'Lucía',
  primerApellido: 'Martín',
  segundoApellido: 'Pérez',
  numeroDni: '12345678Z',
  fechaNacimiento: '1990-03-14',
  caducidad: '2031-07-02',
  nacionalidad: 'ESP',
};

const pausa = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

export interface OpcionesLectorSimulado {
  firmaComprobada?: boolean;
  datos?: DatosChip;
  /** Fallos que da cada lectura, en orden, antes de leer bien (para ensayar los avisos). */
  fallos?: MotivoSinLectura[];
  /** Estado inicial del NFC. «Abrir ajustes» lo activa, como si la persona lo encendiera. */
  nfc?: EstadoNfc;
}

/** El chip «aparece» al cabo de un momento y se lee unos segundos después. */
export function lectorChipSimulado(opciones: OpcionesLectorSimulado = {}): LectorChip {
  // Cada lectura tiene su número: cancelar (o empezar otra) deja sin efecto la anterior.
  let lecturaActual = 0;
  let nfc: EstadoNfc = opciones.nfc ?? 'activado';
  const fallos = [...(opciones.fallos ?? [])];
  return {
    async leer(_can, avisos) {
      const esta = ++lecturaActual;
      const parada = () => esta !== lecturaActual;
      if (nfc !== 'activado') return { ok: false, motivo: motivoPorNfc(nfc) };
      await pausa(2000);
      if (parada()) return { ok: false, motivo: 'cancelada' };
      avisos.chipDetectado();
      await pausa(800);
      if (parada()) return { ok: false, motivo: 'cancelada' };
      avisos.leyendo?.();
      await pausa(1700);
      if (parada()) return { ok: false, motivo: 'cancelada' };
      const fallo = fallos.shift();
      if (fallo) return { ok: false, motivo: fallo };
      return { ok: true, datos: opciones.datos ?? DATOS_DE_EJEMPLO, firmaComprobada: opciones.firmaComprobada ?? true };
    },
    cancelar() {
      lecturaActual++;
    },
    estadoNfc: () => nfc,
    abrirAjustesNfc() {
      if (nfc === 'apagado') nfc = 'activado';
    },
  };
}

/**
 * Cámara del CAN simulada: primero no ve nada, luego el reverso y después el anverso de un DNI de ejemplo (CAN 123456),
 * una imagen cada medio segundo.
 */
export function camaraCanSimulada(): CamaraCan {
  const linea = (texto: string, x: number, y: number, ancho: number) => ({ texto, x, y, ancho, alto: 0.025 });
  const REVERSO = [linea('IDESPBAA000589512345678Z<<<<<<', 0.2, 0.55, 0.6), linea('MARTIN<PEREZ<<LUCIA<<<<<<<<<<<', 0.2, 0.6, 0.6)];
  const ANVERSO = [
    linea('DOCUMENTO NACIONAL DE IDENTIDAD', 0.4, 0.32, 0.38),
    linea('MARTIN PEREZ', 0.45, 0.41, 0.2),
    linea('LUCIA', 0.45, 0.49, 0.1),
    linea('DNI 12345678Z', 0.22, 0.6, 0.2),
    linea('123456', 0.66, 0.64, 0.12),
  ];
  const IMAGENES = [[], [], [], [], REVERSO, REVERSO, REVERSO, REVERSO, REVERSO, ANVERSO, ANVERSO, ANVERSO, ANVERSO, ANVERSO];
  return {
    abrir(alVer) {
      let n = 0;
      const intervalo = setInterval(() => alVer(IMAGENES[Math.min(n++, IMAGENES.length - 1)]), 500);
      return () => clearInterval(intervalo);
    },
  };
}

/** Vídeo simulado: «ve» una cara bien colocada ocho veces por segundo y tarda en grabar lo que se le pide. */
export function videoSimulado(): VideoIdentificacion {
  return {
    seguirCara(alPosicion) {
      const intervalo = setInterval(() => alPosicion({ x: 0.5, y: 0.5, ancho: 0.42 }), 125);
      return () => clearInterval(intervalo);
    },
    async grabar(duracionMs) {
      await pausa(duracionMs);
      return { referencia: `video-simulado-${Date.now()}` };
    },
  };
}
