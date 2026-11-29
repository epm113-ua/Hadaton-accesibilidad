// Puente con la app Android (ticket 02): la web no puede leer el chip del DNI, así que lo hace la app.
// La app expone window.HdnPuente (solo admite texto) y responde llamando a window.hdnNativo.recibir('<json>').
import { datosDesdeDg1 } from './mrz';
import { motivoPorNfc } from './logica';
import type {
  AperturaVideo,
  AvisosLectura,
  CamaraCan,
  EstadoNfc,
  FalloCamara,
  LecturaChip,
  LectorChip,
  LineaTexto,
  MotivoSinLectura,
  PosicionCara,
  Vibrador,
  VideoAbierto,
  VideoIdentificacion,
  Voz,
} from './puertos';

/** Lo que la app Android expone a la página como window.HdnPuente. */
export interface PuenteNativo {
  estadoNfc(): string;
  leerChip(can: string): void;
  cancelarLectura(): void;
  /** Patrón en JSON: «[80,700,80]». */
  vibrar(patronJson: string): void;
  /** «» si no hay ninguno guardado. */
  canGuardado(): string;
  guardarCan(can: string): void;
  /** Abre los ajustes del móvil donde se activa el NFC. */
  abrirAjustesNfc(): void;
  /** Abre la cámara de atrás con el reconocimiento de texto (ML Kit). */
  abrirCamaraCan(): void;
  cerrarCamaraCan(): void;
  /**
   * Dónde se ve la vista previa de la cámara del CAN, en píxeles de la página:
   * «{"x","y","ancho","alto","anchoVentana"}». Con «», se oculta.
   */
  colocarVistaCamara(json: string): void;
  /** La voz de Android. Con «interrumpir», corta lo que estuviera diciendo. */
  hablar(texto: string, interrumpir: boolean): void;
  callar(): void;
  /** ¿Está encendido el lector de pantalla (TalkBack en Android, VoiceOver en iPhone)? */
  lectorDePantalla(): boolean;
  /**
   * Solo en iPhone: la vídeo-identificación con la cámara frontal nativa (detección de caras de Vision). Responde con
   * «camaraFrontalAbierta» o «camaraFrontalFallida»; después, «cara» con cada fotograma analizado. En Android no
   * existe: la cámara frontal la usa la propia web.
   */
  abrirCamaraFrontal?(): void;
  cerrarCamaraFrontal?(): void;
  /** Graba el vídeo durante esos milisegundos; responde con «videoGrabado» o «videoFallido». */
  grabarVideo?(duracionMs: number): void;
}

/**
 * Lo que la app envía a la página. El DG1 va en base64, tal como sale del chip.
 * Si el chip se pierde a mitad, llega como lectura fallida con motivo «dniSeparado».
 * «detalle» es el mensaje técnico del fallo, para depurar.
 */
export type EventoNativo =
  | { tipo: 'chipDetectado' }
  | { tipo: 'leyendo' }
  | { tipo: 'lectura'; ok: true; dg1: string; firmaComprobada: boolean }
  | { tipo: 'lectura'; ok: false; motivo: MotivoSinLectura; detalle?: string }
  | { tipo: 'textoCamara'; lineas: LineaTexto[] }
  | { tipo: 'camaraFallida'; motivo: FalloCamara }
  | { tipo: 'lectorDePantalla'; activo: boolean }
  | { tipo: 'camaraFrontalAbierta' }
  | { tipo: 'camaraFrontalFallida'; motivo: FalloCamara }
  | { tipo: 'cara'; cara: PosicionCara | null }
  | { tipo: 'videoGrabado'; referencia: string }
  | { tipo: 'videoFallido' };

type EventoCamaraFrontal = Extract<EventoNativo, { tipo: 'camaraFrontalAbierta' | 'camaraFrontalFallida' | 'cara' | 'videoGrabado' | 'videoFallido' }>;
const DE_LA_CAMARA_FRONTAL: ReadonlySet<string> = new Set(['camaraFrontalAbierta', 'camaraFrontalFallida', 'cara', 'videoGrabado', 'videoFallido']);
const esDeLaCamaraFrontal = (evento: EventoNativo): evento is EventoCamaraFrontal => DE_LA_CAMARA_FRONTAL.has(evento.tipo);

/** El hueco de la página donde se ve la vista previa, en píxeles de la página (como getBoundingClientRect). */
export interface HuecoCamara {
  x: number;
  y: number;
  ancho: number;
  alto: number;
}

export interface Nativo {
  lectorChip: LectorChip;
  camaraCan: CamaraCan;
  vibrador: Vibrador;
  voz: Voz;
  canGuardado(): string | null;
  guardarCan(can: string): void;
  /** Coloca la vista previa de la cámara del CAN en ese hueco de la página (null la oculta). */
  colocarVistaCamara(hueco: HuecoCamara | null, anchoVentana: number): void;
  /** ¿Está encendido TalkBack? */
  lectorDePantalla(): boolean;
  /** Avisa cuando se enciende o se apaga TalkBack con la app abierta. */
  alCambiarLectorDePantalla(fn: (activo: boolean) => void): void;
  /** La vídeo-identificación nativa (en iPhone); null si la app no la tiene y la hace la web (en Android). */
  videoIdentificacion: VideoIdentificacion | null;
}

interface Pendiente {
  avisos: AvisosLectura;
  terminar(resultado: LecturaChip): void;
}

