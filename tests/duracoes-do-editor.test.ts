import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { msDoToken } from '../src/ui/msDoToken';
import { VeuDaTroca } from '../src/ui/VeuDaTroca';
import { EtapaDaClaquete } from '../src/ui/EtapaDaClaquete';

/* As durações do editor de roteiro (#610): o movimento anda nos tokens (`--rapido`, `--medio`, `--dobra`, `--aceso`), no
   CSS e no que o código espera de uma animação. Aqui, o que o código espera muda junto com o token; a duração solta no
   CSS e no código fica com a checagem das regras de UI (`tests/regras-de-ui.test.ts`, #619). */

let raiz: Root;
const animateDoJsdom = HTMLElement.prototype.animate;
beforeEach(() => {
  raiz = createRoot(document.body.appendChild(document.createElement('div')));
});
afterEach(() => {
  act(() => raiz.unmount());
  document.body.innerHTML = '';
  document.documentElement.removeAttribute('style');
  vi.useRealTimers();
  HTMLElement.prototype.animate = animateDoJsdom;
});
const token = (nome: string, valor: string) => document.documentElement.style.setProperty(nome, valor);

describe('a duração de um token', () => {
  it('lê em segundos ou em milissegundos', () => {
    token('--dobra', '0.36s');
    token('--medio', '200ms');
    expect(msDoToken('--dobra')).toBe(360);
    expect(msDoToken('--medio')).toBe(200);
  });
});

describe('o que o editor espera anda nos tokens (#610)', () => {
  it('o véu da troca cobre a cópia da etapa no --rapido e sai no --dobra', () => {
    vi.useFakeTimers();
    token('--rapido', '0.3s');
    token('--dobra', '0.5s');
    const etapa = document.createElement('div');
    const fim = vi.fn();
    act(() => raiz.render(createElement(VeuDaTroca, { etapa, fim })));
    const veu = document.querySelector('.etapa-veu')!;
    act(() => void vi.advanceTimersByTime(299));
    expect(veu.contains(etapa)).toBe(true);
    act(() => void vi.advanceTimersByTime(1));
    expect(veu.contains(etapa)).toBe(false);
    // o véu espera a folha se arrumar (900 ms) e sai no --dobra
    act(() => void vi.advanceTimersByTime(900 + 499));
    expect(veu.hasAttribute('data-saindo')).toBe(true);
    expect(fim).not.toHaveBeenCalled();
    act(() => void vi.advanceTimersByTime(1));
    expect(fim).toHaveBeenCalledOnce();
  });

  it('a cápsula da claquete voa até o campo no --dobra', () => {
    vi.useFakeTimers();
    token('--dobra', '0.5s');
    const animate = vi.fn(() => ({ onfinish: null, oncancel: null }) as unknown as Animation);
    HTMLElement.prototype.animate = animate;
    const vocabulario = { atracoes: [{ nome: 'Fantástico', chaves: ['fant'] }], redatores: [], pracas: [] };
    act(() => raiz.render(createElement(EtapaDaClaquete, { vocabulario, seguir: vi.fn(), rotuloDoSeguir: 'Seguir' })));
    const campo = document.querySelector<HTMLTextAreaElement>('.etapa-linha-campo')!;
    act(() => {
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(campo, 'fant ');
      campo.dispatchEvent(new Event('input', { bubbles: true }));
    });
    act(() => void vi.runOnlyPendingTimers());
    expect(animate).toHaveBeenCalled();
    expect(animate.mock.calls[0]).toEqual([expect.any(Array), expect.objectContaining({ duration: 500 })]);
  });
});
