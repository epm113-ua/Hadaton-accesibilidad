// Lógica pura de la identificación (viene del prototipo de estados): no toca la página ni el dispositivo.
// aplicar(estado, acción) devuelve el estado siguiente, con el aviso y la señal que percibe la persona.
import type { DatosChip, DniLeido, EstadoNfc, FalloCamara, MotivoSinLectura, Prioridad, Senal } from './puertos';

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
  | 'camaraCan'
  | 'leeCan'
  | 'buscaChip'
  | 'leeChip'
  | 'leeDatos'
  | 'nfcApagado'
  | 'sinLectura'
  | 'sinNfc'
  | 'confirmaDatos'
  | 'video'
  | 'haceVideo'
  | 'enviada'
  | 'ayudaHumana'
  | 'pausa'
  | 'terminada';

/**
 * Pasos a los que se puede volver tras la Ayuda humana o una pausa: desde la lectura del chip se vuelve a buscarlo,
 * desde el vídeo a empezarlo, y desde «Activa el NFC» a donde iba la persona (y se mira otra vez el NFC).
 */
type PasoDeVuelta = Exclude<Paso, 'leeCan' | 'leeChip' | 'leeDatos' | 'haceVideo' | 'nfcApagado' | 'ayudaHumana' | 'pausa' | 'terminada'>;

/** Lo que la persona escribió en el paso 2 del alta y se compara con el chip. Fechas en AAAA-MM-DD, nacionalidad en ISO (ESP). */
export type CampoPaso2 = 'nombre' | 'primerApellido' | 'segundoApellido' | 'fechaNacimiento' | 'nacionalidad';
export type DatosPaso2 = Pick<DatosChip, CampoPaso2>;
/** Qué campos del chip coinciden con el paso 2. */
export type Coincidencias = Record<CampoPaso2, boolean>;

export type Accion =
  | { tipo: 'empezar' }
  | { tipo: 'escribirCan'; can: string }
  | { tipo: 'noSeMiCan' }
  | { tipo: 'abrirCamaraCan' }
  | { tipo: 'canLeido'; can: string }
  | { tipo: 'camaraCanFallida'; motivo: FalloCamara }
  | { tipo: 'escribirloYo' }
  | { tipo: 'chipDetectado' }
  | ({ tipo: 'lecturaCompleta' } & DniLeido)
  | { tipo: 'leyendoDatos' }
  | { tipo: 'lecturaFallida'; motivo: MotivoSinLectura }
  | { tipo: 'abrirAjustesNfc' }
  | { tipo: 'reintentarLectura' }
  | { tipo: 'confirmarDatos' }
  | { tipo: 'empezarVideo' }
  | { tipo: 'camaraVideoFallida'; motivo: FalloCamara }
  | { tipo: 'videoGrabado'; referencia: string }
  | { tipo: 'continuar' }
  | { tipo: 'usarFoto' }
  | { tipo: 'noSonMisDatos' }
  | { tipo: 'ayudaEspera' }
  | { tipo: 'pedirAyudaHumana'; borradorCan?: string }
  | { tipo: 'volverDeAyudaHumana' }
  | { tipo: 'pausar'; borradorCan?: string }
  | { tipo: 'retomar' };

export interface Estado {
  paso: Paso;
  /** Cómo acredita el DNI: leyendo el chip o con la foto del proceso actual del alta. */
  ruta: Ruta;
  can: string | null;
  dni: DniLeido | null;
  /** Lo que escribió la persona en el paso 2; null si el alta no lo pasa. */
  paso2: DatosPaso2 | null;
  /** El chip frente al paso 2; null si no hay chip leído o no hay datos del paso 2. */
  coincidencias: Coincidencias | null;
  /** Lecturas fallidas por error o DNI separado; un CAN rechazado no cuenta. */
  fallosLectura: number;
  referenciaVideo: string | null;
  /** Lo que se dice al llegar a este estado. Vacío si no hay nada que decir (y entonces tampoco vibra). */
  aviso: string;
  senal: Senal;
  /** Error de la pantalla actual, que además de anunciarse se ve (como los errores del alta); null si no hay. */
  error: string | null;
  /** Niveles de ayuda ya dados en esta pantalla de espera (como mucho, los de AYUDA_BUSCANDO). */
  nivelAyuda: number;
  /** Paso al que se vuelve tras la Ayuda humana o la pausa; null fuera de ellas. */
  vuelta: PasoDeVuelta | null;
  /** CAN a medio escribir al irse a la Ayuda humana o a la pausa, o leído por la cámara, para encontrarlo en las casillas. */
  borradorCan: string | null;
  /** El último CAN que leyó la cámara; si no es null, la persona ya usó la cámara (para proponer el otro método). */
  canDeLaCamara: string | null;
  /** CAN rechazados por el chip seguidos; al segundo se propone el otro método. */
  rechazosCan: number;
  /** CAN guardado en el móvil de la demo (para el directo): con él, «Empezar» va directo a buscar el chip. */
  canGuardado: string | null;
  /** Motivo por el que se rechazó la última acción; null si se aplicó. */
  rechazo: string | null;
}

