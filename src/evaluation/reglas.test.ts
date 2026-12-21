import { describe, expect, it } from 'vitest';
import { catalogo } from '../catalog';
import type { Arista, Diseno, Escenario, Fuente, NodoDiseno, Objetivo, RequisitoGobierno } from '../domain';
import { datosDeReferencia } from '../scenarios';
import { evaluar } from './evaluar';

interface Caso {
  readonly escenario: Escenario;
  readonly diseno: Diseno;
}

type Cambio = (c: Caso) => Caso;

const nodo = (id: string, cambios: Partial<NodoDiseno>): Cambio => (c) => ({
  ...c,
  diseno: { ...c.diseno, nodos: c.diseno.nodos.map((n) => (n.id === id ? { ...n, ...cambios } : n)) },
});
const sinArista = (de: string, a: string): Cambio => (c) => ({
  ...c,
  diseno: { ...c.diseno, aristas: c.diseno.aristas.filter((x) => !(x.de === de && x.a === a)) },
});
const conArista = (arista: Arista): Cambio => (c) => ({
  ...c,
  diseno: { ...c.diseno, aristas: [...c.diseno.aristas, arista] },
});
const conNodo = (n: NodoDiseno): Cambio => (c) => ({ ...c, diseno: { ...c.diseno, nodos: [...c.diseno.nodos, n] } });
const fuente = (id: string, cambios: Partial<Fuente>): Cambio => (c) => ({
  ...c,
  escenario: { ...c.escenario, fuentes: c.escenario.fuentes.map((f) => (f.id === id ? { ...f, ...cambios } : f)) },
});
const todasLasFuentes = (cambios: (f: Fuente) => Partial<Fuente>): Cambio => (c) => ({
  ...c,
  escenario: { ...c.escenario, fuentes: c.escenario.fuentes.map((f) => ({ ...f, ...cambios(f) })) },
});
const objetivo = (id: string, cambios: Partial<Objetivo>): Cambio => (c) => ({
  ...c,
  escenario: { ...c.escenario, objetivos: c.escenario.objetivos.map((o) => (o.id === id ? { ...o, ...cambios } : o)) },
});
const conGobierno = (r: RequisitoGobierno): Cambio => (c) => ({
  ...c,
  escenario: { ...c.escenario, gobierno: [...c.escenario.gobierno, r] },
});
const y = (...cambios: Cambio[]): Cambio => (c) => cambios.reduce((acc, f) => f(acc), c);

const suelto: NodoDiseno = { id: 'suelto', componente: 'calidad', unidades: 1, ventana_s: 0, factor_salida: 1, retencion_dias: 0, compresion: 1, replicas: 1 };

/** Recibe datos pero no los lleva a ningún consumidor de un objetivo */
const extra: NodoDiseno = { ...suelto, id: 'extra' };
const relacional: NodoDiseno = { ...suelto, id: 'rel', componente: 'relacional', controles: ['retencion'], replicas: 2 };

type Comprobacion = 'hallazgo' | 'gobierno' | 'requisito3';

interface EntradaRegla {
  readonly regla: string;
  readonly supuesto: string;
  readonly cambio: Cambio;
  readonly comprobacion?: Comprobacion;
}

