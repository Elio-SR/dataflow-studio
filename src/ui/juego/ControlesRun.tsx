import type { Velocidad } from '../../playback';
import { relojSimulado } from '../../playback';
import { usarJuego } from './estado';
import { formatoDuracion } from './textos';

const VELOCIDADES: readonly Velocidad[] = [0.5, 1, 2, 4];
const boton = 'rounded border-2 border-slate-800 bg-white px-2 py-1 text-sm font-semibold disabled:border-slate-300 disabled:text-slate-500';

export function ControlesRun() {
  const partida = usarJuego((s) => s.partida);
  const reproductor = usarJuego((s) => s.reproductor);
  const detenerEnFallo = usarJuego((s) => s.detenerEnFallo);
  const movimientoReducido = usarJuego((s) => s.movimientoReducido);
  const vistaTabla = usarJuego((s) => s.vistaTabla);
  const sinNodos = usarJuego((s) => s.diseno.nodos.length === 0);
  const j = usarJuego.getState();
  const reloj = partida ? relojSimulado(partida.secuencia, reproductor.t) : 0;
  const terminado = partida !== null && reproductor.t >= partida.secuencia.duracionS;

  return (
    <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Simulación">
      <button type="button" onClick={j.ejecutar} disabled={sinNodos} className="rounded bg-emerald-800 px-4 py-1.5 text-sm font-bold text-white disabled:bg-slate-300 disabled:text-slate-600">
        ▶ Run
      </button>
      {partida && !movimientoReducido && (
        <>
          <button type="button" className={boton} onClick={j.alternarPausa} disabled={terminado}>
            {reproductor.enPausa ? 'Continuar' : 'Pausa'}
          </button>
          <button type="button" className={boton} onClick={j.repetir}>
            Repetir
          </button>
          <button type="button" className={boton} onClick={() => j.saltar(1)} disabled={terminado}>
            Avanzar 1 s
          </button>
          <label className="flex items-center gap-1 text-sm">
            Velocidad
            <select className="rounded border border-slate-400 px-1" value={reproductor.velocidad} onChange={(e) => j.cambiarVelocidad(Number(e.target.value) as Velocidad)}>
              {VELOCIDADES.map((v) => (
                <option key={v} value={v}>
                  ×{String(v).replace('.', ',')}
                </option>
              ))}
            </select>
          </label>
          <button type="button" className={boton} onClick={j.verAlInstante} disabled={terminado}>
            Ver resultado al instante
          </button>
          <span className="min-w-[120px] text-sm tabular-nums" aria-label="Tiempo simulado">
            ⏱ {formatoDuracion(reloj)}
          </span>
        </>
      )}
      <label className="flex items-center gap-1 text-xs">
        <input type="checkbox" checked={detenerEnFallo} onChange={(e) => j.cambiarDetenerEnFallo(e.target.checked)} />
        Pausar en el primer fallo
      </label>
      <label className="flex items-center gap-1 text-xs">
        <input type="checkbox" checked={movimientoReducido} onChange={(e) => j.cambiarMovimientoReducido(e.target.checked)} />
        Sin animaciones
      </label>
      <label className="flex items-center gap-1 text-xs">
        <input type="checkbox" checked={vistaTabla} onChange={(e) => j.cambiarVistaTabla(e.target.checked)} />
        Vista de tabla
      </label>
    </div>
  );
}
