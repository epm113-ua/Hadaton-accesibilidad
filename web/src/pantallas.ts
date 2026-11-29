// Pantallas de la identificación, con los componentes y textos del alta (en tú).
// Solo construyen el DOM y traducen lo que hace la persona en acciones; la lógica decide qué pasa.
import {
  ABRO_LA_CAMARA,
  ayudaDada,
  canCompleto,
  LONGITUD_CAN,
  leyendoChip,
  LO_HECHO_SE_GUARDA,
  MOVIL_SIN_NFC,
  textoDniLeido,
  textoNoCoincide,
  type Accion,
  type Estado,
  type Paso,
} from './logica';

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
const enlaceDeAccion = (texto: string, alPulsar: () => void) => boton('hdn-enlace', texto, alPulsar);
const botonFoto = (despachar: Despachar) =>
  botonSecundario('Prefiero hacer una foto del DNI', () => despachar({ tipo: 'usarFoto' }));

export type Pantalla =
  | 'inicio'
  | 'escribeCan'
  | 'camaraCan'
  | 'acercaDni'
  | 'nfcApagado'
  | 'sinLectura'
  | 'sinNfc'
  | 'confirmaDatos'
  | 'video'
  | 'enviada'
  | 'ayudaHumana'
  | 'pausa'
  | 'terminada';

/**
 * Varios pasos comparten pantalla: al buscar y al leer el chip la persona sigue en «Acerca tu DNI al móvil»,
 * y mientras se guía la cara y se graba sigue en «Ahora, un breve vídeo». Así el foco no salta en mitad de una lectura.
 */
export function pantallaDe(paso: Paso): Pantalla {
  if (leyendoChip(paso)) return 'acercaDni';
  if (paso === 'leeCan') return 'camaraCan';
  if (paso === 'haceVideo') return 'video';
  return paso;
}

/** Línea de estado visible de las pantallas que esperan al dispositivo. */
const LINEA_ESTADO: Partial<Record<Paso, string>> = {
  buscaChip: 'Buscando el chip…',
  leeChip: 'Chip encontrado. No lo muevas.',
  leeDatos: 'Leyendo tus datos…',
  leeCan: 'Cámara abierta. Te voy guiando.',
  video: '',
  // Después, la línea muestra lo que dice el guiado de la cara.
  haceVideo: ABRO_LA_CAMARA,
};

/**
 * La línea de estado: si la lectura acaba de fallar, el error; si se ha dado ayuda, la ayuda (así también se ven);
 * si no, lo que está pasando.
 */
function pintarLinea(linea: Element, estado: Estado) {
  const texto = estado.error ?? ayudaDada(estado) ?? LINEA_ESTADO[estado.paso];
  if (texto === undefined) return;
  linea.textContent = texto;
  linea.classList.toggle('hdn-estado--error', estado.error !== null);
}

/** Error de un campo, con el estilo de los del alta: línea y texto rojos e icono «!». */
function errorDeCampo(texto: string) {
  return elemento('p', 'hdn-error-campo', texto);
}

/** Actualiza la pantalla actual sin repintarla ni mover el foco. */
export function refrescar(contenedor: HTMLElement, estado: Estado) {
  const linea = contenedor.querySelector('.hdn-estado');
  if (linea) pintarLinea(linea, estado);
  // Durante la lectura no se puede cambiar de idea: se oculta la opción de la foto, que ya no se acepta.
  // Si la lectura falla y se vuelve a buscar el chip, la opción vuelve a estar.
  if (pantallaDe(estado.paso) === 'acercaDni') {
    contenedor.querySelector('.hdn-boton--secundario')?.toggleAttribute('hidden', estado.paso !== 'buscaChip');
  }
  // Un error de campo que ya no vale (por ejemplo, ahora faltan dígitos) se quita.
  if (estado.error === null) {
    contenedor.querySelector('.hdn-error-campo')?.remove();
    contenedor.querySelector('.hdn-codigo')?.classList.remove('hdn-codigo--error');
  }
  // Con la cámara ya abierta, el botón sigue en su sitio (no se pierde el foco) pero ya no hace nada.
  // Si la cámara no se abre, se vuelve a poder pulsar.
  if (pantallaDe(estado.paso) === 'video' || pantallaDe(estado.paso) === 'camaraCan') {
    const conCamara = estado.paso === 'haceVideo' || estado.paso === 'leeCan';
    contenedor.querySelector('.hdn-boton')?.setAttribute('aria-disabled', String(conCamara));
  }
}

export interface OpcionesPantallas {
  /** Para proyectar la demo: el número del DNI y las fechas no se ven ni se leen en pantalla. */
  taparDatos?: boolean;
  /**
   * Con la voz de la app: el CAN se escribe con un teclado de números grande en la pantalla (sin TalkBack, el teclado
   * del móvil no dice nada), y cada tecla se confirma con «decir».
   */
  teclado?: { decir(texto: string): void };
}

