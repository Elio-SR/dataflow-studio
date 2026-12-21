import { BaseEdge, EdgeLabelRenderer, type Edge, type EdgeProps } from '@xyflow/react';
import { useMemo } from 'react';
import { puntoEnDistancia, rutaSvg, trazadoCable } from '../../effects/trazados';

export interface DatosCable extends Record<string, unknown> {
  readonly etiqueta: string;
  readonly estado: 'ok' | 'aviso' | 'error';
  readonly contexto: boolean;
  readonly descripcion: string;
  readonly alQuitar: () => void;
}

export type CableJuegoTipo = Edge<DatosCable, 'cable'>;

const ESTILO = { ok: '#475569', aviso: '#b45309', error: '#b91c1c' } as const;

export function CableJuego({ sourceX, sourceY, targetX, targetY, data, selected }: EdgeProps<CableJuegoTipo>) {
  const trazado = useMemo(() => trazadoCable(sourceX, sourceY, targetX, targetY), [sourceX, sourceY, targetX, targetY]);
  const medio = puntoEnDistancia(trazado, trazado.longitud / 2);
  const estado = data?.estado ?? 'ok';
  return (
    <>
      <BaseEdge
        path={rutaSvg(trazado)}
        style={{ stroke: ESTILO[estado], strokeWidth: selected ? 3.5 : 2, strokeDasharray: data?.contexto ? '6 4' : undefined }}
      />
      {data && (data.etiqueta || selected) && (
        <EdgeLabelRenderer>
          <div
            className="nodrag nopan pointer-events-none absolute flex flex-col items-center gap-0.5"
            style={{ transform: `translate(-50%, -50%) translate(${medio.x}px, ${medio.y}px)`, zIndex: 1000 }}
          >
            {data.etiqueta && (
              <span className="rounded bg-white/90 px-1 text-[10px] leading-tight text-slate-800 shadow-sm">
                {estado === 'aviso' && <span aria-hidden="true">⚠ </span>}
                {data.etiqueta}
              </span>
            )}
            {selected && (
              <button
                type="button"
                onClick={data.alQuitar}
                aria-label={`Quitar la conexión de ${data.descripcion}`}
                className="pointer-events-auto rounded border-2 border-red-800 bg-white px-1.5 text-xs font-semibold text-red-900 shadow"
              >
                ✕ Quitar
              </button>
            )}
          </div>
        </EdgeLabelRenderer>
      )}
    </>
  );
}
