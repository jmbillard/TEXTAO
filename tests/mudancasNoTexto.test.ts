import { describe, expect, it } from 'vitest';
import { mudancaNaClaquete, mudancasNoTexto, trechosDoTextoGuardado } from '../src/modelo/mudancasNoTexto';
import { textoParaAprovar } from '../src/modelo/aprovacao';

/* O que mudou no texto desde a leitura do aprovador (#460, decisão 4): por trecho e por palavra, contado na faixa e
   marcado no próprio texto. Textos inventados. */

describe('as mudanças no texto desde a leitura (#460)', () => {
  it('sem mudança, nada', () => {
    expect(mudancasNoTexto(['A BRASA DECIDE.', 'OITO CHURRASQUEIROS.'], ['A BRASA DECIDE.', 'OITO CHURRASQUEIROS.'])).toEqual([]);
  });

  it('a palavra que entrou num trecho: o lugar dela no texto de agora', () => {
    const [m, ...resto] = mudancasNoTexto(['Policial arromba porta'], ['Policial arromba a porta']);
    expect(resto).toEqual([]);
    expect(m).toEqual({ n: 1, tipo: 'mudou', trecho: 0, entrou: [[17, 18]], saiu: [] });
  });

  it('a palavra que saiu fica riscada no lugar de onde saiu', () => {
    expect(mudancasNoTexto(['NESTE SÁBADO, A BRASA DECIDE.'], ['NESTE SÁBADO, A BRASA.'])).toEqual([{ n: 1, tipo: 'mudou', trecho: 0, entrou: [[16, 22]], saiu: [{ em: 16, texto: 'BRASA DECIDE.' }] }]);
  });

  it('a troca de palavras: o que saiu antes do que entrou, no mesmo lugar', () => {
    expect(mudancasNoTexto(['NO DOMINGO ANIMADO.'], ['NESTE DOMINGO, NO DOMINGO ANIMADO.'])).toEqual([{ n: 1, tipo: 'mudou', trecho: 0, entrou: [[0, 5], [6, 14]], saiu: [] }]);
    expect(mudancasNoTexto(['A BRASA DECIDE'], ['A PANELA DECIDE'])).toEqual([{ n: 1, tipo: 'mudou', trecho: 0, entrou: [[2, 8]], saiu: [{ em: 2, texto: 'BRASA' }] }]);
  });

  it('o trecho novo conta inteiro; o que saiu inteiro fica no lugar dele, antes do trecho seguinte', () => {
    expect(mudancasNoTexto(['UM', 'DOIS'], ['UM', 'DOIS', 'TRÊS'])).toEqual([{ n: 1, tipo: 'novo', trecho: 2 }]);
    expect(mudancasNoTexto(['UM', 'DOIS', 'TRÊS'], ['UM', 'TRÊS'])).toEqual([{ n: 1, tipo: 'saiu', antesDo: 1, textos: ['DOIS'] }]);
    expect(mudancasNoTexto(['UM', 'DOIS'], ['UM'])).toEqual([{ n: 1, tipo: 'saiu', antesDo: null, textos: ['DOIS'] }]);
  });

  it('cada mudança tem o número dela, na ordem do texto (as setas da faixa andam por ele)', () => {
    const ms = mudancasNoTexto(['NO DOMINGO ANIMADO.', 'arromba porta', 'FIM'], ['NESTE DOMINGO, NO DOMINGO ANIMADO.', 'arromba a porta', 'FIM', 'A SÉRIE.']);
    expect(ms.map((m) => [m.n, m.tipo])).toEqual([[1, 'mudou'], [2, 'mudou'], [3, 'novo']]);
  });

  it('trechos que saíram e entraram juntos são o mesmo trecho mudado; os que sobram entram ou saem inteiros', () => {
    const ms = mudancasNoTexto(['A', 'B C', 'Z'], ['A', 'B D', 'E', 'Z']);
    expect(ms).toEqual([
      { n: 1, tipo: 'mudou', trecho: 1, entrou: [[2, 3]], saiu: [{ em: 2, texto: 'C' }] },
      { n: 2, tipo: 'novo', trecho: 2 },
    ]);
  });

  it('o trecho trocado por outro que não se parece com ele: o novo entra inteiro e o velho sai inteiro', () => {
    expect(mudancasNoTexto(['UM', 'A BRASA', 'FIM'], ['UM', 'CAPITAL POR DENTRO.', 'FIM'])).toEqual([
      { n: 1, tipo: 'novo', trecho: 1 },
      { n: 2, tipo: 'saiu', antesDo: 2, textos: ['A BRASA'] },
    ]);
  });

  it('o texto guardado na aprovação (tipo|texto por linha) volta a ser a lista dos trechos', () => {
    const doc = { type: 'doc', content: [{ type: 'paragraph', attrs: { tipo: 'locucao' }, content: [{ type: 'text', text: 'A | BRASA' }] }, { type: 'paragraph', attrs: { tipo: 'edicao' }, content: [{ type: 'text', text: '00:02  Cenas' }] }] };
    expect(trechosDoTextoGuardado(textoParaAprovar(doc))).toEqual(['A | BRASA', '00:02 Cenas']);
    expect(trechosDoTextoGuardado('')).toEqual([]);
  });

  it('a claquete que mudou: a praça e a duração, de antes para agora', () => {
    expect(mudancaNaClaquete({ praca: 'RJ', duracaoAlvoSeg: 30 }, { praca: 'RJ', duracaoAlvoSeg: 45 })).toBe("duração 30'' → 45''");
    expect(mudancaNaClaquete({ praca: 'RJ', duracaoAlvoSeg: 30 }, { praca: 'SP', duracaoAlvoSeg: 30 })).toBe('praça RJ → SP');
    expect(mudancaNaClaquete({ praca: 'RJ', duracaoAlvoSeg: null }, { praca: 'SP', duracaoAlvoSeg: 30 })).toBe("praça RJ → SP · duração sem → 30''");
    expect(mudancaNaClaquete({ praca: 'RJ', duracaoAlvoSeg: 30 }, { praca: 'RJ', duracaoAlvoSeg: 30 })).toBe('');
  });
});
