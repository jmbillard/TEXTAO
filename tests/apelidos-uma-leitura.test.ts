import { describe, expect, it, vi } from 'vitest';
import { act, createElement, Fragment } from 'react';
import { createRoot } from 'react-dom/client';

/* Os apelidos (#120) são lidos do servidor quando uma tela que os mostra abre. Na tela de produções, cada card assina os
   apelidos: com 600 cards, cada um pedia a sua leitura (a leitura de antes ainda não tinha voltado), e cada resposta
   redesenhava todos os cards. A tela ficava presa por quase um minuto. Os que abrem juntos esperam a mesma leitura. */

const lerApelidos = vi.fn(() => new Promise<never[]>((ok) => setTimeout(() => ok([]), 10)));
vi.mock('../src/dados/armazenamento', () => ({ lerApelidos, gravarApelido: vi.fn() }));

describe('os apelidos com muitos cards na tela', () => {
  it('os 600 cards que abrem juntos fazem uma leitura só, e cada card é desenhado de novo uma vez', async () => {
    const { useApelidos } = await import('../src/dados/apelidos');
    let desenhos = 0;
    function Card() {
      useApelidos();
      desenhos++;
      return null;
    }
    const raiz = createRoot(document.body.appendChild(document.createElement('div')));
    await act(async () => raiz.render(createElement(Fragment, null, ...Array.from({ length: 600 }, (_, i) => createElement(Card, { key: i })))));
    expect(desenhos).toBe(600);
    await act(() => new Promise((ok) => setTimeout(ok, 50)));
    expect(lerApelidos).toHaveBeenCalledTimes(1);
    expect(desenhos).toBe(1200);
    act(() => raiz.unmount());
  });
});
