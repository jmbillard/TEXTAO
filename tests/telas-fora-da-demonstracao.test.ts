// @vitest-environment node
/* As telas sem dado nem função na demonstração (#583): a Correção de grafia sai do menu; fora da demonstração, fica
   para quem tem a permissão. */
import { afterEach, describe, expect, it, vi } from 'vitest';

afterEach(() => vi.resetModules());

async function carregar(demo: boolean) {
  vi.resetModules();
  // fora do servidor, o armazenamento deixa tudo: quem tem a permissão
  const { registrarDemonstracao } = await import('../src/dados/demonstracao');
  registrarDemonstracao(demo ? { passou: true, pessoas: [] } : null);
  return import('../src/dados/armazenamento');
}

describe('o menu na demonstração (#583)', () => {
  it('sem a demonstração, quem tem a permissão vê a Correção de grafia', async () => {
    expect((await carregar(false)).haCorrecaoDeGrafia()).toBe(true);
  });

  it('na demonstração, ela não aparece, nem para quem tem tudo', async () => {
    expect((await carregar(true)).haCorrecaoDeGrafia()).toBe(false);
  });
});
