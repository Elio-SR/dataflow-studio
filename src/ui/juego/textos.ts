import type { Capa, Catalogo, Formato } from '../../domain';
import type { Patron } from '../../validation';
import type { EstadoOperacion } from '../../playback';
import type { DisenoJuego } from './modelo';

export const NOMBRE_CAPA: Record<Capa | 'fuente', string> = {
  fuente: 'Fuente',
  ingesta: 'Ingesta',
  procesamiento: 'Procesamiento',
  almacenamiento: 'Almacenamiento',
  consumo: 'Consumo',
};

/** El color acompaña siempre a un texto y a una forma: ningún estado depende solo de él */
export const COLOR_CAPA: Record<Capa | 'fuente', string> = {
  fuente: 'border-slate-500 bg-slate-50',
  ingesta: 'border-sky-600 bg-sky-50',
  procesamiento: 'border-violet-600 bg-violet-50',
  almacenamiento: 'border-amber-600 bg-amber-50',
  consumo: 'border-emerald-600 bg-emerald-50',
};

export const SIMBOLO_CAPA: Record<Capa | 'fuente', string> = {
  fuente: '◉',
  ingesta: '⇥',
  procesamiento: '⚙',
  almacenamiento: '▤',
  consumo: '◧',
};

export const NOMBRE_FORMATO: Record<Formato, string> = {
  tabla: 'tablas',
  semiestructurado: 'datos semiestructurados',
  binario: 'datos no estructurados',
  vector: 'vectores',
  agregado: 'datos agregados',
};

export const ESTADO_OPERACION: Record<EstadoOperacion, { texto: string; simbolo: string }> = {
  nominal: { texto: 'Nominal', simbolo: '✓' },
  ajustado: { texto: 'Ajustado', simbolo: '◐' },
  degradado: { texto: 'Degradado', simbolo: '⚠' },
  fallido: { texto: 'Pierde datos', simbolo: '✕' },
};

/** Sección 6, patrones reconocidos */
export const PATRONES: Record<Patron, { nombre: string; limite: string }> = {
  etl: { nombre: 'ETL', limite: 'CPU y memoria del motor de transformación' },
  elt: { nombre: 'ELT', limite: 'Coste de cómputo y datos en bruto que proteger' },
  streaming: { nombre: 'Streaming', limite: 'Complejidad operativa' },
  batch_y_streaming: { nombre: 'Batch y streaming combinados', limite: 'Dos caminos que mantener' },
};

/** Iniciales del componente para su icono propio */
export function iniciales(nombre: string): string {
  const palabras = nombre.replace(/\(.*?\)/g, '').split(/\s+/).filter((p) => p.length > 2 || /^[A-Z]/.test(p));
  return palabras
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');
}

export function nombreVisible(catalogo: Catalogo, d: DisenoJuego, nombresFuentes: ReadonlyMap<string, string>, id: string): string {
  const fuente = nombresFuentes.get(id);
  if (fuente) return fuente;
  const nodo = d.nodos.find((n) => n.id === id);
  if (!nodo) return id;
  const base = catalogo.componentes.get(nodo.componente)?.nombre ?? nodo.componente;
  const iguales = d.nodos.filter((n) => n.componente === nodo.componente);
  return iguales.length > 1 ? `${base} ${iguales.indexOf(nodo) + 1}` : base;
}

const euros = new Intl.NumberFormat('es-ES', { maximumFractionDigits: 0, useGrouping: 'always' });
const decimal = new Intl.NumberFormat('es-ES', { maximumFractionDigits: 2, useGrouping: 'always' });

export const formatoEuros = (x: number): string => `${euros.format(x)} €`;
export const formatoNumero = (x: number): string => decimal.format(x);
export const formatoPorcentaje = (x: number, decimales = 1): string =>
  `${new Intl.NumberFormat('es-ES', { maximumFractionDigits: decimales, useGrouping: 'always' }).format(x * 100)} %`;

export function formatoDuracion(s: number): string {
  if (s < 60) return `${decimal.format(s)} s`;
  if (s < 3600) return `${decimal.format(s / 60)} min`;
  return `${decimal.format(s / 3600)} h`;
}
