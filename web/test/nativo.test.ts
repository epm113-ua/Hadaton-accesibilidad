import { conectarPuenteNativo, type PuenteNativo } from '../src/index';
import { dg1Base64, MRZ_LUCIA } from './dg1';
import { esperar } from './piezas';

/** Lo que la app Android expone como window.HdnPuente, simulado. */
function puenteSimulado(estado = 'activado') {
  const llamadas: string[] = [];
  let can = '';
  const puente: PuenteNativo = {
    estadoNfc: () => estado,
    leerChip: (c) => void llamadas.push(`leerChip:${c}`),
    cancelarLectura: () => void llamadas.push('cancelarLectura'),
    vibrar: (patron) => void llamadas.push(`vibrar:${patron}`),
    canGuardado: () => can,
    guardarCan: (c) => void (can = c),
  };
  const ventana = { HdnPuente: puente } as unknown as Window;
  /** Lo que hace la app: window.hdnNativo.recibir('<json>') */
  const desdeAndroid = (evento: object) => (ventana as any).hdnNativo.recibir(JSON.stringify(evento));
  return { ventana, llamadas, desdeAndroid };
}

describe('Puente con la app Android', () => {
  it('sin la app (navegador normal) no hay puente', () => {
    expect(conectarPuenteNativo({} as Window)).toBeNull();
  });

  it('lee el chip con el CAN: avisa cuando el chip responde, cuando el CAN lo abre, y entrega los datos', async () => {
    const { ventana, llamadas, desdeAndroid } = puenteSimulado();
    const nativo = conectarPuenteNativo(ventana)!;
    const detectado = vi.fn();
    const leyendo = vi.fn();

    const lectura = nativo.lectorChip.leer('123456', { chipDetectado: detectado, leyendo });
    expect(llamadas).toEqual(['leerChip:123456']);

    desdeAndroid({ tipo: 'chipDetectado' });
    expect(detectado).toHaveBeenCalledOnce();
    desdeAndroid({ tipo: 'leyendo' });
    expect(leyendo).toHaveBeenCalledOnce();

    desdeAndroid({ tipo: 'lectura', ok: true, dg1: dg1Base64(MRZ_LUCIA), firmaComprobada: true });
    await expect(lectura).resolves.toMatchObject({
      ok: true,
      firmaComprobada: true,
      datos: { nombre: 'Lucia', primerApellido: 'Martin', segundoApellido: 'Perez', numeroDni: '12345678Z' },
    });
  });

  it('una lectura nueva sustituye a la anterior, que termina como cancelada', async () => {
    const { ventana } = puenteSimulado();
    const nativo = conectarPuenteNativo(ventana)!;

    const primera = nativo.lectorChip.leer('123456', { chipDetectado: () => {} });
    nativo.lectorChip.leer('654321', { chipDetectado: () => {} });

    await expect(primera).resolves.toEqual({ ok: false, motivo: 'cancelada' });
  });

  it('un fallo de la lectura llega con su motivo', async () => {
    const { ventana, desdeAndroid } = puenteSimulado();
    const nativo = conectarPuenteNativo(ventana)!;

    const lectura = nativo.lectorChip.leer('654321', { chipDetectado: () => {} });
    desdeAndroid({ tipo: 'lectura', ok: false, motivo: 'canIncorrecto' });

    await expect(lectura).resolves.toEqual({ ok: false, motivo: 'canIncorrecto' });
  });

  it('un DG1 ilegible cuenta como error, no como DNI leído', async () => {
    const { ventana, desdeAndroid } = puenteSimulado();
    const nativo = conectarPuenteNativo(ventana)!;

    const lectura = nativo.lectorChip.leer('123456', { chipDetectado: () => {} });
    desdeAndroid({ tipo: 'lectura', ok: true, dg1: btoa('basura'), firmaComprobada: true });

    await expect(lectura).resolves.toEqual({ ok: false, motivo: 'error' });
  });

  it('cancelar para la lectura en la app y la termina como cancelada, no como fallo', async () => {
    const { ventana, llamadas } = puenteSimulado();
    const nativo = conectarPuenteNativo(ventana)!;

    const lectura = nativo.lectorChip.leer('123456', { chipDetectado: () => {} });
    nativo.lectorChip.cancelar();
    await esperar();

    expect(llamadas).toContain('cancelarLectura');
    await expect(lectura).resolves.toEqual({ ok: false, motivo: 'cancelada' });
  });

  it('vibra con el patrón en la app, porque la vibración web no existe en todos los móviles', () => {
    const { ventana, llamadas } = puenteSimulado();
    const nativo = conectarPuenteNativo(ventana)!;

    nativo.vibrador.vibrar([350, 150, 350], 'hecho');

    expect(llamadas).toEqual(['vibrar:[350,150,350]']);
  });

  it('dice si el NFC está activado, apagado o no existe', () => {
    expect(conectarPuenteNativo(puenteSimulado('activado').ventana)!.estadoNfc()).toBe('activado');
    expect(conectarPuenteNativo(puenteSimulado('apagado').ventana)!.estadoNfc()).toBe('apagado');
    expect(conectarPuenteNativo(puenteSimulado('sinNfc').ventana)!.estadoNfc()).toBe('sinNfc');
    expect(conectarPuenteNativo(puenteSimulado('raro').ventana)!.estadoNfc()).toBe('sinNfc');
  });

  it('guarda el CAN en el móvil y lo recupera', () => {
    const { ventana } = puenteSimulado();
    const nativo = conectarPuenteNativo(ventana)!;

    expect(nativo.canGuardado()).toBeNull();
    nativo.guardarCan('123456');
    expect(nativo.canGuardado()).toBe('123456');
  });
});
