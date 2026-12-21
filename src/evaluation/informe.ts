import type { CodigoRegla, Escenario, RequisitoGobierno } from '../domain';
import type { ResultadoEvaluacion } from './evaluar';
import { PESOS, RESTA_SIN_APORTE, RESTA_SIN_APORTE_MAXIMA } from './evaluar';

/** Sección 11: requisitos incumplidos, pérdida de datos, SLA, gobierno, coste y mejoras */
export const ORDEN_CATEGORIAS = ['requisito', 'perdida', 'sla', 'gobierno', 'coste', 'mejora'] as const;
export type Categoria = (typeof ORDEN_CATEGORIAS)[number];

export interface EntradaInforme {
  readonly categoria: Categoria;
  readonly codigo: CodigoRegla | 'REQUISITO_3' | 'COSTE' | 'GOBIERNO' | 'PERDIDA' | 'SLA';
  /** Nodos, fuentes u objetivos implicados */
  readonly elementos: readonly string[];
  /** Puntos que cuesta en la nota */
  readonly puntos?: number | undefined;
  /** Un requisito incumplido no resta puntos: deja la nota en 59 como máximo */
  readonly limitaA59?: boolean | undefined;
  readonly requisito?: RequisitoGobierno | undefined;
}

const REQUISITO_DE_REGLA: Partial<Record<CodigoRegla, 1 | 2 | 4>> = {
  FUENTE_NECESARIA: 1,
  A07: 2,
  A14: 4,
};
const ERRORES_DE_DISENO = new Set<CodigoRegla>(['CICLO', 'REFERENCIA_INEXISTENTE', 'FUENTE_A_CONSUMO', 'ANALITICA_SIN_MODELO', 'ENLACE_FORMATO', 'ENLACE_MODO']);
const DE_PERDIDA = new Set<CodigoRegla>(['A03']);
const DE_SLA = new Set<CodigoRegla>(['A01']);

/** Hallazgos ordenados por importancia, con lo que cuesta cada uno. El informe muestra los tres primeros. */
export function construirInforme(escenario: Escenario, r: ResultadoEvaluacion): EntradaInforme[] {
  const { evaluacion, simulacion, validacion } = r;
  const { F, L, C, G } = evaluacion.dimensiones;
  const entradas: EntradaInforme[] = [];
  const hallazgos = validacion.hallazgos;
  const incumplidos = new Set(evaluacion.requisitosIncumplidos);

  for (const h of hallazgos) {
    const req = REQUISITO_DE_REGLA[h.regla];
    if ((req && incumplidos.has(req)) || ERRORES_DE_DISENO.has(h.regla)) {
      entradas.push({ categoria: 'requisito', codigo: h.regla, elementos: h.elementos, limitaA59: req !== undefined || undefined });
    }
  }
  if (incumplidos.has(3)) {
    for (const o of escenario.objetivos) {
      const res = simulacion.objetivos.find((x) => x.id === o.id);
      if (res?.alcanzable && (res.latencia > 2 * o.slaSegundos || 1 - res.entrega > 0.01)) {
        entradas.push({ categoria: 'requisito', codigo: 'REQUISITO_3', elementos: [o.id], limitaA59: true });
      }
    }
  }

  // Lo que pierde cada dimensión se reparte entre los hallazgos que la explican.
  const repartir = (categoria: Categoria, puntos: number, propios: readonly { codigo: EntradaInforme['codigo']; elementos: readonly string[] }[], generico: EntradaInforme['codigo']) => {
    if (puntos <= 1e-9) {
      for (const p of propios) entradas.push({ categoria, ...p, puntos: 0 });
      return;
    }
    const lista = propios.length > 0 ? propios : [{ codigo: generico, elementos: [] }];
    for (const p of lista) entradas.push({ categoria, ...p, puntos: puntos / lista.length });
  };

  const deRegla = (conjunto: ReadonlySet<CodigoRegla>) => hallazgos.filter((h) => conjunto.has(h.regla)).map((h) => ({ codigo: h.regla, elementos: h.elementos }));
  repartir('perdida', PESOS.F * (100 - F), deRegla(DE_PERDIDA), 'PERDIDA');
  repartir('sla', PESOS.L * (100 - L), deRegla(DE_SLA), 'SLA');

  const pendientes = evaluacion.gobierno.filter((g) => !g.cumplido);
  for (const g of pendientes) {
    entradas.push({ categoria: 'gobierno', codigo: 'GOBIERNO', elementos: [], requisito: g.requisito, puntos: (PESOS.G * (100 - G)) / pendientes.length });
  }

  const sobredimension = hallazgos.filter((h) => h.regla === 'A12');
  const exceso = simulacion.costeTotal - escenario.presupuestoMes;
  const puntosC = PESOS.C * (100 - C);
  if (exceso > 0) entradas.push({ categoria: 'coste', codigo: 'COSTE', elementos: [], puntos: puntosC });
  for (const h of sobredimension) {
    // Con exceso de presupuesto, lo que falta de C ya está en el coste; si no, se debe a la sobredimensión.
    entradas.push({ categoria: 'mejora', codigo: 'A12', elementos: h.elementos, puntos: exceso > 0 ? 0 : puntosC / sobredimension.length });
  }

  const sinAporte = hallazgos.filter((h) => h.regla === 'NODO_SIN_APORTE' || h.regla === 'NODO_SUELTO');
  let restante = RESTA_SIN_APORTE_MAXIMA;
  for (const h of sinAporte) {
    const puntos = Math.min(RESTA_SIN_APORTE, restante);
    restante -= puntos;
    entradas.push({ categoria: 'mejora', codigo: h.regla, elementos: h.elementos, puntos });
  }

  const yaIncluidos = new Set<CodigoRegla>([...DE_PERDIDA, ...DE_SLA, ...ERRORES_DE_DISENO, 'A12', 'NODO_SIN_APORTE', 'NODO_SUELTO', 'FUENTE_NECESARIA', 'A07', 'A14']);
  for (const h of hallazgos) {
    if (!yaIncluidos.has(h.regla)) entradas.push({ categoria: 'mejora', codigo: h.regla, elementos: h.elementos, puntos: 0 });
  }

  const rango = (c: Categoria) => ORDEN_CATEGORIAS.indexOf(c);
  return entradas
    .map((e, i) => ({ e, i }))
    .sort((a, b) => rango(a.e.categoria) - rango(b.e.categoria) || (b.e.puntos ?? 0) - (a.e.puntos ?? 0) || a.i - b.i)
    .map(({ e }) => e);
}
