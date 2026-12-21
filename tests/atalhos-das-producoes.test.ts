/* O painel de atalhos (#266): o "?" abre o painel também nas Produções, com a seção delas (o espaço que pega, o Enter
   que abre o card, a busca, o Esc e o Tab preso no card aberto); na folha de escrita, o Esc explica que solta o texto.
   O cartão vai para o body: na Folha, o rodapé onde o botão mora sai, e o cartão continua à vista. */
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
const linhas = () => [...document.querySelectorAll('.atalhos-cartao dl > div')].map((d) => `${d.querySelector('kbd')?.textContent} · ${d.querySelector('dd')?.textContent}`);

describe('o painel de atalhos (#266)', () => {
  it('nas Produções, o "?" abre o painel com a seção delas', () => {
    act(() => raiz.render(createElement(Atalhos, { tela: 'producoes' })));
    expect(document.querySelector('.atalhos-cartao')).toBeNull();
    interrogacao();
    expect(document.querySelector('.atalhos-cartao h2')?.textContent).toBe('Atalhos Produções');
    const l = linhas();
    expect(l.some((x) => /^Espaço · .*produz/i.test(x))).toBe(true);
    expect(l.some((x) => /^Enter · .*abre o card/i.test(x))).toBe(true);
    expect(l.some((x) => /^Tab · .*card aberto/i.test(x))).toBe(true);
    expect(l.some((x) => x.startsWith('/ · '))).toBe(true);
    interrogacao();
    expect(document.querySelector('.atalhos-cartao')).toBeNull();
  });

  it('na folha de escrita, o Esc diz que solta o texto e o Tab seguinte sai', () => {
    act(() => raiz.render(createElement(Atalhos, { tela: 'escrita' })));
    interrogacao();
    expect(linhas().find((x) => x.startsWith('Esc · '))).toMatch(/solta o texto.*Tab/);
  });

  it('#616: na folha, a linha do "/" fala de design, não de arte', () => {
    act(() => raiz.render(createElement(Atalhos, { tela: 'escrita' })));
    interrogacao();
    const barra = linhas().find((x) => x.startsWith('/ · '));
    expect(barra).toMatch(/recado para a edição, a produção ou o design/);
    expect(barra).not.toMatch(/a produção ou a arte/);
  });

  it('o cartão fica fora do lugar do botão: escondido o rodapé (a Folha), o "?" ainda mostra o cartão', () => {
    caixa.style.display = 'none';
    act(() => raiz.render(createElement(Atalhos, { tela: 'escrita' })));
    interrogacao();
    const cartao = document.querySelector('.atalhos-cartao');
    expect(cartao).not.toBeNull();
    expect(caixa.contains(cartao)).toBe(false);
  });
});
