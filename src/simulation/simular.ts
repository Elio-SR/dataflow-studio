import type {
  Catalogo,
  Componente,
  Diseno,
  Escenario,
  NodoDiseno,
  ResultadoNodo,
  ResultadoObjetivo,
  ResultadoSimulacion,
} from '../domain';
import {
  capacidadEfectiva,
  demandaFuente,
  disponibilidadNodo,
  penalizacionComplejidad,
  perdidaYEspera,
  terabytes,
  utilizacion,
} from './formulas';
import { ordenTopologico } from './grafo';

/** Duración del pico cuando ninguna fuente la declara. Solo influye si el nodo tiene buffer. */
export const DURACION_PICO_POR_DEFECTO_S = 3600;
/** Trabajos que procesan el lote completo además de su latencia base (sección 10.4). */
const COMPONENTES_POR_LOTE = new Set(['spark_batch', 'sql_elt', 'entrenamiento_ml']);
const VENTANA_LOTE_S = 3600;

interface Caudal {
  ev: number;
  mb: number;
  diaMb: number;
  duracionPicoS: number | undefined;
}

function componenteDe(catalogo: Catalogo, nodo: NodoDiseno): Componente {
  const c = catalogo.componentes.get(nodo.componente);
  if (!c) throw new Error(`Componente desconocido: ${nodo.componente}`);
  return c;
}

