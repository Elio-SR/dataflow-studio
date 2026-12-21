import { describe, expect, it } from 'vitest';
import { crearEscenario, ESCENARIO_HITO_1 } from './escenario';

describe('crearEscenario', () => {
  const escenario = crearEscenario(ESCENARIO_HITO_1);

  it('tiene 40 nodos, 60 conexiones y 600 partículas', () => {
    expect(escenario.nodos).toHaveLength(40);
    expect(escenario.aristas).toHaveLength(60);
    expect(escenario.aristas.length * escenario.particulasPorArista).toBe(600);
  });

  it('conecta solo nodos que existen, sin repetir conexiones', () => {
    const ids = new Set(escenario.nodos.map((n) => n.id));
    const pares = new Set(escenario.aristas.map((a) => `${a.origen}>${a.destino}`));
    expect(pares.size).toBe(60);
    for (const a of escenario.aristas) {
      expect(ids.has(a.origen)).toBe(true);
      expect(ids.has(a.destino)).toBe(true);
      expect(a.origen).not.toBe(a.destino);
    }
  });

  it('no usa azar: dos llamadas dan el mismo escenario', () => {
    expect(crearEscenario(ESCENARIO_HITO_1)).toEqual(escenario);
  });

  it('rechaza más conexiones de las que caben entre columnas', () => {
    expect(() => crearEscenario({ ...ESCENARIO_HITO_1, aristas: 1000 })).toThrow();
  });
});
