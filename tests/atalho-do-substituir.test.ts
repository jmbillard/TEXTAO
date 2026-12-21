import { afterEach, describe, expect, it } from 'vitest';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { BuscarNaFolha } from '../src/ui/folha/BuscarNaFolha';
import { editorDeMentira, naFolha } from './folhaDeTeste';

/* O atalho do Substituir na folha (#610): é o Ctrl+Shift+H (Cmd+Shift+H no Mac), como dizem todas as listas de
   atalhos; o Ctrl+H sozinho não abre (no Mac, o Cmd+H esconde o navegador). */

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let raiz: Root | null = null;
afterEach(() => {
  act(() => raiz?.unmount());
  raiz = null;
  document.body.innerHTML = '';
});

const montar = () => {
  const artigo = document.createElement('article');
  const lugar = document.createElement('div');
  document.body.append(artigo, lugar);
  raiz = createRoot(lugar);
  const editor = editorDeMentira(artigo.appendChild(document.createElement('div')), { state: { doc: { descendants: () => {} } } });
  act(() => raiz!.render(naFolha({ editor, artigo }, createElement(BuscarNaFolha))));
};
const tecla = (code: string, shiftKey: boolean) =>
  act(() => void document.body.dispatchEvent(new KeyboardEvent('keydown', { key: code.slice(-1).toLowerCase(), code, ctrlKey: true, shiftKey, bubbles: true, cancelable: true })));
// a caixa mora no corpo da página (um portal), fora da folha
const substituir = () => document.querySelector('.busca-na-folha[data-aberta] .busca-na-folha-texto')?.getAttribute('aria-expanded');

describe('o atalho do Substituir na folha', () => {
  it('o Ctrl+Shift+H abre a busca com o Substituir', () => {
    montar();
    tecla('KeyH', true);
    expect(substituir()).toBe('true');
  });
  it('o Ctrl+H sozinho não abre', () => {
    montar();
    tecla('KeyH', false);
    expect(substituir() ?? 'fechada').not.toBe('true');
  });
});
