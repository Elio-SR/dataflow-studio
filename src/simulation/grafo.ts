import type { Arista } from '../domain';

/** Orden topológico de los vértices alcanzables por aristas de flujo. Devuelve null si hay un ciclo. */
export function ordenTopologico(vertices: readonly string[], aristas: readonly Arista[]): string[] | null {
  const entrada = new Map<string, number>(vertices.map((v) => [v, 0]));
  const salida = new Map<string, string[]>(vertices.map((v) => [v, []]));
  for (const a of aristas) {
    if (a.tipo !== 'flujo' || !entrada.has(a.de) || !entrada.has(a.a)) continue;
    entrada.set(a.a, (entrada.get(a.a) ?? 0) + 1);
    salida.get(a.de)?.push(a.a);
  }
  const pendientes = vertices.filter((v) => entrada.get(v) === 0);
  const orden: string[] = [];
  while (pendientes.length > 0) {
    const v = pendientes.shift() as string;
    orden.push(v);
    for (const w of salida.get(v) ?? []) {
      const restantes = (entrada.get(w) ?? 0) - 1;
      entrada.set(w, restantes);
      if (restantes === 0) pendientes.push(w);
    }
  }
  return orden.length === vertices.length ? orden : null;
}
