import type { Diseno, Escenario } from '../domain';

/**
 * Supuesto que no está en el juego, con resultados calculados a mano.
 * Sirve para comprobar que el motor evalúa cualquier supuesto con las mismas reglas.
 */
export const escenarioInventado: Escenario = {
  fuentes: [
    {
      id: 'lecturas',
      registros_dia: 864_000,
      kb_registro: 2,
      factor_pico: 2,
      datos_personales: 'si',
      origen: 'remoto',
      estructura: 'semiestructurado',
      defectos: [],
    },
  ],
  objetivos: [
    {
      id: 'cuadro',
      fuenteDisparo: 'lecturas',
      consumidor: 'pa',
      fuentesNecesarias: ['lecturas'],
      slaSegundos: 100,
      critico: false,
      disponibilidadMinima: 0.9,
      analitica: 'descriptiva',
    },
  ],
  presupuestoMes: 400,
  gobierno: [
    { tipo: 'retencion_maxima', dias: 365 },
    { tipo: 'declaracion', id: 'registro', texto: 'Registro de actividades' },
  ],
};

const base = { ventana_s: 0, factor_salida: 1, retencion_dias: 0, compresion: 1, replicas: 1 };

export const disenoInventado: Diseno = {
  nodos: [
    { ...base, id: 'in', componente: 'pasarela_mqtt', unidades: 1, reintentos: true },
    { ...base, id: 'an', componente: 'anonimizacion_seudonimizacion', unidades: 1 },
    { ...base, id: 'sp', componente: 'spark_batch', unidades: 1, factor_salida: 0.5 },
    {
      ...base,
      id: 'st',
      componente: 'lakehouse',
      unidades: 1,
      retencion_dias: 100,
      compresion: 4,
      controles: ['cifrado', 'acceso_roles', 'finalidad', 'retencion'],
    },
    { ...base, id: 'pa', componente: 'panel_bi', unidades: 1 },
  ],
  aristas: [
    { de: 'lecturas', a: 'in', tipo: 'flujo' },
    { de: 'in', a: 'an', tipo: 'flujo' },
    { de: 'an', a: 'sp', tipo: 'flujo' },
    { de: 'sp', a: 'st', tipo: 'flujo' },
    { de: 'st', a: 'pa', tipo: 'flujo' },
  ],
  declaraciones: ['registro'],
};

/**
 * Cuentas a mano:
 * demanda 864.000 / 86.400 · 2 = 20 ev/s y 0,04 MB/s; 1.728 MB al día.
 * Latencia: MQTT 0,1 + seudonimización 0,1 + Spark batch (20 + 1.728 / 60 = 48,8) + Lakehouse 1 + panel 1 = 51 s.
 * Disponibilidad: 0,99⁵. Coste de nodos: 35 + 30 + 110 + 60 + 50 = 285 €.
 * Almacenamiento: 864 MB/día · 100 días / 1000 / 4 = 0,0216 TB · 24 € = 0,5184 €.
 * Utilización máxima: MQTT, 20 / 20.000 frente a 0,04 / 10 = 0,004.
 */
export const esperadoInventado = {
  latencia: 51,
  disponibilidad: 0.99 ** 5,
  costeNodos: 285,
  costeAlmacenamiento: 0.5184,
  costeTotal: 285.5184,
  utilizacionMaxima: 0.004,
  nota: 100,
};
