// Sabadell te guía: API pública de la Contratación asistida.
import {
  aplicar,
  inicial,
  leyendoChip,
  necesitaNfc,
  PATRONES,
  prioridadDe,
  quedaAyuda,
  segunNfc,
  senalVibrada,
  SIN_AVANCE_MS,
  type Accion,
  type Coincidencias,
  type DatosPaso2,
  type Estado,
} from './logica';
import { capturarCan } from './guiaCan';
import { guiarCara } from './guiadoCara';
import { borradorCan, mostrarEnLinea, ofrecerAyudaHumana, pantallaDe, pintar, refrescar, type Pantalla } from './pantallas';
import type { Anunciador, AperturaVideo, DniLeido, Puertos, Ritmo, Sonidos, Vibrador, VideoAbierto, Voz } from './puertos';
import { describir } from './voz/describir';
import { anunciadorDeVoz } from './voz/web';

export type * from './puertos';
export { anunciadorWeb, vibradorWeb } from './web';
export { conectarPuenteNativo, type EventoNativo, type Nativo, type PuenteNativo } from './nativo';
export { canCompleto, PATRONES, prioridadDe, textoDniLeido, type CampoPaso2, type Coincidencias, type DatosPaso2 } from './logica';
export type { Pantalla } from './pantallas';
export { guiarCara, type EventosGuiado, type Guiado, type OpcionesGuiado } from './guiadoCara';
export { abrirCamaraFrontal, videoIdentificacionWeb, type OpcionesCamaraWeb } from './camaraFrontal';
export { anunciadorDeVoz, sonidosWeb, vozWeb } from './voz/web';
export { describir } from './voz/describir';
export { guiaTactil, type GuiaTactil, type OpcionesGuiaTactil } from './voz/guiaTactil';
export type { HuecoCamara } from './nativo';

export interface Configuracion {
  puertos: Puertos;
  /**
   * Cómo vibra mientras el DNI está apoyado en el móvil. «toques» (por defecto): un toque corto al detectar el chip
   * y la vibración doble al terminar, para que la vibración no mueva el DNI y corte la lectura. «completa»: la señal
   * «quieto» de 1,2 s al detectar el chip.
   */
  vibracionDuranteLectura?: 'toques' | 'completa';
  /** Lo que la persona escribió en el paso 2 del alta, para compararlo con el chip. Sin él, no se compara. */
  datosPaso2?: DatosPaso2;
  /**
   * Solo para el directo de la demo: el CAN ya guardado en el móvil. Con él, «Empezar» va directo a «Acerca tu DNI al
   * móvil». Si el chip no lo acepta, se pide escribirlo. Guardar el CAN no forma parte del producto.
   */
  canGuardado?: string;
  /** Solo para proyectar la demo: en «¿Son correctos tus datos?» no se ven ni se leen el número del DNI ni las fechas. */
  taparDatos?: boolean;
  /**
   * La voz propia de la app. Con ella, todo lo que se dice (avisos, guía y cada pantalla nueva) lo dice la app al
   * momento, en vez de esperar al lector de pantalla, y el foco no salta al título (TalkBack solo lee lo que se toca).
   * El CAN se escribe con un teclado de números grande.
   */
  voz?: Voz;
  /** Sonidos de la app: uno por cada aviso y un pitido que guía con su ritmo al buscar el chip, el CAN o la cara. */
  sonidos?: Sonidos;
}

/**
 * Lo que recibe el alta al terminar. Con la ruta «foto», el alta sigue con su proceso actual
 * («Consejos para que tu foto salga perfecta»). «coincidencias» dice qué campos del chip coincidían con el paso 2
 * (null si el alta no pasó esos datos).
 */
export type Resultado =
  | ({ ruta: 'chip'; referenciaVideo: string; coincidencias: Coincidencias | null } & DniLeido)
  | { ruta: 'foto' };

export interface Eventos {
  resultado: Resultado;
  /** La persona ha pedido Ayuda humana: el alta conecta con una persona del banco. «desde» es la pantalla en la que estaba. */
  ayudaHumana: { desde: Pantalla };
  /** Una acción que no tocaba (por ejemplo, un aviso tardío del chip). No cambia nada; sirve para depurar. */
  rechazo: { motivo: string };
}

