import { Handle, Position, type Node, type NodeProps } from '@xyflow/react';
import { memo } from 'react';
import type { Capa } from '../../domain';
import type { EstadoOperacion } from '../../playback';
import { COLOR_CAPA, ESTADO_OPERACION, iniciales, NOMBRE_CAPA, SIMBOLO_CAPA, formatoPorcentaje } from './textos';

export interface DatosNodo extends Record<string, unknown> {
  readonly nombre: string;
  readonly capa: Capa | 'fuente';
  readonly detalle: string;
  readonly estado?: EstadoOperacion | undefined;
  readonly utilizacion?: number | undefined;
  readonly perdida?: number | undefined;
  readonly origenConexion: boolean;
}

export type NodoJuegoTipo = Node<DatosNodo, 'juego'>;

function NodoJuegoBase({ data, selected }: NodeProps<NodoJuegoTipo>) {
  const { capa } = data;
  const estado = data.estado ? ESTADO_OPERACION[data.estado] : undefined;
  return (
    <div
      className={`w-[190px] rounded-lg border-2 px-2 py-1.5 text-left shadow-sm ${COLOR_CAPA[capa]} ${selected ? 'ring-4 ring-slate-900/40' : ''} ${data.origenConexion ? 'outline-dashed outline-2 outline-offset-2 outline-slate-900' : ''}`}
    >
      {capa !== 'fuente' && <Handle type="target" position={Position.Left} className="!h-3 !w-3 !bg-slate-700" aria-label={`Entrada de ${data.nombre}`} />}
      <div className="flex items-center gap-2">
        <span aria-hidden="true" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-current bg-white text-xs font-bold">
          {iniciales(data.nombre)}
        </span>
        <div className="min-w-0">
          <div className="truncate text-sm font-semibold" title={data.nombre}>
            {data.nombre}
          </div>
          <div className="text-xs text-slate-700">
            <span aria-hidden="true">{SIMBOLO_CAPA[capa]} </span>
            {NOMBRE_CAPA[capa]} · {data.detalle}
          </div>
        </div>
      </div>
      {estado && (
        <div className={`mt-1 rounded px-1 text-xs font-medium ${data.estado === 'fallido' ? 'bg-red-100 text-red-900' : data.estado === 'degradado' ? 'bg-orange-100 text-orange-900' : 'bg-white/70 text-slate-800'}`}>
          <span aria-hidden="true">{estado.simbolo} </span>
          {estado.texto}
          {data.utilizacion !== undefined && ` · uso ${formatoPorcentaje(data.utilizacion, 0)}`}
          {data.perdida ? ` · pierde ${formatoPorcentaje(data.perdida, 0)}` : ''}
        </div>
      )}
      <Handle type="source" position={Position.Right} className="!h-3 !w-3 !bg-slate-700" aria-label={`Salida de ${data.nombre}`} />
    </div>
  );
}

export const NodoJuego = memo(NodoJuegoBase);
