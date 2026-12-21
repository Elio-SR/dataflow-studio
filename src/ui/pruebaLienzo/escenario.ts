export interface NodoEscenario {
  readonly id: string;
  readonly etiqueta: string;
  readonly x: number;
  readonly y: number;
}

export interface AristaEscenario {
  readonly id: string;
  readonly origen: string;
  readonly destino: string;
}

export interface Escenario {
  readonly nodos: readonly NodoEscenario[];
  readonly aristas: readonly AristaEscenario[];
  readonly particulasPorArista: number;
}

export interface ParametrosEscenario {
  readonly columnas: number;
  readonly filas: number;
  readonly aristas: number;
  readonly particulasPorArista: number;
  readonly separacionX: number;
  readonly separacionY: number;
}

export const ESCENARIO_HITO_1: ParametrosEscenario = {
  columnas: 8,
  filas: 5,
  aristas: 60,
  particulasPorArista: 10,
  separacionX: 260,
  separacionY: 140,
};

const idNodo = (columna: number, fila: number): string => `n${columna}-${fila}`;

/**
 * Cuadrícula de nodos con conexiones de cada columna a la siguiente.
 * Primero une cada nodo con el de su misma fila; después, con la fila siguiente, y así
 * hasta completar las conexiones pedidas. No hay azar, para que cada medición sea comparable.
 */
export function crearEscenario(p: ParametrosEscenario): Escenario {
  const maximo = (p.columnas - 1) * p.filas * p.filas;
  if (p.aristas > maximo) {
    throw new Error(`Caben como mucho ${maximo} conexiones entre columnas.`);
  }

  const nodos: NodoEscenario[] = [];
  for (let columna = 0; columna < p.columnas; columna += 1) {
    for (let fila = 0; fila < p.filas; fila += 1) {
      nodos.push({
        id: idNodo(columna, fila),
        etiqueta: `Nodo ${columna * p.filas + fila + 1}`,
        x: columna * p.separacionX,
        y: fila * p.separacionY,
      });
    }
  }

  const aristas: AristaEscenario[] = [];
  for (let salto = 0; salto < p.filas && aristas.length < p.aristas; salto += 1) {
    for (let columna = 0; columna < p.columnas - 1 && aristas.length < p.aristas; columna += 1) {
      for (let fila = 0; fila < p.filas && aristas.length < p.aristas; fila += 1) {
        const origen = idNodo(columna, fila);
        const destino = idNodo(columna + 1, (fila + salto) % p.filas);
        aristas.push({ id: `${origen}>${destino}`, origen, destino });
      }
    }
  }

  return { nodos, aristas, particulasPorArista: p.particulasPorArista };
}
