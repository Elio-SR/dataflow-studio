import type { Hallazgo, RequisitoGobierno } from './tipos';

export interface ResultadoNodo {
  readonly id: string;
  /** Demanda en pico, MB/s */
  readonly demandaMb: number;
  /** Demanda en pico, eventos/s */
  readonly demandaEv: number;
  /** Volumen diario de entrada, MB */
  readonly volumenDiaMb: number;
  readonly capacidadMb: number;
  readonly capacidadEv: number;
  readonly utilizacion: number;
  /** Fracción perdida en el nodo, de 0 a 1 */
  readonly perdida: number;
  /** Espera añadida por el buffer, s */
  readonly espera: number;
  /** Latencia del nodo en el camino: base, ventana, espera y lote, s */
  readonly latencia: number;
  readonly disponibilidad: number;
  readonly costeNodo: number;
  readonly costeAlmacenamiento: number;
}

export interface ResultadoObjetivo {
  readonly id: string;
  readonly latencia: number;
  readonly camino: readonly string[];
  readonly disponibilidad: number;
  /** Fracción de datos que llega por el camino, de 0 a 1 */
  readonly entrega: number;
  readonly alcanzable: boolean;
}

export interface ResultadoSimulacion {
  readonly nodos: ReadonlyMap<string, ResultadoNodo>;
  readonly objetivos: readonly ResultadoObjetivo[];
  readonly costeNodos: number;
  readonly costeAlmacenamiento: number;
  readonly costeTotal: number;
  readonly utilizacionMaxima: number;
  /** Mayor pérdida de un nodo */
  readonly perdida: number;
}

export interface ResultadoValidacion {
  readonly hallazgos: readonly Hallazgo[];
}

export interface EstadoGobierno {
  readonly requisito: RequisitoGobierno;
  readonly cumplido: boolean;
}

export interface Evaluacion {
  readonly nota: number;
  readonly estrellas: 0 | 1 | 2 | 3;
  readonly aprobado: boolean;
  readonly requisitosIncumplidos: readonly (1 | 2 | 3 | 4)[];
  readonly dimensiones: { readonly F: number; readonly L: number; readonly C: number; readonly G: number };
  readonly gobierno: readonly EstadoGobierno[];
}
