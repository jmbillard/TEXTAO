import { afterEach, describe, expect, it, vi } from 'vitest';
import { lerDoServidor } from '../src/dados/armazenamento';

/* O servidor dá a vez de preencher a sala vazia à aba que manda `x-aba-do-editor` (#183, c27044da). Só a leitura de
   quem abre a folha manda o cabeçalho: a leitura da etapa, da Biblioteca ou do Comparar reservaria a vez por 20 s sem
   preencher a sala, e quem abrisse a folha nesse tempo ficaria em "chegando" (#618). */

const cabecalhos = () => {
  const fetchFalso = vi.fn(async () => new Response(JSON.stringify({ id: 'r1' }), { status: 200, headers: { 'content-type': 'application/json' } }));
  vi.stubGlobal('fetch', fetchFalso);
  return fetchFalso;
};

describe('a aba do editor na leitura do roteiro', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('a leitura comum não manda o cabeçalho da aba', async () => {
    const f = cabecalhos();
    await lerDoServidor('r1');
    const h = (f.mock.calls[0] as unknown as [string, RequestInit])[1].headers as Record<string, string>;
    expect(h).not.toHaveProperty('x-aba-do-editor');
  });

  it('quem abre a folha manda o cabeçalho', async () => {
    const f = cabecalhos();
    await lerDoServidor('r1', true);
    const h = (f.mock.calls[0] as unknown as [string, RequestInit])[1].headers as Record<string, string>;
    expect(typeof h['x-aba-do-editor']).toBe('string');
    expect(h['x-aba-do-editor']).not.toBe('');
  });
});
