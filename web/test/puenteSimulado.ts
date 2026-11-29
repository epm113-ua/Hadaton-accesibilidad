// Lo que la app Android expone como window.HdnPuente, simulado: registra las llamadas y deja que el test haga de app.
import type { PuenteNativo } from '../src/index';

export function puenteSimulado(estado = 'activado', canGuardado = '', talkBack = false) {
  const llamadas: string[] = [];
  let can = canGuardado;
  const puente: PuenteNativo = {
    estadoNfc: () => estado,
    leerChip: (c) => void llamadas.push(`leerChip:${c}`),
    cancelarLectura: () => void llamadas.push('cancelarLectura'),
    vibrar: (patron) => void llamadas.push(`vibrar:${patron}`),
    canGuardado: () => can,
    guardarCan: (c) => void (can = c),
    abrirAjustesNfc: () => void llamadas.push('abrirAjustesNfc'),
    abrirCamaraCan: () => void llamadas.push('abrirCamaraCan'),
    cerrarCamaraCan: () => void llamadas.push('cerrarCamaraCan'),
    colocarVistaCamara: (json) => void llamadas.push(`colocarVistaCamara:${json}`),
    hablar: (texto, interrumpir) => void llamadas.push(`hablar:${interrumpir ? 'interrumpir' : 'cola'}:${texto}`),
    callar: () => void llamadas.push('callar'),
    lectorDePantalla: () => talkBack,
  };
  const ventana = { HdnPuente: puente } as unknown as Window;
  /** Lo que hace la app: window.hdnNativo.recibir('<json>') */
  const desdeAndroid = (evento: object) => (ventana as any).hdnNativo.recibir(JSON.stringify(evento));
  return { puente, ventana, llamadas, desdeAndroid };
}
