// Piezas simuladas para los tests: registran lo que la persona percibe (avisos y vibraciones)
// y dejan que el test decida cuándo responde el chip o termina el vídeo.
import { arrancar, type Configuracion } from '../src/index';
import type { AvisosLectura, DatosChip, EstadoNfc, FalloCamara, LecturaChip, LineaTexto, Prioridad, Puertos } from '../src/puertos';

export const LUCIA: DatosChip = {
  nombre: 'Lucía',
  primerApellido: 'Martín',
  segundoApellido: 'Pérez',
  numeroDni: '12345678Z',
  fechaNacimiento: '1990-03-14',
  caducidad: '2031-07-02',
  nacionalidad: 'ESP',
};

interface LecturaPendiente {
  can: string;
  avisos: AvisosLectura;
  responder(r: LecturaChip): Promise<void>;
}

export function piezasSimuladas() {
  const anuncios: { texto: string; prioridad: Prioridad }[] = [];
  const vibraciones: number[][] = [];
  const lecturas: LecturaPendiente[] = [];
  const grabaciones: { terminar(referencia: string): Promise<void> }[] = [];
  let cancelaciones = 0;
  let ajustesAbiertos = 0;
  /** La cámara del CAN: qué «ve» la decide el test. */
  const camara = {
    abierta: false,
    aperturas: 0,
    alVer: (_: LineaTexto[]) => {},
    alFallar: (_: FalloCamara) => {},
    ver(lineas: LineaTexto[]) {
      if (camara.abierta) camara.alVer(lineas);
    },
    fallar(motivo: FalloCamara) {
      if (camara.abierta) camara.alFallar(motivo);
    },
  };
  let nfc: EstadoNfc = 'activado';

  const puertos: Puertos = {
    anunciador: { anunciar: (texto, prioridad) => void anuncios.push({ texto, prioridad }) },
    vibrador: { vibrar: (patron) => void vibraciones.push([...patron]) },
    lectorChip: {
      leer: (can, avisos) =>
        new Promise<LecturaChip>((resolve) => {
          lecturas.push({ can, avisos, responder: async (r) => { resolve(r); await esperar(); } });
        }),
      cancelar: () => void cancelaciones++,
      estadoNfc: () => nfc,
      abrirAjustesNfc: () => void ajustesAbiertos++,
    },
    camaraCan: {
      abrir(alVer, alFallar) {
        Object.assign(camara, { abierta: true, alVer, alFallar });
        camara.aperturas++;
        return () => void (camara.abierta = false);
      },
    },
    videoIdentificacion: {
      seguirCara: () => () => {},
      grabar: () =>
        new Promise((resolve) => {
          grabaciones.push({ terminar: async (referencia) => { resolve({ referencia }); await esperar(); } });
        }),
    },
  };

  return {
    puertos,
    anuncios,
    vibraciones,
    lecturas,
    grabaciones,
    cancelaciones: () => cancelaciones,
    ajustesAbiertos: () => ajustesAbiertos,
    camara,
    ponerNfc: (estado: EstadoNfc) => void (nfc = estado),
    ultimoAnuncio: () => anuncios[anuncios.length - 1],
    ultimaVibracion: () => vibraciones[vibraciones.length - 1],
  };
}

/** Deja que terminen las promesas pendientes. */
export const esperar = () => new Promise((r) => setTimeout(r, 0));

export function boton(contenedor: HTMLElement, texto: string): HTMLButtonElement {
  const b = [...contenedor.querySelectorAll('button')].find((x) => x.textContent?.trim() === texto);
  if (!b) throw new Error(`No hay ningún botón «${texto}». Hay: ${[...contenedor.querySelectorAll('button')].map((x) => x.textContent?.trim()).join(', ')}`);
  return b;
}

export function titulo(contenedor: HTMLElement): string {
  return contenedor.querySelector('h1')?.textContent?.trim() ?? '';
}

export function escribir(campo: HTMLInputElement, valor: string) {
  campo.value = valor;
  campo.dispatchEvent(new Event('input', { bubbles: true }));
}

/** Arranca la identificación en una página vacía con piezas simuladas. */
export function montar(opciones: Omit<Configuracion, 'puertos'> = {}) {
  document.body.innerHTML = '<main id="paso"></main>';
  const contenedor = document.getElementById('paso')!;
  const piezas = piezasSimuladas();
  const sesion = arrancar(contenedor, { puertos: piezas.puertos, ...opciones });
  return { contenedor, piezas, sesion };
}

/** Del inicio a «Acerca tu DNI al móvil» con el CAN 123456. */
export async function hastaAcercarElDni(contenedor: HTMLElement, can = '123456') {
  boton(contenedor, 'Empezar').click();
  escribir(contenedor.querySelector<HTMLInputElement>('input')!, can);
  boton(contenedor, 'Continuar').click();
  await esperar();
}
