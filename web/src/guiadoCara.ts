// Guiado de la cara (ticket 03): con la posición de la cara en cada fotograma, dice a la persona cómo mover el móvil,
// vibra según lo cerca que está de la posición buena y, cuando la mantiene, graba el vídeo sola.
import { DURACION_VIDEO_MS, PATRONES, prioridadDe } from './logica';
import type { Anunciador, PosicionCara, Ritmo, Senal, Vibrador, VideoAbierto } from './puertos';

export interface OpcionesGuiado {
  /** La vídeo-identificación ya abierta. El guiado no la cierra: lo hace quien la abrió. */
  video: Omit<VideoAbierto, 'cerrar'>;
  anunciador: Anunciador;
  vibrador: Vibrador;
  /** Reloj en milisegundos; los tests lo sustituyen. */
  ahora?: () => number;
  /**
   * Si es false, al terminar el vídeo no dice «Listo.» ni vibra: lo hace quien recibe el resultado (el recorrido, que
   * pasa a «Hemos recibido tu identificación»), para que no se pisen dos avisos. Por defecto, true.
   */
  avisarAlTerminar?: boolean;
  /**
   * El pitido de guía de cada fotograma: más rápido cuanto más cerca de la posición buena, un tic por segundo mientras
   * graba y apagado al terminar.
   */
  alRitmo?: (ritmo: Ritmo) => void;
}

export interface EventosGuiado {
  /** El vídeo ya está grabado, con la cara bien colocada al terminar. La referencia la da la vídeo-identificación. */
  resultado: { referencia: string };
  /** Tras dos niveles de ayuda sin avanzar, se ofrece hablar con una persona (la página muestra cómo). */
  ayudaHumana: Record<string, never>;
}

export interface Guiado {
  escuchar<T extends keyof EventosGuiado>(tipo: T, fn: (evento: EventosGuiado[T]) => void): () => void;
  /** Deja de seguir la cara y no dice nada más. */
  cancelar(): void;
}

/** Posición buena: cara en el centro de la imagen y con un ancho razonable. «Casi» es hasta el doble de margen. */
const TOLERANCIA = { x: 0.1, y: 0.12 };
const ANCHO = { min: 0.28, max: 0.6 };
const MARGEN_ANCHO_CASI = 0.08;

/** Entre dos avisos (y entre dos vibraciones iguales) pasan al menos 2 s: no se pisan con TalkBack. */
const ENTRE_AVISOS_MS = 2000;
const MANTENER_MS = 1000;
const SIN_AVANCE_MS = 15000;

/** Ayuda progresiva: dos niveles y después se ofrece una persona. Nunca se acaba el tiempo. */
const AYUDA = [
  'Sujeta el móvil con el brazo estirado, a la altura de los ojos.',
  'Apoya los codos en la mesa y mueve el móvil despacio.',
  'Si quieres, te ayuda una persona: pulsa «Hablar con una persona».',
];

type Indicacion = 'sinCara' | 'derecha' | 'izquierda' | 'subir' | 'bajar' | 'acercar' | 'alejar' | 'quieto';
type Categoria = 'sinCara' | 'fuera' | 'casi' | 'bien';

const AVISOS: Record<Indicacion, string> = {
  sinCara: 'No veo tu cara. Pon el móvil frente a tus ojos.',
  derecha: 'Mueve el móvil a tu derecha.',
  izquierda: 'Mueve el móvil a tu izquierda.',
  subir: 'Sube un poco el móvil.',
  bajar: 'Baja un poco el móvil.',
  acercar: 'Acerca el móvil a tu cara.',
  alejar: 'Aleja un poco el móvil.',
  quieto: 'No te muevas.',
};

/** El pitido de guía de cada categoría. */
const RITMO_DE: Record<Categoria, Ritmo> = { sinCara: 'buscando', fuera: 'lejos', casi: 'cerca', bien: 'centrado' };

