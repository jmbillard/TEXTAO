import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { ProducaoComFalta } from '../src/ui/ProducaoComFalta';
import type { ProducaoDasPendencias } from '../src/modelo/pendencias';

/* Os seletores das Produções com falta (#597, #598): o Enter preso não escolhe de novo. Escolher passava o foco ao
   seletor da Produção seguinte antes de o servidor responder, e a tecla que repetia abria a lista e gravava o primeiro
   nome em cascata. Um Enter, uma escolha: no botão, no redator e na atração. Nomes inventados. */

const PRODUCAO: ProducaoDasPendencias = { id: 'p1', claquete: 'Show Fictício 27/12 RJ', praca: 'RJ', codigo: 'ab12', url: null, entrega: null, faltas: ['atracao', 'redator'], roteiro: 'r1' };
const OPCOES = { atracao: ['Atração Fictícia', 'Outra Fictícia'], redator: () => ['Redatora Fictícia', 'Redator Inventado'] };

let raiz: Root;
let caixa: HTMLDivElement;
const escolher = vi.fn();

beforeEach(() => {
  escolher.mockClear();
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
  Element.prototype.scrollIntoView = () => {};
  caixa = document.body.appendChild(document.createElement('div'));
  raiz = createRoot(caixa);
  act(() => raiz.render(createElement(ProducaoComFalta, { producao: PRODUCAO, opcoes: OPCOES, escolher })));
});
afterEach(() => {
  act(() => raiz.unmount());
  caixa.remove();
  vi.unstubAllGlobals();
});

const botao = (campo: string) => caixa.querySelector<HTMLButtonElement>(`[data-campo="${campo}"] > button`)!;
const enter = (alvo: Element, repeat: boolean) => {
  const e = new KeyboardEvent('keydown', { key: 'Enter', repeat, bubbles: true, cancelable: true });
  act(() => void alvo.dispatchEvent(e));
  return e;
};
const abrir = (campo: string) => {
  act(() => botao(campo).click());
  // o redator abre no balão dos designers (o BalaoDeEscolha, no corpo da página, 19/12/2026); a atração, no lugar
  return (campo === 'redator' ? document.querySelector<HTMLInputElement>('.pd-balao-redator input') : caixa.querySelector<HTMLInputElement>(`[data-campo="${campo}"] input`))!;
};

describe('o Enter preso nos seletores das Produções', () => {
  it('no botão, a tecla que repete não abre o seletor', () => {
    expect(enter(botao('redator'), true).defaultPrevented).toBe(true);
    expect(enter(botao('redator'), false).defaultPrevented).toBe(false);
  });

  it('no redator, só o Enter que não repete escolhe; escolher fecha a lista', () => {
    const busca = abrir('redator');
    enter(busca, true);
    expect(escolher).not.toHaveBeenCalled();
    enter(busca, false);
    expect(escolher).toHaveBeenCalledWith('redator', 'Redatora Fictícia');
    expect(botao('redator').getAttribute('aria-expanded')).toBe('false');
  });

  it('na atração (o MenuLigar), também', () => {
    const busca = abrir('atracao');
    enter(busca, true);
    expect(escolher).not.toHaveBeenCalled();
    enter(busca, false);
    expect(escolher).toHaveBeenCalledWith('atracao', 'Atração Fictícia');
  });

  it('um seletor aberto por vez em cada campo, com um estado só: o botão fecha o que abriu', () => {
    abrir('redator');
    expect(botao('redator').getAttribute('aria-expanded')).toBe('true');
    act(() => botao('redator').click());
    expect(botao('redator').getAttribute('aria-expanded')).toBe('false');
  });
});
