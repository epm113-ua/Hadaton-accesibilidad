// Réplica de «Consejos para que tu foto salga perfecta», la pantalla del alta a la que vuelve la ruta de la foto.
// Solo para la demo: los textos son los del alta; las tarjetas son dibujos genéricos, no imágenes de un DNI real.
import type { Anunciador } from '../puertos';

const NS = 'http://www.w3.org/2000/svg';

/** Tarjeta de identidad genérica (sin escudos, banderas ni textos de un documento real). */
function tarjeta({ x = 22, y = 22, desenfocada = false, brillo = false } = {}): string {
  const id = Math.random().toString(36).slice(2, 8);
  return `
    <defs>
      <linearGradient id="fondo-${id}" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#f6e7a8"/><stop offset="0.55" stop-color="#cfe3f5"/><stop offset="1" stop-color="#e9d3ef"/>
      </linearGradient>
      <filter id="borroso-${id}"><feGaussianBlur stdDeviation="2.2"/></filter>
      <radialGradient id="brillo-${id}" cx="0.35" cy="0.45" r="0.45">
        <stop offset="0" stop-color="#fff" stop-opacity="0.95"/><stop offset="1" stop-color="#fff" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <g transform="translate(${x} ${y})" ${desenfocada ? `filter="url(#borroso-${id})"` : ''}>
      <rect width="156" height="98" rx="7" fill="url(#fondo-${id})" stroke="#c9c9c9"/>
      <rect x="12" y="34" width="22" height="17" rx="3" fill="#c9a64a"/>
      <g fill="#8d8d8d">
        <rect x="44" y="18" width="60" height="4" rx="2"/><rect x="44" y="28" width="48" height="4" rx="2"/>
        <rect x="44" y="38" width="54" height="4" rx="2"/><rect x="44" y="48" width="40" height="4" rx="2"/>
        <rect x="12" y="80" width="46" height="5" rx="2"/>
      </g>
      <circle cx="128" cy="46" r="13" fill="#d8b49a"/>
      <path d="M106 90c3-15 13-21 22-21s19 6 22 21z" fill="#4c5c7a"/>
      ${brillo ? `<ellipse cx="62" cy="46" rx="60" ry="40" fill="url(#brillo-${id})"/>` : ''}
    </g>`;
}

const MAL = '<circle cx="182" cy="20" r="11" fill="#fff" stroke="#c3002f" stroke-width="2"/><path d="M177 15l10 10M187 15l-10 10" stroke="#c3002f" stroke-width="2"/>';
const BIEN = '<circle cx="182" cy="20" r="11" fill="#fff" stroke="#219c41" stroke-width="2"/><path d="M176 20l4 4 8-8" fill="none" stroke="#219c41" stroke-width="2"/>';

const CONSEJOS = [
  { texto: 'No pongas el DNI/ TIE fuera del marco', dibujo: tarjeta({ x: -14, y: -14 }), marca: MAL },
  { texto: 'Evita imágenes desenfocadas', dibujo: tarjeta({ desenfocada: true }), marca: MAL },
  { texto: 'Evita brillos y reflejos', dibujo: tarjeta({ brillo: true }), marca: MAL },
  { texto: 'Asegúrate de que se vea así de bien', dibujo: tarjeta(), marca: BIEN },
];

/** Pinta la pantalla de consejos en el contenedor y devuelve su título, que recibe el foco. */
export function pintarConsejos(contenedor: HTMLElement, anunciador: Anunciador): HTMLElement {
  const h1 = document.createElement('h1');
  h1.className = 'hdn-titulo';
  h1.tabIndex = -1;
  h1.textContent = 'Consejos para que tu foto salga perfecta';

  const rejilla = document.createElement('div');
  rejilla.className = 'demo-consejos';
  for (const { texto, dibujo, marca } of CONSEJOS) {
    const figura = document.createElement('figure');
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 200 142');
    svg.setAttribute('aria-hidden', 'true');
    svg.innerHTML = `<rect x="0.5" y="0.5" width="199" height="141" fill="#fff" stroke="#000"/>${dibujo}${marca}`;
    const pie = document.createElement('figcaption');
    pie.textContent = texto;
    figura.append(svg, pie);
    rejilla.append(figura);
  }

  const boton = document.createElement('button');
  boton.type = 'button';
  boton.className = 'hdn-boton';
  boton.textContent = 'Hacer la foto ahora';
  boton.addEventListener('click', () => {
    anunciador.anunciar('En el alta real, aquí se abre la cámara para la foto del DNI. Este prototipo termina aquí.', 'normal');
  });

  contenedor.replaceChildren(h1, rejilla, boton);
  return h1;
}