/** Vibración al entrar en cada categoría. Fuera de la posición, cada indicación lleva la de «atención». */
const SENAL_DE: Record<Categoria, Senal | null> = { sinCara: 'buscando', fuera: null, casi: 'cerca', bien: 'quieto' };

/**
 * Cuánto ha avanzado la persona: primero cuenta la categoría y, dentro de ella, qué falta por corregir
 * (lado, luego altura, luego distancia). Superar el mejor avance alcanzado retrasa la ayuda.
 */
const RANGO: Record<Categoria, number> = { sinCara: 0, fuera: 1, casi: 2, bien: 3 };
const PENDIENTE: Record<Indicacion, number> = {
  sinCara: 0, derecha: 1, izquierda: 1, subir: 2, bajar: 2, acercar: 3, alejar: 3, quieto: 4,
};
const avance = (categoria: Categoria, indicacion: Indicacion) => RANGO[categoria] * 10 + PENDIENTE[indicacion];

/** Categorías en las que el vídeo puede terminar: con la cara bien o casi bien (se admite algo de balanceo). */
const CARA_COLOCADA: ReadonlySet<Categoria> = new Set(['bien', 'casi']);

/**
 * Qué tiene que hacer la persona: primero el lado, luego la altura y por último la distancia.
 * La imagen no está en espejo: si la cara sale a la izquierda (x < 0,5), la persona está a la derecha del móvil.
 * Si la cara sale arriba, el móvil está bajo.
 */
function indicacionPara(cara: PosicionCara | null): Indicacion {
  if (!cara) return 'sinCara';
  const dx = cara.x - 0.5;
  const dy = cara.y - 0.5;
  if (Math.abs(dx) > TOLERANCIA.x) return dx < 0 ? 'derecha' : 'izquierda';
  if (Math.abs(dy) > TOLERANCIA.y) return dy < 0 ? 'subir' : 'bajar';
  if (cara.ancho < ANCHO.min) return 'acercar';
  if (cara.ancho > ANCHO.max) return 'alejar';
  return 'quieto';
}

function categoriaDe(cara: PosicionCara | null, indicacion: Indicacion): Categoria {
  if (!cara) return 'sinCara';
  if (indicacion === 'quieto') return 'bien';
  const casi =
    Math.abs(cara.x - 0.5) <= 2 * TOLERANCIA.x &&
    Math.abs(cara.y - 0.5) <= 2 * TOLERANCIA.y &&
    cara.ancho >= ANCHO.min - MARGEN_ANCHO_CASI &&
    cara.ancho <= ANCHO.max + MARGEN_ANCHO_CASI;
  return casi ? 'casi' : 'fuera';
}

