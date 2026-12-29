// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EscolhaNoBalao } from '../src/ui/BalaoDeEscolha';
import { BolinhasQueAbrem } from '../src/ui/BolinhasDaArte';
import { Filmes } from '../src/ui/Filmes';

/* O botão que abre um balão, logo depois de ele fechar (a pílula da EscolhaNoBalao, a bolinha do designer e o lápis do
   filme na prévia): o Enter abre de novo, por mais rápido que venha; o clique do ponteiro que fechou não o reabre. */

const FILME = { titulo: 'O Farol', ano: 2020, sessao: 'Cinema da Madrugada', data: '06/01', inedito: false, poster: null };
vi.mock('../src/dados/armazenamento', async (original) => ({
  ...(await original<typeof import('../src/dados/armazenamento')>()),
  pode: () => true,
  abrirPrevia: () =>
    Promise.resolve({ id: 'previa-1', nome: 'PREVIA.pdf', por: 'Ana', criada: '2026-12-01T12:00:00Z', paginas: [{ numero: 1, util: 1, estado: 'lida', erro: '', filmes: [FILME], sessoes: [], posteres: [], vagas: [], tamanho: null }] }),
  avisarNaPrevia: () => Promise.resolve({ pessoas: [] }),
  imagemDaPagina: () => '',
}));

let raiz: Root;
let caixa: HTMLElement;
let agora = 1000;
/** O `detail` separa o clique do ponteiro (1 ou mais) do que o teclado gera com o Enter ou o Espaço (0). */
const clicar = (el: Element, detail: number) => act(() => void el.dispatchEvent(new MouseEvent('click', { bubbles: true, detail })));
/** O Enter num botão, como no navegador: a tecla gera o clique, a não ser que alguém a segure (o jsdom não gera). */
const enter = (el: Element, repeat = false) => {
  const tecla = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true, repeat });
  act(() => void el.dispatchEvent(tecla));
  if (!tecla.defaultPrevented) clicar(el, 0);
};
const esc = () => act(() => void window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })));

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.spyOn(performance, 'now').mockImplementation(() => agora);
  caixa = document.body.appendChild(document.createElement('div'));
  raiz = createRoot(caixa);
});
afterEach(() => {
  act(() => raiz.unmount());
  caixa.remove();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

/** Os casos de um botão: `abrirEFechar` deixa o balão recém-fechado. */
function reabre(botao: () => Element, balao: () => Element | null, abrirEFechar: () => void) {
  it.each([0, 100, 1000])('pelo teclado, o balão reabre %i ms depois de fechar', (ms) => {
    abrirEFechar();
    agora += ms;
    clicar(botao(), 0);
    expect(balao()).not.toBeNull();
  });

  it('o clique do ponteiro logo depois de o balão fechar não o reabre; mais tarde, abre', () => {
    abrirEFechar();
    agora += 100;
    clicar(botao(), 1);
    expect(balao()).toBeNull();
    agora += 300;
    clicar(botao(), 1);
    expect(balao()).not.toBeNull();
  });
}

/** Abre pelo teclado e fecha com o Esc. */
const comEsc = (botao: () => Element, balao: () => Element | null) => () => {
  agora += 1000;
  clicar(botao(), 0);
  esc();
  expect(balao()).toBeNull();
};

describe('a pílula da EscolhaNoBalao', () => {
  const pilula = () => caixa.querySelector('.escolha-no-balao')!;
  const balao = () => document.querySelector('.escolha-no-balao-lista');
  const opcoes = [{ id: 'a', nome: 'Clássico' }, { id: 'b', nome: 'Careta' }];
  const escolher = vi.fn();
  beforeEach(() => {
    escolher.mockClear();
    act(() => raiz.render(createElement(EscolhaNoBalao, { rotulo: 'Estilo', valor: 'a', opcoes, escolher })));
  });
  reabre(pilula, balao, () => {
    agora += 1000;
    clicar(pilula(), 0);
    clicar(balao()!.querySelector('button[data-valor="b"]')!, 0);
    expect(balao()).toBeNull();
  });

  it('o Enter segurado numa opção não reabre o balão', () => {
    enter(pilula());
    enter(balao()!.querySelector('button[data-valor="b"]')!);
    for (let i = 0; i < 3; i++) enter(pilula(), true);
    expect(balao()).toBeNull();
  });

  it('o Enter segurado na pílula abre uma vez e não escolhe', () => {
    enter(pilula());
    for (let i = 0; i < 3; i++) enter(balao()!.querySelector('button[data-valor="b"]')!, true);
    expect(balao()).not.toBeNull();
    expect(escolher).not.toHaveBeenCalled();
  });

  it('na pílula fixa, o Enter segurado faz a ação uma vez só', () => {
    act(() => raiz.render(createElement(EscolhaNoBalao, { rotulo: 'Mover para…', valor: '', fixo: true, opcoes, escolher })));
    enter(pilula());
    enter(balao()!.querySelector('button[data-valor="b"]')!);
    for (let i = 0; i < 3; i++) {
      enter(pilula(), true);
      const opcao = balao()?.querySelector('button[data-valor="b"]');
      if (opcao) enter(opcao, true);
    }
    expect(escolher).toHaveBeenCalledTimes(1);
  });
});

describe('a bolinha do designer', () => {
  const bolinha = () => caixa.querySelector('.pa-bolinha-que-abre')!;
  const balao = () => document.querySelector('.cu-balao-pessoa');
  beforeEach(() => act(() => raiz.render(createElement(BolinhasQueAbrem, { designers: ['Ana Ficticia'] }))));
  reabre(bolinha, balao, comEsc(bolinha, balao));

  it('o Enter segurado abre uma vez, e depois do Esc não reabre', () => {
    enter(bolinha());
    for (let i = 0; i < 3; i++) enter(bolinha(), true);
    expect(balao()).not.toBeNull();
    esc();
    for (let i = 0; i < 3; i++) enter(bolinha(), true);
    expect(balao()).toBeNull();
  });
});

describe('o lápis do filme na prévia', () => {
  const lapis = () => caixa.querySelector('.cf-corrigir')!;
  const balao = () => document.querySelector('.balao-da-ficha');
  beforeEach(async () => {
    vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
    vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
    await act(async () => raiz.render(createElement(Filmes, { aberta: 'previa-1', abrir: () => {}, voltar: () => {}, avisar: () => {} })));
    await vi.waitFor(() => expect(lapis()).not.toBeNull());
  });
  reabre(lapis, balao, comEsc(lapis, balao));

  it('com o foco no título, o Esc desfaz o que se escreveu e, sem nada a desfazer, fecha a ficha', () => {
    agora += 1000;
    clicar(lapis(), 0);
    const titulo = balao()!.querySelector('input')!;
    const escNoCampo = () => act(() => void titulo.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })));
    act(() => {
      titulo.focus();
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(titulo, 'O FAROL NOVO');
      titulo.dispatchEvent(new Event('input', { bubbles: true }));
    });
    escNoCampo();
    expect(balao()).not.toBeNull();
    expect(titulo.value).toBe('O Farol');
    escNoCampo();
    expect(balao()).toBeNull();
  });
});
