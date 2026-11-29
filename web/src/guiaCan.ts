// Captura guiada del anverso para leer el CAN: con las líneas de texto que reconoce la cámara de atrás, se decide qué
// decirle a la persona y qué número vale como CAN. La cámara solo informa; las decisiones se toman aquí.
import { PATRONES, prioridadDe } from './logica';
import type { Anunciador, CamaraCan, FalloCamara, LineaTexto, Ritmo, Senal, Vibrador } from './puertos';

export type IndicacionCan = 'sinDni' | 'reverso' | 'girar' | 'alejar' | 'acercar' | 'centrar' | 'leyendo';

const AVISOS: Record<IndicacionCan, string> = {
  sinDni: 'No veo el DNI. Ponlo en la mesa, con la foto hacia arriba, y el móvil encima.',
  reverso: 'Esa es la parte de atrás. Dale la vuelta al DNI.',
  girar: 'El DNI está del revés. Gíralo, con la foto a la izquierda.',
  alejar: 'Sube un poco el móvil: no se ve el DNI entero.',
  acercar: 'Baja un poco el móvil.',
  centrar: 'Mueve el móvil para que el DNI quede justo debajo.',
  leyendo: 'Así está bien. No muevas el móvil.',
};

const SENALES: Record<IndicacionCan, Senal> = {
  sinDni: 'buscando',
  reverso: 'atencion',
  girar: 'atencion',
  alejar: 'atencion',
  acercar: 'atencion',
  centrar: 'atencion',
  leyendo: 'cerca',
};

/** El pitido de guía de cada indicación: más rápido cuanto más cerca de poder leer el CAN. */
export const RITMO_CAN: Record<IndicacionCan, Ritmo> = {
  sinDni: 'buscando',
  reverso: 'lejos',
  girar: 'lejos',
  alejar: 'cerca',
  acercar: 'cerca',
  centrar: 'cerca',
  leyendo: 'centrado',
};

/** Cuánto se acerca cada indicación a poder leer el CAN: llegar a una mejor que la mejor alcanzada es avanzar. */
const RANGO: Record<IndicacionCan, number> = { sinDni: 0, reverso: 1, girar: 1, alejar: 2, acercar: 2, centrar: 2, leyendo: 3 };

/** Ayuda progresiva de la cámara del CAN, en dos niveles, cuando no se avanza durante un rato. Sin límite de tiempo. */
const AYUDA = [
  'Prueba con más luz y con el DNI sobre una mesa lisa. El móvil, a un palmo del DNI.',
  'Si no lo consigues, alguien puede leerte los 6 números, o puedes hablar con una persona.',
] as const;
const SIN_AVANCE_MS = 15000;

/** Margen junto al borde de la imagen: el texto que llega ahí suele estar cortado. */
const BORDE = 0.02;
/** Con menos líneas que estas no se puede decir que se vea el anverso entero. */
const MIN_LINEAS = 4;
/** Ancho mínimo del texto del DNI en la imagen; por debajo, está demasiado lejos para leerlo bien. */
const MIN_ANCHO = 0.35;
/** Cuánto se puede apartar del centro el centro del DNI. */
const MAX_DESCENTRADO = 0.15;
/** El CAN está abajo a la derecha del anverso: a partir de estas fracciones del ancho y del alto del texto. */
const ZONA_CAN = { x: 0.55, y: 0.6 };

/** La zona de lectura mecánica (MRZ) solo está en el reverso: sus líneas llevan varios «<» seguidos de relleno. */
const esMrz = (texto: string) => /<{2,}/.test(texto);
const esCan = (texto: string) => /^\d{6}$/.test(texto.trim());

export interface GuiaCan {
  indicacion: IndicacionCan;
  /** Número de 6 dígitos de la zona del CAN; null si no hay ninguno. */
  can: string | null;
}

