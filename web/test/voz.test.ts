// La voz propia y los sonidos de la app: lo dice todo la app al momento, sin esperar al lector de pantalla.
import type { ModoVoz, Ritmo, Sonido, Sonidos, Voz } from '../src/puertos';
import { boton, CARA_BIEN, esperar, LUCIA, montar, relojDelVideo, titulo } from './piezas';

/** El último elemento de una lista (lo último que se dijo, sonó o cambió). */
const ultimoDe = <T,>(lista: T[]): T | undefined => lista[lista.length - 1];

function vozYSonidos() {
  const dicho: { texto: string; modo: ModoVoz }[] = [];
  const sonados: Sonido[] = [];
  const ritmos: Ritmo[] = [];
  let calladas = 0;
  const voz: Voz = {
    decir: (texto, modo) => void dicho.push({ texto, modo }),
    callar: () => void calladas++,
  };
  const sonidos: Sonidos = {
    sonar: (s) => void sonados.push(s),
    ritmo: (r) => void ritmos.push(r),
  };
  return { voz, sonidos, dicho, sonados, ritmos, calladas: () => calladas, ultimo: () => dicho[dicho.length - 1] };
}

function conVoz() {
  const v = vozYSonidos();
  const montado = montar({ voz: v.voz, sonidos: v.sonidos });
  // Lo que se dijo al empezar no cuenta en cada test.
  const desde = v.dicho.length;
  return { ...montado, ...v, nuevo: () => v.dicho.slice(desde) };
}

const LINEA = (texto: string, x: number, y: number, ancho: number) => ({ texto, x, y, ancho, alto: 0.03 });
const ANVERSO = [
  LINEA('DOCUMENTO NACIONAL DE IDENTIDAD', 0.3, 0.3, 0.4),
  LINEA('MARTIN PEREZ', 0.4, 0.4, 0.2),
  LINEA('LUCIA', 0.4, 0.46, 0.1),
  LINEA('DNI 12345678Z', 0.3, 0.6, 0.2),
  LINEA('123456', 0.58, 0.64, 0.1),
];

describe('Voz de la app en cada pantalla', () => {
  it('al llegar a una pantalla dice primero el aviso y después la pantalla entera, con sus botones', () => {
    const { voz, sonidos, dicho } = vozYSonidos();
    montar({ voz, sonidos });

    expect(dicho[0]).toEqual({ texto: 'Primero tu DNI, luego un vídeo.', modo: 'interrumpir' });
    expect(dicho[1].modo).toBe('cola');
    expect(dicho[1].texto).toMatch(/^Vamos a leer el chip de tu DNI\. Así no tendrás que hacerle fotos\./);
    expect(dicho[1].texto).toMatch(/Botones: Empezar; Prefiero hacer una foto del DNI\.$/);
  });

  it('el foco no salta al título: con TalkBack, la voz y TalkBack no se pisan', () => {
    const { contenedor } = conVoz();
    boton(contenedor, 'Empezar').click();
    expect(document.activeElement).not.toBe(contenedor.querySelector('h1'));
  });

  it('no usa las regiones del lector de pantalla: los avisos los dice la voz', () => {
    const { contenedor, piezas } = conVoz();
    boton(contenedor, 'Empezar').click();
    expect(piezas.anuncios).toEqual([]);
  });

  it('un aviso sin cambiar de pantalla (el chip encontrado) corta lo que se estuviera diciendo y no repite la pantalla', async () => {
    const { contenedor, piezas, nuevo } = conVoz();
    boton(contenedor, 'Empezar').click();
    const escribir = contenedor.querySelectorAll<HTMLButtonElement>('.hdn-tecla');
    for (const d of '123456') [...escribir].find((t) => t.textContent === d)!.click();
    boton(contenedor, 'Continuar').click();
    const antes = nuevo().length;

    piezas.lecturas[0].avisos.chipDetectado();

    expect(nuevo().slice(antes)).toEqual([{ texto: 'Chip encontrado. No lo muevas.', modo: 'interrumpir' }]);
  });

  it('en «¿Son correctos tus datos?» con los datos tapados, la voz tampoco los dice', async () => {
    const v = vozYSonidos();
    const { contenedor, piezas } = montar({ voz: v.voz, sonidos: v.sonidos, canGuardado: '123456', taparDatos: true });
    boton(contenedor, 'Empezar').click();
    await piezas.lecturas[0].responder({ ok: true, datos: LUCIA, firmaComprobada: true });

    const pantalla = v.ultimo().texto;
    expect(pantalla).toContain('Nombre: Lucía.');
    expect(pantalla).toContain('Número de DNI: Oculto en la demo.');
    expect(pantalla).not.toContain('12345678Z');
    expect(pantalla).toContain('Botones: Sí, son mis datos; No son mis datos.');
  });
});

