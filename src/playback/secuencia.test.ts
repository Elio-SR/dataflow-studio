import { describe, expect, it } from 'vitest';
import { catalogo } from '../catalog';
import { datosDeReferencia } from '../scenarios';
import { simular } from '../simulation';
import { cuadro, crearSecuencia, PARTICULAS_MAXIMAS, relojSimulado } from './secuencia';

const casos = [
  ...datosDeReferencia.supuestos.map((s) => ({ id: s.id, escenario: s.escenario, diseno: s.solucion })),
  ...datosDeReferencia.disenosMalos.map((m) => ({ id: m.id, escenario: m.escenario, diseno: m.diseno })),
];
const secuenciaDe = (c: (typeof casos)[number]) => crearSecuencia(c.escenario, c.diseno, simular(catalogo, c.escenario, c.diseno));
const caso = (id: string) => {
  const c = casos.find((x) => x.id === id);
  if (!c) throw new Error(id);
  return c;
};

describe.each(casos.map((c) => [c.id, c] as const))('secuencia de %s', (_id, c) => {
  const sec = secuenciaDe(c);

  it('la misma simulación da la misma secuencia y el mismo cuadro', () => {
    expect(secuenciaDe(c)).toEqual(sec);
    expect(cuadro(sec, 3.7)).toEqual(cuadro(secuenciaDe(c), 3.7));
  });

  it('dura entre 10 y 20 segundos', () => {
    expect(sec.duracionS).toBeGreaterThanOrEqual(10);
    expect(sec.duracionS).toBeLessThanOrEqual(20);
  });

  it('nunca muestra más de 600 partículas y cada tramo con datos muestra al menos una', () => {
    expect(sec.tramos.reduce((n, t) => n + t.particulas, 0)).toBeLessThanOrEqual(PARTICULAS_MAXIMAS);
    for (const t of sec.tramos) if (t.caudalMb > 0) expect(t.particulas, `${t.de}→${t.a}`).toBeGreaterThanOrEqual(1);
  });

  it('las partículas perdidas coinciden con la pérdida calculada', () => {
    const r = simular(catalogo, c.escenario, c.diseno);
    for (const t of sec.tramos) {
      const perdida = r.nodos.get(t.a)?.perdida ?? 0;
      expect(t.perdidas, `${t.de}→${t.a}`).toBe(Math.round(t.particulas * perdida));
      const dibujo = cuadro(sec, 5).tramos.find((x) => x.de === t.de && x.a === t.a);
      expect(dibujo?.particulas.filter((p) => p.perdida)).toHaveLength(t.perdidas);
    }
  });

  it('el reloj muestra el tiempo simulado: empieza en 0, crece y termina en el total', () => {
    expect(relojSimulado(sec, 0)).toBe(0);
    expect(relojSimulado(sec, sec.duracionS)).toBeCloseTo(sec.tiempoSimuladoS, 6);
    let anterior = -1;
    for (let t = 0; t <= sec.duracionS; t += sec.duracionS / 50) {
      const ahora = relojSimulado(sec, t);
      expect(ahora).toBeGreaterThan(anterior);
      anterior = ahora;
    }
  });

  it('cada partícula está sobre su cable', () => {
    for (const t of cuadro(sec, 7.3).tramos) for (const p of t.particulas) expect(p.progreso >= 0 && p.progreso <= 1).toBe(true);
  });
});

describe('forma, estado y fallo', () => {
  it('lo que sale de un proceso con ventana viaja en bloques con cuenta atrás; lo continuo, en partículas', () => {
    const per = secuenciaDe(caso('perecederos'));
    expect(per.tramos.find((t) => t.de === 'cdc' && t.a === 'cal')).toMatchObject({ forma: 'lote', ventanaS: 86_400 });
    const ave = secuenciaDe(caso('averias'));
    expect(ave.tramos.find((t) => t.de === 'broker' && t.a === 'cal')?.forma).toBe('continuo');
    const espera = cuadro(per, 1).tramos.find((t) => t.de === 'cdc' && t.a === 'cal');
    expect(espera?.cuentaAtrasS).toBeGreaterThan(0);
  });

  it.each(['perecederos', 'averias', 'musica'])('la solución de %s no tiene ningún nodo en fallo', (id) => {
    const sec = secuenciaDe(caso(id));
    expect([...sec.estados.values()]).not.toContain('fallido');
    expect(sec.primerFallo).toBeUndefined();
  });

  const desbordado = (id: string) => {
    const c = caso(id);
    if (id === 'B_heredado') return c;
    const escenario = { ...c.escenario, fuentes: c.escenario.fuentes.map((f) => ({ ...f, registros_dia: f.registros_dia * 1000 })) };
    return { ...c, escenario };
  };

  it.each(['B_heredado', 'averias'])('en %s, con más datos de los que caben, hay un nodo en fallo y la secuencia sabe cuándo aparece', (id) => {
    const sec = secuenciaDe(desbordado(id));
    expect([...sec.estados.values()]).toContain('fallido');
    expect(sec.primerFallo?.instanteS).toBeGreaterThanOrEqual(0);
    expect(sec.primerFallo?.instanteS).toBeLessThanOrEqual(sec.duracionS);
  });
});
