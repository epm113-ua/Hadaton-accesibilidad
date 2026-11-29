// La página del recorrido de la demo (web/demo/index.html): la réplica del paso 3/6 del alta, que arranca
// Sabadell te guía al pulsar «Verificar identidad». Solo para la demo: datos de ejemplo (o los del DNI leído en la app)
// y nada se envía a ningún sitio. Sus opciones para ensayar (?directo, ?tapar, ?video=simulado…) están en OpcionesDemo.
import {
  anunciadorDeVoz,
  anunciadorWeb,
  arrancar,
  conectarPuenteNativo,
  describir,
  guiaTactil,
  sonidosWeb,
  videoIdentificacionWeb,
  vibradorWeb,
  vozWeb,
  type Sesion,
} from '../index';
import type { CamaraCan, DatosPaso2, EstadoNfc, HuecoCamara, MotivoSinLectura, VideoIdentificacion, Voz } from '../index';
import { camaraCanSimulada, DATOS_DE_EJEMPLO, lectorChipSimulado, videoSimulado } from '../simulados';
import { pintarConsejos } from './consejos';
import { vibracionVisible } from './vibracionVisible';

const FALLOS: readonly MotivoSinLectura[] = ['canIncorrecto', 'dniSeparado', 'error', 'nfcApagado', 'sinNfc'];
const ESTADOS_NFC: readonly EstadoNfc[] = ['activado', 'apagado', 'sinNfc'];
const esFallo = (texto: string): texto is MotivoSinLectura => (FALLOS as readonly string[]).includes(texto);
const esEstadoNfc = (texto: string): texto is EstadoNfc => (ESTADOS_NFC as readonly string[]).includes(texto);

/** Lo que la persona escribió en el paso 2. Con el chip simulado, los mismos datos que el DNI de ejemplo. */
const PASO2_DE_EJEMPLO: DatosPaso2 = (({ nombre, primerApellido, segundoApellido, fechaNacimiento, nacionalidad }) => ({
  nombre,
  primerApellido,
  segundoApellido,
  fechaNacimiento,
  nacionalidad,
}))(DATOS_DE_EJEMPLO);

/** En el navegador, el CAN «guardado» del directo es el que lee la cámara simulada (el chip simulado acepta cualquiera). */
const CAN_DEL_NAVEGADOR = '123456';

/** Las opciones para ensayar, leídas de la dirección de la página. */
interface OpcionesDemo {
  /** ?directo: el directo. Usa el CAN guardado en el móvil y tapa los datos. */
  directo: boolean;
  /** ?tapar: tapa el número del DNI y las fechas en «¿Son correctos tus datos?» (para grabar el vídeo). */
  taparDatos: boolean;
  /** ?video=simulado: vídeo sin cámara, con una cara simulada que acaba bien colocada (por defecto, la cámara frontal). */
  videoSimulado: boolean;
  /** ?vibracion=completa: vibra «quieto» 1,2 s al detectar el chip (por defecto, un toque corto). */
  vibracionDuranteLectura: 'toques' | 'completa';
  /** ?fallos=dniSeparado,error: fallos del chip simulado, en orden (también canIncorrecto, nfcApagado y sinNfc). */
  fallos: MotivoSinLectura[];
  /** ?nfc=apagado | ?nfc=sinNfc: el NFC simulado del móvil. */
  nfc: EstadoNfc;
  /** ?firma=no: el chip simulado se lee sin la firma comprobada («DNI leído»). */
  firmaComprobada: boolean;
  /** ?paso2=distinto: el paso 2 simulado tiene otro segundo apellido. ?paso2=no: no se pasa (no se compara). */
  paso2: 'igual' | 'distinto' | 'no';
  /**
   * La voz propia y los sonidos de la app. En la app están siempre (?voz=no los quita y vuelve a TalkBack); en el
   * navegador, solo con ?voz. undefined: lo que toque según dónde se abra.
   */
  voz: boolean | undefined;
}

/** Solo se aceptan valores conocidos: uno mal escrito se ignora (y se avisa en la consola). */
function opcionesDe(busqueda: string): OpcionesDemo {
  const parametros = new URLSearchParams(busqueda);
  const fallos = (parametros.get('fallos') ?? '').split(',').filter(Boolean);
  for (const desconocido of fallos.filter((f) => !esFallo(f))) console.warn(`?fallos: «${desconocido}» no existe. Valen: ${FALLOS.join(', ')}.`);
  const nfc = parametros.get('nfc') ?? 'activado';
  if (!esEstadoNfc(nfc)) console.warn(`?nfc: «${nfc}» no existe. Valen: ${ESTADOS_NFC.join(', ')}.`);
  const paso2 = parametros.get('paso2');
  const directo = parametros.has('directo');
  return {
    directo,
    taparDatos: directo || parametros.has('tapar'),
    videoSimulado: parametros.get('video') === 'simulado',
    vibracionDuranteLectura: parametros.get('vibracion') === 'completa' ? 'completa' : 'toques',
    fallos: fallos.filter(esFallo),
    nfc: esEstadoNfc(nfc) ? nfc : 'activado',
    firmaComprobada: parametros.get('firma') !== 'no',
    paso2: paso2 === 'distinto' || paso2 === 'no' ? paso2 : 'igual',
    voz: parametros.has('voz') ? parametros.get('voz') !== 'no' : undefined,
  };
}

