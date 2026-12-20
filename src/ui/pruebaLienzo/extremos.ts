import type { Edge, InternalNode } from '@xyflow/react';
import type { ExtremosCable } from '../../effects/cacheTrazados';

/**
 * Misma cuenta que hace React Flow para colocar el extremo de un cable:
 * salida en el centro del borde derecho del puerto y entrada en el del izquierdo.
 */
export function extremosArista(
  nodos: ReadonlyMap<string, InternalNode>,
  arista: Edge,
): ExtremosCable | null {
  const origen = nodos.get(arista.source);
  const destino = nodos.get(arista.target);
  const salida = origen?.internals.handleBounds?.source?.[0];
  const entrada = destino?.internals.handleBounds?.target?.[0];
  if (!origen || !destino || !salida || !entrada) return null;
  const po = origen.internals.positionAbsolute;
  const pd = destino.internals.positionAbsolute;
  return {
    id: arista.id,
    sx: po.x + salida.x + salida.width,
    sy: po.y + salida.y + salida.height / 2,
    tx: pd.x + entrada.x,
    ty: pd.y + entrada.y + entrada.height / 2,
  };
}