export function guiarCara(opciones: OpcionesGuiado): Guiado {
  const { video, anunciador, vibrador } = opciones;
  const ahora = opciones.ahora ?? (() => performance.now());
  const oyentes: { [T in keyof EventosGuiado]: Set<(e: EventosGuiado[T]) => void> } = {
    resultado: new Set(),
    ayudaHumana: new Set(),
  };

  let momento: 'guiando' | 'grabando' | 'terminado' = 'guiando';
  // La indicación dicha se recuerda aparte de las ayudas: tras una ayuda, la misma indicación no se repite.
  let ultimaIndicacion: Indicacion | null = null;
  let ultimoAvisoEn = -Infinity;
  const vibradaEn: Partial<Record<Senal, number>> = {};
  let ultimaCategoria: Categoria | null = null;
  let bienDesde: number | null = null;
  let mejorAvance = 0;
  let ultimoAvance = ahora();
  let nivelAyuda = 0;

  const puedeAvisar = (t: number) => t - ultimoAvisoEn >= ENTRE_AVISOS_MS;

  function decir(texto: string, senal: Senal, conVibracion = true) {
    ultimoAvisoEn = ahora();
    anunciador.anunciar(texto, prioridadDe(senal));
    if (conVibracion) vibrar(senal);
  }

  /** La misma vibración no se repite antes de 2 s: con la cara en un borde no vibra en cada fotograma. */
  function vibrar(senal: Senal) {
    const t = ahora();
    if (t - (vibradaEn[senal] ?? -Infinity) < ENTRE_AVISOS_MS) return;
    vibradaEn[senal] = t;
    vibrador.vibrar(PATRONES[senal], senal);
  }

  /** Sin avanzar durante un rato, sube un nivel de ayuda (como mucho, hasta ofrecer una persona). */
  function ayudarSiHaceFalta(categoria: Categoria, indicacion: Indicacion, t: number) {
    const ahoraAvance = avance(categoria, indicacion);
    if (ahoraAvance > mejorAvance) {
      mejorAvance = ahoraAvance;
      ultimoAvance = t;
      nivelAyuda = 0;
      return;
    }
    if (nivelAyuda >= AYUDA.length || t - ultimoAvance < SIN_AVANCE_MS || !puedeAvisar(t)) return;
    decir(AYUDA[nivelAyuda], 'atencion');
    nivelAyuda += 1;
    ultimoAvance = t;
    if (nivelAyuda === AYUDA.length) oyentes.ayudaHumana.forEach((fn) => fn({}));
  }

  function alPosicion(cara: PosicionCara | null) {
    const t = ahora();
    const indicacion = indicacionPara(cara);
    const categoria = categoriaDe(cara, indicacion);
    if (momento === 'grabando') ultimaCategoria = categoria;
    if (momento !== 'guiando') return;
    opciones.alRitmo?.(RITMO_DE[categoria]);

    let vibrada = false;
    if (categoria !== ultimaCategoria) {
      ultimaCategoria = categoria;
      const senal = SENAL_DE[categoria];
      if (senal) {
        vibrar(senal);
        vibrada = true;
      }
    }

    if (indicacion !== ultimaIndicacion && puedeAvisar(t)) {
      ultimaIndicacion = indicacion;
      decir(AVISOS[indicacion], SENAL_DE[categoria] ?? 'atencion', !vibrada);
    }
    ayudarSiHaceFalta(categoria, indicacion, t);

    // Solo se cuenta el segundo quieta cuando ya se le ha dicho «No te muevas».
    if (categoria !== 'bien' || ultimaIndicacion !== 'quieto') {
      bienDesde = null;
      return;
    }
    bienDesde ??= t;
    if (t - bienDesde >= MANTENER_MS) grabar();
  }

  /** Vuelve a guiar desde cero tras un vídeo que no vale: la siguiente indicación se dice aunque sea la misma. */
  function volverAGuiar(aviso: string) {
    momento = 'guiando';
    ultimaIndicacion = null;
    ultimaCategoria = null;
    bienDesde = null;
    ultimoAvance = ahora();
    decir(aviso, 'error');
  }

  function grabar() {
    momento = 'grabando';
    opciones.alRitmo?.('reloj');
    decir(`Grabando. Son ${DURACION_VIDEO_MS / 1000} segundos.`, 'atencion');
    video.grabar(DURACION_VIDEO_MS).then(
      ({ referencia }) => {
        if (momento !== 'grabando') return;
        // El vídeo solo termina si al acabar hay una cara bien colocada.
        if (!ultimaCategoria || !CARA_COLOCADA.has(ultimaCategoria)) {
          volverAGuiar('Te has movido durante el vídeo. Vamos a repetirlo.');
          return;
        }
        terminar();
        if (opciones.avisarAlTerminar ?? true) decir('Listo.', 'hecho');
        oyentes.resultado.forEach((fn) => fn({ referencia }));
      },
      () => {
        if (momento === 'grabando') volverAGuiar('No se ha podido grabar el vídeo. Vamos a intentarlo otra vez.');
      },
    );
  }

  const dejarDeSeguir = video.seguirCara(alPosicion);
  function terminar() {
    momento = 'terminado';
    opciones.alRitmo?.('apagado');
    dejarDeSeguir();
  }

  return {
    escuchar(tipo, fn) {
      oyentes[tipo].add(fn);
      return () => oyentes[tipo].delete(fn);
    },
    cancelar() {
      if (momento !== 'terminado') terminar();
    },
  };
}
