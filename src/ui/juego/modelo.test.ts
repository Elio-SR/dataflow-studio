import { describe, expect, it } from 'vitest';
import { catalogo } from '../../catalog';
import { datosDeReferencia } from '../../scenarios';
import { agregarNodo, asignarConsumidor, conectar, desconectar, escenarioDelDiseno, factorDeOperacion, nodoPorDefecto, objetivosSinConsumidor, quitarNodo, siguienteId, type DisenoJuego } from './modelo';

const perecederos = datosDeReferencia.supuestos.find((s) => s.id === 'perecederos');
if (!perecederos) throw new Error('Falta Perecederos');
const vacio: DisenoJuego = { nodos: [], aristas: [], declaraciones: [], posiciones: new Map(), consumidores: new Map() };

describe('modelo del diseño en juego', () => {
  it('un nodo nuevo usa el mínimo de unidades del catálogo y valores por defecto de la sección 8', () => {
    expect(nodoPorDefecto(catalogo, 'broker', 'n1')).toMatchObject({ unidades: 3, factor_salida: 1, ventana_s: 0 });
    expect(nodoPorDefecto(catalogo, 'calidad', 'n2').factor_salida).toBe(0.98);
    expect(nodoPorDefecto(catalogo, 'conector_batch', 'n3').ventana_s).toBe(86_400);
    expect(nodoPorDefecto(catalogo, 'data_warehouse', 'n4')).toMatchObject({ compresion: 4, replicas: 1 });
    expect(nodoPorDefecto(catalogo, 'columnas_anchas', 'n5')).toMatchObject({ compresion: 2, replicas: 3, unidades: 3 });
  });

  it('las operaciones fijan el factor de salida de la sección 8', () => {
    expect(factorDeOperacion('transformar')).toBe(1);
    expect(factorDeOperacion('limpiar')).toBe(0.98);
    expect(factorDeOperacion('agregar')).toBe(0.1);
    expect(factorDeOperacion('detectar')).toBe(0.01);
  });

  it('los identificadores no se repiten', () => {
    const d = agregarNodo(agregarNodo(vacio, catalogo, 'calidad', { x: 0, y: 0 }), catalogo, 'calidad', { x: 0, y: 0 });
    expect(new Set(d.nodos.map((n) => n.id)).size).toBe(2);
    expect(siguienteId(d, 'calidad')).not.toBe(d.nodos[0]?.id);
  });

  it('una conexión con error no se añade y explica el motivo; una con aviso se añade y avisa', () => {
    let d = agregarNodo(vacio, catalogo, 'broker', { x: 0, y: 0 });
    d = agregarNodo(d, catalogo, 'spark_batch', { x: 0, y: 0 });
    const [broker, spark] = d.nodos;
    if (!broker || !spark) throw new Error();
    const conFuente = conectar(d, catalogo, perecederos.escenario, 'ventas', broker.id);
    expect(conFuente.resultado.estado).toBe('ok');
    const mal = conectar(conFuente.diseno, catalogo, perecederos.escenario, broker.id, spark.id);
    expect(mal.resultado).toMatchObject({ estado: 'error', regla: 'ENLACE_MODO' });
    expect(mal.diseno.aristas).toHaveLength(1);

    let w = agregarNodo(vacio, catalogo, 'api_directa', { x: 0, y: 0 });
    w = agregarNodo(w, catalogo, 'data_warehouse', { x: 0, y: 0 });
    const [api, dwh] = w.nodos;
    if (!api || !dwh) throw new Error();
    w = conectar(w, catalogo, perecederos.escenario, 'meteo', api.id).diseno;
    const aviso = conectar(w, catalogo, perecederos.escenario, api.id, dwh.id);
    expect(aviso.resultado).toMatchObject({ estado: 'aviso', regla: 'ENLACE_FORMATO_DESACONSEJADO' });
    expect(aviso.diseno.aristas).toHaveLength(2);
  });

  it('no se conecta dos veces lo mismo ni un nodo consigo mismo', () => {
    let d = agregarNodo(vacio, catalogo, 'calidad', { x: 0, y: 0 });
    const id = d.nodos[0]?.id ?? '';
    d = conectar(d, catalogo, perecederos.escenario, 'ventas', id).diseno;
    expect(conectar(d, catalogo, perecederos.escenario, 'ventas', id).diseno.aristas).toHaveLength(1);
    expect(conectar(d, catalogo, perecederos.escenario, id, id).resultado.estado).toBe('error');
  });

  it('quitar un nodo quita también sus conexiones', () => {
    let d = agregarNodo(vacio, catalogo, 'calidad', { x: 0, y: 0 });
    const id = d.nodos[0]?.id ?? '';
    d = conectar(d, catalogo, perecederos.escenario, 'ventas', id).diseno;
    d = quitarNodo(d, id);
    expect(d.nodos).toHaveLength(0);
    expect(d.aristas).toHaveLength(0);
    expect(d.posiciones.has(id)).toBe(false);
  });

  it('desconectar quita solo esa conexión', () => {
    let d = agregarNodo(vacio, catalogo, 'calidad', { x: 0, y: 0 });
    const id = d.nodos[0]?.id ?? '';
    d = conectar(d, catalogo, perecederos.escenario, 'ventas', id).diseno;
    d = conectar(d, catalogo, perecederos.escenario, 'inv', id).diseno;
    expect(desconectar(d, 'ventas', id).aristas).toEqual([{ de: 'inv', a: id, tipo: 'flujo' }]);
  });
});

