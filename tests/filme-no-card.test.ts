import { describe, expect, it } from 'vitest';
import { ehCardDeFilme, tituloDoFilmeNoCard } from '../src/modelo/filmeNoCard.ts';

/* #522: o card do filme na coluna Filmes escreve "Título (ano)". */

describe('tituloDoFilmeNoCard', () => {
  it('escreve o título com o ano entre parênteses', () => {
    expect(tituloDoFilmeNoCard('O Grande Fictício', 2001)).toBe('O Grande Fictício (2001)');
  });
  it('sem o ano, só o título', () => {
    expect(tituloDoFilmeNoCard('O Grande Fictício', null)).toBe('O Grande Fictício');
    expect(tituloDoFilmeNoCard('O Grande Fictício', undefined)).toBe('O Grande Fictício');
  });
  it('o título que já traz o ano no fim não o repete', () => {
    expect(tituloDoFilmeNoCard('O Grande Fictício (2001)', 2001)).toBe('O Grande Fictício (2001)');
  });
  it('um ano parecido no meio do título não conta como repetido', () => {
    expect(tituloDoFilmeNoCard('2001 (2001) Fictício', 2001)).toBe('2001 (2001) Fictício (2001)');
  });
  it('apara os espaços e não inventa título', () => {
    expect(tituloDoFilmeNoCard('  Filme Inventado ', 1999)).toBe('Filme Inventado (1999)');
    expect(tituloDoFilmeNoCard('', 1999)).toBe('');
  });
});

describe('ehCardDeFilme', () => {
  it('o card da prévia e o ligado a filme que não foi entregue são do filme', () => {
    expect(ehCardDeFilme({ daPrevia: true, etapa: 'entregue' })).toBe(true);
    expect(ehCardDeFilme({ filme: true, etapa: 'entrada' })).toBe(true);
  });
  it('o ligado a filme já entregue e o sem filme não são', () => {
    expect(ehCardDeFilme({ filme: true, etapa: 'entregue' })).toBe(false);
    expect(ehCardDeFilme({ etapa: 'entrada' })).toBe(false);
  });
});
