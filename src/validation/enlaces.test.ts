import { describe, expect, it } from 'vitest';
import { catalogo } from '../catalog';
import { datosDeReferencia } from '../scenarios';
import { evaluar } from '../evaluation';
import { estadoEnlace } from './enlaces';

const supuesto = (id: string) => {
  const s = datosDeReferencia.supuestos.find((x) => x.id === id);
  if (!s) throw new Error(`No existe el supuesto ${id}`);
  return s;
};

describe('estado de un enlace antes de conectarlo', () => {
  it.each([
    ['perecederos', 'cdc', 'cal', 'ok', undefined],
    ['averias', 'cal', 'fl', 'ok', undefined],
    ['perecederos', 'api', 'dwh', 'aviso', 'ENLACE_FORMATO_DESACONSEJADO'],
    ['averias', 'broker', 'sb', 'error', 'ENLACE_MODO'],
    ['A', 'broker', 'sql', 'error', 'ENLACE_MODO'],
    ['trafico', 'cam', 'ss', 'error', 'ENLACE_FORMATO'],
    ['musica', 'lake', 'inf', 'error', 'ENLACE_FORMATO'],
    ['perecederos', 'ventas', 'bi', 'error', 'FUENTE_A_CONSUMO'],
    ['B', 'sens', 'rep', 'error', 'FUENTE_A_CONSUMO'],
  ] as const)('en %s, %s → %s es %s', (id, de, a, estado, regla) => {
    const s = supuesto(id);
    const r = estadoEnlace(catalogo, s.escenario, s.solucion, { de, a, tipo: 'flujo' });
    expect(r.estado).toBe(estado);
    if (r.estado !== 'ok') expect(r.regla).toBe(regla);
  });

  it.each([
    ['trafico', 'cam', 'ss', 'binario'],
    ['perecederos', 'api', 'dwh', 'semiestructurado'],
  ] as const)('en %s, %s → %s nombra el formato %s', (id, de, a, formato) => {
    const s = supuesto(id);
    const r = estadoEnlace(catalogo, s.escenario, s.solucion, { de, a, tipo: 'flujo' });
    expect(r.estado !== 'ok' && r.formato).toBe(formato);
  });

  it.each([
    ['fraude', 'sup', 'al'],
    ['perecederos', 'train', 'inf'],
  ] as const)('en %s, una arista de contexto %s → %s no transporta formato y es válida', (id, de, a) => {
    const s = supuesto(id);
    expect(estadoEnlace(catalogo, s.escenario, s.solucion, { de, a, tipo: 'contexto' }).estado).toBe('ok');
  });
});

describe('las soluciones de referencia y los diseños malos', () => {
  it.each(datosDeReferencia.supuestos.map((s) => [s.id, s] as const))('%s no tiene hallazgos de enlace', (_id, s) => {
    const r = evaluar(catalogo, s.escenario, s.solucion);
    expect(r.validacion.hallazgos.filter((h) => h.regla.startsWith('ENLACE_'))).toEqual([]);
  });

  it('solo el diseño heredado del caso C tiene un aviso de enlace: los logs entran sin transformar en la base', () => {
    const conEnlace = datosDeReferencia.disenosMalos.flatMap((m) =>
      evaluar(catalogo, m.escenario, m.diseno)
        .validacion.hallazgos.filter((h) => h.regla.startsWith('ENLACE_'))
        .map((h) => `${m.id}:${h.regla}:${h.elementos.join('>')}`),
    );
    expect(conEnlace).toEqual(['C_heredado:ENLACE_FORMATO_DESACONSEJADO:logs>db']);
  });
});
