import { afterEach, describe, expect, it } from 'vitest';
import { Editor } from '@tiptap/core';
import { extensoesDoRoteiro } from '../src/editor/extensoes';
import { acharNaFolha } from '../src/ui/folha/BuscarNaFolha';

/* O buscar da folha (#610): sem caixa e sem acento, com as posições certas depois de um emoji (dois caracteres no
   texto) e de letras que mudam de tamanho na caixa baixa, para o Substituir trocar o pedaço certo. Textos inventados. */

let editor: Editor | null = null;
afterEach(() => {
  editor?.destroy();
  editor = null;
});
const montar = (...linhas: string[]) => (editor = new Editor({ extensions: extensoesDoRoteiro(), content: { type: 'doc', content: linhas.map((t) => ({ type: 'paragraph', content: [{ type: 'text', text: t }] })) } }));

describe('o buscar da folha', () => {
  it('acha depois de um emoji, e o Substituir troca o pedaço certo', () => {
    const e = montar('🎬 NESTE SÁBADO, A BRASA');
    const [a] = acharNaFolha(e as never, 'brasa');
    expect(a).toEqual({ de: 20, ate: 25, texto: 'BRASA' });
    e.view.dispatch(e.state.tr.insertText('FINAL', a.de, a.ate));
    expect(e.getText()).toBe('🎬 NESTE SÁBADO, A FINAL');
  });
  it('acha o "sabado" no SÁBADO e o "istanbul" no İSTANBUL', () => {
    const e = montar('🎬🎬 SÁBADO EM İSTANBUL');
    expect(acharNaFolha(e as never, 'sabado').map((a) => a.texto)).toEqual(['SÁBADO']);
    const [i] = acharNaFolha(e as never, 'istanbul');
    expect(i.texto).toBe('İSTANBUL');
    expect(e.state.doc.textBetween(i.de, i.ate)).toBe('İSTANBUL');
  });
});
