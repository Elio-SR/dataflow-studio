import { trazadoCable, type Trazado } from './trazados';

export interface ExtremosCable {
  readonly id: string;
  readonly sx: number;
  readonly sy: number;
  readonly tx: number;
  readonly ty: number;
}

interface Entrada {
  extremos: ExtremosCable;
  trazado: Trazado;
}

function mismosExtremos(a: ExtremosCable, b: ExtremosCable): boolean {
  return a.sx === b.sx && a.sy === b.sy && a.tx === b.tx && a.ty === b.ty;
}

/** Guarda el trazado de cada cable y solo lo recalcula cuando se mueve uno de sus extremos. */
export class CacheTrazados {
  private readonly entradas = new Map<string, Entrada>();

  /** Devuelve cuántos cables se han recalculado. */
  actualizar(cables: readonly ExtremosCable[]): number {
    let recalculados = 0;
    const vigentes = new Set<string>();
    for (const extremos of cables) {
      vigentes.add(extremos.id);
      const actual = this.entradas.get(extremos.id);
      if (actual && mismosExtremos(actual.extremos, extremos)) continue;
      this.entradas.set(extremos.id, {
        extremos,
        trazado: trazadoCable(extremos.sx, extremos.sy, extremos.tx, extremos.ty),
      });
      recalculados += 1;
    }
    for (const id of this.entradas.keys()) {
      if (!vigentes.has(id)) this.entradas.delete(id);
    }
    return recalculados;
  }

  obtener(id: string): Trazado | undefined {
    return this.entradas.get(id)?.trazado;
  }

  get tamano(): number {
    return this.entradas.size;
  }

  *trazados(): IterableIterator<[string, Trazado]> {
    for (const [id, entrada] of this.entradas) yield [id, entrada.trazado];
  }
}
