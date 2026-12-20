import type { Fuente, NodoDiseno } from '../domain';

export const SEGUNDOS_DIA = 86_400;

export interface Demanda {
  /** Eventos por segundo en pico */
  readonly ev: number;
  /** MB/s en pico */
  readonly mb: number;
  /** MB al día */
  readonly volumenDiaMb: number;
  /** Duración del pico usada para el exceso, si la fuente la declara */
  readonly duracionPicoS: number | undefined;
}

/** Sección 10.1. En una entrega concentrada, los 86.400 s se sustituyen por la duración del envío. */
export function demandaFuente(f: Fuente): Demanda {
  const segundos = f.duracion_pico_s ?? SEGUNDOS_DIA;
  const ev = (f.registros_dia / segundos) * f.factor_pico;
  return {
    ev,
    mb: (ev * f.kb_registro) / 1000,
    volumenDiaMb: (f.registros_dia * f.kb_registro) / 1000,
    duracionPicoS: f.duracion_pico_s,
  };
}

/** Sección 10.2: ley de Amdahl y penalización por complejidad. */
export function capacidadEfectiva(capacidadUnidad: number, unidades: number, fraccionSerie: number, penalizacion = 1): number {
  const unidadesEfectivas = unidades / (1 + fraccionSerie * (unidades - 1));
  return (capacidadUnidad * unidadesEfectivas) / penalizacion;
}

export function penalizacionComplejidad(complejidad: NodoDiseno['complejidad'], n: number | undefined): number {
  if (!complejidad || complejidad === 'lineal' || n === undefined) return 1;
  if (complejidad === 'n_log_n') return Math.max(1, Math.log2(n) / 10);
  return Math.max(1, n / 10_000);
}

/** Sección 10.3 */
export function utilizacion(demandaMb: number, demandaEv: number, capacidadMb: number, capacidadEv: number): number {
  return Math.max(demandaMb / capacidadMb, demandaEv / capacidadEv);
}

export interface EntradaPerdida {
  readonly demandaMb: number;
  readonly utilizacion: number;
  /** MB que el nodo puede retener */
  readonly bufferMb: number;
  readonly duracionPicoS: number;
}

/**
 * Sección 10.3. Se calcula en MB: cuando el límite son los eventos, el exceso en eventos
 * equivale a la misma fracción de MB, porque cada evento lleva su tamaño.
 */
export function perdidaYEspera(e: EntradaPerdida): { perdida: number; espera: number } {
  if (e.utilizacion <= 1 || e.demandaMb === 0) return { perdida: 0, espera: 0 };
  const capacidadUtil = e.demandaMb / e.utilizacion;
  const exceso = (e.demandaMb - capacidadUtil) * e.duracionPicoS;
  const perdida = Math.max(0, exceso - e.bufferMb) / (e.demandaMb * e.duracionPicoS);
  const espera = Math.min(exceso, e.bufferMb) / capacidadUtil;
  return { perdida, espera };
}

/** Sección 10.5 */
export function disponibilidadNodo(disponibilidadUnidad: number, unidades: number): number {
  return 1 - (1 - disponibilidadUnidad) ** unidades;
}

/** Sección 10.6 */
export function terabytes(gbDia: number, dias: number, compresion: number, replicas: number): number {
  return ((gbDia * dias) / 1000 / compresion) * replicas;
}
