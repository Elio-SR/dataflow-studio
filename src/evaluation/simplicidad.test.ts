import { describe, expect, it } from 'vitest';
import { catalogo } from '../catalog';
import type { Arista, Diseno, NodoDiseno } from '../domain';
import { datosDeReferencia } from '../scenarios';
import { evaluar } from './evaluar';

const supuesto = (id: string) => {
  const s = datosDeReferencia.supuestos.find((x) => x.id === id);
  if (!s) throw new Error(`No existe el supuesto ${id}`);
  return s;
};

const sinAporte = (r: ReturnType<typeof evaluar>) =>
  r.validacion.hallazgos.filter((h) => h.regla === 'NODO_SIN_APORTE').flatMap((h) => h.elementos);

/** Añade `cantidad` nodos de calidad colgados de `desde`, que reciben datos y no los llevan a ningún objetivo. */
function conRamaMuerta(diseno: Diseno, desde: string, cantidad: number): Diseno {
  const nodos: NodoDiseno[] = Array.from({ length: cantidad }, (_, i) => ({
    id: `extra${i}`, componente: 'calidad', unidades: 1, ventana_s: 0, factor_salida: 1, retencion_dias: 0, compresion: 1, replicas: 1,
  }));
  const aristas: Arista[] = nodos.map((n) => ({ de: desde, a: n.id, tipo: 'flujo' }));
  return { ...diseno, nodos: [...diseno.nodos, ...nodos], aristas: [...diseno.aristas, ...aristas] };
}

describe('simplicidad: nodos que no aportan a ningún objetivo', () => {
  it.each(datosDeReferencia.supuestos.map((s) => [s.id, s] as const))(
    'la solución de referencia de %s no tiene nodos sin aporte',
    (_id, s) => {
      expect(sinAporte(evaluar(catalogo, s.escenario, s.solucion))).toEqual([]);
    },
  );

  it.each([
    ['fraude', 'sup'],
    ['salud', 'sup'],
  ])('en %s, un nodo sin entradas que da contexto a un nodo que aporta también aporta', (id, nodo) => {
    const s = supuesto(id);
    expect(sinAporte(evaluar(catalogo, s.escenario, s.solucion))).not.toContain(nodo);
  });

  it.each([
    ['perecederos', 'cal'],
    ['averias', 'lake'],
  ])('en %s, resta 2 puntos por nodo y como máximo 6', (id, desde) => {
    const s = supuesto(id);
    const base = evaluar(catalogo, s.escenario, s.solucion).evaluacion.nota;
    for (const [cantidad, resta] of [[1, 2], [2, 4], [3, 6], [4, 6]] as const) {
      const r = evaluar(catalogo, s.escenario, conRamaMuerta(s.solucion, desde, cantidad));
      expect(sinAporte(r)).toHaveLength(cantidad);
      expect(r.evaluacion.nota, `${cantidad} nodos`).toBeCloseTo(Math.max(0, base - resta), 9);
    }
  });

  it.each([
    ['perecederos', 'dwh'],
    ['B', 'cal'],
  ])('en %s, un panel que no es consumidor de ningún objetivo no aporta', (id, desde) => {
    const s = supuesto(id);
    const panel: NodoDiseno = { id: 'panel_extra', componente: 'panel_bi', unidades: 1, ventana_s: 0, factor_salida: 1, retencion_dias: 0, compresion: 1, replicas: 1 };
    const diseno: Diseno = {
      ...s.solucion,
      nodos: [...s.solucion.nodos, panel],
      aristas: [...s.solucion.aristas, { de: desde, a: 'panel_extra', tipo: 'flujo' }],
    };
    expect(sinAporte(evaluar(catalogo, s.escenario, diseno))).toContain('panel_extra');
  });

  it.each(['perecederos', 'musica'])('en %s, un nodo suelto también resta y no se anota dos veces', (id) => {
    const s = supuesto(id);
    const base = evaluar(catalogo, s.escenario, s.solucion).evaluacion.nota;
    const suelto: NodoDiseno = { id: 'suelto', componente: 'calidad', unidades: 1, ventana_s: 0, factor_salida: 1, retencion_dias: 0, compresion: 1, replicas: 1 };
    const r = evaluar(catalogo, s.escenario, { ...s.solucion, nodos: [...s.solucion.nodos, suelto] });
    expect(sinAporte(r)).toEqual([]);
    expect(r.validacion.hallazgos.some((h) => h.regla === 'NODO_SUELTO')).toBe(true);
    expect(r.evaluacion.nota).toBeCloseTo(base - 2, 9);
  });
});
