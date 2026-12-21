import type { Catalogo, Diseno, Escenario } from '../domain';
import { crearGrafo, nodosDelObjetivo } from './grafo';

export type Patron = 'etl' | 'elt' | 'streaming' | 'batch_y_streaming';

/** Ventana desde la que un camino deja de ser continuo */
const VENTANA_LOTE_S = 3600;
/** Limpian o protegen, pero no cambian la forma del dato */
const PREPARACION = new Set(['calidad', 'anonimizacion_seudonimizacion']);

export interface PatronObjetivo {
  readonly objetivo: string;
  readonly patron: Patron;
}

/**
 * Sección 6, patrones reconocidos, para los caminos completos.
 * Streaming: el camino tiene una pieza continua y ninguna que trabaje por lotes ni con ventana de una hora o más.
 * ETL: se transforma antes de guardar. ELT: se guarda y después se transforma.
 */
export function patronesReconocidos(catalogo: Catalogo, escenario: Escenario, diseno: Diseno): { porObjetivo: PatronObjetivo[]; diseno: Patron[] } {
  const g = crearGrafo(escenario, diseno);
  const orden = g.orden ?? [];
  const porObjetivo: PatronObjetivo[] = [];
  for (const o of escenario.objetivos) {
    const enCamino = nodosDelObjetivo(g, o.fuenteDisparo, o.consumidor);
    if (!enCamino.has(o.consumidor)) continue;
    const camino = orden.filter((v) => enCamino.has(v)).map((v) => g.nodos.get(v)).filter((n) => n !== undefined);
    const comp = (c: string) => catalogo.componentes.get(c);
    const continuo = camino.some((n) => comp(n.componente)?.modos?.every((m) => m !== 'batch'));
    const lote = camino.some((n) => n.ventana_s >= VENTANA_LOTE_S || comp(n.componente)?.modos?.every((m) => m === 'batch'));
    if (continuo && !lote) {
      porObjetivo.push({ objetivo: o.id, patron: 'streaming' });
      continue;
    }
    const almacen = camino.findIndex((n) => comp(n.componente)?.capa === 'almacenamiento');
    const transformacion = camino.findIndex((n) => comp(n.componente)?.capa === 'procesamiento' && !PREPARACION.has(n.componente));
    if (almacen < 0 || transformacion < 0) continue;
    porObjetivo.push({ objetivo: o.id, patron: transformacion < almacen ? 'etl' : 'elt' });
  }
  const unicos = [...new Set(porObjetivo.map((p) => p.patron))];
  const combinado = unicos.includes('streaming') && (unicos.includes('etl') || unicos.includes('elt'));
  return { porObjetivo, diseno: combinado ? [...unicos, 'batch_y_streaming'] : unicos };
}
