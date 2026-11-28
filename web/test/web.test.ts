import { anunciadorWeb } from '../src/index';

describe('Anunciador para la web (TalkBack y VoiceOver leen las regiones vivas)', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('lo normal va a una región educada y lo urgente a una que interrumpe', () => {
    document.body.innerHTML = '';
    const anunciador = anunciadorWeb(document.body);

    anunciador.anunciar('Apoya el DNI detrás del móvil.', 'normal');
    anunciador.anunciar('Chip encontrado. No lo muevas.', 'urgente');
    vi.runAllTimers();

    expect(document.querySelector('[aria-live="polite"]')?.textContent).toBe('Apoya el DNI detrás del móvil.');
    expect(document.querySelector('[aria-live="assertive"]')?.textContent).toBe('Chip encontrado. No lo muevas.');
  });

  it('repetir el mismo aviso lo vuelve a poner en la región para que se lea otra vez', () => {
    document.body.innerHTML = '';
    const anunciador = anunciadorWeb(document.body);
    const region = () => document.querySelector('[aria-live="assertive"]')!;

    anunciador.anunciar('Faltan dígitos: el CAN tiene 6.', 'urgente');
    vi.runAllTimers();
    anunciador.anunciar('Faltan dígitos: el CAN tiene 6.', 'urgente');
    expect(region().textContent).toBe('');
    vi.runAllTimers();
    expect(region().textContent).toBe('Faltan dígitos: el CAN tiene 6.');
  });
});
