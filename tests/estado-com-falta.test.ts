/* #634: a grade da `Falta` (#600) é presa ao componente dela. `falta` é também o modificador de estado de outras telas
   (a linha do resumo da Configuração, o cartão do Teams), que não podem herdar a grade: nenhuma folha do app pode ter
   regra na classe global `.falta`. */
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';
import { semComentarios } from '../src/modelo/checagemDeUi';

const SRC = join(__dirname, '..', 'src');
const folhas = readdirSync(SRC, { recursive: true, encoding: 'utf8' })
  .filter((f) => f.endsWith('.css'))
  .map((f) => join(SRC, f));

/** Os seletores que valem para qualquer `.falta` do app: o primeiro elemento é só a classe (com ou sem pseudo), fora os
    ancestrais que pegam tudo (`html`, `body`, `:root`, `*`). Preso a outra classe, atributo ou ancestral, não conta. */
function regrasGlobaisDaFalta(css: string): string[] {
  return [...semComentarios(css, true).matchAll(/([^{}();]+(?:\([^{}]*?\)[^{}();]*)*)\{/g)]
    .flatMap((m) => m[1].split(/,(?![^(]*\))/))
    .map((s) => s.trim())
    .filter((s) => /^(?:(?:html|body|:root|\*)\s*[>\s]\s*)*(?::(?:is|where)\(\s*)?\.falta(?![\w.#[-])/.test(s));
}

describe('a classe global `.falta` (#634)', () => {
  it('não tem regra em nenhuma folha de `src`', () => {
    expect(folhas.length).toBeGreaterThan(50);
    const achadas = folhas.flatMap((f) => regrasGlobaisDaFalta(readFileSync(f, 'utf8')).map((s) => `${relative(SRC, f)}: ${s}`));
    expect(achadas).toEqual([]);
  });

  // na folha da própria `Falta`, nem presa: `main .falta`, `div.falta` e `:is(.a, .falta)` também pegariam os outros
  it('não aparece em seletor nenhum do `falta.css`', () => {
    const css = semComentarios(readFileSync(join(SRC, 'ui', 'falta.css'), 'utf8'), true);
    expect(css.match(/\.falta(?![\w-])/g) ?? []).toEqual([]);
  });

  it('a checagem pega a regra global e deixa passar a presa', () => {
    const globais = '.falta { display: grid; }\n@media (max-width: 600px) { .a, .falta > b { gap: 0; } }\nbody .falta:hover { color: red; }\n:where(.falta) p { margin: 0; }';
    expect(regrasGlobaisDaFalta(globais)).toEqual(['.falta', '.falta > b', 'body .falta:hover', ':where(.falta) p']);
    expect(regrasGlobaisDaFalta('.card.falta { x: y } .lista .falta { x: y } .falta-fundo { x: y } .falta.aberta { x: y } /* .falta { } */')).toEqual([]);
  });
});
