import { ReactFlowProvider } from '@xyflow/react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { useEffect } from 'react';
import { Bandeja } from './Bandeja';
import { ControlesRun } from './ControlesRun';
import { Encargo } from './Encargo';
import { RETO, usarJuego } from './estado';
import { Ficha } from './Ficha';
import { Lienzo } from './Lienzo';
import { Metricas } from './Metricas';
import { Resultado } from './Resultado';
import { VistaTabla } from './VistaTabla';

const PESTANAS = [
  { id: 'encargo', texto: 'Encargo' },
  { id: 'ficha', texto: 'Ficha' },
  { id: 'resultado', texto: 'Resultado' },
] as const;
type Pestana = (typeof PESTANAS)[number]['id'];

function PanelDerecho() {
  const pestanaEstado = usarJuego((s) => s.pestana);
  const partida = usarJuego((s) => s.partida);
  const terminado = usarJuego((s) => s.partida !== null && s.reproductor.t >= s.partida.secuencia.duracionS);
  const cambiarPestana = usarJuego((s) => s.cambiarPestana);
  // El resultado solo existe cuando la reproducción ha terminado; repetir devuelve al encargo.
  const pestana: Pestana = pestanaEstado === 'resultado' && !terminado ? 'encargo' : pestanaEstado;
  const elegir = (p: Pestana) => cambiarPestana(p);
  return (
    <aside className="flex h-full min-h-0 flex-col border-l border-slate-300 bg-slate-50">
      <div role="tablist" aria-label="Panel de detalle" className="flex border-b border-slate-300">
        {PESTANAS.map((p) => (
          <button
            key={p.id}
            id={`pestana-${p.id}`}
            role="tab"
            type="button"
            aria-selected={pestana === p.id}
            aria-controls={`panel-${p.id}`}
            disabled={p.id === 'resultado' && !(partida && terminado)}
            onClick={() => elegir(p.id)}
            className={`flex-1 px-2 py-2 text-sm font-semibold disabled:text-slate-400 ${pestana === p.id ? 'border-b-4 border-slate-900' : ''}`}
          >
            {p.texto}
          </button>
        ))}
      </div>
      <div id={`panel-${pestana}`} role="tabpanel" aria-labelledby={`pestana-${pestana}`} className="min-h-0 flex-1 overflow-y-auto p-3">
        {pestana === 'encargo' && <Encargo />}
        {pestana === 'ficha' && <Ficha />}
        {pestana === 'resultado' && <Resultado />}
      </div>
    </aside>
  );
}

function Aviso() {
  const aviso = usarJuego((s) => s.aviso);
  return (
    <>
      <div role="status" aria-live="polite" className="sr-only">
        {aviso?.texto}
      </div>
      <AnimatePresence mode="wait">
        {aviso && (
          <motion.p
            key={aviso.texto}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className={`pointer-events-none absolute bottom-3 left-1/2 z-10 max-w-[70%] -translate-x-1/2 rounded-md border-2 px-3 py-2 text-sm shadow ${aviso.tipo === 'error' ? 'border-red-800 bg-red-50' : aviso.tipo === 'aviso' ? 'border-amber-700 bg-amber-50' : 'border-slate-700 bg-white'}`}
            aria-hidden="true"
          >
            <span aria-hidden="true">{aviso.tipo === 'error' ? '✕ ' : aviso.tipo === 'aviso' ? '⚠ ' : 'ℹ '}</span>
            {aviso.texto}
          </motion.p>
        )}
      </AnimatePresence>
    </>
  );
}

export function Juego() {
  const vistaTabla = usarJuego((s) => s.vistaTabla);
  useEffect(() => {
    document.title = `${RETO.jugable.identidad.titulo} · DataFlow Studio`;
  }, []);
  return (
    <MotionConfig reducedMotion="user">
      <div className="hidden h-full min-[900px]:grid min-[900px]:grid-rows-[auto_1fr]">
        <header className="flex flex-col gap-2 border-b border-slate-300 bg-white px-3 py-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h1 className="text-lg font-bold">{RETO.jugable.identidad.titulo}</h1>
            <ControlesRun />
          </div>
          <Metricas />
        </header>
        <div className="grid min-h-0 grid-cols-[220px_1fr_340px]">
          <Bandeja />
          <main className="relative min-h-0">
            {vistaTabla ? (
              <VistaTabla />
            ) : (
              <ReactFlowProvider>
                <Lienzo />
              </ReactFlowProvider>
            )}
            <Aviso />
          </main>
          <PanelDerecho />
        </div>
      </div>
      <p className="p-4 min-[900px]:hidden">El lienzo necesita una pantalla de 900 píxeles de ancho o más. En pantallas pequeñas, el encargo se puede leer pero no construir.</p>
    </MotionConfig>
  );
}
