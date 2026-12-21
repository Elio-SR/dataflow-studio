import { describe, expect, it } from 'vitest';
import { catalogo } from '../catalog';
import { datosDeReferencia } from '../scenarios';
import { patronesReconocidos } from './patrones';

const de = (id: string) => {
  const s = datosDeReferencia.supuestos.find((x) => x.id === id);
  if (s) return patronesReconocidos(catalogo, s.escenario, s.solucion);
  const m = datosDeReferencia.disenosMalos.find((x) => x.id === id);
  if (!m) throw new Error(id);
  return patronesReconocidos(catalogo, m.escenario, m.diseno);
};

describe('patrones reconocidos', () => {
  it.each(['perecederos', 'perecederos_sin_meteo'])('%s se reconoce como ETL: transforma antes de guardar', (id) => {
    expect(de(id).diseno).toEqual(['etl']);
  });

  it.each([
    ['freshmart', 'diario'],
    ['trafico', 'informe'],
  ])('en %s, el objetivo %s es ELT: guarda y después transforma', (id, objetivo) => {
    expect(de(id).porObjetivo).toContainEqual({ objetivo, patron: 'elt' });
  });

  it.each([
    ['averias', 'alerta'],
    ['perecederos_streaming', 'panel'],
  ])('en %s, el objetivo %s es streaming', (id, objetivo) => {
    expect(de(id).porObjetivo).toContainEqual({ objetivo, patron: 'streaming' });
  });

  it.each(['musica', 'fraude'])('%s combina batch y streaming', (id) => {
    expect(de(id).diseno).toContain('batch_y_streaming');
  });

  it('un objetivo sin camino completo no se reconoce', () => {
    const s = datosDeReferencia.supuestos.find((x) => x.id === 'perecederos');
    if (!s) throw new Error();
    const sinPanel = { ...s.solucion, aristas: s.solucion.aristas.filter((a) => a.a !== 'bi') };
    expect(patronesReconocidos(catalogo, s.escenario, sinPanel).porObjetivo.map((p) => p.objetivo)).toEqual(['prev']);
  });
});
