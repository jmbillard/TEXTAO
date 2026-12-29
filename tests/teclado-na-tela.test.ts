// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { alturaDoTeclado, peDaTela, useTecladoNaTela } from '../src/ui/tecladoNaTela';

/* O teclado do celular (#198): a barra de tipos fica acima dele, pela diferença entre a janela e o visualViewport. */
describe('a altura do teclado (#198)', () => {
  it('sem teclado, zero', () => {
    expect(alturaDoTeclado(844, { height: 844, offsetTop: 0 })).toBe(0);
  });
  it('com o teclado aberto, o que ele cobre do pé da janela', () => {
    expect(alturaDoTeclado(844, { height: 508, offsetTop: 0 })).toBe(336);
  });
  it('com a página rolada por baixo do teclado (o iOS), desconta o deslocamento', () => {
    expect(alturaDoTeclado(844, { height: 508, offsetTop: 120 })).toBe(216);
  });
  it('a barra do navegador que some ou volta (menos de 80 px) não é teclado', () => {
    expect(alturaDoTeclado(844, { height: 790, offsetTop: 0 })).toBe(0);
  });
  it('sem o visualViewport (o navegador antigo), zero', () => {
    expect(alturaDoTeclado(844, null)).toBe(0);
  });
});

/* #460: o pé da tela é um só (o menu do "/", a lista da claquete, a folha de baixo do menu): conta o teclado do celular. */
describe('o pé da tela (#460)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    document.body.innerHTML = '';
  });
  const barraEm = (top: number) => {
    const b = document.createElement('div');
    b.className = 'barra-do-polegar';
    b.getBoundingClientRect = () => ({ top, bottom: top + 44, left: 0, right: 390, width: 390, height: 44, x: 0, y: top, toJSON: () => ({}) });
    document.body.append(b);
  };
  it('com o teclado aberto, o pé é o fim do que se vê, e não o da janela', () => {
    vi.stubGlobal('innerHeight', 844);
    vi.stubGlobal('visualViewport', Object.assign(new EventTarget(), { height: 508, offsetTop: 0 }));
    expect(peDaTela()).toBe(508);
  });
  it('a barra do polegar acima do teclado é o pé', () => {
    vi.stubGlobal('innerHeight', 844);
    vi.stubGlobal('visualViewport', Object.assign(new EventTarget(), { height: 508, offsetTop: 0 }));
    barraEm(460);
    expect(peDaTela()).toBe(460);
  });
});

describe('o --teclado da página', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('quem fecha primeiro não apaga o de quem continua aberto', () => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    const ouvir = { addEventListener: () => {}, removeEventListener: () => {} };
    vi.stubGlobal('visualViewport', { height: window.innerHeight - 300, offsetTop: 0, ...ouvir });
    const Usa = () => (useTecladoNaTela(true), null);
    const abrir = () => {
      const raiz = createRoot(document.createElement('div'));
      act(() => raiz.render(createElement(Usa)));
      return () => act(() => raiz.unmount());
    };
    const fecharAEscrita = abrir();
    const fecharAFolha = abrir();
    const pagina = document.documentElement;
    fecharAFolha();
    expect([pagina.style.getPropertyValue('--teclado'), pagina.dataset.teclado]).toEqual(['300px', 'aberto']);
    fecharAEscrita();
    expect([pagina.style.getPropertyValue('--teclado'), pagina.dataset.teclado]).toEqual(['', undefined]);
  });
});
