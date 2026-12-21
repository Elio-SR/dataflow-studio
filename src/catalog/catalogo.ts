import { z } from 'zod';
import type { Catalogo, Componente } from '../domain';
import datos from './catalogo.json';

const esquemaComponente = z.object({
  id: z.string().min(1),
  nombre: z.string().min(1),
  capa: z.enum(['ingesta', 'procesamiento', 'almacenamiento', 'consumo']),
  cap_mb_s: z.number().positive(),
  cap_ev_s: z.number().positive(),
  latencia_s: z.number().nonnegative(),
  buffer_gb: z.number().nonnegative(),
  coste_ud_mes: z.number().nonnegative(),
  coste_tb_mes: z.number().nonnegative().optional(),
  min_unidades: z.number().int().positive(),
  disponibilidad: z.number().gt(0).lte(1),
  redundancia_incluida: z.boolean().optional(),
});

const esquemaCatalogo = z.object({
  version: z.number().int(),
  fraccion_serie: z.number().min(0).lt(1),
  componentes: z.array(esquemaComponente).min(1),
});

export function crearCatalogo(entrada: unknown): Catalogo {
  const datosValidos = esquemaCatalogo.parse(entrada);
  const componentes = new Map<string, Componente>();
  for (const c of datosValidos.componentes) {
    if (componentes.has(c.id)) throw new Error(`Componente repetido en el catálogo: ${c.id}`);
    if (c.capa === 'almacenamiento' && c.coste_tb_mes === undefined) {
      throw new Error(`El almacén ${c.id} no tiene coste por TB.`);
    }
    componentes.set(c.id, c);
  }
  return { fraccionSerie: datosValidos.fraccion_serie, componentes };
}

export const catalogo: Catalogo = crearCatalogo(datos);
