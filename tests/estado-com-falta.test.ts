/* #634: a grade da `Falta` (#600) é presa ao componente dela. `falta` é também o modificador de estado de outras telas
   (a linha do resumo da Configuração, o cartão do Teams), que não podem herdar a grade. */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

describe('o `falta.css` (#634)', () => {
  it('não tem regra na classe global `.falta`', () => {
    const css = readFileSync(join(__dirname, '..', 'src', 'ui', 'falta.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    expect(css.match(/\.falta(?![\w-])/g) ?? []).toEqual([]);
  });
});
