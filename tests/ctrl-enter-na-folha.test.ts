import { afterEach, describe, expect, it } from 'vitest';
import { Editor } from '@tiptap/core';
import { extensoesDoRoteiro, Teclado } from '../src/editor/extensoes';
import { Escrita } from '../src/editor/escrita';

/* O Ctrl+Enter na folha (#610, item 20): manda (ou envia) quando dá; sem isso, dentro da célula da grade, abre a linha
   de baixo, como antes do PR; no texto corrido, não mexe no texto (o selecionado não vira quebra de linha). */

const criados: Editor[] = [];
afterEach(() => {
  criados.splice(0).forEach((e) => e.destroy());
});

const celula = (texto: string) => ({ type: 'celula', content: [{ type: 'paragraph', content: [{ type: 'text', text: texto }] }] });
const montar = (content: object[], enviar?: () => boolean) => {
  const editor = new Editor({
    extensions: [...extensoesDoRoteiro(), Teclado, Escrita.configure({ ponte: () => ({ enviar }), programa: () => '' })],
    content: { type: 'doc', content },
  });
  criados.push(editor);
  return editor;
};
const ctrlEnter = (e: Editor) => {
  const ev = new KeyboardEvent('keydown', { key: 'Enter', ctrlKey: true, bubbles: true, cancelable: true });
  e.view.dom.dispatchEvent(ev);
  return ev;
};
const nomes = (e: Editor) => (e.getJSON().content ?? []).map((n) => n.type);

describe('o Ctrl+Enter na folha (#610)', () => {
  it('na célula, sem o que mandar, abre a linha de baixo', () => {
    const e = montar([{ type: 'linha', content: [celula('Vídeo'), celula('Áudio')] }]);
    e.commands.setTextSelection(4);
    ctrlEnter(e);
    expect(nomes(e)).toEqual(['linha', 'linha']);
  });

  it('com o que mandar, manda e não mexe no texto', () => {
    let mandou = 0;
    const e = montar([{ type: 'linha', content: [celula('Vídeo'), celula('Áudio')] }], () => (mandou++, true));
    e.commands.setTextSelection(4);
    expect(ctrlEnter(e).defaultPrevented).toBe(true);
    expect(mandou).toBe(1);
    expect(nomes(e)).toEqual(['linha']);
  });

  it('no texto corrido, sem o que mandar, o selecionado fica', () => {
    const e = montar([{ type: 'paragraph', content: [{ type: 'text', text: 'NESTE SÁBADO' }] }]);
    e.commands.setTextSelection({ from: 1, to: 6 });
    ctrlEnter(e);
    expect(e.getText()).toBe('NESTE SÁBADO');
  });
});