describe('Teclado de números del CAN con la voz', () => {
  function enEscribeCan() {
    const montado = conVoz();
    boton(montado.contenedor, 'Empezar').click();
    const tecla = (t: string) => boton(montado.contenedor, t);
    const campo = montado.contenedor.querySelector<HTMLInputElement>('#hdn-can')!;
    return { ...montado, tecla, campo };
  }

  it('la pantalla dice que hay un teclado y el campo no abre el teclado del móvil', () => {
    const { campo, ultimo } = enEscribeCan();
    expect(campo.inputMode).toBe('none');
    expect(ultimo().texto).toContain('Campo del CAN, vacío. Faltan 6 dígitos.');
    expect(ultimo().texto).toContain('Debajo tienes un teclado de números para escribirlo.');
    expect(ultimo().texto).toContain('Botones: Continuar, todavía no disponible; No sé mi CAN.');
  });

  it('cada tecla escribe su número y dice cuántos faltan; al completar, dice los seis y se puede continuar', () => {
    const { tecla, campo, ultimo, contenedor } = enEscribeCan();

    tecla('6').click();
    expect(campo.value).toBe('6');
    expect(ultimo()).toEqual({ texto: '6. Faltan 5 dígitos.', modo: 'interrumpir' });

    for (const d of '54321') tecla(d).click();
    expect(campo.value).toBe('654321');
    expect(ultimo().texto).toBe('1. CAN completo: 6, 5, 4, 3, 2, 1. Ahora pulsa Continuar, debajo del teclado.');
    expect(boton(contenedor, 'Continuar').getAttribute('aria-disabled')).toBe('false');
    expect(contenedor.querySelectorAll('.hdn-codigo__casilla')[5].textContent).toBe('1');
  });

  it('«Borrar» quita el último número; con seis no escribe más', () => {
    const { tecla, campo, ultimo } = enEscribeCan();
    tecla('Borrar').click();
    expect(ultimo().texto).toBe('No hay nada que borrar.');
    for (const d of '1234567') tecla(d).click();
    expect(campo.value).toBe('123456');
    expect(ultimo().texto).toBe('Ya están los 6 números. Para cambiar uno, pulsa Borrar.');
    tecla('Borrar').click();
    expect(campo.value).toBe('12345');
    expect(ultimo().texto).toBe('Borrado. Falta 1 dígito.');
  });

  it('sin la voz no hay teclado: se usa el del móvil, como antes', () => {
    const { contenedor } = montar();
    boton(contenedor, 'Empezar').click();
    expect(contenedor.querySelector('.hdn-teclado')).toBeNull();
  });
});

