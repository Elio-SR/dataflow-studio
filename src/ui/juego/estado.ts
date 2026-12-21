import { create } from 'zustand';
import { catalogo } from '../../catalog';
import { rellenar, TEXTOS_HALLAZGOS } from '../../content';
import { construirInforme, evaluar, type EntradaInforme, type ResultadoEvaluacion } from '../../evaluation';
import { avanzar, crearSecuencia, iniciar, repetir, verAlInstante, type EstadoReproductor, type Secuencia, type Velocidad } from '../../playback';
import { datosDeReferencia, type DatosJugables, type Supuesto } from '../../scenarios';
import { patronesReconocidos, type EstadoEnlace, type Patron } from '../../validation';
import * as modelo from './modelo';
import { NOMBRE_FORMATO, nombreVisible, PATRONES } from './textos';

const supuesto = datosDeReferencia.supuestos.find((s) => s.id === 'perecederos');
if (!supuesto?.jugable) throw new Error('Perecederos no tiene datos jugables.');

export const RETO: Supuesto & { readonly jugable: DatosJugables } = { ...supuesto, jugable: supuesto.jugable };

/** Las fuentes ocupan la primera columna del lienzo */
export const posicionFuente = (i: number): modelo.Posicion => ({ x: 0, y: i * 140 });

const disenoInicial: modelo.DisenoJuego = { nodos: [], aristas: [], declaraciones: [], posiciones: new Map(), consumidores: new Map() };

export type Seleccion = { readonly tipo: 'fuente' | 'nodo'; readonly id: string } | null;

export interface Partida {
  readonly resultado: ResultadoEvaluacion;
  readonly secuencia: Secuencia;
  readonly informe: readonly EntradaInforme[];
}

interface Estado {
  readonly diseno: modelo.DisenoJuego;
  readonly seleccion: Seleccion;
  /** Conexión con teclado: origen elegido, a la espera del destino */
  readonly origenConexion: string | null;
  /** Último aviso para lectores de pantalla y para la vista */
  readonly aviso: { readonly texto: string; readonly tipo: 'info' | 'aviso' | 'error' } | null;
  readonly patronesAnunciados: readonly Patron[];
  readonly partida: Partida | null;
  /** El diseño cambió después del último Run */
  readonly desactualizada: boolean;
  readonly reproductor: EstadoReproductor;
  readonly detenerEnFallo: boolean;
  readonly falloMostrado: boolean;
  readonly vistaTabla: boolean;
  readonly movimientoReducido: boolean;
  readonly mejorNota: number | null;
  readonly pestana: 'encargo' | 'ficha' | 'resultado';

  agregar(componente: string): void;
  mover(id: string, posicion: modelo.Posicion): void;
  actualizar(id: string, cambios: Parameters<typeof modelo.actualizarNodo>[2]): void;
  quitar(id: string): void;
  conectar(de: string, a: string): EstadoEnlace;
  desconectar(de: string, a: string): void;
  declarar(id: string, marcada: boolean): void;
  asignarConsumidor(objetivo: string, nodo: string | null): void;
  seleccionar(s: Seleccion): void;
  empezarConexion(id: string | null): void;
  ejecutar(): void;
  avanzarTiempo(dtS: number): void;
  alternarPausa(): void;
  repetir(): void;
  saltar(segundos: number): void;
  verAlInstante(): void;
  cambiarVelocidad(v: Velocidad): void;
  cambiarDetenerEnFallo(v: boolean): void;
  cambiarVistaTabla(v: boolean): void;
  cambiarMovimientoReducido(v: boolean): void;
  cambiarPestana(p: 'encargo' | 'ficha' | 'resultado'): void;
  avisar(texto: string, tipo?: 'info' | 'aviso' | 'error'): void;
}

/** El escenario con los consumidores que eligió el jugador; es el que recibe el motor */
export const escenarioDe = (d: modelo.DisenoJuego) => modelo.escenarioDelDiseno(RETO.escenario, d);

export const nombre = (d: modelo.DisenoJuego, id: string): string => nombreVisible(catalogo, d, RETO.jugable.nombresFuentes, id);