export interface Sesion {
  escuchar<T extends keyof Eventos>(tipo: T, fn: (evento: Eventos[T]) => void): () => void;
  /** Deja de leer el chip, vacía el contenedor e ignora todo lo que llegue después. */
  cancelar(): void;
  /** Ayuda humana (el botón flotante del alta): guarda la pantalla y avisa con el evento «ayudaHumana». */
  pedirAyudaHumana(): void;
  /** El alta se queda a medias (una llamada, los ajustes del móvil…): guarda la pantalla. */
  pausar(): void;
  /** Vuelve a la pantalla de antes de la pausa, con un recordatorio de dónde estaba la persona. */
  retomar(): void;
}

function resultadoDe(estado: Estado): Resultado {
  if (estado.ruta === 'foto') return { ruta: 'foto' };
  const { datos, firmaComprobada } = estado.dni!;
  return { ruta: 'chip', datos, firmaComprobada, referenciaVideo: estado.referenciaVideo!, coincidencias: estado.coincidencias };
}

/** El pitido de guía de cada paso; en las cámaras lo marca la guía, imagen a imagen. */
function ritmoDelPaso(paso: Estado['paso']): Ritmo {
  if (paso === 'buscaChip') return 'buscando';
  // Con el DNI apoyado no se vibra (podría moverlo), pero sí suena: un tic por segundo mientras se lee.
  if (paso === 'leeChip' || paso === 'leeDatos') return 'reloj';
  return 'apagado';
}

/** Acciones que terminan una lectura del chip por sí mismas; con cualquier otra que la deje, hay que pararla. */
const TERMINAN_LECTURA: ReadonlySet<Accion['tipo']> = new Set(['lecturaCompleta', 'lecturaFallida']);

