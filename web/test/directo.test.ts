// Ticket 12: lo que necesita el directo. El CAN ya guardado en el móvil y los datos del DNI tapados en la proyección.
import { boton, grabarElVideo, hastaAcercarElDni, LUCIA, montar, titulo } from './piezas';

describe('CAN guardado en el móvil de la demo', () => {
  it('«Empezar» lleva directo a «Acerca tu DNI al móvil» y lee el chip con ese CAN', () => {
    const { contenedor, piezas } = montar({ canGuardado: '654321' });

    boton(contenedor, 'Empezar').click();

    expect(titulo(contenedor)).toBe('Acerca tu DNI al móvil');
    expect(piezas.ultimoAnuncio().texto).toBe('Usamos el CAN guardado en este móvil. Apoya el DNI detrás del móvil.');
    expect(piezas.lecturas.map((l) => l.can)).toEqual(['654321']);
  });

  it('si el chip no acepta el CAN guardado, pide escribirlo como cualquier CAN equivocado', async () => {
    const { contenedor, piezas } = montar({ canGuardado: '654321' });
    boton(contenedor, 'Empezar').click();

    await piezas.lecturas[0].responder({ ok: false, motivo: 'canIncorrecto' });

    expect(titulo(contenedor)).toBe('Escribe el CAN de tu DNI');
    expect(contenedor.querySelector('.hdn-error-campo')?.textContent).toMatch(/^Ese CAN no abre el chip/);
    expect(contenedor.querySelector<HTMLInputElement>('#hdn-can')?.value).toBe('');
  });

  it('con el NFC apagado, primero pide activarlo y luego busca el chip con el CAN guardado', () => {
    const { contenedor, piezas } = montar({ canGuardado: '654321' });
    piezas.ponerNfc('apagado');
    boton(contenedor, 'Empezar').click();
    expect(titulo(contenedor)).toBe('Activa el NFC de tu móvil');

    piezas.ponerNfc('activado');
    boton(contenedor, 'Ya lo he activado').click();

    expect(titulo(contenedor)).toBe('Acerca tu DNI al móvil');
    expect(piezas.lecturas.map((l) => l.can)).toEqual(['654321']);
  });

  it('un CAN guardado que no tiene 6 dígitos no se usa: se pide escribirlo', () => {
    const { contenedor } = montar({ canGuardado: '1234' });

    boton(contenedor, 'Empezar').click();

    expect(titulo(contenedor)).toBe('Escribe el CAN de tu DNI');
  });
});

describe('Datos tapados para proyectar la demo', () => {
  it('en «¿Son correctos tus datos?» se tapan el número y las fechas; nombre y apellidos se ven y el alta recibe todo', async () => {
    const { contenedor, piezas, sesion } = montar({ taparDatos: true });
    const resultados: unknown[] = [];
    sesion.escuchar('resultado', (r) => resultados.push(r));
    await hastaAcercarElDni(contenedor);

    await piezas.lecturas[0].responder({ ok: true, datos: LUCIA, firmaComprobada: true });

    expect(datosVisibles(contenedor)).toEqual({
      Nombre: 'Lucía',
      'Primer apellido': 'Martín',
      'Segundo apellido': 'Pérez',
      'Número de DNI': 'Oculto en la demo',
      'Fecha de nacimiento': 'Oculta en la demo',
      'Válido hasta': 'Oculta en la demo',
    });
    expect(contenedor.textContent).not.toMatch(/12345678Z|14\/03\/1990|02\/07\/2031/);
    expect(piezas.anuncios.map((a) => a.texto).join(' ')).not.toMatch(/12345678Z/);

    boton(contenedor, 'Sí, son mis datos').click();
    await grabarElVideo(contenedor, piezas);
    boton(contenedor, 'Continuar').click();
    expect(resultados).toMatchObject([{ datos: LUCIA }]);
  });

  it('sin taparDatos se ven todos los datos', async () => {
    const { contenedor, piezas } = montar();
    await hastaAcercarElDni(contenedor);

    await piezas.lecturas[0].responder({ ok: true, datos: LUCIA, firmaComprobada: true });

    expect(datosVisibles(contenedor)).toMatchObject({ 'Número de DNI': '12345678Z', 'Fecha de nacimiento': '14/03/1990' });
  });
});

function datosVisibles(contenedor: HTMLElement): Record<string, string> {
  const pares: Record<string, string> = {};
  contenedor.querySelectorAll('dt').forEach((dt) => {
    pares[dt.textContent!.trim()] = dt.nextElementSibling!.textContent!.trim();
  });
  return pares;
}
