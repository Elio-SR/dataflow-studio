import type { Diseno, Escenario, ResultadoSimulacion } from '../domain';
import { demandaFuente, ordenTopologico } from '../simulation';

export const PARTICULAS_MAXIMAS = 600;
const DURACION_MINIMA_S = 10;
const DURACION_MAXIMA_S = 20;
/** Tiempo simulado que ocupa la duración máxima: dos días */
const TIEMPO_SIMULADO_LARGO_S = 172_800;
/** Fracción del cable que recorre una partícula por segundo real */
const VELOCIDAD_PARTICULA = 0.5;
/** Segundos reales que tarda un bloque en recorrer su cable */
const VIAJE_LOTE_S = 1;
const UMBRAL_AJUSTADO = 0.7;

export type EstadoOperacion = 'nominal' | 'ajustado' | 'degradado' | 'fallido';

export interface Tramo {
  readonly de: string;
  readonly a: string;
  /** Lo que sale de un proceso con ventana viaja en bloques; lo demás, en partículas continuas */
  readonly forma: 'continuo' | 'lote';
  readonly ventanaS: number;
  /** MB/s en pico que salen del origen */
  readonly caudalMb: number;
  readonly particulas: number;
  /** Partículas que caen al llegar a un destino que pierde datos */
  readonly perdidas: number;
}

export interface Secuencia {
  readonly duracionS: number;
  readonly tiempoSimuladoS: number;
  readonly mbPorParticula: number;
  readonly tramos: readonly Tramo[];
  readonly estados: ReadonlyMap<string, EstadoOperacion>;
  readonly primerFallo?: { readonly nodo: string; readonly instanteS: number } | undefined;
}

export interface ParticulaEnCuadro {
  /** De 0 (origen) a 1 (destino) */
  readonly progreso: number;
  readonly perdida: boolean;
}

export interface TramoEnCuadro {
  readonly de: string;
  readonly a: string;
  readonly particulas: readonly ParticulaEnCuadro[];
  /** En un bloque que aún no ha salido, segundos simulados que faltan */
  readonly cuentaAtrasS?: number | undefined;
}

export interface Cuadro {
  readonly relojS: number;
  readonly tramos: readonly TramoEnCuadro[];
}

/** 1, 2 o 5 por una potencia de 10, el primero que no sea menor que `x` */
function redondearHaciaArriba(x: number): number {
  if (x <= 0) return 1;
  const potencia = 10 ** Math.floor(Math.log10(x));
  for (const m of [1, 2, 5, 10]) if (m * potencia >= x) return m * potencia;
  return 10 * potencia;
}

function estadoDe(utilizacion: number, perdida: number): EstadoOperacion {
  if (perdida > 0) return 'fallido';
  if (utilizacion > 1) return 'degradado';
  return utilizacion > UMBRAL_AJUSTADO ? 'ajustado' : 'nominal';
}

/** Un proceso de 1 segundo y otro de 24 horas caben en la misma secuencia: el reloj avanza de forma exponencial. */
export function relojSimulado(sec: Pick<Secuencia, 'duracionS' | 'tiempoSimuladoS'>, tReal: number): number {
  const t = Math.min(Math.max(tReal, 0), sec.duracionS);
  return (1 + sec.tiempoSimuladoS) ** (t / sec.duracionS) - 1;
}

function instanteReal(sec: Pick<Secuencia, 'duracionS' | 'tiempoSimuladoS'>, simuladoS: number): number {
  const s = Math.min(Math.max(simuladoS, 0), sec.tiempoSimuladoS);
  return (sec.duracionS * Math.log1p(s)) / Math.log1p(sec.tiempoSimuladoS);
}

