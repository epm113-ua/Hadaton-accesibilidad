import { guiarCara } from '../src/index';
import { montarGuiado } from './camaraSimulada';
import { CARA_BIEN } from './piezas';

const textos = (anuncios: { texto: string }[]) => anuncios.map((a) => a.texto);

describe('Guiado de la cara con voz y vibración', () => {
  it('si la cámara no ve ninguna cara, dice cómo ponerse y vibra «buscando»', () => {
    const { piezas, camara, opciones } = montarGuiado();
    guiarCara(opciones);

    camara.fotograma(null);

    expect(textos(piezas.anuncios)).toEqual(['No veo tu cara. Pon el móvil frente a tus ojos.']);
    expect(piezas.vibraciones).toEqual([[80, 700, 80, 700, 80]]);
  });

  // La cámara frontal mira a la persona: lo que para ella es su derecha sale a la izquierda de la imagen.
  it.each([
    [{ x: 0.25, y: 0.5, ancho: 0.42 }, 'Mueve el móvil a tu derecha.'],
    [{ x: 0.75, y: 0.5, ancho: 0.42 }, 'Mueve el móvil a tu izquierda.'],
    [{ x: 0.5, y: 0.2, ancho: 0.42 }, 'Sube un poco el móvil.'],
    [{ x: 0.5, y: 0.8, ancho: 0.42 }, 'Baja un poco el móvil.'],
    [{ x: 0.5, y: 0.5, ancho: 0.15 }, 'Acerca el móvil a tu cara.'],
    [{ x: 0.5, y: 0.5, ancho: 0.8 }, 'Aleja un poco el móvil.'],
  ])('con la cara en %o dice «%s»', (cara, aviso) => {
    const { piezas, camara, opciones } = montarGuiado();
    guiarCara(opciones);

    camara.fotograma(cara);

    expect(textos(piezas.anuncios)).toEqual([aviso]);
  });

  it('primero corrige el lado, luego la altura y por último la distancia', () => {
    const { piezas, camara, opciones } = montarGuiado();
    guiarCara(opciones);

    camara.fotograma({ x: 0.2, y: 0.2, ancho: 0.1 });

    expect(textos(piezas.anuncios)).toEqual(['Mueve el móvil a tu derecha.']);
  });

  it('solo avisa cuando la indicación cambia, y nunca más de una vez cada 2 segundos', () => {
    const { piezas, camara, opciones } = montarGuiado();
    guiarCara(opciones);

    camara.fotograma({ x: 0.25, y: 0.5, ancho: 0.42 }); // derecha
    camara.fotograma({ x: 0.75, y: 0.5, ancho: 0.42 }, 500); // cambia antes de 2 s: espera
    expect(piezas.anuncios).toHaveLength(1);
    camara.fotograma({ x: 0.75, y: 0.5, ancho: 0.42 }, 1500); // ya han pasado 2 s
    camara.fotograma({ x: 0.75, y: 0.5, ancho: 0.42 }, 3000); // la misma indicación: no se repite

    expect(textos(piezas.anuncios)).toEqual(['Mueve el móvil a tu derecha.', 'Mueve el móvil a tu izquierda.']);
  });

  it('casi bien vibra «cerca»; bien dice «No te muevas» y vibra «quieto»', () => {
    const { piezas, camara, opciones } = montarGuiado();
    guiarCara(opciones);

    camara.fotograma({ x: 0.62, y: 0.5, ancho: 0.42 });
    expect(piezas.ultimaVibracion()).toEqual([60, 110, 60, 110, 60, 110, 60]);

    camara.fotograma(CARA_BIEN, 2000);
    expect(piezas.ultimoAnuncio()).toEqual({ texto: 'No te muevas.', prioridad: 'urgente' });
    expect(piezas.ultimaVibracion()).toEqual([1200]);
  });

  it('con la cara bien un segundo graba sola 5 segundos, lo anuncia y al terminar dice «Listo»', async () => {
    const { piezas, camara, opciones } = montarGuiado();
    const guiado = guiarCara(opciones);
    const resultados: unknown[] = [];
    guiado.escuchar('resultado', (r) => resultados.push(r));

    camara.fotograma(CARA_BIEN);
    camara.fotograma(CARA_BIEN, 500);
    expect(camara.grabaciones).toHaveLength(0);

    camara.fotograma(CARA_BIEN, 600);
    expect(camara.grabaciones.map((g) => g.duracionMs)).toEqual([5000]);
    expect(piezas.ultimoAnuncio().texto).toBe('Grabando. Son 5 segundos.');

    camara.fotograma({ x: 0.2, y: 0.5, ancho: 0.42 }, 2500); // mientras graba no se guía
    expect(piezas.ultimoAnuncio().texto).toBe('Grabando. Son 5 segundos.');
    camara.fotograma(CARA_BIEN, 2000);

    await camara.grabaciones[0].terminar('video-1');
    expect(piezas.ultimoAnuncio().texto).toBe('Listo.');
    expect(piezas.ultimaVibracion()).toEqual([350, 150, 350]);
    expect(resultados).toEqual([{ referencia: 'video-1' }]);
    expect(camara.siguiendo()).toBe(false);
  });

  it('si al acabar el vídeo no hay una cara bien colocada, lo dice y se repite', async () => {
    const { piezas, camara, opciones } = montarGuiado();
    const guiado = guiarCara(opciones);
    const resultados: unknown[] = [];
    guiado.escuchar('resultado', (r) => resultados.push(r));
    camara.fotograma(CARA_BIEN);
    camara.fotograma(CARA_BIEN, 500);
    camara.fotograma(CARA_BIEN, 600);

    camara.fotograma(null, 2500);
    await camara.grabaciones[0].terminar('video-1');

    expect(piezas.ultimoAnuncio()).toEqual({ texto: 'Te has movido durante el vídeo. Vamos a repetirlo.', prioridad: 'urgente' });
    expect(resultados).toEqual([]);
    camara.fotograma(CARA_BIEN, 2000);
    expect(piezas.ultimoAnuncio().texto).toBe('No te muevas.');
    camara.fotograma(CARA_BIEN, 1000);
    expect(camara.grabaciones).toHaveLength(2);
  });

  it('si la grabación falla, lo dice con la vibración de error y vuelve a guiar', async () => {
    const { piezas, camara, opciones } = montarGuiado();
    guiarCara(opciones);
    camara.fotograma(CARA_BIEN);
    camara.fotograma(CARA_BIEN, 1000);

    await camara.grabaciones[0].fallar();

    expect(piezas.ultimoAnuncio()).toEqual({ texto: 'No se ha podido grabar el vídeo. Vamos a intentarlo otra vez.', prioridad: 'urgente' });
    expect(piezas.ultimaVibracion()).toEqual([120, 100, 120, 100, 120]);
    expect(camara.siguiendo()).toBe(true);
  });

  it('no graba sin haber dicho antes «No te muevas»', () => {
    const { piezas, camara, opciones } = montarGuiado();
    guiarCara(opciones);

    camara.fotograma({ x: 0.25, y: 0.5, ancho: 0.42 }); // «derecha»: el siguiente aviso espera 2 s
    camara.fotograma(CARA_BIEN, 125);
    camara.fotograma(CARA_BIEN, 1000);
    expect(camara.grabaciones).toHaveLength(0);

    camara.fotograma(CARA_BIEN, 1000);
    expect(piezas.ultimoAnuncio().texto).toBe('No te muevas.');
    expect(camara.grabaciones).toHaveLength(0);
    camara.fotograma(CARA_BIEN, 1000);
    expect(camara.grabaciones).toHaveLength(1);
  });

  it('cada indicación llega también como vibración', () => {
    const { piezas, camara, opciones } = montarGuiado();
    guiarCara(opciones);

    camara.fotograma({ x: 0.25, y: 0.5, ancho: 0.42 });

    expect(piezas.vibraciones).toEqual([[100]]);
  });

  it('con la cara en el borde de «casi», no vibra en cada fotograma', () => {
    const { piezas, camara, opciones } = montarGuiado();
    guiarCara(opciones);

    for (let i = 0; i < 16; i++) camara.fotograma({ x: i % 2 ? 0.62 : 0.71, y: 0.5, ancho: 0.42 });

    expect(piezas.vibraciones.filter((v) => v.length === 7)).toHaveLength(1); // «cerca»
  });

  it('si la cara se sale antes del segundo, vuelve a contar', () => {
    const { camara, opciones } = montarGuiado();
    guiarCara(opciones);

    camara.fotograma(CARA_BIEN);
    camara.fotograma({ x: 0.3, y: 0.5, ancho: 0.42 }, 500);
    camara.fotograma(CARA_BIEN, 500);
    camara.fotograma(CARA_BIEN, 600);
    expect(camara.grabaciones).toHaveLength(0);

    camara.fotograma(CARA_BIEN, 500);
    expect(camara.grabaciones).toHaveLength(1);
  });

  it('sin avanzar no hay límite de tiempo: la ayuda sube dos niveles y después se ofrece una persona', () => {
    const { piezas, camara, opciones } = montarGuiado();
    const guiado = guiarCara(opciones);
    const ofrecimientos: unknown[] = [];
    guiado.escuchar('ayudaHumana', (e) => ofrecimientos.push(e));
    const segundos = (n: number) => {
      for (let i = 0; i < n; i++) camara.fotograma(null, 1000);
    };

    segundos(15);
    expect(piezas.ultimoAnuncio().texto).toBe('Sujeta el móvil con el brazo estirado, a la altura de los ojos.');
    segundos(15);
    expect(piezas.ultimoAnuncio().texto).toBe('Apoya los codos en la mesa y mueve el móvil despacio.');
    segundos(15);
    expect(piezas.ultimoAnuncio().texto).toBe('Si quieres, te ayuda una persona: pulsa «Hablar con una persona».');
    expect(ofrecimientos).toHaveLength(1);

    segundos(60); // nunca se acaba el tiempo ni se insiste más
    expect(ofrecimientos).toHaveLength(1);
    expect(camara.siguiendo()).toBe(true);
  });

  it('tras una ayuda no repite la indicación, porque no ha cambiado', () => {
    const { piezas, camara, opciones } = montarGuiado();
    guiarCara(opciones);

    for (let i = 0; i < 20; i++) camara.fotograma(null, 1000);

    expect(textos(piezas.anuncios)).toEqual([
      'No veo tu cara. Pon el móvil frente a tus ojos.',
      'Sujeta el móvil con el brazo estirado, a la altura de los ojos.',
    ]);
  });

  it('la ayuda espera 2 segundos tras otro aviso y no se dice a la vez que una indicación', () => {
    const { piezas, camara, opciones } = montarGuiado();
    guiarCara(opciones);
    for (let i = 0; i < 15; i++) camara.fotograma({ x: 0.25, y: 0.5, ancho: 0.42 }, 1000);

    camara.fotograma({ x: 0.75, y: 0.5, ancho: 0.42 }, 1000); // a los 16 s toca ayuda, pero cambia la indicación
    expect(piezas.ultimoAnuncio().texto).toBe('Mueve el móvil a tu izquierda.');
    camara.fotograma({ x: 0.75, y: 0.5, ancho: 0.42 }, 1000);
    expect(piezas.ultimoAnuncio().texto).toBe('Mueve el móvil a tu izquierda.');
    camara.fotograma({ x: 0.75, y: 0.5, ancho: 0.42 }, 1000);
    expect(piezas.ultimoAnuncio().texto).toBe('Sujeta el móvil con el brazo estirado, a la altura de los ojos.');
  });

  it('corregir el lado y luego la altura también es avance', () => {
    const { piezas, camara, opciones } = montarGuiado();
    guiarCara(opciones);

    for (let i = 0; i < 10; i++) camara.fotograma({ x: 0.25, y: 0.2, ancho: 0.42 }, 1000);
    for (let i = 0; i < 10; i++) camara.fotograma({ x: 0.5, y: 0.2, ancho: 0.42 }, 1000);

    expect(textos(piezas.anuncios)).not.toContain('Sujeta el móvil con el brazo estirado, a la altura de los ojos.');
  });

  it('acercarse a la posición buena cuenta como avance y retrasa la ayuda', () => {
    const { piezas, camara, opciones } = montarGuiado();
    guiarCara(opciones);

    for (let i = 0; i < 14; i++) camara.fotograma(null, 1000);
    camara.fotograma({ x: 0.62, y: 0.5, ancho: 0.42 }, 1000); // casi: avance
    for (let i = 0; i < 10; i++) camara.fotograma(null, 1000);

    expect(textos(piezas.anuncios)).not.toContain('Sujeta el móvil con el brazo estirado, a la altura de los ojos.');
  });

  it('cancelar deja de seguir la cara y no dice nada más', () => {
    const { piezas, camara, opciones } = montarGuiado();
    const guiado = guiarCara(opciones);

    guiado.cancelar();
    camara.fotograma(null);

    expect(camara.siguiendo()).toBe(false);
    expect(piezas.anuncios).toEqual([]);
  });
});