export function inicial(paso2: DatosPaso2 | null = null, canGuardado: string | null = null): Estado {
  return {
    paso: 'inicio',
    ruta: 'chip',
    can: null,
    dni: null,
    paso2,
    coincidencias: null,
    fallosLectura: 0,
    nivelAyuda: 0,
    vuelta: null,
    borradorCan: null,
    canDeLaCamara: null,
    rechazosCan: 0,
    // Un CAN guardado que no tiene 6 dígitos no sirve: se pide escribirlo.
    canGuardado: canGuardado && canCompleto(canGuardado) ? canGuardado : null,
    referenciaVideo: null,
    aviso: 'Primero tu DNI, luego un vídeo.',
    senal: 'atencion',
    error: null,
    rechazo: null,
  };
}

/** Acciones que tienen sentido en cada paso. Cualquier otra se rechaza sin cambiar nada. */
const PROPIAS: Record<Paso, Accion['tipo'][]> = {
  inicio: ['empezar', 'usarFoto'],
  escribeCan: ['escribirCan', 'noSeMiCan'],
  camaraCan: ['abrirCamaraCan', 'escribirloYo'],
  leeCan: ['canLeido', 'camaraCanFallida', 'escribirloYo'],
  buscaChip: ['chipDetectado', 'lecturaCompleta', 'lecturaFallida', 'ayudaEspera', 'usarFoto'],
  leeChip: ['leyendoDatos', 'lecturaCompleta', 'lecturaFallida'],
  leeDatos: ['lecturaCompleta', 'lecturaFallida'],
  nfcApagado: ['abrirAjustesNfc', 'reintentarLectura'],
  sinLectura: ['usarFoto'],
  sinNfc: ['usarFoto'],
  confirmaDatos: ['confirmarDatos', 'noSonMisDatos'],
  video: ['empezarVideo'],
  // Abre la cámara frontal, guía la cara y graba sola cuando está bien colocada.
  haceVideo: ['camaraVideoFallida', 'videoGrabado'],
  enviada: ['continuar'],
  ayudaHumana: ['volverDeAyudaHumana', 'pedirAyudaHumana'],
  pausa: ['retomar', 'pedirAyudaHumana'],
  terminada: [],
};

/** La Ayuda humana y la pausa se pueden pedir en cualquier momento antes de terminar. */
const permitidas = (paso: Paso): Accion['tipo'][] =>
  paso === 'ayudaHumana' || paso === 'pausa' || paso === 'terminada' ? PROPIAS[paso] : [...PROPIAS[paso], 'pedirAyudaHumana', 'pausar'];

/** Acciones que guardan o recuperan el CAN a medio escribir; cualquier otra lo olvida. */
const CONSERVAN_BORRADOR: ReadonlySet<Accion['tipo']> = new Set(['pedirAyudaHumana', 'pausar', 'volverDeAyudaHumana', 'retomar']);

export const LO_HECHO_SE_GUARDA = 'Lo que has hecho se queda guardado.';
/** Se dice (y se ve) antes de que el móvil pida el permiso de la cámara frontal. */
export const ABRO_LA_CAMARA = 'Abro la cámara. Si el móvil te pide permiso, acéptalo.';

