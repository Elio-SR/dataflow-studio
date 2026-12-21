import { describe, expect, it } from 'vitest';
import { catalogo } from '../catalog';
import { datosDeReferencia } from '../scenarios';
import { evaluar } from './evaluar';
import { construirInforme, ORDEN_CATEGORIAS } from './informe';

const de = (id: string) => {
  const s = datosDeReferencia.supuestos.find((x) => x.id === id);
  const escenario = s?.escenario ?? datosDeReferencia.disenosMalos.find((x) => x.id === id)?.escenario;
  const diseno = s?.solucion ?? datosDeReferencia.disenosMalos.find((x) => x.id === id)?.diseno;
  if (!escenario || !diseno) throw new Error(id);
  const r = evaluar(catalogo, escenario, diseno);
  return { r, informe: construirInforme(escenario, r) };
};

describe('informe de la partida', () => {
  it.each(['perecederos', 'averias'])('la solución de %s no tiene requisitos incumplidos ni puntos perdidos', (id) => {
    const { informe } = de(id);
    expect(informe.filter((e) => e.categoria === 'requisito')).toEqual([]);
    expect(informe.reduce((s, e) => s + (e.puntos ?? 0), 0)).toBeCloseTo(0, 9);
  });

  it.each([
    ['musica_datos_expuestos', 'A07'],
    ['perecederos_sin_meteo', 'FUENTE_NECESARIA'],
  ])('en %s, el primer hallazgo es el requisito incumplido %s y limita la nota a 59', (id, codigo) => {
    const [primero] = de(id).informe;
    expect(primero).toMatchObject({ categoria: 'requisito', codigo, limitaA59: true });
  });

  it.each(['perecederos_streaming', 'musica'])('en %s, los puntos de cada hallazgo suman lo que falta hasta 100', (id) => {
    const { r, informe } = de(id);
    expect(informe.reduce((s, e) => s + (e.puntos ?? 0), 0)).toBeCloseTo(100 - r.evaluacion.nota, 6);
  });

  it('Perecederos con streaming empieza por el coste', () => {
    expect(de('perecederos_streaming').informe[0]).toMatchObject({ categoria: 'coste', codigo: 'COSTE' });
  });

  it.each(['B_heredado', 'A_heredado', 'C_heredado'])('%s ordena los hallazgos como pide la sección 11', (id) => {
    const orden = de(id).informe.map((e) => ORDEN_CATEGORIAS.indexOf(e.categoria));
    expect(orden).toEqual([...orden].sort((a, b) => a - b));
    expect(de(id).informe.length).toBeGreaterThan(0);
  });

  it('un nodo sin aporte cuesta 2 puntos', () => {
    const s = datosDeReferencia.supuestos.find((x) => x.id === 'perecederos');
    if (!s) throw new Error();
    const extra = { ...s.solucion.nodos[0], id: 'extra', componente: 'calidad' } as (typeof s.solucion.nodos)[number];
    const diseno = { ...s.solucion, nodos: [...s.solucion.nodos, extra], aristas: [...s.solucion.aristas, { de: 'cal', a: 'extra', tipo: 'flujo' as const }] };
    const r = evaluar(catalogo, s.escenario, diseno);
    expect(construirInforme(s.escenario, r)).toContainEqual(expect.objectContaining({ codigo: 'NODO_SIN_APORTE', puntos: 2, elementos: ['extra'] }));
  });
});
