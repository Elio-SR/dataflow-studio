import { useState } from 'react';
import { rellenar, TEXTOS_HALLAZGOS } from '../../content';
import type { EntradaInforme } from '../../evaluation';
import { nombre, RETO, usarJuego } from './estado';
import type { DisenoJuego } from './modelo';
import { formatoEuros, formatoNumero } from './textos';

const NOMBRE_DIMENSION = { F: 'Fiabilidad', L: 'Latencia', C: 'Coste', G: 'Gobierno' } as const;
const MOSTRADOS = 3;

function textoGobierno(e: EntradaInforme): string {
  const r = e.requisito;
  if (!r) return 'un requisito de gobierno';
  if (r.tipo === 'declaracion') return r.texto.toLowerCase();
  if (r.tipo === 'retencion_maxima') return `conservar los datos ${Math.round(r.dias / 30.4)} meses como máximo`;
  return 'un requisito de gobierno';
}

function Hallazgo({ e, d }: { e: EntradaInforme; d: DisenoJuego }) {
  const codigo = e.codigo === 'PERDIDA' || e.codigo === 'SLA' ? 'REQUISITO_3' : e.codigo;
  const t = TEXTOS_HALLAZGOS[codigo];
  const objetivo = RETO.escenario.objetivos.find((o) => e.elementos.includes(o.id));
  const [primero, segundo] = e.elementos;
  const esFuente = (id?: string) => RETO.escenario.fuentes.some((f) => f.id === id);
  const valores: Record<string, string> = {
    objetivo: objetivo ? (RETO.jugable.descripcionesObjetivos.get(objetivo.id) ?? objetivo.id) : 'el objetivo',
    fuente: esFuente(primero) ? nombre(d, primero ?? '') : esFuente(segundo) ? nombre(d, segundo ?? '') : 'la fuente',
    nodo: primero && !esFuente(primero) && !objetivo ? nombre(d, primero) : segundo ? nombre(d, segundo) : 'un nodo',
    coste: formatoEuros(usarJuego.getState().partida?.resultado.simulacion.costeTotal ?? 0),
    presupuesto: formatoEuros(RETO.escenario.presupuestoMes),
    requisito: textoGobierno(e),
    formato: 'ese formato',
  };
  return (
    <li className="rounded border border-slate-300 bg-white p-2">
      <p className="font-semibold">{rellenar(t.que, valores)}</p>
      <p className="text-xs">
        <span className="font-semibold">Por qué: </span>
        {rellenar(t.porque, valores)}
      </p>
      <p className="text-xs">
        <span className="font-semibold">Cómo corregirlo: </span>
        {rellenar(t.como, valores)}
      </p>
      <p className="text-xs font-semibold">
        {e.limitaA59 ? 'Requisito de aprobado: la nota no puede pasar de 59.' : e.puntos ? `Cuesta ${formatoNumero(e.puntos)} puntos.` : 'No resta puntos, pero conviene revisarlo.'}
      </p>
    </li>
  );
}

export function Resultado() {
  const partida = usarJuego((s) => s.partida);
  const mejorNota = usarJuego((s) => s.mejorNota);
  const diseno = usarJuego((s) => s.diseno);
  const [todo, setTodo] = useState(false);
  if (!partida) return null;
  const { evaluacion } = partida.resultado;
  const visibles = todo ? partida.informe : partida.informe.slice(0, MOSTRADOS);
  return (
    <section aria-labelledby="titulo-resultado" className="flex flex-col gap-3 text-sm">
      <h2 id="titulo-resultado" className="text-base font-bold">
        Resultado
      </h2>
      <p className="text-3xl font-bold tabular-nums">
        {formatoNumero(evaluacion.nota)} <span className="text-base font-normal">de 100</span>
      </p>
      <p>
        <span aria-hidden="true">{'★'.repeat(evaluacion.estrellas)}{'☆'.repeat(3 - evaluacion.estrellas)} </span>
        {evaluacion.estrellas} de 3 estrellas · {evaluacion.aprobado ? 'Aprobado' : 'Suspenso'}
      </p>
      {mejorNota !== null && <p className="text-xs">Tu mejor nota en esta sesión: {formatoNumero(mejorNota)}</p>}
      <dl className="grid grid-cols-2 gap-1 text-xs">
        {(Object.keys(NOMBRE_DIMENSION) as (keyof typeof NOMBRE_DIMENSION)[]).map((k) => (
          <div key={k} className="rounded bg-slate-100 px-2 py-1">
            <dt>{NOMBRE_DIMENSION[k]}</dt>
            <dd className="font-bold">{formatoNumero(evaluacion.dimensiones[k])}</dd>
          </div>
        ))}
      </dl>
      {partida.informe.length === 0 ? (
        <p>No hay nada que corregir. ¿Lo puedes hacer más barato?</p>
      ) : (
        <>
          <h3 className="font-bold">{todo ? 'Todos los hallazgos' : 'Lo más importante'}</h3>
          <ul className="flex flex-col gap-2">
            {visibles.map((e, i) => (
              <Hallazgo key={`${e.codigo}-${e.elementos.join('-')}-${i}`} e={e} d={diseno} />
            ))}
          </ul>
          {partida.informe.length > MOSTRADOS && (
            <button type="button" className="self-start text-sm font-semibold underline" onClick={() => setTodo(!todo)}>
              {todo ? 'Ver solo los tres primeros' : `Ver los ${partida.informe.length} hallazgos`}
            </button>
          )}
        </>
      )}
      <p className="text-xs text-slate-700">Cambia el diseño y pulsa Run otra vez para mejorar la nota.</p>
    </section>
  );
}
