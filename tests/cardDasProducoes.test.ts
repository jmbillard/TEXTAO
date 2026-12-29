import { describe, expect, it } from 'vitest';
import { NOMES_NO_MAXIMO, bolinhasDosDesigners, destinoPelaSeta, maisDoCard } from '../src/modelo/cardDasProducoes';

/* O card das Produções na C3 (#402): as bolinhas dos designers, o "+" de pegar e as setas
   do teclado. Regras puras; nomes inventados. */

describe('as bolinhas dos designers (#402)', () => {
  it('até 3, uma bolinha para cada', () => {
    expect(bolinhasDosDesigners(['Ana Souza'])).toEqual({ visiveis: ['Ana Souza'], resto: [] });
    expect(bolinhasDosDesigners(['A', 'B', 'C'])).toEqual({ visiveis: ['A', 'B', 'C'], resto: [] });
  });

  it('com 4 ou mais, 2 bolinhas e o "+N" com os outros', () => {
    expect(bolinhasDosDesigners(['A', 'B', 'C', 'D'])).toEqual({ visiveis: ['A', 'B'], resto: ['C', 'D'] });
    // os nomes escritos do card da edição: até 2; com 3, o primeiro e o "+2"
    expect(bolinhasDosDesigners(['A', 'B'], NOMES_NO_MAXIMO)).toEqual({ visiveis: ['A', 'B'], resto: [] });
    expect(bolinhasDosDesigners(['A', 'B', 'C'], NOMES_NO_MAXIMO)).toEqual({ visiveis: ['A'], resto: ['B', 'C'] });
    expect(bolinhasDosDesigners(['A', 'B', 'C', 'D', 'E'])).toEqual({ visiveis: ['A', 'B'], resto: ['C', 'D', 'E'] });
  });

  it('sem designer, nenhuma', () => {
    expect(bolinhasDosDesigners([])).toEqual({ visiveis: [], resto: [] });
  });
});

describe('o "+" do card (#402)', () => {
  const base = { voce: 'Bia Nogueira', mexe: true };

  it('na Entrada, pega: a pessoa entra como designer e o card vai para Produzindo', () => {
    expect(maisDoCard({ ...base, etapa: 'entrada', designers: [] })).toBe('pegar');
    // com outro designer já no card da Entrada, também pega (entra junto e o card anda)
    expect(maisDoCard({ ...base, etapa: 'entrada', designers: ['Caio Ferraz'] })).toBe('pegar');
  });

  it('em Produzindo, junta: a pessoa entra junto com quem já está', () => {
    expect(maisDoCard({ ...base, etapa: 'produzindo', designers: ['Caio Ferraz'] })).toBe('juntar');
    expect(maisDoCard({ ...base, etapa: 'produzindo', designers: [] })).toBe('juntar');
  });

  it('no card que já é da pessoa (sem caixa nem acento), nada', () => {
    expect(maisDoCard({ ...base, etapa: 'produzindo', designers: ['bia nogueira'] })).toBeNull();
    expect(maisDoCard({ ...base, etapa: 'entrada', designers: ['Bia Nogueira'] })).toBeNull();
    expect(maisDoCard({ ...base, etapa: 'entregue', designers: ['Bia Nogueira'] })).toBeNull();
  });

  it('no Entregue, junta: a pessoa entra como designer e o card fica no Entregue', () => {
    expect(maisDoCard({ ...base, etapa: 'entregue', designers: ['Caio Ferraz'] })).toBe('juntar');
    expect(maisDoCard({ ...base, etapa: 'entregue', designers: [] })).toBe('juntar');
    expect(maisDoCard({ ...base, voce: null, etapa: 'entregue', designers: [] })).toBeNull();
    expect(maisDoCard({ ...base, mexe: false, etapa: 'entregue', designers: [] })).toBeNull();
  });

  it('sem designer ligado ou sem poder mexer no card, nada', () => {
    expect(maisDoCard({ ...base, voce: null, etapa: 'entrada', designers: [] })).toBeNull();
    expect(maisDoCard({ ...base, mexe: false, etapa: 'entrada', designers: [] })).toBeNull();
  });
});

describe('as setas do teclado (#402)', () => {
  it('→ leva para a próxima coluna para onde o card pode ir; ← para a anterior', () => {
    expect(destinoPelaSeta('entrada', 'direita')).toBe('produzindo');
    expect(destinoPelaSeta('produzindo', 'direita')).toBe('entregue');
    expect(destinoPelaSeta('produzindo', 'esquerda')).toBe('entrada');
  });

  it('na ponta, nada', () => {
    expect(destinoPelaSeta('entrada', 'esquerda')).toBeNull();
    expect(destinoPelaSeta('entregue', 'direita')).toBeNull();
  });

  it('do Entregue, ← volta para a Entrada (o card entregue não volta para Produzindo, como no arrasto)', () => {
    expect(destinoPelaSeta('entregue', 'esquerda')).toBe('entrada');
  });
});