/** Cada regla se activa en dos supuestos distintos como mínimo, con un cambio que no menciona el supuesto en el motor. */
const TABLA: readonly EntradaRegla[] = [
  { regla: 'FUENTE_NECESARIA', supuesto: 'perecederos', cambio: sinArista('meteo', 'api') },
  { regla: 'FUENTE_NECESARIA', supuesto: 'musica', cambio: sinArista('audio', 'cdc') },
  { regla: 'A01', supuesto: 'averias', cambio: nodo('fl', { ventana_s: 3600 }) },
  { regla: 'A01', supuesto: 'reparto', cambio: nodo('ss', { ventana_s: 60 }) },
  { regla: 'A02', supuesto: 'averias', cambio: nodo('cal', { unidades: 1 }) },
  { regla: 'A02', supuesto: 'trafico', cambio: nodo('cal', { unidades: 1 }) },
  { regla: 'A03', supuesto: 'musica', cambio: y(fuente('rep_', { registros_dia: 1e9 }), nodo('inf', { unidades: 1 })) },
  { regla: 'A03', supuesto: 'fraude', cambio: fuente('tx', { registros_dia: 3e8 }) },
  { regla: 'A04', supuesto: 'A', cambio: nodo('cal', { tratamientos: ['validacion_esquema'] }) },
  { regla: 'A04', supuesto: 'perecederos', cambio: fuente('ventas', { defectos: ['duplicados'] }) },
  { regla: 'A05', supuesto: 'perecederos', cambio: nodo('dwh', { componente: 'relacional', uso_transaccional: true }) },
  { regla: 'A05', supuesto: 'A', cambio: nodo('lh', { componente: 'relacional', uso_transaccional: true }) },
  { regla: 'A06', supuesto: 'reparto', cambio: nodo('kv', { controles: ['cifrado', 'acceso_roles', 'finalidad'] }) },
  { regla: 'A06', supuesto: 'fraude', cambio: nodo('graf', { controles: ['cifrado', 'acceso_roles', 'finalidad'] }) },
  { regla: 'A07', supuesto: 'musica', cambio: nodo('lh', { controles: ['acceso_roles', 'finalidad', 'retencion'] }) },
  { regla: 'A07', supuesto: 'salud', cambio: nodo('lake', { controles: ['acceso_roles', 'finalidad', 'retencion', 'auditoria'] }) },
  { regla: 'A08', supuesto: 'perecederos', cambio: nodo('api', { reintentos: false }) },
  { regla: 'A08', supuesto: 'reparto', cambio: nodo('mqtt', { reintentos: false }) },
  { regla: 'A09', supuesto: 'B', cambio: nodo('cal', { tratamientos: ['validacion_esquema'] }) },
  { regla: 'A09', supuesto: 'trafico', cambio: fuente('sens', { defectos: ['marcas_inconsistentes'] }) },
  { regla: 'A10', supuesto: 'reparto', cambio: nodo('kv', { unidades: 1 }) },
  { regla: 'A10', supuesto: 'fraude', cambio: nodo('graf', { unidades: 1 }) },
  { regla: 'A11', supuesto: 'averias', cambio: nodo('fl', { complejidad: 'cuadratica', n_elementos: 1_000_000 }) },
  { regla: 'A11', supuesto: 'perecederos', cambio: nodo('sb', { complejidad: 'cuadratica', n_elementos: 1_000_000 }) },
  { regla: 'A12', supuesto: 'perecederos', cambio: nodo('bi', { unidades: 4 }) },
  { regla: 'A12', supuesto: 'A', cambio: nodo('rep', { unidades: 3 }) },
  { regla: 'A13', supuesto: 'freshmart', cambio: nodo('lake', { controles: [] }) },
  { regla: 'A13', supuesto: 'salud', cambio: nodo('lake', { controles: [] }) },
  { regla: 'A14', supuesto: 'fraude', cambio: sinArista('sup', 'al') },
  { regla: 'A14', supuesto: 'salud', cambio: sinArista('sup', 'al') },
  { regla: 'CICLO', supuesto: 'averias', cambio: conArista({ de: 'al', a: 'broker', tipo: 'flujo' }) },
  { regla: 'CICLO', supuesto: 'trafico', cambio: conArista({ de: 'rep', a: 'cal', tipo: 'flujo' }) },
  { regla: 'NODO_SUELTO', supuesto: 'perecederos', cambio: conNodo(suelto) },
  { regla: 'NODO_SUELTO', supuesto: 'musica', cambio: conNodo(suelto) },
  { regla: 'NODO_SIN_APORTE', supuesto: 'perecederos', cambio: y(conNodo(extra), conArista({ de: 'cal', a: 'extra', tipo: 'flujo' })) },
  { regla: 'NODO_SIN_APORTE', supuesto: 'averias', cambio: y(conNodo(extra), conArista({ de: 'lake', a: 'extra', tipo: 'flujo' })) },
  { regla: 'ENLACE_FORMATO', supuesto: 'musica', cambio: conArista({ de: 'lake', a: 'inf', tipo: 'flujo' }) },
  { regla: 'ENLACE_FORMATO', supuesto: 'trafico', cambio: conArista({ de: 'cam', a: 'ss', tipo: 'flujo' }) },
  { regla: 'ENLACE_MODO', supuesto: 'averias', cambio: conArista({ de: 'broker', a: 'sb', tipo: 'flujo' }) },
  { regla: 'ENLACE_MODO', supuesto: 'A', cambio: conArista({ de: 'broker', a: 'sql', tipo: 'flujo' }) },
  { regla: 'ENLACE_FORMATO_DESACONSEJADO', supuesto: 'perecederos', cambio: conArista({ de: 'api', a: 'dwh', tipo: 'flujo' }) },
  { regla: 'ENLACE_FORMATO_DESACONSEJADO', supuesto: 'A', cambio: y(conNodo(relacional), conArista({ de: 'cal', a: 'rel', tipo: 'flujo' })) },
  { regla: 'ENLACE_CONTINUO_DESACONSEJADO', supuesto: 'A', cambio: y(conNodo(relacional), conArista({ de: 'cal', a: 'rel', tipo: 'flujo' })) },
  { regla: 'ENLACE_CONTINUO_DESACONSEJADO', supuesto: 'averias', cambio: y(conNodo(relacional), conArista({ de: 'broker', a: 'rel', tipo: 'flujo' })) },
  { regla: 'ANALITICA_SIN_MODELO', supuesto: 'perecederos', cambio: objetivo('panel', { analitica: 'predictiva' }) },
  { regla: 'ANALITICA_SIN_MODELO', supuesto: 'trafico', cambio: objetivo('mapa', { analitica: 'predictiva' }) },
  { regla: 'FUENTE_A_CONSUMO', supuesto: 'perecederos', cambio: conArista({ de: 'ventas', a: 'bi', tipo: 'flujo' }) },
  { regla: 'FUENTE_A_CONSUMO', supuesto: 'B', cambio: conArista({ de: 'sens', a: 'rep', tipo: 'flujo' }) },
  { regla: 'REFERENCIA_INEXISTENTE', supuesto: 'averias', cambio: conArista({ de: 'cal', a: 'no_existe', tipo: 'flujo' }) },
  { regla: 'REFERENCIA_INEXISTENTE', supuesto: 'C', cambio: conArista({ de: 'fantasma', a: 'bi', tipo: 'flujo' }) },
  { regla: 'REQUISITO_3', supuesto: 'averias', cambio: nodo('fl', { ventana_s: 60 }), comprobacion: 'requisito3' },
  { regla: 'REQUISITO_3', supuesto: 'trafico', cambio: nodo('ss', { ventana_s: 600 }), comprobacion: 'requisito3' },
  { regla: 'REQUISITO_3', supuesto: 'B', cambio: y(todasLasFuentes(() => ({ registros_dia: 5e9 }))), comprobacion: 'requisito3' },
  { regla: 'retencion_maxima', supuesto: 'perecederos', cambio: nodo('dwh', { retencion_dias: 1000 }), comprobacion: 'gobierno' },
  { regla: 'retencion_maxima', supuesto: 'reparto', cambio: nodo('lh', { retencion_dias: 365 }), comprobacion: 'gobierno' },
  { regla: 'controles', supuesto: 'averias', cambio: nodo('lake', { controles: ['retencion'] }), comprobacion: 'gobierno' },
  { regla: 'controles', supuesto: 'freshmart', cambio: nodo('lake', { controles: ['cifrado', 'acceso_roles', 'retencion'] }), comprobacion: 'gobierno' },
  { regla: 'seudonimizacion_antes_de_almacenar', supuesto: 'musica', cambio: y(sinArista('broker', 'anon'), conArista({ de: 'broker', a: 'lh', tipo: 'flujo' })), comprobacion: 'gobierno' },
  { regla: 'seudonimizacion_antes_de_almacenar', supuesto: 'reparto', cambio: y(conGobierno({ tipo: 'seudonimizacion_antes_de_almacenar' }), conArista({ de: 'broker', a: 'lh', tipo: 'flujo' })), comprobacion: 'gobierno' },
  { regla: 'minimizacion_en_origen', supuesto: 'trafico', cambio: nodo('edge', { tratamientos: [] }), comprobacion: 'gobierno' },
  { regla: 'minimizacion_en_origen', supuesto: 'salud', cambio: conGobierno({ tipo: 'minimizacion_en_origen' }), comprobacion: 'gobierno' },
  { regla: 'supervision_humana', supuesto: 'fraude', cambio: sinArista('sup', 'al'), comprobacion: 'gobierno' },
  { regla: 'supervision_humana', supuesto: 'salud', cambio: y(conGobierno({ tipo: 'supervision_humana' }), sinArista('sup', 'al')), comprobacion: 'gobierno' },
  { regla: 'copia_programada', supuesto: 'A', cambio: nodo('lake', { copia_programada: false }), comprobacion: 'gobierno' },
  { regla: 'copia_programada', supuesto: 'C', cambio: conGobierno({ tipo: 'copia_programada' }), comprobacion: 'gobierno' },
  { regla: 'tratamiento', supuesto: 'B', cambio: nodo('cal', { tratamientos: ['validacion_esquema'] }), comprobacion: 'gobierno' },
  { regla: 'tratamiento', supuesto: 'A', cambio: conGobierno({ tipo: 'tratamiento', tratamiento: 'normalizacion' }), comprobacion: 'gobierno' },
  { regla: 'declaracion', supuesto: 'perecederos', cambio: (c) => ({ ...c, diseno: { ...c.diseno, declaraciones: [] } }), comprobacion: 'gobierno' },
  { regla: 'declaracion', supuesto: 'reparto', cambio: (c) => ({ ...c, diseno: { ...c.diseno, declaraciones: [] } }), comprobacion: 'gobierno' },
];

