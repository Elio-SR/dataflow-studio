import { useEffect, useRef } from 'react';
import { useReactFlowStoreApi } from '@xyflow/react';
import { CacheTrazados, type ExtremosCable } from '../../effects/cacheTrazados';
import { crearImagenParticula, dibujarCapaFlujo } from '../../effects/capaFlujo';
import { extremosArista } from './extremos';

export interface DatosFotograma {
  readonly instanteMs: number;
  readonly desfasado: boolean;
  readonly cablesRecalculados: number;
  readonly particulasDibujadas: number;
}

interface Props {
  readonly particulasPorCable: number;
  readonly velocidad: number;
  readonly comprobacion: boolean;
  readonly alFotograma: (datos: DatosFotograma) => void;
}

const DENSIDAD_MAXIMA = 2;
// El navegador devuelve style.transform con seis cifras significativas, así que
// se tolera ese redondeo. Un desfase real es de un paso de zoom o de varios píxeles.
const TOLERANCIA_PX = 0.05;
const TOLERANCIA_ZOOM = 1e-5;

/** Compara la vista usada para dibujar con la que el navegador está aplicando al lienzo. */
function vistaDesfasada(elemento: HTMLElement | null | undefined, x: number, y: number, zoom: number): boolean {
  if (!elemento) return false;
  const m = new DOMMatrixReadOnly(elemento.style.transform);
  return (
    Math.abs(m.e - x) > TOLERANCIA_PX ||
    Math.abs(m.f - y) > TOLERANCIA_PX ||
    Math.abs(m.a - zoom) > TOLERANCIA_ZOOM * zoom
  );
}

export function CapaParticulas({ particulasPorCable, velocidad, comprobacion, alFotograma }: Props) {
  const lienzoRef = useRef<HTMLCanvasElement>(null);
  const { viewportStore, nodesStore, edgesStore, optionsStore } = useReactFlowStoreApi();
  const opcionesRef = useRef({ particulasPorCable, velocidad, comprobacion, alFotograma });
  opcionesRef.current = { particulasPorCable, velocidad, comprobacion, alFotograma };

  useEffect(() => {
    const lienzo = lienzoRef.current;
    const ctx = lienzo?.getContext('2d');
    if (!lienzo || !ctx) return;

    const cache = new CacheTrazados();
    let densidad = Math.min(window.devicePixelRatio || 1, DENSIDAD_MAXIMA);
    let imagen = crearImagenParticula(densidad);
    let anchoCss = 0;
    let altoCss = 0;

    const ajustarTamano = () => {
      const nuevaDensidad = Math.min(window.devicePixelRatio || 1, DENSIDAD_MAXIMA);
      if (nuevaDensidad !== densidad) {
        densidad = nuevaDensidad;
        imagen = crearImagenParticula(densidad);
      }
      anchoCss = lienzo.clientWidth;
      altoCss = lienzo.clientHeight;
      lienzo.width = Math.round(anchoCss * densidad);
      lienzo.height = Math.round(altoCss * densidad);
    };
    ajustarTamano();
    const observador = new ResizeObserver(ajustarTamano);
    observador.observe(lienzo);

    let peticion = 0;
    const fotograma = (instanteMs: number) => {
      // Vista y nodos se leen en el mismo fotograma en que se dibuja, nunca de un estado de React anterior.
      const [x, y, zoom] = viewportStore.getState().transform;
      const { nodeLookup } = nodesStore.getState();
      const { edges } = edgesStore.getState();

      const extremos: ExtremosCable[] = [];
      for (const arista of edges) {
        const e = extremosArista(nodeLookup, arista);
        if (e) extremos.push(e);
      }
      const cablesRecalculados = cache.actualizar(extremos);

      const o = opcionesRef.current;
      const particulasDibujadas = dibujarCapaFlujo(ctx, imagen, cache.trazados(), {
        vista: { x, y, zoom },
        densidad,
        anchoCss,
        altoCss,
        segundos: instanteMs / 1000,
        particulasPorCable: o.particulasPorCable,
        velocidad: o.velocidad,
        comprobacion: o.comprobacion,
      });

      const visor = optionsStore.getState().domNode?.querySelector<HTMLElement>('.react-flow__viewport');
      o.alFotograma({
        instanteMs,
        desfasado: vistaDesfasada(visor, x, y, zoom),
        cablesRecalculados,
        particulasDibujadas,
      });
      peticion = requestAnimationFrame(fotograma);
    };
    peticion = requestAnimationFrame(fotograma);

    return () => {
      cancelAnimationFrame(peticion);
      observador.disconnect();
    };
  }, [viewportStore, nodesStore, edgesStore, optionsStore]);

  return <canvas ref={lienzoRef} className="capa-flujo" aria-hidden="true" />;
}
