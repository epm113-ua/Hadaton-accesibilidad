// Lógica pura de la identificación (viene del prototipo de estados): no toca la página ni el dispositivo.
// aplicar(estado, acción) devuelve el estado siguiente, con el aviso y la señal que percibe la persona.
import type { DniLeido, Prioridad, Senal } from './puertos';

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
export const canCompleto = (can: string) => new RegExp(`^\\d{${LONGITUD_CAN}}$`).test(can);

/** Sin la firma del Estado comprobada nunca se dice «verificado». */
export const textoDniLeido = (firmaComprobada: boolean) => (firmaComprobada ? 'DNI verificado' : 'DNI leído');

export type Ruta = 'chip' | 'foto';

export type Paso =
  | 'inicio'
  | 'escribeCan'
  | 'buscaChip'
  | 'leeChip'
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
  referenciaVideo: string | null;
  aviso: string;
  senal: Senal;
  /** Motivo por el que se rechazó la última acción; null si se aplicó. */
  rechazo: string | null;
}

export function inicial(): Estado {
  return {
    paso: 'inicio',
    ruta: 'chip',
    can: null,
    dni: null,
    referenciaVideo: null,
    aviso: 'Primero tu DNI, luego un vídeo.',
    senal: 'atencion',
    rechazo: null,
  };
}

/** Acciones que tienen sentido en cada paso. Cualquier otra se rechaza sin cambiar nada. */
const PERMITIDAS: Record<Paso, Accion['tipo'][]> = {
  inicio: ['empezar', 'usarFoto'],
  escribeCan: ['escribirCan'],
  buscaChip: ['chipDetectado', 'lecturaCompleta', 'usarFoto'],
  leeChip: ['lecturaCompleta'],
  confirmaDatos: ['confirmarDatos'],
  video: ['empezarVideo'],
  grabando: ['videoGrabado'],
  enviada: ['continuar'],
  terminada: [],
};

function motivoDelRechazo(estado: Estado, accion: Accion): string {
  if (estado.paso === 'terminada') return 'La identificación ya ha terminado.';
  if (accion.tipo === 'chipDetectado' || accion.tipo === 'lecturaCompleta') return 'No hay ninguna lectura del chip en marcha.';
  if (accion.tipo === 'empezarVideo' && estado.paso === 'grabando') return 'El vídeo ya se está grabando.';
  if (accion.tipo === 'videoGrabado') return 'No hay ningún vídeo grabándose.';
  return `La acción «${accion.tipo}» no encaja en el paso «${estado.paso}».`;
}

export function aplicar(anterior: Estado, accion: Accion): Estado {
  if (!PERMITIDAS[anterior.paso].includes(accion.tipo)) {
    return { ...anterior, rechazo: motivoDelRechazo(anterior, accion) };
  }
  const estado: Estado = { ...anterior, rechazo: null };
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
