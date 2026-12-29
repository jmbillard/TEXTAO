// @vitest-environment jsdom
/* #653: a troca de tela pulada pela seguinte não deixa erro solto. A transição de mentira rejeita como a do Chromium
   (o `ready` da pulada, com "Transition was skipped"); o vitest falha em qualquer rejeição sem tratamento. */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { trocarComTransicao } from '../src/ui/util';

const doc = () => document as unknown as { startViewTransition?: unknown };

afterEach(() => {
  delete doc().startViewTransition;
});

describe('duas trocas de tela seguidas', () => {
  it('as duas acontecem, e a transição pulada não vira erro solto', async () => {
    let pular: (() => void) | null = null;
    doc().startViewTransition = vi.fn((trocar: () => void) => {
      pular?.();
      const ready = new Promise<void>((_, recusar) => {
        pular = () => recusar(new DOMException('Transition was skipped. New ViewTransition started', 'AbortError'));
      });
      return { ready, finished: Promise.resolve().then(trocar) };
    });
    const soltas: unknown[] = [];
    const ouvir = (e: unknown) => void soltas.push(e);
    process.on('unhandledRejection', ouvir);
    const feitas: string[] = [];
    trocarComTransicao(() => feitas.push('primeira'));
    trocarComTransicao(() => feitas.push('segunda'));
    await new Promise((ok) => setTimeout(ok, 20));
    process.off('unhandledRejection', ouvir);
    expect(feitas).toEqual(['primeira', 'segunda']);
    expect(soltas).toEqual([]);
  });
});
