// Ticket 12: la página de la demo (web/demo/index.html) con sus opciones para el directo y la vibración visible.
// Se monta con el HTML de la página de verdad; sus <script> no se ejecutan: el test llama a montarRecorrido.
import HTML from '../demo/index.html?raw';
import { montarRecorrido } from '../src/demo/recorrido';
import { dg1Base64, MRZ_LUCIA } from './dg1';
import { boton, esperar, titulo } from './piezas';
import { puenteSimulado } from './puenteSimulado';

/** Abre la página con esa dirección (?directo…). Sin puente es el navegador; con él, la app Android. */
function abrirDemo(busqueda = '', app?: ReturnType<typeof puenteSimulado>) {
  document.body.innerHTML = new DOMParser().parseFromString(HTML, 'text/html').body.innerHTML;
  const ventana = Object.assign(app?.ventana ?? ({} as Window), { document, location: { search: busqueda } });
  montarRecorrido(ventana);
  return document.getElementById('paso')!;
}

const pulsar = (texto: string) => boton(document.body, texto).click();
const indicador = () => document.getElementById('vibracion')!;

describe('Página de la demo', () => {
  it('en la app con ?directo usa el CAN guardado: de «Empezar» va a leer el chip, y los datos salen tapados', async () => {
    const app = puenteSimulado('activado', '654321');
    const paso = abrirDemo('?directo', app);
    pulsar('Leer');
    pulsar('Verificar identidad');
    pulsar('Empezar');

    expect(titulo(paso)).toBe('Acerca tu DNI al móvil');
    expect(app.llamadas).toContain('leerChip:654321');
    app.desdeAndroid({ tipo: 'chipDetectado' });
    app.desdeAndroid({ tipo: 'lectura', ok: true, dg1: dg1Base64(MRZ_LUCIA), firmaComprobada: true });
    await esperar();

    expect(titulo(paso)).toBe('¿Son correctos tus datos?');
    expect(paso.textContent).toContain('Oculto en la demo');
    expect(paso.textContent).not.toContain('12345678Z');
    expect(app.llamadas.some((l) => l.startsWith('vibrar:'))).toBe(true);
  });

  it('en la app con ?directo pero sin CAN guardado, lo avisa en pantalla y pide escribirlo', () => {
    const paso = abrirDemo('?directo', puenteSimulado('activado', ''));
    pulsar('Leer');
    pulsar('Verificar identidad');

    const aviso = document.getElementById('aviso-directo')!;
    expect(aviso.hidden).toBe(false);
    expect(aviso.textContent).toMatch(/no hay ningún CAN guardado/);
    pulsar('Empezar');
    expect(titulo(paso)).toBe('Escribe el CAN de tu DNI');
  });

  it('sin ?directo pide escribir el CAN y enseña todos los datos', () => {
    const paso = abrirDemo('', puenteSimulado('activado', '654321'));
    pulsar('Leer');
    pulsar('Verificar identidad');
    pulsar('Empezar');

    expect(titulo(paso)).toBe('Escribe el CAN de tu DNI');
    expect(document.getElementById('aviso-directo')!.hidden).toBe(true);
  });

  it('cada vibración se ve en pantalla con su nombre y su ritmo, y luego se apaga', async () => {
    vi.useFakeTimers();
    const paso = abrirDemo();
    pulsar('Leer');
    pulsar('Verificar identidad');

    // «Atención»: una vibración de 100 ms.
    expect(indicador().textContent).toBe('📳 Atención');
    expect(indicador().className).toContain('demo-vibracion--pulso');
    vi.advanceTimersByTime(100);
    expect(indicador().className).not.toContain('demo-vibracion--pulso');
    expect(indicador().className).toContain('demo-vibracion--activa');
    vi.advanceTimersByTime(600);
    expect(indicador().className).not.toContain('demo-vibracion--activa');

    // «Buscando»: 80 ms vibrando, 700 ms de pausa, 80 ms vibrando…
    pulsar('Empezar');
    const campo = paso.querySelector<HTMLInputElement>('#hdn-can')!;
    campo.value = '123456';
    campo.dispatchEvent(new Event('input', { bubbles: true }));
    pulsar('Continuar');
    expect(indicador().textContent).toBe('📳 Buscando');
    vi.advanceTimersByTime(100);
    expect(indicador().className).not.toContain('demo-vibracion--pulso');
    vi.advanceTimersByTime(700);
    expect(indicador().className).toContain('demo-vibracion--pulso');
  });

  it('en el navegador, con las piezas simuladas, se recorre todo hasta el paso 4/6', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date', 'performance'] });
    const paso = abrirDemo('?video=simulado');
    pulsar('Leer');
    pulsar('Verificar identidad');
    pulsar('Empezar');
    pulsar('No sé mi CAN');
    pulsar('Abrir la cámara');
    await vi.advanceTimersByTimeAsync(8000);
    expect(paso.querySelector<HTMLInputElement>('#hdn-can')?.value).toBe('123456');

    pulsar('Continuar');
    await vi.advanceTimersByTimeAsync(5000);
    expect(titulo(paso)).toBe('¿Son correctos tus datos?');
    pulsar('Sí, son mis datos');
    pulsar('Empezar el vídeo');
    await vi.advanceTimersByTimeAsync(16000);
    expect(titulo(paso)).toBe('Hemos recibido tu identificación');

    pulsar('Continuar');
    expect(titulo(paso)).toBe('Paso 4/6');
  });
});