export function arrancar(contenedor: HTMLElement, config: Configuracion): Sesion {
  const { puertos, voz, sonidos } = config;
  const vibracionDuranteLectura = config.vibracionDuranteLectura ?? 'toques';
  // Con la voz propia, todo lo que se anuncia lo dice la app al momento.
  const anunciador: Anunciador = voz ? anunciadorDeVoz(voz) : puertos.anunciador;
  // En las guías de las cámaras, cada vibración suena también.
  const vibradorConSonido: Vibrador = {
    vibrar(patron, senal) {
      puertos.vibrador.vibrar(patron, senal);
      sonidos?.sonar(senal);
    },
  };
  let ritmoActual: Ritmo = 'apagado';
  const ritmo = (nuevo: Ritmo) => {
    if (nuevo === ritmoActual) return;
    ritmoActual = nuevo;
    sonidos?.ritmo(nuevo);
  };
  const teclado = voz ? { decir: (texto: string) => voz.decir(texto, 'interrumpir') } : undefined;
  const oyentes: { [T in keyof Eventos]: Set<(e: Eventos[T]) => void> } = {
    resultado: new Set(),
    ayudaHumana: new Set(),
    rechazo: new Set(),
  };
  let estado: Estado = inicial(config.datosPaso2 ?? null, config.canGuardado ?? null);
  let cancelada = false;

  function emitir<T extends keyof Eventos>(tipo: T, evento: Eventos[T]) {
    oyentes[tipo].forEach((fn) => fn(evento));
  }

  function presentar(cambiaPantalla: boolean) {
    if (cambiaPantalla) {
      const titulo = pintar(contenedor, estado, despachar, { taparDatos: config.taparDatos, teclado });
      // Con la voz propia, el foco no salta al título: TalkBack lo leería a la vez que la voz.
      if (voz) titulo.scrollIntoView?.({ block: 'nearest' });
      else titulo.focus();
    } else refrescar(contenedor, estado);
    if (voz) decirConVoz(voz, cambiaPantalla);
    else if (estado.aviso) anunciador.anunciar(estado.aviso, prioridadDe(estado.senal));
    if (estado.aviso) sonidos?.sonar(estado.senal);
    const senal = senalVibrada(estado, vibracionDuranteLectura);
    if (senal) puertos.vibrador.vibrar(PATRONES[senal], senal);
  }

  /** Primero el aviso (lo que acaba de pasar) y, en una pantalla nueva, la pantalla entera: dónde está y qué puede hacer. */
  function decirConVoz(voz: Voz, cambiaPantalla: boolean) {
    if (estado.aviso) voz.decir(estado.aviso, 'interrumpir');
    if (cambiaPantalla) voz.decir(describir(contenedor), estado.aviso ? 'cola' : 'interrumpir');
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
    // La foto, la Ayuda humana o la pausa paran la lectura en marcha (al volver, se vuelve a buscar el chip).
    if (leyendoChip(antes.paso) && !leyendoChip(estado.paso) && !TERMINAN_LECTURA.has(accion.tipo)) pararLectura();
    if (estado.paso === 'terminada') {
      ritmo('apagado');
      emitir('resultado', resultadoDe(estado));
      return;
    }
    presentar(pantallaDe(estado.paso) !== pantallaDe(antes.paso));
    // En las cámaras, el pitido lo lleva la guía (empieza callado hasta la primera imagen).
    if (estado.paso !== 'leeCan' && estado.paso !== 'haceVideo') ritmo(ritmoDelPaso(estado.paso));
    else if (antes.paso !== estado.paso) ritmo('apagado');
    // La cámara del CAN se abre al pulsar «Abrir la cámara» y se cierra al salir de ese paso, sea como sea.
    if (estado.paso === 'leeCan' && antes.paso !== 'leeCan') abrirCamaraCan();
    else if (antes.paso === 'leeCan' && estado.paso !== 'leeCan') cerrarLaCamaraCan();
    // Igual con la cámara frontal: se abre al pulsar «Empezar el vídeo» y se cierra al salir del vídeo.
    if (estado.paso === 'haceVideo' && antes.paso !== 'haceVideo') abrirVideo();
    else if (antes.paso === 'haceVideo' && estado.paso !== 'haceVideo') cerrarVideo();
    if (estado.paso === 'ayudaHumana' && antes.paso !== 'ayudaHumana') emitir('ayudaHumana', { desde: pantallaDe(estado.vuelta!) });
    if (quedaAyuda(estado)) ayudarSiNoAvanza();
    // Los ajustes se abren después de decir qué hacer en ellos.
    if (accion.tipo === 'abrirAjustesNfc') puertos.lectorChip.abrirAjustesNfc();
    // Se busca el chip al llegar a «Acerca tu DNI al móvil». Tras una lectura fallida se vuelve a buscar
    // cuando acaba la vibración de error, para no vibrar con el DNI ya apoyado.
    if (estado.paso === 'buscaChip' && accion.tipo === 'lecturaFallida') buscarOtraVez();
    else if (estado.paso === 'buscaChip' && antes.paso !== 'buscaChip') leerChip(estado.can!);
  }

  /** Si en un rato no pasa nada (el estado sigue igual), se da el siguiente nivel de ayuda. */
  function ayudarSiNoAvanza() {
    const sinAvance = estado;
    setTimeout(() => {
      if (!cancelada && estado === sinAvance) despachar({ tipo: 'ayudaEspera' });
    }, SIN_AVANCE_MS);
  }

  function buscarOtraVez() {
    const tras = estado;
    const duracionError = PATRONES.error.reduce((total, ms) => total + ms, 0);
    // Si entretanto ha pasado cualquier otra cosa (la persona elige la foto, se cancela…), ya no se busca.
    setTimeout(() => {
      if (!cancelada && estado === tras) leerChip(estado.can!);
    }, duracionError);
  }

  let cerrarCamaraCan: (() => void) | null = null;

  function abrirCamaraCan() {
    const cerrar = capturarCan({
      camara: puertos.camaraCan,
      anunciador,
      vibrador: vibradorConSonido,
      alIndicar: (texto) => mostrarEnLinea(contenedor, texto),
      alRitmo: (nuevo) => {
        if (estado.paso === 'leeCan') ritmo(nuevo);
      },
      alTerminar: (fin) => {
        cerrarCamaraCan = null;
        despachar(fin.ok ? { tipo: 'canLeido', can: fin.can } : { tipo: 'camaraCanFallida', motivo: fin.motivo });
      },
    });
    // Si la cámara falló nada más abrirse, ya se ha salido de «leeCan» y no queda nada que cerrar.
    cerrarCamaraCan = estado.paso === 'leeCan' ? cerrar : null;
  }

  function cerrarLaCamaraCan() {
    cerrarCamaraCan?.();
    cerrarCamaraCan = null;
  }

  /** Número de la lectura del chip en curso: lo que llegue de una lectura parada o sustituida no cuenta. */
  let lecturaEnCurso = 0;

  function leerChip(can: string) {
    const esta = ++lecturaEnCurso;
    const deEsta = (accion: Accion) => () => {
      if (esta === lecturaEnCurso) despachar(accion);
    };
    puertos.lectorChip
      .leer(can, { chipDetectado: deEsta({ tipo: 'chipDetectado' }), leyendo: deEsta({ tipo: 'leyendoDatos' }) })
      .then((r) => {
        if (r.ok) deEsta({ tipo: 'lecturaCompleta', datos: r.datos, firmaComprobada: r.firmaComprobada })();
        else if (r.motivo !== 'cancelada') deEsta({ tipo: 'lecturaFallida', motivo: r.motivo })();
      });
  }

  function pararLectura() {
    lecturaEnCurso++;
    puertos.lectorChip.cancelar();
  }

  /** Lo que dice el guiado de la cara también se ve en la línea de estado. */
  const anunciadorVisible: Anunciador = {
    anunciar(texto, prioridad) {
      mostrarEnLinea(contenedor, texto);
      anunciador.anunciar(texto, prioridad);
    },
  };

  /** Número de la apertura de la cámara frontal en curso: una que termine de abrirse cuando ya no toca se cierra. */
  let videoEnCurso = 0;
  let cerrarVideoAbierto: (() => void) | null = null;

  function abrirVideo() {
    const este = ++videoEnCurso;
    // Una apertura que falla con una excepción se trata como un error de la cámara: la persona puede volver a intentarlo.
    const sinAbrir = (error: unknown): AperturaVideo => {
      console.error('No se ha podido abrir la vídeo-identificación.', error);
      return { ok: false, motivo: 'error' };
    };
    puertos.videoIdentificacion.abrir().catch(sinAbrir).then((apertura) => {
      if (este !== videoEnCurso) {
        if (apertura.ok) apertura.video.cerrar();
        return;
      }
      if (!apertura.ok) {
        despachar({ tipo: 'camaraVideoFallida', motivo: apertura.motivo });
        return;
      }
      guiarElVideo(apertura.video);
    });
  }

  /** El guiado de la cara (ticket 03): dice cómo mover el móvil y graba solo con la cara bien colocada. */
  function guiarElVideo(video: VideoAbierto) {
    const guiado = guiarCara({
      video,
      anunciador: anunciadorVisible,
      vibrador: vibradorConSonido,
      avisarAlTerminar: false,
      alRitmo: (nuevo) => {
        if (estado.paso === 'haceVideo') ritmo(nuevo);
      },
    });
    cerrarVideoAbierto = () => {
      guiado.cancelar();
      video.cerrar();
    };
    guiado.escuchar('resultado', ({ referencia }) => despachar({ tipo: 'videoGrabado', referencia }));
    // Tras dos niveles de ayuda sin avanzar, el guiado ofrece una persona: el botón también está en la pantalla.
    guiado.escuchar('ayudaHumana', () => ofrecerAyudaHumana(contenedor, () => despachar({ tipo: 'pedirAyudaHumana' })));
  }

  /** Al salir del vídeo (terminado, Ayuda humana, pausa…) se deja de guiar y se apaga la cámara. */
  function cerrarVideo() {
    videoEnCurso++;
    cerrarVideoAbierto?.();
    cerrarVideoAbierto = null;
  }

  /** Al irse, el CAN a medio escribir se guarda para encontrarlo igual al volver. */
  const borrador = () => (estado.paso === 'escribeCan' ? borradorCan(contenedor) : undefined);

  presentar(true);

  return {
    escuchar(tipo, fn) {
      oyentes[tipo].add(fn);
      return () => oyentes[tipo].delete(fn);
    },
    pedirAyudaHumana: () => despachar({ tipo: 'pedirAyudaHumana', borradorCan: borrador() }),
    pausar: () => despachar({ tipo: 'pausar', borradorCan: borrador() }),
    retomar: () => despachar({ tipo: 'retomar' }),
    cancelar() {
      if (cancelada) return;
      cancelada = true;
      if (leyendoChip(estado.paso)) pararLectura();
      cerrarLaCamaraCan();
      cerrarVideo();
      ritmo('apagado');
      voz?.callar();
      contenedor.replaceChildren();
    },
  };
}
