import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it, vi } from 'vitest';
import type { CardDaProducao } from '../src/modelo/producoesPorPraca';
import { EscolhaDaProducao } from '../src/ui/EscolhaDaProducao';

/* A escolha de uma Produção (o "Juntar a outro card" e o "Juntar a uma Produção" do + pedido) usa o card leve do quadro,
   com a etapa à vista. Nomes inventados. */

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const card = (id: string, over: Partial<CardDaProducao> = {}): CardDaProducao => ({
  id, claquete: `FESTA FICT ${id}`, atracao: 'Festa Fictícia', praca: 'SP', etapa: 'entrada', marcador: '', designers: [], artes: { aProduzir: 2, entregues: 0, lista: [{ nome: 'HOJE', feita: false }, { nome: 'SELO', feita: false }] }, alta: false, prazo: null, semCard: false, entregaEm: null, ...over,
});

describe('a escolha de uma Produção', () => {
  it('mostra o card leve com a etapa escrita e diz qual foi escolhido', () => {
    const caixa = document.createElement('div');
    document.body.append(caixa);
    const raiz = createRoot(caixa);
    const escolher = vi.fn();
    const cards = [card('p1'), card('p2', { etapa: 'entregue', designers: ['Dora Lima'] })];
    act(() => raiz.render(createElement(EscolhaDaProducao, { cards, escolhida: 'p2', escolher, hoje: '2026-12-28', rotulo: 'Os cards' })));
    const opcoes = [...caixa.querySelectorAll<HTMLElement>('[role="radiogroup"] [role="radio"]')];
    expect(opcoes.map((o) => [o.classList.contains('leve'), o.querySelector('.prod-status')?.textContent, o.querySelectorAll('.prod-status .bolinha-estado').length, o.getAttribute('aria-checked')])).toEqual([
      [true, 'Entrada', 1, 'false'],
      [true, 'Entregue', 1, 'true'],
    ]);
    // o clique na barra das artes também escolhe
    act(() => opcoes[0].querySelector<HTMLElement>('.barra-das-artes')!.click());
    expect(escolher).toHaveBeenCalledWith(cards[0]);
    act(() => raiz.unmount());
    caixa.remove();
  });
});
