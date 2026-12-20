import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';

vi.mock('../src/dados/comentarios', () => ({ lerComentarios: vi.fn(() => Promise.reject(new Error('sem rede'))), ouvirComentarios: vi.fn(() => () => {}) }));
import { usePinos } from '../src/ui/folha/PecasDaFolha';

/* Os comentários presos na folha (#610): quando o servidor não responde, a pessoa sabe (antes, o erro sumia calado e a
   folha ficava sem os pinos, como se não houvesse nenhum). */

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let raiz: Root | null = null;
afterEach(() => {
  act(() => raiz?.unmount());
  raiz = null;
});

describe('os pinos da folha sem o servidor', () => {
  it('avisa que não deu para ler', async () => {
    const avisar = vi.fn();
    function Pinos() {
      usePinos('r1', avisar);
      return null;
    }
    raiz = createRoot(document.body.appendChild(document.createElement('div')));
    await act(async () => raiz!.render(createElement(Pinos)));
    expect(avisar).toHaveBeenCalledWith(expect.stringMatching(/comentários/));
  });
});
