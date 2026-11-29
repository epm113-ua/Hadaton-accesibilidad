// Ticket 12: el recorrido entero con todas las piezas unidas, como lo hará la persona en el móvil de la demo.
import { boton, CARA_BIEN, colocarLaCara, esperar, LUCIA, montar, PASO2_LUCIA, relojDelVideo, titulo, trasLaVibracionDeError } from './piezas';
import { ANVERSO, REVERSO } from './dniVisto';


describe('Recorrido completo', () => {
  it('sin saber el CAN: cámara → chip (con un DNI separado a mitad) → datos → vídeo guiado → resultado para el alta', async () => {
    const { contenedor, piezas, sesion } = montar({ datosPaso2: PASO2_LUCIA });
    const resultados: unknown[] = [];
    const pantallas: string[] = [];
    const anotar = () => {
      if (pantallas[pantallas.length - 1] !== titulo(contenedor)) pantallas.push(titulo(contenedor));
    };
    sesion.escuchar('resultado', (r) => resultados.push(r));
    anotar();

    // CAN leído con la cámara (ticket 08): primero ve el reverso y luego el anverso, dos veces igual.
    boton(contenedor, 'Empezar').click();
    anotar();
    boton(contenedor, 'No sé mi CAN').click();
    anotar();
    boton(contenedor, 'Abrir la cámara').click();
    piezas.camara.ver(REVERSO);
    piezas.camara.ver(ANVERSO);
    piezas.camara.ver(ANVERSO);
    anotar();
    expect(piezas.ultimoAnuncio().texto).toBe('Tu código CAN es el siguiente: 1, 2, 3, 4, 5, 6.');

    // Lectura del chip (ticket 07): el DNI se separa una vez y se vuelve a buscar sin cambiar de pantalla.
    boton(contenedor, 'Continuar').click();
    await esperar();
    anotar();
    piezas.lecturas[0].avisos.chipDetectado();
    await piezas.lecturas[0].responder({ ok: false, motivo: 'dniSeparado' });
    expect(piezas.ultimoAnuncio().texto).toBe('Se ha separado el DNI. Vuelve a apoyarlo detrás del móvil.');
    await trasLaVibracionDeError();
    piezas.lecturas[1].avisos.chipDetectado();
    piezas.lecturas[1].avisos.leyendo?.();
    await piezas.lecturas[1].responder({ ok: true, datos: LUCIA, firmaComprobada: true });
    anotar();

    // Datos del chip frente al paso 2 (ticket 09): todo coincide.
    expect(piezas.ultimoAnuncio().texto).toBe('DNI verificado: Lucía Martín.');
    expect(contenedor.querySelector('.hdn-nota-error')).toBeNull();
    boton(contenedor, 'Sí, son mis datos').click();
    anotar();

    // Vídeo guiado (ticket 03): la cara empieza lejos y el guiado la lleva a su sitio.
    relojDelVideo();
    boton(contenedor, 'Empezar el vídeo').click();
    await esperar();
    piezas.video.verCara({ ...CARA_BIEN, ancho: 0.15 });
    expect(piezas.ultimoAnuncio().texto).toBe('Acerca el móvil a tu cara.');
    vi.advanceTimersByTime(2000);
    await colocarLaCara(piezas);
    await piezas.grabaciones[0].terminar('video-1');
    anotar();

    boton(contenedor, 'Continuar').click();
    expect(pantallas).toEqual([
      'Vamos a leer el chip de tu DNI',
      'Escribe el CAN de tu DNI',
      'Leemos tu CAN con la cámara',
      'Escribe el CAN de tu DNI',
      'Acerca tu DNI al móvil',
      '¿Son correctos tus datos?',
      'Ahora, un breve vídeo',
      'Hemos recibido tu identificación',
    ]);
    expect(resultados).toEqual([
      {
        ruta: 'chip',
        datos: LUCIA,
        firmaComprobada: true,
        referenciaVideo: 'video-1',
        coincidencias: { nombre: true, primerApellido: true, segundoApellido: true, fechaNacimiento: true, nacionalidad: true },
      },
    ]);
    expect(piezas.camara.abierta).toBe(false);
    expect(piezas.video.abierta).toBe(false);
  });

  it('el directo: CAN guardado y datos tapados, de «Empezar» al resultado en cuatro pantallas', async () => {
    const { contenedor, piezas, sesion } = montar({ canGuardado: '123456', taparDatos: true });
    const resultados: unknown[] = [];
    sesion.escuchar('resultado', (r) => resultados.push(r));

    boton(contenedor, 'Empezar').click();
    expect(titulo(contenedor)).toBe('Acerca tu DNI al móvil');
    await esperar();
    piezas.lecturas[0].avisos.chipDetectado();
    await piezas.lecturas[0].responder({ ok: true, datos: LUCIA, firmaComprobada: true });
    expect(contenedor.textContent).not.toContain(LUCIA.numeroDni);
    boton(contenedor, 'Sí, son mis datos').click();
    boton(contenedor, 'Empezar el vídeo').click();
    await colocarLaCara(piezas);
    await piezas.grabaciones[0].terminar('video-1');
    boton(contenedor, 'Continuar').click();

    expect(resultados).toMatchObject([{ ruta: 'chip', datos: LUCIA, referenciaVideo: 'video-1' }]);
  });
});
