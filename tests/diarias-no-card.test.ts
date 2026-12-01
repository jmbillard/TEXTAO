import { describe, expect, it } from 'vitest';
import { diariasEscritas, tituloDoSemEscala } from '../src/modelo/diarias';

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
  it('#366: sem a escala dos designers, "sem escala" (o 0 só com escala)', () => {
    expect(diariasEscritas({ valor: 'sem escala', ateAgora: false })).toBe('sem escala');
    expect(diariasEscritas({ valor: 'sem escala', ateAgora: true })).toBe('sem escala');
    expect(diariasEscritas({ valor: 0, ateAgora: false })).toBe('0 diária');
  });
  it('#366: o title do "sem escala" diz quem está sem escala', () => {
    expect(tituloDoSemEscala(['Yago Pinto', 'Jana Paz'])).toBe('Sem escala: Yago Pinto e Jana Paz');
    expect(tituloDoSemEscala(['Yago Pinto', 'Jana Paz', 'Rui Rocha'])).toBe('Sem escala: Yago Pinto, Jana Paz e Rui Rocha');
    expect(tituloDoSemEscala(['Yago Pinto'])).toBe('Sem escala: Yago Pinto');
    expect(tituloDoSemEscala([])).toBeUndefined();
    expect(tituloDoSemEscala(undefined)).toBeUndefined();
  });
  it('sem o número, nada', () => {
    expect(diariasEscritas(null)).toBe('');
  });
});
