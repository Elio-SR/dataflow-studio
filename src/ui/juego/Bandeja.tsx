import { catalogo } from '../../catalog';
import type { Capa } from '../../domain';
import { RETO, usarJuego } from './estado';
import { COLOR_CAPA, iniciales, NOMBRE_CAPA, SIMBOLO_CAPA } from './textos';

const CAPAS: readonly Capa[] = ['ingesta', 'procesamiento', 'almacenamiento', 'consumo'];

/** Piezas que ofrece el reto. Un clic o Intro coloca la pieza en la columna de su capa. */
export function Bandeja() {
  const agregar = usarJuego((s) => s.agregar);
  const piezas = RETO.jugable.bandeja.map((id) => catalogo.componentes.get(id)).filter((c) => c !== undefined);
  return (
    <nav aria-label="Bandeja de componentes" className="flex h-full flex-col gap-3 overflow-y-auto border-r border-slate-300 bg-white p-3">
      <h2 className="text-sm font-bold text-slate-900">Componentes</h2>
      <p className="text-xs text-slate-600">Pulsa una pieza para añadirla al lienzo.</p>
      {CAPAS.map((capa) => {
        const deCapa = piezas.filter((c) => c.capa === capa);
        if (deCapa.length === 0) return null;
        return (
          <section key={capa} aria-labelledby={`bandeja-${capa}`}>
            <h3 id={`bandeja-${capa}`} className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-700">
              <span aria-hidden="true">{SIMBOLO_CAPA[capa]} </span>
              {NOMBRE_CAPA[capa]}
            </h3>
            <ul className="flex flex-col gap-1">
              {deCapa.map((c) => (
                <li key={c.id}>
                  <button
                    type="button"
                    onClick={() => agregar(c.id)}
                    className={`flex w-full items-center gap-2 rounded-md border-2 px-2 py-1 text-left text-sm hover:brightness-95 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-slate-900 ${COLOR_CAPA[capa]}`}
                  >
                    <span aria-hidden="true" className="flex h-7 w-7 shrink-0 items-center justify-center rounded border border-current bg-white text-[10px] font-bold">
                      {iniciales(c.nombre)}
                    </span>
                    <span>{c.nombre}</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </nav>
  );
}
