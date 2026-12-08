import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { useBuscaNoLugar } from '../src/ui/ListaDeAchados';

/* A busca no lugar (#182, #510): a mesma na agenda e no banco de filmes e no banco de atrações. Com o termo, a lista
   dos achados fica no lugar; o Esc fora do campo limpa a busca, mas não com um card aberto nem dentro de um campo. */

let raiz: Root;
let busca: ReturnType<typeof useBuscaNoLugar>;
const setBusca = vi.fn();
function Tela({ termo, aberto }: { termo: string; aberto: boolean }) {
  busca = useBuscaNoLugar(termo, setBusca, aberto);
  return null;
}
const montar = (termo: string, aberto = false) => act(() => raiz.render(createElement(Tela, { termo, aberto })));
const esc = (alvo: EventTarget = window) => act(() => void alvo.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })));

beforeEach(() => {
  setBusca.mockClear();
  raiz = createRoot(document.body.appendChild(document.createElement('div')));
});
afterEach(() => act(() => raiz.unmount()));

describe('a busca no lugar', () => {
  it('com o termo, a lista dos achados fica montada; o Esc fora do campo limpa', () => {
    montar('  ');
    expect([busca.ativa, busca.presenca.montado]).toEqual([false, false]);
    esc();
    expect(setBusca).not.toHaveBeenCalled();
    montar('flor');
    expect([busca.ativa, busca.presenca.montado]).toEqual([true, true]);
    esc();
    expect(setBusca).toHaveBeenCalledWith('');
  });

  it('o Esc dentro de um campo ou com o card aberto não limpa', () => {
    const campo = document.body.appendChild(document.createElement('input'));
    montar('flor');
    esc(campo);
    montar('flor', true);
    esc();
    expect(setBusca).not.toHaveBeenCalled();
    campo.remove();
  });
});
