// Puertos para el navegador: lo que usa la página cuando no hay un puente nativo que los sustituya.
import type { Anunciador, Prioridad, Vibrador } from './puertos';

function regionViva(raiz: HTMLElement, politeness: 'polite' | 'assertive'): HTMLElement {
  const region = document.createElement('div');
  region.className = 'hdn-oculto';
  region.setAttribute('aria-live', politeness);
  region.setAttribute('aria-atomic', 'true');
  raiz.append(region);
  return region;
}

/**
 * Anuncia por regiones vivas: TalkBack y VoiceOver leen lo que se escribe en ellas.
 * Se vacía la región y se escribe en el siguiente ciclo, para que un aviso repetido se vuelva a leer.
 */
export function anunciadorWeb(raiz: HTMLElement = document.body): Anunciador {
  const regiones: Record<Prioridad, HTMLElement> = {
    normal: regionViva(raiz, 'polite'),
    urgente: regionViva(raiz, 'assertive'),
  };
  return {
    anunciar(texto, prioridad) {
      const region = regiones[prioridad];
      region.textContent = '';
      setTimeout(() => {
        region.textContent = texto;
      }, 50);
    },
  };
}

/** Vibración web: solo existe en Chrome para Android, y no en iPhone. Si no hay, no hace nada. */
export function vibradorWeb(): Vibrador {
  return {
    vibrar(patron) {
      navigator.vibrate?.([...patron]);
    },
  };
}
