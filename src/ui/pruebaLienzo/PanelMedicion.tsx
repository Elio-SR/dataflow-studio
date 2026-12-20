import type { Fase, ResumenMedicion } from './medidorFotogramas';
import type { UltimoFotograma } from './PruebaLienzo';

interface Props {
  readonly resumen: ResumenMedicion | null;
  readonly ultimo: UltimoFotograma | null;
  readonly totalCables: number;
  readonly comprobacion: boolean;
  readonly alCambiarComprobacion: (valor: boolean) => void;
  readonly alReiniciar: () => void;
}

const FASES: ReadonlyArray<[Fase, string]> = [
  ['reposo', 'En reposo'],
  ['arrastre', 'Arrastrando un nodo'],
  ['zoom', 'Desplazamiento y zoom'],
];

const numero = (valor: number | null, decimales = 0): string =>
  valor === null ? '—' : valor.toLocaleString('es-ES', { maximumFractionDigits: decimales });

export function PanelMedicion({
  resumen,
  ultimo,
  totalCables,
  comprobacion,
  alCambiarComprobacion,
  alReiniciar,
}: Props) {
  return (
    <section className="panel-medicion" aria-labelledby="titulo-medicion">
      <h1 id="titulo-medicion">Prueba del lienzo</h1>
      <table>
        <thead>
          <tr>
            <th scope="col">Fase</th>
            <th scope="col">Media (fps)</th>
            <th scope="col">Peor segundo (fps)</th>
            <th scope="col">Más lento (ms)</th>
            <th scope="col">Desfases</th>
          </tr>
        </thead>
        <tbody>
          {FASES.map(([fase, nombre]) => {
            const f = resumen?.[fase];
            return (
              <tr key={fase}>
                <th scope="row">{nombre}</th>
                <td>{numero(f?.media ?? null, 1)}</td>
                <td>{numero(f?.minimo ?? null, 1)}</td>
                <td>{numero(f?.fotogramaMasLentoMs ?? null, 1)}</td>
                <td>{numero(f?.desfasados ?? null)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p>
        Partículas: {numero(ultimo?.particulasDibujadas ?? null)}. Cables recalculados al arrastrar, como máximo:{' '}
        {numero(ultimo?.maxCablesRecalculadosAlArrastrar ?? null)} de {totalCables}.
      </p>
      <div className="controles">
        <button type="button" onClick={alReiniciar}>
          Reiniciar medición
        </button>
        <label>
          <input
            type="checkbox"
            checked={comprobacion}
            onChange={(e) => alCambiarComprobacion(e.target.checked)}
          />{' '}
          Dibujar el trazado de comprobación
        </label>
      </div>
    </section>
  );
}
