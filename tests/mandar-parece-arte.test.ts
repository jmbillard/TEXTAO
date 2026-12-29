import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { Editor } from '@tiptap/core';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { extensoesDoRoteiro } from '../src/editor/extensoes';
import { aceitarPalpiteDeArte, Escrita, palpitesDeArteNoDoc } from '../src/editor/escrita';
import { metaVazia } from '../src/modelo/tipos';
import { MandarDaFolha } from '../src/ui/ResumoDoMandar';

/* #645: o balão do Mandar para aprovar avisa o trecho que parece arte e ficou sem sublinhar. Textos inventados. */

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let raiz: Root;
let editor: Editor;
afterEach(() => {
  act(() => raiz.unmount());
  editor.destroy();
  document.body.innerHTML = '';
  vi.useRealTimers();
});

function abrir(...textos: string[]) {
  editor = new Editor({
    element: document.body.appendChild(document.createElement('div')),
    extensions: [...extensoesDoRoteiro(), Escrita],
    content: { type: 'doc', content: textos.map((text) => ({ type: 'paragraph', content: [{ type: 'text', text }] })) },
  });
  const ir = vi.fn();
  raiz = createRoot(document.body.appendChild(document.createElement('div')));
  act(() =>
    raiz.render(
      createElement(MandarDaFolha, { editor, ancora: new DOMRect(0, 0, 10, 10), meta: { ...metaVazia(), titulo: 'BRASA(JORNAL)3/12', praca: 'RJ' }, siglas: ['RJ'], comentariosAbertos: 0, origem: null, avisar: () => {}, ir, mandar: () => {}, fechar: () => {} }),
    ),
  );
  return { ir };
}
const linha = () => document.querySelector<HTMLElement>('[data-linha="parece-arte"]');

describe('o aviso do que parece arte no balão do Mandar', () => {
  it('sem palpite, a linha não aparece', () => {
    abrir('NESTE SÁBADO, NA NOVELA.');
    expect(linha()).toBeNull();
  });

  it('um e vários, com a contagem, e o mandar continua livre', () => {
    abrir('((Encerra Logo Programa))');
    expect(linha()?.textContent).toBe('1 trecho parece arte e não está sublinhado');
    act(() => raiz.unmount());
    abrir('((Encerra Logo Programa))', '(Bate cartela)');
    expect(linha()?.textContent).toBe('2 trechos parecem arte e não estão sublinhados');
    expect(document.querySelector<HTMLButtonElement>('.resumo-do-mandar-mandar')?.disabled).toBe(false);
  });

  it('confirmado com o balão aberto, a conta baixa e a linha sai', () => {
    vi.useFakeTimers();
    abrir('((Encerra Logo Programa))', '(Bate cartela)');
    act(() => void aceitarPalpiteDeArte(editor, palpitesDeArteNoDoc(editor.state.doc)[0].de + 1));
    act(() => vi.advanceTimersByTime(1000));
    expect(linha()?.textContent).toBe('1 trecho parece arte e não está sublinhado');
    act(() => void aceitarPalpiteDeArte(editor, palpitesDeArteNoDoc(editor.state.doc)[0].de + 1));
    act(() => vi.advanceTimersByTime(1000));
    expect(linha()).toBeNull();
  });

  it('o clique na linha fecha o balão e pede o lugar dela', () => {
    vi.useFakeTimers();
    const { ir } = abrir('((Encerra Logo Programa))');
    act(() => linha()!.click());
    act(() => vi.advanceTimersByTime(1000));
    expect(ir).toHaveBeenCalledWith('parece-arte');
  });
});
