import { afterEach, describe, expect, it } from 'vitest';
import { Editor } from '@tiptap/core';
import { TextSelection } from '@tiptap/pm/state';
import { extensoesDoRoteiro } from '../src/editor/extensoes';
import { Escrita } from '../src/editor/escrita';
import { trechosInteiros } from '../src/editor/trechoInteiro';
import { moverOTrecho } from '../src/editor/moverOTrecho';

/* P12 do teste de uso (19/12/2026): o trecho inteiro vai com o tipo e não deixa linha vazia; mover por teclado. Inventado. */

let editor: Editor | null = null;
afterEach(() => {
  editor?.destroy();
  editor = null;
});
const p = (texto: string, tipo: string) => ({ type: 'paragraph', attrs: { tipo, confirmado: true }, content: [{ type: 'text', text: texto }] });
const montar = () => (editor = new Editor({ extensions: [...extensoesDoRoteiro(), Escrita], content: { type: 'doc', content: [p('NESTE SÁBADO.', 'locucao'), p('Abre no fogo.', 'edicao'), p('OITO CHURRASQUEIROS.', 'locucao')] } }));
const linhas = (e: Editor) => (e.getJSON().content ?? []).map((n) => `${n.attrs?.tipo}:${(n.content ?? []).map((t) => t.text).join('')}`);
const selecionar = (e: Editor, de: number, ate: number) => e.view.dispatch(e.state.tr.setSelection(TextSelection.create(e.state.doc, de, ate)));

describe('o trecho inteiro', () => {
  it('a seleção do começo ao fim de um trecho conta como trecho inteiro; um pedaço, não', () => {
    const e = montar();
    const ini = 1;
    const fim = ini + 'NESTE SÁBADO.'.length;
    selecionar(e, ini, fim);
    expect(trechosInteiros(e.state)).toEqual({ de: 0, ate: fim + 1 });
    selecionar(e, ini + 1, fim);
    expect(trechosInteiros(e.state)).toBeNull();
  });

  it('colar o trecho copiado no começo de uma linha cria um trecho antes dela, com o tipo', () => {
    const e = montar();
    const fatia = e.state.doc.slice(0, e.state.doc.child(0).nodeSize);
    const comeco = e.state.doc.child(0).nodeSize + e.state.doc.child(1).nodeSize + 1;
    selecionar(e, comeco, comeco);
    e.view.dispatch(e.state.tr.replaceSelection(fatia));
    expect(linhas(e)).toEqual(['locucao:NESTE SÁBADO.', 'edicao:Abre no fogo.', 'locucao:NESTE SÁBADO.', 'locucao:OITO CHURRASQUEIROS.']);
  });

  it('Alt+Shift+↑ e ↓ sobem e descem o trecho do cursor', () => {
    const e = montar();
    selecionar(e, 20, 20);
    moverOTrecho(e, -1);
    expect(linhas(e)).toEqual(['edicao:Abre no fogo.', 'locucao:NESTE SÁBADO.', 'locucao:OITO CHURRASQUEIROS.']);
    moverOTrecho(e, 1);
    moverOTrecho(e, 1);
    expect(linhas(e)).toEqual(['locucao:NESTE SÁBADO.', 'locucao:OITO CHURRASQUEIROS.', 'edicao:Abre no fogo.']);
  });
});