/** Pinta la pantalla del paso actual y devuelve su título, que recibirá el foco. */
export function pintar(contenedor: HTMLElement, estado: Estado, despachar: Despachar, opciones: OpcionesPantallas = {}): HTMLElement {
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
      const campo = campoCan(estado.borradorCan ?? '', opciones.teclado);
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
      );
      // El chip ha rechazado el CAN: el error se ve bajo las casillas, además de anunciarse.
      if (estado.error) {
        campo.nodo.classList.add('hdn-codigo--error');
        cuerpo.push(errorDeCampo(estado.error));
      }
      if (campo.teclado) cuerpo.push(campo.teclado);
      cuerpo.push(continuar, enlaceDeAccion('No sé mi CAN', () => despachar({ tipo: 'noSeMiCan' })));
      break;
    }

    case 'camaraCan':
      h1.textContent = 'Leemos tu CAN con la cámara';
      cuerpo.push(
        elemento('p', 'hdn-texto', 'Pon tu DNI boca arriba en la mesa y sujeta el móvil encima. ', negrita('Te iremos guiando.')),
        lineaDeEstado(estado),
        botonPrincipal('Abrir la cámara', () => despachar({ tipo: 'abrirCamaraCan' })),
        botonSecundario('Prefiero escribirlo', () => despachar({ tipo: 'escribirloYo' })),
      );
      break;

    case 'acercaDni':
      h1.textContent = 'Acerca tu DNI al móvil';
      cuerpo.push(
        elemento('p', 'hdn-texto', 'Apóyalo en la parte de atrás del móvil y ', negrita('no lo muevas hasta que vibre dos veces.')),
        lineaDeEstado(estado),
        botonFoto(despachar),
      );
      break;

    case 'nfcApagado':
      h1.textContent = 'Activa el NFC de tu móvil';
      cuerpo.push(
        elemento('p', 'hdn-texto', 'Para leer el chip, tu móvil necesita el NFC. ', negrita('Actívalo en los ajustes y vuelve aquí.')),
        botonPrincipal('Abrir ajustes', () => despachar({ tipo: 'abrirAjustesNfc' })),
        botonSecundario('Ya lo he activado', () => despachar({ tipo: 'reintentarLectura' })),
      );
      break;

    case 'sinLectura':
      h1.textContent = 'No hemos podido leer el chip';
      cuerpo.push(
        elemento(
          'p',
          'hdn-texto',
          'Lo hemos intentado varias veces. ',
          negrita('Puedes seguir con una foto de tu DNI.'),
        ),
        botonPrincipal('Hacer una foto del DNI', () => despachar({ tipo: 'usarFoto' })),
      );
      break;

    case 'sinNfc':
      h1.textContent = 'Tu móvil no puede leer el chip';
      cuerpo.push(
        elemento('p', 'hdn-texto', `${MOVIL_SIN_NFC} `, negrita('Puedes seguir con una foto de tu DNI.')),
        botonPrincipal('Hacer una foto del DNI', () => despachar({ tipo: 'usarFoto' })),
      );
      break;

    case 'confirmaDatos': {
      const { datos, firmaComprobada } = estado.dni!;
      h1.textContent = '¿Son correctos tus datos?';
      const tapar = opciones.taparDatos ?? false;
      const filas: [string, string][] = [
        ['Nombre', datos.nombre],
        ['Primer apellido', datos.primerApellido],
        ['Segundo apellido', datos.segundoApellido],
        ['Número de DNI', tapar ? 'Oculto en la demo' : datos.numeroDni],
        ['Fecha de nacimiento', tapar ? 'Oculta en la demo' : fecha(datos.fechaNacimiento)],
        ['Válido hasta', tapar ? 'Oculta en la demo' : fecha(datos.caducidad)],
      ];
      const lista = elemento('dl', 'hdn-datos', ...filas.flatMap(([k, v]) => [elemento('dt', '', k), elemento('dd', '', v)]));
      const dniLeido = elemento('p', firmaComprobada ? 'hdn-dni-leido hdn-check' : 'hdn-dni-leido', textoDniLeido(firmaComprobada));
      cuerpo.push(elemento('p', 'hdn-texto', 'Los hemos leído del chip de tu DNI.'), elemento('div', 'hdn-tarjeta', lista, dniLeido));
      // Lo que no coincide con el paso 2 se ve con el estilo de error del alta, además de anunciarse.
      const nota = estado.coincidencias && textoNoCoincide(estado.coincidencias);
      if (nota) cuerpo.push(elemento('p', 'hdn-nota-error', nota));
      cuerpo.push(
        botonPrincipal('Sí, son mis datos', () => despachar({ tipo: 'confirmarDatos' })),
        enlaceDeAccion('No son mis datos', () => despachar({ tipo: 'noSonMisDatos' })),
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
        // Aviso previo al permiso de la cámara: se lee antes de pulsar, no cuando el diálogo ya ha salido.
        elemento('p', 'hdn-texto', 'Si el móvil te pide permiso para usar la cámara, acéptalo.'),
        lineaDeEstado(estado),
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

    case 'ayudaHumana':
      h1.textContent = 'Te pasamos con una persona';
      cuerpo.push(
        elemento('p', 'hdn-texto', 'Alguien del banco te va a atender. ', negrita(LO_HECHO_SE_GUARDA)),
        botonPrincipal('Volver a donde estaba', () => despachar({ tipo: 'volverDeAyudaHumana' })),
      );
      break;

    case 'pausa':
      h1.textContent = 'Lo dejamos aquí';
      cuerpo.push(
        elemento('p', 'hdn-texto', `${LO_HECHO_SE_GUARDA} `, negrita('Cuando quieras, sigue donde lo dejaste.')),
        botonPrincipal('Seguir', () => despachar({ tipo: 'retomar' })),
      );
      break;

    case 'terminada':
      break;
  }

  contenedor.replaceChildren(h1, ...cuerpo);
  return h1;
}