/** Explica el estado de un enlace con los textos aprobados de los hallazgos */
export function motivoEnlace(d: modelo.DisenoJuego, de: string, a: string, r: EstadoEnlace): string {
  if (r.estado === 'ok') return `${nombre(d, de)} conectado con ${nombre(d, a)}.`;
  if (r.regla === 'CICLO') return 'Un nodo no puede conectarse consigo mismo.';
  const t = TEXTOS_HALLAZGOS[r.regla];
  const valores = { nodo: nombre(d, a), fuente: nombre(d, de), formato: r.formato ? NOMBRE_FORMATO[r.formato] : '' };
  return `${rellenar(t.que, valores)}. ${rellenar(t.porque, valores)}. ${rellenar(t.como, valores)}.`;
}

const prefiereMenosMovimiento = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;

export const usarJuego = create<Estado>()((set, get) => {
  const cambiarDiseno = (diseno: modelo.DisenoJuego) => {
    const anunciados = get().patronesAnunciados;
    const nuevos = patronesReconocidos(catalogo, escenarioDe(diseno), diseno).diseno.filter((p) => !anunciados.includes(p));
    set({ diseno, desactualizada: get().partida !== null });
    if (nuevos.length > 0) {
      const p = nuevos[nuevos.length - 1] as Patron;
      set({ patronesAnunciados: [...anunciados, ...nuevos] });
      get().avisar(`Patrón reconocido: ${PATRONES[p].nombre}. Su principal límite: ${PATRONES[p].limite.toLowerCase()}.`, 'info');
    }
  };

  return {
    diseno: disenoInicial,
    seleccion: null,
    origenConexion: null,
    aviso: null,
    patronesAnunciados: [],
    partida: null,
    desactualizada: false,
    reproductor: { ...iniciar(), enPausa: true },
    detenerEnFallo: true,
    falloMostrado: false,
    vistaTabla: false,
    movimientoReducido: prefiereMenosMovimiento,
    mejorNota: null,
    pestana: 'encargo',

    agregar(componente) {
      const d = get().diseno;
      // Cada pieza nueva aparece en la columna de su capa, debajo de las que ya hay.
      const capa = catalogo.componentes.get(componente)?.capa ?? 'procesamiento';
      const columna = { ingesta: 1, procesamiento: 2, almacenamiento: 3, consumo: 4 }[capa];
      const enColumna = d.nodos.filter((n) => catalogo.componentes.get(n.componente)?.capa === capa).length;
      const nuevo = modelo.agregarNodo(d, catalogo, componente, { x: columna * 240, y: enColumna * 120 });
      const id = nuevo.nodos[nuevo.nodos.length - 1]?.id ?? '';
      cambiarDiseno(nuevo);
      set({ seleccion: { tipo: 'nodo', id }, pestana: 'ficha' });
      get().avisar(`${nombre(nuevo, id)} añadido al lienzo.`);
    },
    mover(id, posicion) {
      set({ diseno: modelo.moverNodo(get().diseno, id, posicion) });
    },
    actualizar(id, cambios) {
      cambiarDiseno(modelo.actualizarNodo(get().diseno, id, cambios));
    },
    quitar(id) {
      const d = get().diseno;
      const texto = `${nombre(d, id)} quitado del lienzo.`;
      cambiarDiseno(modelo.quitarNodo(d, id));
      set({ seleccion: null, origenConexion: null });
      get().avisar(texto);
    },
    conectar(de, a) {
      const d = get().diseno;
      const { diseno, resultado } = modelo.conectar(d, catalogo, escenarioDe(d), de, a);
      if (diseno !== d) cambiarDiseno(diseno);
      get().avisar(motivoEnlace(d, de, a, resultado), resultado.estado === 'ok' ? 'info' : resultado.estado);
      set({ origenConexion: null });
      return resultado;
    },
    desconectar(de, a) {
      const d = get().diseno;
      cambiarDiseno(modelo.desconectar(d, de, a));
      get().avisar(`Conexión de ${nombre(d, de)} a ${nombre(d, a)} quitada.`);
    },
    declarar(id, marcada) {
      cambiarDiseno(modelo.cambiarDeclaracion(get().diseno, id, marcada));
    },
    asignarConsumidor(objetivo, nodo) {
      cambiarDiseno(modelo.asignarConsumidor(get().diseno, objetivo, nodo));
    },
    seleccionar(seleccion) {
      set({ seleccion, pestana: seleccion ? 'ficha' : get().pestana });
    },
    empezarConexion(id) {
      set({ origenConexion: id });
      if (id) get().avisar(`Origen elegido: ${nombre(get().diseno, id)}. Elige el destino en la ficha y confirma.`);
    },
    ejecutar() {
      const d = get().diseno;
      if (modelo.objetivosSinConsumidor(RETO.escenario, d).length > 0) {
        set({ pestana: 'encargo' });
        get().avisar('Antes de Run, elige en el encargo qué elemento entrega cada objetivo.', 'error');
        return;
      }
      const escenario = escenarioDe(d);
      const resultado = evaluar(catalogo, escenario, d);
      const secuencia = crearSecuencia(escenario, d, resultado.simulacion);
      const informe = construirInforme(escenario, resultado);
      const nota = resultado.evaluacion.nota;
      const reproductor = get().movimientoReducido ? verAlInstante(iniciar(), secuencia.duracionS) : iniciar();
      set({
        partida: { resultado, secuencia, informe },
        desactualizada: false,
        reproductor,
        falloMostrado: false,
        mejorNota: Math.max(get().mejorNota ?? 0, nota),
        pestana: get().movimientoReducido ? 'resultado' : get().pestana,
      });
      get().avisar(get().movimientoReducido ? 'Simulación terminada. Resultado disponible.' : 'Simulación en marcha.');
    },
    avanzarTiempo(dtS) {
      const { partida, reproductor, detenerEnFallo, falloMostrado } = get();
      if (!partida) return;
      const siguiente = avanzar(reproductor, dtS, partida.secuencia.duracionS);
      const fallo = partida.secuencia.primerFallo;
      if (detenerEnFallo && !falloMostrado && fallo && reproductor.t < fallo.instanteS && siguiente.t >= fallo.instanteS) {
        set({ reproductor: { ...siguiente, t: fallo.instanteS, enPausa: true }, falloMostrado: true, seleccion: { tipo: 'nodo', id: fallo.nodo }, pestana: 'ficha' });
        get().avisar(`Pausa en el primer fallo: ${nombre(get().diseno, fallo.nodo)} pierde datos.`, 'error');
        return;
      }
      const acaba = siguiente.t >= partida.secuencia.duracionS && reproductor.t < partida.secuencia.duracionS;
      set(acaba ? { reproductor: siguiente, pestana: 'resultado' } : { reproductor: siguiente });
      if (acaba) get().avisar('Simulación terminada. Resultado disponible.');
    },
    alternarPausa() {
      const r = get().reproductor;
      set({ reproductor: { ...r, enPausa: !r.enPausa } });
    },
    repetir() {
      set({ reproductor: repetir(get().reproductor), falloMostrado: false });
    },
    saltar(segundos) {
      const { partida, reproductor } = get();
      if (!partida) return;
      const t = Math.min(partida.secuencia.duracionS, Math.max(0, reproductor.t + segundos));
      set(t >= partida.secuencia.duracionS ? { reproductor: { ...reproductor, t }, pestana: 'resultado' } : { reproductor: { ...reproductor, t } });
    },
    verAlInstante() {
      const partida = get().partida;
      if (partida) set({ reproductor: verAlInstante(get().reproductor, partida.secuencia.duracionS), pestana: 'resultado' });
    },
    cambiarVelocidad(velocidad) {
      set({ reproductor: { ...get().reproductor, velocidad } });
    },
    cambiarDetenerEnFallo(detenerEnFallo) {
      set({ detenerEnFallo });
    },
    cambiarVistaTabla(vistaTabla) {
      set({ vistaTabla });
    },
    cambiarMovimientoReducido(movimientoReducido) {
      set({ movimientoReducido });
      const partida = get().partida;
      if (movimientoReducido && partida) set({ reproductor: verAlInstante(get().reproductor, partida.secuencia.duracionS) });
    },
    cambiarPestana(pestana) {
      set({ pestana });
    },
    avisar(texto, tipo = 'info') {
      set({ aviso: { texto, tipo } });
    },
  };
});