export function simular(catalogo: Catalogo, escenario: Escenario, diseno: Diseno): ResultadoSimulacion {
  const nodos = new Map(diseno.nodos.map((n) => [n.id, n]));
  const fuentes = new Map(escenario.fuentes.map((f) => [f.id, f]));
  const vertices = [...fuentes.keys(), ...nodos.keys()];
  const flujo = diseno.aristas.filter((a) => a.tipo === 'flujo' && (nodos.has(a.a) || fuentes.has(a.a)) && (nodos.has(a.de) || fuentes.has(a.de)));
  // Con un ciclo no hay orden válido: se simula lo que se pueda y la validación lo explica.
  const orden = ordenTopologico(vertices, flujo) ?? vertices;

  const entradas = new Map<string, Caudal>(vertices.map((v) => [v, { ev: 0, mb: 0, diaMb: 0, duracionPicoS: undefined }]));
  const salidas = new Map<string, Caudal>();
  const resultados = new Map<string, ResultadoNodo>();

  for (const v of orden) {
    const fuente = fuentes.get(v);
    let salida: Caudal;
    if (fuente) {
      const d = demandaFuente(fuente);
      salida = { ev: d.ev, mb: d.mb, diaMb: d.volumenDiaMb, duracionPicoS: d.duracionPicoS };
    } else {
      const nodo = nodos.get(v) as NodoDiseno;
      const comp = componenteDe(catalogo, nodo);
      const entrada = entradas.get(v) as Caudal;
      const penal = penalizacionComplejidad(nodo.complejidad, nodo.n_elementos);
      const capMb = capacidadEfectiva(comp.cap_mb_s, nodo.unidades, catalogo.fraccionSerie, penal);
      const capEv = capacidadEfectiva(comp.cap_ev_s, nodo.unidades, catalogo.fraccionSerie, penal);
      const u = utilizacion(entrada.mb, entrada.ev, capMb, capEv);
      const { perdida, espera } = perdidaYEspera({
        demandaMb: entrada.mb,
        utilizacion: u,
        bufferMb: comp.buffer_gb * 1000 * nodo.unidades,
        duracionPicoS: entrada.duracionPicoS ?? DURACION_PICO_POR_DEFECTO_S,
      });
      const porLote = nodo.ventana_s >= VENTANA_LOTE_S || COMPONENTES_POR_LOTE.has(nodo.componente);
      const lote = porLote ? entrada.diaMb / capMb : 0;
      const pasa = (1 - perdida) * nodo.factor_salida;
      const diaAlmacenado = entrada.diaMb * (1 - perdida);

      let costeAlmacenamiento = 0;
      if (comp.capa === 'almacenamiento') {
        costeAlmacenamiento = terabytes(diaAlmacenado / 1000, nodo.retencion_dias, nodo.compresion, nodo.replicas) * (comp.coste_tb_mes ?? 0);
      }
      let costeNodo = nodo.unidades * comp.coste_ud_mes;
      const ciclo = diseno.cicloDeVida;
      if (ciclo && ciclo.nodo === v) {
        const destino = catalogo.componentes.get(ciclo.a);
        if (!destino) throw new Error(`Componente desconocido en el ciclo de vida: ${ciclo.a}`);
        costeNodo += destino.coste_ud_mes;
        costeAlmacenamiento += terabytes(diaAlmacenado / 1000, ciclo.retencion_dias, nodo.compresion, nodo.replicas) * (destino.coste_tb_mes ?? 0);
      }

      resultados.set(v, {
        id: v,
        demandaMb: entrada.mb,
        demandaEv: entrada.ev,
        volumenDiaMb: entrada.diaMb,
        capacidadMb: capMb,
        capacidadEv: capEv,
        utilizacion: u,
        perdida,
        espera,
        latencia: comp.latencia_s + nodo.ventana_s + espera + lote,
        disponibilidad: disponibilidadNodo(comp.disponibilidad, nodo.unidades),
        costeNodo,
        costeAlmacenamiento,
      });
      salida = { ev: entrada.ev * pasa, mb: entrada.mb * pasa, diaMb: entrada.diaMb * pasa, duracionPicoS: entrada.duracionPicoS };
    }
    salidas.set(v, salida);
    for (const a of flujo) {
      if (a.de !== v) continue;
      const destino = entradas.get(a.a);
      if (!destino) continue;
      destino.ev += salida.ev;
      destino.mb += salida.mb;
      destino.diaMb += salida.diaMb;
      if (salida.duracionPicoS !== undefined) {
        destino.duracionPicoS = Math.min(destino.duracionPicoS ?? Infinity, salida.duracionPicoS);
      }
    }
  }

  const objetivos: ResultadoObjetivo[] = escenario.objetivos.map((o) => {
    // Camino más lento desde la fuente que dispara el objetivo, solo por aristas de flujo.
    const mejor = new Map<string, { latencia: number; camino: string[] }>([[o.fuenteDisparo, { latencia: 0, camino: [] }]]);
    for (const v of orden) {
      const actual = mejor.get(v);
      if (!actual) continue;
      for (const a of flujo) {
        if (a.de !== v) continue;
        const r = resultados.get(a.a);
        if (!r) continue;
        const latencia = actual.latencia + r.latencia;
        const previo = mejor.get(a.a);
        if (!previo || latencia > previo.latencia) mejor.set(a.a, { latencia, camino: [...actual.camino, a.a] });
      }
    }
    const llegada = mejor.get(o.consumidor);
    if (!llegada || llegada.camino.length === 0) {
      return { id: o.id, latencia: Infinity, camino: [], disponibilidad: 0, entrega: 0, alcanzable: false };
    }
    let disponibilidad = 1;
    let entrega = 1;
    for (const id of llegada.camino) {
      const r = resultados.get(id);
      disponibilidad *= r?.disponibilidad ?? 0;
      entrega *= 1 - (r?.perdida ?? 0);
    }
    return { id: o.id, latencia: llegada.latencia, camino: llegada.camino, disponibilidad, entrega, alcanzable: true };
  });

  let costeNodos = 0;
  let costeAlmacenamiento = 0;
  let utilizacionMaxima = 0;
  let perdida = 0;
  for (const r of resultados.values()) {
    costeNodos += r.costeNodo;
    costeAlmacenamiento += r.costeAlmacenamiento;
    utilizacionMaxima = Math.max(utilizacionMaxima, r.utilizacion);
    perdida = Math.max(perdida, r.perdida);
  }

  return {
    nodos: resultados,
    objetivos,
    costeNodos,
    costeAlmacenamiento,
    costeTotal: costeNodos + costeAlmacenamiento,
    utilizacionMaxima,
    perdida,
  };
}
