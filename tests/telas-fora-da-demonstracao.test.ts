// @vitest-environment node
/* As telas sem dado nem função na demonstração (#583): Duplicadas e Padeiros e a Correção de grafia saem do menu; fora da
   demonstração, ficam para quem tem a permissão. */
import { afterEach, describe, expect, it, vi } from 'vitest';

afterEach(() => vi.resetModules());

async function carregar(demo: boolean) {
  vi.resetModules();
  vi.doMock('../src/dados/armazenamento', () => ({ pode: () => true }));
  const { registrarDemonstracao } = await import('../src/dados/demonstracao');
  registrarDemonstracao(demo ? { passou: true, pessoas: [] } : null);
  return import('../src/ui/manutencaoDosCadastros');
}

describe('o menu na demonstração (#583)', () => {
  it('sem a demonstração, quem tem a permissão vê as Duplicadas e Padeiros e a Correção de grafia', async () => {
    const m = await carregar(false);
    expect(m.manutencaoDosCadastros()).toBe(true);
    expect(m.haCorrecaoDeGrafia()).toBe(true);
  });

  it('na demonstração, nenhuma das duas aparece, nem para quem tem tudo', async () => {
    const m = await carregar(true);
    expect(m.manutencaoDosCadastros()).toBe(false);
    expect(m.haCorrecaoDeGrafia()).toBe(false);
  });
});
