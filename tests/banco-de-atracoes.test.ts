import { describe, expect, it } from 'vitest';
import { CHAVE_DA_FORMA_DA_FILA, FORMAS_DA_FILA, buscarNoBancoDeAtracoes, formaDaFila, gruposDoBanco, linhaDaAtracao, recusaDaFormaDaFila } from '../src/modelo/bancoDeAtracoes';

/* O banco de atrações (#510), na Fila: a forma de ver lembrada por pessoa, os grupos pela categoria (com "sem categoria"
   no fim), a busca no banco inteiro e o dado secundário de cada atração. Nomes e keys inventados. */

const atracao = (id: string, nome: string, categoria: string, ...keys: string[]) => ({ id, nome, categoria, keys: keys.map((key, i) => ({ id: `${id}k${i}`, key })) });
const BANCO = [
  atracao('a1', 'Flor de Sal', 'Novela', 'FLOR', 'FDS'),
  atracao('a2', 'Arena Total', 'Esporte', 'ARENA'),
  atracao('a3', 'Café com Prosa', '', 'CAFE'),
  atracao('a4', 'Domingo de Festa', 'Variedades', 'DOMFESTA'),
  atracao('a5', 'Vento Norte', 'Novela', 'VENTO'),
  atracao('a6', 'Bate-Papo', 'Talk show'),
];

describe('a forma de ver a Fila (#510)', () => {
  it('a fila sem escolha; o banco quando a pessoa escolheu', () => {
    expect(FORMAS_DA_FILA).toEqual(['fila', 'banco']);
    expect(formaDaFila({})).toBe('fila');
    expect(formaDaFila({ [CHAVE_DA_FORMA_DA_FILA]: 'banco' })).toBe('banco');
    expect(formaDaFila({ [CHAVE_DA_FORMA_DA_FILA]: 'quadro' })).toBe('fila');
  });

  it('o servidor recusa a forma desconhecida', () => {
    expect(recusaDaFormaDaFila('banco')).toBeNull();
    expect(recusaDaFormaDaFila('fila')).toBeNull();
    expect(recusaDaFormaDaFila('quadro')).toMatch(/desconhecida/);
    expect(recusaDaFormaDaFila(null)).toMatch(/desconhecida/);
  });
});

describe('os grupos do banco (#510)', () => {
  it('pela categoria, na ordem das opções do campo, as de fora depois e "sem categoria" no fim', () => {
    const grupos = gruposDoBanco(BANCO, ['Novela', 'Esporte', 'Variedades', 'Filme']);
    expect(grupos.map((g) => [g.categoria, g.atracoes.map((a) => a.nome)])).toEqual([
      ['Novela', ['Flor de Sal', 'Vento Norte']],
      ['Esporte', ['Arena Total']],
      ['Variedades', ['Domingo de Festa']],
      ['Talk show', ['Bate-Papo']],
      ['sem categoria', ['Café com Prosa']],
    ]);
  });
});

describe('a busca no banco (#510)', () => {
  it('pelo nome, pela categoria e pelas keys, sem caixa e sem acento, em ordem alfabética', () => {
    expect(buscarNoBancoDeAtracoes(BANCO, 'cafe').map((a) => a.nome)).toEqual(['Café com Prosa']);
    expect(buscarNoBancoDeAtracoes(BANCO, 'NOVELA').map((a) => a.nome)).toEqual(['Flor de Sal', 'Vento Norte']);
    expect(buscarNoBancoDeAtracoes(BANCO, 'fds').map((a) => a.nome)).toEqual(['Flor de Sal']);
    expect(buscarNoBancoDeAtracoes(BANCO, 'zzz')).toEqual([]);
  });

  it('sem termo, nada (a grade fica)', () => {
    expect(buscarNoBancoDeAtracoes(BANCO, '  ')).toEqual([]);
  });
});

describe('o dado secundário (#510)', () => {
  it('as keys, como a claquete começa; sem key, vazio', () => {
    expect(linhaDaAtracao(BANCO[0])).toBe('FLOR · FDS');
    expect(linhaDaAtracao(BANCO[5])).toBe('');
  });
});
