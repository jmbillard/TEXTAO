// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { EscolhaNoBalao } from '../src/ui/BalaoDeEscolha';

/* A pílula da EscolhaNoBalao logo depois de o balão fechar: o Enter abre de novo, por mais rápido que venha; o clique
   do ponteiro que fechou o balão não o reabre. */

let raiz: Root;
let caixa: HTMLElement;
let agora = 1000;
const balao = () => document.querySelector('.escolha-no-balao-lista');
const pilula = () => caixa.querySelector<HTMLButtonElement>('.escolha-no-balao')!;
/** O `detail` separa o clique do ponteiro (1 ou mais) do que o teclado gera com o Enter ou o Espaço (0). */
const clicar = (el: Element, detail: number) => act(() => void el.dispatchEvent(new MouseEvent('click', { bubbles: true, detail })));

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.spyOn(performance, 'now').mockImplementation(() => agora);
  caixa = document.body.appendChild(document.createElement('div'));
  raiz = createRoot(caixa);
  act(() => raiz.render(createElement(EscolhaNoBalao, { rotulo: 'Estilo', valor: 'a', opcoes: [{ id: 'a', nome: 'Clássico' }, { id: 'b', nome: 'Careta' }], escolher: () => {} })));
});
afterEach(() => {
  act(() => raiz.unmount());
  caixa.remove();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const abrirEEscolher = () => {
  agora += 1000;
  clicar(pilula(), 0);
  clicar(balao()!.querySelector('button[data-valor="b"]')!, 0);
  expect(balao()).toBeNull();
};

it.each([0, 100, 1000])('pelo teclado, o balão reabre %i ms depois de fechar', (ms) => {
  abrirEEscolher();
  agora += ms;
  clicar(pilula(), 0);
  expect(balao()).not.toBeNull();
});

it('o clique do ponteiro logo depois de o balão fechar não o reabre; mais tarde, abre', () => {
  abrirEEscolher();
  agora += 100;
  clicar(pilula(), 1);
  expect(balao()).toBeNull();
  agora += 200;
  clicar(pilula(), 1);
  expect(balao()).not.toBeNull();
});
