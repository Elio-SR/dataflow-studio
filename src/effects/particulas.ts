import { puntoEnDistancia, type Punto, type Trazado } from './trazados';

/**
 * Posición de cada partícula de un cable en el instante `segundos`.
 * Depende solo de sus argumentos: el mismo instante da siempre el mismo dibujo.
 */
export function posicionesParticulas(
  trazado: Trazado,
  cantidad: number,
  segundos: number,
  velocidadPorSegundo: number,
): Punto[] {
  const { longitud } = trazado;
  const posiciones: Punto[] = [];
  for (let i = 0; i < cantidad; i += 1) {
    const inicio = (i / cantidad) * longitud;
    const recorrido = inicio + velocidadPorSegundo * segundos;
    const distancia = longitud === 0 ? 0 : ((recorrido % longitud) + longitud) % longitud;
    posiciones.push(puntoEnDistancia(trazado, distancia));
  }
  return posiciones;
}
