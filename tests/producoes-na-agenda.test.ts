import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { lerAgendaDasProducoes, type Andamento } from '../src/dados/armazenamento';
import type { ProducaoNaAgenda } from '../src/ui/fila';
import { useProducoesNaAgenda, type ProducoesNaAgenda } from '../src/ui/useProducoesNaAgenda';

vi.mock('../src/dados/armazenamento', async (original) => {
  const m = await original<typeof import('../src/dados/armazenamento')>();
  return { ...m, armazenamento: { ...m.armazenamento, tipo: 'servidor' }, lerAgendaDasProducoes: vi.fn() };
});
const ler = vi.mocked(lerAgendaDasProducoes);

/* As Produções da Agenda da Fila: cada semana é lida uma vez só, e de novo só quando algo muda no servidor. */

const card = (id: string): ProducaoNaAgenda => ({ roteiro: null, andamento: { status: [], designers: [], card: { id } } as unknown as Andamento });
let raiz: Root;
let agenda: ProducoesNaAgenda;
function Tela({ pronta }: { pronta: boolean }) {
  agenda = useProducoesNaAgenda('exibicao', pronta);
  return null;
}
const montar = (pronta: boolean) => act(async () => raiz.render(createElement(Tela, { pronta })));

beforeEach(() => {
  ler.mockReset().mockResolvedValue({ ha: true, cards: [card('p1')] });
  raiz = createRoot(document.createElement('div'));
});
afterEach(() => act(() => raiz.unmount()));

describe('useProducoesNaAgenda', () => {
  it('ao abrir, um pedido só, mesmo com a lista e a Agenda pedindo a mesma semana', async () => {
    await montar(false);
    await act(async () => agenda.reler());
    await act(async () => agenda.pedir('exibicao', 0));
    expect(ler).not.toHaveBeenCalled();
    await montar(true);
    await act(async () => agenda.pedir('exibicao', 0));
    expect(ler).toHaveBeenCalledTimes(1);
    expect(agenda.ha).toBe(true);
    expect(agenda.cards.map((c) => c.andamento.card!.id)).toEqual(['p1']);
  });

  it('a semana já lida não se pede de novo, até algo mudar no servidor', async () => {
    await montar(true);
    await act(async () => agenda.pedir('exibicao', 1));
    await act(async () => agenda.pedir('exibicao', 0));
    expect(ler).toHaveBeenCalledTimes(2);
    await act(async () => agenda.reler());
    expect(ler).toHaveBeenCalledTimes(3);
    await act(async () => agenda.pedir('exibicao', 1));
    expect(ler).toHaveBeenCalledTimes(4);
  });

  it('a leitura que falhou se pede de novo', async () => {
    ler.mockRejectedValueOnce(new Error('sem rede'));
    await montar(true);
    expect(agenda.ha).toBe(false);
    await act(async () => agenda.pedir('exibicao', 0));
    expect(ler).toHaveBeenCalledTimes(2);
    expect(agenda.ha).toBe(true);
  });
});
