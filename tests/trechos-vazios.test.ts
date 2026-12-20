import { afterEach, describe, expect, it } from 'vitest';
import { Editor } from '@tiptap/core';
import { extensoesDoRoteiro } from '../src/editor/extensoes';
import { Escrita, tirarTrechosVazios } from '../src/editor/escrita';
import { textoCorrido } from '../src/modelo/resumoDoMandar';

/* P2 do teste de uso (19/12/2026): os trechos vazios saem sozinhos ao mandar, num passo só; o texto que vai fica o
   mesmo. Inventado. */

let editor: Editor | null = null;
afterEach(() => {
  editor?.destroy();
  editor = null;
});
const p = (texto: string) => ({ type: 'paragraph', content: texto ? [{ type: 'text', text: texto }] : undefined });
const montar = (...linhas: string[]) => (editor = new Editor({ extensions: [...extensoesDoRoteiro(), Escrita], content: { type: 'doc', content: linhas.map(p) } }));
const linhas = (e: Editor) => (e.getJSON().content ?? []).map((n) => (n.content ?? []).map((t) => t.text).join(''));

describe('tirar os trechos vazios ao mandar', () => {
  it('tira os vazios e os de só espaços, e o texto corrido fica igual', () => {
    const e = montar('A CAPITAL.', '', '   ', 'NO DOMINGO.', '');
    const antes = textoCorrido(e.getJSON() as never);
    expect(tirarTrechosVazios(e)).toBe(3);
    expect(linhas(e)).toEqual(['A CAPITAL.', 'NO DOMINGO.']);
    expect(textoCorrido(e.getJSON() as never)).toBe(antes);
  });

  it('sem vazios, nada muda; só vazios, fica um trecho', () => {
    const e = montar('A CAPITAL.');
    expect(tirarTrechosVazios(e)).toBe(0);
    editor?.destroy();
    const f = montar('', '', '');
    expect(tirarTrechosVazios(f)).toBe(2);
    expect(linhas(f)).toEqual(['']);
  });
});
