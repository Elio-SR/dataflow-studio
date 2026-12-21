import {
  CONTROLES_DATOS_PERSONALES,
  type Catalogo,
  type CodigoRegla,
  type Diseno,
  type Escenario,
  type Hallazgo,
  type ResultadoSimulacion,
  type ResultadoValidacion,
} from '../domain';
import { revisarArista, salidasDelGrafo } from './enlaces';
import { alcanzables, antecesores, capaDe, crearGrafo, marcasPersonales, nodosDelObjetivo, nodosQueAportan } from './grafo';

/** Umbral de A12: utilización en pico por debajo del 5 % */
const UMBRAL_SOBREDIMENSION = 0.05;
/** A02 y A12: disponibilidad desde la que se exige más de una unidad */
const DISPONIBILIDAD_EXIGENTE = 0.99;

export function validar(
  catalogo: Catalogo,
  escenario: Escenario,
  diseno: Diseno,
  simulacion: ResultadoSimulacion,
): ResultadoValidacion {
  const hallazgos: Hallazgo[] = [];
  const anotar = (regla: CodigoRegla, gravedad: Hallazgo['gravedad'], elementos: string[]) =>
    hallazgos.push({ regla, gravedad, elementos });

  const g = crearGrafo(escenario, diseno);
  const existe = (id: string) => g.fuentes.has(id) || g.nodos.has(id);
  const capa = (id: string) => {
    const n = g.nodos.get(id);
    return n ? capaDe(catalogo, n.componente) : undefined;
  };

  // Referencias y enlaces
  for (const a of diseno.aristas) {
    if (!existe(a.de) || !existe(a.a)) anotar('REFERENCIA_INEXISTENTE', 'error', [a.de, a.a]);
    else if (a.tipo === 'flujo' && g.fuentes.has(a.de) && capa(a.a) === 'consumo') anotar('FUENTE_A_CONSUMO', 'error', [a.de, a.a]);
  }
  for (const o of escenario.objetivos) {
    if (!g.nodos.has(o.consumidor)) anotar('REFERENCIA_INEXISTENTE', 'error', [o.id, o.consumidor]);
  }

  // La fuente directa a consumo ya se anota arriba
  const salidas = salidasDelGrafo(catalogo, escenario, g);
  for (const a of diseno.aristas) {
    if (!existe(a.de) || !existe(a.a)) continue;
    for (const p of revisarArista(catalogo, g, salidas, a)) {
      if (p.regla !== 'FUENTE_A_CONSUMO') anotar(p.regla, p.estado, [a.de, a.a]);
    }
  }

  // Grafo
  if (g.orden === null) anotar('CICLO', 'error', []);
  const aportan = nodosQueAportan(escenario, g);
  for (const n of diseno.nodos) {
    if ((g.predecesores.get(n.id)?.length ?? 0) + (g.sucesores.get(n.id)?.length ?? 0) === 0) anotar('NODO_SUELTO', 'aviso', [n.id]);
    else if (!aportan.has(n.id)) anotar('NODO_SIN_APORTE', 'aviso', [n.id]);
  }
  for (const o of escenario.objetivos) {
    for (const f of o.fuentesNecesarias) {
      if (!alcanzables(g, f, true).has(o.consumidor)) anotar('FUENTE_NECESARIA', 'error', [o.id, f]);
    }
    if (o.analitica === 'predictiva' || o.analitica === 'prescriptiva') {
      const previos = antecesores(g, o.consumidor, true);
      const hayModelo = [...previos].some((v) => g.nodos.get(v)?.componente === 'inferencia_ml');
      if (!hayModelo) anotar('ANALITICA_SIN_MODELO', 'error', [o.id]);
    }
  }

  // Nodos en caminos de objetivos
  const exigentes = new Set<string>();
  for (const o of escenario.objetivos) {
    const enCamino = nodosDelObjetivo(g, o.fuenteDisparo, o.consumidor);
    for (const id of enCamino) {
      const n = g.nodos.get(id);
      if (!n) continue;
      if (n.ventana_s > o.slaSegundos) anotar('A01', 'aviso', [id, o.id]);
      if (o.disponibilidadMinima >= DISPONIBILIDAD_EXIGENTE) {
        exigentes.add(id);
        if (n.unidades === 1) anotar('A02', 'aviso', [id, o.id]);
      }
    }
  }

  const marcas = marcasPersonales(escenario, g);

  for (const n of diseno.nodos) {
    const comp = catalogo.componentes.get(n.componente);
    const r = simulacion.nodos.get(n.id);
    if (!comp || !r) continue;
    const controles = new Set(n.controles ?? []);

    if (r.utilizacion > 1 && comp.buffer_gb === 0) anotar('A03', 'aviso', [n.id]);
    if (n.complejidad === 'cuadratica' && n.unidades > 1) anotar('A11', 'aviso', [n.id]);
    const requeridas = Math.max(comp.min_unidades, exigentes.has(n.id) ? 2 : 1);
    if (r.utilizacion < UMBRAL_SOBREDIMENSION && n.unidades > requeridas) anotar('A12', 'aviso', [n.id]);
    if (comp.capa === 'consumo' && n.afecta_personas) {
      const supervisado = (g.predecesores.get(n.id) ?? []).some(
        (a) => a.tipo === 'contexto' && g.nodos.get(a.de)?.componente === 'supervision_humana',
      );
      if (!supervisado) anotar('A14', 'error', [n.id]);
    }
    if (comp.capa !== 'almacenamiento') continue;
    if (n.uso_transaccional && (g.sucesoresFlujo.get(n.id)?.length ?? 0) > 0) anotar('A05', 'aviso', [n.id]);
    if (!controles.has('retencion') && (comp.coste_tb_mes ?? 0) > 100) anotar('A06', 'aviso', [n.id]);
    if (marcas.get(n.id)?.personal && !CONTROLES_DATOS_PERSONALES.every((c) => controles.has(c))) anotar('A07', 'error', [n.id]);
    const replicado = n.replicas > 1 || n.unidades > 1 || comp.redundancia_incluida === true || n.copia_programada === true;
    if (!replicado) anotar('A10', 'aviso', [n.id]);
    if (n.zona === 'raw' && controles.size === 0) anotar('A13', 'aviso', [n.id]);
  }

  for (const f of escenario.fuentes) {
    const siguientes = (g.sucesoresFlujo.get(f.id) ?? []).map((id) => g.nodos.get(id)).filter((n) => n !== undefined);
    if (f.origen === 'remoto' && siguientes.some((n) => !n.reintentos)) anotar('A08', 'aviso', [f.id]);
    const despues = [...alcanzables(g, f.id, false)].map((id) => g.nodos.get(id)).filter((n) => n !== undefined);
    if (f.defectos.includes('duplicados') && !despues.some((n) => n.tratamientos?.includes('deduplicacion'))) anotar('A04', 'aviso', [f.id]);
    if (f.defectos.includes('marcas_inconsistentes') && !despues.some((n) => n.tratamientos?.includes('normalizacion'))) anotar('A09', 'aviso', [f.id]);
  }

  return { hallazgos };
}
