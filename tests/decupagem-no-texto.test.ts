import { afterEach, describe, expect, it } from 'vitest';
import { Editor } from '@tiptap/core';
import { extensoesDoRoteiro } from '../src/editor/extensoes';
import { inserirOTrecho } from '../src/ui/folha/DecupagemDoZero';

/* O trecho da Decupagem que vai para o texto (#610): entra depois do trecho do cursor, e não entra no texto que não se
   edita (quem só lê, a vista do envio). Textos e caminhos inventados. */

let editor: Editor | null = null;
afterEach(() => {
  editor?.destroy();
  editor = null;
});
const montar = (editable: boolean) =>
  (editor = new Editor({
    editable,
    extensions: extensoesDoRoteiro(),
    content: { type: 'doc', content: ['NESTE SÁBADO, A BRASA.'].map((t) => ({ type: 'paragraph', content: [{ type: 'text', text: t }] })) },
  }));
const trecho = { id: 't1', arquivo: 'cena.mp4', caminho: '\\\\srv\\bruto\\cena.mp4', ini: 1, fim: 3.4, usar: true, nota: 'plano aberto' };
const textos = (e: Editor) => (e.getJSON().content ?? []).map((p) => (p.content ?? []).map((n) => n.text ?? '').join(''));

describe('o trecho da Decupagem no texto', () => {
  it('entra depois do trecho do cursor', () => {
    const e = montar(true);
    e.commands.setTextSelection(3);
    expect(inserirOTrecho(e, trecho, undefined, true)).not.toBeNull();
    expect(textos(e)).toEqual(['NESTE SÁBADO, A BRASA.', 'plano aberto, 00:00:01:00 a 00:00:03:12, em \\\\srv\\bruto\\cena.mp4']);
  });
  it('não entra no texto que não se edita', () => {
    const e = montar(false);
    expect(inserirOTrecho(e, trecho, undefined, true)).toBeNull();
    expect(textos(e)).toEqual(['NESTE SÁBADO, A BRASA.']);
  });
});
