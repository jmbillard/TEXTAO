import { describe, expect, it } from 'vitest';
import { bolinhasQueCabem, quemAparece } from '../src/modelo/bolinhasQueCabem';

const cabem = (espaco: number) => bolinhasQueCabem({ espaco, largura: 28, passo: 27 });
const mostra = (n: number, cabem: number) => {
  const { visiveis, resto } = quemAparece(Array.from({ length: n }, (_, i) => i), cabem);
  return [visiveis.length, resto];
};

describe('as bolinhas de quem está com a fila aberta', () => {
  it('conta as que cabem inteiras, uma a cada passo', () => {
    expect([28, 54, 55, 81, 82, 136, 163].map(cabem)).toEqual([1, 1, 2, 2, 3, 5, 6]);
  });
  it('com a folga negativa, na dúvida cabe uma a menos', () => {
    const naDuvida = (espaco: number) => bolinhasQueCabem({ espaco, largura: 28, passo: 27, folga: -0.5 });
    expect([135.53, 136, 136.4, 136.5].map(naDuvida)).toEqual([4, 4, 4, 5]);
  });
  it('sem lugar nenhum, ainda fica uma', () => {
    expect([-40, 0, 27].map(cabem)).toEqual([1, 1, 1]);
  });
  it('mostra todos quando cabem, até cinco', () => {
    expect([mostra(1, 1), mostra(3, 3), mostra(5, 5), mostra(5, 40)]).toEqual([[1, 0], [3, 0], [5, 0], [5, 0]]);
  });
  it('com mais gente do que lugar, o "+N" ocupa uma das bolinhas', () => {
    expect([mostra(3, 2), mostra(5, 4), mostra(8, 3), mostra(6, 6), mostra(8, 40)]).toEqual([[1, 2], [3, 2], [2, 6], [5, 1], [5, 3]]);
  });
  it('no pior caso, uma bolinha só: a do colega ou a contagem', () => {
    expect([mostra(1, 1), mostra(5, 1)]).toEqual([[1, 0], [0, 5]]);
  });
});
