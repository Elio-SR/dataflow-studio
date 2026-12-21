import { describe, expect, it } from 'vitest';
import { catalogo } from '../catalog';
import type { Diseno, Escenario } from '../domain';
import { crearSupuestos, datosDeReferencia } from '../scenarios';
import datos from '../scenarios/supuestos.json';
import { evaluar } from './evaluar';
import { disenoInventado, escenarioInventado, esperadoInventado } from './inventado';

describe('motor general', () => {
  it('cambiar el nombre o el identificador del supuesto no cambia el resultado', () => {
    const copia = structuredClone(datos) as { casos: { id: string; nombre: string }[]; disenos_malos: { supuesto: string }[] };
    for (const c of copia.casos) {
      const anterior = c.id;
      c.id = `otro-${anterior}`;
      c.nombre = 'Supuesto renombrado';
      for (const d of copia.disenos_malos) if (d.supuesto === anterior) d.supuesto = c.id;
    }
    const renombrados = crearSupuestos(copia);
    datosDeReferencia.supuestos.forEach((s, i) => {
      const otro = renombrados.supuestos[i];
      if (!otro) throw new Error('Falta un supuesto renombrado');
      expect(evaluar(catalogo, otro.escenario, otro.solucion)).toEqual(evaluar(catalogo, s.escenario, s.solucion));
    });
  });

  it('cambiar los identificadores de los nodos no cambia las cifras', () => {
    for (const s of datosDeReferencia.supuestos) {
      const nuevo = (id: string) => (s.solucion.nodos.some((n) => n.id === id) ? `x_${id}` : id);
      const diseno: Diseno = {
        ...s.solucion,
        nodos: s.solucion.nodos.map((n) => ({ ...n, id: nuevo(n.id) })),
        aristas: s.solucion.aristas.map((a) => ({ ...a, de: nuevo(a.de), a: nuevo(a.a) })),
        cicloDeVida: s.solucion.cicloDeVida ? { ...s.solucion.cicloDeVida, nodo: nuevo(s.solucion.cicloDeVida.nodo) } : undefined,
      };
      const escenario: Escenario = {
        ...s.escenario,
        objetivos: s.escenario.objetivos.map((o) => ({ ...o, consumidor: nuevo(o.consumidor) })),
      };
      const a = evaluar(catalogo, s.escenario, s.solucion);
      const b = evaluar(catalogo, escenario, diseno);
      expect(b.evaluacion.nota, s.id).toBeCloseTo(a.evaluacion.nota, 9);
      expect(b.simulacion.costeTotal, s.id).toBeCloseTo(a.simulacion.costeTotal, 9);
      expect(b.simulacion.objetivos.map((o) => o.latencia)).toEqual(a.simulacion.objetivos.map((o) => o.latencia));
    }
  });

  it('un supuesto inventado se evalúa con las mismas reglas', () => {
    const r = evaluar(catalogo, escenarioInventado, disenoInventado);
    expect(r.validacion.hallazgos).toEqual([]);
    expect(r.evaluacion.nota).toBeCloseTo(esperadoInventado.nota, 9);
    expect(r.evaluacion.estrellas).toBe(3);
  });

  it('en el supuesto inventado, la latencia por encima del SLA resta según la fórmula', () => {
    const escenario: Escenario = {
      ...escenarioInventado,
      objetivos: escenarioInventado.objetivos.map((o) => ({ ...o, slaSegundos: 40 })),
    };
    const r = evaluar(catalogo, escenario, disenoInventado);
    // L = 100 · (2 − 51,1 / 40) = 72,25; nota = 0,30·100 + 0,25·72,25 + 0,25·100 + 0,20·100
    expect(r.evaluacion.dimensiones.L).toBeCloseTo(72.25, 9);
    expect(r.evaluacion.nota).toBeCloseTo(93.0625, 9);
    expect(r.evaluacion.estrellas).toBe(2);
  });

  it('en el supuesto inventado, superar el presupuesto resta según la fórmula', () => {
    const r = evaluar(catalogo, { ...escenarioInventado, presupuestoMes: 250 }, disenoInventado);
    // C = 100 · (1 − 15,5184 / 125)
    expect(r.evaluacion.dimensiones.C).toBeCloseTo(100 * (1 - 15.5184 / 125), 9);
    expect(r.evaluacion.aprobado).toBe(true);
    expect(r.evaluacion.estrellas).toBe(2);
  });

  it('un diseño con datos personales expuestos nunca supera 59', () => {
    const expuesto: Diseno = {
      ...disenoInventado,
      nodos: disenoInventado.nodos.map((n) => (n.id === 'st' ? { ...n, controles: ['acceso_roles'] } : n)),
    };
    const r = evaluar(catalogo, escenarioInventado, expuesto);
    expect(r.evaluacion.requisitosIncumplidos).toContain(2);
    expect(r.evaluacion.nota).toBeLessThanOrEqual(59);
  });
});
