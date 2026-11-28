// Pantallas de la identificación, con los componentes y textos del alta (en tú).
// Solo construyen el DOM y traducen lo que hace la persona en acciones; la lógica decide qué pasa.
import { canCompleto, LONGITUD_CAN, textoDniLeido, type Accion, type Estado, type Paso } from './logica';

type Despachar = (accion: Accion) => void;

/** AAAA-MM-DD → DD/MM/AAAA */
const fecha = (iso: string) => iso.split('-').reverse().join('/');

/** Crea un elemento con clase y contenido. El contenido admite texto y nodos. */
function elemento<K extends keyof HTMLElementTagNameMap>(
  etiqueta: K,
  clase: string,
  ...hijos: (Node | string)[]
): HTMLElementTagNameMap[K] {
  const e = document.createElement(etiqueta);
  if (clase) e.className = clase;
  e.append(...hijos);
  return e;
}

const negrita = (texto: string) => elemento('strong', '', texto);

function boton(clase: string, texto: string, alPulsar: () => void) {
  const b = elemento('button', clase, texto);
  b.type = 'button';
  b.addEventListener('click', alPulsar);
  return b;
}

const botonPrincipal = (texto: string, alPulsar: () => void) => boton('hdn-boton', texto, alPulsar);
const botonSecundario = (texto: string, alPulsar: () => void) => boton('hdn-boton hdn-boton--secundario', texto, alPulsar);
const botonFoto = (despachar: Despachar) =>
  botonSecundario('Prefiero hacer una foto del DNI', () => despachar({ tipo: 'usarFoto' }));

export type Pantalla = 'inicio' | 'escribeCan' | 'acercaDni' | 'confirmaDatos' | 'video' | 'enviada' | 'terminada';

/**
 * Varios pasos comparten pantalla: al buscar y al leer el chip la persona sigue en «Acerca tu DNI al móvil»,
 * y mientras graba sigue en «Ahora, un breve vídeo». Así el foco no salta en mitad de una lectura.
 */
export function pantallaDe(paso: Paso): Pantalla {
  if (paso === 'buscaChip' || paso === 'leeChip') return 'acercaDni';
  if (paso === 'grabando') return 'video';
  return paso;
}

/** Línea de estado visible de las pantallas que esperan al dispositivo. */
const LINEA_ESTADO: Partial<Record<Paso, string>> = {
  buscaChip: 'Buscando el chip…',
  leeChip: 'Chip encontrado. No lo muevas.',
  video: '',
  grabando: 'Grabando…',
};

/** Actualiza la pantalla actual sin repintarla ni mover el foco. */
export function refrescar(contenedor: HTMLElement, estado: Estado) {
  const linea = contenedor.querySelector('.hdn-estado');
  const texto = LINEA_ESTADO[estado.paso];
  if (linea && texto !== undefined) linea.textContent = texto;
  // Durante la lectura no se puede cambiar de idea: se oculta la opción de la foto, que ya no se acepta.
  if (estado.paso === 'leeChip') contenedor.querySelector('.hdn-boton--secundario')?.setAttribute('hidden', '');
  // Mientras graba, el botón sigue en su sitio (no se pierde el foco) pero ya no hace nada.
  if (estado.paso === 'grabando') contenedor.querySelector('.hdn-boton')?.setAttribute('aria-disabled', 'true');
}

