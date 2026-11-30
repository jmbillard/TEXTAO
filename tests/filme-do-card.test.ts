import { describe, expect, it } from 'vitest';
import { cardsAnexados, filmeSo, variosFilmes } from '../src/modelo/filmeDoCard';

/* #283: o filme do card, quando é um só, e os cards do Trello anexados (o vínculo da atração da sessão ao filme). */

const SHREK = { id: 'recShrek01', titulo: 'SHREK (2001)' };
const FLORES = { id: 'recFlores01', titulo: 'FLORES DE AÇO (2012)' };

describe('o filme do card (#283)', () => {
  it('um filme só, mesmo repetido em várias exibições, é o filme do card', () => {
    expect(filmeSo([SHREK])).toEqual(SHREK);
    expect(filmeSo([SHREK, null, { ...SHREK }])).toEqual(SHREK);
    expect(variosFilmes([SHREK, SHREK])).toBe(false);
  });

  it('com vários filmes (a semana com os títulos na lista) ou nenhum, o card fica sem filme', () => {
    expect(filmeSo([SHREK, FLORES])).toBeNull();
    expect(variosFilmes([SHREK, FLORES])).toBe(true);
    expect(filmeSo([])).toBeNull();
    expect(filmeSo([null, undefined])).toBeNull();
  });

  it('os cards anexados: o link do card no Trello (id ou shortLink), sem o PDF nem o link de fora', () => {
    const anexos = [
      { url: 'https://trello.com/c/AbCd1234/57-shrek-2001' },
      { url: 'https://trello.com/1/cards/c0ffee000000000000000001/attachments/x/download/roteiro.pdf' },
      { url: 'https://trello.com/c/c0ffee000000000000000072' },
      { url: 'https://exemplo.com/c/AbCd1234' },
      { url: 'https://trello.com/c/AbCd1234' },
      { nome: 'sem url' },
    ];
    expect(cardsAnexados(anexos)).toEqual(['AbCd1234', 'c0ffee000000000000000072']);
    expect(cardsAnexados(undefined)).toEqual([]);
  });
});