export function guiaCan(lineas: LineaTexto[]): GuiaCan {
  if (lineas.length === 0) return { indicacion: 'sinDni', can: null };
  if (lineas.some((l) => esMrz(l.texto))) return { indicacion: 'reverso', can: null };

  const izquierda = Math.min(...lineas.map((l) => l.x));
  const arriba = Math.min(...lineas.map((l) => l.y));
  const derecha = Math.max(...lineas.map((l) => l.x + l.ancho));
  const abajo = Math.max(...lineas.map((l) => l.y + l.alto));
  if (izquierda < BORDE || arriba < BORDE || derecha > 1 - BORDE || abajo > 1 - BORDE) return { indicacion: 'alejar', can: null };
  const ancho = derecha - izquierda;
  const alto = abajo - arriba;
  if (lineas.length < MIN_LINEAS || ancho < MIN_ANCHO) return { indicacion: 'acercar', can: null };
  const centrado =
    Math.abs((izquierda + derecha) / 2 - 0.5) <= MAX_DESCENTRADO && Math.abs((arriba + abajo) / 2 - 0.5) <= MAX_DESCENTRADO;
  if (!centrado) return { indicacion: 'centrar', can: null };

  // Solo vale una línea que sea exactamente un número de 6 cifras, con su centro en la zona del CAN (abajo a la
  // derecha). Si está en la esquina contraria (arriba a la izquierda), el DNI está del revés.
  const enZona = (l: LineaTexto, derecha: boolean) => {
    const cx = (l.x + l.ancho / 2 - izquierda) / ancho;
    const cy = (l.y + l.alto / 2 - arriba) / alto;
    return derecha ? cx >= ZONA_CAN.x && cy >= ZONA_CAN.y : cx <= 1 - ZONA_CAN.x && cy <= 1 - ZONA_CAN.y;
  };
  const candidata = lineas.find((l) => esCan(l.texto) && enZona(l, true));
  if (!candidata && lineas.some((l) => esCan(l.texto) && enZona(l, false))) return { indicacion: 'girar', can: null };
  return { indicacion: 'leyendo', can: candidata ? candidata.texto.trim() : null };
}

/** Entre dos avisos de la guía pasan al menos 2 s, y solo se avisa si cambia la indicación. */
const ENTRE_AVISOS_MS = 2000;

export type FinCaptura = { ok: true; can: string } | { ok: false; motivo: FalloCamara };

export interface OpcionesCaptura {
  camara: CamaraCan;
  anunciador: Anunciador;
  vibrador: Vibrador;
  /** Reloj en milisegundos (para los tests). */
  ahora?: () => number;
  /** Cada indicación que se dice, para mostrarla también en pantalla. */
  alIndicar?: (texto: string) => void;
  /** El pitido de guía de cada imagen analizada (sin esperar a que toque decir algo). */
  alRitmo?: (ritmo: Ritmo) => void;
  alTerminar: (fin: FinCaptura) => void;
}

/**
 * Abre la cámara y guía por voz y vibración hasta leer el CAN. Se acepta cuando dos imágenes seguidas dan el mismo
 * número. Devuelve cómo cerrar la cámara antes de tiempo.
 */
export function capturarCan(opciones: OpcionesCaptura): () => void {
  const { anunciador, vibrador, alTerminar } = opciones;
  const ahora = opciones.ahora ?? (() => Date.now());
  let ultimaIndicacion: IndicacionCan | null = null;
  // Al abrir la cámara se acaba de decir «Abro la cámara…»: la primera indicación también espera sus 2 s.
  let ultimoAvisoEn = ahora();
  let canAnterior: string | null = null;
  let terminada = false;
  let mejorRango = -1;
  let ultimoAvance = ultimoAvisoEn;
  let nivelAyuda = 0;
  // La cámara puede fallar nada más abrirse, antes de que se sepa cómo cerrarla.
  let cerrar: (() => void) | null = null;

  function terminar(fin: FinCaptura) {
    if (terminada) return;
    terminada = true;
    cerrar?.();
    alTerminar(fin);
  }

  function decir(texto: string, senal: Senal, t: number) {
    ultimoAvisoEn = t;
    anunciador.anunciar(texto, prioridadDe(senal));
    vibrador.vibrar(PATRONES[senal], senal);
    opciones.alIndicar?.(texto);
  }

  cerrar = opciones.camara.abrir(
    (lineas) => {
      if (terminada) return;
      const { indicacion, can } = guiaCan(lineas);
      opciones.alRitmo?.(RITMO_CAN[indicacion]);
      if (can && can === canAnterior) {
        terminar({ ok: true, can });
        return;
      }
      canAnterior = can;
      const t = ahora();
      if (RANGO[indicacion] > mejorRango) {
        mejorRango = RANGO[indicacion];
        ultimoAvance = t;
      }
      if (t - ultimoAvisoEn < ENTRE_AVISOS_MS) return;
      if (indicacion !== ultimaIndicacion) {
        ultimaIndicacion = indicacion;
        decir(AVISOS[indicacion], SENALES[indicacion], t);
      } else if (nivelAyuda < AYUDA.length && t - ultimoAvance >= SIN_AVANCE_MS) {
        decir(AYUDA[nivelAyuda], 'atencion', t);
        nivelAyuda += 1;
        ultimoAvance = t;
      }
    },
    (motivo) => terminar({ ok: false, motivo }),
  );
  if (terminada) cerrar();

  return () => {
    terminada = true;
    cerrar?.();
  };
}
