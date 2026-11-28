// HDN ID Accesible: API pública de la Contratación asistida.
import { aplicar, DURACION_VIDEO_MS, inicial, PATRONES, prioridadDe, type Accion, type Estado } from './logica';
import { pantallaDe, pintar, refrescar } from './pantallas';
import type { DniLeido, Puertos } from './puertos';

export type * from './puertos';
export { anunciadorWeb, vibradorWeb } from './web';
export { conectarPuenteNativo, type EstadoNfc, type EventoNativo, type Nativo, type PuenteNativo } from './nativo';
export { canCompleto, PATRONES, prioridadDe, textoDniLeido } from './logica';
export { guiarCara, type EventosGuiado, type Guiado, type OpcionesGuiado } from './guiadoCara';
export { abrirCamaraFrontal, type CamaraFrontalWeb, type OpcionesCamaraWeb } from './camaraFrontal';

export interface Configuracion {
  puertos: Puertos;
}

/**
 * Lo que recibe el alta al terminar. Con la ruta «foto», el alta sigue con su proceso actual
 * («Consejos para que tu foto salga perfecta»).
 */
export type Resultado = ({ ruta: 'chip'; referenciaVideo: string } & DniLeido) | { ruta: 'foto' };

export interface Eventos {
  resultado: Resultado;
  /** Una acción que no tocaba (por ejemplo, un aviso tardío del chip). No cambia nada; sirve para depurar. */
  rechazo: { motivo: string };
}

export interface Sesion {
  escuchar<T extends keyof Eventos>(tipo: T, fn: (evento: Eventos[T]) => void): () => void;
  /** Deja de leer el chip, vacía el contenedor e ignora todo lo que llegue después. */
  cancelar(): void;
}

function resultadoDe(estado: Estado): Resultado {
  if (estado.ruta === 'foto') return { ruta: 'foto' };
  const { datos, firmaComprobada } = estado.dni!;
  return { ruta: 'chip', datos, firmaComprobada, referenciaVideo: estado.referenciaVideo! };
}

const leyendoChip = (estado: Estado) => estado.paso === 'buscaChip' || estado.paso === 'leeChip';

export function arrancar(contenedor: HTMLElement, config: Configuracion): Sesion {
  const { puertos } = config;
  const oyentes: { [T in keyof Eventos]: Set<(e: Eventos[T]) => void> } = {
    resultado: new Set(),
    rechazo: new Set(),
  };
  let estado: Estado = inicial();
  let cancelada = false;

  function emitir<T extends keyof Eventos>(tipo: T, evento: Eventos[T]) {
    oyentes[tipo].forEach((fn) => fn(evento));
  }

  function presentar(cambiaPantalla: boolean) {
    if (cambiaPantalla) pintar(contenedor, estado, despachar).focus();
    else refrescar(contenedor, estado);
    puertos.anunciador.anunciar(estado.aviso, prioridadDe(estado.senal));
    puertos.vibrador.vibrar(PATRONES[estado.senal], estado.senal);
  }

  function despachar(accion: Accion) {
    if (cancelada) return;
    const antes = estado;
    const siguiente = aplicar(estado, accion);
    if (siguiente.rechazo) {
      emitir('rechazo', { motivo: siguiente.rechazo });
      return;
    }
    estado = siguiente;
    if (leyendoChip(antes) && !leyendoChip(estado) && estado.ruta === 'foto') puertos.lectorChip.cancelar();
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
        // Los fallos de lectura (CAN incorrecto, DNI separado) llegan con el ticket 07.
        if (r.ok) despachar({ tipo: 'lecturaCompleta', datos: r.datos, firmaComprobada: r.firmaComprobada });
      });
  }

  function grabarVideo() {
    puertos.videoIdentificacion.grabar(DURACION_VIDEO_MS).then(({ referencia }) => despachar({ tipo: 'videoGrabado', referencia }));
  }

  presentar(true);

  return {
    escuchar(tipo, fn) {
      oyentes[tipo].add(fn);
      return () => oyentes[tipo].delete(fn);
    },
    cancelar() {
      if (cancelada) return;
      cancelada = true;
      if (leyendoChip(estado)) puertos.lectorChip.cancelar();
      contenedor.replaceChildren();
    },
  };
}
