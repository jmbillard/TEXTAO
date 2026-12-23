/* Os botões das Produções nos estilos visuais (#638): o principal do card (Produzir, Entregar) é o que tem `.primario`, e é
   só ele que ganha o fundo cheio do estilo. O Entregar que não é o principal fica com o contorno, como no Clássico. */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const css = readFileSync(join(__dirname, '..', 'src', 'estilosVisuais.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
/** Os seletores das regras que pintam o `.botao.primario` de cada estilo. */
const doPrincipal = css
  .split('}')
  .map((r) => r.split('{')[0].trim())
  .filter((s) => s.includes('.botao.primario'));

describe('o botão principal das Produções nos estilos visuais (#638)', () => {
  it('cada estilo que pinta o principal pinta o .prod-mudar.primario', () => {
    for (const estilo of ['gradientes', 'retro', 'cyber']) expect(doPrincipal.some((s) => s.includes(`'${estilo}'`) && s.includes('.prod-mudar.primario')), estilo).toBe(true);
  });
  it('nenhum pinta o Entregar (ou o Produzir) pela etapa: o que não é o principal fica com o contorno', () => {
    expect(doPrincipal.filter((s) => /\.prod-mudar\.(entregar|produzir)(?!\.seta)/.test(s))).toEqual([]);
  });
});
