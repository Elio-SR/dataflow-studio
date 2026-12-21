/** Contratos del motor. Ningún tipo de este archivo conoce el nombre ni el identificador de un supuesto. */

export type Capa = 'ingesta' | 'procesamiento' | 'almacenamiento' | 'consumo';
export type Formato = 'tabla' | 'semiestructurado' | 'binario' | 'vector' | 'agregado';
export type Modo = 'batch' | 'microbatch' | 'stream';
export type Estructura = 'estructurado' | 'semiestructurado' | 'no_estructurado';

export interface Componente {
  readonly id: string;
  readonly nombre: string;
  readonly capa: Capa;
  /** MB/s por unidad */
  readonly cap_mb_s: number;
  /** Eventos por segundo por unidad */
  readonly cap_ev_s: number;
  /** Segundos */
  readonly latencia_s: number;
  /** GB por unidad */
  readonly buffer_gb: number;
  /** € didácticos por unidad y mes */
  readonly coste_ud_mes: number;
  /** € didácticos por TB y mes */
  readonly coste_tb_mes?: number | undefined;
  readonly min_unidades: number;
  /** De 0 a 1, por unidad */
  readonly disponibilidad: number;
  readonly redundancia_incluida?: boolean | undefined;
  /** Formatos que admite */
  readonly entradas: readonly Formato[];
  /** Formatos que produce. Sin valor, deja pasar el mismo formato que recibe */
  readonly salidas?: readonly Formato[] | undefined;
  /** Formas de trabajo. Sin valor (almacenes y consumo), no impone ninguna */
  readonly modos?: readonly Modo[] | undefined;
  /** Formatos que admite con aviso */
  readonly entradas_desaconsejadas?: readonly Formato[] | undefined;
  /** Recibir un flujo continuo es posible, pero con aviso */
  readonly continuo_desaconsejado?: boolean | undefined;
}

export interface Catalogo {
  readonly fraccionSerie: number;
  readonly componentes: ReadonlyMap<string, Componente>;
}

export type DatosPersonales = 'no' | 'si' | 'categoria_especial';
export type Defecto = 'duplicados' | 'marcas_inconsistentes';
export type Tratamiento = 'validacion_esquema' | 'deduplicacion' | 'normalizacion' | 'anonimizacion';
export type Control = 'cifrado' | 'acceso_roles' | 'finalidad' | 'retencion' | 'auditoria';
export type Analitica = 'descriptiva' | 'diagnostica' | 'predictiva' | 'prescriptiva';
export type Zona = 'raw' | 'processed' | 'curated';

/** Los cuatro controles que exige A07. La auditoría es opcional. */
export const CONTROLES_DATOS_PERSONALES: readonly Control[] = ['cifrado', 'acceso_roles', 'finalidad', 'retencion'];

export interface Fuente {
  readonly id: string;
  readonly registros_dia: number;
  /** KB por registro */
  readonly kb_registro: number;
  readonly factor_pico: number;
  /** Entrega concentrada: sustituye a los 86.400 s del día */
  readonly duracion_pico_s?: number | undefined;
  readonly datos_personales: DatosPersonales;
  readonly seudonimizada_en_origen?: boolean | undefined;
  readonly origen: 'interno' | 'remoto';
  readonly estructura: Estructura;
  readonly defectos: readonly Defecto[];
}

export interface NodoDiseno {
  readonly id: string;
  readonly componente: string;
  readonly unidades: number;
  readonly ventana_s: number;
  readonly factor_salida: number;
  readonly retencion_dias: number;
  readonly compresion: number;
  readonly replicas: number;
  readonly controles?: readonly Control[] | undefined;
  readonly copia_programada?: boolean | undefined;
  readonly uso_transaccional?: boolean | undefined;
  readonly zona?: Zona | undefined;
  readonly reintentos?: boolean | undefined;
  readonly tratamientos?: readonly Tratamiento[] | undefined;
  readonly afecta_personas?: boolean | undefined;
  /** Complejidad del algoritmo en nodos de procesamiento */
  readonly complejidad?: 'lineal' | 'n_log_n' | 'cuadratica' | undefined;
  readonly n_elementos?: number | undefined;
}

export interface Arista {
  readonly de: string;
  readonly a: string;
  /** «flujo» transporta datos y suma latencia; «contexto» entrega un modelo, vectores o una revisión humana */
  readonly tipo: 'flujo' | 'contexto';
}

export interface CicloDeVida {
  /** Almacén que traslada los datos */
  readonly nodo: string;
  /** Componente de destino, por ejemplo objetos_frio */
  readonly a: string;
  readonly tras_dias: number;
  readonly retencion_dias: number;
}

export interface Diseno {
  readonly nodos: readonly NodoDiseno[];
  readonly aristas: readonly Arista[];
  readonly declaraciones: readonly string[];
  readonly cicloDeVida?: CicloDeVida | undefined;
}

export interface Objetivo {
  /** Identificador local del objetivo dentro del supuesto, no del supuesto */
  readonly id: string;
  readonly fuenteDisparo: string;
  readonly consumidor: string;
  readonly fuentesNecesarias: readonly string[];
  readonly slaSegundos: number;
  readonly critico: boolean;
  readonly disponibilidadMinima: number;
  readonly analitica: Analitica;
}

export type RequisitoGobierno =
  | { readonly tipo: 'retencion_maxima'; readonly dias: number }
  | {
      readonly tipo: 'controles';
      readonly ambito: 'almacenes' | 'zona_raw' | 'almacenes_con_datos_personales';
      readonly controles: readonly Control[];
    }
  | { readonly tipo: 'seudonimizacion_antes_de_almacenar' }
  | { readonly tipo: 'minimizacion_en_origen' }
  | { readonly tipo: 'supervision_humana' }
  | { readonly tipo: 'copia_programada' }
  | { readonly tipo: 'tratamiento'; readonly tratamiento: Tratamiento }
  | { readonly tipo: 'declaracion'; readonly id: string; readonly texto: string };

/**
 * Lo que el motor sabe de un supuesto: solo datos. Sin identificador, sin nombre
 * y sin solución de referencia, para que las reglas sean las mismas en todos.
 */
export interface Escenario {
  readonly fuentes: readonly Fuente[];
  readonly objetivos: readonly Objetivo[];
  readonly presupuestoMes: number;
  readonly gobierno: readonly RequisitoGobierno[];
}

export const CODIGOS_ANTIPATRON = ['A01', 'A02', 'A03', 'A04', 'A05', 'A06', 'A07', 'A08', 'A09', 'A10', 'A11', 'A12', 'A13', 'A14'] as const;
export type CodigoAntipatron = (typeof CODIGOS_ANTIPATRON)[number];

export const CODIGOS_REGLA = [
  ...CODIGOS_ANTIPATRON,
  'FUENTE_NECESARIA',
  'CICLO',
  'NODO_SUELTO',
  'NODO_SIN_APORTE',
  'ANALITICA_SIN_MODELO',
  'ENLACE_FORMATO',
  'ENLACE_MODO',
  'ENLACE_FORMATO_DESACONSEJADO',
  'ENLACE_CONTINUO_DESACONSEJADO',
  'FUENTE_A_CONSUMO',
  'REFERENCIA_INEXISTENTE',
] as const;
export type CodigoRegla = (typeof CODIGOS_REGLA)[number];

export interface Hallazgo {
  readonly regla: CodigoRegla;
  readonly gravedad: 'error' | 'aviso';
  /** Nodos, fuentes u objetivos implicados */
  readonly elementos: readonly string[];
}
