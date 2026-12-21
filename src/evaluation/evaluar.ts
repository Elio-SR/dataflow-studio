import type {
  Catalogo,
  Diseno,
  Escenario,
  EstadoGobierno,
  Evaluacion,
  RequisitoGobierno,
  ResultadoSimulacion,
  ResultadoValidacion,
} from '../domain';
import { simular } from '../simulation';
import { crearGrafo, marcasPersonales, validar } from '../validation';

const NOTA_MAXIMA_SIN_REQUISITOS = 59;
const PERDIDA_MAXIMA = 0.01;
/** La disponibilidad puntúa 0 al caer 5 puntos porcentuales por debajo del mínimo */
const MARGEN_DISPONIBILIDAD = 0.05;
const RESTA_SOBREDIMENSION = 10;
const RESTA_SOBREDIMENSION_MAXIMA = 30;
export const RESTA_SIN_APORTE = 2;
export const RESTA_SIN_APORTE_MAXIMA = 6;
/** Sección 11: peso de cada dimensión en la nota */
export const PESOS = { F: 0.3, L: 0.25, C: 0.25, G: 0.2 } as const;

export interface ResultadoEvaluacion {
  readonly simulacion: ResultadoSimulacion;
  readonly validacion: ResultadoValidacion;
  readonly evaluacion: Evaluacion;
}

function comprobarGobierno(catalogo: Catalogo, escenario: Escenario, diseno: Diseno): EstadoGobierno[] {
  const g = crearGrafo(escenario, diseno);
  const marcas = marcasPersonales(escenario, g);
  const almacenes = diseno.nodos.filter((n) => catalogo.componentes.get(n.componente)?.capa === 'almacenamiento');
  const declaradas = new Set(diseno.declaraciones);

  const cumple = (r: RequisitoGobierno): boolean => {
    switch (r.tipo) {
      case 'retencion_maxima': {
        const ciclo = diseno.cicloDeVida;
        const dentroCiclo = !ciclo || ciclo.tras_dias + ciclo.retencion_dias <= r.dias;
        return dentroCiclo && almacenes.every((n) => n.retencion_dias <= r.dias);
      }
      case 'controles': {
        const ambito = almacenes.filter((n) =>
          r.ambito === 'almacenes' ? true : r.ambito === 'zona_raw' ? n.zona === 'raw' : marcas.get(n.id)?.personal === true,
        );
        return ambito.every((n) => r.controles.every((c) => n.controles?.includes(c)));
      }
      case 'seudonimizacion_antes_de_almacenar':
        return almacenes.every((n) => !marcas.get(n.id)?.personal || marcas.get(n.id)?.seudonimizados);
      case 'minimizacion_en_origen':
        return escenario.fuentes
          .filter((f) => f.datos_personales !== 'no')
          .every((f) =>
            (g.sucesoresFlujo.get(f.id) ?? []).every((id) => {
              const n = g.nodos.get(id);
              return n !== undefined && (n.tratamientos?.includes('anonimizacion') || n.componente === 'anonimizacion_seudonimizacion');
            }),
          );
      case 'supervision_humana':
        return diseno.nodos
          .filter((n) => n.afecta_personas)
          .every((n) =>
            (g.predecesores.get(n.id) ?? []).some(
              (a) => a.tipo === 'contexto' && g.nodos.get(a.de)?.componente === 'supervision_humana',
            ),
          );
      case 'copia_programada':
        return almacenes.every((n) => n.copia_programada === true);
      case 'tratamiento':
        return diseno.nodos.some((n) => n.tratamientos?.includes(r.tratamiento));
      case 'declaracion':
        return declaradas.has(r.id);
    }
  };

  return escenario.gobierno.map((requisito) => ({ requisito, cumplido: cumple(requisito) }));
}

/** Sección 11. Las mismas reglas para cualquier supuesto: el motor solo recibe datos. */
export function evaluar(catalogo: Catalogo, escenario: Escenario, diseno: Diseno): ResultadoEvaluacion {
  const simulacion = simular(catalogo, escenario, diseno);
  const validacion = validar(catalogo, escenario, diseno, simulacion);
  const gobierno = comprobarGobierno(catalogo, escenario, diseno);
  const hay = (regla: string) => validacion.hallazgos.some((h) => h.regla === regla);

  const objetivos = escenario.objetivos.map((o) => {
    const r = simulacion.objetivos.find((x) => x.id === o.id);
    return { o, r };
  });

  const requisitos = new Set<1 | 2 | 3 | 4>();
  if (hay('FUENTE_NECESARIA') || objetivos.some(({ r }) => !r?.alcanzable)) requisitos.add(1);
  if (hay('A07')) requisitos.add(2);
  if (objetivos.some(({ o, r }) => !r || !r.alcanzable || r.latencia > 2 * o.slaSegundos || 1 - r.entrega > PERDIDA_MAXIMA)) {
    requisitos.add(3);
  }
  if (hay('A14')) requisitos.add(4);

  const media = (valores: number[]) => (valores.length === 0 ? 100 : valores.reduce((a, b) => a + b, 0) / valores.length);

  // Sin evento final, sus 20 puntos se suman a la entrega.
  const F = media(
    objetivos.map(({ o, r }) => {
      if (!r?.alcanzable) return 0;
      const disp = r.disponibilidad >= o.disponibilidadMinima
        ? 1
        : Math.max(0, 1 - (o.disponibilidadMinima - r.disponibilidad) / MARGEN_DISPONIBILIDAD);
      return 70 * r.entrega + 30 * disp;
    }),
  );
  const L = media(
    objetivos.map(({ o, r }) => {
      if (!r?.alcanzable) return 0;
      return r.latencia <= o.slaSegundos ? 100 : Math.max(0, 100 * (2 - r.latencia / o.slaSegundos));
    }),
  );
  const exceso = simulacion.costeTotal - escenario.presupuestoMes;
  const sobredimensionados = validacion.hallazgos.filter((h) => h.regla === 'A12').length;
  const restaA12 = Math.min(RESTA_SOBREDIMENSION_MAXIMA, RESTA_SOBREDIMENSION * sobredimensionados);
  const C = Math.max(0, (exceso <= 0 ? 100 : Math.max(0, 100 * (1 - exceso / (0.5 * escenario.presupuestoMes)))) - restaA12);
  const G = gobierno.length === 0 ? 100 : (100 * gobierno.filter((x) => x.cumplido).length) / gobierno.length;

  const sinAporte = validacion.hallazgos.filter((h) => h.regla === 'NODO_SIN_APORTE' || h.regla === 'NODO_SUELTO').length;
  const restaSimplicidad = Math.min(RESTA_SIN_APORTE_MAXIMA, RESTA_SIN_APORTE * sinAporte);

  let nota = Math.max(0, PESOS.F * F + PESOS.L * L + PESOS.C * C + PESOS.G * G - restaSimplicidad);
  if (requisitos.size > 0) nota = Math.min(nota, NOTA_MAXIMA_SIN_REQUISITOS);
  const aprobado = requisitos.size === 0 && nota >= 60;
  const cumpleSla = objetivos.every(({ o, r }) => r?.alcanzable && r.latencia <= o.slaSegundos);
  const estrellas: Evaluacion['estrellas'] = !aprobado
    ? 0
    : nota >= 90 && cumpleSla && exceso <= 0
      ? 3
      : nota >= 75
        ? 2
        : 1;

  return {
    simulacion,
    validacion,
    evaluacion: {
      nota,
      estrellas,
      aprobado,
      requisitosIncumplidos: [...requisitos].sort(),
      dimensiones: { F, L, C, G },
      gobierno,
    },
  };
}
