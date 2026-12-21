import { describe, expect, it } from 'vitest';
import { CODIGOS_REGLA } from '../domain';
import { rellenar, TEXTOS_HALLAZGOS } from './hallazgos';

describe('textos de los hallazgos', () => {
  it('cada regla de validación tiene qué ocurre, por qué y cómo corregirlo', () => {
    for (const c of CODIGOS_REGLA) {
      const t = TEXTOS_HALLAZGOS[c];
      expect(t.que && t.porque && t.como, c).toBeTruthy();
    }
  });

  it('ningún texto menciona fuentes internas del curso', () => {
    const todo = JSON.stringify(TEXTOS_HALLAZGOS);
    expect(todo).not.toMatch(/UT\s?\d|diapositiva|profesor/i);
  });

  it('rellena las marcas y deja a la vista las que no tienen valor', () => {
    expect(rellenar('{nodo} no admite {formato}', { nodo: 'Warehouse', formato: 'binario' })).toBe('Warehouse no admite binario');
    expect(rellenar('{nodo} y {fuente}', { nodo: 'Panel' })).toBe('Panel y {fuente}');
  });
});
