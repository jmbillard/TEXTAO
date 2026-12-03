/* A Agenda da fila na sanfona da semana (#379; #455, a forma em colunas): as regras puras do dia da Agenda. O
   minicard mostra o designer (o avatar com as iniciais e o primeiro nome); a Conta de cada dia diz quantos cards ele
   tem. Nomes fictícios. */
import { describe, expect, it } from 'vitest';
import { CHAVE_DOS_DIAS_DA_AGENDA, contaDoDiaDaAgenda, designerDoMinicard, recusaDosDiasDaAgenda } from '../src/modelo/agendaNaSanfona';

describe('a chave antiga dos dias da Agenda (#413; #455: a tela não usa mais)', () => {
  it('o servidor ainda aceita o mapa do dia (AAAA-MM-DD) para aberto ou fechado, de uma aba aberta antes da troca', () => {
    expect(CHAVE_DOS_DIAS_DA_AGENDA).toBe('agenda.dias');
    expect(recusaDosDiasDaAgenda({})).toBe('');
    expect(recusaDosDiasDaAgenda({ '2026-12-01': true, '2026-12-03': false })).toBe('');
    expect(recusaDosDiasDaAgenda({ ontem: true })).not.toBe('');
    expect(recusaDosDiasDaAgenda({ '2026-12-01': 'sim' })).not.toBe('');
    expect(recusaDosDiasDaAgenda([])).not.toBe('');
    expect(recusaDosDiasDaAgenda(null)).not.toBe('');
    const demais = Object.fromEntries(Array.from({ length: 400 }, (_, i) => [new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10), true]));
    expect(recusaDosDiasDaAgenda(demais)).not.toBe('');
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
