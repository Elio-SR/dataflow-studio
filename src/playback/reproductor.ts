export type Velocidad = 0.5 | 1 | 2 | 4;

export interface EstadoReproductor {
  /** Segundos reales desde el inicio de la secuencia */
  readonly t: number;
  readonly velocidad: Velocidad;
  readonly enPausa: boolean;
}

export const iniciar = (): EstadoReproductor => ({ t: 0, velocidad: 1, enPausa: false });

export function avanzar(e: EstadoReproductor, dtS: number, duracionS: number): EstadoReproductor {
  if (e.enPausa) return e;
  const t = Math.min(duracionS, e.t + dtS * e.velocidad);
  return { ...e, t, enPausa: t >= duracionS };
}

export const repetir = (e: EstadoReproductor): EstadoReproductor => ({ ...e, t: 0, enPausa: false });

export const verAlInstante = (e: EstadoReproductor, duracionS: number): EstadoReproductor => ({ ...e, t: duracionS, enPausa: true });
