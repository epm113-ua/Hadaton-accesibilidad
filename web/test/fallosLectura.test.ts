// Ticket 07: la Lectura del chip real. Lo que la persona percibe cuando el chip falla, el NFC está apagado
// o la vibración podría mover el DNI. Todo por la API pública, con el lector del chip simulado.
import { boton, escribir, esperar, hastaAcercarElDni, LUCIA, montar, titulo } from './piezas';

const ERROR = [120, 100, 120, 100, 120];
/** Tras un fallo, el chip se vuelve a buscar cuando acaba la vibración de error (560 ms), no antes. */
const trasLaVibracionDeError = () => new Promise((r) => setTimeout(r, 600));
const SEPARADO = 'Se ha separado el DNI. Vuelve a apoyarlo detrás del móvil.';

describe('Lectura del chip: vibración mientras se lee', () => {
  it('al detectar el chip vibra solo con un toque corto, para no mover el DNI', async () => {
    const { contenedor, piezas } = montar();
    await hastaAcercarElDni(contenedor);

    piezas.lecturas[0].avisos.chipDetectado();

    expect(piezas.ultimaVibracion()).toEqual([100]);
    expect(piezas.ultimoAnuncio()).toEqual({ texto: 'Chip encontrado. No lo muevas.', prioridad: 'urgente' });
    await piezas.lecturas[0].responder({ ok: true, datos: LUCIA, firmaComprobada: true });
    expect(piezas.ultimaVibracion()).toEqual([350, 150, 350]); // «hasta que vibre dos veces»
  });

  it('cuando el CAN abre el chip, la línea dice «Leyendo tus datos…» sin decir ni vibrar nada más', async () => {
    const { contenedor, piezas } = montar();
    await hastaAcercarElDni(contenedor);
    piezas.lecturas[0].avisos.chipDetectado();
    const anunciosAntes = piezas.anuncios.length;
    const vibracionesAntes = piezas.vibraciones.length;

    piezas.lecturas[0].avisos.leyendo!();

    expect(contenedor.querySelector('.hdn-estado')?.textContent).toBe('Leyendo tus datos…');
    expect(piezas.anuncios).toHaveLength(anunciosAntes);
    expect(piezas.vibraciones).toHaveLength(vibracionesAntes);
    expect(boton(contenedor, 'Prefiero hacer una foto del DNI').hidden).toBe(true);
  });

  it('con la vibración completa, al detectar el chip vibra «quieto»', async () => {
    const { contenedor, piezas } = montar({ vibracionDuranteLectura: 'completa' });
    await hastaAcercarElDni(contenedor);

    piezas.lecturas[0].avisos.chipDetectado();

    expect(piezas.ultimaVibracion()).toEqual([1200]);
  });
});

