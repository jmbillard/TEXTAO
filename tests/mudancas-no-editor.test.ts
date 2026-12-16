import { afterEach, describe, expect, it } from 'vitest';
import { Editor } from '@tiptap/core';
import { extensoesDoRoteiro } from '../src/editor/extensoes';
import { marcarMudancas, pluginDasMudancas, quantasMudancas } from '../src/editor/mudancas';
import { textoParaAprovar } from '../src/modelo/aprovacao';
import { trechosDoTextoGuardado } from '../src/modelo/mudancasNoTexto';

/* #460: as mudanças desde a leitura do aprovador, marcadas no texto da folha: o que entrou tingido, o que saiu
   riscado no lugar, o trecho novo e o trecho que saiu, cada marca com o número da mudança. Só decoração. */

let editor: Editor | null = null;
afterEach(() => {
  editor?.destroy();
  editor = null;
});
const par = (...textos: { text: string; marks?: { type: string; attrs?: Record<string, unknown> }[] }[]) => ({ type: 'paragraph', content: textos.map((t) => ({ type: 'text', ...t })) });
const montar = (...ps: ReturnType<typeof par>[]) => {
  editor = new Editor({ extensions: extensoesDoRoteiro(), content: { type: 'doc', content: ps } });
  editor.registerPlugin(pluginDasMudancas());
  return editor;
};
const marcas = (e: Editor) => [...e.view.dom.querySelectorAll<HTMLElement>('[data-mudanca]')].map((el) => [el.dataset.mudanca, el.tagName.toLowerCase(), el.classList[0], el.textContent]);

describe('as mudanças marcadas no texto (#460)', () => {
  it('sem a leitura, nada marcado', () => {
    const e = montar(par({ text: 'NO DOMINGO ANIMADO.' }));
    expect(quantasMudancas(e.state)).toBe(0);
    expect(marcas(e)).toEqual([]);
  });

  it('a palavra que entrou, a que saiu, o trecho novo e o que saiu, com o número de cada uma', () => {
    const e = montar(par({ text: 'NESTE DOMINGO, NO DOMINGO ANIMADO.' }), par({ text: 'Policial arromba a  porta' }), par({ text: 'CAPITAL POR DENTRO.' }));
    marcarMudancas(e.view, ['NO DOMINGO ANIMADO.', 'Policial arromba porta', 'A BRASA', 'FIM']);
    expect(quantasMudancas(e.state)).toBe(4);
    expect(marcas(e)).toEqual([
      ['1', 'span', 'mudou-entrou', 'NESTE'],
      ['1', 'span', 'mudou-entrou', 'DOMINGO,'],
      ['2', 'span', 'mudou-entrou', 'a'],
      ['3', 'p', 'mudou-trecho-novo', 'CAPITAL POR DENTRO.'],
      ['4', 'p', 'mudou-saiu-trecho', 'A BRASA / FIM'],
    ]);
    // o texto do roteiro não muda
    expect(e.getText()).not.toContain('BRASA');
  });

  it('o texto lido pelo servidor e o de agora são contados pela mesma regra: o mesmo documento não tem mudança', () => {
    const e = montar(par({ text: '  NESTE\tSÁBADO,\u00a0 A ' }, { text: 'BRASA', marks: [{ type: 'arte', attrs: { id: 'a1' } }] }, { text: '  DECIDE. ' }), par({ text: '   ' }), par({ text: 'FIM' }));
    marcarMudancas(e.view, trechosDoTextoGuardado(textoParaAprovar(e.getJSON())));
    expect(quantasMudancas(e.state)).toBe(0);
    marcarMudancas(e.view, ['NESTE SÁBADO, A BRASA', 'FIM']);
    expect(marcas(e)).toEqual([['1', 'span', 'mudou-entrou', 'DECIDE.']]);
  });

  it('a palavra que saiu fica riscada antes da que entrou; a marca anda com o texto e some sem a leitura', () => {
    const e = montar(par({ text: 'A PANELA DECIDE' }));
    marcarMudancas(e.view, ['A BRASA DECIDE']);
    expect(marcas(e)).toEqual([
      ['1', 'del', 'mudou-saiu', 'BRASA'],
      ['1', 'span', 'mudou-entrou', 'PANELA'],
    ]);
    e.commands.insertContentAt(1, 'ENFIM, ');
    expect(marcas(e).map((m) => m[3])).toEqual(['ENFIM,', 'BRASA', 'PANELA']);
    marcarMudancas(e.view, null);
    expect(marcas(e)).toEqual([]);
  });

  it('a arte dentro do trecho não muda o texto: a marca pega as letras certas', () => {
    const e = montar(par({ text: 'É O ' }, { text: 'PAREDÃO', marks: [{ type: 'arte', attrs: { id: 'a1' } }] }, { text: ' HOJE À NOITE' }));
    marcarMudancas(e.view, ['É O PAREDÃO HOJE']);
    expect(marcas(e)).toEqual([
      ['1', 'span', 'mudou-entrou', 'À'],
      ['1', 'span', 'mudou-entrou', 'NOITE'],
    ]);
  });
});
