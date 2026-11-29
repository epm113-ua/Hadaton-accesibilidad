// Piezas simuladas para los tests: registran lo que la persona percibe (avisos y vibraciones)
// y dejan que el test decida cuándo responde el chip o termina el vídeo.
import { arrancar, type Configuracion } from '../src/index';
import type {
  AperturaVideo,
  AvisosLectura,
  DatosChip,
  EstadoNfc,
  FalloCamara,
  LecturaChip,
  LineaTexto,
  PosicionCara,
  Prioridad,
  Puertos,
  VideoAbierto,
} from '../src/puertos';

/** Lo que Lucía escribió en el paso 2 del alta: coincide con su DNI. */
export const PASO2_LUCIA = { nombre: 'Lucía', primerApellido: 'Martín', segundoApellido: 'Pérez', fechaNacimiento: '1990-03-14', nacionalidad: 'ESP' };

/** Tras una lectura fallida, el chip se vuelve a buscar cuando acaba la vibración de error. */
export const trasLaVibracionDeError = () => new Promise((r) => setTimeout(r, 600));

/** Cara en el centro de la imagen y a buena distancia: la posición buena del guiado. */
export const CARA_BIEN: PosicionCara = { x: 0.5, y: 0.5, ancho: 0.42 };

export const LUCIA: DatosChip = {
  nombre: 'Lucía',
  primerApellido: 'Martín',
  segundoApellido: 'Pérez',
  numeroDni: '12345678Z',
  fechaNacimiento: '1990-03-14',
  caducidad: '2031-07-02',
  nacionalidad: 'ESP',
};

interface LecturaPendiente {
  can: string;
  avisos: AvisosLectura;
  responder(r: LecturaChip): Promise<void>;
}

export function piezasSimuladas() {
  const anuncios: { texto: string; prioridad: Prioridad }[] = [];
  const vibraciones: number[][] = [];
  const lecturas: LecturaPendiente[] = [];
  const grabaciones: { terminar(referencia: string): Promise<void> }[] = [];
  let cancelaciones = 0;
  let ajustesAbiertos = 0;
  /** La cámara del CAN: qué «ve» la decide el test. */
  const camara = {
    abierta: false,
    aperturas: 0,
    alVer: (_: LineaTexto[]) => {},
    alFallar: (_: FalloCamara) => {},
    ver(lineas: LineaTexto[]) {
      if (camara.abierta) camara.alVer(lineas);
    },
    fallar(motivo: FalloCamara) {
      if (camara.abierta) camara.alFallar(motivo);
    },
  };
  /** La cámara frontal de la vídeo-identificación: qué cara «ve» y cómo se abre lo decide el test. */
  const video = {
    abierta: false,
    aperturas: 0,
    /** Cómo acaba la próxima apertura: abierta, con un fallo, con una excepción o pendiente hasta completarApertura(). */
    proximaApertura: 'ok' as 'ok' | 'pendiente' | 'excepcion' | FalloCamara,
    completarApertura: () => {},
    alPosicion: null as ((cara: PosicionCara | null) => void) | null,
    verCara(cara: PosicionCara | null) {
      if (video.abierta) video.alPosicion?.(cara);
    },
  };
  const videoAbierto: VideoAbierto = {
    seguirCara(fn) {
      video.alPosicion = fn;
      return () => {
        if (video.alPosicion === fn) video.alPosicion = null;
      };
    },
    grabar: () =>
      new Promise((resolve) => {
        grabaciones.push({ terminar: async (referencia) => { resolve({ referencia }); await esperar(); } });
      }),
    cerrar: () => {
      video.abierta = false;
      video.alPosicion = null;
    },
  };
  const abrirVideo = (): AperturaVideo => {
    video.abierta = true;
    return { ok: true, video: videoAbierto };
  };
  let nfc: EstadoNfc = 'activado';

  const puertos: Puertos = {
    anunciador: { anunciar: (texto, prioridad) => void anuncios.push({ texto, prioridad }) },
    vibrador: { vibrar: (patron) => void vibraciones.push([...patron]) },
    lectorChip: {
      leer: (can, avisos) =>
        new Promise<LecturaChip>((resolve) => {
          lecturas.push({ can, avisos, responder: async (r) => { resolve(r); await esperar(); } });
        }),
      cancelar: () => void cancelaciones++,
      estadoNfc: () => nfc,
      abrirAjustesNfc: () => void ajustesAbiertos++,
    },
    camaraCan: {
      abrir(alVer, alFallar) {
        Object.assign(camara, { abierta: true, alVer, alFallar });
        camara.aperturas++;
        return () => void (camara.abierta = false);
      },
    },
    videoIdentificacion: {
      abrir() {
        video.aperturas++;
        const como = video.proximaApertura;
        if (como === 'pendiente') return new Promise((resolve) => (video.completarApertura = () => resolve(abrirVideo())));
        if (como === 'excepcion') return Promise.reject(new Error('El proveedor de identificación no responde.'));
        return Promise.resolve(como === 'ok' ? abrirVideo() : { ok: false, motivo: como });
      },
    },
  };

  return {
    puertos,
    anuncios,
    vibraciones,
    lecturas,
    grabaciones,
    cancelaciones: () => cancelaciones,
    ajustesAbiertos: () => ajustesAbiertos,
    camara,
    video,
    ponerNfc: (estado: EstadoNfc) => void (nfc = estado),
    ultimoAnuncio: () => anuncios[anuncios.length - 1],
    ultimaVibracion: () => vibraciones[vibraciones.length - 1],
  };
}

