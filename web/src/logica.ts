// Lógica pura de la identificación (viene del prototipo de estados): no toca la página ni el dispositivo.
// aplicar(estado, acción) devuelve el estado siguiente, con el aviso y la señal que percibe la persona.
import type { DniLeido, EstadoNfc, MotivoSinLectura, Prioridad, Senal } from './puertos';

/** Duración del vídeo de la prueba de vida. */
export const DURACION_VIDEO_MS = 5000;

export const PATRONES: Record<Senal, readonly number[]> = {
  atencion: [100],
  buscando: [80, 700, 80, 700, 80],
  cerca: [60, 110, 60, 110, 60, 110, 60],
  quieto: [1200],
  hecho: [350, 150, 350],
  error: [120, 100, 120, 100, 120],
};

/** Solo los errores y «quieto» interrumpen al lector de pantalla. */
export function prioridadDe(senal: Senal): Prioridad {
  return senal === 'error' || senal === 'quieto' ? 'urgente' : 'normal';
}

export const LONGITUD_CAN = 6;
/** Fallos de lectura (error o DNI separado) tras los que se ofrece la foto del DNI. */
export const MAX_FALLOS_LECTURA = 3;
export const canCompleto = (can: string) => new RegExp(`^\\d{${LONGITUD_CAN}}$`).test(can);

/** Sin la firma del Estado comprobada nunca se dice «verificado». */
export const textoDniLeido = (firmaComprobada: boolean) => (firmaComprobada ? 'DNI verificado' : 'DNI leído');

export type Ruta = 'chip' | 'foto';

export type Paso =
  | 'inicio'
  | 'escribeCan'
  | 'buscaChip'
  | 'leeChip'
  | 'leeDatos'
  | 'nfcApagado'
  | 'sinLectura'
  | 'sinNfc'
  | 'confirmaDatos'
  | 'video'
  | 'grabando'
  | 'enviada'
  | 'terminada';

export type Accion =
  | { tipo: 'empezar' }
  | { tipo: 'escribirCan'; can: string }
  | { tipo: 'chipDetectado' }
  | ({ tipo: 'lecturaCompleta' } & DniLeido)
  | { tipo: 'leyendoDatos' }
  | { tipo: 'lecturaFallida'; motivo: MotivoSinLectura }
  | { tipo: 'abrirAjustesNfc' }
  | { tipo: 'reintentarLectura' }
  | { tipo: 'confirmarDatos' }
  | { tipo: 'empezarVideo' }
  | { tipo: 'videoGrabado'; referencia: string }
  | { tipo: 'continuar' }
  | { tipo: 'usarFoto' };

export interface Estado {
  paso: Paso;
  /** Cómo acredita el DNI: leyendo el chip o con la foto del proceso actual del alta. */
  ruta: Ruta;
  can: string | null;
  dni: DniLeido | null;
  /** Lecturas fallidas por error o DNI separado; un CAN rechazado no cuenta. */
  fallosLectura: number;
  referenciaVideo: string | null;
  /** Lo que se dice al llegar a este estado. Vacío si no hay nada que decir (y entonces tampoco vibra). */
  aviso: string;
  senal: Senal;
  /** Error de la pantalla actual, que además de anunciarse se ve (como los errores del alta); null si no hay. */
  error: string | null;
  /** Motivo por el que se rechazó la última acción; null si se aplicó. */
  rechazo: string | null;
}

export function inicial(): Estado {
  return {
    paso: 'inicio',
    ruta: 'chip',
    can: null,
    dni: null,
    fallosLectura: 0,
    referenciaVideo: null,
    aviso: 'Primero tu DNI, luego un vídeo.',
    senal: 'atencion',
    error: null,
    rechazo: null,
  };
}