describe('Sonidos y pitido de guía', () => {
  it('cada aviso suena con su señal; buscando el chip suena el radar y, con el DNI apoyado, un tic por segundo', async () => {
    const v = vozYSonidos();
    const { contenedor, piezas } = montar({ voz: v.voz, sonidos: v.sonidos, canGuardado: '123456' });
    expect(v.sonados).toEqual(['atencion']);

    boton(contenedor, 'Empezar').click();
    expect(ultimoDe(v.sonados)).toBe('buscando');
    expect(ultimoDe(v.ritmos)).toBe('buscando');

    piezas.lecturas[0].avisos.chipDetectado();
    // Vibra solo un toque (para no mover el DNI), pero suena «quieto».
    expect(ultimoDe(v.sonados)).toBe('quieto');
    expect(ultimoDe(v.ritmos)).toBe('reloj');

    await piezas.lecturas[0].responder({ ok: true, datos: LUCIA, firmaComprobada: true });
    expect(ultimoDe(v.sonados)).toBe('hecho');
    expect(ultimoDe(v.ritmos)).toBe('apagado');
  });

  it('en la cámara del CAN el pitido va más rápido cuanto más cerca está de leerlo', () => {
    const { contenedor, piezas, ritmos } = conVoz();
    boton(contenedor, 'Empezar').click();
    boton(contenedor, 'No sé mi CAN').click();
    boton(contenedor, 'Abrir la cámara').click();
    // Callado hasta la primera imagen.
    expect(ritmos).toEqual([]);

    piezas.camara.ver([]);
    expect(ultimoDe(ritmos)).toBe('buscando');
    piezas.camara.ver(ANVERSO.map((l) => ({ ...l, x: l.x - 0.25 })));
    expect(ultimoDe(ritmos)).toBe('cerca');
    piezas.camara.ver(ANVERSO);
    expect(ultimoDe(ritmos)).toBe('centrado');
    piezas.camara.ver(ANVERSO);

    expect(titulo(contenedor)).toBe('Escribe el CAN de tu DNI');
    expect(ultimoDe(ritmos)).toBe('apagado');
  });

  it('en el vídeo el pitido sigue a la cara, hace tic mientras graba y se apaga al terminar', async () => {
    relojDelVideo();
    const v = vozYSonidos();
    const { contenedor, piezas } = montar({ voz: v.voz, sonidos: v.sonidos, canGuardado: '123456' });
    boton(contenedor, 'Empezar').click();
    await piezas.lecturas[0].responder({ ok: true, datos: LUCIA, firmaComprobada: true });
    boton(contenedor, 'Sí, son mis datos').click();
    boton(contenedor, 'Empezar el vídeo').click();
    await esperar();

    piezas.video.verCara(null);
    expect(ultimoDe(v.ritmos)).toBe('buscando');
    piezas.video.verCara({ x: 0.5, y: 0.5, ancho: 0.1 });
    expect(ultimoDe(v.ritmos)).toBe('lejos');
    // Entre dos indicaciones de voz pasan al menos 2 s; el pitido cambia en cada fotograma.
    vi.advanceTimersByTime(2000);
    piezas.video.verCara(CARA_BIEN);
    expect(ultimoDe(v.ritmos)).toBe('centrado');
    // La guía también se dice con la voz y la vibración suena.
    expect(ultimoDe(v.dicho)).toEqual({ texto: 'No te muevas.', modo: 'interrumpir' });
    expect(ultimoDe(v.sonados)).toBe('quieto');

    vi.advanceTimersByTime(1000);
    piezas.video.verCara(CARA_BIEN);
    expect(ultimoDe(v.ritmos)).toBe('reloj');
    await piezas.grabaciones[0].terminar('video-1');

    expect(titulo(contenedor)).toBe('Hemos recibido tu identificación');
    expect(ultimoDe(v.ritmos)).toBe('apagado');
    expect(v.dicho.some((d) => d.texto === 'Listo. El banco revisará tu identidad.')).toBe(true);
  });

  it('al cancelar se calla y deja de pitar', () => {
    const v = vozYSonidos();
    const { contenedor, sesion } = montar({ voz: v.voz, sonidos: v.sonidos, canGuardado: '123456' });
    boton(contenedor, 'Empezar').click();
    sesion.cancelar();
    expect(ultimoDe(v.ritmos)).toBe('apagado');
    expect(v.calladas()).toBe(1);
  });
});
