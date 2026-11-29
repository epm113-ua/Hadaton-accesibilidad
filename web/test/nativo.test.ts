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
    abrirAjustesNfc: () => void llamadas.push('abrirAjustesNfc'),
    abrirCamaraCan: () => void llamadas.push('abrirCamaraCan'),
    cerrarCamaraCan: () => void llamadas.push('cerrarCamaraCan'),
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
    const nfc = (estado: string) => conectarPuenteNativo(puenteSimulado(estado).ventana)!.lectorChip.estadoNfc();
    expect(nfc('activado')).toBe('activado');
    expect(nfc('apagado')).toBe('apagado');
    expect(nfc('sinNfc')).toBe('sinNfc');
    expect(nfc('raro')).toBe('sinNfc');
  });

  it.each([
    ['apagado', 'nfcApagado'],
    ['sinNfc', 'sinNfc'],
  ])('con el NFC %s no pide leer a la app: la lectura termina como «%s»', async (estado, motivo) => {
    const { ventana, llamadas } = puenteSimulado(estado);
    const nativo = conectarPuenteNativo(ventana)!;

    await expect(nativo.lectorChip.leer('123456', { chipDetectado: () => {} })).resolves.toEqual({ ok: false, motivo });
    expect(llamadas).toEqual([]);
  });

  it('abre los ajustes del NFC en la app', () => {
    const { ventana, llamadas } = puenteSimulado('apagado');

    conectarPuenteNativo(ventana)!.lectorChip.abrirAjustesNfc();

    expect(llamadas).toEqual(['abrirAjustesNfc']);
  });

  it('guarda el CAN en el móvil y lo recupera', () => {
    const { ventana } = puenteSimulado();
    const nativo = conectarPuenteNativo(ventana)!;

    expect(nativo.canGuardado()).toBeNull();
    nativo.guardarCan('123456');
    expect(nativo.canGuardado()).toBe('123456');
  });

  it('la cámara del CAN: abre la de la app, pasa las líneas de texto que reconoce y la cierra', () => {
    const { ventana, llamadas, desdeAndroid } = puenteSimulado();
    const nativo = conectarPuenteNativo(ventana)!;
    const vistas: unknown[] = [];
    const fallos: unknown[] = [];

    const cerrar = nativo.camaraCan.abrir((l) => vistas.push(l), (m) => fallos.push(m));
    expect(llamadas).toEqual(['abrirCamaraCan']);
    const lineas = [{ texto: '123456', x: 0.6, y: 0.6, ancho: 0.1, alto: 0.02 }];
    desdeAndroid({ tipo: 'textoCamara', lineas });
    desdeAndroid({ tipo: 'camaraFallida', motivo: 'sinPermiso' });
    expect(vistas).toEqual([lineas]);
    expect(fallos).toEqual(['sinPermiso']);

    cerrar();
    desdeAndroid({ tipo: 'textoCamara', lineas });
    expect(llamadas).toEqual(['abrirCamaraCan', 'cerrarCamaraCan']);
    expect(vistas).toHaveLength(1);
  });
});
