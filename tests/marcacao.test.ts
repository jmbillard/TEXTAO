import { describe, expect, it } from 'vitest';
import { alternarMarca, ateOMaximo, marcarTrecho } from '../src/modelo/marcacao';

const ORDEM = ['a', 'b', 'c', 'd', 'e'];

describe('marcar vários itens (#599)', () => {
  it('o Ctrl + clique põe o item na marcação, ou tira', () => {
    expect(alternarMarca(['a'], 'c')).toEqual(['a', 'c']);
    expect(alternarMarca(['a', 'c'], 'a')).toEqual(['c']);
  });

  it('o Shift + clique soma o trecho da última clicada até ali, para os dois lados, sem repetir', () => {
    expect(marcarTrecho(['a'], ORDEM, 'b', 'd')).toEqual(['a', 'b', 'c', 'd']);
    expect(marcarTrecho(['c'], ORDEM, 'd', 'b')).toEqual(['c', 'b', 'd']);
  });

  it('sem a última clicada, o Shift + clique só alterna; com ela fora da lista, marca só o item', () => {
    expect(marcarTrecho(['a'], ORDEM, null, 'a')).toEqual([]);
    expect(marcarTrecho([], ORDEM, 'z', 'c')).toEqual(['c']);
  });

  it('o lote vai até o máximo, com as que entraram primeiro, e diz que passou', () => {
    expect(ateOMaximo(['a', 'b', 'c'], 2)).toEqual({ marcadas: ['a', 'b'], passou: true });
    expect(ateOMaximo(['a', 'b'], 2)).toEqual({ marcadas: ['a', 'b'], passou: false });
  });
});