describe('Lectura del chip: fallos', () => {
  it('si el DNI se separa a mitad, lo dice y vuelve a buscar el chip sin mover el foco', async () => {
    const { contenedor, piezas } = montar();
    await hastaAcercarElDni(contenedor);
    const h1 = contenedor.querySelector('h1');
    piezas.lecturas[0].avisos.chipDetectado();

    await piezas.lecturas[0].responder({ ok: false, motivo: 'dniSeparado' });

    expect(titulo(contenedor)).toBe('Acerca tu DNI al móvil');
    expect(contenedor.querySelector('h1')).toBe(h1);
    expect(piezas.ultimoAnuncio()).toEqual({ texto: SEPARADO, prioridad: 'urgente' });
    expect(piezas.ultimaVibracion()).toEqual(ERROR);
    expect(contenedor.querySelector('.hdn-estado')?.textContent).toBe(SEPARADO); // también se ve
    expect(contenedor.querySelector('.hdn-estado')?.classList.contains('hdn-estado--error')).toBe(true);
    expect(boton(contenedor, 'Prefiero hacer una foto del DNI').hidden).toBe(false);
    expect(piezas.lecturas).toHaveLength(1); // mientras vibra el error, no se busca
    await trasLaVibracionDeError();
    expect(piezas.lecturas.map((l) => l.can)).toEqual(['123456', '123456']);

    piezas.lecturas[1].avisos.chipDetectado();
    expect(contenedor.querySelector('.hdn-estado')?.textContent).toBe('Chip encontrado. No lo muevas.');
    expect(contenedor.querySelector('.hdn-estado')?.classList.contains('hdn-estado--error')).toBe(false);
  });

  it('si la lectura falla antes de encontrar el chip, también vuelve a buscarlo', async () => {
    const { contenedor, piezas } = montar();
    await hastaAcercarElDni(contenedor);

    await piezas.lecturas[0].responder({ ok: false, motivo: 'error' });

    expect(piezas.ultimoAnuncio()).toEqual({ texto: 'No hemos podido leer el chip. Vuelve a apoyar el DNI detrás del móvil.', prioridad: 'urgente' });
    await trasLaVibracionDeError();
    expect(piezas.lecturas).toHaveLength(2);
  });

  it('tras tres fallos de lectura enseña «No hemos podido leer el chip» y su botón lleva a la foto del DNI', async () => {
    const { contenedor, piezas, sesion } = montar();
    const resultados: unknown[] = [];
    sesion.escuchar('resultado', (r) => resultados.push(r));
    await hastaAcercarElDni(contenedor);

    await piezas.lecturas[0].responder({ ok: false, motivo: 'error' });
    await trasLaVibracionDeError();
    await piezas.lecturas[1].responder({ ok: false, motivo: 'dniSeparado' });
    await trasLaVibracionDeError();
    expect(titulo(contenedor)).toBe('Acerca tu DNI al móvil');
    await piezas.lecturas[2].responder({ ok: false, motivo: 'error' });
    await trasLaVibracionDeError();

    expect(titulo(contenedor)).toBe('No hemos podido leer el chip');
    expect(document.activeElement).toBe(contenedor.querySelector('h1'));
    expect(piezas.ultimoAnuncio()).toEqual({ texto: 'No hemos podido leer el chip. Puedes hacer una foto del DNI.', prioridad: 'urgente' });
    expect(piezas.lecturas).toHaveLength(3);
    expect(resultados).toEqual([]);

    boton(contenedor, 'Hacer una foto del DNI').click();
    expect(resultados).toEqual([{ ruta: 'foto' }]);
  });

  it('un CAN que no abre el chip lleva a escribirlo otra vez y no cuenta como fallo de lectura', async () => {
    const { contenedor, piezas } = montar();
    await hastaAcercarElDni(contenedor, '111111');

    await piezas.lecturas[0].responder({ ok: false, motivo: 'canIncorrecto' });

    expect(titulo(contenedor)).toBe('Escribe el CAN de tu DNI');
    expect(document.activeElement).toBe(contenedor.querySelector('h1'));
    const aviso = 'Ese CAN no abre el chip. Es necesario que lo revises: son los 6 números de abajo a la derecha, en la cara de tu foto.';
    expect(piezas.ultimoAnuncio()).toEqual({ texto: aviso, prioridad: 'urgente' });
    expect(contenedor.querySelector('.hdn-error-campo')?.textContent).toBe(aviso); // como los errores del alta
    expect(contenedor.querySelector('input')?.value).toBe('');

    escribir(contenedor.querySelector<HTMLInputElement>('input')!, '12');
    boton(contenedor, 'Continuar').click();
    expect(contenedor.querySelector('.hdn-error-campo')).toBeNull(); // ahora el aviso es otro: faltan dígitos
    escribir(contenedor.querySelector<HTMLInputElement>('input')!, '123456');
    boton(contenedor, 'Continuar').click();
    await esperar();
    await piezas.lecturas[1].responder({ ok: false, motivo: 'error' });
    await trasLaVibracionDeError();
    await piezas.lecturas[2].responder({ ok: false, motivo: 'error' });
    await trasLaVibracionDeError();
    expect(titulo(contenedor)).toBe('Acerca tu DNI al móvil');
    expect(piezas.lecturas.map((l) => l.can)).toEqual(['111111', '123456', '123456', '123456']);
  });

  it('una lectura cancelada a propósito no cambia nada', async () => {
    const { contenedor, piezas } = montar();
    await hastaAcercarElDni(contenedor);
    const anunciosAntes = piezas.anuncios.length;

    await piezas.lecturas[0].responder({ ok: false, motivo: 'cancelada' });

    expect(titulo(contenedor)).toBe('Acerca tu DNI al móvil');
    expect(piezas.anuncios).toHaveLength(anunciosAntes);
    expect(piezas.lecturas).toHaveLength(1);
  });
});

