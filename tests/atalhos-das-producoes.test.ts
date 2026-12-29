/* O painel de atalhos (#266): o "?" abre o painel também nas Produções, com a seção delas (o espaço que pega, o Enter
   que abre o card, a busca, o Esc e o Tab preso no card aberto); na folha de escrita, o Esc explica que solta o texto.
   O cartão vai para o body: na Folha, o rodapé onde ele mora sai, e o cartão continua à vista. */
import { createElement, act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { Atalhos, useAbrirOsAtalhos } from '../src/ui/Atalhos';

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

/** O menu do perfil, que abre os atalhos da tela. */
function Menu() {
  const abrir = useAbrirOsAtalhos();
  return abrir ? createElement('button', { onClick: abrir }, 'Atalhos') : null;
}

describe('os atalhos pelo menu do perfil (#645)', () => {
  const linha = () => caixa.querySelector('button');
  const titulo = () => document.querySelector('.atalhos-cartao h2')?.textContent;

  it('sem o botão no canto: o menu abre o cartão da tela, o Esc fecha e o foco volta ao menu', () => {
    act(() => raiz.render(createElement('div', null, createElement(Menu), createElement(Atalhos, { tela: 'producoes' }))));
    expect(caixa.querySelectorAll('button')).toHaveLength(1);
    linha()!.focus();
    act(() => linha()!.click());
    expect(titulo()).toBe('Atalhos Produções');
    act(() => void document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })));
    expect(titulo()).toBeUndefined();
    expect(document.activeElement).toBe(linha());
  });

  it('segue a tela: na outra, abre os dela; sem atalhos na tela, sem a linha', () => {
    act(() => raiz.render(createElement('div', null, createElement(Menu), createElement(Atalhos, { key: 'a', tela: 'producoes' }))));
    act(() => raiz.render(createElement('div', null, createElement(Menu), createElement(Atalhos, { key: 'b', tela: 'campanhas' }))));
    act(() => linha()!.click());
    expect(titulo()).toBe('Atalhos Campanhas');
    act(() => raiz.render(createElement('div', null, createElement(Menu))));
    expect(linha()).toBeNull();
  });
});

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

  it('o cartão fica fora do rodapé: escondido o rodapé (a Folha), o "?" ainda mostra o cartão', () => {
    caixa.style.display = 'none';
    act(() => raiz.render(createElement(Atalhos, { tela: 'escrita' })));
    interrogacao();
    const cartao = document.querySelector('.atalhos-cartao');
    expect(cartao).not.toBeNull();
    expect(caixa.contains(cartao)).toBe(false);
  });
});
