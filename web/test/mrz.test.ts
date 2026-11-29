import { datosDesdeDg1 } from '../src/mrz';
import { dg1Base64, MRZ_LUCIA } from './dg1';

const hoy = new Date('2026-11-28T12:00:00Z');

describe('Datos del DNI a partir del DG1 del chip (MRZ de 3 líneas)', () => {
  it('saca nombre, apellidos, número de DNI, fechas y nacionalidad', () => {
    expect(datosDesdeDg1(dg1Base64(MRZ_LUCIA), hoy)).toEqual({
      nombre: 'Lucia',
      primerApellido: 'Martin',
      segundoApellido: 'Perez',
      numeroDni: '12345678Z',
      fechaNacimiento: '1990-03-14',
      caducidad: '2031-07-02',
      nacionalidad: 'ESP',
    });
  });

  it('escribe los nombres compuestos con las partículas en minúscula', () => {
    const mrz = MRZ_LUCIA.slice(0, 60) + 'LOPEZ<GARCIA<<MARIA<DEL<CARMEN';
    const datos = datosDesdeDg1(dg1Base64(mrz), hoy);

    expect(datos.nombre).toBe('Maria del Carmen');
    expect(datos.primerApellido).toBe('Lopez');
    expect(datos.segundoApellido).toBe('Garcia');
  });

  it('un primer apellido que empieza por partícula se queda con su palabra («de la Fuente»)', () => {
    const mrz = MRZ_LUCIA.slice(0, 60) + 'DE<LA<FUENTE<GARCIA<<ANA<<<<<<';
    const datos = datosDesdeDg1(dg1Base64(mrz), hoy);

    expect(datos.primerApellido).toBe('De la Fuente');
    expect(datos.segundoApellido).toBe('Garcia');
    expect(datos.nombre).toBe('Ana');
  });

  it('interpreta el año de nacimiento de dos cifras sin poner a nadie en el futuro', () => {
    const nacidaEn2005 = MRZ_LUCIA.slice(0, 30) + '050101' + MRZ_LUCIA.slice(36);
    const nacidaEn1930 = MRZ_LUCIA.slice(0, 30) + '300101' + MRZ_LUCIA.slice(36);

    expect(datosDesdeDg1(dg1Base64(nacidaEn2005), hoy).fechaNacimiento).toBe('2005-01-01');
    expect(datosDesdeDg1(dg1Base64(nacidaEn1930), hoy).fechaNacimiento).toBe('1930-01-01');
  });

  it('rechaza un DG1 que no es de un DNI', () => {
    expect(() => datosDesdeDg1(btoa('no es un DG1'), hoy)).toThrow();
    expect(() => datosDesdeDg1(dg1Base64('P<ESPMARTIN<PEREZ<<LUCIA'), hoy)).toThrow();
  });
});
