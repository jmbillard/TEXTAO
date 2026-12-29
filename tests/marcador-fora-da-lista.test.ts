import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it } from 'vitest';
import { CardDaTela } from '../src/ui/Producoes';
import type { CardDaProducao } from '../src/modelo/producoesPorPraca';

/* #395: o marcador (o status lido do Trello) sai também do item do Hoje, como saiu do card aberto
   (#391): o status vai nas etiquetas, e o card sem a lista delas não mostra o marcador à parte. */

const card = (over: Partial<CardDaProducao> = {}): CardDaProducao => ({
  id: 'p1', claquete: 'NOVELA 1/12', atracao: '', praca: 'G5', etapa: 'produzindo', marcador: 'Aguardando material', designers: [], artes: { aProduzir: null, entregues: 0 }, alta: false, prazo: null, semCard: false, entregaEm: null, ...over,
});
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const html = (c: CardDaProducao) => {
  const caixa = document.createElement('div');
  const raiz = createRoot(caixa);
  act(() => raiz.render(createElement('ul', null, createElement(CardDaTela, { c, hoje: '2026-12-02', acoes: null, abrir: () => {}, forma: { forma: 'item' } }))));
  const h = caixa.innerHTML;
  act(() => raiz.unmount());
  return h;
};

describe('#395: o marcador fora do item do Hoje', () => {
  it('sem a lista das etiquetas, o marcador não aparece à parte', () => {
    expect(html(card())).not.toContain('Aguardando material');
  });
  it('com as etiquetas, o status aparece uma vez só, como etiqueta', () => {
    const h = html(card({ etiquetas: [{ nome: 'Aguardando material', automatica: false }] }));
    const d = document.createElement('div');
    d.innerHTML = h;
    expect([...d.querySelectorAll('.prod-marcador')].map((s) => `${s.className}: ${s.textContent}`)).toEqual(['prod-marcador etiqueta-do-card: Aguardando material']);
  });
});
