/* Os caminhos vazios (#294, reaberto): sem atração ligada e sem as pastas do filme, não há regra para montar os
   caminhos; cada campo fica vazio (nada pela metade, sem as lacunas) até alguém digitar nele. Nomes inventados. */
import { describe, expect, it } from 'vitest';
import { caminhosDigitados, caminhosVazios } from '../src/modelo/caminhosDoCard';

describe('os caminhos vazios do card (#294)', () => {
  it('sem atração, sem filme e sem caminho digitado: os três vazios', () => {
    expect(caminhosVazios({ atracao: '', pastas: null, ajuste: null })).toEqual(['bases', 'saida', 'projeto']);
    // as pastas de uma atração que não está ligada não contam
    expect(caminhosVazios({ atracao: '  ', pastas: { saida: '\\\\arte\\X', projeto: '' }, ajuste: {} })).toEqual(['bases', 'saida', 'projeto']);
  });

  it('com a atração ligada, nenhum vazio: a regra preenche (mesmo sem as pastas no cadastro)', () => {
    expect(caminhosVazios({ atracao: 'Festa na Praça', pastas: null, ajuste: null })).toEqual([]);
  });

  it('com as pastas do filme (#312), nenhum vazio, mesmo sem atração', () => {
    expect(caminhosVazios({ atracao: '', pastas: { saida: '', projeto: '', doFilme: true }, ajuste: null })).toEqual([]);
  });

  it('sem atração, o caminho digitado sai da lista; os outros continuam vazios', () => {
    expect(caminhosVazios({ atracao: '', pastas: null, ajuste: { saida: '\\\\arte\\SAIDA' } })).toEqual(['bases', 'projeto']);
    expect(caminhosVazios({ atracao: '', pastas: null, ajuste: { bases: '/Volumes/EDIT RJ/{claquete}', projeto: '\\\\arte\\P' } })).toEqual(['saida']);
    expect(caminhosVazios({ atracao: '', pastas: null, ajuste: { saida: '  ' } })).toEqual(['bases', 'saida', 'projeto']);
  });
});

describe('os caminhos digitados nos cards, para o autocompletar (#294)', () => {
  it('as bases, a saída, o projeto e as subpastas soltas de cada card, sem repetir', () => {
    expect(
      caminhosDigitados([
        { saida: '\\\\arte\\PROMO\\AVULSOS', projeto: '\\\\arte\\PROMO\\PROJ\\X.aep' },
        null,
        { bases: '/Volumes/EDIT RJ/{claquete}', saida: '\\\\arte\\PROMO\\AVULSOS', subpastas: [{ rotulo: 'CRÉDITOS', caminho: 'CRÉDITOS' }, { rotulo: 'SOLTA', caminho: '\\\\arte\\SOLTA', solta: true }] },
      ]),
    ).toEqual(['\\\\arte\\PROMO\\AVULSOS', '\\\\arte\\PROMO\\PROJ\\X.aep', '/Volumes/EDIT RJ/{claquete}', '\\\\arte\\SOLTA']);
  });
});
