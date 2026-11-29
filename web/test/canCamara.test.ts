// Ticket 08: «No sé mi CAN» → «Leemos tu CAN con la cámara» → casillas rellenas y CAN dictado dígito a dígito.
import { boton, esperar, escribir, montar, titulo } from './piezas';
import { ANVERSO, cambiarCan, REVERSO } from './dniVisto';

type Montado = ReturnType<typeof montar>;

function hastaLaCamara({ contenedor }: Montado) {
  boton(contenedor, 'Empezar').click();
  boton(contenedor, 'No sé mi CAN').click();
  boton(contenedor, 'Abrir la cámara').click();
}

async function continuarYRechazar({ contenedor, piezas }: Montado) {
  boton(contenedor, 'Continuar').click();
  await esperar();
  await piezas.lecturas[piezas.lecturas.length - 1].responder({ ok: false, motivo: 'canIncorrecto' });
}

describe('CAN leído con la cámara', () => {
  it('«No sé mi CAN» lleva a «Leemos tu CAN con la cámara», que abre la cámara al pulsar', () => {
    const { contenedor, piezas } = montar();
    boton(contenedor, 'Empezar').click();

    boton(contenedor, 'No sé mi CAN').click();
    expect(titulo(contenedor)).toBe('Leemos tu CAN con la cámara');
    expect(document.activeElement).toBe(contenedor.querySelector('h1'));
    expect(piezas.camara.abierta).toBe(false);

    boton(contenedor, 'Abrir la cámara').click();
    expect(piezas.camara.abierta).toBe(true);
  });

  it('al leerlo dos veces igual, vuelve con las casillas rellenas y lo dicta dígito a dígito; la persona puede corregirlo', async () => {
    const montado = montar();
    const { contenedor, piezas } = montado;
    hastaLaCamara(montado);

    piezas.camara.ver(ANVERSO);
    expect(titulo(contenedor)).toBe('Leemos tu CAN con la cámara');
    piezas.camara.ver(ANVERSO);

    expect(titulo(contenedor)).toBe('Escribe el CAN de tu DNI');
    expect(piezas.camara.abierta).toBe(false);
    expect(contenedor.querySelector('input')?.value).toBe('123456');
    expect(piezas.ultimoAnuncio().texto).toBe('Tu código CAN es el siguiente: 1, 2, 3, 4, 5, 6.');
    expect(piezas.ultimaVibracion()).toEqual([350, 150, 350]);

    escribir(contenedor.querySelector<HTMLInputElement>('input')!, '123457');
    boton(contenedor, 'Continuar').click();
    await esperar();
    expect(piezas.lecturas.map((l) => l.can)).toEqual(['123457']);
  });

  it('si dos imágenes seguidas dan números distintos, aún no acepta ninguno', () => {
    const montado = montar();
    hastaLaCamara(montado);

    montado.piezas.camara.ver(ANVERSO);
    montado.piezas.camara.ver(cambiarCan(ANVERSO, '123458'));

    expect(titulo(montado.contenedor)).toBe('Leemos tu CAN con la cámara');
  });

  it('guía por voz y vibración, avisando solo cuando cambia la indicación y como mucho cada 2 segundos', () => {
    vi.useFakeTimers();
    try {
      const montado = montar();
      const { piezas } = montado;
      hastaLaCamara(montado);
      const antes = piezas.anuncios.length;

      piezas.camara.ver([]);
      expect(piezas.anuncios).toHaveLength(antes); // aún se está diciendo «Abro la cámara…»
      vi.advanceTimersByTime(2000);
      piezas.camara.ver([]);
      expect(piezas.ultimoAnuncio().texto).toBe('No veo el DNI. Ponlo en la mesa, con la foto hacia arriba, y el móvil encima.');
      expect(piezas.ultimaVibracion()).toEqual([80, 700, 80, 700, 80]);
      piezas.camara.ver([]);
      piezas.camara.ver(REVERSO);
      expect(piezas.anuncios).toHaveLength(antes + 1);

      vi.advanceTimersByTime(2000);
      piezas.camara.ver(REVERSO);
      expect(piezas.ultimoAnuncio().texto).toBe('Esa es la parte de atrás. Dale la vuelta al DNI.');

      vi.advanceTimersByTime(2000);
      piezas.camara.ver(ANVERSO);
      expect(piezas.ultimoAnuncio().texto).toBe('Así está bien. No muevas el móvil.');
      expect(montado.contenedor.querySelector('.hdn-estado')?.textContent).toBe('Así está bien. No muevas el móvil.'); // también se ve
      expect(piezas.ultimaVibracion()).toEqual([60, 110, 60, 110, 60, 110, 60]); // «cerca»
    } finally {
      vi.useRealTimers();
    }
  });

  it('si no lo consigue, la ayuda sube dos niveles (sin límite de tiempo), y acercarse a «Así está bien» cuenta como avance', () => {
    vi.useFakeTimers();
    try {
      const montado = montar();
      const { piezas } = montado;
      hastaLaCamara(montado);
      const textos = () => piezas.anuncios.map((a) => a.texto);
      const AYUDA_1 = 'Prueba con más luz y con el DNI sobre una mesa lisa. El móvil, a un palmo del DNI.';
      const AYUDA_2 = 'Si no lo consigues, alguien puede leerte los 6 números, o puedes hablar con una persona.';

      vi.advanceTimersByTime(2000);
      piezas.camara.ver([]);
      vi.advanceTimersByTime(10_000);
      piezas.camara.ver(REVERSO); // avance: ya ve el DNI
      vi.advanceTimersByTime(10_000);
      piezas.camara.ver(REVERSO);
      expect(textos()).not.toContain(AYUDA_1);

      vi.advanceTimersByTime(5_000);
      piezas.camara.ver(REVERSO);
      expect(piezas.ultimoAnuncio().texto).toBe(AYUDA_1);
      vi.advanceTimersByTime(15_000);
      piezas.camara.ver(REVERSO);
      expect(piezas.ultimoAnuncio().texto).toBe(AYUDA_2);
      vi.advanceTimersByTime(10 * 60_000);
      piezas.camara.ver(REVERSO);
      expect(textos().filter((t) => t === AYUDA_2)).toHaveLength(1);
      expect(piezas.camara.abierta).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });

  it('una cámara que falla nada más abrirse vuelve a escribir el CAN', () => {
    const montado = montar();
    const { contenedor, piezas } = montado;
    const abrir = montado.piezas.puertos.camaraCan.abrir;
    piezas.puertos.camaraCan.abrir = (alVer, alFallar) => {
      const cerrar = abrir(alVer, alFallar);
      alFallar('error');
      return cerrar;
    };
    hastaLaCamara(montado);

    expect(titulo(contenedor)).toBe('Escribe el CAN de tu DNI');
    expect(piezas.camara.abierta).toBe(false);
  });

  it('sin permiso para la cámara, vuelve a «Escribe el CAN de tu DNI» y dice qué hacer', () => {
    const montado = montar();
    const { contenedor, piezas } = montado;
    hastaLaCamara(montado);

    piezas.camara.fallar('sinPermiso');

    const aviso = 'No se puede usar la cámara. Es necesario que le des permiso en los ajustes, o que escribas el CAN.';
    expect(titulo(contenedor)).toBe('Escribe el CAN de tu DNI');
    expect(piezas.ultimoAnuncio()).toEqual({ texto: aviso, prioridad: 'urgente' });
    expect(contenedor.querySelector('.hdn-error-campo')?.textContent).toBe(aviso);
  });

  it('«Prefiero escribirlo» cierra la cámara y vuelve a escribir el CAN', () => {
    const montado = montar();
    hastaLaCamara(montado);

    boton(montado.contenedor, 'Prefiero escribirlo').click();

    expect(titulo(montado.contenedor)).toBe('Escribe el CAN de tu DNI');
    expect(montado.piezas.camara.abierta).toBe(false);
  });

  it('pedir Ayuda humana cierra la cámara; al volver se está otra vez en «Leemos tu CAN con la cámara»', () => {
    const montado = montar();
    const { contenedor, piezas, sesion } = montado;
    hastaLaCamara(montado);

    sesion.pedirAyudaHumana();
    expect(piezas.camara.abierta).toBe(false);
    boton(contenedor, 'Volver a donde estaba').click();

    expect(titulo(contenedor)).toBe('Leemos tu CAN con la cámara');
    expect(piezas.ultimoAnuncio().texto).toBe('Seguimos donde lo dejaste: pulsa «Abrir la cámara» para leer el CAN.');
  });
});

describe('El CAN leído por la cámara no se pierde', () => {
  it('aunque el NFC esté apagado, al volver de la cámara se dicta y queda en las casillas', () => {
    const montado = montar();
    const { contenedor, piezas } = montado;
    hastaLaCamara(montado);
    piezas.ponerNfc('apagado');

    piezas.camara.ver(ANVERSO);
    piezas.camara.ver(ANVERSO);

    expect(titulo(contenedor)).toBe('Escribe el CAN de tu DNI');
    expect(piezas.ultimoAnuncio().texto).toBe('Tu código CAN es el siguiente: 1, 2, 3, 4, 5, 6.');
    expect(contenedor.querySelector('input')?.value).toBe('123456');
  });
});

describe('Dos CAN que no abren el chip', () => {
  it('si los escribió la persona, se le propone leerlo con la cámara', async () => {
    const montado = montar();
    const { contenedor, piezas } = montado;
    boton(contenedor, 'Empezar').click();
    escribir(contenedor.querySelector<HTMLInputElement>('input')!, '111111');
    await continuarYRechazar(montado);
    expect(piezas.ultimoAnuncio().texto).toMatch(/^Ese CAN no abre el chip/);

    escribir(contenedor.querySelector<HTMLInputElement>('input')!, '222222');
    await continuarYRechazar(montado);

    const aviso = 'Ese CAN tampoco abre el chip. Es necesario que pruebes a leerlo con la cámara: pulsa «No sé mi CAN».';
    expect(piezas.ultimoAnuncio().texto).toBe(aviso);
    expect(contenedor.querySelector('.hdn-error-campo')?.textContent).toBe(aviso);
  });

  it('si usó la cámara y luego corrigió un dígito, también se le propone escribirlo o volver a leerlo', async () => {
    const montado = montar();
    const { contenedor, piezas } = montado;
    hastaLaCamara(montado);
    piezas.camara.ver(ANVERSO);
    piezas.camara.ver(ANVERSO);
    await continuarYRechazar(montado);
    escribir(contenedor.querySelector<HTMLInputElement>('input')!, '123457');
    await continuarYRechazar(montado);

    expect(piezas.ultimoAnuncio().texto).toMatch(/escríbelo tú, o vuelve a leerlo con la cámara/);
  });

  it('si los leyó la cámara, se le propone escribirlo o volver a leerlo', async () => {
    const montado = montar();
    const { contenedor, piezas } = montado;
    for (const vez of [1, 2]) {
      if (vez === 1) hastaLaCamara(montado);
      else {
        boton(contenedor, 'No sé mi CAN').click();
        boton(contenedor, 'Abrir la cámara').click();
      }
      piezas.camara.ver(ANVERSO);
      piezas.camara.ver(ANVERSO);
      await continuarYRechazar(montado);
    }

    expect(piezas.ultimoAnuncio().texto).toBe(
      'Ese CAN tampoco abre el chip. Es necesario que lo revises: escríbelo tú, o vuelve a leerlo con la cámara y más luz.',
    );
  });
});
