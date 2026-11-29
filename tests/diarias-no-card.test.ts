import { describe, expect, it } from 'vitest';
import { diariasEscritas } from '../src/modelo/diarias';

/* As diárias no card aberto universal (#233): o número do servidor (#225), escrito discreto; a peça em andamento diz
   "até agora"; sem o número, nada. */

describe('as diárias escritas no card', () => {
  it('com a vírgula, no singular até menos de 2', () => {
    expect(diariasEscritas({ valor: 0.5, ateAgora: false })).toBe('0,5 diária');
    expect(diariasEscritas({ valor: 1.5, ateAgora: false })).toBe('1,5 diária');
    expect(diariasEscritas({ valor: 2, ateAgora: false })).toBe('2 diárias');
    expect(diariasEscritas({ valor: 1.25, ateAgora: false })).toBe('1,25 diária');
  });
  it('a peça em andamento: "até agora"', () => {
    expect(diariasEscritas({ valor: 3.5, ateAgora: true })).toBe('3,5 diárias até agora');
  });
  it('sem o número, nada', () => {
    expect(diariasEscritas(null)).toBe('');
  });
});
