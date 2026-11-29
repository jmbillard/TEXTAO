/* O teclado no card aberto (#266, WCAG 2.1.2 e o aria-modal): o Tab fica preso dentro dele, sem ir para a página de
   trás. Do último, o Tab volta ao primeiro; do primeiro (ou do próprio painel), o Shift+Tab vai ao último; com o foco
   perdido na página de trás, o Tab volta para o card. No meio, o navegador anda sozinho. */
import { createElement, act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { CardAberto } from '../src/ui/CardAberto';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let caixa: HTMLDivElement;
let raiz: Root;
let atras: HTMLButtonElement;
beforeEach(() => {
  atras = document.createElement('button');
  atras.textContent = 'na página de trás';
  document.body.append(atras);
  caixa = document.createElement('div');
  document.body.append(caixa);
  raiz = createRoot(caixa);
});
afterEach(() => {
  act(() => raiz.unmount());
  caixa.remove();
  atras.remove();
});

function abrir() {
  act(() =>
    raiz.render(
      createElement(CardAberto, {
        origem: null,
        titulo: 't',
        fechar: () => {},
        children: [
          createElement('h2', { id: 't', key: 't' }, 'Card'),
          createElement('button', { id: 'primeiro', key: 'p' }, 'primeiro'),
          createElement('button', { id: 'desligado', key: 'd', disabled: true }, 'desligado'),
          createElement('input', { id: 'meio', key: 'm' }),
          createElement('button', { id: 'ultimo', key: 'u' }, 'último'),
        ],
      }),
    ),
  );
}
const tab = (shiftKey = false) => {
  const e = new KeyboardEvent('keydown', { key: 'Tab', shiftKey, bubbles: true, cancelable: true });
  (document.activeElement ?? document.body).dispatchEvent(e);
  return e;
};
const foco = () => document.activeElement?.id || document.activeElement?.className;

describe('o Tab preso no card aberto (#266)', () => {
  it('do último, o Tab volta ao primeiro', () => {
    abrir();
    document.getElementById('ultimo')!.focus();
    expect(tab().defaultPrevented).toBe(true);
    expect(foco()).toBe('primeiro');
  });

  it('do primeiro e do próprio painel, o Shift+Tab vai ao último', () => {
    abrir();
    expect(foco()).toBe('card-aberto');
    expect(tab(true).defaultPrevented).toBe(true);
    expect(foco()).toBe('ultimo');
    document.getElementById('primeiro')!.focus();
    tab(true);
    expect(foco()).toBe('ultimo');
  });

  it('no meio, o navegador anda sozinho (o desligado não conta)', () => {
    abrir();
    document.getElementById('meio')!.focus();
    expect(tab().defaultPrevented).toBe(false);
    expect(tab(true).defaultPrevented).toBe(false);
  });

  it('com o foco na página de trás, o Tab volta para o card', () => {
    abrir();
    atras.focus();
    tab();
    expect(foco()).toBe('primeiro');
  });
});
