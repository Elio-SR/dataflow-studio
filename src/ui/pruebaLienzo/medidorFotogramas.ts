export type Fase = 'reposo' | 'arrastre' | 'zoom';

export interface ResumenFase {
  /** Intervalos entre fotogramas medidos en la fase. */
  readonly fotogramas: number;
  readonly media: number | null;
  /** Peor segundo completo de la fase. Null si todavía no ha durado un segundo. */
  readonly minimo: number | null;
  readonly fotogramaMasLentoMs: number | null;
  /** Fotogramas en los que la capa de partículas no usó la misma vista que el lienzo. */
  readonly desfasados: number;
}

export type ResumenMedicion = Record<Fase, ResumenFase>;

/** Un intervalo mayor suele ser una pestaña oculta, no un fotograma lento. */
const PAUSA_MAXIMA_MS = 1000;
const VENTANA_MS = 1000;
const TOLERANCIA_MS = 1e-6;

interface Acumulado {
  fotogramas: number;
  tiempoMs: number;
  ventanaFotogramas: number;
  ventanaMs: number;
  minimo: number | null;
  masLentoMs: number | null;
  desfasados: number;
}

const vacio = (): Acumulado => ({
  fotogramas: 0,
  tiempoMs: 0,
  ventanaFotogramas: 0,
  ventanaMs: 0,
  minimo: null,
  masLentoMs: null,
  desfasados: 0,
});

export class MedidorFotogramas {
  private fases: Record<Fase, Acumulado> = { reposo: vacio(), arrastre: vacio(), zoom: vacio() };
  private anteriorMs: number | null = null;

  registrar(instanteMs: number, fase: Fase, desfasado: boolean): void {
    const a = this.fases[fase];
    if (desfasado) a.desfasados += 1;
    const anterior = this.anteriorMs;
    this.anteriorMs = instanteMs;
    if (anterior === null) return;
    const delta = instanteMs - anterior;
    if (delta <= 0 || delta > PAUSA_MAXIMA_MS) return;

    a.fotogramas += 1;
    a.tiempoMs += delta;
    a.masLentoMs = a.masLentoMs === null ? delta : Math.max(a.masLentoMs, delta);
    a.ventanaFotogramas += 1;
    a.ventanaMs += delta;
    if (a.ventanaMs >= VENTANA_MS - TOLERANCIA_MS) {
      const fps = (a.ventanaFotogramas * 1000) / a.ventanaMs;
      a.minimo = a.minimo === null ? fps : Math.min(a.minimo, fps);
      a.ventanaFotogramas = 0;
      a.ventanaMs = 0;
    }
  }

  reiniciar(): void {
    this.fases = { reposo: vacio(), arrastre: vacio(), zoom: vacio() };
    this.anteriorMs = null;
  }

  resumen(): ResumenMedicion {
    const resumir = (a: Acumulado): ResumenFase => ({
      fotogramas: a.fotogramas,
      media: a.tiempoMs > 0 ? (a.fotogramas * 1000) / a.tiempoMs : null,
      minimo: a.minimo,
      fotogramaMasLentoMs: a.masLentoMs,
      desfasados: a.desfasados,
    });
    return {
      reposo: resumir(this.fases.reposo),
      arrastre: resumir(this.fases.arrastre),
      zoom: resumir(this.fases.zoom),
    };
  }
}
