// Ticket 09: Ayuda humana y pausa sin perder la pantalla, y ayuda progresiva mientras se busca el chip.
import { boton, esperar, escribir, hastaAcercarElDni, LUCIA, montar, titulo } from './piezas';

const trasLaVibracionDeError = () => new Promise((r) => setTimeout(r, 600));

type Montado = ReturnType<typeof montar>;

/** Cómo llegar a cada pantalla del módulo desde el principio. */
const PANTALLAS: [string, (m: Montado) => Promise<void>][] = [
  ['Vamos a leer el chip de tu DNI', async () => {}],
  ['Escribe el CAN de tu DNI', async ({ contenedor }) => boton(contenedor, 'Empezar').click()],
  ['Acerca tu DNI al móvil', async ({ contenedor }) => hastaAcercarElDni(contenedor)],
  ['No hemos podido leer el chip', async ({ contenedor, piezas }) => {
    await hastaAcercarElDni(contenedor);
    for (const i of [0, 1, 2]) {
      await piezas.lecturas[i].responder({ ok: false, motivo: 'error' });
      await trasLaVibracionDeError();
    }
  }],
  ['Tu móvil no puede leer el chip', async ({ contenedor, piezas }) => {
    piezas.ponerNfc('sinNfc');
    boton(contenedor, 'Empezar').click();
  }],
  ['¿Son correctos tus datos?', async ({ contenedor, piezas }) => {
    await hastaAcercarElDni(contenedor);
    await piezas.lecturas[0].responder({ ok: true, datos: LUCIA, firmaComprobada: true });
  }],
  ['Ahora, un breve vídeo', async ({ contenedor, piezas }) => {
    await hastaAcercarElDni(contenedor);
    await piezas.lecturas[0].responder({ ok: true, datos: LUCIA, firmaComprobada: true });
    boton(contenedor, 'Sí, son mis datos').click();
  }],
  ['Hemos recibido tu identificación', async ({ contenedor, piezas }) => {
    await hastaAcercarElDni(contenedor);
    await piezas.lecturas[0].responder({ ok: true, datos: LUCIA, firmaComprobada: true });
    boton(contenedor, 'Sí, son mis datos').click();
    boton(contenedor, 'Empezar el vídeo').click();
    await piezas.grabaciones[0].terminar('video-1');
  }],
];

const RECORDATORIO: Record<string, string> = {
  'Vamos a leer el chip de tu DNI': 'Seguimos donde lo dejaste: vamos a leer el chip de tu DNI.',
  'Escribe el CAN de tu DNI': 'Seguimos donde lo dejaste: escribe los 6 dígitos del CAN.',
  'Acerca tu DNI al móvil': 'Seguimos donde lo dejaste: apoya el DNI detrás del móvil.',
  'No hemos podido leer el chip': 'Seguimos donde lo dejaste: puedes hacer una foto del DNI.',
  'Tu móvil no puede leer el chip': 'Seguimos donde lo dejaste: puedes hacer una foto del DNI.',
  '¿Son correctos tus datos?': 'Seguimos donde lo dejaste: revisa tus datos.',
  'Ahora, un breve vídeo': 'Seguimos donde lo dejaste: falta un breve vídeo.',
  'Hemos recibido tu identificación': 'Seguimos donde lo dejaste: ya hemos recibido tu identificación.',
};

