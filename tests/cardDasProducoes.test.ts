import { describe, expect, it } from 'vitest';
import { LIMITE_DE_ARTES, artesAVista, bolinhasDosDesigners, destinoPelaSeta, maisDoCard, secaoDaColuna, separarEmAprovacao } from '../src/modelo/cardDasProducoes';
import type { CardDaProducao } from '../src/modelo/producoesPorPraca';

/* O card das Produções na C3 (#402): a lista das artes com limite, as bolinhas dos designers, o "+" de pegar e as setas
   do teclado. Regras puras; nomes inventados. */

describe('as artes no card (#402)', () => {
  const artes = (n: number) => Array.from({ length: n }, (_, i) => `ARTE ${i + 1}`);

  it('até o limite, todas à vista e nada no "+N"', () => {
    expect(LIMITE_DE_ARTES).toBe(5);
    expect(artesAVista(artes(3), false)).toEqual({ visiveis: artes(3), resto: 0 });
    expect(artesAVista(artes(5), false)).toEqual({ visiveis: artes(5), resto: 0 });
  });

  it('passou do limite, as 5 primeiras e o "+N" com o resto', () => {
    expect(artesAVista(artes(8), false)).toEqual({ visiveis: artes(5), resto: 3 });
  });

  it('uma só a mais não vira "+1": cabe no lugar do botão', () => {
    expect(artesAVista(artes(6), false)).toEqual({ visiveis: artes(6), resto: 0 });
  });

  it('aberta, todas', () => {
    expect(artesAVista(artes(8), true)).toEqual({ visiveis: artes(8), resto: 0 });
  });

  it('sem artes, nada', () => {
    expect(artesAVista([], false)).toEqual({ visiveis: [], resto: 0 });
  });
});

describe('as bolinhas dos designers (#402)', () => {
  it('até 3, uma bolinha para cada', () => {
    expect(bolinhasDosDesigners(['Ana Souza'])).toEqual({ visiveis: ['Ana Souza'], resto: [] });
    expect(bolinhasDosDesigners(['A', 'B', 'C'])).toEqual({ visiveis: ['A', 'B', 'C'], resto: [] });
  });

  it('com 4 ou mais, 2 bolinhas e o "+N" com os outros', () => {
    expect(bolinhasDosDesigners(['A', 'B', 'C', 'D'])).toEqual({ visiveis: ['A', 'B'], resto: ['C', 'D'] });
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

describe('a seção "Em aprovação" da Produzindo (#402)', () => {
  const card = (claquete: string, etiquetas: string[] = [], prazo: string | null = null) =>
    ({ id: claquete, claquete, atracao: '', praca: 'SP', etapa: 'produzindo', marcador: '', designers: [], artes: { aProduzir: null, entregues: 0 }, alta: false, prazo, semCard: false, entregaEm: null, etiquetas: etiquetas.map((nome) => ({ nome, automatica: false })) }) as CardDaProducao;

  it('os cards com a etiqueta "Em aprovação" (sem caixa nem acento) vão para a seção; os outros ficam embaixo', () => {
    const a = card('A', ['Em aprovação']);
    const b = card('B', ['Aguardando material']);
    const c = card('C', ['EM APROVACAO']);
    const d = card('D');
    const { emAprovacao, outros } = separarEmAprovacao([a, b, c, d]);
    expect(emAprovacao.map((x) => x.claquete)).toEqual(['A', 'C']);
    expect(outros.map((x) => x.claquete)).toEqual(['B', 'D']);
  });

  it('dentro da seção, a mesma ordem dos cards (o prazo primeiro)', () => {
    const tarde = card('Tarde', ['Em aprovação'], '2026-12-05T20:00:00Z');
    const cedo = card('Cedo', ['Em aprovação'], '2026-12-04T12:00:00Z');
    expect(separarEmAprovacao([tarde, cedo]).emAprovacao.map((x) => x.claquete)).toEqual(['Cedo', 'Tarde']);
  });

  it('sem card em aprovação, a seção fica vazia (e não aparece)', () => {
    expect(separarEmAprovacao([card('A'), card('B', ['Caiu'])]).emAprovacao).toEqual([]);
  });
});

describe('a seção na coluna (#402)', () => {
  it('só a Produzindo separa; nas outras, todos os cards seguem para os dias', () => {
    const c = { id: 'x', claquete: 'X', atracao: '', praca: 'SP', etapa: 'entrada', marcador: '', designers: [], artes: { aProduzir: null, entregues: 0 }, alta: false, prazo: null, semCard: false, entregaEm: null, etiquetas: [{ nome: 'Em aprovação', automatica: true }] } as CardDaProducao;
    expect(secaoDaColuna('entrada', [c])).toEqual({ emAprovacao: [], outros: [c] });
    expect(secaoDaColuna('produzindo', [c])).toEqual({ emAprovacao: [c], outros: [] });
  });
});
