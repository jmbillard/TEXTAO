import { afterEach, expect, it, vi } from 'vitest';
import { lerORascunhoDoPedido } from '../src/dados/armazenamento';

afterEach(() => void vi.unstubAllGlobals());

it('a resposta do pedido sem as atrações e sem as praças lê como vazia, e a tela do + pedido não cai', async () => {
  vi.stubGlobal('fetch', async () => Response.json({}));
  await expect(lerORascunhoDoPedido()).resolves.toEqual({ atracoes: [], pracas: [], praca: '', rascunho: null });
});
