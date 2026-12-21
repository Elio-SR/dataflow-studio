import { z } from 'zod';
import type { Diseno, Escenario } from '../domain';
import datos from './supuestos.json';

const control = z.enum(['cifrado', 'acceso_roles', 'finalidad', 'retencion', 'auditoria']);
const tratamiento = z.enum(['validacion_esquema', 'deduplicacion', 'normalizacion', 'anonimizacion']);

const esquemaFuente = z.object({
  id: z.string().min(1),
  registros_dia: z.number().nonnegative(),
  kb_registro: z.number().positive(),
  factor_pico: z.number().positive(),
  duracion_pico_s: z.number().positive().optional(),
  datos_personales: z.enum(['no', 'si', 'categoria_especial']).default('no'),
  seudonimizada_en_origen: z.boolean().optional(),
  origen: z.enum(['interno', 'remoto']).default('interno'),
  estructura: z.enum(['estructurado', 'semiestructurado', 'no_estructurado']),
  nombre: z.string().min(1).optional(),
  defectos: z.array(z.enum(['duplicados', 'marcas_inconsistentes'])).default([]),
});

const esquemaNodo = z.object({
  id: z.string().min(1),
  componente: z.string().min(1),
  unidades: z.number().int().positive(),
  ventana_s: z.number().nonnegative(),
  factor_salida: z.number().min(0).max(1),
  retencion_dias: z.number().nonnegative(),
  compresion: z.number().positive(),
  replicas: z.number().int().positive(),
  controles: z.array(control).optional(),
  copia_programada: z.boolean().optional(),
  uso_transaccional: z.boolean().optional(),
  zona: z.enum(['raw', 'processed', 'curated']).optional(),
  reintentos: z.boolean().optional(),
  tratamientos: z.array(tratamiento).optional(),
  afecta_personas: z.boolean().optional(),
  complejidad: z.enum(['lineal', 'n_log_n', 'cuadratica']).optional(),
  n_elementos: z.number().positive().optional(),
});

const esquemaArista = z.object({
  de: z.string().min(1),
  a: z.string().min(1),
  tipo: z.enum(['flujo', 'contexto']),
});

const esquemaEsperadoObjetivo = z.object({
  latencia_s: z.number(),
  disponibilidad: z.number(),
  camino: z.array(z.string()),
});

const esquemaObjetivo = z.object({
  id: z.string().min(1),
  fuenteDisparo: z.string().min(1),
  consumidor: z.string().min(1),
  fuentesNecesarias: z.array(z.string()).min(1),
  slaSegundos: z.number().positive(),
  critico: z.boolean(),
  disponibilidadMinima: z.number().gt(0).lte(1),
  analitica: z.enum(['descriptiva', 'diagnostica', 'predictiva', 'prescriptiva']),
  descripcion: z.string().min(1).optional(),
  esperado: esquemaEsperadoObjetivo,
});

const esquemaGobierno = z.discriminatedUnion('tipo', [
  z.object({ tipo: z.literal('retencion_maxima'), dias: z.number().positive() }),
  z.object({
    tipo: z.literal('controles'),
    ambito: z.enum(['almacenes', 'zona_raw', 'almacenes_con_datos_personales']),
    controles: z.array(control).min(1),
  }),
  z.object({ tipo: z.literal('seudonimizacion_antes_de_almacenar') }),
  z.object({ tipo: z.literal('minimizacion_en_origen') }),
  z.object({ tipo: z.literal('supervision_humana') }),
  z.object({ tipo: z.literal('copia_programada') }),
  z.object({ tipo: z.literal('tratamiento'), tratamiento }),
  z.object({ tipo: z.literal('declaracion'), id: z.string().min(1), texto: z.string().min(1) }),
]);

const esquemaCicloDeVida = z.object({
  nodo: z.string(),
  a: z.string(),
  tras_dias: z.number().nonnegative(),
  retencion_dias: z.number().nonnegative(),
});

const esquemaCaso = z.object({
  id: z.string().min(1),
  nombre: z.string().min(1),
  modo: z.enum(['reto', 'auditoria']),
  presupuestoMes: z.number().positive(),
  fuentes: z.array(esquemaFuente).min(1),
  nodos: z.array(esquemaNodo).min(1),
  aristas: z.array(esquemaArista),
  objetivos: z.array(esquemaObjetivo).min(1),
  gobierno: z.array(esquemaGobierno).default([]),
  declaraciones: z.array(z.string()).default([]),
  cicloDeVida: esquemaCicloDeVida.optional(),
  identidad: z
    .object({ titulo: z.string().min(1), sector: z.string().min(1), dificultad: z.union([z.literal(1), z.literal(2), z.literal(3)]), contexto: z.string().min(1) })
    .optional(),
  bandeja: z.array(z.string().min(1)).optional(),
  esperado: z.object({
    coste_nodos: z.number(),
    coste_almacenamiento: z.number(),
    coste_total: z.number(),
    perdida: z.number(),
    utilizacion_maxima: z.number(),
    nota_minima: z.number(),
  }),
});

