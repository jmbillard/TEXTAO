import { describe, expect, it } from 'vitest';
import { ondeOCliqueCai, type CaixaDoTrecho } from '../src/modelo/cliqueNoVazio';

/* O clique no vazio da folha (19/12/2026): o cursor vai ao trecho mais perto, como num editor de texto. */

const caixa = (esq: number, dir: number, topo: number, base: number): CaixaDoTrecho => ({ esq, dir, topo, base });

describe('o clique no vazio, no Texto', () => {
  // três trechos de largura inteira, com vãos de 20 px
  const texto = [caixa(100, 700, 0, 60), caixa(100, 700, 80, 120), caixa(100, 700, 140, 200)];
  it('à direita da linha: o ponto do trecho, trazido para dentro (o fim da linha)', () => {
    expect(ondeOCliqueCai(760, 100, texto)).toEqual({ trecho: 1, x: 699, y: 100 });
  });
  it('na margem dos rótulos: o começo da linha', () => {
    expect(ondeOCliqueCai(20, 30, texto)).toEqual({ trecho: 0, x: 101, y: 30 });
  });
  it('no vão entre dois trechos: o fim do de cima', () => {
    expect(ondeOCliqueCai(400, 70, texto)).toEqual({ trecho: 0, fim: true });
  });
  it('logo embaixo do último: o fim dele; mais embaixo: uma linha nova', () => {
    expect(ondeOCliqueCai(400, 205, texto)).toEqual({ trecho: 2, fim: true });
    expect(ondeOCliqueCai(400, 400, texto)).toEqual({ linhaNova: true });
  });
  it('acima do primeiro: o começo dele', () => {
    expect(ondeOCliqueCai(400, -30, texto)).toEqual({ trecho: 0, x: 400, y: 1 });
  });
  it('sem trecho, nada', () => {
    expect(ondeOCliqueCai(0, 0, [])).toBeNull();
  });
});

describe('o clique no vazio, nas Colunas', () => {
  // a TRILHA curta na coluna do áudio, a EDIÇÃO longa na do vídeo, o LOCUTOR na linha seguinte do áudio
  const colunas = [caixa(0, 400, 0, 200), caixa(420, 800, 0, 40), caixa(0, 400, 220, 300), caixa(420, 800, 220, 280)];
  it('no vão embaixo da TRILHA, na coluna do áudio: o fim da TRILHA', () => {
    expect(ondeOCliqueCai(600, 120, colunas)).toEqual({ trecho: 1, fim: true });
  });
  it('na coluna do vídeo, na mesma altura: o ponto da EDIÇÃO', () => {
    expect(ondeOCliqueCai(200, 120, colunas)).toEqual({ trecho: 0, x: 200, y: 120 });
  });
  it('no vão entre as colunas: a coluna mais perto', () => {
    expect(ondeOCliqueCai(415, 250, colunas)).toEqual({ trecho: 3, x: 421, y: 250 });
  });
});
