// Ticket 09: los datos del chip frente a lo que la persona escribió en el paso 2, y «No son mis datos».
import { boton, esperar, escribir, hastaAcercarElDni, LUCIA, montar, titulo } from './piezas';

const PASO2 = { nombre: 'Lucía', primerApellido: 'Martín', segundoApellido: 'Pérez', fechaNacimiento: '1990-03-14', nacionalidad: 'ESP' };
/** Así llegan del chip: la MRZ va en mayúsculas y sin tildes (el lector solo cambia las mayúsculas). */
const DEL_CHIP = { ...LUCIA, nombre: 'Lucia', primerApellido: 'Martin', segundoApellido: 'Perez' };

async function hastaConfirmar(paso2: typeof PASO2 | undefined, datos = DEL_CHIP) {
  const montado = montar({ datosPaso2: paso2 });
  const resultados: unknown[] = [];
  montado.sesion.escuchar('resultado', (r) => resultados.push(r));
  await hastaAcercarElDni(montado.contenedor);
  await montado.piezas.lecturas[0].responder({ ok: true, datos, firmaComprobada: true });
  return { ...montado, resultados };
}

async function terminar(contenedor: HTMLElement, piezas: ReturnType<typeof montar>['piezas']) {
  boton(contenedor, 'Sí, son mis datos').click();
  boton(contenedor, 'Empezar el vídeo').click();
  await piezas.grabaciones[0].terminar('video-1');
  boton(contenedor, 'Continuar').click();
}

describe('Datos del chip frente al paso 2', () => {
  it('si todo coincide (sin contar mayúsculas ni tildes), no avisa de nada y el resultado lo dice', async () => {
    const { contenedor, piezas, resultados } = await hastaConfirmar(PASO2);

    expect(titulo(contenedor)).toBe('¿Son correctos tus datos?');
    expect(contenedor.querySelector('.hdn-nota-error')).toBeNull();
    expect(piezas.ultimoAnuncio().texto).toBe('DNI verificado: Lucia Martin.');

    await terminar(contenedor, piezas);
    expect(resultados).toEqual([
      {
        ruta: 'chip',
        datos: DEL_CHIP,
        firmaComprobada: true,
        referenciaVideo: 'video-1',
        coincidencias: { nombre: true, primerApellido: true, segundoApellido: true, fechaNacimiento: true, nacionalidad: true },
      },
    ]);
  });

  it('si algo no coincide, se ve y se anuncia: «No coincide con lo que escribiste: Segundo apellido»', async () => {
    const { contenedor, piezas, resultados } = await hastaConfirmar({ ...PASO2, segundoApellido: 'Gómez' });

    const nota =
      'No coincide con lo que escribiste: Segundo apellido. Es necesario que lo revises: si este DNI no es el tuyo, pulsa «No son mis datos».';
    expect(contenedor.querySelector('.hdn-nota-error')?.textContent).toBe(nota);
    expect(piezas.ultimoAnuncio()).toEqual({ texto: `DNI verificado: Lucia Martin. ${nota}`, prioridad: 'urgente' });
    expect(piezas.ultimaVibracion()).toEqual([120, 100, 120, 100, 120]);

    await terminar(contenedor, piezas);
    expect(resultados).toMatchObject([{ coincidencias: { segundoApellido: false, nombre: true } }]);
  });

  it('con varios campos distintos los nombra todos', async () => {
    const { contenedor } = await hastaConfirmar({ ...PASO2, nombre: 'Lucas', fechaNacimiento: '1991-03-14', nacionalidad: 'PRT' });

    expect(contenedor.querySelector('.hdn-nota-error')?.textContent).toMatch(
      /^No coincide con lo que escribiste: Nombre, fecha de nacimiento y nacionalidad\. /,
    );
  });

  it('sin los datos del paso 2 no compara, y el resultado lo dice', async () => {
    const { contenedor, piezas, resultados } = await hastaConfirmar(undefined);

    expect(contenedor.querySelector('.hdn-nota-error')).toBeNull();
    await terminar(contenedor, piezas);
    expect(resultados).toMatchObject([{ ruta: 'chip', coincidencias: null }]);
  });
});

describe('«No son mis datos»', () => {
  it('lleva a cambiar de DNI: olvida el CAN y el DNI leído, y pide el CAN del correcto', async () => {
    const { contenedor, piezas } = await hastaConfirmar(PASO2);

    boton(contenedor, 'No son mis datos').click();

    expect(titulo(contenedor)).toBe('Escribe el CAN de tu DNI');
    expect(document.activeElement).toBe(contenedor.querySelector('h1'));
    expect(piezas.ultimoAnuncio().texto).toBe('Coge el DNI correcto y escribe su CAN.');
    expect(contenedor.querySelector('input')?.value).toBe('');

    escribir(contenedor.querySelector<HTMLInputElement>('input')!, '654321');
    boton(contenedor, 'Continuar').click();
    await esperar();
    expect(piezas.lecturas.map((l) => l.can)).toEqual(['123456', '654321']);
  });
});
