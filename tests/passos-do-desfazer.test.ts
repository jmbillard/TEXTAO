import { afterEach, describe, expect, it } from 'vitest';
import { Editor } from '@tiptap/core';
import History from '@tiptap/extension-history';
import { extensoesDoRoteiro } from '../src/editor/extensoes';
import { Escrita, definirTipo } from '../src/editor/escrita';

/* P14 do teste de uso (19/12/2026): cada colagem, recorte, troca de tipo, marca e Enter é um passo do desfazer; a
   digitação continua agrupada. Inventado. */

let editor: Editor | null = null;
afterEach(() => {
  editor?.destroy();
  editor = null;
});
const montar = () => (editor = new Editor({ extensions: [...extensoesDoRoteiro(), Escrita, History], content: { type: 'doc', content: [{ type: 'paragraph' }] } }));
const digitar = (e: Editor, t: string) => {
  for (const c of t) e.view.dispatch(e.state.tr.insertText(c));
};
const texto = (e: Editor) => e.state.doc.textContent;

describe('os passos do desfazer', () => {
  it('a colagem fica sozinha entre a digitação de antes e a de depois', () => {
    const e = montar();
    digitar(e, 'NESTE ');
    e.view.dispatch(e.state.tr.insertText('SÁBADO COLADO').setMeta('uiEvent', 'paste'));
    digitar(e, ' FIM');
    expect(texto(e)).toBe('NESTE SÁBADO COLADO FIM');
    e.commands.undo();
    expect(texto(e)).toBe('NESTE SÁBADO COLADO');
    e.commands.undo();
    expect(texto(e)).toBe('NESTE ');
    e.commands.undo();
    expect(texto(e)).toBe('');
  });

  it('o negrito e a troca de tipo são passos deles; a digitação continua junta', () => {
    const e = montar();
    digitar(e, 'OITO CHURRASQUEIROS');
    e.commands.setTextSelection({ from: 1, to: 5 });
    e.commands.toggleBold();
    definirTipo(e, 0, 'locucao');
    e.commands.setTextSelection(e.state.doc.content.size - 1);
    digitar(e, '.');
    const negrito = () => e.state.doc.firstChild!.firstChild!.marks.some((m) => m.type.name === 'bold');
    const tipo = () => e.state.doc.firstChild!.attrs.confirmado === true;
    e.commands.undo();
    expect(texto(e)).toBe('OITO CHURRASQUEIROS');
    expect([negrito(), tipo()]).toEqual([true, true]);
    e.commands.undo();
    expect([negrito(), tipo()]).toEqual([true, false]);
    e.commands.undo();
    expect(negrito()).toBe(false);
    expect(texto(e)).toBe('OITO CHURRASQUEIROS');
    e.commands.undo();
    expect(texto(e)).toBe('');
  });
});
