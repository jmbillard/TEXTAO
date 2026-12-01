/* Os Caminhos vazios (#294): sem atração ligada, sem as pastas do filme e sem nenhum caminho digitado no card, não há
   nada para montar (nem as bases pela regra, que pedem a categoria e a atração). Nomes inventados. */
import { describe, expect, it } from 'vitest';
import { caminhosVazios } from '../src/modelo/caminhosDoCard';

describe('os caminhos vazios do card (#294)', () => {
  it('sem atração, sem filme e sem caminho digitado: vazios', () => {
    expect(caminhosVazios({ atracao: '', pastas: null, ajuste: null })).toBe(true);
    // as pastas de uma atração que não está ligada não contam
    expect(caminhosVazios({ atracao: '', pastas: { saida: '\\\\arte\\X', projeto: '' }, ajuste: null })).toBe(true);
    expect(caminhosVazios({ atracao: '  ', pastas: null, ajuste: {} })).toBe(true);
    expect(caminhosVazios({ atracao: '', pastas: null, ajuste: { subpastas: [] } })).toBe(true);
  });

  it('com a atração ligada, os caminhos aparecem (mesmo sem as pastas no cadastro)', () => {
    expect(caminhosVazios({ atracao: 'Festa na Praça', pastas: null, ajuste: null })).toBe(false);
  });

  it('com as pastas do filme (#312), os caminhos aparecem sem atração', () => {
    expect(caminhosVazios({ atracao: '', pastas: { saida: '', projeto: '', doFilme: true }, ajuste: null })).toBe(false);
  });

  it('com um caminho digitado no card (qualquer um, até só as bases ou uma subpasta), os caminhos aparecem', () => {
    expect(caminhosVazios({ atracao: '', pastas: null, ajuste: { bases: '/Volumes/EDIT RJ/{claquete}' } })).toBe(false);
    expect(caminhosVazios({ atracao: '', pastas: null, ajuste: { saida: '\\\\arte\\SAIDA' } })).toBe(false);
    expect(caminhosVazios({ atracao: '', pastas: null, ajuste: { projeto: '\\\\arte\\PROJ' } })).toBe(false);
    expect(caminhosVazios({ atracao: '', pastas: null, ajuste: { subpastas: [{ rotulo: 'CRÉDITOS', caminho: 'CRÉDITOS' }] } })).toBe(false);
  });
});
