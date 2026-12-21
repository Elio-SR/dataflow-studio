import { catalogo } from '../../catalog';
import { nombre, RETO, usarJuego } from './estado';
import { formatoDuracion, formatoEuros, formatoPorcentaje } from './textos';

const DIFICULTAD = { 1: 'Iniciación', 2: 'Intermedio', 3: 'Avanzado' } as const;
const NOMBRE_ESTRUCTURA = { estructurado: 'estructurada', semiestructurado: 'semiestructurada', no_estructurado: 'no estructurada' } as const;

export function Encargo() {
  const diseno = usarJuego((s) => s.diseno);
  const declarar = usarJuego((s) => s.declarar);
  const asignarConsumidor = usarJuego((s) => s.asignarConsumidor);
  const consumos = diseno.nodos.filter((n) => catalogo.componentes.get(n.componente)?.capa === 'consumo');
  const { identidad, descripcionesObjetivos } = RETO.jugable;
  const { escenario } = RETO;
  return (
    <div className="flex flex-col gap-4 text-sm">
      <header>
        <h2 className="text-base font-bold">{identidad.titulo}</h2>
        <p className="text-xs text-slate-700">
          {identidad.sector} · {DIFICULTAD[identidad.dificultad]} · Presupuesto {formatoEuros(escenario.presupuestoMes)}/mes (didáctico)
        </p>
      </header>
      <p>{identidad.contexto}</p>

      <section>
        <h3 className="font-bold">Fuentes</h3>
        <ul className="list-disc pl-5">
          {escenario.fuentes.map((f) => (
            <li key={f.id}>
              {nombre(diseno, f.id)}: {NOMBRE_ESTRUCTURA[f.estructura]}, {f.origen}, {f.datos_personales === 'no' ? 'sin datos personales' : 'con datos personales'}
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h3 className="font-bold">Objetivos</h3>
        <ul className="flex flex-col gap-2">
          {escenario.objetivos.map((o) => (
            <li key={o.id} className="rounded border border-slate-300 p-2">
              <p className="font-semibold">{descripcionesObjetivos.get(o.id)}</p>
              <p className="text-xs">
                Plazo: {formatoDuracion(o.slaSegundos)} · Disponibilidad mínima: {formatoPorcentaje(o.disponibilidadMinima)}
                {o.critico && ' · Crítico'}
              </p>
              <p className="text-xs">Necesita: {o.fuentesNecesarias.map((f) => nombre(diseno, f)).join(', ')}</p>
              <label className="mt-1 flex flex-col gap-0.5 text-xs">
                Lo entrega
                <select
                  aria-label={`Lo entrega: ${descripcionesObjetivos.get(o.id) ?? o.id}`}
                  className="rounded border border-slate-400 bg-white px-2 py-1 text-sm"
                  value={diseno.consumidores.get(o.id) ?? ''}
                  onChange={(e) => asignarConsumidor(o.id, e.target.value || null)}
                >
                  <option value="">{consumos.length === 0 ? 'Añade un elemento de consumo al lienzo' : 'Elige un elemento de consumo'}</option>
                  {consumos.map((n) => (
                    <option key={n.id} value={n.id}>
                      {nombre(diseno, n.id)}
                    </option>
                  ))}
                </select>
              </label>
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h3 className="font-bold">Gobierno</h3>
        <ul className="flex flex-col gap-1">
          {escenario.gobierno.map((g, i) =>
            g.tipo === 'declaracion' ? (
              <li key={g.id}>
                <label className="flex items-center gap-2">
                  <input type="checkbox" className="h-4 w-4" checked={diseno.declaraciones.includes(g.id)} onChange={(e) => declarar(g.id, e.target.checked)} />
                  Mi diseño incluye: {g.texto}
                </label>
              </li>
            ) : g.tipo === 'retencion_maxima' ? (
              <li key={`r${i}`}>Conservar los datos {Math.round(g.dias / 30.4)} meses como máximo.</li>
            ) : null,
          )}
        </ul>
      </section>
    </div>
  );
}