function activa(c: Caso, e: EntradaRegla): boolean {
  const r = evaluar(catalogo, c.escenario, c.diseno);
  switch (e.comprobacion ?? 'hallazgo') {
    case 'hallazgo':
      return r.validacion.hallazgos.some((h) => h.regla === e.regla);
    case 'gobierno':
      return r.evaluacion.gobierno.some((g) => g.requisito.tipo === e.regla && !g.cumplido);
    case 'requisito3':
      return r.evaluacion.requisitosIncumplidos.includes(3);
  }
}

describe.each(TABLA.map((e) => [`${e.regla} en ${e.supuesto}`, e] as const))('regla %s', (_n, e) => {
  it('no está activa en la solución y se activa con el cambio', () => {
    const s = datosDeReferencia.supuestos.find((x) => x.id === e.supuesto);
    if (!s) throw new Error(`No existe el supuesto ${e.supuesto}`);
    const original = { escenario: s.escenario, diseno: s.solucion };
    expect(activa(original, e)).toBe(false);
    expect(activa(e.cambio(original), e)).toBe(true);
  });
});

describe('cobertura', () => {
  it('cada regla se prueba en dos supuestos distintos como mínimo', () => {
    const porRegla = new Map<string, Set<string>>();
    for (const e of TABLA) porRegla.set(e.regla, (porRegla.get(e.regla) ?? new Set()).add(e.supuesto));
    const reglas = [
      'FUENTE_NECESARIA', 'CICLO', 'NODO_SUELTO', 'NODO_SIN_APORTE', 'ANALITICA_SIN_MODELO', 'ENLACE_FORMATO', 'ENLACE_MODO', 'ENLACE_FORMATO_DESACONSEJADO', 'ENLACE_CONTINUO_DESACONSEJADO', 'FUENTE_A_CONSUMO', 'REFERENCIA_INEXISTENTE', 'REQUISITO_3',
      ...Array.from({ length: 14 }, (_, i) => `A${String(i + 1).padStart(2, '0')}`),
      'retencion_maxima', 'controles', 'seudonimizacion_antes_de_almacenar', 'minimizacion_en_origen',
      'supervision_humana', 'copia_programada', 'tratamiento', 'declaracion',
    ];
    for (const r of reglas) expect(porRegla.get(r)?.size ?? 0, r).toBeGreaterThanOrEqual(2);
  });
});
