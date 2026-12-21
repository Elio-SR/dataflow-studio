import { useReactFlowStoreApi } from '@xyflow/react';
import { useEffect, useRef } from 'react';
import { CacheTrazados, type ExtremosCable } from '../../effects/cacheTrazados';
import { crearImagenParticula } from '../../effects/capaFlujo';
import { dibujarCuadro } from '../../effects/dibujoSecuencia';
import { cuadro } from '../../playback';
import { extremosArista } from '../pruebaLienzo/extremos';
import { usarJuego } from './estado';

const DENSIDAD_MAXIMA = 2;
/** Un salto mayor (pestaña oculta, depurador) no debe hacer avanzar la secuencia de golpe */
const PASO_MAXIMO_S = 0.1;

/** Capa 3 del lienzo: dibuja el cuadro de la secuencia y hace avanzar el reproductor. */
export function CapaSecuencia() {
  const lienzoRef = useRef<HTMLCanvasElement>(null);
  const { viewportStore, nodesStore, edgesStore } = useReactFlowStoreApi();

  useEffect(() => {
    const lienzo = lienzoRef.current;
    const ctx = lienzo?.getContext('2d');
    if (!lienzo || !ctx) return;
    const cache = new CacheTrazados();
    let densidad = Math.min(window.devicePixelRatio || 1, DENSIDAD_MAXIMA);
    let imagenes = { normal: crearImagenParticula(densidad), perdida: crearImagenParticula(densidad, '220, 38, 38') };
    let anchoCss = 0;
    let altoCss = 0;
    const ajustar = () => {
      const nueva = Math.min(window.devicePixelRatio || 1, DENSIDAD_MAXIMA);
      if (nueva !== densidad) {
        densidad = nueva;
        imagenes = { normal: crearImagenParticula(densidad), perdida: crearImagenParticula(densidad, '220, 38, 38') };
      }
      anchoCss = lienzo.clientWidth;
      altoCss = lienzo.clientHeight;
      lienzo.width = Math.round(anchoCss * densidad);
      lienzo.height = Math.round(altoCss * densidad);
    };
    ajustar();
    const observador = new ResizeObserver(ajustar);
    observador.observe(lienzo);

    let anterior: number | null = null;
    let peticion = 0;
    const fotograma = (instanteMs: number) => {
      const dt = anterior === null ? 0 : Math.min(PASO_MAXIMO_S, (instanteMs - anterior) / 1000);
      anterior = instanteMs;
      const juego = usarJuego.getState();
      const { partida, reproductor, movimientoReducido } = juego;
      if (partida && !reproductor.enPausa && !movimientoReducido) juego.avanzarTiempo(dt);

      ctx.setTransform(densidad, 0, 0, densidad, 0, 0);
      ctx.clearRect(0, 0, anchoCss, altoCss);
      const actual = usarJuego.getState();
      if (actual.partida && !actual.movimientoReducido && !actual.desactualizada) {
        const [x, y, zoom] = viewportStore.getState().transform;
        const { nodeLookup } = nodesStore.getState();
        const extremos: ExtremosCable[] = [];
        for (const arista of edgesStore.getState().edges) {
          const e = extremosArista(nodeLookup, arista);
          if (e) extremos.push(e);
        }
        cache.actualizar(extremos);
        const trazados = new Map(cache.trazados());
        dibujarCuadro(ctx, imagenes, trazados, cuadro(actual.partida.secuencia, actual.reproductor.t), { vista: { x, y, zoom }, densidad, anchoCss, altoCss });
      }
      peticion = requestAnimationFrame(fotograma);
    };
    peticion = requestAnimationFrame(fotograma);
    return () => {
      cancelAnimationFrame(peticion);
      observador.disconnect();
    };
  }, [viewportStore, nodesStore, edgesStore]);

  return <canvas ref={lienzoRef} className="pointer-events-none absolute inset-0 z-[4] h-full w-full" aria-hidden="true" />;
}
