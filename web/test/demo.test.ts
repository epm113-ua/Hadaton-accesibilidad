// Ticket 12: la página de la demo (web/demo/index.html) con sus opciones para el directo y la vibración visible.
// Se monta con el HTML de la página de verdad; sus <script> no se ejecutan: el test llama a montarRecorrido.
import HTML from '../demo/index.html?raw';
import { montarRecorrido } from '../src/demo/recorrido';
import { dg1Base64, MRZ_LUCIA } from './dg1';
import { boton, esperar, titulo } from './piezas';
import { puenteSimulado } from './puenteSimulado';

/** Abre la página con esa dirección (?directo…). Sin puente es el navegador; con él, la app Android. */
function abrirDemo(busqueda = '', app?: ReturnType<typeof puenteSimulado>) {
  // Un <body> nuevo en cada test: la página escucha los toques en él y no deben quedar oyentes del test anterior.
  const cuerpo = document.createElement('body');
  cuerpo.innerHTML = new DOMParser().parseFromString(HTML, 'text/html').body.innerHTML;
  document.documentElement.replaceChild(cuerpo, document.body);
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

describe('Voz de la app y vista de la cámara del CAN en la página', () => {
  const dichos = (app: ReturnType<typeof puenteSimulado>) => app.llamadas.filter((l) => l.startsWith('hablar:'));
  const unFotograma = () => new Promise((r) => setTimeout(r, 40));

  it('en la app habla con la voz de Android desde el principio: cómo se maneja y qué hay en la pantalla', () => {
    const app = puenteSimulado();
    abrirDemo('', app);

    const [bienvenida, pantalla] = dichos(app);
    expect(bienvenida).toBe(
      'hablar:interrumpir:Sabadell te guía. Te voy leyendo cada pantalla. Toca cualquier cosa para oírla y toca otra vez ' +
        'para pulsarla. Desliza a la derecha o a la izquierda para pasar de una a otra.',
    );
    expect(pantalla).toMatch(/^hablar:cola:Queremos asegurarnos que eres tú\. Verificaremos tu identidad/);
    expect(pantalla).toMatch(/Botones: Leer; Verificar identidad, todavía no disponible\. Abajo a la derecha está el botón Hablar con una persona\.$/);
  });

  it('con TalkBack encendido no explica los toques: son de TalkBack', () => {
    const app = puenteSimulado('activado', '', true);
    abrirDemo('', app);
    expect(dichos(app)[0]).toBe('hablar:interrumpir:Sabadell te guía. Te voy leyendo cada pantalla. Con TalkBack, toca lo que quieras oír.');
  });

  it('los avisos del recorrido los dice la voz de Android, no el lector de pantalla', () => {
    const app = puenteSimulado();
    abrirDemo('', app);
    pulsar('Leer');
    expect(dichos(app)).toContain('hablar:interrumpir:Documentación leída y aceptada.');
    pulsar('Verificar identidad');
    expect(dichos(app)).toContain('hablar:interrumpir:Primero tu DNI, luego un vídeo.');
    expect(document.querySelector('[aria-live]')).toBeNull();
  });

  it('con ?voz=no la app vuelve a avisar por el lector de pantalla', () => {
    const app = puenteSimulado();
    abrirDemo('?voz=no', app);
    pulsar('Leer');
    expect(dichos(app)).toEqual([]);
    expect(document.querySelector('[aria-live]')).not.toBeNull();
  });

  it('la cámara del CAN se ve: la página deja un hueco ajustado al móvil y la app pinta la imagen encima', async () => {
    const app = puenteSimulado();
    const paso = abrirDemo('', app);
    pulsar('Leer');
    pulsar('Verificar identidad');
    pulsar('Empezar');
    pulsar('No sé mi CAN');
    pulsar('Abrir la cámara');
    await unFotograma();

    expect(document.body.classList.contains('hdn-camara-abierta')).toBe(true);
    const hueco = paso.querySelector('.demo-camara--can')!;
    expect(hueco.getAttribute('aria-hidden')).toBe('true');
    // Entre lo que dice la guía y los botones.
    expect(hueco.previousElementSibling?.className).toContain('hdn-estado');
    const colocada = app.llamadas.find((l) => l.startsWith('colocarVistaCamara:{'))!;
    expect(JSON.parse(colocada.slice('colocarVistaCamara:'.length))).toEqual({ x: 0, y: 0, ancho: 0, alto: 0, anchoVentana: window.innerWidth });

    const can = { texto: '123456', x: 0.58, y: 0.64, ancho: 0.1, alto: 0.03 };
    const lineas = [
      { texto: 'DOCUMENTO NACIONAL DE IDENTIDAD', x: 0.3, y: 0.3, ancho: 0.4, alto: 0.03 },
      { texto: 'MARTIN PEREZ', x: 0.4, y: 0.4, ancho: 0.2, alto: 0.03 },
      { texto: 'LUCIA', x: 0.4, y: 0.46, ancho: 0.1, alto: 0.03 },
      { texto: 'DNI 12345678Z', x: 0.3, y: 0.6, ancho: 0.2, alto: 0.03 },
      can,
    ];
    app.desdeAndroid({ tipo: 'textoCamara', lineas });
    app.desdeAndroid({ tipo: 'textoCamara', lineas });

    expect(titulo(paso)).toBe('Escribe el CAN de tu DNI');
    expect(app.llamadas).toContain('colocarVistaCamara:');
    expect(app.llamadas).toContain('cerrarCamaraCan');
    expect(document.body.classList.contains('hdn-camara-abierta')).toBe(false);
    expect(paso.querySelector('.demo-camara--can')).toBeNull();
  });

  it('si la cámara del CAN no se puede abrir, se quita el hueco y la pantalla vuelve a ser la normal', () => {
    const app = puenteSimulado();
    const paso = abrirDemo('', app);
    pulsar('Leer');
    pulsar('Verificar identidad');
    pulsar('Empezar');
    pulsar('No sé mi CAN');
    pulsar('Abrir la cámara');

    app.desdeAndroid({ tipo: 'camaraFallida', motivo: 'sinPermiso' });

    expect(titulo(paso)).toBe('Escribe el CAN de tu DNI');
    expect(document.body.classList.contains('hdn-camara-abierta')).toBe(false);
    expect(app.llamadas).toContain('colocarVistaCamara:');
  });

  it('si se enciende TalkBack con la app abierta, los toques pasan a ser suyos', () => {
    const app = puenteSimulado();
    abrirDemo('', app);
    app.desdeAndroid({ tipo: 'lectorDePantalla', activo: true });
    const leer = boton(document.body, 'Leer');
    const apoyo = new Event('pointerdown', { bubbles: true });
    Object.defineProperty(apoyo, 'pointerType', { value: 'touch' });
    leer.dispatchEvent(apoyo);
    leer.click();
    // Se ha pulsado a la primera (con TalkBack, el doble toque ya lo hace TalkBack).
    expect(dichos(app)).toContain('hablar:interrumpir:Documentación leída y aceptada.');
  });
});
