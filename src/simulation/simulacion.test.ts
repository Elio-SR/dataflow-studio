import { describe, expect, it } from 'vitest';
import { catalogo } from '../catalog';
import { datosDeReferencia } from '../scenarios';
import { disenoInventado, escenarioInventado, esperadoInventado } from '../evaluation/inventado';
import { simular } from './simular';

describe('simular un supuesto inventado, calculado a mano', () => {
  const r = simular(catalogo, escenarioInventado, disenoInventado);
  const objetivo = r.objetivos[0];

  it('latencia, camino y disponibilidad', () => {
    expect(objetivo?.latencia).toBeCloseTo(esperadoInventado.latencia, 9);
    expect(objetivo?.camino).toEqual(['in', 'an', 'sp', 'st', 'pa']);
    expect(objetivo?.disponibilidad).toBeCloseTo(esperadoInventado.disponibilidad, 12);
    expect(objetivo?.entrega).toBe(1);
  });

  it('coste y utilización', () => {
    expect(r.costeNodos).toBeCloseTo(esperadoInventado.costeNodos, 9);
    expect(r.costeAlmacenamiento).toBeCloseTo(esperadoInventado.costeAlmacenamiento, 9);
    expect(r.costeTotal).toBeCloseTo(esperadoInventado.costeTotal, 9);
    expect(r.utilizacionMaxima).toBeCloseTo(esperadoInventado.utilizacionMaxima, 12);
    expect(r.perdida).toBe(0);
  });

  it('las aristas de contexto no suman latencia ni caudal', () => {
    const conContexto = {
      ...disenoInventado,
      nodos: [...disenoInventado.nodos, { id: 'tr', componente: 'entrenamiento_ml', unidades: 1, ventana_s: 0, factor_salida: 1, retencion_dias: 0, compresion: 1, replicas: 1 }],
      aristas: [...disenoInventado.aristas, { de: 'tr', a: 'pa', tipo: 'contexto' as const }],
    };
    const r2 = simular(catalogo, escenarioInventado, conContexto);
    expect(r2.objetivos[0]?.latencia).toBeCloseTo(esperadoInventado.latencia, 9);
    expect(r2.nodos.get('pa')?.demandaEv).toBeCloseTo(r.nodos.get('pa')?.demandaEv ?? NaN, 12);
  });
});

describe('invariantes', () => {
  it('el mismo diseño produce siempre el mismo resultado', () => {
    for (const s of datosDeReferencia.supuestos) {
      expect(simular(catalogo, s.escenario, s.solucion)).toEqual(simular(catalogo, s.escenario, s.solucion));
    }
  });

  it('más demanda nunca reduce la utilización', () => {
    for (const s of datosDeReferencia.supuestos) {
      const antes = simular(catalogo, s.escenario, s.solucion);
      const mas = {
        ...s.escenario,
        fuentes: s.escenario.fuentes.map((f) => ({ ...f, registros_dia: f.registros_dia * 3 })),
      };
      const despues = simular(catalogo, mas, s.solucion);
      for (const [id, n] of antes.nodos) {
        expect(despues.nodos.get(id)?.utilizacion ?? -1, `${s.id}/${id}`).toBeGreaterThanOrEqual(n.utilizacion);
      }
    }
  });

  it('lo que entra en un nodo es lo que sale de los anteriores: se filtra, se agrega o se pierde', () => {
    for (const s of [...datosDeReferencia.supuestos.map((x) => ({ e: x.escenario, d: x.solucion, id: x.id })),
      ...datosDeReferencia.disenosMalos.map((x) => ({ e: x.escenario, d: x.diseno, id: x.id }))]) {
      const r = simular(catalogo, s.e, s.d);
      const nodos = new Map(s.d.nodos.map((n) => [n.id, n]));
      for (const n of s.d.nodos) {
        let esperadoMb = 0;
        for (const a of s.d.aristas) {
          if (a.a !== n.id || a.tipo !== 'flujo') continue;
          const previo = nodos.get(a.de);
          if (previo) {
            const rp = r.nodos.get(a.de);
            esperadoMb += (rp?.demandaMb ?? 0) * (1 - (rp?.perdida ?? 0)) * previo.factor_salida;
          } else {
            const f = s.e.fuentes.find((x) => x.id === a.de);
            const base = f?.duracion_pico_s ?? 86_400;
            esperadoMb += f ? ((f.registros_dia / base) * f.factor_pico * f.kb_registro) / 1000 : 0;
          }
        }
        expect(r.nodos.get(n.id)?.demandaMb ?? NaN, `${s.id}/${n.id}`).toBeCloseTo(esperadoMb, 9);
      }
    }
  });
});
