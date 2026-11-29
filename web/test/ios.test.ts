// La versión de iPhone: la app inyecta un puente con el mismo contrato que Android, y hace la vídeo-identificación con
// su cámara nativa. La web es la misma.
import HTML from '../demo/index.html?raw';
import { montarRecorrido } from '../src/demo/recorrido';
import { instalarPuenteIos } from '../src/ios/puenteIos';
import { conectarPuenteNativo } from '../src/nativo';
import { dg1Base64, MRZ_LUCIA } from './dg1';
import { boton, esperar, titulo } from './piezas';

/** Una ventana como la de la app de iPhone: la página manda mensajes y la app (el test) los recibe. */
function iphone(estadoInicial: object = { nfc: 'activado', can: '', lectorDePantalla: false }) {
  const mensajes: { metodo: string; args: unknown[] }[] = [];
  const ventana = {
    webkit: { messageHandlers: { hdn: { postMessage: (m: { metodo: string; args: unknown[] }) => void mensajes.push(m) } } },
    __hdnEstadoInicial: estadoInicial,
  } as unknown as Window;
  const desdeLaApp = (evento: object) => (ventana as any).hdnNativo.recibir(JSON.stringify(evento));
  const metodos = () => mensajes.map((m) => m.metodo);
  return { ventana, mensajes, metodos, desdeLaApp };
}

describe('Puente de iPhone', () => {
  it('fuera de la app de iPhone no instala nada', () => {
    const ventana = {} as Window;
    expect(instalarPuenteIos(ventana)).toBe(false);
    expect((ventana as any).HdnPuente).toBeUndefined();
  });

  it('cada llamada de la web es un mensaje a la app, con sus datos', () => {
    const { ventana, mensajes } = iphone();
    instalarPuenteIos(ventana);
    const puente = (ventana as any).HdnPuente;

    puente.leerChip('123456');
    puente.hablar('Hola', true);
    puente.vibrar('[100]');
    puente.grabarVideo(5000);

    expect(mensajes).toEqual([
      { metodo: 'leerChip', args: ['123456'] },
      { metodo: 'hablar', args: ['Hola', true] },
      { metodo: 'vibrar', args: ['[100]'] },
      { metodo: 'grabarVideo', args: [5000] },
    ]);
  });

  it('lo que la web pregunta al momento lo responde el estado que mantiene la app', () => {
    const { ventana } = iphone({ nfc: 'activado', can: '654321', lectorDePantalla: true });
    instalarPuenteIos(ventana);
    const nativo = conectarPuenteNativo(ventana)!;

    expect(nativo.lectorChip.estadoNfc()).toBe('activado');
    expect(nativo.canGuardado()).toBe('654321');
    expect(nativo.lectorDePantalla()).toBe(true);

    (ventana as any).hdnIos.estado({ lectorDePantalla: false });
    nativo.guardarCan('111222');
    expect(nativo.lectorDePantalla()).toBe(false);
    expect(nativo.canGuardado()).toBe('111222');
  });

  it('un iPhone sin NFC dice «sinNfc» y no intenta leer', async () => {
    const { ventana, metodos } = iphone({ nfc: 'sinNfc' });
    instalarPuenteIos(ventana);
    const lectura = await conectarPuenteNativo(ventana)!.lectorChip.leer('123456', { chipDetectado() {} });
    expect(lectura).toEqual({ ok: false, motivo: 'sinNfc' });
    expect(metodos()).not.toContain('leerChip');
  });

  it('la lectura del chip llega igual que en Android', async () => {
    const { ventana, desdeLaApp } = iphone();
    instalarPuenteIos(ventana);
    const avisos: string[] = [];
    const lectura = conectarPuenteNativo(ventana)!.lectorChip.leer('123456', {
      chipDetectado: () => avisos.push('chip'),
      leyendo: () => avisos.push('leyendo'),
    });
    desdeLaApp({ tipo: 'chipDetectado' });
    desdeLaApp({ tipo: 'leyendo' });
    desdeLaApp({ tipo: 'lectura', ok: true, dg1: dg1Base64(MRZ_LUCIA), firmaComprobada: false });

    const r = await lectura;
    expect(avisos).toEqual(['chip', 'leyendo']);
    expect(r.ok && r.datos.nombre).toBe('Lucia');
  });
});