/** Conecta con la app si la página se abre dentro de ella; en un navegador normal devuelve null. */
export function conectarPuenteNativo(ventana: Window = window): Nativo | null {
  const puente = (ventana as unknown as { HdnPuente?: PuenteNativo }).HdnPuente;
  if (!puente) return null;

  let pendiente: Pendiente | null = null;
  const terminar = (resultado: LecturaChip) => {
    const p = pendiente;
    pendiente = null;
    p?.terminar(resultado);
  };

  let camara: { alVer(lineas: LineaTexto[]): void; alFallar(motivo: FalloCamara): void } | null = null;
  const alCambiarLector = new Set<(activo: boolean) => void>();

  /** La cámara frontal nativa en curso: cómo termina su apertura, a quién se le dice dónde está la cara y la grabación. */
  let frontal: {
    alAbrir(apertura: AperturaVideo): void;
    alCara: ((cara: PosicionCara | null) => void) | null;
    grabacion: { resolver(r: { referencia: string }): void; fallar(e: Error): void } | null;
  } | null = null;

  const videoAbierto = (): VideoAbierto => {
    return {
      seguirCara(fn) {
        if (frontal) frontal.alCara = fn;
        return () => {
          if (frontal?.alCara === fn) frontal.alCara = null;
        };
      },
      grabar(duracionMs) {
        return new Promise((resolver, fallar) => {
          if (!frontal) return fallar(new Error('La cámara frontal está cerrada.'));
          frontal.grabacion = { resolver, fallar };
          puente.grabarVideo!(duracionMs);
        });
      },
      cerrar() {
        frontal?.grabacion?.fallar(new Error('Se ha cerrado la cámara.'));
        frontal = null;
        puente.cerrarCamaraFrontal!();
      },
    };
  };

  const recibirDeLaCamaraFrontal = (evento: EventoCamaraFrontal) => {
    const actual = frontal;
    switch (evento.tipo) {
      case 'camaraFrontalAbierta':
        actual?.alAbrir({ ok: true, video: videoAbierto() });
        break;
      case 'camaraFrontalFallida':
        frontal = null;
        actual?.alAbrir({ ok: false, motivo: evento.motivo });
        break;
      case 'cara':
        actual?.alCara?.(evento.cara);
        break;
      case 'videoGrabado':
        actual?.grabacion?.resolver({ referencia: evento.referencia });
        if (actual) actual.grabacion = null;
        break;
      case 'videoFallido':
        actual?.grabacion?.fallar(new Error('No se ha podido grabar el vídeo.'));
        if (actual) actual.grabacion = null;
        break;
    }
  };

  function recibir(json: string) {
    const evento = JSON.parse(json) as EventoNativo;
    if (evento.tipo === 'textoCamara') return camara?.alVer(evento.lineas);
    if (evento.tipo === 'camaraFallida') return camara?.alFallar(evento.motivo);
    if (evento.tipo === 'lectorDePantalla') return alCambiarLector.forEach((fn) => fn(evento.activo));
    if (esDeLaCamaraFrontal(evento)) return recibirDeLaCamaraFrontal(evento);
    if (!pendiente) return;
    if (evento.tipo === 'chipDetectado') {
      pendiente.avisos.chipDetectado();
    } else if (evento.tipo === 'leyendo') {
      pendiente.avisos.leyendo?.();
    } else if (evento.ok) {
      try {
        terminar({ ok: true, datos: datosDesdeDg1(evento.dg1), firmaComprobada: evento.firmaComprobada });
      } catch {
        terminar({ ok: false, motivo: 'error' });
      }
    } else {
      terminar({ ok: false, motivo: evento.motivo });
    }
  }
  (ventana as unknown as { hdnNativo: { recibir(json: string): void } }).hdnNativo = { recibir };

  const estadoNfc = (): EstadoNfc => {
    const estado = puente.estadoNfc();
    return estado === 'activado' || estado === 'apagado' ? estado : 'sinNfc';
  };

  return {
    lectorChip: {
      leer(can, avisos) {
        terminar({ ok: false, motivo: 'cancelada' }); // una lectura nueva sustituye a la anterior
        const nfc = estadoNfc();
        if (nfc !== 'activado') return Promise.resolve({ ok: false, motivo: motivoPorNfc(nfc) });
        return new Promise<LecturaChip>((resolve) => {
          pendiente = { avisos, terminar: resolve };
          puente.leerChip(can);
        });
      },
      cancelar() {
        puente.cancelarLectura();
        terminar({ ok: false, motivo: 'cancelada' });
      },
      estadoNfc,
      abrirAjustesNfc: () => puente.abrirAjustesNfc(),
    },
    camaraCan: {
      abrir(alVer, alFallar) {
        const esta = { alVer, alFallar };
        camara = esta;
        puente.abrirCamaraCan();
        return () => {
          if (camara !== esta) return;
          camara = null;
          puente.cerrarCamaraCan();
        };
      },
    },
    vibrador: {
      vibrar(patron) {
        puente.vibrar(JSON.stringify(patron));
      },
    },
    voz: {
      decir: (texto, modo) => puente.hablar(texto, modo === 'interrumpir'),
      callar: () => puente.callar(),
    },
    canGuardado: () => puente.canGuardado() || null,
    guardarCan: (can) => puente.guardarCan(can),
    colocarVistaCamara(hueco, anchoVentana) {
      puente.colocarVistaCamara(hueco ? JSON.stringify({ ...hueco, anchoVentana }) : '');
    },
    lectorDePantalla: () => puente.lectorDePantalla(),
    alCambiarLectorDePantalla: (fn) => void alCambiarLector.add(fn),
    videoIdentificacion: puente.abrirCamaraFrontal
      ? {
          abrir: () =>
            new Promise<AperturaVideo>((alAbrir) => {
              // Una apertura nueva sustituye a la que no hubiera terminado: esa ya no recibe nada.
              frontal = { alAbrir, alCara: null, grabacion: null };
              puente.abrirCamaraFrontal!();
            }),
        }
      : null,
  };
}
