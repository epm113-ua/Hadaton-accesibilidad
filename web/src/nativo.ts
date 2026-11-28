// Puente con la app Android (ticket 02): la web no puede leer el chip del DNI, así que lo hace la app.
// La app expone window.HdnPuente (solo admite texto) y responde llamando a window.hdnNativo.recibir('<json>').
import { datosDesdeDg1 } from './mrz';
import { motivoPorNfc } from './logica';
import type { AvisosLectura, EstadoNfc, LecturaChip, LectorChip, MotivoSinLectura, Vibrador } from './puertos';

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
  | { tipo: 'lectura'; ok: false; motivo: MotivoSinLectura; detalle?: string };

export interface Nativo {
  lectorChip: LectorChip;
  vibrador: Vibrador;
  canGuardado(): string | null;
  guardarCan(can: string): void;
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

  function recibir(json: string) {
    const evento = JSON.parse(json) as EventoNativo;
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
    vibrador: {
      vibrar(patron) {
        puente.vibrar(JSON.stringify(patron));
      },
    },
    canGuardado: () => puente.canGuardado() || null,
    guardarCan: (can) => puente.guardarCan(can),
  };
}
