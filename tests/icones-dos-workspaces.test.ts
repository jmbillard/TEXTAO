import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { renderToStaticMarkup } from 'react-dom/server';
import { WORKSPACES } from '../src/ui/folha/DockDoEditor';
import { DecupagemDoZero } from '../src/ui/folha/DecupagemDoZero';
import { Icone } from '../src/ui/icones';
import { metaVazia } from '../src/modelo/tipos';
import { editorDeMentira, naFolha } from './folhaDeTeste';

/* Os ícones do editor de roteiro (#610): cada workspace tem o seu, que não repete o de outra peça (a régua é a da lista
   Decupagem; o visto marca o escolhido ou o feito no app inteiro), e o Aproveitar da decupagem não usa o visto. */

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let raiz: Root | null = null;
afterEach(() => {
  act(() => raiz?.unmount());
  raiz = null;
  document.body.innerHTML = '';
  vi.restoreAllMocks();
});

/** O desenho de um ícone (o `d` do traço), para achar o ícone na tela. */
const desenhoDo = (nome: 'certo') => /<path d="([^"]+)"/.exec(renderToStaticMarkup(createElement(Icone, { nome })))![1];

describe('os ícones dos workspaces (#610)', () => {
  it('a Decupagem tem a régua entre a entrada e a saída; a Revisão, os óculos', () => {
    const icone = Object.fromEntries(WORKSPACES.map((w) => [w.id, w.icone]));
    expect(icone).toEqual({ decupagem: 'reguaEntreEntradaESaida', escrita: 'pena', revisao: 'oculos' });
  });

  it('a decupagem, com o pedaço aproveitado, não mostra o visto', () => {
    URL.createObjectURL = () => 'blob:cena';
    URL.revokeObjectURL = () => {};
    const artigo = document.body.appendChild(document.createElement('article'));
    const editor = editorDeMentira(document.body.appendChild(document.createElement('div')), { getJSON: () => ({ type: 'doc', content: [] }) });
    raiz = createRoot(artigo);
    const meta = { ...metaVazia(), arquivos: { cena: { nome: 'cena.mp4', tamanho: 1, caminho: 'cena.mp4', registradoEm: 1 } } };
    act(() => raiz!.render(naFolha({ editor, artigo, workspace: 'decupagem', escreve: true, meta, mudarMeta: undefined }, createElement(DecupagemDoZero))));
    const solto = new Event('drop');
    Object.defineProperty(solto, 'dataTransfer', { value: { files: [new File(['x'], 'cena.mp4', { type: 'video/mp4' })] } });
    act(() => void window.dispatchEvent(solto));
    vi.spyOn(artigo.querySelector('video')!, 'pause').mockImplementation(() => {});
    const tecla = (key: string, shiftKey = false) => act(() => void artigo.querySelector('.decup')!.dispatchEvent(new KeyboardEvent('keydown', { key, shiftKey, bubbles: true, cancelable: true })));
    tecla('i');
    tecla('L', true);
    tecla('o');
    tecla('1');
    expect(artigo.querySelector('.decup-estado')?.textContent).toBe('Aproveitado');
    expect(artigo.querySelector('.decup-acoes')?.textContent).toContain('Aproveitar');
    const desenhos = [...artigo.querySelectorAll('.decup svg path')].map((p) => p.getAttribute('d'));
    expect(desenhos.length).toBeGreaterThan(0);
    expect(desenhos).not.toContain(desenhoDo('certo'));
  });
});
