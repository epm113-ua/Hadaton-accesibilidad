// Tocar para oír y tocar otra vez para pulsar: así maneja la app quien no ve la pantalla, sin TalkBack.
// Un toque dice lo que hay debajo del dedo; otro toque sobre el mismo botón (o dos toques rápidos en cualquier sitio)
// lo pulsa; deslizar a la derecha o a la izquierda pasa a lo siguiente o a lo anterior. Con TalkBack encendido no hace
// nada: los toques son de TalkBack.
import type { Sonidos, Voz } from '../puertos';
import { esPulsable, esTecla, legibleDe, legibles, textoDe } from './describir';

export interface OpcionesGuiaTactil {
  voz: Voz;
  sonidos?: Sonidos | null;
  /** Si los toques son de la app (false con TalkBack encendido). Se consulta en cada toque. */
  activa: () => boolean;
  /** Reloj en milisegundos (para los tests). */
  ahora?: () => number;
}

export interface GuiaTactil {
  /** Lo que se oyó por última vez y se pulsa con otro toque (null si no hay nada). */
  foco(): HTMLElement | null;
  quitar(): void;
}

/** Dos toques más juntos que esto, en cualquier sitio, pulsan lo que se acaba de oír. */
const DOBLE_TOQUE_MS = 450;
/** Para deslizar hay que mover el dedo al menos esto, más en horizontal que en vertical, y en menos de este tiempo. */
const DESLIZ_MIN_PX = 50;
const DESLIZ_MAX_MS = 700;
/** Las primeras veces se recuerda cómo se pulsa; luego basta con el nombre. */
const VECES_CON_PISTA = 4;

const CLASE_FOCO = 'hdn-voz-foco';

export function guiaTactil(raiz: HTMLElement, opciones: OpcionesGuiaTactil): GuiaTactil {
  const { voz, sonidos } = opciones;
  const ahora = opciones.ahora ?? (() => Date.now());
  let foco: HTMLElement | null = null;
  let tipoDeToque = '';
  let ultimoToque = -Infinity;
  let pistasDichas = 0;
  let dejarPasar = false;
  let inicio: { x: number; y: number; t: number } | null = null;

  const vigente = () => (foco && foco.isConnected ? foco : null);

  function marcar(elemento: HTMLElement | null) {
    foco?.classList.remove(CLASE_FOCO);
    foco = elemento;
    foco?.classList.add(CLASE_FOCO);
  }

  function pista(elemento: HTMLElement): string {
    if (!esPulsable(elemento) || pistasDichas >= VECES_CON_PISTA) return '';
    pistasDichas += 1;
    return esTecla(elemento) ? '. Toca otra vez para escribirlo.' : ', botón. Toca otra vez para pulsarlo.';
  }

  function enfocar(elemento: HTMLElement) {
    marcar(elemento);
    elemento.scrollIntoView?.({ block: 'nearest' });
    sonidos?.sonar('toque');
    const texto = textoDe(elemento);
    voz.decir(texto + pista(elemento), 'interrumpir');
  }

  function pulsar(elemento: HTMLElement) {
    sonidos?.sonar('pulsar');
    dejarPasar = true;
    try {
      elemento.click();
    } finally {
      dejarPasar = false;
    }
  }

  const alApoyar = (evento: Event) => {
    tipoDeToque = (evento as PointerEvent).pointerType ?? '';
  };

  const alPulsar = (evento: Event) => {
    if (dejarPasar || tipoDeToque !== 'touch' || !opciones.activa()) return;
    const t = ahora();
    const rapido = t - ultimoToque < DOBLE_TOQUE_MS;
    ultimoToque = t;
    const tocado = legibleDe(raiz, evento.target);
    const actual = vigente();
    // Segundo toque sobre el botón que se acaba de oír: se pulsa de verdad (el clic sigue su camino).
    if (tocado && tocado === actual && esPulsable(tocado)) {
      sonidos?.sonar('pulsar');
      return;
    }
    evento.preventDefault();
    evento.stopImmediatePropagation();
    // Dos toques rápidos fuera de cualquier cosa pulsan lo que se acaba de oír, como en TalkBack.
    if (!tocado) {
      if (rapido && actual && esPulsable(actual)) pulsar(actual);
      return;
    }
    enfocar(tocado);
  };

  const alEmpezarDesliz = (evento: TouchEvent) => {
    const dedo = evento.touches[0];
    inicio = evento.touches.length === 1 && dedo ? { x: dedo.clientX, y: dedo.clientY, t: ahora() } : null;
  };

  const alTerminarDesliz = (evento: TouchEvent) => {
    const dedo = evento.changedTouches[0];
    const desde = inicio;
    inicio = null;
    if (!desde || !dedo || !opciones.activa()) return;
    const dx = dedo.clientX - desde.x;
    const dy = dedo.clientY - desde.y;
    if (Math.abs(dx) < DESLIZ_MIN_PX || Math.abs(dx) < 1.5 * Math.abs(dy) || ahora() - desde.t > DESLIZ_MAX_MS) return;
    mover(dx > 0 ? 1 : -1);
  };

  function mover(paso: 1 | -1) {
    const cosas = legibles(raiz);
    if (cosas.length === 0) return;
    const actual = vigente();
    const desde = actual ? cosas.indexOf(actual) : -1;
    const siguiente = desde === -1 ? (paso === 1 ? 0 : cosas.length - 1) : desde + paso;
    if (siguiente < 0 || siguiente >= cosas.length) {
      sonidos?.sonar('atencion');
      voz.decir(paso === 1 ? 'Final de la pantalla.' : 'Principio de la pantalla.', 'interrumpir');
      return;
    }
    enfocar(cosas[siguiente]);
  }

  raiz.addEventListener('pointerdown', alApoyar, true);
  raiz.addEventListener('click', alPulsar, true);
  raiz.addEventListener('touchstart', alEmpezarDesliz, { passive: true });
  raiz.addEventListener('touchend', alTerminarDesliz, { passive: true });

  return {
    foco: vigente,
    quitar() {
      marcar(null);
      raiz.removeEventListener('pointerdown', alApoyar, true);
      raiz.removeEventListener('click', alPulsar, true);
      raiz.removeEventListener('touchstart', alEmpezarDesliz);
      raiz.removeEventListener('touchend', alTerminarDesliz);
    },
  };
}
