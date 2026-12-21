import type { Arista, Catalogo, Diseno, Escenario, NodoDiseno } from '../../domain';
import { estadoEnlace, type EstadoEnlace } from '../../validation';

export interface Posicion {
  readonly x: number;
  readonly y: number;
}

/** El diseño que construye el jugador, con la posición de cada nodo en el lienzo */
export interface DisenoJuego extends Diseno {
  readonly posiciones: ReadonlyMap<string, Posicion>;
  /** Objetivo → elemento de consumo que el jugador eligió para entregarlo */
  readonly consumidores: ReadonlyMap<string, string>;
}

/** Sección 8, valores por defecto de `factor_salida` */
export const OPERACIONES = {
  transformar: 1,
  limpiar: 0.98,
  agregar: 0.1,
  detectar: 0.01,
  vectorizar: 0.01,
} as const;
export type Operacion = keyof typeof OPERACIONES;

export const factorDeOperacion = (o: Operacion): number => OPERACIONES[o];

export function operacionDeFactor(factor: number): Operacion | undefined {
  return (Object.keys(OPERACIONES) as Operacion[]).find((o) => OPERACIONES[o] === factor);
}

const OPERACION_INICIAL: Partial<Record<string, Operacion>> = { calidad: 'limpiar', vectorizacion: 'vectorizar' };
/** Sección 8: compresión y réplicas por familia de almacén */
const ALMACEN_INICIAL: Partial<Record<string, { compresion: number; replicas: number }>> = {
  data_warehouse: { compresion: 4, replicas: 1 },
  lakehouse: { compresion: 4, replicas: 1 },
  columnas_anchas: { compresion: 2, replicas: 3 },
  hdfs: { compresion: 1, replicas: 3 },
};
const RETENCION_INICIAL_DIAS = 365;

export function nodoPorDefecto(catalogo: Catalogo, componente: string, id: string): NodoDiseno {
  const c = catalogo.componentes.get(componente);
  if (!c) throw new Error(`Componente desconocido: ${componente}`);
  const soloBatch = c.modos?.every((m) => m === 'batch') ?? false;
  const nodo: NodoDiseno = {
    id,
    componente,
    unidades: c.min_unidades,
    // Un conector por lotes recoge lo del día; un microbatch, cada 10 segundos.
    ventana_s: c.capa === 'ingesta' && soloBatch ? 86_400 : c.modos?.includes('microbatch') && c.modos.length === 1 ? 10 : 0,
    factor_salida: factorDeOperacion(OPERACION_INICIAL[componente] ?? 'transformar'),
    retencion_dias: c.capa === 'almacenamiento' ? RETENCION_INICIAL_DIAS : 0,
    compresion: ALMACEN_INICIAL[componente]?.compresion ?? 1,
    replicas: ALMACEN_INICIAL[componente]?.replicas ?? 1,
  };
  if (c.capa === 'almacenamiento') return { ...nodo, controles: [], copia_programada: false, uso_transaccional: false };
  if (c.capa === 'ingesta') return { ...nodo, reintentos: false };
  if (c.capa === 'consumo') return { ...nodo, afecta_personas: false };
  if (componente === 'calidad') return { ...nodo, tratamientos: ['validacion_esquema'] };
  return nodo;
}

export function siguienteId(d: Diseno, componente: string): string {
  const usados = new Set(d.nodos.map((n) => n.id));
  for (let i = 1; ; i += 1) {
    const id = `${componente}_${i}`;
    if (!usados.has(id)) return id;
  }
}

export function agregarNodo(d: DisenoJuego, catalogo: Catalogo, componente: string, posicion: Posicion): DisenoJuego {
  const id = siguienteId(d, componente);
  const posiciones = new Map(d.posiciones);
  posiciones.set(id, posicion);
  return { ...d, nodos: [...d.nodos, nodoPorDefecto(catalogo, componente, id)], posiciones };
}

