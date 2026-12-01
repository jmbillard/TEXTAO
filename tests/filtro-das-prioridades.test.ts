/* O filtro das prioridades (#285): a pílula "prioridades N" (a `PilulaDeFiltro`, a mesma de "sem designer" e "meus
   cards"), com o mesmo estado na Agenda da fila e nas Produções: liga e desliga e não fica guardado. Sem prioridade à
   vista, continua ligado (#317: a tela mostra o aviso com o desligar). Nas Produções, só os cards de prioridade ficam (junto com os outros filtros). */
import { createElement, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { useFiltroDasPrioridades } from '../src/ui/topoDaAgenda';
import { PilulaDeFiltro } from '../src/ui/pecas';
import { contaDasPrioridades, soAsPrioridadesDaTela } from '../src/modelo/filmesEVts';
import type { CardDaProducao, TelaDeProducoes } from '../src/modelo/producoesPorPraca';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let caixa: HTMLDivElement;
let raiz: Root;
beforeEach(() => {
  caixa = document.createElement('div');
  document.body.append(caixa);
  raiz = createRoot(caixa);
});
afterEach(() => {
  act(() => raiz.unmount());
  caixa.remove();
});

/** A tela de teste: a pílula com o estado do filtro; o número de prioridades à vista muda pelo botão de fora. */
function Tela({ inicial }: { inicial: number }) {
  const [n, setN] = useState(inicial);
  const filtro = useFiltroDasPrioridades();
  return createElement('div', null, createElement('button', { className: 'zerar', onClick: () => setN(0) }), createElement(PilulaDeFiltro, { ligado: filtro.ligado, n, alternar: filtro.alternar, children: 'prioridades' }));
}

const pilula = () => caixa.querySelector<HTMLButtonElement>('.cfg-filtro');

describe('o filtro das prioridades', () => {
  it('a pílula "prioridades N" liga e desliga, sem nenhum risco', () => {
    act(() => raiz.render(createElement(Tela, { inicial: 2 })));
    expect(pilula()?.textContent).toBe('prioridades2');
    expect(pilula()?.querySelector('b')?.textContent).toBe('2');
    expect(pilula()?.getAttribute('aria-pressed')).toBe('false');
    act(() => pilula()!.click());
    expect(pilula()?.getAttribute('aria-pressed')).toBe('true');
    expect(caixa.querySelector('svg')).toBeNull();
    act(() => pilula()!.click());
    expect(pilula()?.getAttribute('aria-pressed')).toBe('false');
  });

  it('#317: sem prioridade à vista, continua ligado (o aviso da tela diz e desliga)', () => {
    act(() => raiz.render(createElement(Tela, { inicial: 1 })));
    act(() => pilula()!.click());
    expect(pilula()?.getAttribute('aria-pressed')).toBe('true');
    act(() => caixa.querySelector<HTMLButtonElement>('.zerar')!.click());
    expect(pilula()?.getAttribute('aria-pressed')).toBe('true');
    expect(pilula()?.querySelector('b')?.textContent).toBe('0');
  });
});

const card = (id: string, alta: boolean): CardDaProducao => ({ id, claquete: id, atracao: '', praca: 'SP', etapa: 'entrada', marcador: '', designers: [], artes: { aProduzir: null, entregues: 0 }, alta, prazo: null }) as unknown as CardDaProducao;
const tela = (): TelaDeProducoes => ({ blocos: [{ praca: 'SP', colunas: { entrada: [card('a', true), card('b', false)], produzindo: [card('c', false)], entregue: [card('d', true)] } }] }) as unknown as TelaDeProducoes;

describe('as prioridades nas Produções', () => {
  it('conta os cards de prioridade da tela', () => {
    expect(contaDasPrioridades(tela())).toBe(2);
  });

  it('ligado, só os cards de prioridade, nos mesmos blocos e colunas; desligado, a tela como veio', () => {
    const t = tela();
    expect(soAsPrioridadesDaTela(t, false)).toBe(t);
    const so = soAsPrioridadesDaTela(t, true);
    expect(so.blocos[0].colunas.entrada.map((c) => c.id)).toEqual(['a']);
    expect(so.blocos[0].colunas.produzindo).toEqual([]);
    expect(so.blocos[0].colunas.entregue.map((c) => c.id)).toEqual(['d']);
  });
});
