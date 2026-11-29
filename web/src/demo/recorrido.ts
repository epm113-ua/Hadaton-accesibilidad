// La página del recorrido de la demo (web/demo/index.html): la réplica del paso 3/6 del alta, que arranca
// HDN ID Accesible al pulsar «Verificar identidad». Solo para la demo: datos de ejemplo (o los del DNI leído en la app)
// y nada se envía a ningún sitio. Sus opciones para ensayar (?directo, ?tapar, ?video=simulado…) están en OpcionesDemo.
import { anunciadorWeb, arrancar, conectarPuenteNativo, videoIdentificacionWeb, vibradorWeb, type Sesion } from '../index';
import type { DatosPaso2, EstadoNfc, MotivoSinLectura, VideoIdentificacion } from '../index';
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
  };
}

const AVISO_PROTOTIPO = 'Prototipo HDN: aquí el banco conectaría con una persona. No se llama a nadie.';

export function montarRecorrido(ventana: Window = window) {
  const documento = ventana.document;
  const $ = <T extends HTMLElement = HTMLElement>(id: string) => documento.getElementById(id) as T;
  const paso = $('paso');
  const verificar = $('verificar');
  const anunciador = anunciadorWeb(documento.body);
  const opciones = opcionesDe(ventana.location.search);
  let leida = false;

  // Dentro de la app (ticket 07) se lee el chip de verdad; en un navegador, el chip es simulado.
  const nativo = conectarPuenteNativo(ventana);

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
  const videoIdentificacion =
    opciones.videoSimulado
      ? videoSimulado()
      : conVistaPrevia($<HTMLVideoElement>('vista'), paso, videoIdentificacionWeb({ video: $<HTMLVideoElement>('vista'), rutaMediapipe: '../dist/mediapipe' }));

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
        camaraCan: nativo?.camaraCan ?? camaraCanSimulada(),
        videoIdentificacion,
        anunciador,
        vibrador,
      },
      vibracionDuranteLectura: opciones.vibracionDuranteLectura,
      datosPaso2,
      canGuardado: canGuardado ?? undefined,
      taparDatos: opciones.taparDatos,
    });
    sesion = actual;
    actual.escuchar('ayudaHumana', ({ desde }) => {
      console.info('Ayuda humana pedida desde', desde);
      avisarDelPrototipo();
    });
    actual.escuchar('resultado', (resultado) => {
      // Sin los datos del DNI: en la app son los de verdad.
      console.info('HDN ID Accesible ha terminado por la ruta:', resultado.ruta);
      sesion = null;
      $('aviso-directo').hidden = true;
      if (resultado.ruta === 'foto') {
        pintarConsejos(paso, anunciador).focus();
        return;
      }
      paso.innerHTML = '<h1 class="hdn-titulo" tabindex="-1">Paso 4/6</h1><p class="hdn-texto">Aquí sigue el alta, fuera de esta demo.</p>';
      paso.querySelector('h1')!.focus();
    });
  });
}

/** La vista previa de la cámara frontal se ve, al final de la pantalla del vídeo, mientras la cámara está abierta. */
function conVistaPrevia(vista: HTMLVideoElement, pantalla: HTMLElement, base: VideoIdentificacion): VideoIdentificacion {
  return {
    async abrir() {
      // Se mueve antes de abrir la cámara: mover un vídeo que ya se está reproduciendo podría pararlo.
      pantalla.append(vista);
      const apertura = await base.abrir();
      if (!apertura.ok) return apertura;
      vista.hidden = false;
      const { video } = apertura;
      return {
        ok: true,
        video: {
          seguirCara: (fn) => video.seguirCara(fn),
          grabar: (ms) => video.grabar(ms),
          cerrar() {
            vista.hidden = true;
            video.cerrar();
          },
        },
      };
    },
  };
}
