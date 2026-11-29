// Voz y sonidos en el navegador (y en la vista web de la app, para los sonidos): la síntesis de voz del navegador y
// sonidos generados con Web Audio, sin archivos. Si el navegador no tiene alguna de las dos, no hace nada.
import type { Anunciador, Ritmo, Sonido, Sonidos, Voz } from '../puertos';

/** Los avisos del recorrido con la voz propia: cada uno corta el anterior, para que nunca llegue tarde. */
export function anunciadorDeVoz(voz: Voz): Anunciador {
  return { anunciar: (texto) => voz.decir(texto, 'interrumpir') };
}

/** Voz del navegador (speechSynthesis), en español de España si la hay. */
export function vozWeb(ventana: Window = window): Voz {
  const sintesis = ventana.speechSynthesis;
  if (!sintesis) return { decir() {}, callar() {} };
  const vozEspanola = () => {
    const voces = sintesis.getVoices();
    return voces.find((v) => v.lang === 'es-ES') ?? voces.find((v) => v.lang.startsWith('es'));
  };
  // Lo que se pide en «cola» mientras espera una frase que interrumpe se dice después de ella, en orden.
  let enEspera: string[] | null = null;
  let temporizador: number | undefined;
  const hablar = (texto: string) => {
    const frase = new SpeechSynthesisUtterance(texto);
    frase.lang = 'es-ES';
    frase.rate = 1.1;
    const voz = vozEspanola();
    if (voz) frase.voice = voz;
    sintesis.speak(frase);
  };
  return {
    decir(texto, modo) {
      if (!texto.trim()) return;
      if (modo === 'cola') {
        if (enEspera) enEspera.push(texto);
        else hablar(texto);
        return;
      }
      // Chrome a veces pierde la frase si se habla justo después de cancelar: se espera un instante.
      sintesis.cancel();
      ventana.clearTimeout(temporizador);
      enEspera = [texto];
      temporizador = ventana.setTimeout(() => {
        const frases = enEspera ?? [];
        enEspera = null;
        frases.forEach(hablar);
      }, 40);
    },
    callar() {
      ventana.clearTimeout(temporizador);
      enEspera = null;
      sintesis.cancel();
    },
  };
}

interface Nota {
  frecuencia: number;
  /** Segundos desde ahora. */
  empieza?: number;
  duracion: number;
  volumen?: number;
  onda?: OscillatorType;
  /** Frecuencia a la que llega al final (un deslizamiento hacia arriba o hacia abajo). */
  hasta?: number;
}

/** Cada sonido, como notas cortas. Los de las señales repiten el ritmo de su vibración, para que se reconozcan igual. */
const NOTAS: Record<Sonido, Nota[]> = {
  atencion: [{ frecuencia: 880, duracion: 0.12, volumen: 0.16 }],
  buscando: [
    { frecuencia: 523, duracion: 0.1, volumen: 0.12 },
    { frecuencia: 523, empieza: 0.25, duracion: 0.1, volumen: 0.12 },
  ],
  cerca: [
    { frecuencia: 660, duracion: 0.07, volumen: 0.14 },
    { frecuencia: 784, empieza: 0.09, duracion: 0.07, volumen: 0.14 },
    { frecuencia: 988, empieza: 0.18, duracion: 0.09, volumen: 0.14 },
  ],
  quieto: [{ frecuencia: 698, duracion: 0.6, volumen: 0.14, onda: 'triangle' }],
  hecho: [
    { frecuencia: 784, duracion: 0.14, volumen: 0.2 },
    { frecuencia: 1047, empieza: 0.15, duracion: 0.3, volumen: 0.2 },
  ],
  error: [
    { frecuencia: 220, duracion: 0.12, volumen: 0.18, onda: 'square' },
    { frecuencia: 196, empieza: 0.16, duracion: 0.18, volumen: 0.18, onda: 'square' },
  ],
  toque: [{ frecuencia: 1600, duracion: 0.03, volumen: 0.08 }],
  pulsar: [{ frecuencia: 1200, duracion: 0.05, volumen: 0.14, hasta: 1800 }],
};

/** Cada cuánto suena el pitido de guía (ms) y cómo es: más agudo y más seguido cuanto más cerca. */
const PITIDOS: Record<Exclude<Ritmo, 'apagado'>, { cada: number; nota: Nota }> = {
  buscando: { cada: 1800, nota: { frecuencia: 440, duracion: 0.18, volumen: 0.07, hasta: 520 } },
  lejos: { cada: 900, nota: { frecuencia: 740, duracion: 0.06, volumen: 0.08 } },
  cerca: { cada: 380, nota: { frecuencia: 880, duracion: 0.06, volumen: 0.09 } },
  centrado: { cada: 140, nota: { frecuencia: 1175, duracion: 0.05, volumen: 0.09 } },
  reloj: { cada: 1000, nota: { frecuencia: 2000, duracion: 0.02, volumen: 0.07 } },
};

type ConstructorAudio = typeof AudioContext;

/** Sonidos con Web Audio. El contexto de audio se crea al primer sonido y se reanuda al primer toque si hace falta. */
export function sonidosWeb(ventana: Window = window): Sonidos {
  const Audio = (ventana as unknown as { AudioContext?: ConstructorAudio; webkitAudioContext?: ConstructorAudio }).AudioContext ??
    (ventana as unknown as { webkitAudioContext?: ConstructorAudio }).webkitAudioContext;
  if (!Audio) return { sonar() {}, ritmo() {} };

  let contexto: AudioContext | null = null;
  const audio = () => {
    contexto ??= new Audio();
    if (contexto.state === 'suspended') contexto.resume().catch(() => {});
    return contexto;
  };
  // Algunos navegadores no dejan sonar hasta que se toca la pantalla.
  ventana.document.addEventListener('pointerdown', () => audio(), { once: true, capture: true });

  function tocar(notas: Nota[]) {
    const ctx = audio();
    for (const n of notas) {
      const t0 = ctx.currentTime + (n.empieza ?? 0);
      const oscilador = ctx.createOscillator();
      const volumen = ctx.createGain();
      oscilador.type = n.onda ?? 'sine';
      oscilador.frequency.setValueAtTime(n.frecuencia, t0);
      if (n.hasta) oscilador.frequency.linearRampToValueAtTime(n.hasta, t0 + n.duracion);
      // Entrada y salida suaves: sin chasquidos.
      volumen.gain.setValueAtTime(0, t0);
      volumen.gain.linearRampToValueAtTime(n.volumen ?? 0.12, t0 + 0.01);
      volumen.gain.exponentialRampToValueAtTime(0.0001, t0 + n.duracion);
      oscilador.connect(volumen).connect(ctx.destination);
      oscilador.start(t0);
      oscilador.stop(t0 + n.duracion + 0.02);
    }
  }

  let ritmoActual: Ritmo = 'apagado';
  let temporizador: number | undefined;

  return {
    sonar(sonido) {
      try {
        tocar(NOTAS[sonido]);
      } catch (error) {
        console.warn('No se ha podido reproducir un sonido.', error);
      }
    },
    ritmo(ritmo) {
      if (ritmo === ritmoActual) return;
      ritmoActual = ritmo;
      ventana.clearInterval(temporizador);
      temporizador = undefined;
      if (ritmo === 'apagado') return;
      const { cada, nota } = PITIDOS[ritmo];
      const pitar = () => {
        try {
          tocar([nota]);
        } catch {
          // Un pitido que no suena no para la guía.
        }
      };
      pitar();
      temporizador = ventana.setInterval(pitar, cada);
    },
  };
}
