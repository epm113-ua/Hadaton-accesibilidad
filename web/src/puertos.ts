// Puertos: lo que Sabadell te guía necesita del dispositivo y del proveedor de identificación.
// El alta (o la demo) entrega una implementación de cada uno; los tests entregan versiones simuladas.

export type Prioridad = 'normal' | 'urgente';

/** Lector de pantalla: TalkBack en Android o VoiceOver en iPhone. */
export interface Anunciador {
  anunciar(texto: string, prioridad: Prioridad): void;
}

/** «interrumpir» calla lo que se estuviera diciendo; «cola» lo dice cuando acabe. */
export type ModoVoz = 'interrumpir' | 'cola';

/**
 * La voz propia de la app: habla al momento, sin esperar al lector de pantalla (que a veces llega tarde o lee otra cosa).
 * En la app, la voz de Android; en el navegador, la del navegador.
 */
export interface Voz {
  decir(texto: string, modo: ModoVoz): void;
  callar(): void;
}

/** Sonidos sueltos: uno por cada señal háptica y los de tocar la pantalla. */
export type Sonido = Senal | 'toque' | 'pulsar';

/**
 * Ritmo del pitido que guía, como en un videojuego o el sensor de aparcamiento: más rápido cuanto más cerca de la
 * posición buena. «buscando» es un pitido lento de radar; «reloj», un tic por segundo mientras se lee o se graba.
 */
export type Ritmo = 'apagado' | 'buscando' | 'lejos' | 'cerca' | 'centrado' | 'reloj';

/** Altavoz del móvil para los sonidos de la app. */
export interface Sonidos {
  sonar(sonido: Sonido): void;
  /** Cambia el pitido de guía (con el mismo ritmo, sigue igual). */
  ritmo(ritmo: Ritmo): void;
}

/** Las seis señales hápticas: cada aviso lleva una. */
export type Senal = 'atencion' | 'buscando' | 'cerca' | 'quieto' | 'hecho' | 'error';

/** Vibrador del móvil. El patrón alterna vibración y pausa, en milisegundos; la señal dice qué significa. */
export interface Vibrador {
  vibrar(patron: readonly number[], senal: Senal): void;
}

/** Datos personales leídos del chip del DNI. Fechas en formato AAAA-MM-DD. */
export interface DatosChip {
  nombre: string;
  primerApellido: string;
  segundoApellido: string;
  numeroDni: string;
  fechaNacimiento: string;
  caducidad: string;
  nacionalidad: string;
}

/** Un DNI leído: sus datos y si se pudo comprobar la firma del Estado sobre ellos. */
export interface DniLeido {
  datos: DatosChip;
  firmaComprobada: boolean;
}

/**
 * Por qué no se leyó el chip. «dniSeparado» es el chip perdido a mitad de lectura;
 * «nfcApagado» y «sinNfc», que el móvil no puede leer; «cancelada», que se paró a propósito.
 * Solo «dniSeparado» y «error» cuentan como fallos de lectura.
 */
export type MotivoFallo = 'canIncorrecto' | 'dniSeparado' | 'error' | 'nfcApagado' | 'sinNfc' | 'cancelada';
/** Una lectura que terminó sin datos y no porque se parase a propósito. */
export type MotivoSinLectura = Exclude<MotivoFallo, 'cancelada'>;

/** Si el móvil puede leer el chip ahora: con el NFC activado, apagado en los ajustes o sin NFC. */
export type EstadoNfc = 'activado' | 'apagado' | 'sinNfc';

export type LecturaChip = ({ ok: true } & DniLeido) | { ok: false; motivo: MotivoFallo };

export interface AvisosLectura {
  /** El chip ha respondido: empieza la lectura y el DNI no debe moverse. */
  chipDetectado(): void;
  /** El CAN ha abierto el chip: se están leyendo los datos. */
  leyendo?(): void;
}

/** Lectura del chip del DNI (PACE con CAN). En la app, un puente nativo. */
export interface LectorChip {
  leer(can: string, avisos: AvisosLectura): Promise<LecturaChip>;
  cancelar(): void;
  /** Se consulta justo antes de buscar el chip. */
  estadoNfc(): EstadoNfc;
  /** Abre los ajustes del móvil donde se activa el NFC. */
  abrirAjustesNfc(): void;
}

/**
 * Una línea de texto que reconoce la cámara en una imagen, con su caja en fracciones de la imagen ya derecha
 * (0 a 1; x, y es la esquina de arriba a la izquierda).
 */
export interface LineaTexto {
  texto: string;
  x: number;
  y: number;
  ancho: number;
  alto: number;
}

export type FalloCamara = 'sinPermiso' | 'error';

/** Cámara de atrás con reconocimiento de texto en el propio móvil. Las imágenes ni se guardan ni se envían. */
export interface CamaraCan {
  /** Abre la cámara y llama a alVer con las líneas de texto de cada imagen analizada. Devuelve cómo cerrarla. */
  abrir(alVer: (lineas: LineaTexto[]) => void, alFallar: (motivo: FalloCamara) => void): () => void;
}

/**
 * Posición de la cara en la imagen de la cámara frontal tal como la capta el sensor, sin espejo:
 * centro (x, y) y ancho de la cara, de 0 a 1. Con la cámara mirando a la persona, su derecha sale a la izquierda (x < 0,5).
 */
export interface PosicionCara {
  x: number;
  y: number;
  ancho: number;
}

/**
 * La vídeo-identificación ya abierta: informa de la posición de la cara y graba.
 * Las imágenes no salen del móvil hasta que el alta entrega la referencia al proveedor.
 */
export interface VideoAbierto {
  /** Llama a alPosicion con cada fotograma analizado (null si no hay cara). Devuelve cómo dejar de seguirla. */
  seguirCara(alPosicion: (cara: PosicionCara | null) => void): () => void;
  grabar(duracionMs: number): Promise<{ referencia: string }>;
  /** Apaga la cámara. */
  cerrar(): void;
}

export type AperturaVideo = { ok: true; video: VideoAbierto } | { ok: false; motivo: FalloCamara };

/**
 * Vídeo-identificación del proveedor (prueba de vida), con el contrato de la especificación: abrir, informar de la
 * posición de la cara y grabar. El módulo la abre al pulsar «Empezar el vídeo» y la cierra al salir del vídeo
 * (en la demo, la cámara frontal con detección de caras; en producción, el proveedor).
 */
export interface VideoIdentificacion {
  abrir(): Promise<AperturaVideo>;
}

export interface Puertos {
  lectorChip: LectorChip;
  camaraCan: CamaraCan;
  vibrador: Vibrador;
  anunciador: Anunciador;
  videoIdentificacion: VideoIdentificacion;
}
