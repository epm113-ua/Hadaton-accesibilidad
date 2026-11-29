// Solo para la demo y el vídeo: cada vibración se ve también en pantalla, con su nombre y su ritmo, para que el público
// la note en la proyección (scrcpy). El indicador está oculto para el lector de pantalla.
import type { Senal, Vibrador } from '../puertos';

const NOMBRES: Record<Senal, string> = {
  atencion: 'Atención',
  buscando: 'Buscando',
  cerca: 'Cerca',
  quieto: 'Quieto',
  hecho: 'Hecho',
  error: 'Error',
};

/** Tras la última vibración del patrón, el nombre sigue a la vista este rato para que dé tiempo a leerlo. */
const SE_VE_DESPUES_MS = 600;

/**
 * Vibra con el vibrador de verdad y, a la vez, enseña la señal en el indicador: «📳 Buscando» mientras dura el patrón,
 * resaltado en cada vibración y apagado en cada pausa. Una vibración nueva sustituye a la anterior, como en el móvil.
 */
export function vibracionVisible(real: Vibrador, indicador: HTMLElement): Vibrador {
  let pendientes: ReturnType<typeof setTimeout>[] = [];
  return {
    vibrar(patron, senal) {
      real.vibrar(patron, senal);
      pendientes.forEach(clearTimeout);
      pendientes = [];
      indicador.textContent = `📳 ${NOMBRES[senal]}`;
      indicador.classList.add('demo-vibracion--activa');
      // Los tramos pares vibran y los impares son pausas. El primero empieza ya.
      indicador.classList.add('demo-vibracion--pulso');
      let t = 0;
      patron.forEach((ms, i) => {
        if (i > 0) pendientes.push(setTimeout(() => indicador.classList.toggle('demo-vibracion--pulso', i % 2 === 0), t));
        t += ms;
      });
      pendientes.push(setTimeout(() => indicador.classList.remove('demo-vibracion--pulso'), t));
      pendientes.push(setTimeout(() => indicador.classList.remove('demo-vibracion--activa'), t + SE_VE_DESPUES_MS));
    },
  };
}
