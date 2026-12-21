import { describe, expect, it } from 'vitest';
import { catalogo, crearCatalogo } from './catalogo';

describe('catálogo', () => {
  it('carga los 36 componentes de la sección 8', () => {
    expect(catalogo.componentes.size).toBe(36);
    expect(catalogo.fraccionSerie).toBe(0.05);
  });

  it('conserva los valores de la tabla', () => {
    const broker = catalogo.componentes.get('broker');
    expect(broker).toMatchObject({ cap_mb_s: 30, cap_ev_s: 50000, latencia_s: 0.05, buffer_gb: 100, coste_ud_mes: 90, min_unidades: 3 });
    expect(catalogo.componentes.get('clave_valor')?.coste_tb_mes).toBe(2000);
    expect(catalogo.componentes.get('supervision_humana')?.cap_ev_s).toBe(0.01);
  });

  it('marca la redundancia incluida solo en los almacenes en la nube', () => {
    const conRedundancia = [...catalogo.componentes.values()]
      .filter((c) => c.redundancia_incluida)
      .map((c) => c.id)
      .sort();
    expect(conRedundancia).toEqual(['data_warehouse', 'lakehouse', 'objetos', 'objetos_frio']);
  });

  it('rechaza un catálogo con datos inválidos', () => {
    expect(() => crearCatalogo({ version: 1, fraccion_serie: 0.05, componentes: [{ id: 'x' }] })).toThrow();
  });
});
