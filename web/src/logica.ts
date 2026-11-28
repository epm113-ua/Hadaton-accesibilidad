// Lógica pura de la identificación (viene del prototipo de estados): no toca la página ni el dispositivo.
// aplicar(estado, acción) devuelve el estado siguiente, con el aviso y la señal que percibe la persona.
import type { DatosChip } from './puertos';

export type Senal = 'atencion' | 'buscando' | 'cerca' | 'quieto' | 'hecho' | 'error';

export const PATRONES: Record<Senal, readonly number[]> = {
  atencion: [100],
  buscando: [80, 700, 80, 700, 80],
  cerca: [60, 110, 60, 110, 60, 110, 60],
  quieto: [1200],
  hecho: [350, 150, 350],
  error: [120, 100, 120, 100, 120],
};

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
  | { tipo: 'lecturaCompleta'; datos: DatosChip; firmaComprobada: boolean }
  | { tipo: 'confirmarDatos' }
  | { tipo: 'empezarVideo' }
  | { tipo: 'videoGrabado'; referencia: string }
  | { tipo: 'continuar' }
  | { tipo: 'usarFoto' };

export interface Estado {
  paso: Paso;
  /** Cómo acredita el DNI: leyendo el chip o con la foto del proceso actual del alta. */
  ruta: 'chip' | 'foto';
  can: string | null;
  chip: { datos: DatosChip; firmaComprobada: boolean } | null;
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
    chip: null,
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
  buscaChip: ['chipDetectado', 'lecturaCompleta'],
  leeChip: ['lecturaCompleta'],
  confirmaDatos: ['confirmarDatos'],
  video: ['empezarVideo'],
  grabando: ['videoGrabado'],
  enviada: ['continuar'],
  terminada: [],
};

function motivo(e: Estado, a: Accion): string {
  if (e.paso === 'terminada') return 'La identificación ya ha terminado.';
  if (a.tipo === 'chipDetectado' || a.tipo === 'lecturaCompleta') return 'No hay ninguna lectura del chip en marcha.';
  if (a.tipo === 'empezarVideo' && e.paso === 'grabando') return 'El vídeo ya se está grabando.';
  if (a.tipo === 'videoGrabado') return 'No hay ningún vídeo grabándose.';
  return `La acción «${a.tipo}» no encaja en el paso «${e.paso}».`;
}

export function aplicar(e0: Estado, a: Accion): Estado {
  const e = { ...e0, rechazo: null };
  if (!PERMITIDAS[e0.paso].includes(a.tipo)) return { ...e0, rechazo: motivo(e0, a) };
  switch (a.tipo) {
    case 'empezar':
      return { ...e, paso: 'escribeCan', aviso: 'Escribe los 6 dígitos del CAN.', senal: 'atencion' };
    case 'escribirCan':
      if (!/^\d{6}$/.test(a.can)) return { ...e, aviso: 'Faltan dígitos: el CAN tiene 6.', senal: 'error' };
      return { ...e, paso: 'buscaChip', can: a.can, aviso: 'Apoya el DNI detrás del móvil.', senal: 'buscando' };
    case 'chipDetectado':
      return { ...e, paso: 'leeChip', aviso: 'Chip encontrado. No lo muevas.', senal: 'quieto' };
    case 'lecturaCompleta': {
      const { datos, firmaComprobada } = a;
      // Sin la firma comprobada nunca se dice «verificado».
      const resultado = firmaComprobada ? 'DNI verificado' : 'DNI leído';
      return {
        ...e,
        paso: 'confirmaDatos',
        chip: { datos, firmaComprobada },
        aviso: `${resultado}: ${datos.nombre} ${datos.primerApellido}.`,
        senal: 'hecho',
      };
    }
    case 'confirmarDatos':
      return { ...e, paso: 'video', aviso: 'Móvil a la altura de tu cara.', senal: 'atencion' };
    case 'empezarVideo':
      return { ...e, paso: 'grabando', aviso: 'Grabando. Mira al móvil.', senal: 'atencion' };
    case 'videoGrabado':
      return { ...e, paso: 'enviada', referenciaVideo: a.referencia, aviso: 'Listo. El banco revisará tu identidad.', senal: 'hecho' };
    case 'continuar':
      return { ...e, paso: 'terminada' };
    case 'usarFoto':
      return { ...e, paso: 'terminada', ruta: 'foto' };
  }
}