const AVISO_PROTOTIPO = 'Prototipo HDN: aquí el banco conectaría con una persona. No se llama a nadie.';

/** Lo primero que dice la voz al abrir la app: cómo se maneja. Con TalkBack, los toques son suyos. */
const BIENVENIDA = {
  tactil:
    'Sabadell te guía. Te voy leyendo cada pantalla. Toca cualquier cosa para oírla y toca otra vez para pulsarla. ' +
    'Desliza a la derecha o a la izquierda para pasar de una a otra.',
  talkBack: 'Sabadell te guía. Te voy leyendo cada pantalla. Con TalkBack, toca lo que quieras oír.',
};
const BOTON_AYUDA = 'Abajo a la derecha está el botón Hablar con una persona.';

export function montarRecorrido(ventana: Window = window) {
  const documento = ventana.document;
  const $ = <T extends HTMLElement = HTMLElement>(id: string) => documento.getElementById(id) as T;
  const paso = $('paso');
  const verificar = $('verificar');
  const opciones = opcionesDe(ventana.location.search);
  let leida = false;

  // Dentro de la app (ticket 07) se lee el chip de verdad; en un navegador, el chip es simulado.
  const nativo = conectarPuenteNativo(ventana);

  // La voz propia de la app (en la app, la de Android) y sus sonidos. Sin voz, avisa el lector de pantalla.
  const conVoz = opciones.voz ?? nativo !== null;
  const voz: Voz | null = conVoz ? (nativo?.voz ?? vozWeb(ventana)) : null;
  const sonidos = conVoz ? sonidosWeb(ventana) : null;
  const anunciador = voz ? anunciadorDeVoz(voz) : anunciadorWeb(documento.body);
  if (voz) {
    // Con TalkBack encendido los toques son suyos; sin él, se toca para oír y otra vez para pulsar.
    let talkBack = nativo?.lectorDePantalla() ?? false;
    nativo?.alCambiarLectorDePantalla((activo) => (talkBack = activo));
    guiaTactil(documento.body, { voz, sonidos, activa: () => !talkBack });
    voz.decir(talkBack ? BIENVENIDA.talkBack : BIENVENIDA.tactil, 'interrumpir');
    voz.decir(`${describir(paso)} ${BOTON_AYUDA}`, 'cola');
  }

  const lectorChip =
    nativo?.lectorChip ??
    lectorChipSimulado({ fallos: opciones.fallos, nfc: opciones.nfc, firmaComprobada: opciones.firmaComprobada });

  // En la app, con un DNI de verdad, los datos de ejemplo del paso 2 no coincidirían: no se pasan.
  const datosPaso2 =
    nativo || opciones.paso2 === 'no'
      ? undefined
      : { ...PASO2_DE_EJEMPLO, ...(opciones.paso2 === 'distinto' ? { segundoApellido: 'Gómez' } : {}) };

  // El directo: el CAN ya guardado en el móvil (se guarda en lectura.html) y los datos tapados en la proyección.
  const canGuardado = opciones.directo ? (nativo ? nativo.canGuardado() : CAN_DEL_NAVEGADOR) : null;

  documento.getElementById('leer')!.addEventListener('click', () => {
    leida = true;
    $('biometricos').innerHTML = '<p class="hdn-aceptada hdn-check">Leída y aceptada</p>';
    verificar.setAttribute('aria-disabled', 'false');
    anunciador.anunciar('Documentación leída y aceptada.', 'normal');
  });

  // Vibración real (la app o Chrome para Android) y, además, visible en pantalla para la proyección y el vídeo.
  const vibrador = vibracionVisible(nativo?.vibrador ?? vibradorWeb(), $('vibracion'));

  // La cámara frontal con detección de caras, con su vista previa para quien mira la demo (la persona ciega no la
  // necesita). Con ?video=simulado, una cara simulada.
  // En iPhone, la app hace la vídeo-identificación con su cámara nativa (y pinta la imagen en el hueco de la página).
  const videoIdentificacion = opciones.videoSimulado
    ? videoSimulado()
    : nativo?.videoIdentificacion
      ? conVistaPreviaNativa(paso, nativo.videoIdentificacion, nativo.colocarVistaCamara)
      : conVistaPrevia($<HTMLVideoElement>('vista'), paso, videoIdentificacionWeb({ video: $<HTMLVideoElement>('vista'), rutaMediapipe: '../dist/mediapipe' }));

  // La cámara del CAN también se ve: en la app, la vista previa nativa encima del hueco que deja la página; en el
  // navegador, el hueco de una cámara simulada que acaba leyendo 123456.
  const camaraCan = conVistaPreviaCan(paso, nativo?.camaraCan ?? camaraCanSimulada(), nativo ? nativo.colocarVistaCamara : null);

  let sesion: Sesion | null = null;

  // En el prototipo no se llama a nadie: se ve y, después del aviso del módulo (para no pisarlo), se dice.
  let temporizadorAviso: ReturnType<typeof setTimeout> | undefined;
  function avisarDelPrototipo() {
    const nota = $('aviso-prototipo');
    nota.hidden = false;
    clearTimeout(temporizadorAviso);
    temporizadorAviso = setTimeout(() => {
      anunciador.anunciar(AVISO_PROTOTIPO, 'normal');
      temporizadorAviso = setTimeout(() => (nota.hidden = true), 8000);
    }, 3000);
  }

  // El botón flotante del alta: dentro de la identificación, pide Ayuda humana sin perder la pantalla.
  $('ayuda').addEventListener('click', () => {
    if (sesion) sesion.pedirAyudaHumana();
    else anunciador.anunciar(AVISO_PROTOTIPO, 'normal');
  });

  // Si la app se va a segundo plano (una llamada, los ajustes del NFC…), se pausa; al volver, se sigue donde estaba.
  let pausadaAlOcultar = false;
  documento.addEventListener('visibilitychange', () => {
    if (!sesion) return;
    if (documento.hidden) {
      pausadaAlOcultar = true;
      sesion.pausar();
    } else if (pausadaAlOcultar) {
      pausadaAlOcultar = false;
      sesion.retomar();
    }
  });

  verificar.addEventListener('click', () => {
    if (!leida) {
      anunciador.anunciar('Antes, lee la documentación de datos biométricos.', 'urgente');
      return;
    }
    if (opciones.directo && !canGuardado) {
      const aviso = $('aviso-directo');
      aviso.textContent = 'Prototipo HDN: no hay ningún CAN guardado en este móvil. Guárdalo antes en lectura.html.';
      aviso.hidden = false;
      console.warn('?directo sin CAN guardado: se pide escribirlo.');
    }
    const actual = arrancar(paso, {
      puertos: {
        lectorChip,
        // En la app, la cámara de atrás con ML Kit (ticket 08); en el navegador, una simulada que acaba leyendo 123456.
        camaraCan,
        videoIdentificacion,
        anunciador,
        vibrador,
      },
      vibracionDuranteLectura: opciones.vibracionDuranteLectura,
      datosPaso2,
      canGuardado: canGuardado ?? undefined,
      taparDatos: opciones.taparDatos,
      voz: voz ?? undefined,
      sonidos: sonidos ?? undefined,
    });
    sesion = actual;
    actual.escuchar('ayudaHumana', ({ desde }) => {
      console.info('Ayuda humana pedida desde', desde);
      avisarDelPrototipo();
    });
    actual.escuchar('resultado', (resultado) => {
      // Sin los datos del DNI: en la app son los de verdad.
      console.info('Sabadell te guía ha terminado por la ruta:', resultado.ruta);
      sesion = null;
      $('aviso-directo').hidden = true;
      if (resultado.ruta === 'foto') {
        const titulo = pintarConsejos(paso, anunciador);
        if (voz) voz.decir(describir(paso), 'cola');
        else titulo.focus();
        return;
      }
      paso.innerHTML = '<h1 class="hdn-titulo" tabindex="-1">Paso 4/6</h1><p class="hdn-texto">Aquí sigue el alta, fuera de esta demo.</p>';
      if (voz) voz.decir(describir(paso), 'interrumpir');
      else paso.querySelector('h1')!.focus();
    });
  });
}

