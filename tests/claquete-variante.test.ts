import { afterEach, describe, expect, it } from 'vitest';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { Claquete, type NaEscrita } from '../src/ui/pecas';

/* As caras da claquete da escrita (#612), pela variante: a `escrita` recolhe e se escreve; a `leitura` (a edição) só
   se lê, mesmo com quem muda por perto; a `etapa` fica sempre aberta e mostra a exibição. Nomes inventados. */

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
globalThis.matchMedia ??= ((q: string) => ({ matches: false, media: q, addEventListener: () => {}, removeEventListener: () => {}, addListener: () => {}, removeListener: () => {} })) as unknown as typeof matchMedia;

let raiz: Root | null = null;
afterEach(() => {
  act(() => raiz?.unmount());
  raiz = null;
  document.body.innerHTML = '';
});

const DADOS = { claquete: 'FESTA(ABRE)26/12', dataExibicao: '2026-12-26', redator: 'Ana Lima', programa: 'Festa na Praça', praca: 'SP', duracaoAlvoSeg: 30 };
const mudar = { mudarRedator: () => {}, mudarClaquete: () => {}, mudarAtracao: () => {}, exibicao: { valor: '26/12', mudar: () => {} } };
const montar = (escrita: NaEscrita) => {
  raiz = createRoot(document.body.appendChild(document.createElement('div')));
  act(() => raiz!.render(createElement(Claquete, { dados: DADOS, escrita })));
  return document.querySelector<HTMLElement>('.claquete')!;
};
const campos = () => [...document.querySelectorAll<HTMLInputElement>('.claquete input')].map((c) => c.getAttribute('aria-label'));
const rotulos = () => [...document.querySelectorAll('.claquete .campo-c > small')].map((s) => s.textContent);

describe('a variante da claquete', () => {
  it('a escrita: recolhe e se escreve, sem a exibição', () => {
    const c = montar({ variante: 'escrita', recolhida: true, alternar: () => {}, duracaoPalpite: false, ...mudar });
    expect(c.dataset.variante).toBe('escrita');
    expect(c.hasAttribute('data-recolhida')).toBe(true);
    expect(campos()).toContain('Claquete');
    expect(rotulos()).not.toContain('Exibição');
  });

  it('a leitura: só se lê, mesmo com o que muda por perto', () => {
    const c = montar({ variante: 'leitura', recolhida: false, alternar: () => {}, duracaoPalpite: false, ...mudar });
    expect(c.dataset.variante).toBe('leitura');
    expect(campos()).toEqual([]);
    expect(rotulos()).not.toContain('Exibição');
  });

  it('a etapa: sempre aberta e com a exibição', () => {
    const c = montar({ variante: 'etapa', recolhida: true, duracaoPalpite: false, ...mudar });
    expect(c.dataset.variante).toBe('etapa');
    expect(c.hasAttribute('data-recolhida')).toBe(false);
    expect(rotulos()).toContain('Exibição');
  });
});
