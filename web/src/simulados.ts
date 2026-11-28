// Puertos simulados para la demo en el navegador: un chip y un vídeo que responden solos, con datos de ejemplo.
// Los tickets 02 (lectura real del chip) y 03 (guiado de la cara) los sustituyen por los de verdad.
import type { CamaraCan, DatosChip, LectorChip, VideoIdentificacion } from './puertos';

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

/** El chip «aparece» al cabo de un momento y se lee unos segundos después. */
export function lectorChipSimulado(opciones: { firmaComprobada?: boolean; datos?: DatosChip } = {}): LectorChip {
  let cancelado = false;
  return {
    async leer(_can, avisos) {
      cancelado = false;
      await pausa(2000);
      if (cancelado) return { ok: false, motivo: 'error' };
      avisos.chipDetectado();
      await pausa(2500);
      if (cancelado) return { ok: false, motivo: 'error' };
      return { ok: true, datos: opciones.datos ?? DATOS_DE_EJEMPLO, firmaComprobada: opciones.firmaComprobada ?? true };
    },
    cancelar() {
      cancelado = true;
    },
  };
}

export function camaraCanSimulada(): CamaraCan {
  return { leerCan: async () => null };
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
