import { useMemo } from 'react';
import { BaseEdge, type EdgeProps } from '@xyflow/react';
import { rutaSvg, trazadoCable } from '../../effects/trazados';

export function CablePrueba({ sourceX, sourceY, targetX, targetY }: EdgeProps) {
  const ruta = useMemo(
    () => rutaSvg(trazadoCable(sourceX, sourceY, targetX, targetY)),
    [sourceX, sourceY, targetX, targetY],
  );
  return <BaseEdge path={ruta} style={{ stroke: '#64748b', strokeWidth: 2 }} />;
}