describe('Ayuda humana', () => {
  it.each(PANTALLAS)('desde «%s» se pide sin perder la pantalla, y se vuelve a ella con un recordatorio', async (pantalla, llegar) => {
    const montado = montar();
    const { contenedor, piezas, sesion } = montado;
    const peticiones: unknown[] = [];
    sesion.escuchar('ayudaHumana', (e) => peticiones.push(e));
    await llegar(montado);
    expect(titulo(contenedor)).toBe(pantalla);

    sesion.pedirAyudaHumana();

    expect(titulo(contenedor)).toBe('Te pasamos con una persona');
    expect(document.activeElement).toBe(contenedor.querySelector('h1'));
    expect(piezas.ultimoAnuncio().texto).toBe('Te pasamos con una persona. Lo que has hecho se queda guardado.');
    expect(peticiones).toHaveLength(1);

    boton(contenedor, 'Volver a donde estaba').click();
    await esperar();

    expect(titulo(contenedor)).toBe(pantalla);
    expect(document.activeElement).toBe(contenedor.querySelector('h1'));
    expect(piezas.ultimoAnuncio().texto).toBe(RECORDATORIO[pantalla]);
  });

  it('desde «Activa el NFC de tu móvil», al volver se mira otra vez el NFC: si sigue apagado, lo vuelve a pedir', () => {
    const { contenedor, piezas, sesion } = montar();
    piezas.ponerNfc('apagado');
    boton(contenedor, 'Empezar').click();

    sesion.pedirAyudaHumana();
    boton(contenedor, 'Volver a donde estaba').click();

    expect(titulo(contenedor)).toBe('Activa el NFC de tu móvil');
    expect(piezas.ultimoAnuncio().texto).toBe('El NFC está apagado. Actívalo en los ajustes.');
  });

  it('pulsar el botón otra vez mientras se espera a la persona vuelve a decir que se está pasando', () => {
    const { contenedor, piezas, sesion } = montar();
    const peticiones: unknown[] = [];
    sesion.escuchar('ayudaHumana', (e) => peticiones.push(e));
    sesion.pedirAyudaHumana();
    const anunciosAntes = piezas.anuncios.length;

    sesion.pedirAyudaHumana();

    expect(titulo(contenedor)).toBe('Te pasamos con una persona');
    expect(piezas.anuncios.slice(anunciosAntes).map((a) => a.texto)).toEqual(['Te pasamos con una persona. Lo que has hecho se queda guardado.']);
    expect(peticiones).toHaveLength(1);
  });

  it('el CAN a medio escribir se queda al volver', () => {
    const { contenedor, sesion } = montar();
    boton(contenedor, 'Empezar').click();
    escribir(contenedor.querySelector<HTMLInputElement>('input')!, '1234');

    sesion.pedirAyudaHumana();
    boton(contenedor, 'Volver a donde estaba').click();

    expect(contenedor.querySelector('input')?.value).toBe('1234');
  });

  it('el alta sabe desde qué pantalla se pidió', async () => {
    const montado = montar();
    const peticiones: unknown[] = [];
    montado.sesion.escuchar('ayudaHumana', (e) => peticiones.push(e));
    boton(montado.contenedor, 'Empezar').click();

    montado.sesion.pedirAyudaHumana();

    expect(peticiones).toEqual([{ desde: 'escribeCan' }]);
  });

  it('pedida mientras se lee el chip, deja de leerlo; al volver se vuelve a buscar el chip', async () => {
    const { contenedor, piezas, sesion } = montar();
    await hastaAcercarElDni(contenedor);
    piezas.lecturas[0].avisos.chipDetectado();

    sesion.pedirAyudaHumana();
    expect(piezas.cancelaciones()).toBe(1);
    await piezas.lecturas[0].responder({ ok: false, motivo: 'cancelada' });

    boton(contenedor, 'Volver a donde estaba').click();
    await esperar();
    expect(titulo(contenedor)).toBe('Acerca tu DNI al móvil');
    expect(contenedor.querySelector('.hdn-estado')?.textContent).toBe('Buscando el chip…');
    expect(piezas.lecturas).toHaveLength(2);
  });
});

