// HDN ID Accesible: API pública de la Contratación asistida.
import {
  aplicar,
  DURACION_VIDEO_MS,
  inicial,
  leyendoChip,
  necesitaNfc,
  PATRONES,
  prioridadDe,
  segunNfc,
  senalVibrada,
  type Accion,
  type Estado,
} from './logica';
import { pantallaDe, pintar, refrescar } from './pantallas';
import type { DniLeido, Puertos } from './puertos';

export type * from './puertos';
export { anunciadorWeb, vibradorWeb } from './web';
export { conectarPuenteNativo, type EventoNativo, type Nativo, type PuenteNativo } from './nativo';
export { canCompleto, PATRONES, prioridadDe, textoDniLeido } from './logica';
export { guiarCara, type EventosGuiado, type Guiado, type OpcionesGuiado } from './guiadoCara';
export { abrirCamaraFrontal, type CamaraFrontalWeb, type OpcionesCamaraWeb } from './camaraFrontal';

export interface Configuracion {
  puertos: Puertos;
  /**
   * Cómo vibra mientras el DNI está apoyado en el móvil. «toques» (por defecto): un toque corto al detectar el chip
   * y la vibración doble al terminar, para que la vibración no mueva el DNI y corte la lectura. «completa»: la señal
   * «quieto» de 1,2 s al detectar el chip.
   */
  vibracionDuranteLectura?: 'toques' | 'completa';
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

export function arrancar(contenedor: HTMLElement, config: Configuracion): Sesion {
  const { puertos } = config;
  const vibracionDuranteLectura = config.vibracionDuranteLectura ?? 'toques';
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
    if (estado.aviso) puertos.anunciador.anunciar(estado.aviso, prioridadDe(estado.senal));
    const senal = senalVibrada(estado, vibracionDuranteLectura);
    if (senal) puertos.vibrador.vibrar(PATRONES[senal], senal);
  }

  function despachar(accion: Accion) {
    if (cancelada) return;
    const antes = estado;
    const siguiente = aplicar(estado, accion);
    if (siguiente.rechazo) {
      emitir('rechazo', { motivo: siguiente.rechazo });
      return;
    }
    estado = necesitaNfc(antes, siguiente) ? segunNfc(siguiente, puertos.lectorChip.estadoNfc()) : siguiente;
    if (leyendoChip(antes.paso) && !leyendoChip(estado.paso) && estado.ruta === 'foto') puertos.lectorChip.cancelar();
    if (estado.paso === 'terminada') {
      emitir('resultado', resultadoDe(estado));
      return;
    }
    presentar(pantallaDe(estado.paso) !== pantallaDe(antes.paso));
    // Los ajustes se abren después de decir qué hacer en ellos.
    if (accion.tipo === 'abrirAjustesNfc') puertos.lectorChip.abrirAjustesNfc();
    // Se busca el chip al llegar a «Acerca tu DNI al móvil». Tras una lectura fallida se vuelve a buscar
    // cuando acaba la vibración de error, para no vibrar con el DNI ya apoyado.
    if (estado.paso === 'buscaChip' && accion.tipo === 'lecturaFallida') buscarOtraVez();
    else if (estado.paso === 'buscaChip' && antes.paso !== 'buscaChip') leerChip(estado.can!);
    if (estado.paso === 'grabando' && antes.paso !== 'grabando') grabarVideo();
  }

  function buscarOtraVez() {
    const tras = estado;
    const duracionError = PATRONES.error.reduce((total, ms) => total + ms, 0);
    // Si entretanto ha pasado cualquier otra cosa (la persona elige la foto, se cancela…), ya no se busca.
    setTimeout(() => {
      if (!cancelada && estado === tras) leerChip(estado.can!);
    }, duracionError);
  }

  function leerChip(can: string) {
    puertos.lectorChip
      .leer(can, {
        chipDetectado: () => despachar({ tipo: 'chipDetectado' }),
        leyendo: () => despachar({ tipo: 'leyendoDatos' }),
      })
      .then((r) => {
        if (r.ok) despachar({ tipo: 'lecturaCompleta', datos: r.datos, firmaComprobada: r.firmaComprobada });
        else if (r.motivo !== 'cancelada') despachar({ tipo: 'lecturaFallida', motivo: r.motivo });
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
      if (leyendoChip(estado.paso)) puertos.lectorChip.cancelar();
      contenedor.replaceChildren();
    },
  };
}
