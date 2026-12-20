import { createElement, useState, type ReactNode } from 'react';
import type { Editor } from '@tiptap/core';
import { ContextoDaFolha, type FolhaAberta } from '../src/ui/folha/folhaAberta';

/* A folha aberta de mentira para os testes das peças da folha (#612): o estado que a `TelaDeEscrita` dá às peças, com
   a busca de verdade (abre e fecha) e o resto parado, trocado pelo que cada teste precisa. */

/** Um editor só com o que a peça lê: o `dom` do texto e o resto que o teste passar. */
export function editorDeMentira(dom: HTMLElement, resto: Record<string, unknown> = {}): Editor {
  const { view, state, ...outros } = resto as { view?: object; state?: object };
  return { isDestroyed: false, on: () => {}, off: () => {}, view: { dom, ...view }, state: { selection: { from: 0 }, doc: { textContent: '' }, ...state }, ...outros } as unknown as Editor;
}

const parado = () => {};

function FolhaDeTeste({ folha, children }: { folha: Partial<FolhaAberta> & Pick<FolhaAberta, 'editor'>; children?: ReactNode }) {
  const [busca, setBusca] = useState({ aberta: false, comTroca: false, vez: 0 });
  const valor: FolhaAberta = {
    roteiro: 'r1',
    artigo: null,
    main: null,
    lateral: null,
    guardarLateral: parado,
    avisar: parado,
    eu: { nome: 'Ana', email: 'ana@exemplo.com' },
    campoDoTitulo: { current: null },
    escreve: true,
    celular: false,
    visao: 'texto',
    trocarVisao: parado,
    naFolha: false,
    alternarFolha: parado,
    workspace: 'escrita',
    escolherWorkspace: parado,
    listas: { presentes: [], escondidas: new Set(), recolhidas: new Set(), alternar: parado, abrir: parado, gaveta: false, pedido: null, contarRecolhidas: parado },
    busca: {
      ...busca,
      abrir: (comTroca = false) => setBusca((b) => ({ aberta: true, comTroca, vez: b.vez + 1 })),
      fechar: () => setBusca((b) => ({ ...b, aberta: false })),
      lugar: null,
      guardarLugar: parado,
    },
    pinando: false,
    alternarPino: parado,
    pararPino: parado,
    comentarNoTrecho: parado,
    comentarOTexto: parado,
    dock: { forma: 'aberta', sobreposta: false, podeAbrir: true, cabe: true, abrir: parado, recolher: parado, fecharPorCima: parado },
    mapa: true,
    cabeOMapa: true,
    alternarMapa: parado,
    enviarPelaTecla: null,
    selecaoAVista: { current: false },
    ...folha,
  };
  return createElement(ContextoDaFolha.Provider, { value: valor }, children);
}

/** A peça dentro da folha de mentira. */
export const naFolha = (folha: Partial<FolhaAberta> & Pick<FolhaAberta, 'editor'>, peca: ReactNode) => createElement(FolhaDeTeste, { folha }, peca);
