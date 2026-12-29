import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AprovacaoDoRoteiro } from '../src/modelo/aprovacao';

/* #645: o passo da aprovação cuja resposta se perdeu: a tela pergunta ao servidor antes de dizer se valeu. */

const dados = vi.hoisted(() => ({ agirNaAprovacao: vi.fn(), lerAprovacao: vi.fn() }));
vi.mock('../src/dados/armazenamento', async (original) => ({ ...(await original<typeof import('../src/dados/armazenamento')>()), ...dados }));
const { useAprovacao } = await import('../src/ui/AprovacaoDoRoteiro');

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let raiz: Root;
let hook: ReturnType<typeof useAprovacao>;
const avisar = vi.fn();
function Tela() {
  hook = useAprovacao('roteiro1', { aprovacao: null, podeAprovar: false }, false, avisar);
  return null;
}
const estado = (e: AprovacaoDoRoteiro['estado'] | null) => ({ aprovacao: e && ({ estado: e } as AprovacaoDoRoteiro), podeAprovar: false });
const semRede = () => new Error('Sem conexão.');
const passar = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

beforeEach(() => {
  vi.useFakeTimers();
  vi.clearAllMocks();
  dados.agirNaAprovacao.mockRejectedValue(semRede());
  raiz = createRoot(document.body.appendChild(document.createElement('div')));
  act(() => raiz.render(createElement(Tela)));
});
afterEach(() => {
  act(() => raiz.unmount());
  vi.useRealTimers();
});

describe('a resposta do passo da aprovação que se perde (#645)', () => {
  it.each([
    ['mandar', 'em-aprovacao'],
    ['reprovar', 'para-corrigir'],
  ] as const)('o %s que valeu segue como feito', async (acao, depois) => {
    dados.lerAprovacao.mockResolvedValue(estado(depois));
    const feito = hook.agir(acao);
    await passar(1000);
    expect(await feito).toBe(true);
    expect(hook.aprovacao?.estado).toBe(depois);
    expect(hook.erro).toBe('');
  });

  it('o que não chegou diz que não foi', async () => {
    dados.lerAprovacao.mockResolvedValue(estado(null));
    const feito = hook.agir('mandar');
    await passar(2000);
    expect(await feito).toBe(false);
    expect(avisar).toHaveBeenCalledExactlyOnceWith(expect.stringMatching(/Tente de novo/));
  });

  it('sem conseguir saber, diz que não sabe, e segue quando a internet volta', async () => {
    dados.lerAprovacao.mockRejectedValue(semRede());
    const feito = hook.agir('mandar');
    await passar(8000);
    expect(avisar).toHaveBeenCalledExactlyOnceWith(expect.stringMatching(/ainda não sei/));
    dados.lerAprovacao.mockResolvedValue(estado('em-aprovacao'));
    await passar(1000);
    expect(await feito).toBe('tarde');
  });
});
