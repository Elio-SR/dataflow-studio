import { describe, expect, it } from 'vitest';
import { MedidorFotogramas } from './medidorFotogramas';

function simular(medidor: MedidorFotogramas, fase: 'reposo' | 'arrastre' | 'zoom', inicio: number, intervaloMs: number, fotogramas: number): number {
  let t = inicio;
  for (let i = 0; i < fotogramas; i += 1) {
    t += intervaloMs;
    medidor.registrar(t, fase, false);
  }
  return t;
}

describe('MedidorFotogramas', () => {
  it('calcula la media de fotogramas por segundo de cada fase', () => {
    const medidor = new MedidorFotogramas();
    medidor.registrar(0, 'reposo', false);
    const t = simular(medidor, 'reposo', 0, 1000 / 60, 120);
    simular(medidor, 'arrastre', t, 1000 / 30, 60);
    const resumen = medidor.resumen();
    expect(resumen.reposo.media).toBeCloseTo(60, 6);
    expect(resumen.arrastre.media).toBeCloseTo(30, 6);
    expect(resumen.zoom.fotogramas).toBe(0);
  });

  it('guarda el peor segundo y el fotograma más lento', () => {
    const medidor = new MedidorFotogramas();
    medidor.registrar(0, 'zoom', false);
    let t = simular(medidor, 'zoom', 0, 1000 / 60, 60);
    t = simular(medidor, 'zoom', t, 1000 / 20, 20);
    simular(medidor, 'zoom', t, 1000 / 60, 60);
    const zoom = medidor.resumen().zoom;
    expect(zoom.minimo).toBeCloseTo(20, 6);
    expect(zoom.fotogramaMasLentoMs).toBeCloseTo(50, 6);
  });

  it('cuenta los fotogramas en los que el lienzo y las partículas no coinciden', () => {
    const medidor = new MedidorFotogramas();
    medidor.registrar(0, 'reposo', false);
    medidor.registrar(16, 'reposo', true);
    medidor.registrar(32, 'reposo', false);
    expect(medidor.resumen().reposo.desfasados).toBe(1);
  });

  it('ignora las pausas largas, como una pestaña oculta', () => {
    const medidor = new MedidorFotogramas();
    medidor.registrar(0, 'reposo', false);
    medidor.registrar(5000, 'reposo', false);
    expect(medidor.resumen().reposo.fotogramas).toBe(0);
  });

  it('empieza de cero al reiniciar', () => {
    const medidor = new MedidorFotogramas();
    medidor.registrar(0, 'reposo', false);
    simular(medidor, 'reposo', 0, 16, 10);
    medidor.reiniciar();
    expect(medidor.resumen().reposo.fotogramas).toBe(0);
  });
});