/** Deja que terminen las promesas pendientes. */
export const esperar = () => new Promise((r) => setTimeout(r, 0));

export function boton(contenedor: HTMLElement, texto: string): HTMLButtonElement {
  const b = [...contenedor.querySelectorAll('button')].find((x) => x.textContent?.trim() === texto);
  if (!b) throw new Error(`No hay ningún botón «${texto}». Hay: ${[...contenedor.querySelectorAll('button')].map((x) => x.textContent?.trim()).join(', ')}`);
  return b;
}

export function titulo(contenedor: HTMLElement): string {
  return contenedor.querySelector('h1')?.textContent?.trim() ?? '';
}

export function escribir(campo: HTMLInputElement, valor: string) {
  campo.value = valor;
  campo.dispatchEvent(new Event('input', { bubbles: true }));
}

/** Arranca la identificación en una página vacía con piezas simuladas. */
export function montar(opciones: Omit<Configuracion, 'puertos'> = {}) {
  document.body.innerHTML = '<main id="paso"></main>';
  const contenedor = document.getElementById('paso')!;
  const piezas = piezasSimuladas();
  const sesion = arrancar(contenedor, { puertos: piezas.puertos, ...opciones });
  return { contenedor, piezas, sesion };
}

type Piezas = ReturnType<typeof piezasSimuladas>;

/**
 * El guiado de la cara mide el tiempo con performance.now(): en los tests es un reloj falso que solo avanza cuando se
 * le pide. Hay que ponerlo antes de que se abra la cámara frontal (si el test ya usa relojes falsos, que lo incluyan).
 */
export function relojDelVideo() {
  if (!vi.isFakeTimers()) vi.useFakeTimers({ toFake: ['performance'] });
}

/** Tras pulsar «Empezar el vídeo», la cámara frontal ve la cara bien colocada un segundo: el vídeo se graba solo. */
export async function colocarLaCara(piezas: Piezas) {
  relojDelVideo();
  await esperar(); // la cámara termina de abrirse
  piezas.video.verCara(CARA_BIEN);
  vi.advanceTimersByTime(1000);
  piezas.video.verCara(CARA_BIEN);
}

/** Desde «Ahora, un breve vídeo»: empieza el vídeo, se coloca la cara y el vídeo se graba entero. */
export async function grabarElVideo(contenedor: HTMLElement, piezas: Piezas, referencia = 'video-1') {
  boton(contenedor, 'Empezar el vídeo').click();
  await colocarLaCara(piezas);
  await piezas.grabaciones[piezas.grabaciones.length - 1].terminar(referencia);
}

/** Del inicio a «Acerca tu DNI al móvil» con el CAN 123456. */
export async function hastaAcercarElDni(contenedor: HTMLElement, can = '123456') {
  boton(contenedor, 'Empezar').click();
  escribir(contenedor.querySelector<HTMLInputElement>('input')!, can);
  boton(contenedor, 'Continuar').click();
  await esperar();
}