/** Pinta la pantalla del paso actual y devuelve su título, que recibirá el foco. */
export function pintar(contenedor: HTMLElement, estado: Estado, despachar: Despachar): HTMLElement {
  const h1 = elemento('h1', 'hdn-titulo');
  h1.tabIndex = -1;
  const cuerpo: Node[] = [];

  switch (pantallaDe(estado.paso)) {
    case 'inicio':
      h1.textContent = 'Vamos a leer el chip de tu DNI';
      cuerpo.push(
        elemento('p', 'hdn-texto', 'Así no tendrás que hacerle fotos. ', negrita('Solo tienes que acercarlo al móvil.')),
        elemento(
          'ul',
          'hdn-lista',
          elemento('li', 'hdn-lista__dni', negrita('Ten a mano tu DNI'), ' y quítale la funda.'),
          elemento('li', 'hdn-lista__numero', 'Necesitarás el ', negrita('CAN'), ': los 6 números de abajo a la derecha, en la cara de tu foto.'),
          elemento('li', 'hdn-lista__camara', 'Después, ', negrita('un breve vídeo'), ' para asegurarnos que eres tú.'),
        ),
        botonPrincipal('Empezar', () => despachar({ tipo: 'empezar' })),
        botonFoto(despachar),
      );
      break;

    case 'escribeCan': {
      h1.textContent = 'Escribe el CAN de tu DNI';
      const campo = campoCan();
      const continuar = botonPrincipal('Continuar', () => despachar({ tipo: 'escribirCan', can: campo.input.value }));
      // aria-disabled en vez de disabled: el botón sigue siendo alcanzable, y el motivo se ve y se lee con él.
      const actualizar = () => {
        const completo = canCompleto(campo.input.value);
        continuar.setAttribute('aria-disabled', String(!completo));
        if (completo) continuar.removeAttribute('aria-describedby');
        else continuar.setAttribute('aria-describedby', campo.ayuda.id);
      };
      campo.input.addEventListener('input', actualizar);
      actualizar();
      cuerpo.push(
        elemento('p', 'hdn-texto', negrita('Son los 6 números'), ' que aparecen abajo a la derecha, en la cara de tu foto.'),
        campo.nodo,
        continuar,
      );
      break;
    }

    case 'acercaDni':
      h1.textContent = 'Acerca tu DNI al móvil';
      cuerpo.push(
        elemento('p', 'hdn-texto', 'Apóyalo en la parte de atrás del móvil y ', negrita('no lo muevas hasta que vibre dos veces.')),
        elemento('p', 'hdn-estado', LINEA_ESTADO[estado.paso] ?? ''),
        botonFoto(despachar),
      );
      break;

    case 'confirmaDatos': {
      const { datos, firmaComprobada } = estado.dni!;
      h1.textContent = '¿Son correctos tus datos?';
      const filas: [string, string][] = [
        ['Nombre', datos.nombre],
        ['Primer apellido', datos.primerApellido],
        ['Segundo apellido', datos.segundoApellido],
        ['Número de DNI', datos.numeroDni],
        ['Fecha de nacimiento', fecha(datos.fechaNacimiento)],
        ['Válido hasta', fecha(datos.caducidad)],
      ];
      const lista = elemento('dl', 'hdn-datos', ...filas.flatMap(([k, v]) => [elemento('dt', '', k), elemento('dd', '', v)]));
      const dniLeido = elemento('p', firmaComprobada ? 'hdn-dni-leido hdn-check' : 'hdn-dni-leido', textoDniLeido(firmaComprobada));
      cuerpo.push(
        elemento('p', 'hdn-texto', 'Los hemos leído del chip de tu DNI.'),
        elemento('div', 'hdn-tarjeta', lista, dniLeido),
        botonPrincipal('Sí, son mis datos', () => despachar({ tipo: 'confirmarDatos' })),
      );
      break;
    }

    case 'video':
      h1.textContent = 'Ahora, un breve vídeo';
      cuerpo.push(
        elemento(
          'p',
          'hdn-texto',
          'Sujeta el móvil a la altura de tu cara, con la pantalla hacia ti. ',
          negrita('Te guiaremos con la voz y vibraciones.'),
        ),
        elemento('p', 'hdn-estado', LINEA_ESTADO[estado.paso] ?? ''),
        botonPrincipal('Empezar el vídeo', () => despachar({ tipo: 'empezarVideo' })),
      );
      break;

    case 'enviada':
      h1.textContent = 'Hemos recibido tu identificación';
      cuerpo.push(
        elemento('p', 'hdn-texto', 'La revisaremos y seguimos con el siguiente paso.'),
        botonPrincipal('Continuar', () => despachar({ tipo: 'continuar' })),
      );
      break;

    case 'terminada':
      break;
  }

  contenedor.replaceChildren(h1, ...cuerpo);
  return h1;
}

/** Seis casillas a la vista; para el lector de pantalla, un único campo «CAN, 6 dígitos» con su ayuda. */
function campoCan() {
  const label = elemento('label', 'hdn-oculto', 'CAN, 6 dígitos');
  label.htmlFor = 'hdn-can';
  const input = elemento('input', 'hdn-codigo__campo');
  input.id = 'hdn-can';
  input.inputMode = 'numeric';
  input.autocomplete = 'off';
  input.maxLength = LONGITUD_CAN;
  const casillas = elemento('div', 'hdn-codigo__casillas');
  casillas.setAttribute('aria-hidden', 'true');
  const ayuda = elemento('p', 'hdn-ayuda-campo');
  ayuda.id = 'hdn-can-ayuda';
  const repintar = () => {
    const digitos = input.value.replace(/\D/g, '').slice(0, LONGITUD_CAN);
    if (digitos !== input.value) input.value = digitos;
    casillas.replaceChildren(
      ...Array.from({ length: LONGITUD_CAN }, (_, i) => elemento('span', 'hdn-codigo__casilla', digitos[i] ?? '')),
    );
    const faltan = LONGITUD_CAN - digitos.length;
    ayuda.textContent = faltan === 0 ? '' : faltan === 1 ? 'Falta 1 dígito.' : `Faltan ${faltan} dígitos.`;
  };
  input.addEventListener('input', repintar);
  repintar();
  return { nodo: elemento('div', 'hdn-codigo', label, input, casillas, ayuda), input, ayuda };
}
