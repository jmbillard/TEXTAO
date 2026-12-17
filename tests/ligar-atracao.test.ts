import { describe, expect, it } from 'vitest';
import { atracaoNaBusca, categoriaSugerida, sugeridasPelaClaquete } from '../src/modelo/ligarAtracao';

// #351: o "ligar uma atração" do card aberto
const KEYS: Record<string, string[]> = {
  'Big Brother Brasil': ['BBB', 'BIG BROTHER'],
  'Cine BBB': ['CINE BBB'],
  'Festa na Praça': ['FESTA NA PRACA'],
  'Domingo Show': ['DOMINGO'],
  'Mais Você': ['MV'],
};
const keysDe = (n: string) => KEYS[n] ?? [];
const ATRACOES = Object.keys(KEYS);

describe('atracaoNaBusca', () => {
  it('acha pela key, e não só pelo nome', () => {
    expect(atracaoNaBusca('bbb', 'Big Brother Brasil', KEYS['Big Brother Brasil'])).toBe(true);
    expect(atracaoNaBusca('bbb', 'Cine BBB', [])).toBe(true);
    expect(atracaoNaBusca('bbb', 'Domingo Show', KEYS['Domingo Show'])).toBe(false);
  });
  it('sem caixa nem acento, no nome', () => {
    expect(atracaoNaBusca('PRACA', 'Festa na Praça')).toBe(true);
    expect(atracaoNaBusca('', 'Qualquer')).toBe(true);
  });
});

describe('sugeridasPelaClaquete', () => {
  it('a key escrita no meio da claquete sugere a atração ("VC NO BBB 2 A 11/12" → Big Brother Brasil)', () => {
    expect(sugeridasPelaClaquete('VC NO BBB 2 A 11/12', ATRACOES, keysDe)).toEqual(['Big Brother Brasil']);
  });
  it('só a palavra inteira: a key dentro de outra palavra não conta', () => {
    expect(sugeridasPelaClaquete('BBBX 11/12', ATRACOES, keysDe)).toEqual([]);
  });
  it('a key mais longa vem primeiro', () => {
    expect(sugeridasPelaClaquete('CINE BBB 11/12', ATRACOES, keysDe)).toEqual(['Cine BBB', 'Big Brother Brasil']);
  });
  it('a leitura da claquete que o app já faz vem antes, sem repetir, e só as atrações da lista', () => {
    expect(sugeridasPelaClaquete('CINE BBB 11/12', ATRACOES, keysDe, ['Big Brother Brasil', 'Fora da Lista'])).toEqual(['Big Brother Brasil', 'Cine BBB']);
  });
  it('#365: a key curta (menos de 3 letras) no meio da claquete não sugere; no começo, sugere como hoje', () => {
    expect(sugeridasPelaClaquete('CHAMADA MV 11/12', ATRACOES, keysDe)).toEqual([]);
    expect(sugeridasPelaClaquete('MV 11/12', ATRACOES, keysDe)).toEqual(['Mais Você']);
    // a de 3 letras ou mais, no meio, continua
    expect(sugeridasPelaClaquete('CHAMADA BBB 11/12', ATRACOES, keysDe)).toEqual(['Big Brother Brasil']);
  });
  it('a claquete vazia não sugere nada', () => {
    expect(sugeridasPelaClaquete('', ATRACOES, keysDe)).toEqual([]);
  });
});

describe('categoriaSugerida', () => {
  const CATEGORIAS: Record<string, string> = { 'Big Brother Brasil': 'Reality', 'Cine BBB': 'Filme', 'Festa na Praça': 'Reality', 'Domingo Show': '' };
  const categoriaDe = (n: string) => CATEGORIAS[n] ?? '';
  it('a mais comum entre as parecidas; incerta quando alguma discorda', () => {
    expect(categoriaSugerida(['Cine BBB', 'Big Brother Brasil', 'Festa na Praça'], categoriaDe)).toEqual({ valor: 'Reality', aviso: '2 das 3 atrações parecidas são desta categoria.' });
  });
  it('firme quando duas ou mais concordam e nenhuma discorda', () => {
    expect(categoriaSugerida(['Big Brother Brasil', 'Festa na Praça', 'Domingo Show'], categoriaDe)).toEqual({ valor: 'Reality' });
  });
  it('no empate, a da primeira; sem categoria, sem palpite', () => {
    expect(categoriaSugerida(['Cine BBB', 'Big Brother Brasil'], categoriaDe)?.valor).toBe('Filme');
    expect(categoriaSugerida(['Big Brother Brasil'], categoriaDe)).toEqual({ valor: 'Reality', aviso: 'Só uma atração parecida é desta categoria.' });
    expect(categoriaSugerida(['Domingo Show'], categoriaDe)).toBeUndefined();
    expect(categoriaSugerida([], categoriaDe)).toBeUndefined();
  });
});
