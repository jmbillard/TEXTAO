import { createElement, useState, type ReactNode } from 'react';
import type { Editor } from '@tiptap/core';
import { ContextoDaFolha, type FolhaAberta } from '../src/ui/folha/folhaAberta';
import { folhaParada } from '../src/ui/folha/folhaParada';

/* A folha aberta de mentira para os testes das peças da folha (#612): a folha parada, com a busca de verdade (abre e
   fecha) e o resto trocado pelo que cada teste precisa. */

/** Um editor só com o que a peça lê: o `dom` do texto e o resto que o teste passar. */
export function editorDeMentira(dom: HTMLElement, resto: Record<string, unknown> = {}): Editor {
  const { view, state, ...outros } = resto as { view?: object; state?: object };
  return { isDestroyed: false, on: () => {}, off: () => {}, view: { dom, ...view }, state: { selection: { from: 0 }, doc: { textContent: '' }, ...state }, ...outros } as unknown as Editor;
}

function FolhaDeTeste({ folha, children }: { folha: Partial<FolhaAberta> & Pick<FolhaAberta, 'editor'>; children?: ReactNode }) {
  const [busca, setBusca] = useState({ aberta: false, comTroca: false, vez: 0 });
  const parada = folhaParada(folha.editor);
  const valor = folhaParada(folha.editor, {
    busca: {
      ...parada.busca,
      ...busca,
      abrir: (comTroca = false) => setBusca((b) => ({ aberta: true, comTroca, vez: b.vez + 1 })),
      fechar: () => setBusca((b) => ({ ...b, aberta: false })),
    },
    ...folha,
  });
  return createElement(ContextoDaFolha.Provider, { value: valor }, children);
}

/** A peça dentro da folha de mentira. */
export const naFolha = (folha: Partial<FolhaAberta> & Pick<FolhaAberta, 'editor'>, peca: ReactNode) => createElement(FolhaDeTeste, { folha }, peca);
