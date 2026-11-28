import { describe, expect, it } from 'vitest';
import { blocosDaDecupagem } from '../src/modelo/blocosDaDecupagem';

/* Os blocos de decupagem (#228): as linhas do roteiro com o bloco e o timecode viram a lista da lateral do roteiro
   aberto, em ordem, com a entrada, a saída e a observação. */

const linhas = (...textos: string[]) => textos.map((texto, i) => ({ texto, onde: i * 10 }));

describe('os blocos de decupagem (#228)', () => {
  it('lê o bloco, a entrada e a saída, com hífen', () => {
    expect(blocosDaDecupagem(linhas('BL 01 - 00:08:23:18 - 00:08:29:20'))).toEqual([{ bloco: 1, rotulo: 'BL 01', entrada: '00:08:23:18', saida: '00:08:29:20', observacao: '', onde: 0 }]);
  });

  it('sem a saída, com a observação depois do timecode', () => {
    expect(blocosDaDecupagem(linhas('BL 03 - 00:03:39:26 no palco'))).toEqual([{ bloco: 3, rotulo: 'BL 03', entrada: '00:03:39:26', saida: '', observacao: 'no palco', onde: 0 }]);
  });

  it('aceita "BL1", "BL 01", "bl 2", o travessão, o meia-risca e sem separador', () => {
    const lidos = blocosDaDecupagem(linhas('BL1 00:00:01:00', 'BL 01 – 00:00:02:00 – 00:00:03:00', 'bl 2 — 00:00:04:00—00:00:05:10', 'BL02: 00:00:06:00 a 00:00:07:00'));
    expect(lidos.map((b) => [b.rotulo, b.entrada, b.saida])).toEqual([
      ['BL 01', '00:00:01:00', ''],
      ['BL 01', '00:00:02:00', '00:00:03:00'],
      ['BL 02', '00:00:04:00', '00:00:05:10'],
      ['BL 02', '00:00:06:00', '00:00:07:00'],
    ]);
  });

  it('a observação depois da saída, sem o separador na frente', () => {
    expect(blocosDaDecupagem(linhas('BL 12 - 01:02:03:04 - 01:02:05:06 - abraço da mãe'))[0]).toMatchObject({ bloco: 12, rotulo: 'BL 12', observacao: 'abraço da mãe' });
  });

  it('em ordem, pela ordem do texto, com o lugar de cada linha; vários na mesma linha', () => {
    const lidos = blocosDaDecupagem(linhas('LOC: HOJE TEM FESTA', 'BL 04 - 00:10:00:00', 'Sonora: BL 02 - 00:01:00:00 - 00:01:04:00 e BL 05 - 00:20:00:00 fim da fala'));
    expect(lidos.map((b) => [b.rotulo, b.onde, b.observacao])).toEqual([
      ['BL 04', 10, ''],
      ['BL 02', 20, 'e'],
      ['BL 05', 20, 'fim da fala'],
    ]);
  });

  it('cada linha do trecho conta à parte (a quebra de linha dentro do parágrafo)', () => {
    expect(blocosDaDecupagem(linhas('BL 01 - 00:00:01:00 abre\nBL 02 - 00:00:02:00 fecha')).map((b) => [b.rotulo, b.observacao])).toEqual([
      ['BL 01', 'abre'],
      ['BL 02', 'fecha'],
    ]);
  });

  it('só o timecode no formato HH:MM:SS:FF; o resto não é bloco', () => {
    expect(blocosDaDecupagem(linhas('BL 01 - 08:23:18', 'BL 01 - 00:08:23', 'BLOCO 01 - 00:08:23:18', 'TABLET 00:08:23:18', 'BL - 00:08:23:18', 'BL 01 sem timecode', 'BL 01 - 0:08:23:18'))).toEqual([]);
  });

  it('sem texto, nada', () => {
    expect(blocosDaDecupagem([])).toEqual([]);
    expect(blocosDaDecupagem(linhas(''))).toEqual([]);
  });
});