/**
 * Con una cámara abierta, la pantalla se ajusta al móvil: sin cabecera ni desplazamiento, y la imagen en el centro,
 * tan grande como quepa (los estilos de .hdn-camara-abierta en alta.css).
 */
function modoCamara(pantalla: HTMLElement, abierta: boolean) {
  const documento = pantalla.ownerDocument;
  documento.body.classList.toggle('hdn-camara-abierta', abierta);
  if (abierta && documento.scrollingElement) documento.scrollingElement.scrollTop = 0;
}

/** La imagen de la cámara va entre lo que dice la guía (la línea de estado) y los botones. */
function ponerEnPantalla(pantalla: HTMLElement, vista: HTMLElement) {
  const linea = pantalla.querySelector('.hdn-estado');
  if (linea) linea.after(vista);
  else pantalla.append(vista);
}

/** La vista previa de la cámara frontal se ve, centrada y ajustada al móvil, mientras la cámara está abierta. */
function conVistaPrevia(vista: HTMLVideoElement, pantalla: HTMLElement, base: VideoIdentificacion): VideoIdentificacion {
  return {
    async abrir() {
      // Se mueve antes de abrir la cámara: mover un vídeo que ya se está reproduciendo podría pararlo.
      ponerEnPantalla(pantalla, vista);
      const apertura = await base.abrir();
      if (!apertura.ok) return apertura;
      vista.hidden = false;
      modoCamara(pantalla, true);
      const { video } = apertura;
      return {
        ok: true,
        video: {
          seguirCara: (fn) => video.seguirCara(fn),
          grabar: (ms) => video.grabar(ms),
          cerrar() {
            vista.hidden = true;
            modoCamara(pantalla, false);
            video.cerrar();
          },
        },
      };
    },
  };
}