function motivoDelRechazo(estado: Estado, accion: Accion): string {
  if (estado.paso === 'terminada') return 'La identificación ya ha terminado.';
  if (['chipDetectado', 'leyendoDatos', 'lecturaCompleta', 'lecturaFallida'].includes(accion.tipo))
    return 'No hay ninguna lectura del chip en marcha.';
  if (accion.tipo === 'empezarVideo' && estado.paso === 'haceVideo') return 'El vídeo ya está en marcha.';
  if (accion.tipo === 'videoGrabado' || accion.tipo === 'camaraVideoFallida') return 'No hay ningún vídeo en marcha.';
  if (accion.tipo === 'retomar') return 'No hay nada en pausa.';
  if (accion.tipo === 'pausar') return `No se puede pausar desde «${estado.paso}».`;
  return `La acción «${accion.tipo}» no encaja en el paso «${estado.paso}».`;
}

export function aplicar(anterior: Estado, accion: Accion): Estado {
  if (!permitidas(anterior.paso).includes(accion.tipo)) {
    return { ...anterior, rechazo: motivoDelRechazo(anterior, accion) };
  }
  if (accion.tipo === 'ayudaEspera' && !quedaAyuda(anterior)) {
    return { ...anterior, rechazo: 'Ya se ha dado toda la ayuda.' };
  }
  const borradorCan = CONSERVAN_BORRADOR.has(accion.tipo) ? anterior.borradorCan : null;
  const siguiente = transicion({ ...anterior, rechazo: null, error: null, borradorCan }, accion);
  // La ayuda progresiva empieza de cero en cada pantalla de espera.
  return siguiente.paso === anterior.paso ? siguiente : { ...siguiente, nivelAyuda: 0 };
}

