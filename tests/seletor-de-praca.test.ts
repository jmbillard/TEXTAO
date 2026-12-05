import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/* O dropdown padrão da praça (#435): o desenho do `SeletorDePraca` mora na peça (`.seletor-de-praca`), e quem a usa (a
   claquete da revisão, a folha de escrita) não desenha a pílula de novo: no máximo troca a tinta (as `--praca-*`). A
   etiqueta do cursor com nome é retangular, de cantos pequenos. */
const SRC = join(__dirname, '..', 'src');
const css = (pasta: string): string[] => readdirSync(pasta, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? css(join(pasta, e.name)) : e.name.endsWith('.css') ? [join(pasta, e.name)] : []));
const regras = css(SRC).flatMap((arquivo) => [...readFileSync(arquivo, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({ arquivo, seletor: m[1].trim(), corpo: m[2] })));

describe('o SeletorDePraca é uma peça só (#435)', () => {
  it('quem usa a peça não desenha a pílula dela', () => {
    const copias = regras.filter((r) => /\.(praca-c|folha-escrita-praca)\b[^,{]*\.escolha-no-balao/.test(r.seletor)).map((r) => `${r.arquivo}: ${r.seletor}`);
    expect(copias).toEqual([]);
  });
  it('a claquete e a folha só trocam a tinta ou dizem onde a peça fica', () => {
    for (const r of regras.filter((x) => /\.(praca-c|folha-escrita-praca)\s*$/.test(x.seletor))) {
      const props = r.corpo.split(';').map((p) => p.split(':')[0].trim()).filter(Boolean);
      expect(props.filter((p) => !p.startsWith('--praca-')), r.seletor).toEqual([]);
    }
  });
  it('o desenho está na peça, e a peça põe a classe dela', () => {
    expect(regras.some((r) => r.seletor === '.escolha-no-balao-caixa.seletor-de-praca .escolha-no-balao' && /border: 1px solid var\(--praca-borda\)/.test(r.corpo))).toBe(true);
    expect(readFileSync(join(SRC, 'ui', 'pecas.tsx'), 'utf8')).toMatch(/className=\{`seletor-de-praca \$\{className\}`/);
  });
  it('a praça que pede atenção não leva contorno nem faixa', () => {
    const atencao = regras.find((r) => r.seletor === '.escolha-no-balao-caixa.seletor-de-praca[data-atencao] .escolha-no-balao');
    expect(atencao?.corpo).toMatch(/background: var\(--falta-fundo\)/);
    expect(atencao?.corpo).not.toMatch(/box-shadow|border-left|outline: [1-9]/);
  });
});

describe('a etiqueta do cursor com nome é retangular (#435)', () => {
  it('cantos de até 3 px, em todo lugar onde a etiqueta é desenhada', () => {
    const etiquetas = regras.filter((r) => /collaboration-cursor__label/.test(r.seletor) && /border-radius/.test(r.corpo));
    expect(etiquetas.length).toBeGreaterThan(0);
    for (const r of etiquetas) {
      const raios = /border-radius:\s*([^;]+)/.exec(r.corpo)![1].trim().split(/\s+/).map(parseFloat);
      expect(Math.max(...raios), r.seletor).toBeLessThanOrEqual(3);
    }
  });
  it('a escrita e a revisão usam a mesma regra para a etiqueta caber', () => {
    // a escrita monta o editor pela peça única do Roteiro aberto (#482); a revisão passa a usá-la no #483, e este regex sai
    expect(readFileSync(join(SRC, 'ui', 'TelaDeEscrita.tsx'), 'utf8')).toMatch(/useRoteiroAberto\(/);
    expect(readFileSync(join(SRC, 'ui', 'roteiroAberto.ts'), 'utf8')).toMatch(/useEditorDoRoteiro\(/);
    for (const peca of ['editorDoRoteiro.ts', 'TelaEditor.tsx']) expect(readFileSync(join(SRC, 'ui', peca), 'utf8'), peca).toMatch(/CollaborationCursor\.configure\([\s\S]*?\}\),\s*EtiquetasQueCabem,/);
  });
});