export function crearSecuencia(escenario: Escenario, diseno: Diseno, simulacion: ResultadoSimulacion): Secuencia {
  const nodos = new Map(diseno.nodos.map((n) => [n.id, n]));
  const fuentes = new Map(escenario.fuentes.map((f) => [f.id, f]));
  const flujo = diseno.aristas.filter((a) => a.tipo === 'flujo' && (nodos.has(a.de) || fuentes.has(a.de)) && nodos.has(a.a));

  const caudalDe = (id: string): number => {
    const f = fuentes.get(id);
    if (f) return demandaFuente(f).mb;
    const n = nodos.get(id);
    const r = simulacion.nodos.get(id);
    return n && r ? r.demandaMb * n.factor_salida * (1 - r.perdida) : 0;
  };

  const latencias = simulacion.objetivos.filter((o) => o.alcanzable && Number.isFinite(o.latencia)).map((o) => o.latencia);
  const tiempoSimuladoS = Math.max(1, ...latencias);
  const proporcion = Math.min(1, Math.max(0, Math.log10(tiempoSimuladoS) / Math.log10(TIEMPO_SIMULADO_LARGO_S)));
  const duracionS = DURACION_MINIMA_S + (DURACION_MAXIMA_S - DURACION_MINIMA_S) * proporcion;

  const caudales = flujo.map((a) => caudalDe(a.de));
  const total = caudales.reduce((s, c) => s + c, 0);
  // Cada tramo tiene al menos una partícula, así que el reparto proporcional usa lo que queda.
  const mbPorParticula = redondearHaciaArriba(total / Math.max(1, PARTICULAS_MAXIMAS - flujo.length));

  const tramos: Tramo[] = flujo.map((a, i) => {
    const caudalMb = caudales[i] ?? 0;
    const particulas = caudalMb > 0 ? Math.max(1, Math.floor(caudalMb / mbPorParticula)) : 0;
    const ventanaS = nodos.get(a.de)?.ventana_s ?? 0;
    const perdida = simulacion.nodos.get(a.a)?.perdida ?? 0;
    return { de: a.de, a: a.a, forma: ventanaS > 0 ? 'lote' : 'continuo', ventanaS, caudalMb, particulas, perdidas: Math.round(particulas * perdida) };
  });

  const estados = new Map<string, EstadoOperacion>();
  for (const n of diseno.nodos) {
    const r = simulacion.nodos.get(n.id);
    if (r) estados.set(n.id, estadoDe(r.utilizacion, r.perdida));
  }

  // Momento en que los datos llegan a cada nodo, para detenerse en el primer fallo.
  const llegada = new Map<string, number>();
  const orden = ordenTopologico([...fuentes.keys(), ...nodos.keys()], flujo) ?? [];
  for (const v of orden) {
    for (const a of flujo.filter((x) => x.a === v)) {
      const salida = (llegada.get(a.de) ?? 0) + (simulacion.nodos.get(a.de)?.latencia ?? 0);
      llegada.set(v, Math.max(llegada.get(v) ?? 0, salida));
    }
  }
  const base = { duracionS, tiempoSimuladoS };
  const fallos = orden.filter((v) => estados.get(v) === 'fallido');
  const primero = fallos.reduce<string | undefined>((m, v) => (m === undefined || (llegada.get(v) ?? 0) < (llegada.get(m) ?? 0) ? v : m), undefined);
  const primerFallo = primero === undefined ? undefined : { nodo: primero, instanteS: instanteReal(base, llegada.get(primero) ?? 0) };

  return { duracionS, tiempoSimuladoS, mbPorParticula, tramos, estados, primerFallo };
}

/** Reparte las `k` partículas perdidas entre las `n` del tramo, sin azar */
function esPerdida(i: number, n: number, k: number): boolean {
  return Math.floor(((i + 1) * k) / n) > Math.floor((i * k) / n);
}

export function cuadro(sec: Secuencia, tReal: number): Cuadro {
  const relojS = relojSimulado(sec, tReal);
  const tramos = sec.tramos.map((t): TramoEnCuadro => {
    if (t.forma === 'continuo') {
      const particulas = Array.from({ length: t.particulas }, (_, i) => ({
        progreso: (((i / t.particulas + VELOCIDAD_PARTICULA * tReal) % 1) + 1) % 1,
        perdida: esPerdida(i, t.particulas, t.perdidas),
      }));
      return { de: t.de, a: t.a, particulas };
    }
    const salida = instanteReal(sec, t.ventanaS);
    if (tReal < salida) return { de: t.de, a: t.a, particulas: [], cuentaAtrasS: t.ventanaS - relojS };
    const avance = Math.min(1, (tReal - salida) / VIAJE_LOTE_S);
    // Un bloque compacto: las partículas van juntas, separadas un 2 % del cable.
    const particulas = Array.from({ length: t.particulas }, (_, i) => ({
      progreso: Math.max(0, avance - (0.02 * i) / Math.max(1, t.particulas)),
      perdida: esPerdida(i, t.particulas, t.perdidas),
    }));
    return { de: t.de, a: t.a, particulas };
  });
  return { relojS, tramos };
}
