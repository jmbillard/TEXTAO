/* O prazo dentro do card aberto: o Enter numa hora válida fecha a lista de horas e deixa o balão do prazo; o clique fora fecha só o que está por cima. Claquete
   fictícia. */
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { CardDaProducao } from '../src/modelo/producoesPorPraca';
import { CardAberto } from '../src/ui/CardAberto';
import { PrazoDoCard } from '../src/ui/PrazoDaProducao';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const card = { id: 'p1', claquete: 'Noite de Gala 27/11', praca: 'SP', etapa: 'produzindo', prazo: null, exibe: null } as unknown as CardDaProducao;
let raiz: Root;
let caixa: HTMLDivElement;
const fecharOCard = vi.fn();
const definir = vi.fn();

beforeEach(() => {
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
  caixa = document.body.appendChild(document.createElement('div'));
  raiz = createRoot(caixa);
  act(() => raiz.render(createElement(CardAberto, { origem: null, titulo: 't', fechar: fecharOCard, children: createElement(PrazoDoCard, { c: card, hoje: '2026-11-25', definir, livre: true, naFicha: true }) })));
});
afterEach(() => {
  act(() => raiz.unmount());
  caixa.remove();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

const achar = <T extends HTMLElement>(seletor: string) => document.querySelector<T>(seletor)!;
const baloes = () => [...document.querySelectorAll('.cfg-escolher')].map((b) => (b.classList.contains('prazo-balao') ? 'prazo' : 'horas'));
const clicar = (el: HTMLElement) =>
  act(() => {
    el.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }));
    el.click();
  });
const abrirAsHoras = () => {
  clicar(achar('.prod-prazo.definir'));
  clicar(achar('.prazo-balao .escolha-no-balao'));
  expect(baloes()).toEqual(['prazo', 'horas']);
};
function outraHora(texto: string) {
  const campo = achar<HTMLInputElement>('[aria-label="Outra hora"]');
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(campo, texto);
    campo.dispatchEvent(new Event('input', { bubbles: true }));
  });
  act(() => void campo.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })));
}

it('o Enter numa hora válida fecha a lista de horas, e o balão do prazo fica, com a hora', () => {
  abrirAsHoras();
  outraHora('15h30');
  expect(baloes()).toEqual(['prazo']);
  expect(achar('.prazo-balao .escolha-no-balao').textContent).toContain('15h30');
});

it('o Enter numa hora inválida deixa a lista aberta', () => {
  abrirAsHoras();
  outraHora('99');
  expect(baloes()).toEqual(['prazo', 'horas']);
});

it('o clique fora fecha só o que está por cima: a lista de horas, depois o balão do prazo, e só então o card', () => {
  abrirAsHoras();
  const veu = () => achar('.card-aberto-veu');
  clicar(veu());
  expect(baloes()).toEqual(['prazo']);
  clicar(veu());
  expect(baloes()).toEqual([]);
  expect(fecharOCard).not.toHaveBeenCalled();
  clicar(veu());
  expect(fecharOCard).toHaveBeenCalledTimes(1);
});
