/* O filtro das prioridades (#285): o "N prioridades" que liga e desliga, a mesma peça e o mesmo comportamento na Agenda
   da fila e nas Produções. Ligado, o Rabisco embaixo (a forma do estilo); o estado não fica guardado e desliga sozinho
   quando não há prioridade à vista. Nas Produções, só os cards de prioridade ficam (junto com os outros filtros). */
import { createElement, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { FiltroDasPrioridades, useFiltroDasPrioridades } from '../src/ui/topoDaAgenda';
import { Rabisco } from '../src/ui/pecas';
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

/** A tela de teste: o número de prioridades à vista muda pelo botão de fora; sem prioridade, o botão sai (como no
    `ItemQueAbre` de quem usa). */
function Tela({ inicial }: { inicial: number }) {
  const [n, setN] = useState(inicial);
  const filtro = useFiltroDasPrioridades(n);
  return createElement('div', null, createElement('button', { className: 'zerar', onClick: () => setN(0) }), createElement('span', { className: 'estado' }, filtro.ligado ? 'ligado' : 'desligado'), n > 0 && createElement(FiltroDasPrioridades, { n, filtro }));
}

const botao = () => caixa.querySelector<HTMLButtonElement>('.prio-filtro');

describe('a peça do filtro das prioridades', () => {
  it('o "N prioridades" é um botão que liga e desliga, com o Rabisco só ligado', () => {
    act(() => raiz.render(createElement(Tela, { inicial: 2 })));
    expect(botao()?.textContent).toBe('2 prioridades');
    expect(botao()?.getAttribute('aria-pressed')).toBe('false');
    expect(botao()?.querySelector('svg.rabisco')).toBeNull();
    act(() => botao()!.click());
    expect(botao()?.getAttribute('aria-pressed')).toBe('true');
    expect(caixa.querySelector('.estado')?.textContent).toBe('ligado');
    // o risco é o Rabisco, a peça (com o lugar na altura dela), dentro do dono do texto
    expect(botao()?.querySelector('.prio-rot > svg.rabisco.sub')).not.toBeNull();
    act(() => botao()!.click());
    expect(botao()?.getAttribute('aria-pressed')).toBe('false');
  });

  it('no singular, "1 prioridade"', () => {
    act(() => raiz.render(createElement(Tela, { inicial: 1 })));
    expect(botao()?.textContent).toBe('1 prioridade');
  });

  it('desliga sozinho quando não há prioridade à vista', () => {
    act(() => raiz.render(createElement(Tela, { inicial: 1 })));
    act(() => botao()!.click());
    expect(caixa.querySelector('.estado')?.textContent).toBe('ligado');
    act(() => caixa.querySelector<HTMLButtonElement>('.zerar')!.click());
    expect(caixa.querySelector('.estado')?.textContent).toBe('desligado');
  });

  it('o Rabisco leva a classe da peça, que o põe abaixo das letras', () => {
    act(() => raiz.render(createElement(Rabisco)));
    expect(caixa.querySelector('svg')?.classList.contains('rabisco')).toBe(true);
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
