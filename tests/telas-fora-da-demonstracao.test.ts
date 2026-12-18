/* As telas sem dado nem função na demonstração (#583): a Correção de grafia sai do menu; fora da demonstração, fica
   para quem tem a permissão, com o servidor (ela só pede a ele). O servidor é de mentira. */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { TODAS } from '../src/modelo/papeis';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});

/** O armazenamento recém-carregado; com `eu`, ligado a um servidor de mentira que responde o `/api/eu` com ele. */
async function carregar(eu?: object) {
  vi.resetModules();
  const armazenamento = await import('../src/dados/armazenamento');
  if (!eu) return armazenamento;
  vi.stubGlobal(
    'fetch',
    vi.fn(async (caminho: string) => new Response(JSON.stringify(caminho === '/api/eu' ? eu : caminho.startsWith('/api/cores') ? [] : {}), { headers: { 'content-type': 'application/json' } })),
  );
  await armazenamento.conectar(null);
  return armazenamento;
}
const CHEFE = { email: 'chefe@exemplo.com', nome: 'Chefe', papel: { id: 'admin', nome: 'Administrador' }, permissoes: [...TODAS], minhasPracas: null, areas: ['designer'], area: 'designer' };

describe('a Correção de grafia (#114, #583)', () => {
  it('com o servidor, fora da demonstração, quem tem a manutenção vê a Correção de grafia', async () => {
    expect((await carregar(CHEFE)).haCorrecaoDeGrafia()).toBe(true);
  });

  it('sem o servidor, ela não aparece: a página só pede a ele', async () => {
    expect((await carregar()).haCorrecaoDeGrafia()).toBe(false);
  });

  it('na demonstração, ela não aparece, nem para quem tem tudo', async () => {
    const a = await carregar({ ...CHEFE, demo: { passou: true, pessoas: [] } });
    expect([a.armazenamento.tipo, a.pode('manutencao'), a.haCorrecaoDeGrafia()]).toEqual(['servidor', true, false]);
  });
});
