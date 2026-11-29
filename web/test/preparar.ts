// Cada test empieza con los relojes de verdad, aunque el anterior usara relojes falsos.
afterEach(() => {
  vi.useRealTimers();
});
