/* O canto da folha do roteiro (#279): os dois seletores com os nomes novos, Coluna | Página (a folha) e
   Marcações | Original (a vista). Os ids (unica, a4, texto) não mudam: são os das preferências gravadas. */
import { createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { SeletorDaFolha } from '../src/ui/FolhasA4';
import { SeletorDoOriginal } from '../src/ui/VisorOriginal';
import { dicaDe } from '../src/ui/Dica';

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

const opcoes = () =>
  [...caixa.querySelectorAll('[role="radio"]')].map((b) => ({
    id: (b as HTMLElement).dataset.folha ?? (b as HTMLElement).dataset.vista,
    nome: b.getAttribute('aria-label'),
    escolhida: b.getAttribute('aria-checked') === 'true',
    title: dicaDe(b),
  }));

describe('o canto da folha (#279)', () => {
  it('a folha: Coluna | Página, com os ids de sempre', () => {
    act(() => raiz.render(createElement(SeletorDaFolha, { folha: 'unica', mudar: () => {} })));
    expect(opcoes().map((o) => [o.id, o.nome, o.escolhida])).toEqual([
      ['unica', 'Coluna', true],
      ['a4', 'Página', false],
    ]);
    expect(caixa.querySelector('.folha-do-texto')).not.toBeNull();
    expect(opcoes().every((o) => o.title && !/Folha única|Páginas A4/.test(o.title))).toBe(true);
  });

  it('a vista: Marcações | Original, com os ids de sempre', () => {
    act(() => raiz.render(createElement(SeletorDoOriginal, { vista: 'texto', mudar: () => {}, nome: 'x.docx' })));
    expect(opcoes().map((o) => [o.id, o.nome, o.escolhida])).toEqual([
      ['texto', 'Marcações', true],
      ['original', 'Original', false],
    ]);
  });

  it('a escolha volta pelo id', () => {
    const escolhas: string[] = [];
    act(() => raiz.render(createElement(SeletorDaFolha, { folha: 'unica', mudar: (f: string) => escolhas.push(f) })));
    act(() => (caixa.querySelector('[data-folha="a4"]') as HTMLButtonElement).click());
    expect(escolhas).toEqual(['a4']);
  });
});
