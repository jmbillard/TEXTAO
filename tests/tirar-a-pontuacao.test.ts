import { afterEach, describe, expect, it } from 'vitest';
import { Editor } from '@tiptap/core';
import Bold from '@tiptap/extension-bold';
import Document from '@tiptap/extension-document';
import Italic from '@tiptap/extension-italic';
import Paragraph from '@tiptap/extension-paragraph';
import Text from '@tiptap/extension-text';
import { Arte, listarMarcas, SoMarcas, tirarAPontaQueSobra } from '../src/editor/extensoes';
import { pontasQueSobram, pontuacaoSobrando } from '../src/modelo/marcaDaArte';

/* O "tirar a pontuação" do aviso "pontuação sobrando" (#343): um clique encolhe a marca até o miolo, nas mesmas pontas
   que o aviso confere; o texto do roteiro fica como está (na revisão, com o cadeado fechado). */

const arte = (texto: string, id: string) => ({ type: 'text', text: texto, marks: [{ type: 'arte', attrs: { id, subtipo: '', grupo: null, obs: '', sugerido: false } }] });
const DOC = {
  type: 'doc',
  content: [
    { type: 'paragraph', content: [{ type: 'text', text: 'LOC: E A ' }, arte('FESTA DA VIRADA.', 'a1'), { type: 'text', text: ' NA SUA CASA.' }] },
    { type: 'paragraph', content: [{ type: 'text', text: 'LOC: NA TELA' }, arte(', ABRE O ANO - ', 'a2')] },
    { type: 'paragraph', content: [arte('PAREDAO', 'a3'), { type: 'text', text: '.' }] },
  ],
};

let editor: Editor | null = null;
afterEach(() => {
  editor?.destroy();
  editor = null;
});
const montar = () => (editor = new Editor({ extensions: [Document, Paragraph, Text, Bold, Italic, Arte, SoMarcas], content: DOC }));
const textos = (e: Editor) => Object.fromEntries(listarMarcas(e.state.doc, 'arte').map((m) => [m.id, m.texto]));

describe('as pontas que sobram na marca', () => {
  it('as mesmas do aviso: ponto, vírgula, dois-pontos, traço e espaço, no começo e no fim', () => {
    expect(pontasQueSobram('FESTA DA VIRADA.')).toEqual({ inicio: 0, fim: 1 });
    expect(pontasQueSobram(', ABRE O ANO - ')).toEqual({ inicio: 2, fim: 3 });
    expect(pontasQueSobram('É VOCÊ NO BBB!')).toEqual({ inicio: 0, fim: 0 });
    expect(pontasQueSobram('N. ° 06.054689/2026')).toEqual({ inicio: 0, fim: 0 });
  });
});

describe('tirar a pontuação sobrando da marca', () => {
  it('a marca encolhe até o miolo e o aviso some; o texto não muda', () => {
    const e = montar();
    const antes = e.getText();
    expect(tirarAPontaQueSobra(e, ['a1', 'a2'])).toBe(true);
    expect(textos(e)).toEqual({ a1: 'FESTA DA VIRADA', a2: 'ABRE O ANO', a3: 'PAREDAO' });
    expect(Object.values(textos(e)).some(pontuacaoSobrando)).toBe(false);
    expect(e.getText()).toBe(antes);
  });

  it('só as marcas pedidas; a marca sem sobra não muda nada', () => {
    const e = montar();
    expect(tirarAPontaQueSobra(e, ['a3'])).toBe(false);
    tirarAPontaQueSobra(e, ['a1']);
    expect(textos(e)).toEqual({ a1: 'FESTA DA VIRADA', a2: ', ABRE O ANO - ', a3: 'PAREDAO' });
  });

});