type ColocarVista = (hueco: HuecoCamara | null, anchoVentana: number) => void;

/**
 * El hueco de una cámara nativa: la página lo deja centrado y ajustado al móvil, y la app pinta la imagen encima
 * (colocar); cada vez que el hueco cambia de tamaño o de sitio se le vuelve a decir dónde está. Sin «colocar» (en el
 * navegador), se ve el hueco de una cámara simulada. Devuelve cómo quitarlo.
 */
function abrirHueco(pantalla: HTMLElement, colocar: ColocarVista | null, clase: string): () => void {
  const documento = pantalla.ownerDocument;
  const ventana = documento.defaultView!;
  const hueco = documento.createElement('div');
  hueco.className = `demo-camara demo-camara--nativa ${clase}${colocar ? '' : ' demo-camara--simulada'}`;
  hueco.setAttribute('aria-hidden', 'true');
  ponerEnPantalla(pantalla, hueco);
  modoCamara(pantalla, true);

  let quitado = false;
  let cuadro = 0;
  const informar = () => {
    cuadro = 0;
    if (quitado || !colocar) return;
    const r = hueco.getBoundingClientRect();
    colocar({ x: r.left, y: r.top, ancho: r.width, alto: r.height }, ventana.innerWidth);
  };
  // Como mucho una vez por fotograma de la pantalla.
  const pedir = () => {
    if (!cuadro) cuadro = ventana.requestAnimationFrame?.(informar) ?? ventana.setTimeout(informar, 16);
  };
  const observador = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(pedir);
  observador?.observe(hueco);
  ventana.addEventListener('resize', pedir);
  ventana.addEventListener('scroll', pedir, true);
  pedir();

  return () => {
    if (quitado) return;
    quitado = true;
    observador?.disconnect();
    ventana.removeEventListener('resize', pedir);
    ventana.removeEventListener('scroll', pedir, true);
    if (cuadro) (ventana.cancelAnimationFrame ?? ventana.clearTimeout).call(ventana, cuadro);
    hueco.remove();
    colocar?.(null, ventana.innerWidth);
    modoCamara(pantalla, false);
  };
}

/** La cámara del CAN con su vista previa nativa (en el navegador, el hueco de la cámara simulada). */
function conVistaPreviaCan(pantalla: HTMLElement, base: CamaraCan, colocar: ColocarVista | null): CamaraCan {
  return {
    abrir(alVer, alFallar) {
      const quitar = abrirHueco(pantalla, colocar, 'demo-camara--can');
      const cerrar = base.abrir(alVer, (motivo) => {
        quitar();
        alFallar(motivo);
      });
      return () => {
        quitar();
        cerrar();
      };
    },
  };
}

/** La vídeo-identificación nativa (en iPhone), con su vista previa en el hueco que deja la página. */
function conVistaPreviaNativa(pantalla: HTMLElement, base: VideoIdentificacion, colocar: ColocarVista): VideoIdentificacion {
  return {
    async abrir() {
      const quitar = abrirHueco(pantalla, colocar, 'demo-camara--frontal');
      const apertura = await base.abrir().catch((error: unknown) => {
        quitar();
        throw error;
      });
      if (!apertura.ok) {
        quitar();
        return apertura;
      }
      const { video } = apertura;
      return {
        ok: true,
        video: {
          seguirCara: (fn) => video.seguirCara(fn),
          grabar: (ms) => video.grabar(ms),
          cerrar() {
            quitar();
            video.cerrar();
          },
        },
      };
    },
  };
}