/** Acciones que tienen sentido en cada paso. Cualquier otra se rechaza sin cambiar nada. */
const PERMITIDAS: Record<Paso, Accion['tipo'][]> = {
  inicio: ['empezar', 'usarFoto'],
  escribeCan: ['escribirCan'],
  buscaChip: ['chipDetectado', 'lecturaCompleta', 'lecturaFallida', 'usarFoto'],
  leeChip: ['leyendoDatos', 'lecturaCompleta', 'lecturaFallida'],
  leeDatos: ['lecturaCompleta', 'lecturaFallida'],
  nfcApagado: ['abrirAjustesNfc', 'reintentarLectura'],
  sinLectura: ['usarFoto'],
  sinNfc: ['usarFoto'],
  confirmaDatos: ['confirmarDatos'],
  video: ['empezarVideo'],
  grabando: ['videoGrabado'],
  enviada: ['continuar'],
  terminada: [],
};

function motivoDelRechazo(estado: Estado, accion: Accion): string {
  if (estado.paso === 'terminada') return 'La identificación ya ha terminado.';
  if (['chipDetectado', 'leyendoDatos', 'lecturaCompleta', 'lecturaFallida'].includes(accion.tipo))
    return 'No hay ninguna lectura del chip en marcha.';
  if (accion.tipo === 'empezarVideo' && estado.paso === 'grabando') return 'El vídeo ya se está grabando.';
  if (accion.tipo === 'videoGrabado') return 'No hay ningún vídeo grabándose.';
  return `La acción «${accion.tipo}» no encaja en el paso «${estado.paso}».`;
}

export function aplicar(anterior: Estado, accion: Accion): Estado {
  if (!PERMITIDAS[anterior.paso].includes(accion.tipo)) {
    return { ...anterior, rechazo: motivoDelRechazo(anterior, accion) };
  }
  const estado: Estado = { ...anterior, rechazo: null, error: null };
  switch (accion.tipo) {
    case 'empezar':
      return { ...estado, paso: 'escribeCan', aviso: 'Escribe los 6 dígitos del CAN.', senal: 'atencion' };
    case 'escribirCan':
      if (!canCompleto(accion.can)) return { ...estado, aviso: 'Faltan dígitos: el CAN tiene 6.', senal: 'error' };
      return { ...estado, paso: 'buscaChip', can: accion.can, aviso: 'Apoya el DNI detrás del móvil.', senal: 'buscando' };
    case 'chipDetectado':
      return { ...estado, paso: 'leeChip', aviso: 'Chip encontrado. No lo muevas.', senal: 'quieto' };
    case 'lecturaCompleta': {
      const { datos, firmaComprobada } = accion;
      return {
        ...estado,
        paso: 'confirmaDatos',
        dni: { datos, firmaComprobada },
        aviso: `${textoDniLeido(firmaComprobada)}: ${datos.nombre} ${datos.primerApellido}.`,
        senal: 'hecho',
      };
    }
    case 'leyendoDatos':
      // Solo cambia la línea de estado: con el DNI apoyado, ni se habla ni se vibra.
      return { ...estado, paso: 'leeDatos', aviso: '' };
    case 'lecturaFallida':
      return trasLecturaFallida(estado, accion.motivo);
    case 'abrirAjustesNfc':
      return { ...estado, aviso: 'Activa el NFC y vuelve aquí.', senal: 'atencion' };
    case 'reintentarLectura':
      // Si el NFC se pidió al empezar, aún no hay CAN.
      if (!estado.can) return { ...estado, paso: 'escribeCan', aviso: 'Escribe los 6 dígitos del CAN.', senal: 'atencion' };
      return { ...estado, paso: 'buscaChip', aviso: 'Apoya el DNI detrás del móvil.', senal: 'buscando' };
    case 'confirmarDatos':
      return { ...estado, paso: 'video', aviso: 'Móvil a la altura de tu cara.', senal: 'atencion' };
    case 'empezarVideo':
      return { ...estado, paso: 'grabando', aviso: 'Grabando. Mira al móvil.', senal: 'atencion' };
    case 'videoGrabado':
      return {
        ...estado,
        paso: 'enviada',
        referenciaVideo: accion.referencia,
        aviso: 'Listo. El banco revisará tu identidad.',
        senal: 'hecho',
      };
    case 'continuar':
      return { ...estado, paso: 'terminada' };
    case 'usarFoto':
      return { ...estado, paso: 'terminada', ruta: 'foto' };
  }
}

