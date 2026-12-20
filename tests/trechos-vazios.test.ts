import { afterEach, describe, expect, it } from 'vitest';
import { Editor } from '@tiptap/core';
import { extensoesDoRoteiro } from '../src/editor/extensoes';
import { Escrita } from '../src/editor/escrita';
import { Colunas, tirarTrechosVazios } from '../src/editor/colunas';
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

  it('#610: nas Colunas, o de baixo guarda a altura e a divisão do vazio que sai', () => {
    const t = (texto: string, tipo: string, mais: Record<string, unknown> = {}) => ({ type: 'paragraph', attrs: { tipo, confirmado: true, ...mais }, content: texto ? [{ type: 'text', text: texto }] : undefined });
    editor = new Editor({
      extensions: [...extensoesDoRoteiro(), Escrita, Colunas.configure({ inicial: 'colunas' })],
      content: { type: 'doc', content: [t('Abre no fogo.', 'edicao'), t('', 'edicao'), t('LETREIRO', 'arte', { degrau: 1 }), t('NESTE SÁBADO.', 'locucao'), t('', 'edicao', { divisao: true }), t('Fumaça no galpão.', 'edicao'), t('NA BRASA.', 'locucao')] },
    });
    expect(tirarTrechosVazios(editor)).toBe(2);
    const resumo = (editor.getJSON().content ?? []).map((n) => `${n.attrs?.divisao ? '| ' : ''}${n.attrs?.degrau ? `+${n.attrs.degrau} ` : ''}${n.content?.[0]?.text ?? ''}`);
    expect(resumo).toEqual(['Abre no fogo.', '+2 LETREIRO', 'NESTE SÁBADO.', '| +1 Fumaça no galpão.', 'NA BRASA.']);
  });
});
