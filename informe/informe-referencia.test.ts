import { it } from 'vitest';
import { catalogo } from '../src/catalog';
import { evaluar } from '../src/evaluation';
import { datosDeReferencia } from '../src/scenarios';

/**
 * Muestra, para cada valor esperado de los supuestos, el valor guardado y el que calcula el motor.
 * No cambia nada: los valores esperados solo se actualizan a mano, con la aprobación del autor.
 */
it('informe de referencia', () => {
  const filas: string[][] = [['Supuesto', 'Valor', 'Esperado', 'Calculado', '']];
  const redondear = (v: number, decimales: number) => Number(v.toFixed(decimales));
  const fila = (s: string, campo: string, esperado: number, calculado: number, decimales: number) => {
    const c = redondear(calculado, decimales);
    filas.push([s, campo, String(esperado), String(c), c === esperado ? '' : '≠']);
  };
  for (const s of datosDeReferencia.supuestos) {
    const r = evaluar(catalogo, s.escenario, s.solucion);
    fila(s.id, 'coste_nodos', s.esperado.coste_nodos, r.simulacion.costeNodos, 0);
    fila(s.id, 'coste_almacenamiento', s.esperado.coste_almacenamiento, r.simulacion.costeAlmacenamiento, 0);
    fila(s.id, 'coste_total', s.esperado.coste_total, r.simulacion.costeTotal, 0);
    fila(s.id, 'perdida', s.esperado.perdida, r.simulacion.perdida, 4);
    fila(s.id, 'utilizacion_maxima', s.esperado.utilizacion_maxima, r.simulacion.utilizacionMaxima, 4);
    for (const o of r.simulacion.objetivos) {
      const e = s.esperadoObjetivos.get(o.id);
      if (!e) continue;
      fila(s.id, `${o.id}.latencia_s`, e.latencia_s, o.latencia, 2);
      fila(s.id, `${o.id}.disponibilidad`, e.disponibilidad, o.disponibilidad, 4);
    }
    filas.push([s.id, 'nota', `≥ ${s.esperado.nota_minima}`, String(redondear(r.evaluacion.nota, 2)), r.evaluacion.nota >= s.esperado.nota_minima ? '' : '≠']);
  }
  const anchos = filas[0]?.map((_, i) => Math.max(...filas.map((f) => (f[i] ?? '').length))) ?? [];
  const texto = filas.map((f) => f.map((c, i) => c.padEnd(anchos[i] ?? 0)).join('  ')).join('\n');
  const diferencias = filas.filter((f) => f[4] === '≠').length;
  console.log(`${texto}\n\nDiferencias: ${diferencias}`);
});
