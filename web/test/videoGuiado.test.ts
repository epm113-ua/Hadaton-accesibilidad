// Ticket 12: la vídeo-identificación guiada (ticket 03) dentro del recorrido, como puerto de vídeo-identificación.
import { boton, CARA_BIEN, colocarLaCara, esperar, grabarElVideo, hastaAcercarElDni, LUCIA, montar, relojDelVideo, titulo } from './piezas';

/** Del inicio a «Ahora, un breve vídeo», con el DNI de Lucía leído y confirmado. */
async function hastaElVideo(opciones: Parameters<typeof montar>[0] = {}) {
  const montado = montar(opciones);
  const resultados: unknown[] = [];
  montado.sesion.escuchar('resultado', (r) => resultados.push(r));
  await hastaAcercarElDni(montado.contenedor);
  await montado.piezas.lecturas[0].responder({ ok: true, datos: LUCIA, firmaComprobada: true });
  boton(montado.contenedor, 'Sí, son mis datos').click();
  return { ...montado, resultados };
}

const linea = (contenedor: HTMLElement) => contenedor.querySelector('.hdn-estado')?.textContent;

describe('Vídeo-identificación guiada en el recorrido', () => {
  it('con la cara bien colocada un segundo graba sola; al terminar cierra la cámara y entrega el vídeo', async () => {
    const { contenedor, piezas, resultados } = await hastaElVideo();

    boton(contenedor, 'Empezar el vídeo').click();
    expect(piezas.ultimoAnuncio().texto).toBe('Abro la cámara. Si el móvil te pide permiso, acéptalo.');
    await colocarLaCara(piezas);

    expect(piezas.video.abierta).toBe(true);
    expect(piezas.grabaciones).toHaveLength(1);
    expect(piezas.ultimoAnuncio().texto).toBe('Grabando. Son 5 segundos.');
    expect(titulo(contenedor)).toBe('Ahora, un breve vídeo');

    const antes = { anuncios: piezas.anuncios.length, vibraciones: piezas.vibraciones.length };
    await piezas.grabaciones[0].terminar('video-1');
    expect(piezas.video.abierta).toBe(false);
    expect(titulo(contenedor)).toBe('Hemos recibido tu identificación');
    // El final se dice y se vibra una sola vez: no se pisan dos avisos.
    expect(piezas.anuncios.slice(antes.anuncios).map((a) => a.texto)).toEqual(['Listo. El banco revisará tu identidad.']);
    expect(piezas.vibraciones.slice(antes.vibraciones)).toEqual([[350, 150, 350]]);
    boton(contenedor, 'Continuar').click();
    expect(resultados).toMatchObject([{ ruta: 'chip', referenciaVideo: 'video-1' }]);
  });

  it('antes de pulsar «Empezar el vídeo», la pantalla ya avisa de que el móvil pedirá permiso para la cámara', async () => {
    const { contenedor, piezas } = await hastaElVideo();

    expect(contenedor.textContent).toContain('Si el móvil te pide permiso para usar la cámara, acéptalo.');
    expect(piezas.video.aperturas).toBe(0);
  });

  it('si no consigue colocarse, la ayuda crece y al final ofrece «Hablar con una persona», que apaga la cámara', async () => {
    const { contenedor, piezas, sesion } = await hastaElVideo();
    const peticiones: unknown[] = [];
    sesion.escuchar('ayudaHumana', (e) => peticiones.push(e));
    relojDelVideo();
    boton(contenedor, 'Empezar el vídeo').click();
    await esperar();
    for (let i = 0; i < 4; i++) {
      piezas.video.verCara(null);
      vi.advanceTimersByTime(15_000);
    }
    piezas.video.verCara(null);

    expect(piezas.ultimoAnuncio().texto).toBe('Si quieres, te ayuda una persona: pulsa «Hablar con una persona».');
    boton(contenedor, 'Hablar con una persona').click();

    expect(titulo(contenedor)).toBe('Te pasamos con una persona');
    expect(peticiones).toEqual([{ desde: 'video' }]);
    expect(piezas.video.abierta).toBe(false);
  });

  it('guía la cara con voz y vibración, y lo que dice también se ve en la línea de estado', async () => {
    const { contenedor, piezas } = await hastaElVideo();
    boton(contenedor, 'Empezar el vídeo').click();
    expect(linea(contenedor)).toBe('Abro la cámara. Si el móvil te pide permiso, acéptalo.');
    await esperar(); // la cámara termina de abrirse

    piezas.video.verCara({ ...CARA_BIEN, y: 0.2 });

    expect(piezas.ultimoAnuncio().texto).toBe('Sube un poco el móvil.');
    expect(linea(contenedor)).toBe('Sube un poco el móvil.');
    expect(piezas.ultimaVibracion()).toEqual([100]);
  });

  it.each([
    ['sinPermiso', 'No se puede usar la cámara. Es necesario que le des permiso en los ajustes para hacer el vídeo.'],
    ['error', 'No se ha podido abrir la cámara. Es necesario que vuelvas a pulsar «Empezar el vídeo».'],
  ] as const)('si la cámara no se abre (%s), lo dice como un error del alta y se puede volver a intentar', async (motivo, aviso) => {
    const { contenedor, piezas } = await hastaElVideo();
    piezas.video.proximaApertura = motivo;

    boton(contenedor, 'Empezar el vídeo').click();
    await esperar();

    expect(titulo(contenedor)).toBe('Ahora, un breve vídeo');
    expect(piezas.ultimoAnuncio()).toEqual({ texto: aviso, prioridad: 'urgente' });
    expect(piezas.ultimaVibracion()).toEqual([120, 100, 120, 100, 120]);
    expect(linea(contenedor)).toBe(aviso);
    expect(contenedor.querySelector('.hdn-estado--error')).not.toBeNull();
    const empezar = boton(contenedor, 'Empezar el vídeo');
    expect(empezar.getAttribute('aria-disabled')).toBe('false');

    piezas.video.proximaApertura = 'ok';
    empezar.click();
    await colocarLaCara(piezas);
    expect(piezas.grabaciones).toHaveLength(1);
  });

  it('si abrir la vídeo-identificación lanza una excepción, se trata como un error de la cámara', async () => {
    const { contenedor, piezas } = await hastaElVideo();
    piezas.video.proximaApertura = 'excepcion';

    boton(contenedor, 'Empezar el vídeo').click();
    await esperar();

    expect(piezas.ultimoAnuncio().texto).toBe('No se ha podido abrir la cámara. Es necesario que vuelvas a pulsar «Empezar el vídeo».');
    expect(boton(contenedor, 'Empezar el vídeo').getAttribute('aria-disabled')).toBe('false');
  });

  it('si la persona se mueve durante el vídeo, lo dice y lo repite: solo vale con la cara bien colocada al terminar', async () => {
    const { contenedor, piezas } = await hastaElVideo();
    boton(contenedor, 'Empezar el vídeo').click();
    await colocarLaCara(piezas);

    piezas.video.verCara(null);
    await piezas.grabaciones[0].terminar('video-movido');

    expect(titulo(contenedor)).toBe('Ahora, un breve vídeo');
    expect(piezas.ultimoAnuncio().texto).toBe('Te has movido durante el vídeo. Vamos a repetirlo.');
    vi.advanceTimersByTime(2000);
    await colocarLaCara(piezas);
    await piezas.grabaciones[1].terminar('video-bueno');
    expect(titulo(contenedor)).toBe('Hemos recibido tu identificación');
  });

  it.each(['pedirAyudaHumana', 'pausar'] as const)(
    'con %s durante el vídeo se apaga la cámara; al volver se empieza otra vez y el vídeo interrumpido no cuenta',
    async (irse) => {
      const { contenedor, piezas, sesion, resultados } = await hastaElVideo();
      boton(contenedor, 'Empezar el vídeo').click();
      await colocarLaCara(piezas);

      sesion[irse]();
      expect(piezas.video.abierta).toBe(false);
      await piezas.grabaciones[0].terminar('video-interrumpido');
      if (irse === 'pausar') sesion.retomar();
      else boton(contenedor, 'Volver a donde estaba').click();

      expect(titulo(contenedor)).toBe('Ahora, un breve vídeo');
      expect(piezas.video.abierta).toBe(false);
      vi.advanceTimersByTime(2000);
      await grabarElVideo(contenedor, piezas, 'video-bueno');
      boton(contenedor, 'Continuar').click();
      expect(resultados).toMatchObject([{ referenciaVideo: 'video-bueno' }]);
      expect(piezas.video.aperturas).toBe(2);
    },
  );

  it('una cámara que termina de abrirse cuando la persona ya se ha ido se apaga sin decir nada', async () => {
    const { contenedor, piezas, sesion } = await hastaElVideo();
    piezas.video.proximaApertura = 'pendiente';
    boton(contenedor, 'Empezar el vídeo').click();
    sesion.pausar();
    const anunciosAntes = piezas.anuncios.length;

    piezas.video.completarApertura();
    await esperar();
    piezas.video.verCara(CARA_BIEN);

    expect(piezas.video.abierta).toBe(false);
    expect(piezas.anuncios).toHaveLength(anunciosAntes);
    expect(titulo(contenedor)).toBe('Lo dejamos aquí');
  });

  it('al cancelar la sesión se apaga la cámara', async () => {
    const { contenedor, piezas, sesion } = await hastaElVideo();
    boton(contenedor, 'Empezar el vídeo').click();
    await esperar();

    sesion.cancelar();

    expect(piezas.video.abierta).toBe(false);
  });
});