describe('Pausa', () => {
  it('pausar y retomar vuelve a la misma pantalla con un recordatorio', () => {
    const { contenedor, piezas, sesion } = montar();
    boton(contenedor, 'Empezar').click();

    sesion.pausar();
    expect(titulo(contenedor)).toBe('Lo dejamos aquí');
    expect(piezas.ultimoAnuncio().texto).toBe('Lo dejamos aquí. Lo que has hecho se queda guardado.');

    sesion.retomar();
    expect(titulo(contenedor)).toBe('Escribe el CAN de tu DNI');
    expect(piezas.ultimoAnuncio().texto).toBe('Seguimos donde lo dejaste: escribe los 6 dígitos del CAN.');
  });

  it('la persona también puede seguir con el botón «Seguir»', () => {
    const { contenedor, sesion } = montar();
    sesion.pausar();

    boton(contenedor, 'Seguir').click();

    expect(titulo(contenedor)).toBe('Vamos a leer el chip de tu DNI');
  });

  it('desde la lectura del chip, al retomar se vuelve a buscar el chip', async () => {
    const { contenedor, piezas, sesion } = montar();
    await hastaAcercarElDni(contenedor);

    sesion.pausar();
    expect(piezas.cancelaciones()).toBe(1);
    sesion.retomar();

    expect(titulo(contenedor)).toBe('Acerca tu DNI al móvil');
    expect(piezas.lecturas).toHaveLength(2);
  });

  it('un vídeo que acaba durante la pausa no cuenta: al retomar se vuelve a «Ahora, un breve vídeo»', async () => {
    const { contenedor, piezas, sesion } = montar();
    const resultados: unknown[] = [];
    sesion.escuchar('resultado', (r) => resultados.push(r));
    await hastaAcercarElDni(contenedor);
    await piezas.lecturas[0].responder({ ok: true, datos: LUCIA, firmaComprobada: true });
    boton(contenedor, 'Sí, son mis datos').click();
    boton(contenedor, 'Empezar el vídeo').click();

    sesion.pausar();
    await piezas.grabaciones[0].terminar('video-1');
    sesion.retomar();

    expect(titulo(contenedor)).toBe('Ahora, un breve vídeo');
    expect(boton(contenedor, 'Empezar el vídeo').getAttribute('aria-disabled')).not.toBe('true');
    expect(resultados).toEqual([]);
  });

  it('una lectura del chip cancelada por la pausa no cuenta, aunque llegue después de retomar', async () => {
    const { contenedor, piezas, sesion } = montar();
    await hastaAcercarElDni(contenedor);
    sesion.pausar();
    sesion.retomar();
    const anunciosAntes = piezas.anuncios.length;

    piezas.lecturas[0].avisos.chipDetectado();
    await piezas.lecturas[0].responder({ ok: true, datos: LUCIA, firmaComprobada: true });

    expect(titulo(contenedor)).toBe('Acerca tu DNI al móvil');
    expect(piezas.anuncios).toHaveLength(anunciosAntes);
  });

  it('un vídeo interrumpido que termina tarde no sustituye al nuevo', async () => {
    const { contenedor, piezas, sesion } = montar();
    const resultados: unknown[] = [];
    sesion.escuchar('resultado', (r) => resultados.push(r));
    await hastaAcercarElDni(contenedor);
    await piezas.lecturas[0].responder({ ok: true, datos: LUCIA, firmaComprobada: true });
    boton(contenedor, 'Sí, son mis datos').click();
    boton(contenedor, 'Empezar el vídeo').click();
    sesion.pausar();
    sesion.retomar();
    boton(contenedor, 'Empezar el vídeo').click();

    await piezas.grabaciones[0].terminar('video-interrumpido');
    expect(titulo(contenedor)).toBe('Ahora, un breve vídeo');
    await piezas.grabaciones[1].terminar('video-bueno');
    boton(contenedor, 'Continuar').click();

    expect(resultados).toMatchObject([{ referenciaVideo: 'video-bueno' }]);
  });

  it('con NFC apagado, al volver de los ajustes con él activado se busca el chip directamente', async () => {
    const { contenedor, piezas, sesion } = montar();
    boton(contenedor, 'Empezar').click();
    piezas.ponerNfc('apagado');
    escribir(contenedor.querySelector<HTMLInputElement>('input')!, '123456');
    boton(contenedor, 'Continuar').click();
    boton(contenedor, 'Abrir ajustes').click();

    sesion.pausar(); // la app pasa a segundo plano mientras se está en los ajustes
    piezas.ponerNfc('activado');
    sesion.retomar();

    expect(titulo(contenedor)).toBe('Acerca tu DNI al móvil');
    expect(piezas.ultimoAnuncio().texto).toBe('Seguimos donde lo dejaste: apoya el DNI detrás del móvil.');
    expect(piezas.lecturas.map((l) => l.can)).toEqual(['123456']);
  });

  it('en pausa, el botón de ayuda pasa a la Ayuda humana, y al volver se sigue donde se estaba', () => {
    const { contenedor, sesion } = montar();
    boton(contenedor, 'Empezar').click();
    sesion.pausar();

    sesion.pedirAyudaHumana();
    expect(titulo(contenedor)).toBe('Te pasamos con una persona');
    boton(contenedor, 'Volver a donde estaba').click();

    expect(titulo(contenedor)).toBe('Escribe el CAN de tu DNI');
  });

  it('retomar sin haber pausado no hace nada', () => {
    const { contenedor, piezas, sesion } = montar();
    const rechazos: string[] = [];
    sesion.escuchar('rechazo', ({ motivo }) => rechazos.push(motivo));
    const anunciosAntes = piezas.anuncios.length;

    sesion.retomar();

    expect(titulo(contenedor)).toBe('Vamos a leer el chip de tu DNI');
    expect(piezas.anuncios).toHaveLength(anunciosAntes);
    expect(rechazos).toEqual(['No hay nada en pausa.']);
  });
});

