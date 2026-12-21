import type { Arista, Catalogo, CodigoRegla, Componente, Diseno, Escenario, Estructura, Formato } from '../domain';
import { capaDe, crearGrafo, type Grafo } from './grafo';

export interface ProblemaEnlace {
  readonly estado: 'aviso' | 'error';
  readonly regla: CodigoRegla;
  /** Formato que causa el problema, si lo hay */
  readonly formato?: Formato | undefined;
}

/** Con problemas, `regla` y `formato` son los del más grave; `problemas` los recoge todos. */
export type EstadoEnlace =
  | { readonly estado: 'ok' }
  | (ProblemaEnlace & { readonly problemas: readonly ProblemaEnlace[] });

const FORMATO_DE_ESTRUCTURA: Record<Estructura, Formato> = {
  estructurado: 'tabla',
  semiestructurado: 'semiestructurado',
  no_estructurado: 'binario',
};

interface Salida {
  readonly formatos: ReadonlySet<Formato>;
  /** El flujo llega sin pausas: no ha pasado por ningún almacén ni proceso por lotes */
  readonly continuo: boolean;
}

/** Un componente sin modos o con los modos batch y stream trabaja al ritmo de lo que recibe. */
function esContinuo(c: Componente, entradaContinua: boolean): boolean {
  const modos = c.modos;
  if (!modos) return false;
  if (modos.every((m) => m !== 'batch')) return true;
  return modos.includes('stream') && entradaContinua;
}

function transformar(c: Componente, formatos: ReadonlySet<Formato>): Set<Formato> {
  const salidas = c.salidas;
  if (!salidas) return new Set(formatos);
  return new Set([...formatos].map((f) => (salidas.includes(f) ? f : (salidas[0] as Formato))));
}

/** Formato y ritmo con que sale cada vértice, siguiendo las aristas de flujo. */
export function salidasDelGrafo(catalogo: Catalogo, escenario: Escenario, g: Grafo): Map<string, Salida> {
  const salidas = new Map<string, Salida>();
  for (const f of escenario.fuentes) salidas.set(f.id, { formatos: new Set([FORMATO_DE_ESTRUCTURA[f.estructura]]), continuo: false });
  const orden = g.orden ?? [...g.fuentes, ...g.nodos.keys()];
  for (const v of orden) {
    const nodo = g.nodos.get(v);
    const comp = nodo && catalogo.componentes.get(nodo.componente);
    if (!comp) continue;
    const llegan = new Set<Formato>();
    let continuo = false;
    for (const a of g.predecesores.get(v) ?? []) {
      const s = a.tipo === 'flujo' ? salidas.get(a.de) : undefined;
      if (!s) continue;
      for (const f of s.formatos) llegan.add(f);
      continuo = continuo || s.continuo;
    }
    salidas.set(v, { formatos: transformar(comp, llegan), continuo: esContinuo(comp, continuo) });
  }
  return salidas;
}

/** Sección 9, reglas de enlace. Solo las aristas de flujo transportan datos. */
export function revisarArista(catalogo: Catalogo, g: Grafo, salidas: ReadonlyMap<string, Salida>, arista: Arista): ProblemaEnlace[] {
  if (arista.tipo !== 'flujo') return [];
  const destino = g.nodos.get(arista.a);
  const comp = destino && catalogo.componentes.get(destino.componente);
  if (!comp) return [];
  if (g.fuentes.has(arista.de) && capaDe(catalogo, comp.id) === 'consumo') return [{ estado: 'error', regla: 'FUENTE_A_CONSUMO' }];
  const s = salidas.get(arista.de);
  if (!s) return [];
  const problemas: ProblemaEnlace[] = [];
  const noAdmitido = [...s.formatos].find((f) => !comp.entradas.includes(f));
  if (noAdmitido) problemas.push({ estado: 'error', regla: 'ENLACE_FORMATO', formato: noAdmitido });
  if (s.continuo && comp.modos?.every((m) => m === 'batch')) problemas.push({ estado: 'error', regla: 'ENLACE_MODO' });
  const desaconsejado = [...s.formatos].find((f) => comp.entradas_desaconsejadas?.includes(f));
  if (desaconsejado) problemas.push({ estado: 'aviso', regla: 'ENLACE_FORMATO_DESACONSEJADO', formato: desaconsejado });
  if (s.continuo && comp.continuo_desaconsejado) problemas.push({ estado: 'aviso', regla: 'ENLACE_CONTINUO_DESACONSEJADO' });
  return problemas;
}

/** Estado que tendría una arista al conectarla, antes de añadirla al diseño. */
export function estadoEnlace(catalogo: Catalogo, escenario: Escenario, diseno: Diseno, arista: Arista): EstadoEnlace {
  const yaEsta = diseno.aristas.some((x) => x.de === arista.de && x.a === arista.a && x.tipo === arista.tipo);
  const g = crearGrafo(escenario, yaEsta ? diseno : { ...diseno, aristas: [...diseno.aristas, arista] });
  const problemas = revisarArista(catalogo, g, salidasDelGrafo(catalogo, escenario, g), arista);
  const principal = problemas.find((p) => p.estado === 'error') ?? problemas[0];
  return principal ? { ...principal, problemas } : { estado: 'ok' };
}