describe('Vídeo-identificación nativa de iPhone', () => {
  function abierta() {
    const app = iphone();
    instalarPuenteIos(app.ventana);
    const video = conectarPuenteNativo(app.ventana)!.videoIdentificacion!;
    return { ...app, video };
  }

  it('en Android no hay: la cámara frontal la usa la web', () => {
    const ventana = { HdnPuente: { abrirCamaraCan() {} } } as unknown as Window;
    expect(conectarPuenteNativo(ventana)!.videoIdentificacion).toBeNull();
  });

  it('abre la cámara frontal de la app, sigue la cara, graba y la cierra', async () => {
    const { video, metodos, desdeLaApp, mensajes } = abierta();

    const apertura = video.abrir();
    expect(metodos()).toEqual(['abrirCamaraFrontal']);
    desdeLaApp({ tipo: 'camaraFrontalAbierta' });
    const r = await apertura;
    if (!r.ok) throw new Error('No se ha abierto');

    const caras: unknown[] = [];
    const dejar = r.video.seguirCara((c) => caras.push(c));
    desdeLaApp({ tipo: 'cara', cara: { x: 0.5, y: 0.5, ancho: 0.4 } });
    desdeLaApp({ tipo: 'cara', cara: null });
    dejar();
    desdeLaApp({ tipo: 'cara', cara: { x: 0.1, y: 0.1, ancho: 0.1 } });
    expect(caras).toEqual([{ x: 0.5, y: 0.5, ancho: 0.4 }, null]);

    const grabacion = r.video.grabar(5000);
    expect(mensajes[mensajes.length - 1]).toEqual({ metodo: 'grabarVideo', args: [5000] });
    desdeLaApp({ tipo: 'videoGrabado', referencia: 'video-ios-1.mov' });
    expect(await grabacion).toEqual({ referencia: 'video-ios-1.mov' });

    r.video.cerrar();
    expect(metodos().slice(-1)[0]).toBe('cerrarCamaraFrontal');
  });

  it('sin permiso de cámara, la apertura termina con «sinPermiso»', async () => {
    const { video, desdeLaApp } = abierta();
    const apertura = video.abrir();
    desdeLaApp({ tipo: 'camaraFrontalFallida', motivo: 'sinPermiso' });
    expect(await apertura).toEqual({ ok: false, motivo: 'sinPermiso' });
  });

  it('si la grabación falla, el vídeo no termina', async () => {
    const { video, desdeLaApp } = abierta();
    const apertura = video.abrir();
    desdeLaApp({ tipo: 'camaraFrontalAbierta' });
    const r = await apertura;
    if (!r.ok) throw new Error('No se ha abierto');
    const grabacion = r.video.grabar(5000);
    desdeLaApp({ tipo: 'videoFallido' });
    await expect(grabacion).rejects.toThrow('No se ha podido grabar el vídeo.');
  });
});

describe('La página de la demo en iPhone', () => {
  it('el vídeo usa la cámara nativa: hueco centrado para su imagen, guía por la cara y termina', async () => {
    vi.useFakeTimers({ toFake: ['performance'] });
    const app = iphone({ nfc: 'activado', can: '123456', lectorDePantalla: false });
    instalarPuenteIos(app.ventana);
    const cuerpo = document.createElement('body');
    cuerpo.innerHTML = new DOMParser().parseFromString(HTML, 'text/html').body.innerHTML;
    document.documentElement.replaceChild(cuerpo, document.body);
    montarRecorrido(Object.assign(app.ventana, { document, location: { search: '?directo' } }));
    const paso = document.getElementById('paso')!;
    const pulsar = (texto: string) => boton(document.body, texto).click();

    pulsar('Leer');
    pulsar('Verificar identidad');
    pulsar('Empezar');
    expect(app.mensajes.find((m) => m.metodo === 'leerChip')?.args).toEqual(['123456']);
    app.desdeLaApp({ tipo: 'lectura', ok: true, dg1: dg1Base64(MRZ_LUCIA), firmaComprobada: false });
    await esperar();
    pulsar('Sí, son mis datos');
    pulsar('Empezar el vídeo');

    const hueco = paso.querySelector('.demo-camara--frontal')!;
    expect(hueco.previousElementSibling?.className).toContain('hdn-estado');
    expect(document.body.classList.contains('hdn-camara-abierta')).toBe(true);
    expect(app.metodos()).toContain('abrirCamaraFrontal');
    app.desdeLaApp({ tipo: 'camaraFrontalAbierta' });
    await esperar();
    await new Promise((r) => setTimeout(r, 40));
    expect(app.metodos()).toContain('colocarVistaCamara');

    app.desdeLaApp({ tipo: 'cara', cara: { x: 0.5, y: 0.5, ancho: 0.42 } });
    vi.advanceTimersByTime(1000);
    app.desdeLaApp({ tipo: 'cara', cara: { x: 0.5, y: 0.5, ancho: 0.42 } });
    expect(app.metodos()).toContain('grabarVideo');
    app.desdeLaApp({ tipo: 'videoGrabado', referencia: 'video-ios-1.mov' });
    await esperar();

    expect(titulo(paso)).toBe('Hemos recibido tu identificación');
    expect(app.metodos()).toContain('cerrarCamaraFrontal');
    expect(paso.querySelector('.demo-camara--frontal')).toBeNull();
    expect(document.body.classList.contains('hdn-camara-abierta')).toBe(false);
    // Habla con la voz de la app (la de iPhone).
    expect(app.mensajes.some((m) => m.metodo === 'hablar' && m.args[0] === 'Listo. El banco revisará tu identidad.')).toBe(true);
  });
});