export function actualizarNodo(d: DisenoJuego, id: string, cambios: Partial<Omit<NodoDiseno, 'id' | 'componente'>>): DisenoJuego {
  return { ...d, nodos: d.nodos.map((n) => (n.id === id ? { ...n, ...cambios } : n)) };
}

export function moverNodo(d: DisenoJuego, id: string, posicion: Posicion): DisenoJuego {
  const posiciones = new Map(d.posiciones);
  posiciones.set(id, posicion);
  return { ...d, posiciones };
}

export function quitarNodo(d: DisenoJuego, id: string): DisenoJuego {
  const posiciones = new Map(d.posiciones);
  posiciones.delete(id);
  return {
    ...d,
    nodos: d.nodos.filter((n) => n.id !== id),
    aristas: d.aristas.filter((a) => a.de !== id && a.a !== id),
    posiciones,
    consumidores: new Map([...d.consumidores].filter(([, nodo]) => nodo !== id)),
  };
}

/** Un modelo, unos vectores para la inferencia o una revisión humana no transportan datos: dan contexto. */
export function tipoDeConexion(d: Diseno, de: string, a: string): Arista['tipo'] {
  const origen = d.nodos.find((n) => n.id === de)?.componente;
  const destino = d.nodos.find((n) => n.id === a)?.componente;
  if (origen === 'entrenamiento_ml' || origen === 'supervision_humana') return 'contexto';
  if (origen === 'vectorizacion' && destino === 'inferencia_ml') return 'contexto';
  return 'flujo';
}

export interface ResultadoConexion {
  readonly diseno: DisenoJuego;
  readonly resultado: EstadoEnlace;
}

export function conectar(d: DisenoJuego, catalogo: Catalogo, escenario: Escenario, de: string, a: string): ResultadoConexion {
  if (de === a) return { diseno: d, resultado: { estado: 'error', regla: 'CICLO', problemas: [{ estado: 'error', regla: 'CICLO' }] } };
  if (d.aristas.some((x) => x.de === de && x.a === a)) return { diseno: d, resultado: { estado: 'ok' } };
  const arista: Arista = { de, a, tipo: tipoDeConexion(d, de, a) };
  const resultado = estadoEnlace(catalogo, escenario, d, arista);
  if (resultado.estado === 'error') return { diseno: d, resultado };
  return { diseno: { ...d, aristas: [...d.aristas, arista] }, resultado };
}

export function desconectar(d: DisenoJuego, de: string, a: string): DisenoJuego {
  return { ...d, aristas: d.aristas.filter((x) => !(x.de === de && x.a === a)) };
}

export function cambiarDeclaracion(d: DisenoJuego, id: string, marcada: boolean): DisenoJuego {
  const resto = d.declaraciones.filter((x) => x !== id);
  return { ...d, declaraciones: marcada ? [...resto, id] : resto };
}

export function asignarConsumidor(d: DisenoJuego, objetivo: string, nodo: string | null): DisenoJuego {
  const consumidores = new Map(d.consumidores);
  if (nodo) consumidores.set(objetivo, nodo);
  else consumidores.delete(objetivo);
  return { ...d, consumidores };
}

export function objetivosSinConsumidor(escenario: Escenario, d: DisenoJuego): string[] {
  return escenario.objetivos.filter((o) => !d.nodos.some((n) => n.id === d.consumidores.get(o.id))).map((o) => o.id);
}

/**
 * El supuesto nombra el consumidor de su solución de referencia; en el juego cada objetivo
 * lo recibe el elemento que eligió el jugador. Sin elección, el objetivo no tiene consumidor.
 */
export function escenarioDelDiseno(escenario: Escenario, d: DisenoJuego): Escenario {
  return { ...escenario, objetivos: escenario.objetivos.map((o) => ({ ...o, consumidor: d.consumidores.get(o.id) ?? '' })) };
}
