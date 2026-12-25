import { act, createElement, useRef, useState, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { useFecharFora } from '../src/ui/BalaoDeEscolha';

/* O Esc fecha só o balão de cima, um por tecla, também quando a tela de baixo redesenha com os balões abertos (a
   releitura ao vivo) e cada um recebe um `fechar` novo. */

let raiz: Root;
let caixa: HTMLElement;

/** Um balão com os outros dentro dele. O de dentro some na hora, como no navegador, antes de a tecla chegar à escuta
    seguinte. */
function Balao({ outros, fechar }: { outros: number; fechar: () => void }): ReactNode {
  const el = useRef<HTMLDivElement>(null);
  const [comOutro, setComOutro] = useState(true);
  useFecharFora(el, true, fechar);
  return createElement('div', { ref: el, className: 'cfg-escolher' }, outros > 0 && comOutro ? createElement(Balao, { outros: outros - 1, fechar: () => flushSync(() => setComOutro(false)) }) : null);
}
const desenhar = (n: number) => act(() => raiz.render(n ? createElement(Balao, { outros: n - 1, fechar: () => flushSync(() => raiz.render(null)) }) : null));

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  caixa = document.body.appendChild(document.createElement('div'));
  raiz = createRoot(caixa);
});
afterEach(() => {
  act(() => raiz.unmount());
  caixa.remove();
  vi.unstubAllGlobals();
});

it.each([2, 3])('com %i balões empilhados, cada Esc fecha um', (n) => {
  for (let abertos = 1; abertos <= n; abertos++) desenhar(abertos);
  desenhar(n);
  for (let restam = n - 1; restam >= 0; restam--) {
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(caixa.querySelectorAll('.cfg-escolher').length).toBe(restam);
  }
});
