// Cámara frontal en el navegador (o en la vista web de la app): imagen de getUserMedia, cara detectada con
// MediaPipe en el propio móvil y vídeo grabado con MediaRecorder. Nada se envía a ningún servidor.
// Solo los tipos: el código de MediaPipe lo carga la página con <script> y deja FaceDetection en window.
import type { FaceDetection } from '@mediapipe/face_detection';
import type { PosicionCara, VideoIdentificacion } from './puertos';

export interface OpcionesCamaraWeb {
  /** Elemento <video> donde se ve la imagen (la página lo muestra en espejo, como un selfie). */
  video: HTMLVideoElement;
  /** Carpeta servida con los archivos de @mediapipe/face_detection (la copia «npm run build» a dist/mediapipe). */
  rutaMediapipe: string;
  /** Fotogramas analizados por segundo. Con 8 basta para guiar y no calienta el móvil. */
  fotogramasPorSegundo?: number;
}

/** Vídeo-identificación de la demo: abrirla es crearla con abrirCamaraFrontal. */
export interface CamaraFrontalWeb extends VideoIdentificacion {
  /** Apaga la cámara y libera el detector. */
  cerrar(): void;
}

/** Abre la cámara frontal. Hay que llamarla tras un gesto de la persona (pulsar un botón). */
export async function abrirCamaraFrontal(opciones: OpcionesCamaraWeb): Promise<CamaraFrontalWeb> {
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
