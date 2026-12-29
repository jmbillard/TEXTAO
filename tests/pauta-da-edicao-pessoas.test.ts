import { afterEach, describe, expect, it, vi } from 'vitest';
import { juntarPessoas, lerPautaDaEdicao } from '../src/dados/armazenamento';

/* As Produções da edição leem mais de uma semana da pauta, e cada resposta traz só as pessoas dela. Tudo fictício. */

const ANA = { nome: 'Ana Paula', email: 'ana@empresa.com', papel: 'Editor' };
const RUI = { nome: 'Rui Campos', email: 'rui@empresa.com', papel: '' };

afterEach(() => vi.unstubAllGlobals());

describe('as pessoas de várias respostas', () => {
  it('a pauta da edição junta as pessoas de todas as semanas, sem repetir', async () => {
    vi.stubGlobal('fetch', async (u: string) => Response.json({ linhas: [], escala: [], pessoas: String(u).includes('2026-12-14') ? [ANA] : [ANA, RUI] }));
    expect((await lerPautaDaEdicao(['2026-12-14', '2026-12-21'])).pessoas).toEqual([ANA, RUI]);
  });

  it('a resposta sem pessoas não atrapalha', () => {
    expect(juntarPessoas([ANA], undefined, [RUI, ANA])).toEqual([ANA, RUI]);
  });
});
