import { describe, expect, it } from 'vitest';
import { avanzar, iniciar, repetir, verAlInstante, type EstadoReproductor } from './reproductor';

const duracionS = 12;
const en = (cambios: Partial<EstadoReproductor>): EstadoReproductor => ({ ...iniciar(), ...cambios });

describe('reproductor', () => {
  it('empieza en el segundo 0, a velocidad ×1 y reproduciendo', () => {
    expect(iniciar()).toEqual({ t: 0, velocidad: 1, enPausa: false });
  });

  it('en pausa no avanza: se detienen todos los efectos', () => {
    expect(avanzar(en({ t: 4, enPausa: true }), 0.5, duracionS).t).toBe(4);
  });

  it.each([0.5, 1, 2, 4] as const)('a velocidad ×%s avanza en proporción', (velocidad) => {
    expect(avanzar(en({ t: 1, velocidad }), 0.5, duracionS).t).toBeCloseTo(1 + 0.5 * velocidad, 9);
  });

  it('se detiene al final y queda en pausa', () => {
    const fin = avanzar(en({ t: 11.9, velocidad: 4 }), 1, duracionS);
    expect(fin).toMatchObject({ t: duracionS, enPausa: true });
  });

  it('repetir vuelve al principio y ver al instante salta al final', () => {
    expect(repetir(en({ t: 9, velocidad: 2 }))).toEqual({ t: 0, velocidad: 2, enPausa: false });
    expect(verAlInstante(en({ t: 3 }), duracionS)).toMatchObject({ t: duracionS, enPausa: true });
  });
});
