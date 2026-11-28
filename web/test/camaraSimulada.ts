// Vídeo-identificación y reloj simulados para el guiado de la cara: el test decide qué cara «ve» la cámara y cuándo.
import type { PosicionCara, VideoIdentificacion } from '../src/puertos';
import { esperar, piezasSimuladas } from './piezas';

export function camaraSimulada() {
  let alPosicion: ((cara: PosicionCara | null) => void) | null = null;
  let siguiendo = false;
  const grabaciones: { duracionMs: number; terminar(referencia: string): Promise<void>; fallar(): Promise<void> }[] = [];
  let ahora = 0;

  const video: VideoIdentificacion = {
    seguirCara(fn) {
      alPosicion = fn;
      siguiendo = true;
      return () => {
        siguiendo = false;
      };
    },
    grabar: (duracionMs) =>
      new Promise((resolve, reject) => {
        grabaciones.push({
          duracionMs,
          terminar: async (referencia) => {
            resolve({ referencia });
            await esperar();
          },
          fallar: async () => {
            reject(new Error('La cámara ha dejado de grabar.'));
            await esperar();
          },
        });
      }),
  };

  return {
    video,
    grabaciones,
    reloj: () => ahora,
    siguiendo: () => siguiendo,
    /** Pasa el tiempo y la cámara entrega un fotograma con esa cara (o ninguna). */
    fotograma(cara: PosicionCara | null, tras = 125) {
      ahora += tras;
      if (siguiendo) alPosicion?.(cara);
    },
  };
}

export const CENTRADA: PosicionCara = { x: 0.5, y: 0.5, ancho: 0.42 };

export function montarGuiado() {
  const piezas = piezasSimuladas();
  const camara = camaraSimulada();
  const { anunciador, vibrador } = piezas.puertos;
  return { piezas, camara, opciones: { video: camara.video, anunciador, vibrador, ahora: camara.reloj } };
}
