import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Background,
  Panel,
  ReactFlow,
  useNodesState,
  type Edge,
  type EdgeTypes,
  type NodeTypes,
} from '@xyflow/react';
import { CablePrueba } from './CablePrueba';
import { CapaParticulas, type DatosFotograma } from './CapaParticulas';
import { crearEscenario, ESCENARIO_HITO_1 } from './escenario';
import { MedidorFotogramas, type Fase, type ResumenMedicion } from './medidorFotogramas';
import { NodoPrueba, type NodoPruebaTipo } from './NodoPrueba';
import { PanelMedicion } from './PanelMedicion';

const escenario = crearEscenario(ESCENARIO_HITO_1);

const nodosIniciales: NodoPruebaTipo[] = escenario.nodos.map((n) => ({
  id: n.id,
  type: 'prueba',
  position: { x: n.x, y: n.y },
  data: { etiqueta: n.etiqueta },
}));

const aristas: Edge[] = escenario.aristas.map((a) => ({
  id: a.id,
  source: a.origen,
  target: a.destino,
  type: 'cable',
}));

const tiposNodo: NodeTypes = { prueba: NodoPrueba };
const tiposArista: EdgeTypes = { cable: CablePrueba };

/** Velocidad de las partículas en unidades del lienzo por segundo. */
const VELOCIDAD = 80;

export interface UltimoFotograma {
  readonly cablesRecalculados: number;
  readonly maxCablesRecalculadosAlArrastrar: number;
  readonly particulasDibujadas: number;
}

export interface MedicionLienzo {
  resumen(): ResumenMedicion;
  ultimoFotograma(): UltimoFotograma;
  reiniciar(): void;
}

declare global {
  interface Window {
    /** Lo lee el recorrido de Playwright que mide el hito 1. */
    __medicionLienzo?: MedicionLienzo;
  }
}

export function PruebaLienzo() {
  const [nodos, , alCambiarNodos] = useNodesState(nodosIniciales);
  const [comprobacion, setComprobacion] = useState(false);
  const [resumen, setResumen] = useState<ResumenMedicion | null>(null);
  const [ultimo, setUltimo] = useState<UltimoFotograma | null>(null);

  const medidor = useMemo(() => new MedidorFotogramas(), []);
  const arrastrando = useRef(false);
  const moviendo = useRef(false);
  const ultimoRef = useRef<UltimoFotograma>({
    cablesRecalculados: 0,
    maxCablesRecalculadosAlArrastrar: 0,
    particulasDibujadas: 0,
  });

  const faseActual = (): Fase => (arrastrando.current ? 'arrastre' : moviendo.current ? 'zoom' : 'reposo');

  const alFotograma = useCallback(
    (d: DatosFotograma) => {
      const fase = faseActual();
      medidor.registrar(d.instanteMs, fase, d.desfasado);
      const anterior = ultimoRef.current;
      ultimoRef.current = {
        cablesRecalculados: d.cablesRecalculados,
        maxCablesRecalculadosAlArrastrar:
          fase === 'arrastre'
            ? Math.max(anterior.maxCablesRecalculadosAlArrastrar, d.cablesRecalculados)
            : anterior.maxCablesRecalculadosAlArrastrar,
        particulasDibujadas: d.particulasDibujadas,
      };
    },
    [medidor],
  );

  const reiniciar = useCallback(() => {
    medidor.reiniciar();
    ultimoRef.current = { ...ultimoRef.current, maxCablesRecalculadosAlArrastrar: 0 };
  }, [medidor]);

  useEffect(() => {
    window.__medicionLienzo = {
      resumen: () => medidor.resumen(),
      ultimoFotograma: () => ultimoRef.current,
      reiniciar,
    };
    // El panel se refresca cuatro veces por segundo para no añadir trabajo a cada fotograma.
    const intervalo = window.setInterval(() => {
      setResumen(medidor.resumen());
      setUltimo(ultimoRef.current);
    }, 250);
    return () => {
      window.clearInterval(intervalo);
      delete window.__medicionLienzo;
    };
  }, [medidor, reiniciar]);

  return (
    <ReactFlow
      nodes={nodos}
      edges={aristas}
      onNodesChange={alCambiarNodos}
      nodeTypes={tiposNodo}
      edgeTypes={tiposArista}
      minZoom={0.2}
      maxZoom={2}
      fitView
      onNodeDragStart={() => {
        arrastrando.current = true;
      }}
      onNodeDragStop={() => {
        arrastrando.current = false;
      }}
      onMoveStart={() => {
        moviendo.current = true;
      }}
      onMoveEnd={() => {
        moviendo.current = false;
      }}
    >
      <Background />
      <CapaParticulas
        particulasPorCable={escenario.particulasPorArista}
        velocidad={VELOCIDAD}
        comprobacion={comprobacion}
        alFotograma={alFotograma}
      />
      <Panel position="top-left">
        <PanelMedicion
          resumen={resumen}
          ultimo={ultimo}
          totalCables={aristas.length}
          comprobacion={comprobacion}
          alCambiarComprobacion={setComprobacion}
          alReiniciar={reiniciar}
        />
      </Panel>
    </ReactFlow>
  );
}
