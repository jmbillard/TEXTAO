/* A grade dos pontos da folha (#460): a linha de base da primeira linha e a medida no pixel do aparelho. */
import { describe, expect, it } from 'vitest';
import { linhaDeBase, noPixel } from '../src/modelo/gradeDosPontos';

describe('a grade dos pontos', () => {
  it('a fonte no meio da entrelinha: a base fica a uma subida do alto dela', () => {
    expect(linhaDeBase({ entrelinha: 30, subida: 16, descida: 4 })).toBe(21);
    expect(linhaDeBase({ entrelinha: 30, subida: 30, descida: 0 })).toBe(30);
  });

  it('a medida cai num pixel do aparelho, sem alternar entre os vizinhos', () => {
    expect(noPixel(10.3, 1)).toBe(10);
    expect(noPixel(10.3, 2)).toBe(10.5);
    expect(noPixel(10.74, 2)).toBe(10.5);
  });
});