describe('Ayuda progresiva mientras se busca el chip', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  /** Como hastaAcercarElDni, pero sin esperar promesas: con el reloj simulado, la lectura empieza al pulsar. */
  function acercarElDni({ contenedor }: Montado) {
    boton(contenedor, 'Empezar').click();
    escribir(contenedor.querySelector<HTMLInputElement>('input')!, '123456');
    boton(contenedor, 'Continuar').click();
  }

  const NIVEL_1 = 'Prueba a apoyarlo en el centro de la parte de atrás, o cerca de la cámara. Muévelo despacio.';
  const NIVEL_2 = 'Si el móvil tiene una funda gruesa, quítala. También puedes hacer una foto del DNI o hablar con una persona.';

  it('sin encontrar el chip, la ayuda sube dos niveles cada 15 segundos y no hay límite de tiempo', () => {
    const montado = montar();
    const { contenedor, piezas } = montado;
    acercarElDni(montado);

    vi.advanceTimersByTime(14_999);
    expect(piezas.ultimoAnuncio().texto).toBe('Apoya el DNI detrás del móvil.');
    vi.advanceTimersByTime(1);
    expect(piezas.ultimoAnuncio()).toEqual({ texto: NIVEL_1, prioridad: 'normal' });
    expect(contenedor.querySelector('.hdn-estado')?.textContent).toBe(NIVEL_1);

    vi.advanceTimersByTime(15_000);
    expect(piezas.ultimoAnuncio().texto).toBe(NIVEL_2);
    const anunciosAntes = piezas.anuncios.length;

    vi.advanceTimersByTime(10 * 60_000);
    expect(piezas.anuncios).toHaveLength(anunciosAntes);
    expect(titulo(contenedor)).toBe('Acerca tu DNI al móvil');
    expect(piezas.lecturas).toHaveLength(1);
    expect(piezas.cancelaciones()).toBe(0);
  });

  it('encontrar el chip cuenta como avance: la ayuda no sigue', () => {
    const montado = montar();
    const { piezas } = montado;
    acercarElDni(montado);

    vi.advanceTimersByTime(10_000);
    piezas.lecturas[0].avisos.chipDetectado();
    vi.advanceTimersByTime(60_000);

    expect(piezas.anuncios.map((a) => a.texto)).not.toContain(NIVEL_1);
  });
});
