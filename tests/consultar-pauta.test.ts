// A pergunta do editor da pauta ao servidor: a manutenção do arquivo ("25/10 MNT") vai com a chave dela, e não com a da primeira.
import { afterEach, expect, it, vi } from 'vitest';
import { armazenamento, consultarPauta } from '../src/dados/armazenamento';

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it.each([
  ['Festa 25/10', 'FESTA 25 10'],
  ['Festa 25/10 MNT', 'FESTA 25 10 MANUT'],
  ['Festa 25/10 Manut', 'FESTA 25 10 MANUT'],
])('"%s" pergunta por "%s"', async (claquete, chave) => {
  vi.spyOn(armazenamento, 'tipo', 'get').mockReturnValue('servidor');
  const pedidos: string[] = [];
  vi.stubGlobal('fetch', async (url: string) => (pedidos.push(String(url)), new Response(JSON.stringify({ editor: 'Fulano Silva', claquete: '' }), { headers: { 'content-type': 'application/json' } })));
  expect((await consultarPauta(claquete)).editor).toBe('Fulano Silva');
  expect(pedidos.map((u) => new URL(u, 'http://x').searchParams.get('chave'))).toEqual([chave]);
});
