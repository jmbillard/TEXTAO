/* A linha do tempo que sobe do pé do card (#465, a `CaixaQueSobe`): abre e fecha no mesmo controle, fecha no clique
   fora e no Esc, em camadas (o primeiro Esc fecha a caixa e devolve o foco ao controle; o card só fecha no segundo).
   Fechada, fica montada e `inert` (a saída anima). */
import { createElement, act, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CardAberto } from '../src/ui/CardAberto';
import { CaixaQueSobe } from '../src/ui/CaixaQueSobe';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let caixa: HTMLDivElement;
let raiz: Root;
let fecharOCard: ReturnType<typeof vi.fn<() => void>>;
beforeEach(() => {
  caixa = document.createElement('div');
  document.body.append(caixa);
  raiz = createRoot(caixa);
  fecharOCard = vi.fn<() => void>();
});
afterEach(() => {
  act(() => raiz.unmount());
  caixa.remove();
});

function Card() {
  const [aberta, setAberta] = useState(false);
  return createElement(CardAberto, {
    origem: null,
    titulo: 't',
    fechar: fecharOCard,
    children: [
      createElement('h2', { id: 't', key: 't' }, 'Card'),
      createElement('button', { id: 'no-corpo', key: 'c' }, 'no corpo'),
      createElement(CaixaQueSobe, { key: 'x', aberta, fechar: () => setAberta(false), controle: 'controle', children: createElement('button', { id: 'dentro' }, 'dentro') }),
      createElement('button', { id: 'controle', key: 'p', 'aria-expanded': aberta, onClick: () => setAberta((a) => !a) }, 'Linha do tempo'),
    ],
  });
}

const abrir = () => act(() => raiz.render(createElement(Card)));
const el = (id: string) => document.getElementById(id)!;
const sobe = () => document.querySelector('.caixa-que-sobe')!;
const aberta = () => sobe().classList.contains('aberta');
/** O clique como o navegador faz: o pointerdown (que fecha o que está fora) e o click. */
const clicar = (alvo: HTMLElement) =>
  act(() => {
    alvo.dispatchEvent(new Event('pointerdown', { bubbles: true, cancelable: true }));
    alvo.click();
  });
const esc = () =>
  act(() => {
    (document.activeElement ?? document.body).dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
  });

describe('a caixa que sobe do pé (#465)', () => {
  it('fechada, fica montada e inerte; o controle abre e o mesmo controle fecha', () => {
    abrir();
    expect(aberta()).toBe(false);
    expect(sobe().hasAttribute('inert')).toBe(true);
    expect(sobe().getAttribute('aria-hidden')).toBe('true');
    clicar(el('controle'));
    expect(aberta()).toBe(true);
    expect(sobe().hasAttribute('inert')).toBe(false);
    clicar(el('controle'));
    expect(aberta()).toBe(false);
  });

  it('o clique dentro não fecha; o clique fora fecha', () => {
    abrir();
    clicar(el('controle'));
    clicar(el('dentro'));
    expect(aberta()).toBe(true);
    clicar(el('no-corpo'));
    expect(aberta()).toBe(false);
    expect(fecharOCard).not.toHaveBeenCalled();
  });

  it('o Esc em camadas: o primeiro fecha a caixa (o foco volta ao controle), o segundo fecha o card', async () => {
    abrir();
    clicar(el('controle'));
    el('dentro').focus();
    esc();
    expect(aberta()).toBe(false);
    expect(document.activeElement?.id).toBe('controle');
    expect(fecharOCard).not.toHaveBeenCalled();
    esc();
    await act(async () => {
      await new Promise((r) => setTimeout(r, 0));
    });
    expect(fecharOCard).toHaveBeenCalledTimes(1);
  });
});