function lineaDeEstado(estado: Estado) {
  const linea = elemento('p', 'hdn-estado');
  pintarLinea(linea, estado);
  return linea;
}

/** «Faltan 3 dígitos.» o, con el CAN completo, los seis números y qué hacer. */
function quedan(digitos: string): string {
  const faltan = LONGITUD_CAN - digitos.length;
  if (faltan === 0) return `CAN completo: ${digitos.split('').join(', ')}. Ahora pulsa Continuar, debajo del teclado.`;
  return faltan === 1 ? 'Falta 1 dígito.' : `Faltan ${faltan} dígitos.`;
}

/** Teclado de números grande: cada tecla escribe en el campo (como si se tecleara) y se dice qué queda. */
function tecladoCan(input: HTMLInputElement, decir: (texto: string) => void) {
  const escribir = (digitos: string) => {
    input.value = digitos;
    input.dispatchEvent(new Event('input', { bubbles: true }));
  };
  const tecla = (texto: string, nombre: string, alPulsar: () => void) => {
    const b = boton('hdn-tecla', texto, alPulsar);
    b.setAttribute('aria-label', nombre);
    return b;
  };
  const numeros = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'].map((d) =>
    tecla(d, d, () => {
      if (input.value.length >= LONGITUD_CAN) {
        decir(`Ya están los ${LONGITUD_CAN} números. Para cambiar uno, pulsa Borrar.`);
        return;
      }
      escribir(input.value + d);
      decir(`${d}. ${quedan(input.value)}`);
    }),
  );
  const borrar = tecla('Borrar', 'Borrar', () => {
    if (!input.value) {
      decir('No hay nada que borrar.');
      return;
    }
    escribir(input.value.slice(0, -1));
    decir(`Borrado. ${quedan(input.value)}`);
  });
  borrar.classList.add('hdn-tecla--borrar');
  const hueco = elemento('span', 'hdn-tecla-hueco');
  hueco.setAttribute('aria-hidden', 'true');
  // 1 2 3 / 4 5 6 / 7 8 9 / · 0 Borrar, como el teclado de un teléfono.
  const teclado = elemento('div', 'hdn-teclado', ...numeros.slice(0, 9), hueco, numeros[9], borrar);
  teclado.setAttribute('role', 'group');
  teclado.setAttribute('aria-label', 'Teclado de números');
  return teclado;
}

/** Seis casillas a la vista; para el lector de pantalla, un único campo «CAN, 6 dígitos» con su ayuda. */
function campoCan(inicial: string, conTeclado?: { decir(texto: string): void }) {
  const label = elemento('label', 'hdn-oculto', 'CAN, 6 dígitos');
  label.htmlFor = 'hdn-can';
  const input = elemento('input', 'hdn-codigo__campo');
  input.id = 'hdn-can';
  input.inputMode = 'numeric';
  input.autocomplete = 'off';
  input.maxLength = LONGITUD_CAN;
  input.value = inicial;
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
  // Con el teclado grande, el del móvil no sale al tocar el campo.
  if (conTeclado) input.inputMode = 'none';
  const teclado = conTeclado ? tecladoCan(input, conTeclado.decir) : null;
  return { nodo: elemento('div', 'hdn-codigo', label, input, casillas, ayuda), input, ayuda, teclado };
}

/** Lo que hay escrito en el campo del CAN de la pantalla actual (undefined si no está esa pantalla). */
export function borradorCan(contenedor: HTMLElement): string | undefined {
  return contenedor.querySelector<HTMLInputElement>('#hdn-can')?.value;
}

/** Muestra en la línea de estado de la pantalla actual lo que se acaba de decir (por ejemplo, la guía de la cámara). */
export function mostrarEnLinea(contenedor: HTMLElement, texto: string) {
  const linea = contenedor.querySelector('.hdn-estado');
  if (linea) linea.textContent = texto;
}

/**
 * Tras la ayuda progresiva del vídeo, «Hablar con una persona» también está en la pantalla, bajo el botón principal
 * (además del botón flotante del alta). Solo se añade una vez.
 */
export function ofrecerAyudaHumana(contenedor: HTMLElement, alPulsar: () => void) {
  if (contenedor.querySelector('.hdn-boton--persona')) return;
  const persona = botonSecundario('Hablar con una persona', alPulsar);
  persona.classList.add('hdn-boton--persona');
  contenedor.querySelector('.hdn-boton')?.after(persona);
}
