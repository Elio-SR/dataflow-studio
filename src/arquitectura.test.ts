import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

/** Tabla de módulos de la sección 20: de quién puede depender cada uno. */
const PERMITIDOS: Record<string, readonly string[]> = {
  domain: [],
  catalog: ['domain'],
  content: ['domain'],
  persistence: ['domain'],
  validation: ['domain', 'catalog'],
  simulation: ['domain', 'catalog'],
  scenarios: ['domain', 'catalog'],
  evaluation: ['domain', 'validation', 'simulation'],
  playback: ['domain', 'simulation'],
  effects: ['domain', 'playback'],
  learning: ['domain', 'content'],
  classroom: ['domain', 'content', 'evaluation', 'persistence'],
};

const raiz = __dirname;

function archivos(dir: string): string[] {
  return readdirSync(dir).flatMap((nombre) => {
    const ruta = join(dir, nombre);
    if (statSync(ruta).isDirectory()) return archivos(ruta);
    return /\.(ts|tsx)$/.test(nombre) && !/\.test\.tsx?$/.test(nombre) ? [ruta] : [];
  });
}

describe('dependencias entre módulos', () => {
  it('cada módulo importa solo los que permite la sección 20', () => {
    const infracciones: string[] = [];
    for (const archivo of archivos(raiz)) {
      const [modulo] = relative(raiz, archivo).split(/[\\/]/);
      if (!modulo || !(modulo in PERMITIDOS)) continue;
      const codigo = readFileSync(archivo, 'utf8');
      for (const [, destino] of codigo.matchAll(/from\s+'(\.{1,2}\/[^']+)'/g)) {
        const objetivo = relative(raiz, join(archivo, '..', destino ?? '')).split(/[\\/]/)[0];
        if (!objetivo || objetivo === modulo || objetivo.startsWith('..')) continue;
        if (!(PERMITIDOS[modulo] ?? []).includes(objetivo)) infracciones.push(`${relative(raiz, archivo)} → ${objetivo}`);
      }
    }
    expect(infracciones).toEqual([]);
  });

  it('validation, simulation y evaluation no leen los datos de los supuestos', () => {
    for (const modulo of ['validation', 'simulation', 'evaluation']) {
      for (const archivo of archivos(join(raiz, modulo))) {
        expect(readFileSync(archivo, 'utf8'), archivo).not.toMatch(/supuestos\.json|from '\.\.\/scenarios'/);
      }
    }
  });
});
