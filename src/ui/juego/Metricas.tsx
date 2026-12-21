import { RETO, usarJuego } from './estado';
import { formatoDuracion, formatoEuros, formatoNumero, formatoPorcentaje } from './textos';

function Indicador({ titulo, valor, estado, calculo }: { titulo: string; valor: string; estado: 'bien' | 'mal' | 'neutro'; calculo: string }) {
  return (
    <details className={`min-w-[150px] rounded-md border-2 bg-white px-2 py-1 ${estado === 'mal' ? 'border-red-700' : estado === 'bien' ? 'border-emerald-700' : 'border-slate-300'}`}>
      <summary className="cursor-pointer list-none text-xs">
        <span className="block font-semibold text-slate-700">{titulo}</span>
        <span className="text-sm font-bold">
          <span aria-hidden="true">{estado === 'mal' ? '✕ ' : estado === 'bien' ? '✓ ' : ''}</span>
          {valor}
        </span>
        <span className="sr-only">{estado === 'mal' ? ', no cumple' : estado === 'bien' ? ', cumple' : ''}. Pulsa para ver el cálculo.</span>
      </summary>
      <p className="mt-1 max-w-[260px] text-xs text-slate-700">{calculo}</p>
    </details>
  );
}

/** Panel de métricas de la sección 18: cada indicador con unidad y periodo, y su cálculo al pulsarlo */
export function Metricas() {
  const partida = usarJuego((s) => s.partida);
  const desactualizada = usarJuego((s) => s.desactualizada);
  if (!partida) return <p className="text-sm text-slate-700">Construye el flujo y pulsa Run para ver latencia, coste, pérdida, disponibilidad y utilización.</p>;
  const { simulacion } = partida.resultado;
  const { escenario } = RETO;
  const objetivos = escenario.objetivos.map((o) => ({ o, r: simulacion.objetivos.find((x) => x.id === o.id) }));
  const dispMin = Math.min(...objetivos.map(({ r }) => r?.disponibilidad ?? 0));
  return (
    <div className="flex flex-wrap items-start gap-2" aria-label="Métricas de la última simulación">
      {desactualizada && <p className="w-full text-xs font-semibold text-amber-900">El diseño ha cambiado: pulsa Run para actualizar las métricas.</p>}
      {objetivos.map(({ o, r }) => (
        <Indicador
          key={o.id}
          titulo={`Latencia: ${RETO.jugable.descripcionesObjetivos.get(o.id)?.split(' ').slice(0, 3).join(' ') ?? o.id}`}
          valor={r?.alcanzable ? `${formatoDuracion(r.latencia)} de ${formatoDuracion(o.slaSegundos)}` : 'No llega'}
          estado={r?.alcanzable && r.latencia <= o.slaSegundos ? 'bien' : 'mal'}
          calculo={r?.alcanzable ? `Suma, en el camino más lento, la latencia de cada pieza, sus ventanas, las esperas y el tiempo de procesar el lote del día: ${r.camino.length} piezas.` : 'Los datos de la fuente que dispara el objetivo no llegan a su destino.'}
        />
      ))}
      <Indicador
        titulo="Coste al mes"
        valor={`${formatoEuros(simulacion.costeTotal)} de ${formatoEuros(escenario.presupuestoMes)}`}
        estado={simulacion.costeTotal <= escenario.presupuestoMes ? 'bien' : 'mal'}
        calculo={`Unidades por su precio (${formatoEuros(simulacion.costeNodos)}) más el almacenamiento por TB guardado (${formatoEuros(simulacion.costeAlmacenamiento)}). Valores didácticos, no tarifas reales.`}
      />
      <Indicador
        titulo="Pérdida de datos"
        valor={formatoPorcentaje(simulacion.perdida)}
        estado={simulacion.perdida <= 0.01 ? 'bien' : 'mal'}
        calculo="Lo que llega en el pico por encima de la capacidad y no cabe en el buffer se pierde. Se muestra el nodo que más pierde."
      />
      <Indicador
        titulo="Disponibilidad"
        valor={formatoPorcentaje(dispMin, 2)}
        estado={objetivos.every(({ o, r }) => (r?.disponibilidad ?? 0) >= o.disponibilidadMinima) ? 'bien' : 'mal'}
        calculo="Producto de la disponibilidad de cada pieza del camino. Con varias unidades, una pieza solo cae si caen todas."
      />
      <Indicador
        titulo="Utilización máxima"
        valor={formatoPorcentaje(simulacion.utilizacionMaxima, 0)}
        estado={simulacion.utilizacionMaxima <= 1 ? 'bien' : 'mal'}
        calculo={`Demanda en pico dividida entre la capacidad efectiva, en la pieza más cargada. Por encima del 100 % hay cola o pérdida. Cada partícula representa ${formatoNumero(partida.secuencia.mbPorParticula)} MB/s.`}
      />
    </div>
  );
}
