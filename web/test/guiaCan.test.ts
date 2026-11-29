// Ticket 08: con lo que reconoce la cámara, qué se le dice a la persona y qué número vale como CAN.
import { guiaCan } from '../src/guiaCan';
import { aEscala, ANVERSO, cambiarCan, desplazado, REVERSO } from './dniVisto';

describe('Guía de la cámara del CAN', () => {
  it('sin texto, no ve el DNI', () => {
    expect(guiaCan([])).toEqual({ indicacion: 'sinDni', can: null });
  });

  it('con la zona de lectura mecánica, está viendo la parte de atrás', () => {
    expect(guiaCan(REVERSO)).toEqual({ indicacion: 'reverso', can: null });
  });

  it('con el anverso entero y centrado, lee el número de 6 dígitos de abajo a la derecha', () => {
    expect(guiaCan(ANVERSO)).toEqual({ indicacion: 'leyendo', can: '123456' });
  });

  it('si el texto toca un borde de la imagen, el DNI no está entero: hay que subir el móvil', () => {
    expect(guiaCan(desplazado(ANVERSO, 0.2, 0))).toMatchObject({ indicacion: 'alejar', can: null });
  });

  it('si el DNI se ve pequeño o solo se leen unas pocas líneas, hay que bajar el móvil', () => {
    expect(guiaCan(aEscala(ANVERSO, 0.5)).indicacion).toBe('acercar');
    expect(guiaCan(ANVERSO.slice(0, 2)).indicacion).toBe('acercar');
  });

  it('si el DNI está entero pero lejos del centro, hay que centrarlo', () => {
    expect(guiaCan(desplazado(ANVERSO, 0.12, 0.2)).indicacion).toBe('centrar');
  });

  it.each([
    ['con letras (el número de soporte)', 'CAA123456'],
    ['de 8 cifras', '12345678'],
    ['partido', '123 456'],
    ['de 5 cifras', '12345'],
  ])('no acepta un número %s', (_, texto) => {
    expect(guiaCan(cambiarCan(ANVERSO, texto)).can).toBeNull();
  });

  it('un anverso con «IDENTIDAD» no se confunde con el reverso', () => {
    expect(guiaCan(cambiarCan(ANVERSO, '123456').map((l) => (l.texto === 'ESPAÑA' ? { ...l, texto: 'IDENTIDAD' } : l))).indicacion).toBe('leyendo');
  });

  it('con el número de 6 cifras arriba a la izquierda, el DNI está del revés', () => {
    expect(guiaCan(cambiarCan(ANVERSO, '123456', 0.22, 0.3))).toEqual({ indicacion: 'girar', can: null });
  });

  it('no acepta un número de 6 cifras que no esté abajo a la derecha', () => {
    expect(guiaCan(cambiarCan(ANVERSO, '123456', 0.45, 0.38)).can).toBeNull();
  });
});
