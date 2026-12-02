/* A Agenda da fila na sanfona da semana (#379): as regras puras do dia da Agenda na mesma peça da Pauta (#378). O dia
   fechado mostra até 3 minicards e o "+N"; o minicard mostra o designer (o avatar com as iniciais e o primeiro nome);
   a Conta de cada dia diz quantos cards ele tem. Nomes fictícios. */
import { describe, expect, it } from 'vitest';
import { contaDoDiaDaAgenda, designerDoMinicard, minicardsDoFechado, PESO_DO_DIA_ABERTO_NA_AGENDA } from '../src/modelo/agendaNaSanfona';

describe('o dia fechado da Agenda', () => {
  it('até 3 minicards; o resto vira o "+N"', () => {
    expect(minicardsDoFechado(['a', 'b'])).toEqual({ mostrados: ['a', 'b'], mais: 0 });
    expect(minicardsDoFechado(['a', 'b', 'c'])).toEqual({ mostrados: ['a', 'b', 'c'], mais: 0 });
    expect(minicardsDoFechado(['a', 'b', 'c', 'd', 'e'])).toEqual({ mostrados: ['a', 'b', 'c'], mais: 2 });
    expect(minicardsDoFechado([])).toEqual({ mostrados: [], mais: 0 });
  });
});

describe('o designer no minicard', () => {
  it('as iniciais e o primeiro nome do designer do card', () => {
    expect(designerDoMinicard(['Lia Moraes'])).toEqual({ nome: 'Lia Moraes', primeiro: 'Lia', todos: 'Lia Moraes' });
  });
  it('card sem designer não mostra nada', () => {
    expect(designerDoMinicard([])).toBeNull();
    expect(designerDoMinicard(undefined)).toBeNull();
    expect(designerDoMinicard(['  '])).toBeNull();
  });
  it('com mais de um designer, o primeiro no avatar e todos no título', () => {
    expect(designerDoMinicard(['Dora Lima', 'Caio Traço'])).toEqual({ nome: 'Dora Lima', primeiro: 'Dora', todos: 'Dora Lima, Caio Traço' });
  });
});

describe('a Conta do dia da Agenda', () => {
  it('o número de cards, no singular e no plural', () => {
    expect(contaDoDiaDaAgenda(0)).toEqual({ n: 0, rotulo: '0 cards' });
    expect(contaDoDiaDaAgenda(1)).toEqual({ n: 1, rotulo: '1 card' });
    expect(contaDoDiaDaAgenda(5)).toEqual({ n: 5, rotulo: '5 cards' });
  });
});

describe('o dia aberto', () => {
  it('ocupa 3,4 partes (os fechados, uma cada)', () => {
    expect(PESO_DO_DIA_ABERTO_NA_AGENDA).toBe(3.4);
  });
});
