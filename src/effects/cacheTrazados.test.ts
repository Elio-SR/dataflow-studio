import { describe, expect, it } from 'vitest';
import { CacheTrazados, type ExtremosCable } from './cacheTrazados';

const extremos = (id: string, sx: number, sy: number, tx: number, ty: number): ExtremosCable => ({
  id,
  sx,
  sy,
  tx,
  ty,
});

describe('CacheTrazados', () => {
  it('calcula todos los cables la primera vez', () => {
    const cache = new CacheTrazados();
    const recalculados = cache.actualizar([extremos('a', 0, 0, 100, 0), extremos('b', 0, 50, 100, 80)]);
    expect(recalculados).toBe(2);
    expect(cache.obtener('a')?.longitud).toBeCloseTo(100, 9);
  });

  it('no recalcula nada si nada se ha movido', () => {
    const cache = new CacheTrazados();
    const lista = [extremos('a', 0, 0, 100, 0), extremos('b', 0, 50, 100, 80)];
    cache.actualizar(lista);
    expect(cache.actualizar(lista)).toBe(0);
  });

  it('solo recalcula los cables cuyos extremos han cambiado', () => {
    const cache = new CacheTrazados();
    cache.actualizar([extremos('a', 0, 0, 100, 0), extremos('b', 0, 50, 100, 80), extremos('c', 5, 5, 9, 9)]);
    const antesC = cache.obtener('c');
    const recalculados = cache.actualizar([
      extremos('a', 0, 0, 120, 10),
      extremos('b', 0, 50, 100, 80),
      extremos('c', 5, 5, 9, 9),
    ]);
    expect(recalculados).toBe(1);
    expect(cache.obtener('c')).toBe(antesC);
  });

  it('olvida los cables que ya no existen', () => {
    const cache = new CacheTrazados();
    cache.actualizar([extremos('a', 0, 0, 100, 0), extremos('b', 0, 50, 100, 80)]);
    cache.actualizar([extremos('a', 0, 0, 100, 0)]);
    expect(cache.obtener('b')).toBeUndefined();
    expect(cache.tamano).toBe(1);
  });
});
