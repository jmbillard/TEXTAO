import { afterEach, describe, expect, it } from 'vitest';
import { Editor } from '@tiptap/core';
import { TextSelection } from '@tiptap/pm/state';
import { extensoesDoRoteiro } from '../src/editor/extensoes';
import { Escrita, tipoDoNo } from '../src/editor/escrita';
import { Colunas, mudarVisao } from '../src/editor/colunas';
import { itensDoMenuDaFolha } from '../src/ui/folha/menuDaFolha';

/* Os itens do menu da folha (o clique direito, #460), tirados do componente no #612: o que o menu oferece depende do
   cursor, da seleção e da visão (texto ou colunas). Roteiro inventado. */

let editor: Editor | null = null;
afterEach(() => {
  editor?.destroy();
  editor = null;
});

const p = (texto: string, tipo: string, confirmado = true) => ({ type: 'paragraph', attrs: { tipo, confirmado }, content: [{ type: 'text', text: texto }] });
const montar = (content = [p('Abre no fogo.', 'edicao'), p('NESTE SÁBADO.', 'locucao', false)]) => {
  editor = new Editor({ extensions: [...extensoesDoRoteiro(), Escrita, Colunas], content: { type: 'doc', content } });
  return editor;
};
const cursorEm = (e: Editor, texto: string, ate?: string) => {
  let de = 0;
  let fim = 0;
  e.state.doc.descendants((n, pos) => {
    if (n.isText && n.text?.includes(texto)) de = pos + n.text.indexOf(texto);
    if (ate && n.isText && n.text?.includes(ate)) fim = pos + n.text.indexOf(ate) + ate.length;
  });
  e.view.dispatch(e.state.tr.setSelection(TextSelection.create(e.state.doc, de, ate ? fim : de)));
};
const nomes = (e: Editor) => itensDoMenuDaFolha(e, () => {}).map((i) => i.nome);
const item = (e: Editor, nome: string) => itensDoMenuDaFolha(e, () => {}).find((i) => i.nome === nome)!;

describe('os itens do menu da folha', () => {
  it('o tipo do trecho vem primeiro, numerado, com o do cursor marcado (e o palpite dito)', () => {
    const e = montar();
    cursorEm(e, 'NESTE');
    const itens = itensDoMenuDaFolha(e, () => {});
    const grade = itens.filter((i) => i.grade);
    expect(grade.length).toBeGreaterThan(0);
    expect(itens.indexOf(grade[0])).toBe(0);
    expect(grade.map((i) => i.atalho)).toEqual(grade.map((_, i) => String((i + 1) % 10)));
    const marcado = grade.filter((i) => i.marcado);
    expect(marcado).toHaveLength(1);
    expect(marcado[0].tipo).toBe('locucao');
    expect(marcado[0].palpite).toBe(true);
  });

  it('sem seleção, o recortar e o copiar ficam desligados, com a dica; com seleção, ligados', () => {
    const e = montar();
    cursorEm(e, 'Abre');
    expect(item(e, 'Copiar').desligado).toBe(true);
    expect(item(e, 'Copiar').dica).toBe('Selecione o texto antes');
    expect(item(e, 'Recortar').desligado).toBe(true);
    cursorEm(e, 'Abre', 'fogo');
    expect(item(e, 'Copiar').desligado).toBe(false);
    expect(item(e, 'Recortar').desligado).toBe(false);
  });

  it('o mover para a outra coluna e o criar no outro lado só aparecem nas colunas', () => {
    const e = montar();
    cursorEm(e, 'Abre');
    expect(nomes(e).some((n) => n.startsWith('Mover para o'))).toBe(false);
    mudarVisao(e, 'colunas');
    cursorEm(e, 'Abre');
    expect(nomes(e)).toContain('Mover para o áudio');
    expect(nomes(e)).toContain('Nova divisão aqui');
  });

  it('escolher um tipo dá o tipo ao trecho do cursor, confirmado', () => {
    const e = montar();
    cursorEm(e, 'NESTE');
    itensDoMenuDaFolha(e, () => {}).find((i) => i.grade && i.tipo === 'arte')!.fazer?.();
    const no = e.state.doc.child(1);
    expect(tipoDoNo(no)).toMatchObject({ tipo: 'arte', confirmado: true });
  });

  it('o Comentar chama quem abre o comentário', () => {
    const e = montar();
    cursorEm(e, 'Abre');
    let chamou = 0;
    itensDoMenuDaFolha(e, () => chamou++).find((i) => i.nome === 'Comentar')!.fazer?.();
    expect(chamou).toBe(1);
  });
});
