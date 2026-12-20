import type { Arista, Catalogo, Diseno, Escenario } from '../domain';

export interface Grafo {
  readonly fuentes: ReadonlySet<string>;
  readonly nodos: ReadonlyMap<string, Diseno['nodos'][number]>;
  readonly sucesoresFlujo: ReadonlyMap<string, readonly string[]>;
  readonly predecesores: ReadonlyMap<string, readonly Arista[]>;
  readonly sucesores: ReadonlyMap<string, readonly Arista[]>;
  /** Orden topológico por flujo, o null si hay un ciclo */
  readonly orden: readonly string[] | null;
}

export function crearGrafo(escenario: Escenario, diseno: Diseno): Grafo {
  const fuentes = new Set(escenario.fuentes.map((f) => f.id));
  const nodos = new Map(diseno.nodos.map((n) => [n.id, n]));
  const existe = (id: string) => fuentes.has(id) || nodos.has(id);
  const validas = diseno.aristas.filter((a) => existe(a.de) && existe(a.a));
  const sucesoresFlujo = new Map<string, string[]>();
  const predecesores = new Map<string, Arista[]>();
  const sucesores = new Map<string, Arista[]>();
  for (const a of validas) {
    if (a.tipo === 'flujo') sucesoresFlujo.set(a.de, [...(sucesoresFlujo.get(a.de) ?? []), a.a]);
    predecesores.set(a.a, [...(predecesores.get(a.a) ?? []), a]);
    sucesores.set(a.de, [...(sucesores.get(a.de) ?? []), a]);
  }

  const vertices = [...fuentes, ...nodos.keys()];
  const grado = new Map(vertices.map((v) => [v, 0]));
  for (const [, destinos] of sucesoresFlujo) for (const d of destinos) grado.set(d, (grado.get(d) ?? 0) + 1);
  const cola = vertices.filter((v) => grado.get(v) === 0);
  const orden: string[] = [];
  while (cola.length > 0) {
    const v = cola.shift() as string;
    orden.push(v);
    for (const w of sucesoresFlujo.get(v) ?? []) {
      grado.set(w, (grado.get(w) ?? 0) - 1);
      if (grado.get(w) === 0) cola.push(w);
    }
  }
  return { fuentes, nodos, sucesoresFlujo, predecesores, sucesores, orden: orden.length === vertices.length ? orden : null };
}

/** Vértices alcanzables desde `inicio`. Con `contexto`, también por aristas de contexto. */
export function alcanzables(g: Grafo, inicio: string, contexto: boolean): Set<string> {
  const vistos = new Set<string>([inicio]);
  const pila = [inicio];
  while (pila.length > 0) {
    const v = pila.pop() as string;
    for (const a of g.sucesores.get(v) ?? []) {
      if (!contexto && a.tipo !== 'flujo') continue;
      if (!vistos.has(a.a)) {
        vistos.add(a.a);
        pila.push(a.a);
      }
    }
  }
  return vistos;
}

/** Vértices desde los que se llega a `fin`. */
export function antecesores(g: Grafo, fin: string, contexto: boolean): Set<string> {
  const vistos = new Set<string>([fin]);
  const pila = [fin];
  while (pila.length > 0) {
    const v = pila.pop() as string;
    for (const a of g.predecesores.get(v) ?? []) {
      if (!contexto && a.tipo !== 'flujo') continue;
      if (!vistos.has(a.de)) {
        vistos.add(a.de);
        pila.push(a.de);
      }
    }
  }
  return vistos;
}

/** Nodos que están en algún camino de flujo entre la fuente y el consumidor de un objetivo. */
export function nodosDelObjetivo(g: Grafo, fuente: string, consumidor: string): Set<string> {
  const desde = alcanzables(g, fuente, false);
  const hasta = antecesores(g, consumidor, false);
  return new Set([...desde].filter((v) => hasta.has(v) && g.nodos.has(v)));
}

/**
 * Nodos que aportan a algún objetivo: están en un camino, de flujo o de contexto, entre una de sus fuentes
 * necesarias y su consumidor. Un nodo sin entradas que da contexto a un nodo que aporta también aporta,
 * porque su función no es transportar datos (por ejemplo, la supervisión humana).
 */
export function nodosQueAportan(escenario: Escenario, g: Grafo): Set<string> {
  const aportan = new Set<string>();
  for (const o of escenario.objetivos) {
    const hasta = antecesores(g, o.consumidor, true);
    for (const f of o.fuentesNecesarias) {
      for (const v of alcanzables(g, f, true)) if (hasta.has(v) && g.nodos.has(v)) aportan.add(v);
    }
  }
  let cambia = true;
  while (cambia) {
    cambia = false;
    for (const id of g.nodos.keys()) {
      if (aportan.has(id) || (g.predecesores.get(id)?.length ?? 0) > 0) continue;
      const salidas = g.sucesores.get(id) ?? [];
      if (salidas.length > 0 && salidas.every((a) => a.tipo === 'contexto') && salidas.some((a) => aportan.has(a.a))) {
        aportan.add(id);
        cambia = true;
      }
    }
  }
  return aportan;
}

export function capaDe(catalogo: Catalogo, componente: string): string | undefined {
  return catalogo.componentes.get(componente)?.capa;
}

export interface MarcaPersonal {
  /** Llegan datos personales al nodo */
  readonly personal: boolean;
  /** Todos los datos personales que llegan están seudonimizados */
  readonly seudonimizados: boolean;
}

/** La marca de datos personales viaja por las aristas de flujo hasta que un nodo la transforma (sección 9). */
export function marcasPersonales(escenario: Escenario, g: Grafo): Map<string, MarcaPersonal> {
  const entrada = new Map<string, MarcaPersonal>();
  const salida = new Map<string, MarcaPersonal>();
  for (const f of escenario.fuentes) {
    salida.set(f.id, { personal: f.datos_personales !== 'no', seudonimizados: f.seudonimizada_en_origen === true });
  }
  const orden = g.orden ?? [...g.fuentes, ...g.nodos.keys()];
  for (const v of orden) {
    const nodo = g.nodos.get(v);
    if (!nodo) continue;
    let personal = false;
    let seudonimizados = true;
    for (const a of g.predecesores.get(v) ?? []) {
      if (a.tipo !== 'flujo') continue;
      const m = salida.get(a.de);
      if (m?.personal) {
        personal = true;
        seudonimizados = seudonimizados && m.seudonimizados;
      }
    }
    const marca = { personal, seudonimizados: personal && seudonimizados };
    entrada.set(v, marca);
    if (nodo.tratamientos?.includes('anonimizacion')) salida.set(v, { personal: false, seudonimizados: false });
    else if (nodo.componente === 'anonimizacion_seudonimizacion') salida.set(v, { personal, seudonimizados: personal });
    else salida.set(v, marca);
  }
  return entrada;
}
