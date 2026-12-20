import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { ProducaoComFalta } from '../src/ui/ProducaoComFalta';
import { SeletorDaFalta } from '../src/ui/ValorDoSeletor';
import { corDe } from '../src/dados/cores';
import type { ProducaoDasPendencias } from '../src/modelo/pendencias';

/* Os seletores das Produções com falta (#597, #598): o Enter preso não escolhe de novo. Escolher passava o foco ao
   seletor da Produção seguinte antes de o servidor responder, e a tecla que repetia abria a lista e gravava o primeiro
   nome em cascata. Um Enter, uma escolha: no botão, no redator e na atração. Nomes inventados. */

const PRODUCAO: ProducaoDasPendencias = { id: 'p1', claquete: 'Show Fictício 27/12 RJ', praca: 'RJ', codigo: 'ab12', url: null, entrega: null, faltas: ['atracao', 'redator'], roteiro: 'r1' };
const REDATORES = ['Redatora Fictícia', 'Redator Inventado', 'Maria Clara Santos', 'Ana Paula Inventada'];
// a cor de cada pessoa vem da lista `pessoas` do servidor (o e-mail do cadastro de redatores), a mesma do card
const PESSOAS = [{ nome: 'Redatora Fictícia', email: 'redatora.ficticia@empresa.com', papel: 'Redator' }];
const OPCOES = { atracao: ['Atração Fictícia', 'Outra Fictícia'], redator: { nomes: () => REDATORES, pessoas: PESSOAS } };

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
const tecla = (alvo: Element, key: string) => act(() => void alvo.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })));
const buscar = (busca: HTMLInputElement, texto: string) =>
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(busca, texto);
    busca.dispatchEvent(new Event('input', { bubbles: true }));
  });
const opcoesDoRedator = () => [...document.querySelectorAll('.pd-balao-redator ul button .n')].map((n) => n.textContent);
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

describe('o balão do redator nas Pendências', () => {
  it('a bolinha do redator na cor do e-mail da lista de pessoas; sem e-mail, na do nome', () => {
    abrir('redator');
    const cor = (nome: string) => [...document.querySelectorAll<HTMLElement>('.pd-balao-redator ul button')].find((b) => b.textContent?.includes(nome))!.querySelector<HTMLElement>('.cu-bolinha')!.style.getPropertyValue('--cor');
    expect(cor('Redatora Fictícia')).toBe(corDe('redatora.ficticia@empresa.com'));
    expect(cor('Redator Inventado')).toBe(corDe('Redator Inventado'));
  });

  it('o nome livre vem depois dos achados pelas palavras, e o Enter escolhe o primeiro achado', () => {
    const busca = abrir('redator');
    buscar(busca, 'maria santos');
    expect(opcoesDoRedator()).toEqual(['Maria Clara Santos', 'Usar “maria santos”']);
    enter(busca, false);
    expect(escolher).toHaveBeenCalledWith('redator', 'Maria Clara Santos');
  });

  it('o nome que começa outro da lista ainda pode ser usado; o igual a um da lista, não', () => {
    const busca = abrir('redator');
    buscar(busca, 'Ana');
    expect(opcoesDoRedator()).toEqual(['Ana Paula Inventada', 'Usar “Ana”']);
    buscar(busca, 'redatora ficticia');
    expect(opcoesDoRedator()).toEqual(['Redatora Fictícia']);
    buscar(busca, 'Fulana Nova');
    expect(opcoesDoRedator()).toEqual(['Usar “Fulana Nova”']);
  });

  it('as setas andam pelas opções a partir da busca', () => {
    const busca = abrir('redator');
    tecla(busca, 'ArrowDown');
    expect(document.activeElement?.textContent).toContain('Redatora Fictícia');
    tecla(document.activeElement!, 'ArrowDown');
    expect(document.activeElement?.textContent).toContain('Redator Inventado');
    tecla(document.activeElement!, 'ArrowUp');
    expect(document.activeElement?.textContent).toContain('Redatora Fictícia');
  });
});

describe('o SeletorDaFalta', () => {
  it('entrega ao balão o retângulo do botão que abriu, guardado no clique', () => {
    const ancoras: (DOMRect | null)[] = [];
    act(() => raiz.render(createElement(SeletorDaFalta, { campo: 'x', rotulo: 'X', convite: 'escolher', children: (aberto: boolean, _fechar: () => void, ancora: DOMRect | null) => (ancoras.push(ancora), aberto ? 'aberto' : null) })));
    const b = caixa.querySelector<HTMLButtonElement>('[data-campo="x"] > button')!;
    b.getBoundingClientRect = () => ({ left: 10, top: 20, right: 110, bottom: 44, width: 100, height: 24 }) as DOMRect;
    expect(ancoras.at(-1)).toBeNull();
    act(() => b.click());
    expect(ancoras.at(-1)).toMatchObject({ left: 10, bottom: 44 });
  });
});
