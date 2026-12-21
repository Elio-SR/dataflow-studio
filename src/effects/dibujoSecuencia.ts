import type { Cuadro } from '../playback';
import type { Vista } from './capaFlujo';
import { puntoEnDistancia, type Trazado } from './trazados';

const RADIO = 4;
/** Desde qué parte del cable empieza a caer una partícula perdida */
const INICIO_CAIDA = 0.75;
const CAIDA_MAXIMA = 40;

export interface ImagenesFlujo {
  readonly normal: CanvasImageSource;
  readonly perdida: CanvasImageSource;
}

export interface OpcionesCuadro {
  readonly vista: Vista;
  readonly densidad: number;
  readonly anchoCss: number;
  readonly altoCss: number;
}

export const claveTramo = (de: string, a: string): string => `${de}>${a}`;

/** Dibuja un cuadro de la secuencia. Devuelve cuántas partículas ha dibujado. */
export function dibujarCuadro(
  ctx: CanvasRenderingContext2D,
  imagenes: ImagenesFlujo,
  trazados: ReadonlyMap<string, Trazado>,
  cuadro: Cuadro,
  opciones: OpcionesCuadro,
): number {
  const { vista, densidad, anchoCss, altoCss } = opciones;
  ctx.setTransform(densidad, 0, 0, densidad, 0, 0);
  ctx.clearRect(0, 0, anchoCss, altoCss);
  ctx.setTransform(densidad * vista.zoom, 0, 0, densidad * vista.zoom, densidad * vista.x, densidad * vista.y);

  let dibujadas = 0;
  const lado = RADIO * 2;
  for (const tramo of cuadro.tramos) {
    const trazado = trazados.get(claveTramo(tramo.de, tramo.a));
    if (!trazado) continue;
    for (const p of tramo.particulas) {
      const punto = puntoEnDistancia(trazado, p.progreso * trazado.longitud);
      // La partícula perdida cae fuera del cable antes de llegar al destino.
      const caida = p.perdida && p.progreso > INICIO_CAIDA ? ((p.progreso - INICIO_CAIDA) / (1 - INICIO_CAIDA)) * CAIDA_MAXIMA : 0;
      ctx.drawImage(p.perdida ? imagenes.perdida : imagenes.normal, punto.x - RADIO, punto.y - RADIO + caida, lado, lado);
      dibujadas += 1;
    }
  }
  return dibujadas;
}
