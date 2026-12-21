import { Background, Controls, ReactFlow, type Connection, type EdgeTypes, type NodeTypes, type OnConnectEnd, type OnEdgesChange, type OnNodesChange } from '@xyflow/react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { catalogo } from '../../catalog';
import { estadoEnlace } from '../../validation';
import { CableJuego, type CableJuegoTipo } from './CableJuego';
import { CapaSecuencia } from './CapaSecuencia';
import { infoAristas } from './derivados';
import { escenarioDe, motivoEnlace, nombre, posicionFuente, RETO, usarJuego } from './estado';
import { tipoDeConexion } from './modelo';
import { NodoJuego, type NodoJuegoTipo } from './NodoJuego';
import { formatoNumero, formatoPorcentaje, NOMBRE_FORMATO } from './textos';

const tiposNodo: NodeTypes = { juego: NodoJuego };
const tiposArista: EdgeTypes = { cable: CableJuego };

export function Lienzo() {
  const diseno = usarJuego((s) => s.diseno);
  const seleccion = usarJuego((s) => s.seleccion);
  const origenConexion = usarJuego((s) => s.origenConexion);
  const partida = usarJuego((s) => s.partida);
  const desactualizada = usarJuego((s) => s.desactualizada);
  const movimientoReducido = usarJuego((s) => s.movimientoReducido);
  const { mover, seleccionar, conectar, quitar, desconectar, avisar } = usarJuego.getState();

  const resultados = partida && !desactualizada ? partida.resultado.simulacion.nodos : undefined;
  const secuencia = partida && !desactualizada ? partida.secuencia : undefined;

  const nodos = useMemo<NodoJuegoTipo[]>(() => {
    const fuentes: NodoJuegoTipo[] = RETO.escenario.fuentes.map((f, i) => ({
      id: f.id,
      type: 'juego',
      position: posicionFuente(i),
      deletable: false,
      draggable: false,
      selected: seleccion?.id === f.id,
      data: { nombre: nombre(diseno, f.id), capa: 'fuente', detalle: f.estructura.replace('_', ' '), origenConexion: origenConexion === f.id },
    }));
    const propios: NodoJuegoTipo[] = diseno.nodos.map((n) => {
      const r = resultados?.get(n.id);
      return {
        id: n.id,
        type: 'juego',
        position: diseno.posiciones.get(n.id) ?? { x: 240, y: 0 },
        selected: seleccion?.id === n.id,
        data: {
          nombre: nombre(diseno, n.id),
          capa: catalogo.componentes.get(n.componente)?.capa ?? 'procesamiento',
          detalle: `${n.unidades} ${n.unidades === 1 ? 'unidad' : 'unidades'}`,
          estado: secuencia?.estados.get(n.id),
          utilizacion: r?.utilizacion,
          perdida: r?.perdida,
          origenConexion: origenConexion === n.id,
        },
      };
    });
    return [...fuentes, ...propios];
  }, [diseno, seleccion, origenConexion, resultados, secuencia]);

  // La conexión seleccionada solo vive en el lienzo: se borra con Supr o con su botón «Quitar».
  const [aristaSeleccionada, setAristaSeleccionada] = useState<string | null>(null);

  const aristas = useMemo<CableJuegoTipo[]>(() => {
    const info = infoAristas(diseno);
    return diseno.aristas.map((a) => {
      const clave = `${a.de}>${a.a}`;
      const i = info.get(clave);
      const tramo = secuencia?.tramos.find((t) => t.de === a.de && t.a === a.a);
      const aviso = i?.problemas.find((p) => p.estado === 'aviso');
      let etiqueta = a.tipo === 'contexto' ? 'contexto' : (i?.formatos.map((f) => NOMBRE_FORMATO[f]).join(', ') ?? '');
      // Con movimiento reducido, el caudal y la pérdida se escriben en cada conexión.
      if (tramo && movimientoReducido) {
        etiqueta += ` · ${formatoNumero(tramo.caudalMb)} MB/s`;
        const perdida = resultados?.get(a.a)?.perdida ?? 0;
        if (perdida > 0) etiqueta += ` · se pierde ${formatoPorcentaje(perdida, 0)}`;
      }
      return {
        id: clave,
        source: a.de,
        target: a.a,
        type: 'cable',
        selected: clave === aristaSeleccionada,
        ariaLabel: `Conexión de ${nombre(diseno, a.de)} a ${nombre(diseno, a.a)}. Pulsa Supr para quitarla.`,
        data: { etiqueta, estado: aviso ? 'aviso' : 'ok', contexto: a.tipo === 'contexto', alQuitar: () => desconectar(a.de, a.a), descripcion: `${nombre(diseno, a.de)} a ${nombre(diseno, a.a)}` },
      };
    });
  }, [diseno, secuencia, resultados, movimientoReducido, aristaSeleccionada, desconectar]);

  // React Flow guarda en cada nodo su tamaño medido; se conserva al recalcular los nodos desde el estado del juego.
  const [nodosFlujo, setNodosFlujo] = useState(nodos);
  useEffect(() => {
    setNodosFlujo((previos) => {
      const porId = new Map(previos.map((n) => [n.id, n]));
      return nodos.map((n) => {
        const p = porId.get(n.id);
        return p?.measured ? { ...n, measured: p.measured } : n;
      });
    });
  }, [nodos]);

  const alCambiarNodos = useCallback<OnNodesChange<NodoJuegoTipo>>(
    (cambios) => {
      setNodosFlujo((actuales) => cambios.applyTo(actuales));
      for (const c of cambios) {
        if (c.type === 'position' && c.position && usarJuego.getState().diseno.posiciones.has(c.id)) mover(c.id, c.position);
        if (c.type === 'remove') quitar(c.id);
        if (c.type === 'select' && c.selected) seleccionar({ tipo: RETO.escenario.fuentes.some((f) => f.id === c.id) ? 'fuente' : 'nodo', id: c.id });
      }
    },
    [mover, quitar, seleccionar],
  );

  const alCambiarAristas = useCallback<OnEdgesChange<CableJuegoTipo>>(
    (cambios) => {
      for (const c of cambios) {
        if (c.type === 'select') setAristaSeleccionada((actual) => (c.selected ? c.id : actual === c.id ? null : actual));
        if (c.type === 'remove') {
          const [de, a] = c.id.split('>');
          if (de && a) desconectar(de, a);
          setAristaSeleccionada(null);
        }
      }
    },
    [desconectar],
  );

  const esValida = useCallback((c: Connection | CableJuegoTipo) => {
    const d = usarJuego.getState().diseno;
    if (!c.source || !c.target || c.source === c.target) return false;
    return estadoEnlace(catalogo, escenarioDe(d), d, { de: c.source, a: c.target, tipo: tipoDeConexion(d, c.source, c.target) }).estado !== 'error';
  }, []);

  // Al soltar sobre un destino no válido, la conexión no se crea y se explica el motivo.
  const alTerminarConexion = useCallback<OnConnectEnd>(
    (_evento, estado) => {
      if (estado.isValid || !estado.fromNode || !estado.toNode) return;
      const d = usarJuego.getState().diseno;
      const de = estado.fromNode.id;
      const a = estado.toNode.id;
      if (de === a) return;
      const r = estadoEnlace(catalogo, escenarioDe(d), d, { de, a, tipo: tipoDeConexion(d, de, a) });
      avisar(motivoEnlace(d, de, a, r), 'error');
    },
    [avisar],
  );

  return (
    <div className="relative h-full w-full" aria-label="Lienzo de arquitectura">
      <ReactFlow
        nodes={nodosFlujo}
        edges={aristas}
        nodeTypes={tiposNodo}
        edgeTypes={tiposArista}
        onNodesChange={alCambiarNodos}
        onEdgesChange={alCambiarAristas}
        onNodeClick={(_e, n) => seleccionar({ tipo: RETO.escenario.fuentes.some((f) => f.id === n.id) ? 'fuente' : 'nodo', id: n.id })}
        onPaneClick={() => {
          seleccionar(null);
          setAristaSeleccionada(null);
        }}
        onConnect={(c) => conectar(c.source, c.target)}
        onConnectEnd={alTerminarConexion}
        isValidConnection={esValida}
        fitView
        fitViewOptions={{ maxZoom: 1 }}
        minZoom={0.3}
        maxZoom={2}
        deleteKeyCode={['Delete', 'Backspace']}
      >
        <Background />
        <Controls showInteractive={false} />
      </ReactFlow>
      <CapaSecuencia />
    </div>
  );
}
