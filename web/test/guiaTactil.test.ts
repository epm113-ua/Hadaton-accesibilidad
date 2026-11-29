// Tocar para oír y tocar otra vez para pulsar, sin TalkBack: un toque dice lo que hay, otro lo pulsa.
import type { ModoVoz, Voz } from '../src/puertos';
import { guiaTactil } from '../src/voz/guiaTactil';

let quitar: (() => void) | null = null;
afterEach(() => {
  quitar?.();
  quitar = null;
});

function pagina(activa = () => true) {
  document.body.innerHTML = `
    <main id="paso">
      <h1>Vamos a leer el chip de tu DNI</h1>
      <p>Así no tendrás que hacerle fotos.</p>
      <button type="button" id="empezar">Empezar</button>
      <button type="button" id="foto">Prefiero hacer una foto del DNI</button>
      <div aria-hidden="true" id="decorado">Cámara</div>
    </main>`;
  const dicho: { texto: string; modo: ModoVoz }[] = [];
  const voz: Voz = { decir: (texto, modo) => void dicho.push({ texto, modo }), callar() {} };
  const pulsados: string[] = [];
  document.querySelectorAll('button').forEach((b) => b.addEventListener('click', () => pulsados.push(b.id)));
  let t = 0;
  const guia = guiaTactil(document.body, { voz, activa, ahora: () => t });
  quitar = guia.quitar;
  return {
    guia,
    dicho,
    pulsados,
    pasar: (ms: number) => void (t += ms),
    ultimo: () => dicho[dicho.length - 1]?.texto,
  };
}

/** Un toque con el dedo: el navegador avisa de que es táctil y luego hace el clic. */
function tocar(elemento: Element, tipo = 'touch') {
  const apoyo = new Event('pointerdown', { bubbles: true });
  Object.defineProperty(apoyo, 'pointerType', { value: tipo });
  elemento.dispatchEvent(apoyo);
  elemento.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
}

function deslizar(dx: number) {
  const toque = (x: number) => ({ clientX: x, clientY: 300 });
  const inicio = new Event('touchstart', { bubbles: true });
  Object.defineProperty(inicio, 'touches', { value: [toque(200)] });
  document.body.dispatchEvent(inicio);
  const fin = new Event('touchend', { bubbles: true });
  Object.defineProperty(fin, 'changedTouches', { value: [toque(200 + dx)] });
  document.body.dispatchEvent(fin);
}

const $ = (id: string) => document.getElementById(id)!;

describe('Tocar para oír, tocar otra vez para pulsar', () => {
  it('un toque en un botón lo dice (con la pista de cómo pulsarlo) y no lo pulsa; otro toque lo pulsa', () => {
    const p = pagina();

    tocar($('empezar'));
    expect(p.ultimo()).toBe('Empezar, botón. Toca otra vez para pulsarlo.');
    expect(p.pulsados).toEqual([]);
    expect($('empezar').classList.contains('hdn-voz-foco')).toBe(true);

    p.pasar(2000);
    tocar($('empezar'));
    expect(p.pulsados).toEqual(['empezar']);
  });

  it('tocar otro botón cambia lo que se pulsa: nunca se pulsa uno sin haberlo oído antes', () => {
    const p = pagina();
    tocar($('empezar'));
    p.pasar(1000);
    tocar($('foto'));
    expect(p.ultimo()).toBe('Prefiero hacer una foto del DNI, botón. Toca otra vez para pulsarlo.');
    expect(p.pulsados).toEqual([]);
  });

  it('un toque en un texto lo lee', () => {
    const p = pagina();
    tocar(document.querySelector('p')!);
    expect(p.ultimo()).toBe('Así no tendrás que hacerle fotos.');
  });

  it('dos toques rápidos fuera de cualquier cosa pulsan lo último que se oyó, como en TalkBack', () => {
    const p = pagina();
    tocar($('foto'));
    p.pasar(3000);
    tocar($('decorado'));
    p.pasar(200);
    tocar($('decorado'));
    expect(p.pulsados).toEqual(['foto']);
  });

  it('la pista de cómo pulsar se dice las primeras veces; después basta con el nombre', () => {
    const p = pagina();
    for (let i = 0; i < 4; i++) {
      tocar(i % 2 ? $('empezar') : $('foto'));
      p.pasar(1000);
    }
    tocar($('foto'));
    expect(p.ultimo()).toBe('Prefiero hacer una foto del DNI');
  });

  it('deslizar a la derecha pasa a lo siguiente y a la izquierda a lo anterior; en los extremos lo dice', () => {
    const p = pagina();
    deslizar(120);
    expect(p.ultimo()).toBe('Vamos a leer el chip de tu DNI');
    deslizar(120);
    deslizar(120);
    expect(p.ultimo()).toBe('Empezar, botón. Toca otra vez para pulsarlo.');
    deslizar(-120);
    expect(p.ultimo()).toBe('Así no tendrás que hacerle fotos.');
    deslizar(120);
    deslizar(120);
    deslizar(120);
    expect(p.ultimo()).toBe('Final de la pantalla.');
    // Lo oculto (la vista de la cámara) no se recorre.
    expect(p.dicho.some((d) => d.texto.includes('Cámara'))).toBe(false);
  });

  it('con TalkBack encendido no hace nada: los toques son de TalkBack', () => {
    const p = pagina(() => false);
    tocar($('empezar'));
    expect(p.pulsados).toEqual(['empezar']);
    expect(p.dicho).toEqual([]);
  });

  it('con un ratón (la demo en el ordenador) se pulsa al momento', () => {
    const p = pagina();
    tocar($('empezar'), 'mouse');
    expect(p.pulsados).toEqual(['empezar']);
  });
});
