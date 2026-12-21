import { describe, expect, it } from 'vitest';
import { crearTrazado } from './trazados';
import { posicionesParticulas } from './particulas';

const recta = crearTrazado([
  { x: 0, y: 0 },
  { x: 100, y: 0 },
]);

describe('posicionesParticulas', () => {
  it('reparte las partículas a la misma distancia', () => {
    const posiciones = posicionesParticulas(recta, 4, 0, 50);
    expect(posiciones.map((p) => p.x)).toEqual([0, 25, 50, 75]);
  });

  it('avanza según la velocidad y vuelve al principio al llegar al final', () => {
    const posiciones = posicionesParticulas(recta, 2, 1, 30);
    expect(posiciones.map((p) => p.x)).toEqual([30, 80]);
    const despues = posicionesParticulas(recta, 2, 3, 30);
    expect(despues.map((p) => p.x)).toEqual([90, 40]);
  });

  it('da siempre las mismas posiciones para el mismo instante', () => {
    expect(posicionesParticulas(recta, 10, 12.34, 60)).toEqual(posicionesParticulas(recta, 10, 12.34, 60));
  });

  it('mantiene cada partícula sobre el cable', () => {
    const quebrado = crearTrazado([
      { x: 0, y: 0 },
      { x: 50, y: 0 },
      { x: 50, y: 50 },
    ]);
    for (const p of posicionesParticulas(quebrado, 10, 7.5, 60)) {
      const enPrimerTramo = p.y === 0 && p.x >= 0 && p.x <= 50;
      const enSegundoTramo = p.x === 50 && p.y >= 0 && p.y <= 50;
      expect(enPrimerTramo || enSegundoTramo).toBe(true);
    }
  });

  it('no devuelve nada si no hay partículas', () => {
    expect(posicionesParticulas(recta, 0, 1, 60)).toEqual([]);
  });
});
