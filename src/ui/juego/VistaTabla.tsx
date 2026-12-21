import { catalogo } from '../../catalog';
import { nombre, RETO, usarJuego } from './estado';
import { ESTADO_OPERACION, NOMBRE_CAPA } from './textos';

/** Equivalente al lienzo para lectores de pantalla y teclado */
export function VistaTabla() {
  const diseno = usarJuego((s) => s.diseno);
  const partida = usarJuego((s) => s.partida);
  const desactualizada = usarJuego((s) => s.desactualizada);
  const seleccionar = usarJuego((s) => s.seleccionar);
  const filas = [
    ...RETO.escenario.fuentes.map((f) => ({ id: f.id, tipo: 'fuente' as const, capa: 'Fuente' })),
    ...diseno.nodos.map((n) => ({ id: n.id, tipo: 'nodo' as const, capa: NOMBRE_CAPA[catalogo.componentes.get(n.componente)?.capa ?? 'procesamiento'] })),
  ];
  return (
    <div className="h-full overflow-auto p-4">
      <table className="w-full border-collapse text-sm">
        <caption className="mb-2 text-left font-bold">Arquitectura en forma de tabla</caption>
        <thead>
          <tr className="border-b-2 border-slate-400 text-left">
            <th scope="col" className="p-1">Elemento</th>
            <th scope="col" className="p-1">Capa</th>
            <th scope="col" className="p-1">Recibe de</th>
            <th scope="col" className="p-1">Envía a</th>
            <th scope="col" className="p-1">Estado tras Run</th>
          </tr>
        </thead>
        <tbody>
          {filas.map((f) => {
            const estado = partida && !desactualizada ? partida.secuencia.estados.get(f.id) : undefined;
            return (
              <tr key={f.id} className="border-b border-slate-200">
                <th scope="row" className="p-1 text-left font-normal">
                  <button type="button" className="font-semibold underline" onClick={() => seleccionar({ tipo: f.tipo, id: f.id })}>
                    {nombre(diseno, f.id)}
                  </button>
                </th>
                <td className="p-1">{f.capa}</td>
                <td className="p-1">{diseno.aristas.filter((a) => a.a === f.id).map((a) => nombre(diseno, a.de) + (a.tipo === 'contexto' ? ' (contexto)' : '')).join(', ') || '—'}</td>
                <td className="p-1">{diseno.aristas.filter((a) => a.de === f.id).map((a) => nombre(diseno, a.a) + (a.tipo === 'contexto' ? ' (contexto)' : '')).join(', ') || '—'}</td>
                <td className="p-1">{estado ? ESTADO_OPERACION[estado].texto : '—'}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
