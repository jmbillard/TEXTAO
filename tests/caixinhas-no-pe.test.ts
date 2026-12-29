import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it } from 'vitest';
import { CaixinhaDoDesfazer } from '../src/ui/desfazer';

/* #645: a caixinha da tela e a do App (o Enviar que veio da tela de antes) à vista ao mesmo tempo não se cobrem, e o
   aviso solto fica acima das duas. O lugar acima da barra do pé é do CSS: quem confere é o e2e:proximo. */

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const altura = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetHeight')!;
const raiz = createRoot(document.body.appendChild(document.createElement('div')));
afterEach(() => {
  act(() => raiz.render(null));
  Object.defineProperty(HTMLElement.prototype, 'offsetHeight', altura);
});

const nada = () => {};
const caixinha = (id: string) => ({ id, texto: id, desfazer: nada, fechar: nada });
const sobe = (nome: string) => [...document.querySelectorAll<HTMLElement>('body > .desfazer')].find((el) => el.textContent?.includes(nome))!.style.getPropertyValue('--sobe-das-outras');
const total = () => document.documentElement.style.getPropertyValue('--sobe-do-desfazer');

describe('duas caixinhas no pé da tela', () => {
  it('a que chega fica em cima da que estava, e desce quando a de baixo sai', () => {
    Object.defineProperty(HTMLElement.prototype, 'offsetHeight', { configurable: true, get: () => 50 });
    const pintar = (...nomes: string[]) => act(() => raiz.render(nomes.map((n) => createElement(CaixinhaDoDesfazer, { key: n, caixinha: caixinha(n) }))));
    pintar('uma');
    expect(total()).toBe('60px');
    pintar('uma', 'outra');
    expect([sobe('uma'), sobe('outra'), total()]).toEqual(['0px', '60px', '120px']);
    pintar('outra');
    expect([sobe('outra'), total()]).toEqual(['0px', '60px']);
    pintar();
    expect(total()).toBe('');
  });
});
