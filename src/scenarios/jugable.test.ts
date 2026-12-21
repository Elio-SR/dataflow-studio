import { describe, expect, it } from 'vitest';
import { catalogo } from '../catalog';
import { datosDeReferencia } from './supuestos';

describe('datos jugables', () => {
  it('toda fuente de los 11 supuestos declara su estructura', () => {
    for (const s of datosDeReferencia.supuestos) {
      for (const f of s.escenario.fuentes) expect(['estructurado', 'semiestructurado', 'no_estructurado'], `${s.id}.${f.id}`).toContain(f.estructura);
    }
  });

  it('Perecederos tiene encargo, nombres, descripciones y una bandeja que contiene su solución', () => {
    const s = datosDeReferencia.supuestos.find((x) => x.id === 'perecederos');
    const j = s?.jugable;
    expect(j).toBeDefined();
    if (!s || !j) return;
    expect(j.identidad.titulo).toBe('Perecederos en supermercados');
    for (const f of s.escenario.fuentes) expect(j.nombresFuentes.get(f.id), f.id).toBeTruthy();
    for (const o of s.escenario.objetivos) expect(j.descripcionesObjetivos.get(o.id), o.id).toBeTruthy();
    expect(j.bandeja).toHaveLength(17);
    for (const n of s.solucion.nodos) expect(j.bandeja, n.componente).toContain(n.componente);
    for (const c of j.bandeja) expect(catalogo.componentes.has(c), c).toBe(true);
  });

  it('el motor no recibe los datos jugables', () => {
    const s = datosDeReferencia.supuestos.find((x) => x.id === 'perecederos');
    expect(Object.keys(s?.escenario ?? {}).sort()).toEqual(['fuentes', 'gobierno', 'objetivos', 'presupuestoMes']);
    for (const f of s?.escenario.fuentes ?? []) expect(f).not.toHaveProperty('nombre');
  });
});
