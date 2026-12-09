import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// #536: a `Dobra` usa var(--dobra) fora da lista das artes (grade do banco, Hoje, Produções); sem a duração no :root,
// a transição fica inválida e a dobra troca na hora.
const css = readFileSync(join(__dirname, '..', 'src', 'estilos.css'), 'utf8');

describe('duração da dobra', () => {
  it('--dobra é definida no :root, fora de .artes-que-recolhem', () => {
    const raiz = [...css.matchAll(/(^|\n):root\s*\{([^}]*)\}/g)].map((m) => m[2]).join('\n');
    expect(raiz).toMatch(/--dobra:\s*0\.36s/);
  });

  it('o movimento reduzido tira a transição da Dobra', () => {
    const blocos = [...css.matchAll(/@media \(prefers-reduced-motion: reduce\)\s*\{([^@]*?)\n\}/g)].map((m) => m[1]).join('\n');
    expect(blocos).toContain('.artes-dobra');
    expect(blocos).toContain('.artes-dobra[data-dobrada]');
  });
});
