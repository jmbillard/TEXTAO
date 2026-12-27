import { afterEach, expect, it, vi } from 'vitest';
import { pedir } from '../src/dados/armazenamento';
import { SEM_CONEXAO } from '../src/dados/buscar';

afterEach(() => void vi.unstubAllGlobals());

it.each(['Failed to fetch', 'Load failed', 'NetworkError when attempting to fetch resource.'])('a rede que caiu (%s) é dita em português', async (doNavegador) => {
  const caiu = () => Promise.reject(new TypeError(doNavegador));
  vi.stubGlobal('fetch', caiu);
  await expect(pedir('/api/x')).rejects.toThrow(SEM_CONEXAO);
  // a resposta cortada no meio
  vi.stubGlobal('fetch', async () => ({ ok: true, json: caiu }));
  await expect(pedir('/api/x')).rejects.toThrow(SEM_CONEXAO);
});

it('o cancelado e a recusa do servidor seguem como vieram', async () => {
  const cancelado = new DOMException('cancelado', 'AbortError');
  vi.stubGlobal('fetch', () => Promise.reject(cancelado));
  await expect(pedir('/api/x')).rejects.toBe(cancelado);
  vi.stubGlobal('fetch', async () => Response.json({ erro: 'Falta a arte.' }, { status: 400 }));
  await expect(pedir('/api/x')).rejects.toMatchObject({ message: 'Falta a arte.', status: 400 });
});
