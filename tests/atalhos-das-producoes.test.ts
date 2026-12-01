/* O painel de atalhos (#266): o "?" abre o painel também nas Produções, com a seção delas (o espaço que pega, o Enter
   que abre o card, a busca, o Esc e o Tab preso no card aberto); na folha de escrita, o Esc explica que solta o texto. */
import { createElement, act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { Atalhos } from '../src/ui/Atalhos';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let caixa: HTMLDivElement;
let raiz: Root;
beforeEach(() => {
  caixa = document.createElement('div');
  document.body.append(caixa);
  raiz = createRoot(caixa);
});
afterEach(() => {
  act(() => raiz.unmount());
  caixa.remove();
});

const interrogacao = () => act(() => void document.body.dispatchEvent(new KeyboardEvent('keydown', { key: '?', bubbles: true, cancelable: true })));
const linhas = () => [...caixa.querySelectorAll('.atalhos-cartao dl > div')].map((d) => `${d.querySelector('kbd')?.textContent} · ${d.querySelector('dd')?.textContent}`);

describe('o painel de atalhos (#266)', () => {
  it('nas Produções, o "?" abre o painel com a seção delas', () => {
    act(() => raiz.render(createElement(Atalhos, { tela: 'producoes' })));
    expect(caixa.querySelector('.atalhos-cartao')).toBeNull();
    interrogacao();
    expect(caixa.querySelector('.atalhos-cartao h2')?.textContent).toBe('Atalhos Produções');
    const l = linhas();
    expect(l.some((x) => /^Espaço · .*produz/i.test(x))).toBe(true);
    expect(l.some((x) => /^Enter · .*abre o card/i.test(x))).toBe(true);
    expect(l.some((x) => /^Tab · .*card aberto/i.test(x))).toBe(true);
    expect(l.some((x) => x.startsWith('/ · '))).toBe(true);
    interrogacao();
    expect(caixa.querySelector('.atalhos-cartao')).toBeNull();
  });

  it('na folha de escrita, o Esc diz que solta o texto e o Tab seguinte sai', () => {
    act(() => raiz.render(createElement(Atalhos, { tela: 'escrita' })));
    interrogacao();
    expect(linhas().find((x) => x.startsWith('Esc · '))).toMatch(/solta o texto.*Tab/);
  });
});
