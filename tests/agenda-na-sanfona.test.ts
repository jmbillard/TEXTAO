/* A Agenda da fila na sanfona da semana (#379; #413, a forma empilhada): as regras puras do dia da Agenda. O dia abre
   e fecha no lugar (os que passaram começam fechados; hoje e os que vêm, abertos), e o que a pessoa muda fica lembrado;
   o minicard mostra o designer (o avatar com as iniciais e o primeiro nome); a Conta de cada dia diz quantos cards ele
   tem. Nomes fictícios. */
import { describe, expect, it } from 'vitest';
import { CHAVE_DOS_DIAS_DA_AGENDA, contaDoDiaDaAgenda, designerDoMinicard, diaAbertoNaAgenda, diasDaAgendaDe, lembrarODiaDaAgenda, recusaDosDiasDaAgenda } from '../src/modelo/agendaNaSanfona';

describe('o dia da Agenda abre e fecha no lugar (#413)', () => {
  const hoje = '2026-12-02';
  it('os dias que passaram começam fechados; hoje e os que vêm, abertos', () => {
    expect(diaAbertoNaAgenda('2026-12-01', hoje, {})).toBe(false);
    expect(diaAbertoNaAgenda('2026-11-20', hoje, {})).toBe(false);
    expect(diaAbertoNaAgenda(hoje, hoje, {})).toBe(true);
    expect(diaAbertoNaAgenda('2026-12-03', hoje, {})).toBe(true);
  });
  it('o que a pessoa abriu ou fechou vale por cima do começo', () => {
    expect(diaAbertoNaAgenda('2026-12-01', hoje, { '2026-12-01': true })).toBe(true);
    expect(diaAbertoNaAgenda('2026-12-03', hoje, { '2026-12-03': false })).toBe(false);
  });
  it('lembrar guarda só o que difere do começo', () => {
    expect(lembrarODiaDaAgenda({}, '2026-12-03', false, hoje)).toEqual({ '2026-12-03': false });
    expect(lembrarODiaDaAgenda({ '2026-12-03': false }, '2026-12-03', true, hoje)).toEqual({});
    expect(lembrarODiaDaAgenda({}, '2026-12-01', true, hoje)).toEqual({ '2026-12-01': true });
    expect(lembrarODiaDaAgenda({}, '2026-12-01', false, hoje)).toEqual({});
  });
  it('o que ficou para trás há mais de um mês sai da lista', () => {
    expect(lembrarODiaDaAgenda({ '2026-10-01': true, '2026-11-25': true }, '2026-12-04', false, hoje)).toEqual({ '2026-11-25': true, '2026-12-04': false });
  });
  it('o servidor só aceita o mapa do dia (AAAA-MM-DD) para aberto ou fechado', () => {
    expect(recusaDosDiasDaAgenda({})).toBe('');
    expect(recusaDosDiasDaAgenda({ '2026-12-01': true, '2026-12-03': false })).toBe('');
    expect(recusaDosDiasDaAgenda({ ontem: true })).not.toBe('');
    expect(recusaDosDiasDaAgenda({ '2026-12-01': 'sim' })).not.toBe('');
    expect(recusaDosDiasDaAgenda([])).not.toBe('');
    expect(recusaDosDiasDaAgenda(null)).not.toBe('');
    const demais = Object.fromEntries(Array.from({ length: 400 }, (_, i) => [new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10), true]));
    expect(recusaDosDiasDaAgenda(demais)).not.toBe('');
  });
  it('a preferência gravada que não vale conta como nenhuma', () => {
    expect(diasDaAgendaDe({ [CHAVE_DOS_DIAS_DA_AGENDA]: { '2026-12-01': true } })).toEqual({ '2026-12-01': true });
    expect(diasDaAgendaDe({ [CHAVE_DOS_DIAS_DA_AGENDA]: 'x' })).toEqual({});
    expect(diasDaAgendaDe(undefined)).toEqual({});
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
