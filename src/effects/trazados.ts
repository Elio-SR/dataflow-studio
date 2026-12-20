export interface Punto {
  readonly x: number;
  readonly y: number;
}

export interface Trazado {
  readonly puntos: readonly Punto[];
  /** Distancia desde el inicio hasta cada punto, en coordenadas del lienzo. */
  readonly acumuladas: readonly number[];
  readonly longitud: number;
}

/** Suficiente para que la polilínea no se distinga de la curva con zoom 2. */
export const SEGMENTOS_CABLE = 32;

/** Curvatura de los cables, la misma que usa React Flow por defecto. */
const CURVATURA = 0.25;

export function crearTrazado(puntos: readonly Punto[]): Trazado {
  if (puntos.length < 2) {
    throw new Error('Un trazado necesita al menos dos puntos.');
  }
  const acumuladas: number[] = [0];
  let longitud = 0;
  for (let i = 1; i < puntos.length; i += 1) {
    const a = puntos[i - 1] as Punto;
    const b = puntos[i] as Punto;
    longitud += Math.hypot(b.x - a.x, b.y - a.y);
    acumuladas.push(longitud);
  }
  return { puntos, acumuladas, longitud };
}

export function puntoEnDistancia(trazado: Trazado, distancia: number): Punto {
  const { puntos, acumuladas, longitud } = trazado;
  const primero = puntos[0] as Punto;
  const ultimo = puntos[puntos.length - 1] as Punto;
  if (distancia <= 0 || longitud === 0) return primero;
  if (distancia >= longitud) return ultimo;

  // Búsqueda binaria del tramo: el primer índice cuya distancia acumulada supera la pedida.
  let bajo = 1;
  let alto = acumuladas.length - 1;
  while (bajo < alto) {
    const medio = (bajo + alto) >> 1;
    if ((acumuladas[medio] as number) < distancia) bajo = medio + 1;
    else alto = medio;
  }
  const a = puntos[bajo - 1] as Punto;
  const b = puntos[bajo] as Punto;
  const inicioTramo = acumuladas[bajo - 1] as number;
  const largoTramo = (acumuladas[bajo] as number) - inicioTramo;
  const t = largoTramo === 0 ? 0 : (distancia - inicioTramo) / largoTramo;
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}

function desplazamientoControl(distancia: number): number {
  return distancia >= 0 ? 0.5 * distancia : CURVATURA * 25 * Math.sqrt(-distancia);
}

/**
 * Cable bezier de un puerto de salida a la derecha a uno de entrada a la izquierda.
 * El SVG y la capa de partículas dibujan esta misma lista de puntos, así que las
 * partículas no pueden separarse del cable por diferencias de cálculo.
 */
export function trazadoCable(sx: number, sy: number, tx: number, ty: number): Trazado {
  const c1x = sx + desplazamientoControl(tx - sx);
  const c2x = tx - desplazamientoControl(tx - sx);
  const puntos: Punto[] = [];
  for (let i = 0; i <= SEGMENTOS_CABLE; i += 1) {
    const t = i / SEGMENTOS_CABLE;
    const u = 1 - t;
    const a = u * u * u;
    const b = 3 * u * u * t;
    const c = 3 * u * t * t;
    const d = t * t * t;
    puntos.push({
      x: a * sx + b * c1x + c * c2x + d * tx,
      y: a * sy + b * sy + c * ty + d * ty,
    });
  }
  return crearTrazado(puntos);
}

export function rutaSvg(trazado: Trazado): string {
  return trazado.puntos.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x},${p.y}`).join(' ');
}
