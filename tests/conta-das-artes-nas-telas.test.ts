import { act, createElement, type ReactElement } from 'react';
import { createRoot } from 'react-dom/client';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { contaDasArtes } from '../src/modelo/alteracoes';
import type { CardDaProducao } from '../src/modelo/producoesPorPraca';
import type { Andamento } from '../src/dados/armazenamento';
import { BarraDasArtes } from '../src/ui/BarraDasArtes';
import { CardDaTela } from '../src/ui/Producoes';
import { contaNaFila } from '../src/ui/fila';

/* #569: a conta das artes é um número só em toda tela, "N de M", com as artes do pedido e as alterações juntas, e uma
   função só a escreve (`contaDasArtes`). As telas aqui conferem contra ela: o card leve do quadro e do Hoje, a linha da
   Lista, o item do Chegou e a ficha da Fila dão o mesmo texto para o mesmo card. O card aberto e a revisão usam a mesma
   função (o e2e do card aberto confere a tela). Nomes inventados. */

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

// 3 artes do pedido (2 feitas) e 2 alterações (1 feita): "3 de 5"
const lista = [
  { nome: 'HOJE', feita: true },
  { nome: 'AMANHÃ', feita: true },
  { nome: 'DOMINGO', feita: false },
  { nome: 'ALTERAÇÃO: HORÁRIO NOVO', feita: true },
  { nome: 'ALTERAÇÃO: LOGO MAIOR', feita: false },
];
const card = (over: Partial<CardDaProducao> = {}): CardDaProducao => ({
  id: 'p1', claquete: 'FESTA FICT 13/12', atracao: 'Festa Fictícia', praca: 'SP', etapa: 'produzindo', marcador: '', designers: [], artes: { aProduzir: 5, entregues: 3, lista }, alta: false, prazo: null, semCard: false, entregaEm: null, ...over,
});

const montar = (el: ReactElement) => {
  const caixa = document.createElement('div');
  const raiz = createRoot(caixa);
  act(() => raiz.render(createElement('ul', null, el)));
  const d = document.createElement('div');
  d.innerHTML = caixa.innerHTML;
  act(() => raiz.unmount());
  return d;
};
const texto = (d: HTMLElement, seletor: string) => [...d.querySelectorAll(seletor)].map((e) => e.textContent?.trim());
const tela = (c: CardDaProducao, forma: Parameters<typeof CardDaTela>[0]['forma']) => montar(createElement(CardDaTela, { c, hoje: '2026-12-13', acoes: null, abrir: () => {}, forma }));

describe('#569: a mesma conta em toda tela', () => {
  it('o card leve (o quadro e as Demandas do Hoje) escreve a conta da função, "3 de 5"', () => {
    const d = tela(card(), { forma: 'leve', sigla: true });
    expect(contaDasArtes(3, 5, 'produzindo').texto).toBe('3 de 5');
    expect(texto(d, '.barra-das-artes-conta')).toEqual([contaDasArtes(3, 5, 'produzindo').texto]);
  });

  it('a linha da Lista no celular, a mesma conta', () => {
    const d = tela(card(), { forma: 'leve', sigla: true, densidade: 'linha' });
    expect(texto(d, '.prod-leve-conta')).toEqual(['3 de 5']);
  });

  it('o item do Chegou, a mesma conta, com a palavra que concorda', () => {
    expect(texto(tela(card(), { forma: 'item' }), '.prod-artes')).toEqual([contaDasArtes(3, 5, 'produzindo', { palavra: true }).texto]);
    expect(texto(tela(card({ artes: { aProduzir: 1, entregues: 0 } }), { forma: 'item' }), '.prod-artes')).toEqual(['0 de 1 arte']);
  });

  it('a Fila: com a Produção, a conta do card dela, o mesmo número do quadro', () => {
    const andamento = { status: [], designers: [], entregue: false, entrega: null, artes: 4, card: card() } as Andamento;
    expect(contaNaFila({ nArtes: 4 }, andamento)).toMatchObject({ numero: '3 de 5', palavra: 'artes', texto: '3 de 5 artes' });
    // sem a Produção, nenhuma pronta das que o roteiro pede
    expect(contaNaFila({ nArtes: 1 }, null).texto).toBe('0 de 1 arte');
  });

  it('o card entregue continua sem a conta (#382): a barra cheia, sem o número', () => {
    const entregue = card({ etapa: 'entregue', artes: { aProduzir: 5, entregues: 0, lista } });
    const leve = tela(entregue, { forma: 'leve', sigla: true });
    expect(texto(leve, '.barra-das-artes-conta')).toEqual([]);
    expect(leve.querySelector('.barra-das-artes-feito')?.getAttribute('style')).toContain('100%');
    expect(texto(tela(entregue, { forma: 'leve', densidade: 'linha' }), '.barra-das-artes-conta')).toEqual([]);
    expect(texto(tela(entregue, { forma: 'item' }), '.prod-artes')).toEqual(['5 artes']);
    expect(contaNaFila({ nArtes: 5 }, { status: [], designers: [], entregue: true, entrega: null, card: entregue } as Andamento).numero).toBe('5');
  });

  it('a barra sozinha: o title diz a conta com a palavra e os nomes', () => {
    const d = montar(createElement(BarraDasArtes, { feitas: 0, total: 1, nomes: ['HOJE'] }));
    expect(d.querySelector('.barra-das-artes')?.getAttribute('title')).toBe('0 de 1 arte: HOJE');
  });

  it('o card aberto e a revisão escrevem a conta pela função, sem conta à mão', () => {
    for (const arquivo of ['src/ui/ProducaoAberta.tsx', 'src/ui/InformacoesDaRevisao.tsx']) {
      const fonte = readFileSync(arquivo, 'utf8');
      expect(fonte, arquivo).toContain('contaDasProntas(');
      expect(fonte, arquivo).not.toMatch(/<\/b> de \{|\} de \$\{/);
    }
  });
});
