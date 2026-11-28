// HDN ID Accesible: API pública de la Contratación asistida.
import { aplicar, inicial, PATRONES, type Accion, type Estado } from './logica';
import { pantallaDe, pintar, refrescar } from './pantallas';
import type { DatosChip, Puertos } from './puertos';

export type * from './puertos';
export { anunciadorWeb, vibradorWeb } from './web';

export interface Configuracion {
  puertos: Puertos;
}

/**
 * Lo que recibe el alta al terminar. Con la ruta «foto», el alta sigue con su proceso actual
 * («Consejos para que tu foto salga perfecta»).
 */
export type Resultado =
  | { ruta: 'chip'; datos: DatosChip; firmaComprobada: boolean; referenciaVideo: string }
  | { ruta: 'foto' };

export interface Eventos {
  resultado: Resultado;
  /** Una acción que no tocaba (por ejemplo, un aviso tardío del chip). No cambia nada; sirve para depurar. */
  rechazo: { motivo: string };
}

export interface Sesion {
  escuchar<T extends keyof Eventos>(tipo: T, fn: (evento: Eventos[T]) => void): () => void;
  cancelar(): void;
}

function resultadoDe(estado: Estado): Resultado {
  if (estado.ruta === 'foto') return { ruta: 'foto' };
  const { datos, firmaComprobada } = estado.chip!;
  return { ruta: 'chip', datos, firmaComprobada, referenciaVideo: estado.referenciaVideo! };
}

export function arrancar(contenedor: HTMLElement, config: Configuracion): Sesion {
  const { puertos } = config;
  const oyentes: { [T in keyof Eventos]: Set<(e: Eventos[T]) => void> } = {
    resultado: new Set(),
    rechazo: new Set(),
  };
  let estado: Estado = inicial();

  function emitir<T extends keyof Eventos>(tipo: T, evento: Eventos[T]) {
    oyentes[tipo].forEach((fn) => fn(evento));
  }

  function presentar(cambiaPantalla: boolean) {
    if (cambiaPantalla) pintar(contenedor, estado, despachar).focus();
    else refrescar(contenedor, estado);
    const urgente = estado.senal === 'error' || estado.senal === 'quieto';
    puertos.anunciador.anunciar(estado.aviso, urgente ? 'urgente' : 'normal');
    puertos.vibrador.vibrar(PATRONES[estado.senal]);
  }

  function despachar(accion: Accion) {
    const antes = estado;
    const siguiente = aplicar(estado, accion);
    if (siguiente.rechazo) {
      emitir('rechazo', { motivo: siguiente.rechazo });
      return;
    }
    estado = siguiente;
    if (estado.paso === 'terminada') {
      emitir('resultado', resultadoDe(estado));
      return;
    }
    presentar(pantallaDe(estado.paso) !== pantallaDe(antes.paso));
    if (estado.paso === 'buscaChip' && antes.paso !== 'buscaChip') leerChip(estado.can!);
    if (estado.paso === 'grabando' && antes.paso !== 'grabando') grabarVideo();
  }

  function leerChip(can: string) {
    puertos.lectorChip
      .leer(can, { chipDetectado: () => despachar({ tipo: 'chipDetectado' }) })
      .then((r) => {
        if (r.ok) despachar({ tipo: 'lecturaCompleta', datos: r.datos, firmaComprobada: r.firmaComprobada });
      });
  }

  function grabarVideo() {
    puertos.videoIdentificacion.grabar().then(({ referencia }) => despachar({ tipo: 'videoGrabado', referencia }));
  }

  presentar(true);

  return {
    escuchar(tipo, fn) {
      oyentes[tipo].add(fn);
      return () => oyentes[tipo].delete(fn);
    },
    cancelar() {
      contenedor.replaceChildren();
    },
  };
}
