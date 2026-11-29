// Puente con la app de iPhone. En iPhone, la vista web (WKWebView) solo puede mandar mensajes a la app, sin respuesta
// inmediata. Este código, que la app inyecta antes de cargar cada página, construye window.HdnPuente con el mismo
// contrato que la app Android (web/src/nativo.ts): los avisos van a la app con un mensaje y lo que la web pregunta y
// necesita al momento (el NFC, el CAN guardado, si VoiceOver está encendido) lo guarda aquí la app y lo va poniendo al día.
// Lo que la app responde llega, como en Android, por window.hdnNativo.recibir('<json>').
import type { PuenteNativo } from '../nativo';

/** Lo que la app de iPhone mantiene al día en la página. */
export interface EstadoIos {
  /** 'activado' si el iPhone puede leer el chip (en iPhone el NFC no se apaga); 'sinNfc' si no. */
  nfc: string;
  /** El CAN guardado en el iPhone, o «». */
  can: string;
  /** ¿Está VoiceOver encendido? */
  lectorDePantalla: boolean;
}

interface Mensajero {
  postMessage(mensaje: { metodo: string; args: unknown[] }): void;
}

interface VentanaIos {
  webkit?: { messageHandlers?: { hdn?: Mensajero } };
  /** El estado al cargar la página, que la app escribe antes que este código. */
  __hdnEstadoInicial?: Partial<EstadoIos>;
  /** Para que la app ponga al día el estado: window.hdnIos.estado({ lectorDePantalla: true }). */
  hdnIos?: { estado(cambios: Partial<EstadoIos>): void };
  HdnPuente?: PuenteNativo;
}

/** Instala window.HdnPuente si la página está dentro de la app de iPhone. Devuelve si lo ha instalado. */
export function instalarPuenteIos(ventana: Window = window): boolean {
  const v = ventana as unknown as VentanaIos;
  const mensajero = v.webkit?.messageHandlers?.hdn;
  if (!mensajero) return false;

  const estado: EstadoIos = { nfc: 'sinNfc', can: '', lectorDePantalla: false, ...v.__hdnEstadoInicial };
  const enviar = (metodo: string, ...args: unknown[]) => mensajero.postMessage({ metodo, args });

  v.hdnIos = { estado: (cambios) => void Object.assign(estado, cambios) };
  v.HdnPuente = {
    estadoNfc: () => estado.nfc,
    leerChip: (can) => enviar('leerChip', can),
    cancelarLectura: () => enviar('cancelarLectura'),
    vibrar: (patronJson) => enviar('vibrar', patronJson),
    canGuardado: () => estado.can,
    guardarCan(can) {
      if (/^\d{6}$/.test(can)) estado.can = can;
      enviar('guardarCan', can);
    },
    abrirAjustesNfc: () => enviar('abrirAjustesNfc'),
    abrirCamaraCan: () => enviar('abrirCamaraCan'),
    cerrarCamaraCan: () => enviar('cerrarCamaraCan'),
    colocarVistaCamara: (json) => enviar('colocarVistaCamara', json),
    hablar: (texto, interrumpir) => enviar('hablar', texto, interrumpir),
    callar: () => enviar('callar'),
    lectorDePantalla: () => estado.lectorDePantalla,
    abrirCamaraFrontal: () => enviar('abrirCamaraFrontal'),
    cerrarCamaraFrontal: () => enviar('cerrarCamaraFrontal'),
    grabarVideo: (duracionMs) => enviar('grabarVideo', duracionMs),
  };
  return true;
}
