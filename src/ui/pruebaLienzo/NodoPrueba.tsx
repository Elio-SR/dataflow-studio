import { Handle, Position, type Node, type NodeProps } from '@xyflow/react';

export type NodoPruebaTipo = Node<{ etiqueta: string }, 'prueba'>;

export function NodoPrueba({ data }: NodeProps<NodoPruebaTipo>) {
  return (
    <div className="nodo-prueba">
      <Handle type="target" position={Position.Left} />
      <span>{data.etiqueta}</span>
      <Handle type="source" position={Position.Right} />
    </div>
  );
}
