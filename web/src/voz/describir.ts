// Lo que dice la voz de la app de una pantalla y de cada cosa que se toca. Lee la página tal como se ve, en orden.

/** Lo que se puede oír tocándolo o recorriendo la pantalla: textos, listas, datos, el campo del CAN y los botones. */
const LEGIBLES = 'h1, h2, p, li, dl, button, .hdn-codigo';

const espacios = (texto: string) => texto.replace(/\s+/g, ' ').trim();

/** Termina en punto (o en otro signo), para que la voz haga una pausa entre una cosa y la siguiente. */
const conPunto = (texto: string) => (/[.!?…:;]$/.test(texto) ? texto : `${texto}.`);

function oculto(elemento: Element): boolean {
  return elemento.closest('[hidden], [aria-hidden="true"]') !== null;
}

export const esPulsable = (elemento: Element) => elemento.matches('button');
export const esTecla = (elemento: Element) => elemento.matches('.hdn-tecla');
const desactivado = (elemento: Element) => elemento.getAttribute('aria-disabled') === 'true';

/** Las cosas que se oyen, en el orden de la página. No cuenta lo que va dentro de otra (los datos de una lista). */
export function legibles(raiz: Element): HTMLElement[] {
  return Array.from(raiz.querySelectorAll<HTMLElement>(LEGIBLES)).filter((e) => {
    if (oculto(e)) return false;
    const contenedor = e.parentElement?.closest(LEGIBLES);
    if (contenedor && raiz.contains(contenedor)) return false;
    return textoDe(e) !== '';
  });
}

/** La cosa legible que hay en este punto de la página (lo que se ha tocado), o null. */
export function legibleDe(raiz: Element, objetivo: EventTarget | null): HTMLElement | null {
  if (!(objetivo instanceof Element)) return null;
  const encontrado = objetivo.closest<HTMLElement>(LEGIBLES);
  if (!encontrado || !raiz.contains(encontrado) || oculto(encontrado)) return null;
  // Lo de dentro del campo del CAN (las casillas, la ayuda) se oye como el campo entero.
  return encontrado.parentElement?.closest<HTMLElement>('.hdn-codigo') ?? encontrado;
}

/** Nombre de un botón: su etiqueta accesible o su texto. */
export const nombreDe = (boton: Element) => espacios(boton.getAttribute('aria-label') ?? boton.textContent ?? '');

/** Lo que se dice de una cosa al tocarla, sin la pista de cómo pulsarla. */
export function textoDe(elemento: Element): string {
  if (esPulsable(elemento)) return nombreDe(elemento) + (desactivado(elemento) ? ', todavía no disponible' : '');
  if (elemento.matches('dl')) {
    const partes: string[] = [];
    elemento.querySelectorAll('dt').forEach((dt) => {
      const dd = dt.nextElementSibling;
      partes.push(conPunto(`${espacios(dt.textContent ?? '')}: ${espacios(dd?.textContent ?? '')}`));
    });
    return partes.join(' ');
  }
  if (elemento.matches('.hdn-codigo')) {
    const valor = elemento.querySelector<HTMLInputElement>('input')?.value ?? '';
    const ayuda = espacios(elemento.querySelector('.hdn-ayuda-campo')?.textContent ?? '');
    const escrito = valor ? `escrito ${valor.split('').join(', ')}` : 'vacío';
    return `Campo del CAN, ${escrito}.${ayuda ? ` ${ayuda}` : ''}`;
  }
  return espacios(elemento.textContent ?? '');
}

/**
 * La pantalla entera, para decirla al llegar a ella: primero los textos y después los botones que hay. Las teclas del
 * teclado del CAN no se nombran una a una.
 */
export function describir(raiz: Element): string {
  const cosas = legibles(raiz);
  const textos = cosas.filter((e) => !esPulsable(e)).map((e) => conPunto(textoDe(e)));
  const botones = cosas.filter((e) => esPulsable(e) && !esTecla(e)).map(textoDe);
  if (cosas.some(esTecla)) textos.push('Debajo tienes un teclado de números para escribirlo.');
  if (botones.length === 1) textos.push(`Botón: ${botones[0]}.`);
  else if (botones.length > 1) textos.push(`Botones: ${botones.join('; ')}.`);
  return textos.join(' ');
}
