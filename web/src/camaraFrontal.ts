// Cámara frontal en el navegador (o en la vista web de la app): imagen de getUserMedia, cara detectada con
// MediaPipe en el propio móvil y vídeo grabado con MediaRecorder. Nada se envía a ningún servidor.
// Solo los tipos: el código de MediaPipe lo carga la página con <script> y deja FaceDetection en window.
import type { FaceDetection } from '@mediapipe/face_detection';
import type { PosicionCara, VideoAbierto, VideoIdentificacion } from './puertos';

export interface OpcionesCamaraWeb {
  /** Elemento <video> donde se ve la imagen (la página lo muestra en espejo, como un selfie). */
  video: HTMLVideoElement;
  /** Carpeta servida con los archivos de @mediapipe/face_detection (la copia «npm run build» a dist/mediapipe). */
  rutaMediapipe: string;
  /** Fotogramas analizados por segundo. Con 8 basta para guiar y no calienta el móvil. */
  fotogramasPorSegundo?: number;
}

/**
 * Vídeo-identificación de la demo para el recorrido: cada apertura abre la cámara frontal. Si el navegador (o la app)
 * no da permiso, la apertura termina con «sinPermiso»; con cualquier otro problema, con «error».
 */
export function videoIdentificacionWeb(opciones: OpcionesCamaraWeb): VideoIdentificacion {
  return {
    async abrir() {
      try {
        return { ok: true, video: await abrirCamaraFrontal(opciones) };
      } catch (error) {
        console.error('No se ha podido abrir la cámara frontal.', error);
        const sinPermiso = error instanceof DOMException && (error.name === 'NotAllowedError' || error.name === 'SecurityError');
        return { ok: false, motivo: sinPermiso ? 'sinPermiso' : 'error' };
      }
    },
  };
}

/** Abre la cámara frontal (cerrar() la apaga y libera el detector). Hay que llamarla tras un gesto de la persona. */
export async function abrirCamaraFrontal(opciones: OpcionesCamaraWeb): Promise<VideoAbierto> {
  const { video, rutaMediapipe } = opciones;
  const Detector = (window as unknown as { FaceDetection?: typeof FaceDetection }).FaceDetection;
  if (!Detector) throw new Error('Falta MediaPipe: carga face_detection.js antes de abrir la cámara.');

  const flujo = await navigator.mediaDevices.getUserMedia({
    video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
    audio: false,
  });
  const apagar = () => flujo.getTracks().forEach((pista) => pista.stop());

  let alPosicion: ((cara: PosicionCara | null) => void) | null = null;
  const detector = new Detector({ locateFile: (archivo) => `${rutaMediapipe}/${archivo}` });
  try {
    video.muted = true;
    video.playsInline = true;
    video.srcObject = flujo;
    await video.play();
    // selfieMode: false → coordenadas de la imagen tal como la capta el sensor, sin espejo (ver PosicionCara).
    detector.setOptions({ model: 'short', minDetectionConfidence: 0.5, selfieMode: false });
    detector.onResults(({ detections }) => {
      const caja = detections[0]?.boundingBox;
      alPosicion?.(caja ? { x: caja.xCenter, y: caja.yCenter, ancho: caja.width } : null);
    });
    await detector.initialize();
  } catch (error) {
    // Si el detector no arranca, la cámara no se queda encendida.
    apagar();
    detector.close().catch(() => {});
    throw error;
  }

  let analizando = false;
  const intervalo = window.setInterval(async () => {
    if (!alPosicion || analizando || video.readyState < 2) return;
    analizando = true;
    try {
      await detector.send({ image: video });
    } catch (error) {
      // Un fotograma que no se analiza no para el guiado: el siguiente lo intenta otra vez.
      console.warn('No se ha podido analizar un fotograma.', error);
    } finally {
      analizando = false;
    }
  }, 1000 / (opciones.fotogramasPorSegundo ?? 8));

  return {
    seguirCara(fn) {
      alPosicion = fn;
      return () => {
        if (alPosicion === fn) alPosicion = null;
      };
    },
    grabar(duracionMs) {
      return new Promise((resolve, reject) => {
        const trozos: Blob[] = [];
        const grabadora = new MediaRecorder(flujo);
        grabadora.ondataavailable = (e) => trozos.push(e.data);
        grabadora.onerror = () => reject(new Error('No se ha podido grabar el vídeo.'));
        grabadora.onstop = () => {
          // El vídeo se queda en la memoria de la página; la referencia sirve para verlo o entregarlo al proveedor.
          const blob = new Blob(trozos, { type: grabadora.mimeType });
          resolve({ referencia: URL.createObjectURL(blob) });
        };
        grabadora.start();
        window.setTimeout(() => {
          // Si antes se ha cerrado la cámara, la grabadora ya está parada.
          if (grabadora.state !== 'inactive') grabadora.stop();
        }, duracionMs);
      });
    },
    cerrar() {
      window.clearInterval(intervalo);
      alPosicion = null;
      apagar();
      detector.close().catch(() => {});
    },
  };
}
