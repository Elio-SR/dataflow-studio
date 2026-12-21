import { describe, expect, it } from 'vitest';
import { catalogo } from '../catalog';
import { datosDeReferencia } from '../scenarios';
import { evaluar } from './evaluar';

const { supuestos, disenosMalos, tolerancia } = datosDeReferencia;

/** Los valores esperados están redondeados: se admite ese redondeo más la tolerancia relativa del 0,1 %. */
function cerca(calculado: number, esperado: number, redondeo: number): boolean {
  return Math.abs(calculado - esperado) <= redondeo / 2 + Math.abs(esperado) * tolerancia + 1e-12;
}

describe.each(supuestos.map((s) => [s.id, s] as const))('solución de referencia: %s', (_id, s) => {
  const r = evaluar(catalogo, s.escenario, s.solucion);

  it('coste', () => {
    expect(cerca(r.simulacion.costeNodos, s.esperado.coste_nodos, 1), `nodos ${r.simulacion.costeNodos}`).toBe(true);
    expect(cerca(r.simulacion.costeAlmacenamiento, s.esperado.coste_almacenamiento, 1), `almacenamiento ${r.simulacion.costeAlmacenamiento}`).toBe(true);
    expect(cerca(r.simulacion.costeTotal, s.esperado.coste_total, 1), `total ${r.simulacion.costeTotal}`).toBe(true);
  });

  it('pérdida y utilización máxima', () => {
    expect(r.simulacion.perdida).toBeCloseTo(s.esperado.perdida, 9);
    expect(cerca(r.simulacion.utilizacionMaxima, s.esperado.utilizacion_maxima, 0.0001), `utilización ${r.simulacion.utilizacionMaxima}`).toBe(true);
  });

  it('latencia, disponibilidad y camino de cada objetivo', () => {
    for (const o of r.simulacion.objetivos) {
      const e = s.esperadoObjetivos.get(o.id);
      expect(e, o.id).toBeDefined();
      if (!e) continue;
      expect(cerca(o.latencia, e.latencia_s, 0.01), `${o.id}: latencia ${o.latencia} frente a ${e.latencia_s}`).toBe(true);
      expect(cerca(o.disponibilidad, e.disponibilidad, 0.0001), `${o.id}: disponibilidad ${o.disponibilidad}`).toBe(true);
      expect(o.camino, o.id).toEqual(e.camino);
    }
  });

  it('aprueba con 90 o más, sin errores de validación', () => {
    const errores = r.validacion.hallazgos.filter((h) => h.gravedad === 'error');
    expect(errores, JSON.stringify(errores)).toEqual([]);
    expect(r.evaluacion.requisitosIncumplidos).toEqual([]);
    expect(r.evaluacion.nota, JSON.stringify(r.evaluacion.dimensiones)).toBeGreaterThanOrEqual(s.esperado.nota_minima);
    expect(r.evaluacion.estrellas).toBe(3);
  });
});

describe.each(disenosMalos.map((d) => [d.id, d] as const))('diseño malo: %s', (_id, d) => {
  const r = evaluar(catalogo, d.escenario, d.diseno);

  it('obtiene el resultado previsto', () => {
    if (d.resultado === 'suspende') {
      expect(r.evaluacion.aprobado).toBe(false);
      expect(r.evaluacion.nota).toBeLessThanOrEqual(59);
    } else {
      expect(r.evaluacion.aprobado).toBe(true);
      expect(r.evaluacion.nota).toBeGreaterThanOrEqual(60);
      expect(r.evaluacion.estrellas).toBeLessThan(3);
      expect(r.simulacion.costeTotal).toBeGreaterThan(d.escenario.presupuestoMes);
    }
    if (d.requisitoIncumplido) expect(r.evaluacion.requisitosIncumplidos).toContain(d.requisitoIncumplido);
  });

  it('activa los riesgos esperados', () => {
    const detectados = new Set(r.validacion.hallazgos.map((h) => h.regla));
    for (const codigo of d.riesgosEsperados) expect(detectados.has(codigo as never), codigo).toBe(true);
  });
});