const esquemaDisenoMalo = z.object({
  id: z.string().min(1),
  supuesto: z.string().min(1),
  resultado: z.enum(['suspende', 'aprueba_sin_tercera_estrella']),
  riesgos_esperados: z.array(z.string()).optional(),
  requisito_incumplido: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]).optional(),
  fuentes_cambiadas: z.record(z.string(), z.object({ duracion_pico_s: z.number().positive() })).optional(),
  nodos: z.array(esquemaNodo).min(1),
  aristas: z.array(esquemaArista),
  declaraciones: z.array(z.string()).default([]),
});

const esquemaArchivo = z.object({
  version: z.number().int(),
  tolerancia: z.number().positive(),
  casos: z.array(esquemaCaso).min(1),
  disenos_malos: z.array(esquemaDisenoMalo).default([]),
});

export type EsperadoObjetivo = z.infer<typeof esquemaEsperadoObjetivo>;

/** Lo que lee y usa el jugador. El motor no lo recibe. */
export interface DatosJugables {
  readonly identidad: { readonly titulo: string; readonly sector: string; readonly dificultad: 1 | 2 | 3; readonly contexto: string };
  readonly bandeja: readonly string[];
  readonly nombresFuentes: ReadonlyMap<string, string>;
  readonly descripcionesObjetivos: ReadonlyMap<string, string>;
}

export interface Supuesto {
  readonly id: string;
  readonly nombre: string;
  readonly modo: 'reto' | 'auditoria';
  /** Lo único que recibe el motor */
  readonly escenario: Escenario;
  readonly solucion: Diseno;
  readonly esperado: z.infer<typeof esquemaCaso>['esperado'];
  readonly esperadoObjetivos: ReadonlyMap<string, EsperadoObjetivo>;
  readonly jugable?: DatosJugables | undefined;
}

export interface DisenoMalo {
  readonly id: string;
  readonly supuesto: string;
  readonly escenario: Escenario;
  readonly diseno: Diseno;
  readonly resultado: 'suspende' | 'aprueba_sin_tercera_estrella';
  readonly riesgosEsperados: readonly string[];
  readonly requisitoIncumplido?: 1 | 2 | 3 | 4 | undefined;
}

export interface Supuestos {
  readonly tolerancia: number;
  readonly supuestos: readonly Supuesto[];
  readonly disenosMalos: readonly DisenoMalo[];
}

function datosJugables(c: z.infer<typeof esquemaCaso>): DatosJugables | undefined {
  if (!c.identidad || !c.bandeja) return undefined;
  const nombresFuentes = new Map<string, string>();
  for (const f of c.fuentes) if (f.nombre) nombresFuentes.set(f.id, f.nombre);
  const descripcionesObjetivos = new Map<string, string>();
  for (const o of c.objetivos) if (o.descripcion) descripcionesObjetivos.set(o.id, o.descripcion);
  return { identidad: c.identidad, bandeja: c.bandeja, nombresFuentes, descripcionesObjetivos };
}

export function crearSupuestos(entrada: unknown): Supuestos {
  const archivo = esquemaArchivo.parse(entrada);
  const supuestos: Supuesto[] = archivo.casos.map((c) => ({
    id: c.id,
    nombre: c.nombre,
    modo: c.modo,
    escenario: {
      fuentes: c.fuentes.map(({ nombre: _nombre, ...f }) => f),
      objetivos: c.objetivos.map(({ esperado: _esperado, descripcion: _descripcion, ...o }) => o),
      presupuestoMes: c.presupuestoMes,
      gobierno: c.gobierno,
    },
    solucion: {
      nodos: c.nodos,
      aristas: c.aristas,
      declaraciones: c.declaraciones,
      cicloDeVida: c.cicloDeVida,
    },
    esperado: c.esperado,
    esperadoObjetivos: new Map(c.objetivos.map((o) => [o.id, o.esperado])),
    jugable: datosJugables(c),
  }));

  const porId = new Map(supuestos.map((s) => [s.id, s]));
  const disenosMalos: DisenoMalo[] = archivo.disenos_malos.map((d) => {
    const base = porId.get(d.supuesto);
    if (!base) throw new Error(`El diseño malo ${d.id} remite a un supuesto que no existe: ${d.supuesto}`);
    const cambios = d.fuentes_cambiadas ?? {};
    return {
      id: d.id,
      supuesto: d.supuesto,
      escenario: {
        ...base.escenario,
        fuentes: base.escenario.fuentes.map((f) => ({ ...f, ...(cambios[f.id] ?? {}) })),
      },
      diseno: { nodos: d.nodos, aristas: d.aristas, declaraciones: d.declaraciones },
      resultado: d.resultado,
      riesgosEsperados: d.riesgos_esperados ?? [],
      requisitoIncumplido: d.requisito_incumplido,
    };
  });

  return { tolerancia: archivo.tolerancia, supuestos, disenosMalos };
}

export const datosDeReferencia: Supuestos = crearSupuestos(datos);
