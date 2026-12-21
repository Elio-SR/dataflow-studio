import { catalogo } from '../../catalog';
import type { Formato } from '../../domain';
import { crearGrafo, revisarArista, salidasDelGrafo, type ProblemaEnlace } from '../../validation';
import type { DisenoJuego } from './modelo';
import { escenarioDe } from './estado';

export interface InfoArista {
  readonly formatos: readonly Formato[];
  readonly problemas: readonly ProblemaEnlace[];
}

/** Formato en tránsito y estado de cada conexión del diseño, para las etiquetas de los cables */
export function infoAristas(d: DisenoJuego): Map<string, InfoArista> {
  const escenario = escenarioDe(d);
  const g = crearGrafo(escenario, d);
  const salidas = salidasDelGrafo(catalogo, escenario, g);
  const info = new Map<string, InfoArista>();
  for (const a of d.aristas) {
    info.set(`${a.de}>${a.a}`, {
      formatos: a.tipo === 'flujo' ? [...(salidas.get(a.de)?.formatos ?? [])] : [],
      problemas: revisarArista(catalogo, g, salidas, a),
    });
  }
  return info;
}
