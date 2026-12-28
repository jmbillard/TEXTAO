import { describe, expect, it } from 'vitest';
import { atracaoAVista, ehCardDeFilme, naColunaDosFilmes, tituloDoFilmeNoCard } from '../src/modelo/filmeNoCard.ts';
import { PRACAS_DE_FABRICA } from '../src/modelo/pracas.ts';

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

describe('naColunaDosFilmes', () => {
  it('o card com a etiqueta dos filmes e o da prévia ficam na coluna dos Filmes', () => {
    expect(naColunaDosFilmes({ claquete: 'Filme Inventado 20/12', etiquetasDoTrello: ['FILME'] }, PRACAS_DE_FABRICA)).toBe(true);
    expect(naColunaDosFilmes({ claquete: 'Filme Inventado 20/12', daPrevia: true }, PRACAS_DE_FABRICA)).toBe(true);
  });
  it('o card da sessão de filme, ligado ao filme pelo anexo, fica na praça dele', () => {
    expect(naColunaDosFilmes({ claquete: 'Sessão Fictícia 14/12 (P)', etiquetasDoTrello: ['PRODUZINDO'] }, PRACAS_DE_FABRICA)).toBe(false);
    expect(naColunaDosFilmes({ claquete: 'Sessão Fictícia 14/12 (P)' }, PRACAS_DE_FABRICA)).toBe(false);
  });
});

describe('atracaoAVista', () => {
  it('o filme sem sessão ligada tem o título como atração: a linha sai', () => {
    expect(atracaoAVista({ atracao: 'Expedição ao Fundo do Mar', filmeTitulo: 'Expedição ao fundo do mar' })).toBe('');
  });
  it('a sessão do filme e o card sem filme mostram a atração', () => {
    expect(atracaoAVista({ atracao: 'Sessão Fictícia', filmeTitulo: 'Expedição ao Fundo do Mar' })).toBe('Sessão Fictícia');
    expect(atracaoAVista({ atracao: 'Sinfonia' })).toBe('Sinfonia');
  });
});
