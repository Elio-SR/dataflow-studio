import { posicionesParticulas } from './particulas';
import type { Trazado } from './trazados';

export interface Vista {
  readonly x: number;
  readonly y: number;
  readonly zoom: number;
}

export interface OpcionesDibujo {
  readonly vista: Vista;
  /** Densidad de la pantalla ya limitada a 2. */
  readonly densidad: number;
  readonly anchoCss: number;
  readonly altoCss: number;
  readonly segundos: number;
  readonly particulasPorCable: number;
  readonly velocidad: number;
  /** Dibuja también la polilínea de cada cable para comprobar a simple vista que coincide con el SVG. */
  readonly comprobacion: boolean;
}

const RADIO_PARTICULA = 4;

/** Imagen de la partícula preparada una sola vez, para no calcular degradados en cada fotograma. */
export function crearImagenParticula(densidad: number, color = '56, 189, 248'): HTMLCanvasElement {
  const escala = densidad * 2;
  const lado = Math.ceil(RADIO_PARTICULA * 2 * escala);
  const lienzo = document.createElement('canvas');
  lienzo.width = lado;
  lienzo.height = lado;
  const ctx = lienzo.getContext('2d');
  if (!ctx) return lienzo;
  const centro = lado / 2;
  const degradado = ctx.createRadialGradient(centro, centro, 0, centro, centro, centro);
  degradado.addColorStop(0, 'rgba(255, 255, 255, 1)');
  degradado.addColorStop(0.35, `rgba(${color}, 1)`);
  degradado.addColorStop(1, `rgba(${color}, 0)`);
  ctx.fillStyle = degradado;
  ctx.fillRect(0, 0, lado, lado);
  return lienzo;
}

export function dibujarCapaFlujo(
  ctx: CanvasRenderingContext2D,
  imagen: CanvasImageSource,
  trazados: Iterable<[string, Trazado]>,
  opciones: OpcionesDibujo,
): number {
  const { vista, densidad, anchoCss, altoCss } = opciones;
  ctx.setTransform(densidad, 0, 0, densidad, 0, 0);
  ctx.clearRect(0, 0, anchoCss, altoCss);
  ctx.setTransform(
    densidad * vista.zoom,
    0,
    0,
    densidad * vista.zoom,
    densidad * vista.x,
    densidad * vista.y,
  );

  let dibujadas = 0;
  const lado = RADIO_PARTICULA * 2;
  for (const [, trazado] of trazados) {
    if (opciones.comprobacion) {
      ctx.beginPath();
      trazado.puntos.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
      ctx.strokeStyle = 'rgba(217, 70, 239, 0.9)';
      ctx.lineWidth = 1 / vista.zoom;
      ctx.stroke();
    }
    const posiciones = posicionesParticulas(
      trazado,
      opciones.particulasPorCable,
      opciones.segundos,
      opciones.velocidad,
    );
    for (const p of posiciones) {
      ctx.drawImage(imagen, p.x - RADIO_PARTICULA, p.y - RADIO_PARTICULA, lado, lado);
      dibujadas += 1;
    }
  }
  return dibujadas;
}
