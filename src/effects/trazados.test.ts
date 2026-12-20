import { describe, expect, it } from 'vitest';
import { crearTrazado, puntoEnDistancia, trazadoCable, SEGMENTOS_CABLE } from './trazados';

describe('crearTrazado', () => {
  it('acumula la longitud de cada tramo', () => {
    const trazado = crearTrazado([
      { x: 0, y: 0 },
      { x: 3, y: 4 },
      { x: 3, y: 10 },
    ]);
    expect(trazado.longitud).toBe(11);
    expect(trazado.acumuladas).toEqual([0, 5, 11]);
  });

  it('rechaza un trazado con menos de dos puntos', () => {
    expect(() => crearTrazado([{ x: 0, y: 0 }])).toThrow();
  });
});

describe('puntoEnDistancia', () => {
  const trazado = crearTrazado([
    { x: 0, y: 0 },
    { x: 10, y: 0 },
    { x: 10, y: 10 },
  ]);

  it('interpola dentro de un tramo', () => {
    expect(puntoEnDistancia(trazado, 5)).toEqual({ x: 5, y: 0 });
    expect(puntoEnDistancia(trazado, 15)).toEqual({ x: 10, y: 5 });
  });

  it('devuelve los extremos en 0 y en la longitud total', () => {
    expect(puntoEnDistancia(trazado, 0)).toEqual({ x: 0, y: 0 });
    expect(puntoEnDistancia(trazado, 20)).toEqual({ x: 10, y: 10 });
  });

  it('limita las distancias fuera del cable', () => {
    expect(puntoEnDistancia(trazado, -3)).toEqual({ x: 0, y: 0 });
    expect(puntoEnDistancia(trazado, 99)).toEqual({ x: 10, y: 10 });
  });

  it('acepta un trazado de longitud cero', () => {
    const punto = crearTrazado([
      { x: 2, y: 2 },
      { x: 2, y: 2 },
    ]);
    expect(puntoEnDistancia(punto, 1)).toEqual({ x: 2, y: 2 });
  });
});

describe('trazadoCable', () => {
  it('empieza en el puerto de salida y termina en el de entrada', () => {
    const trazado = trazadoCable(100, 50, 400, 250);
    expect(trazado.puntos).toHaveLength(SEGMENTOS_CABLE + 1);
    expect(trazado.puntos[0]).toEqual({ x: 100, y: 50 });
    expect(trazado.puntos.at(-1)).toEqual({ x: 400, y: 250 });
  });

  it('sale horizontal hacia la derecha y entra horizontal por la izquierda', () => {
    const { puntos } = trazadoCable(0, 0, 300, 200);
    const segundo = puntos[1];
    const penultimo = puntos.at(-2);
    expect(segundo?.x).toBeGreaterThan(0);
    expect(penultimo?.x).toBeLessThan(300);
    expect(Math.abs((segundo?.y ?? 0) - 0)).toBeLessThan(Math.abs((segundo?.x ?? 0) - 0));
  });

  it('es una recta cuando los puertos están alineados', () => {
    const { puntos, longitud } = trazadoCable(0, 40, 200, 40);
    expect(puntos.every((p) => p.y === 40)).toBe(true);
    expect(longitud).toBeCloseTo(200, 9);
  });

  it('da el mismo trazado con los mismos extremos', () => {
    expect(trazadoCable(1, 2, 300, 4)).toEqual(trazadoCable(1, 2, 300, 4));
  });
});
