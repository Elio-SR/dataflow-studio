import { describe, expect, it } from 'vitest';
import {
  capacidadEfectiva,
  demandaFuente,
  disponibilidadNodo,
  penalizacionComplejidad,
  perdidaYEspera,
  terabytes,
  utilizacion,
} from './formulas';

const fuente = {
  id: 'f',
  registros_dia: 1_200_000,
  kb_registro: 1,
  factor_pico: 24,
  datos_personales: 'no' as const,
  origen: 'interno' as const,
  estructura: 'estructurado' as const,
  defectos: [],
};

describe('1. Demanda', () => {
  it('reparte los registros del día y aplica el pico', () => {
    const d = demandaFuente(fuente);
    expect(d.ev).toBeCloseTo((1_200_000 / 86_400) * 24, 9); // 333,33 ev/s
    expect(d.mb).toBeCloseTo(0.33333333, 7);
    expect(d.volumenDiaMb).toBe(1200);
  });

  it('en una entrega concentrada usa la duración del envío', () => {
    const d = demandaFuente({ ...fuente, registros_dia: 69_120_000, kb_registro: 0.2, factor_pico: 1, duracion_pico_s: 300 });
    expect(d.ev).toBeCloseTo(230_400, 6);
    expect(d.mb).toBeCloseTo(46.08, 9);
    expect(d.duracionPicoS).toBe(300);
  });

  it('demanda cero', () => {
    const d = demandaFuente({ ...fuente, registros_dia: 0 });
    expect(d.ev).toBe(0);
    expect(d.mb).toBe(0);
  });
});

describe('2. Capacidad efectiva', () => {
  it('sigue la ley de Amdahl con s = 0,05', () => {
    expect(capacidadEfectiva(50, 1, 0.05)).toBe(50);
    expect(capacidadEfectiva(50, 2, 0.05)).toBeCloseTo(95.238095, 5);
    expect(capacidadEfectiva(1, 4, 0.05)).toBeCloseTo(3.478261, 5);
    expect(capacidadEfectiva(1, 64, 0.05)).toBeCloseTo(15.421687, 5); // 64 / (1 + 0,05 · 63);
  });

  it('divide por la penalización de complejidad', () => {
    expect(capacidadEfectiva(100, 1, 0.05, 100)).toBe(1);
    expect(penalizacionComplejidad('lineal', 1_000_000)).toBe(1);
    expect(penalizacionComplejidad('cuadratica', 1_000_000)).toBe(100);
    expect(penalizacionComplejidad('cuadratica', 50)).toBe(1);
    expect(penalizacionComplejidad('n_log_n', 1_000_000)).toBeCloseTo(Math.log2(1_000_000) / 10, 9);
  });
});

describe('3. Utilización y pérdida', () => {
  it('toma la peor de MB/s y eventos/s', () => {
    expect(utilizacion(10, 100, 20, 1000)).toBe(0.5);
    expect(utilizacion(10, 900, 20, 1000)).toBe(0.9);
  });

  it('utilización exacta del 100 %: sin pérdida ni espera', () => {
    expect(utilizacion(20, 0, 20, 1000)).toBe(1);
    expect(perdidaYEspera({ demandaMb: 20, utilizacion: 1, bufferMb: 0, duracionPicoS: 3600 })).toEqual({ perdida: 0, espera: 0 });
  });

  it('demanda cero: utilización cero', () => {
    expect(utilizacion(0, 0, 20, 1000)).toBe(0);
  });

  it('buffer lleno: pierde lo que no cabe y espera lo que cabe', () => {
    // D = 30 MB/s, C = 20 MB/s, T = 100 s, B = 500 MB → E = 1.000 MB
    const r = perdidaYEspera({ demandaMb: 30, utilizacion: 1.5, bufferMb: 500, duracionPicoS: 100 });
    expect(r.perdida).toBeCloseTo(500 / 3000, 12);
    expect(r.espera).toBeCloseTo(25, 12);
  });

  it('buffer suficiente: no pierde nada y la espera crece', () => {
    const r = perdidaYEspera({ demandaMb: 30, utilizacion: 1.5, bufferMb: 5000, duracionPicoS: 100 });
    expect(r.perdida).toBe(0);
    expect(r.espera).toBeCloseTo(50, 12);
  });

  it('sin buffer pierde todo el exceso', () => {
    const r = perdidaYEspera({ demandaMb: 46.08, utilizacion: 115.2, bufferMb: 0, duracionPicoS: 300 });
    expect(r.perdida).toBeCloseTo(1 - 1 / 115.2, 12);
    expect(r.espera).toBe(0);
  });
});

describe('5. Disponibilidad', () => {
  it('con réplicas', () => {
    expect(disponibilidadNodo(0.99, 1)).toBeCloseTo(0.99, 12);
    expect(disponibilidadNodo(0.99, 2)).toBeCloseTo(0.9999, 12);
    expect(0.99 ** 6).toBeCloseTo(0.941, 3);
  });
});

describe('6. Almacenamiento', () => {
  it('TB = GB/día · días / 1000 / compresión · réplicas', () => {
    expect(terabytes(100, 730, 4, 1)).toBeCloseTo(18.25, 12);
    expect(terabytes(1, 365, 1, 3)).toBeCloseTo(1.095, 12);
    expect(terabytes(100, 0, 4, 1)).toBe(0);
  });
});