describe('Lectura del chip: NFC', () => {
  it('con el NFC apagado al empezar, lo pide antes del CAN; «Ya lo he activado» lleva a escribirlo', () => {
    const { contenedor, piezas } = montar();
    piezas.ponerNfc('apagado');

    boton(contenedor, 'Empezar').click();
    expect(titulo(contenedor)).toBe('Activa el NFC de tu móvil');
    expect(contenedor.querySelector('input')).toBeNull();

    piezas.ponerNfc('activado');
    boton(contenedor, 'Ya lo he activado').click();
    expect(titulo(contenedor)).toBe('Escribe el CAN de tu DNI');
    expect(piezas.ultimoAnuncio().texto).toBe('Escribe los 6 dígitos del CAN.');
  });

  it('si el NFC se apaga antes de buscar el chip, pide activarlo; «Abrir ajustes» los abre y «Ya lo he activado» busca el chip', async () => {
    const { contenedor, piezas } = montar();
    boton(contenedor, 'Empezar').click();
    piezas.ponerNfc('apagado');
    escribir(contenedor.querySelector<HTMLInputElement>('input')!, '123456');
    boton(contenedor, 'Continuar').click();
    await esperar();

    expect(titulo(contenedor)).toBe('Activa el NFC de tu móvil');
    expect(document.activeElement).toBe(contenedor.querySelector('h1'));
    expect(piezas.ultimoAnuncio()).toEqual({ texto: 'El NFC está apagado. Actívalo en los ajustes.', prioridad: 'urgente' });
    expect(piezas.ultimaVibracion()).toEqual(ERROR);
    expect(piezas.lecturas).toEqual([]);

    boton(contenedor, 'Abrir ajustes').click();
    expect(piezas.ajustesAbiertos()).toBe(1);
    expect(piezas.ultimoAnuncio()).toEqual({ texto: 'Activa el NFC y vuelve aquí.', prioridad: 'normal' });

    piezas.ponerNfc('activado');
    boton(contenedor, 'Ya lo he activado').click();
    await esperar();
    expect(titulo(contenedor)).toBe('Acerca tu DNI al móvil');
    expect(piezas.lecturas.map((l) => l.can)).toEqual(['123456']);
  });

  it('si al pulsar «Ya lo he activado» sigue apagado, lo vuelve a decir sin cambiar de pantalla', async () => {
    const { contenedor, piezas } = montar();
    piezas.ponerNfc('apagado');
    boton(contenedor, 'Empezar').click();
    const h1 = contenedor.querySelector('h1');
    const anunciosAntes = piezas.anuncios.length;

    boton(contenedor, 'Ya lo he activado').click();
    await esperar();

    expect(contenedor.querySelector('h1')).toBe(h1);
    expect(piezas.anuncios.slice(anunciosAntes)).toEqual([
      { texto: 'El NFC está apagado. Actívalo en los ajustes.', prioridad: 'urgente' },
    ]);
    expect(piezas.lecturas).toEqual([]);
  });

  it('si el NFC se apaga mientras se busca el chip, pide activarlo', async () => {
    const { contenedor, piezas } = montar();
    await hastaAcercarElDni(contenedor);

    await piezas.lecturas[0].responder({ ok: false, motivo: 'nfcApagado' });

    expect(titulo(contenedor)).toBe('Activa el NFC de tu móvil');
  });

  it('un móvil sin NFC no puede leer el chip: lo dice al empezar y ofrece la foto del DNI', () => {
    const { contenedor, piezas, sesion } = montar();
    const resultados: unknown[] = [];
    sesion.escuchar('resultado', (r) => resultados.push(r));
    piezas.ponerNfc('sinNfc');

    boton(contenedor, 'Empezar').click();

    expect(titulo(contenedor)).toBe('Tu móvil no puede leer el chip');
    expect(piezas.ultimoAnuncio()).toEqual({
      texto: 'Este móvil no puede leer el chip del DNI. Puedes hacer una foto del DNI.',
      prioridad: 'urgente',
    });
    expect(piezas.lecturas).toEqual([]);
    boton(contenedor, 'Hacer una foto del DNI').click();
    expect(resultados).toEqual([{ ruta: 'foto' }]);
  });
});
