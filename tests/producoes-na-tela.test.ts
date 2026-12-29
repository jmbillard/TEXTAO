import { describe, expect, it } from 'vitest';
import { naOrdem, ordemDe } from '../src/modelo/producoesPorPraca.ts';

/* A ordem das praças na Dock das Produções (#159): a que a pessoa arrumou quando as praças eram blocos ainda vale. */

describe('a ordem das praças', () => {
  const blocos = ['G5', 'RJ', 'SP', 'IN'].map((praca) => ({ praca }));
  it('sem ordem, a da Configuração; com ela, a da pessoa, e a praça nova no fim', () => {
    expect(naOrdem(blocos, []).map((b) => b.praca)).toEqual(['G5', 'RJ', 'SP', 'IN']);
    expect(naOrdem(blocos, ['SP', 'G5']).map((b) => b.praca)).toEqual(['SP', 'G5', 'RJ', 'IN']);
    expect(naOrdem(blocos, ['IN', 'XX', 'SP', 'RJ', 'G5']).map((b) => b.praca)).toEqual(['IN', 'SP', 'RJ', 'G5']);
  });

  it('a ordem lembrada que não vale conta como nenhuma', () => {
    expect(ordemDe({ 'producoes.ordem': ['SP', 'RJ'] })).toEqual(['SP', 'RJ']);
    expect(ordemDe({ 'producoes.ordem': 'SP' })).toEqual([]);
    expect(ordemDe(undefined)).toEqual([]);
  });
});