const OFRECER_FOTO = 'Puedes hacer una foto del DNI.';
export const MOVIL_SIN_NFC = 'Este móvil no puede leer el chip del DNI.';

/** Pasos en los que hay una lectura del chip en marcha. */
export const leyendoChip = (paso: Paso) => paso === 'buscaChip' || paso === 'leeChip' || paso === 'leeDatos';

/** Motivo con el que termina una lectura que no se puede hacer por el NFC. */
export const motivoPorNfc = (nfc: Exclude<EstadoNfc, 'activado'>): MotivoSinLectura =>
  nfc === 'apagado' ? 'nfcApagado' : 'sinNfc';

/**
 * ¿Hay que mirar el NFC? Al llegar a escribir el CAN y al ir a buscar el chip (no al volver a buscarlo tras un fallo),
 * para que nadie empiece un camino que su móvil no le deja terminar.
 */
export const necesitaNfc = (antes: Estado, despues: Estado) =>
  (despues.paso === 'escribeCan' || despues.paso === 'buscaChip') && antes.paso !== despues.paso && !leyendoChip(antes.paso);

/** Con el NFC apagado o sin NFC, en vez de seguir se pide activarlo o se ofrece la foto. */
export function segunNfc(estado: Estado, nfc: EstadoNfc): Estado {
  return nfc === 'activado' ? estado : trasLecturaFallida(estado, motivoPorNfc(nfc));
}

/**
 * Qué vibra la persona en este estado (null: nada). Con el DNI apoyado y la vibración en «toques», la señal «quieto»
 * se nota como un toque corto: una vibración larga podría mover el DNI y cortar la lectura.
 */
export function senalVibrada(estado: Estado, vibracionDuranteLectura: 'toques' | 'completa'): Senal | null {
  if (!estado.aviso) return null;
  if (estado.paso === 'leeChip' && vibracionDuranteLectura === 'toques') return 'atencion';
  return estado.senal;
}

function trasLecturaFallida(estado: Estado, motivo: MotivoSinLectura): Estado {
  switch (motivo) {
    case 'canIncorrecto': {
      const aviso = 'Ese CAN no abre el chip. Es necesario que lo revises: son los 6 números de abajo a la derecha, en la cara de tu foto.';
      return { ...estado, paso: 'escribeCan', can: null, aviso, senal: 'error', error: aviso };
    }
    case 'nfcApagado':
      return { ...estado, paso: 'nfcApagado', aviso: 'El NFC está apagado. Actívalo en los ajustes.', senal: 'error' };
    case 'sinNfc':
      return { ...estado, paso: 'sinNfc', aviso: `${MOVIL_SIN_NFC} ${OFRECER_FOTO}`, senal: 'error' };
    case 'dniSeparado':
    case 'error': {
      const fallosLectura = estado.fallosLectura + 1;
      if (fallosLectura >= MAX_FALLOS_LECTURA) {
        return { ...estado, paso: 'sinLectura', fallosLectura, aviso: `No hemos podido leer el chip. ${OFRECER_FOTO}`, senal: 'error' };
      }
      const aviso =
        motivo === 'dniSeparado'
          ? 'Se ha separado el DNI. Vuelve a apoyarlo detrás del móvil.'
          : 'No hemos podido leer el chip. Vuelve a apoyar el DNI detrás del móvil.';
      return { ...estado, paso: 'buscaChip', fallosLectura, aviso, senal: 'error', error: aviso };
    }
  }
}