describe('tipo de conexión', () => {
  it('un modelo entrenado, unos vectores hacia la inferencia y una revisión humana llegan como contexto', () => {
    let d = agregarNodo(vacio, catalogo, 'entrenamiento_ml', { x: 0, y: 0 });
    d = agregarNodo(d, catalogo, 'inferencia_ml', { x: 0, y: 0 });
    const [train, inf] = d.nodos;
    if (!train || !inf) throw new Error();
    expect(conectar(d, catalogo, perecederos.escenario, train.id, inf.id).diseno.aristas[0]?.tipo).toBe('contexto');

    let v = agregarNodo(vacio, catalogo, 'vectorizacion', { x: 0, y: 0 });
    v = agregarNodo(v, catalogo, 'inferencia_ml', { x: 0, y: 0 });
    v = agregarNodo(v, catalogo, 'lakehouse', { x: 0, y: 0 });
    const [vec, inf2, lh] = v.nodos;
    if (!vec || !inf2 || !lh) throw new Error();
    v = conectar(v, catalogo, perecederos.escenario, vec.id, inf2.id).diseno;
    v = conectar(v, catalogo, perecederos.escenario, vec.id, lh.id).diseno;
    expect(v.aristas.map((a) => a.tipo)).toEqual(['contexto', 'flujo']);
  });

  it('el jugador elige qué elemento entrega cada objetivo y el escenario usa su elección', () => {
    const d0 = agregarNodo(agregarNodo(vacio, catalogo, 'panel_bi', { x: 0, y: 0 }), catalogo, 'informe', { x: 0, y: 0 });
    const [bi, rep] = d0.nodos.map((n) => n.id) as [string, string];
    expect(objetivosSinConsumidor(perecederos.escenario, d0)).toEqual(['panel', 'prev']);
    const d1 = asignarConsumidor(asignarConsumidor(d0, 'panel', bi), 'prev', rep);
    expect(objetivosSinConsumidor(perecederos.escenario, d1)).toEqual([]);
    expect(escenarioDelDiseno(perecederos.escenario, d1).objetivos.map((o) => o.consumidor)).toEqual([bi, rep]);
    // Quitar el nodo deja el objetivo sin consumidor
    const d2 = quitarNodo(d1, rep);
    expect(objetivosSinConsumidor(perecederos.escenario, d2)).toEqual(['prev']);
    expect(asignarConsumidor(d1, 'panel', null).consumidores.has('panel')).toBe(false);
  });
});
