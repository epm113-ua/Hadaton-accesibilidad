import { arrancar } from '../src/index';
import { boton, escribir, esperar, LUCIA, piezasSimuladas, titulo } from './piezas';

function montar() {
  document.body.innerHTML = '<main id="paso"></main>';
  const contenedor = document.getElementById('paso')!;
  const piezas = piezasSimuladas();
  const sesion = arrancar(contenedor, { puertos: piezas.puertos });
  return { contenedor, piezas, sesion };
}

describe('Contratación asistida: identificación', () => {
  it('al arrancar presenta la lectura del chip con el foco en el título y dice qué va a pasar', () => {
    const { contenedor, piezas } = montar();

    expect(titulo(contenedor)).toBe('Vamos a leer el chip de tu DNI');
    expect(document.activeElement).toBe(contenedor.querySelector('h1'));
    expect(piezas.ultimoAnuncio()).toEqual({ texto: 'Primero tu DNI, luego un vídeo.', prioridad: 'normal' });
  });

  it('con el CAN escrito pide acercar el DNI y empieza a leer el chip con ese CAN', async () => {
    const { contenedor, piezas } = montar();

    boton(contenedor, 'Empezar').click();
    expect(titulo(contenedor)).toBe('Escribe el CAN de tu DNI');
    expect(document.activeElement).toBe(contenedor.querySelector('h1'));

    const can = contenedor.querySelector<HTMLInputElement>('input')!;
    expect(can.labels?.[0]?.textContent).toBe('CAN, 6 dígitos');
    expect(can.inputMode).toBe('numeric');
    escribir(can, '123456');
    boton(contenedor, 'Continuar').click();
    await esperar();

    expect(titulo(contenedor)).toBe('Acerca tu DNI al móvil');
    expect(document.activeElement).toBe(contenedor.querySelector('h1'));
    expect(piezas.lecturas.map((l) => l.can)).toEqual(['123456']);
    expect(piezas.ultimoAnuncio().texto).toBe('Apoya el DNI detrás del móvil.');
    expect(piezas.ultimaVibracion()).toEqual([80, 700, 80, 700, 80]);
  });

  it('con el CAN incompleto, «Continuar» está desactivado y al pulsarlo dice por qué', async () => {
    const { contenedor, piezas } = montar();
    boton(contenedor, 'Empezar').click();

    escribir(contenedor.querySelector<HTMLInputElement>('input')!, '1234');
    const continuar = boton(contenedor, 'Continuar');
    expect(continuar.getAttribute('aria-disabled')).toBe('true');
    // El motivo se ve bajo las casillas y TalkBack lo lee al llegar al botón, sin tener que pulsarlo.
    const motivo = document.getElementById(continuar.getAttribute('aria-describedby') ?? '');
    expect(motivo?.textContent).toBe('Faltan 2 dígitos.');
    continuar.click();
    await esperar();

    expect(titulo(contenedor)).toBe('Escribe el CAN de tu DNI');
    expect(piezas.ultimoAnuncio()).toEqual({ texto: 'Faltan dígitos: el CAN tiene 6.', prioridad: 'urgente' });
    expect(piezas.ultimaVibracion()).toEqual([120, 100, 120, 100, 120]);
    expect(piezas.lecturas).toEqual([]);

    escribir(contenedor.querySelector<HTMLInputElement>('input')!, '123456');
    expect(boton(contenedor, 'Continuar').getAttribute('aria-disabled')).toBe('false');
  });

  it('cuando el chip responde pide no mover el DNI, y al leerlo enseña los datos como «DNI verificado»', async () => {
    const { contenedor, piezas } = montar();
    await hastaAcercarElDni(contenedor);
    const lectura = piezas.lecturas[0];

    lectura.avisos.chipDetectado();
    expect(piezas.ultimoAnuncio()).toEqual({ texto: 'Chip encontrado. No lo muevas.', prioridad: 'urgente' });
    expect(piezas.ultimaVibracion()).toEqual([1200]);
    expect(contenedor.querySelector('.hdn-estado')?.textContent).toBe('Chip encontrado. No lo muevas.');
    expect(boton(contenedor, 'Prefiero hacer una foto del DNI').hidden).toBe(true);

    await lectura.responder({ ok: true, datos: LUCIA, firmaComprobada: true });

    expect(titulo(contenedor)).toBe('¿Son correctos tus datos?');
    expect(document.activeElement).toBe(contenedor.querySelector('h1'));
    expect(piezas.ultimoAnuncio().texto).toBe('DNI verificado: Lucía Martín.');
    expect(piezas.ultimaVibracion()).toEqual([350, 150, 350]);
    expect(datosVisibles(contenedor)).toEqual({
      Nombre: 'Lucía',
      'Primer apellido': 'Martín',
      'Segundo apellido': 'Pérez',
      'Número de DNI': '12345678Z',
      'Fecha de nacimiento': '14/03/1990',
      'Válido hasta': '02/07/2031',
    });
    expect(contenedor.querySelector('.hdn-dni-leido')?.textContent).toBe('DNI verificado');
  });

  it('si no se ha podido comprobar la firma del chip, dice «DNI leído» y nunca «verificado»', async () => {
    const { contenedor, piezas } = montar();
    await hastaAcercarElDni(contenedor);

    await piezas.lecturas[0].responder({ ok: true, datos: LUCIA, firmaComprobada: false });

    expect(piezas.ultimoAnuncio().texto).toBe('DNI leído: Lucía Martín.');
    expect(contenedor.querySelector('.hdn-dni-leido')?.textContent).toBe('DNI leído');
    expect(contenedor.textContent).not.toMatch(/verificad/i);
  });

  it('tras confirmar los datos y grabar el vídeo, entrega el resultado al alta', async () => {
    const { contenedor, piezas, sesion } = montar();
    const resultados: unknown[] = [];
    sesion.escuchar('resultado', (r) => resultados.push(r));
    await hastaAcercarElDni(contenedor);
    await piezas.lecturas[0].responder({ ok: true, datos: LUCIA, firmaComprobada: true });

    boton(contenedor, 'Sí, son mis datos').click();
    expect(titulo(contenedor)).toBe('Ahora, un breve vídeo');
    expect(document.activeElement).toBe(contenedor.querySelector('h1'));
    expect(piezas.ultimoAnuncio().texto).toBe('Móvil a la altura de tu cara.');

    boton(contenedor, 'Empezar el vídeo').click();
    expect(piezas.grabaciones).toHaveLength(1);
    expect(piezas.ultimoAnuncio().texto).toBe('Grabando. Mira al móvil.');
    await piezas.grabaciones[0].terminar('video-001');

    expect(titulo(contenedor)).toBe('Hemos recibido tu identificación');
    expect(document.activeElement).toBe(contenedor.querySelector('h1'));
    expect(piezas.ultimoAnuncio().texto).toBe('Listo. El banco revisará tu identidad.');
    expect(piezas.ultimaVibracion()).toEqual([350, 150, 350]);
    expect(resultados).toEqual([]);

    boton(contenedor, 'Continuar').click();
    expect(resultados).toEqual([
      { ruta: 'chip', datos: LUCIA, firmaComprobada: true, referenciaVideo: 'video-001' },
    ]);
  });

  it('quien prefiere la foto del DNI vuelve al proceso actual del alta, sin leer el chip', () => {
    const { contenedor, piezas, sesion } = montar();
    const resultados: unknown[] = [];
    sesion.escuchar('resultado', (r) => resultados.push(r));

    boton(contenedor, 'Prefiero hacer una foto del DNI').click();

    expect(resultados).toEqual([{ ruta: 'foto' }]);
    expect(piezas.lecturas).toEqual([]);
  });

  it('mientras se busca el chip también se puede elegir la foto, y se deja de leer', async () => {
    const { contenedor, piezas, sesion } = montar();
    const resultados: unknown[] = [];
    sesion.escuchar('resultado', (r) => resultados.push(r));
    await hastaAcercarElDni(contenedor);

    boton(contenedor, 'Prefiero hacer una foto del DNI').click();

    expect(resultados).toEqual([{ ruta: 'foto' }]);
    expect(piezas.cancelaciones()).toBe(1);
  });

  it('al cancelar la sesión se deja de leer y nada de lo que llegue después se pinta, se dice ni vibra', async () => {
    const { contenedor, piezas, sesion } = montar();
    await hastaAcercarElDni(contenedor);
    const anunciosAntes = piezas.anuncios.length;
    const vibracionesAntes = piezas.vibraciones.length;

    sesion.cancelar();
    piezas.lecturas[0].avisos.chipDetectado();
    await piezas.lecturas[0].responder({ ok: true, datos: LUCIA, firmaComprobada: true });

    expect(piezas.cancelaciones()).toBe(1);
    expect(contenedor.childElementCount).toBe(0);
    expect(piezas.anuncios).toHaveLength(anunciosAntes);
    expect(piezas.vibraciones).toHaveLength(vibracionesAntes);
  });

  it('un aviso del chip que llega tarde se rechaza con un motivo y la persona no percibe nada', async () => {
    const { contenedor, piezas, sesion } = montar();
    const rechazos: string[] = [];
    sesion.escuchar('rechazo', ({ motivo }) => rechazos.push(motivo));
    await hastaAcercarElDni(contenedor);
    const lectura = piezas.lecturas[0];
    await lectura.responder({ ok: true, datos: LUCIA, firmaComprobada: true });
    const anunciosAntes = piezas.anuncios.length;
    const vibracionesAntes = piezas.vibraciones.length;

    lectura.avisos.chipDetectado();

    expect(rechazos).toEqual(['No hay ninguna lectura del chip en marcha.']);
    expect(titulo(contenedor)).toBe('¿Son correctos tus datos?');
    expect(piezas.anuncios).toHaveLength(anunciosAntes);
    expect(piezas.vibraciones).toHaveLength(vibracionesAntes);
  });

  it('pulsar dos veces «Empezar el vídeo» graba un solo vídeo', async () => {
    const { contenedor, piezas } = montar();
    await hastaAcercarElDni(contenedor);
    await piezas.lecturas[0].responder({ ok: true, datos: LUCIA, firmaComprobada: true });
    boton(contenedor, 'Sí, son mis datos').click();

    const empezar = boton(contenedor, 'Empezar el vídeo');
    empezar.click();
    empezar.click();

    expect(piezas.grabaciones).toHaveLength(1);
  });
});

async function hastaAcercarElDni(contenedor: HTMLElement) {
  boton(contenedor, 'Empezar').click();
  escribir(contenedor.querySelector<HTMLInputElement>('input')!, '123456');
  boton(contenedor, 'Continuar').click();
  await esperar();
}

function datosVisibles(contenedor: HTMLElement): Record<string, string> {
  const pares: Record<string, string> = {};
  contenedor.querySelectorAll('dt').forEach((dt) => {
    pares[dt.textContent!.trim()] = dt.nextElementSibling!.textContent!.trim();
  });
  return pares;
}