function transicion(estado: Estado, accion: Accion): Estado {
  switch (accion.tipo) {
    case 'empezar':
      if (estado.canGuardado) {
        const aviso = 'Usamos el CAN guardado en este móvil. Apoya el DNI detrás del móvil.';
        return { ...estado, paso: 'buscaChip', can: estado.canGuardado, aviso, senal: 'buscando' };
      }
      return { ...estado, paso: 'escribeCan', aviso: 'Escribe los 6 dígitos del CAN.', senal: 'atencion' };
    case 'escribirCan':
      if (!canCompleto(accion.can)) return { ...estado, aviso: 'Faltan dígitos: el CAN tiene 6.', senal: 'error' };
      return { ...estado, paso: 'buscaChip', can: accion.can, aviso: 'Apoya el DNI detrás del móvil.', senal: 'buscando' };
    case 'noSeMiCan':
      return { ...estado, paso: 'camaraCan', aviso: 'Pon tu DNI boca arriba en la mesa y el móvil encima.', senal: 'atencion' };
    case 'abrirCamaraCan':
      return { ...estado, paso: 'leeCan', aviso: 'Abro la cámara de atrás. Te voy guiando.', senal: 'atencion' };
    case 'canLeido':
      return {
        ...estado,
        paso: 'escribeCan',
        borradorCan: accion.can,
        canDeLaCamara: accion.can,
        aviso: `Tu código CAN es el siguiente: ${accion.can.split('').join(', ')}.`,
        senal: 'hecho',
      };
    case 'camaraCanFallida': {
      const aviso =
        accion.motivo === 'sinPermiso'
          ? 'No se puede usar la cámara. Es necesario que le des permiso en los ajustes, o que escribas el CAN.'
          : 'No se ha podido abrir la cámara. Es necesario que vuelvas a intentarlo, o que escribas el CAN.';
      return { ...estado, paso: 'escribeCan', aviso, senal: 'error', error: aviso };
    }
    case 'escribirloYo':
      return { ...estado, paso: 'escribeCan', aviso: 'Escribe los 6 dígitos del CAN.', senal: 'atencion' };
    case 'chipDetectado':
      return { ...estado, paso: 'leeChip', aviso: 'Chip encontrado. No lo muevas.', senal: 'quieto' };
    case 'lecturaCompleta': {
      const { datos, firmaComprobada } = accion;
      const coincidencias = estado.paso2 ? comparar(datos, estado.paso2) : null;
      const nota = coincidencias ? textoNoCoincide(coincidencias) : null;
      const leido = `${textoDniLeido(firmaComprobada)}: ${datos.nombre} ${datos.primerApellido}.`;
      return {
        ...estado,
        paso: 'confirmaDatos',
        dni: { datos, firmaComprobada },
        coincidencias,
        // Si algo no coincide con el paso 2, se avisa como un error del alta: se vibra «error» y es urgente.
        aviso: nota ? `${leido} ${nota}` : leido,
        senal: nota ? 'error' : 'hecho',
      };
    }
    case 'noSonMisDatos':
      // Cambiar de DNI borra el CAN y lo leído del anterior.
      return {
        ...estado,
        paso: 'escribeCan',
        can: null,
        dni: null,
        coincidencias: null,
        fallosLectura: 0,
        rechazosCan: 0,
        canDeLaCamara: null,
        aviso: 'Coge el DNI correcto y escribe su CAN.',
        senal: 'atencion',
      };
    case 'ayudaEspera':
      return { ...estado, nivelAyuda: estado.nivelAyuda + 1, aviso: AYUDA_BUSCANDO[estado.nivelAyuda], senal: 'atencion' };
    case 'pedirAyudaHumana':
      return {
        ...irseGuardando(estado, accion.borradorCan),
        paso: 'ayudaHumana',
        aviso: `Te pasamos con una persona. ${LO_HECHO_SE_GUARDA}`,
        senal: 'atencion',
      };
    case 'pausar':
      return { ...irseGuardando(estado, accion.borradorCan), paso: 'pausa', aviso: `Lo dejamos aquí. ${LO_HECHO_SE_GUARDA}`, senal: 'atencion' };
    case 'volverDeAyudaHumana':
    case 'retomar': {
      const vuelta = estado.vuelta!;
      return {
        ...estado,
        paso: vuelta,
        vuelta: null,
        aviso: `Seguimos donde lo dejaste: ${RECORDATORIO[vuelta]}`,
        senal: vuelta === 'buscaChip' ? 'buscando' : 'atencion',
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
      // Se avisa antes de que el móvil pida el permiso de la cámara. Lo demás lo dice el guiado de la cara.
      return { ...estado, paso: 'haceVideo', aviso: ABRO_LA_CAMARA, senal: 'atencion' };
    case 'camaraVideoFallida': {
      const aviso =
        accion.motivo === 'sinPermiso'
          ? 'No se puede usar la cámara. Es necesario que le des permiso en los ajustes para hacer el vídeo.'
          : 'No se ha podido abrir la cámara. Es necesario que vuelvas a pulsar «Empezar el vídeo».';
      return { ...estado, paso: 'video', aviso, senal: 'error', error: aviso };
    }
    case 'videoGrabado':
      // El final del vídeo lo dice el recorrido, no el guiado de la cara: un solo aviso y una sola vibración.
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
  (despues.paso === 'escribeCan' || despues.paso === 'buscaChip') &&
  antes.paso !== despues.paso &&
  !leyendoChip(antes.paso) &&
  // Al volver de la cámara del CAN no: lo leído se dicta en «Escribe el CAN», y el NFC se mira antes de buscar el chip.
  !CON_CAMARA_CAN.has(antes.paso);

const CON_CAMARA_CAN: ReadonlySet<Paso> = new Set(['camaraCan', 'leeCan']);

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
      // Al segundo CAN rechazado se propone el otro método: la cámara si lo escribió, escribirlo si lo leyó la cámara.
      // Si ya usó la cámara (aunque luego corrigiera algún dígito), se le ofrecen los dos caminos.
      const rechazosCan = estado.rechazosCan + 1;
      const usoLaCamara = estado.canDeLaCamara !== null;
      const aviso =
        rechazosCan < 2
          ? 'Ese CAN no abre el chip. Es necesario que lo revises: son los 6 números de abajo a la derecha, en la cara de tu foto.'
          : usoLaCamara
            ? 'Ese CAN tampoco abre el chip. Es necesario que lo revises: escríbelo tú, o vuelve a leerlo con la cámara y más luz.'
            : 'Ese CAN tampoco abre el chip. Es necesario que pruebes a leerlo con la cámara: pulsa «No sé mi CAN».';
      return { ...estado, paso: 'escribeCan', can: null, rechazosCan, aviso, senal: 'error', error: aviso };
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
      return { ...estado, paso: 'buscaChip', fallosLectura, nivelAyuda: 0, aviso, senal: 'error', error: aviso };
    }
  }
}

/**
 * Al irse a la Ayuda humana o a la pausa se guarda a dónde volver y el CAN a medio escribir. Si ya se estaba en una
 * de las dos (por ejemplo, se pide Ayuda humana durante la pausa), se conserva lo guardado.
 */
function irseGuardando(estado: Estado, borradorCan: string | undefined): Estado {
  if (estado.paso === 'ayudaHumana' || estado.paso === 'pausa') return estado;
  return { ...estado, vuelta: pasoDeVuelta(estado), borradorCan: borradorCan || null };
}

function pasoDeVuelta(estado: Estado): PasoDeVuelta {
  const { paso } = estado;
  if (leyendoChip(paso)) return 'buscaChip';
  if (paso === 'leeCan') return 'camaraCan';
  if (paso === 'haceVideo') return 'video';
  if (paso === 'nfcApagado') return estado.can ? 'buscaChip' : 'escribeCan';
  if (paso === 'ayudaHumana' || paso === 'pausa' || paso === 'terminada') throw new Error(`No se vuelve a «${paso}».`);
  return paso;
}

/** Lo que se recuerda al volver a cada pantalla, tras «Seguimos donde lo dejaste: ». */
const RECORDATORIO: Record<PasoDeVuelta, string> = {
  inicio: 'vamos a leer el chip de tu DNI.',
  escribeCan: 'escribe los 6 dígitos del CAN.',
  camaraCan: 'pulsa «Abrir la cámara» para leer el CAN.',
  buscaChip: 'apoya el DNI detrás del móvil.',
  sinLectura: 'puedes hacer una foto del DNI.',
  sinNfc: 'puedes hacer una foto del DNI.',
  confirmaDatos: 'revisa tus datos.',
  video: 'falta un breve vídeo.',
  enviada: 'ya hemos recibido tu identificación.',
};

/** Sin encontrar el chip durante este tiempo, se da el siguiente nivel de ayuda. No hay ningún límite de tiempo. */
export const SIN_AVANCE_MS = 15000;

/** Ayuda progresiva de «Acerca tu DNI al móvil», en dos niveles. */
export const AYUDA_BUSCANDO = [
  'Prueba a apoyarlo en el centro de la parte de atrás, o cerca de la cámara. Muévelo despacio.',
  'Si el móvil tiene una funda gruesa, quítala. También puedes hacer una foto del DNI o hablar con una persona.',
] as const;

/** ¿Queda algún nivel de ayuda por dar en este estado de espera? */
export const quedaAyuda = (estado: Estado) => estado.paso === 'buscaChip' && estado.nivelAyuda < AYUDA_BUSCANDO.length;

/** La última ayuda dada en esta pantalla de espera, para verla además de oírla; null si no se ha dado ninguna. */
export const ayudaDada = (estado: Estado): string | null =>
  estado.paso === 'buscaChip' && estado.nivelAyuda > 0 ? AYUDA_BUSCANDO[estado.nivelAyuda - 1] : null;

/** Los campos que se comparan, en el orden en que se nombran, con su nombre en minúsculas. */
const CAMPOS_PASO2: Record<CampoPaso2, string> = {
  nombre: 'nombre',
  primerApellido: 'primer apellido',
  segundoApellido: 'segundo apellido',
  fechaNacimiento: 'fecha de nacimiento',
  nacionalidad: 'nacionalidad',
};
const campos = Object.keys(CAMPOS_PASO2) as CampoPaso2[];

/** El chip trae los nombres en mayúsculas y sin tildes (como la MRZ): se comparan sin mayúsculas, tildes ni signos. */
const normalizar = (texto: string) =>
  texto
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, ' ')
    .trim();

export function comparar(chip: DatosChip, paso2: DatosPaso2): Coincidencias {
  return Object.fromEntries(campos.map((campo) => [campo, normalizar(chip[campo]) === normalizar(paso2[campo])])) as Coincidencias;
}

/**
 * «No coincide con lo que escribiste: Segundo apellido y fecha de nacimiento.» y qué hacer, como los errores del alta;
 * null si todo coincide. Si el DNI es el de la persona, puede seguir: el resultado dice qué no coincidía.
 */
export function textoNoCoincide(coincidencias: Coincidencias): string | null {
  const distintos = campos.filter((campo) => !coincidencias[campo]).map((campo) => CAMPOS_PASO2[campo]);
  if (distintos.length === 0) return null;
  const lista = distintos.length === 1 ? distintos[0] : `${distintos.slice(0, -1).join(', ')} y ${distintos[distintos.length - 1]}`;
  return (
    `No coincide con lo que escribiste: ${lista[0].toUpperCase()}${lista.slice(1)}. ` +
    'Es necesario que lo revises: si este DNI no es el tuyo, pulsa «No son mis datos».'
  );
}
