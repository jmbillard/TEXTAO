import { describe, expect, it } from 'vitest';
import { colunaDoTipo, gradeDasColunas, gruposDasColunas, timecodeInteiro, timecodesDoTrecho } from '../src/modelo/trecho';

/* As colunas do roteiro de TV (#187): cada tipo de trecho vai para o vídeo ou para o áudio, e a locação ocupa a linha
   inteira. É uma visão do mesmo documento. */

describe('a coluna de cada tipo de trecho', () => {
  it('arte, edição e produção no vídeo', () => {
    expect((['arte', 'edicao', 'producao'] as const).map(colunaDoTipo)).toEqual(['video', 'video', 'video']);
  });

  it('locução, sonora, trilha e para o locutor no áudio', () => {
    expect((['locucao', 'sonora', 'trilha', 'locutor'] as const).map(colunaDoTipo)).toEqual(['audio', 'audio', 'audio', 'audio']);
  });

  it('a locação na linha inteira, por cima das duas colunas', () => {
    expect(colunaDoTipo('locacao')).toBe('linha');
  });

  it('o texto sem tipo fica no áudio, com o que se lê; o comentário, no vídeo, com as notas', () => {
    expect(colunaDoTipo('texto')).toBe('audio');
    expect(colunaDoTipo('comentario')).toBe('video');
  });
});

/* Os grupos das colunas (#193): a mesma regra monta a grade na folha e a tabela do .docx. Um grupo junta o vídeo e o
   áudio que andam lado a lado; o vídeo que vem depois de um áudio abre um grupo novo, e a locação é uma linha só dela. */
describe('os grupos das colunas', () => {
  it('o vídeo e o áudio seguidos andam juntos; o vídeo depois do áudio abre outro grupo', () => {
    expect(gruposDasColunas(['edicao', 'trilha', 'locucao', 'arte', 'locucao'])).toEqual([
      { tipo: 'par', video: [0], audio: [1, 2] },
      { tipo: 'par', video: [3], audio: [4] },
    ]);
  });

  it('P35 (teste de uso, 20/12/2026): o vídeo depois do áudio entra no grupo que ainda não tem vídeo, ao lado da locução', () => {
    expect(gruposDasColunas(['locucao', 'arte'])).toEqual([{ tipo: 'par', video: [1], audio: [0] }]);
    expect(gruposDasColunas(['locucao', 'arte', 'locucao', 'edicao'])).toEqual([
      { tipo: 'par', video: [1], audio: [0, 2] },
      { tipo: 'par', video: [3], audio: [] },
    ]);
    // a divisão pedida continua valendo
    expect(gruposDasColunas(['locucao', 'arte'], [false, true])).toEqual([
      { tipo: 'par', video: [], audio: [0] },
      { tipo: 'par', video: [1], audio: [] },
    ]);
  });

  it('a locação fecha o grupo e ocupa a linha inteira', () => {
    expect(gruposDasColunas(['locacao', 'arte', 'arte', 'locucao', 'locacao', 'locucao'])).toEqual([
      { tipo: 'linha', trecho: 0 },
      { tipo: 'par', video: [1, 2], audio: [3] },
      { tipo: 'linha', trecho: 4 },
      { tipo: 'par', video: [], audio: [5] },
    ]);
  });

  it('o áudio sozinho e o vídeo sozinho são grupos com a outra coluna vazia', () => {
    expect(gruposDasColunas(['locucao', 'sonora'])).toEqual([{ tipo: 'par', video: [], audio: [0, 1] }]);
    expect(gruposDasColunas(['arte'])).toEqual([{ tipo: 'par', video: [0], audio: [] }]);
    expect(gruposDasColunas([])).toEqual([]);
  });
});

describe('a grade das colunas na folha', () => {
  it('cada trecho na linha e na coluna dele; o último da coluna mais curta estica até o fim do grupo', () => {
    const { lugares, vazios } = gradeDasColunas(['locacao', 'edicao', 'trilha', 'locucao', 'sonora', 'arte', 'locucao']);
    expect(lugares).toEqual([
      { linha: 1, coluna: 'linha', vao: 1, abre: true, fecha: true },
      { linha: 2, coluna: 'video', vao: 3, abre: true, fecha: true },
      { linha: 2, coluna: 'audio', vao: 1, abre: true, fecha: false },
      { linha: 3, coluna: 'audio', vao: 1, abre: false, fecha: false },
      { linha: 4, coluna: 'audio', vao: 1, abre: false, fecha: true },
      { linha: 5, coluna: 'video', vao: 1, abre: true, fecha: true },
      { linha: 5, coluna: 'audio', vao: 1, abre: true, fecha: true },
    ]);
    expect(vazios).toEqual([]);
  });

  it('a coluna sem trecho no grupo vira uma célula vazia, depois do último trecho do grupo', () => {
    const { lugares, vazios } = gradeDasColunas(['locucao', 'locucao', 'locacao', 'arte']);
    expect(lugares.map((l) => [l.linha, l.coluna, l.vao])).toEqual([
      [1, 'audio', 1],
      [2, 'audio', 1],
      [3, 'linha', 1],
      [4, 'video', 1],
    ]);
    expect(vazios).toEqual([
      { linha: 1, coluna: 'video', vao: 2, depoisDo: 1 },
      { linha: 4, coluna: 'audio', vao: 1, depoisDo: 3 },
    ]);
  });

  it('o degrau do trecho (#460) pula alturas: ele começa ao lado do trecho do outro lado, e o alto vazio vira célula', () => {
    // vídeo: três edições; áudio: a locução no degrau 1 (ao lado da segunda edição) e a sonora logo depois
    const { lugares, vazios } = gradeDasColunas(['edicao', 'edicao', 'edicao', 'locucao', 'sonora'], [], [0, 0, 0, 1, 0]);
    expect(lugares.map((l) => [l.linha, l.coluna, l.vao, l.abre])).toEqual([
      [1, 'video', 1, true],
      [2, 'video', 1, false],
      [3, 'video', 1, false],
      [2, 'audio', 1, false],
      [3, 'audio', 1, false],
    ]);
    expect(vazios).toEqual([{ linha: 1, coluna: 'audio', vao: 1, depoisDo: 4 }]);
    // o degrau no último do vídeo estica a divisão
    expect(gradeDasColunas(['arte', 'locucao', 'locucao'], [], [2, 0, 0]).lugares.map((l) => [l.linha, l.vao])).toEqual([
      [3, 1],
      [1, 1],
      [2, 2],
    ]);
  });
});

describe('a divisão e o TC da sonora (#460)', () => {
  it('o trecho que abre uma divisão começa um grupo, mesmo no meio do áudio', () => {
    expect(gruposDasColunas(['edicao', 'locucao', 'locucao'], [false, false, true])).toEqual([
      { tipo: 'par', video: [0], audio: [1] },
      { tipo: 'par', video: [], audio: [2] },
    ]);
  });

  it('o TC vira o ponto inteiro (HH:MM:SS:FF), com a origem; o "aos" fica fora', () => {
    expect(timecodeInteiro('03.59')).toBe('00:03:59:00');
    expect(timecodeInteiro('01:02:03')).toBe('01:02:03:00');
    expect(timecodeInteiro('00:12:41:08')).toBe('00:12:41:08');
    expect(timecodesDoTrecho('(Cap.77/bl03) 03.59 Valdecy: nosso banco.')).toEqual([{ tc: '00:03:59:00', origem: 'Cap.77/bl03', ini: 0, fim: 19 }]);
    expect(timecodesDoTrecho("Entra aos 1'20'' a trilha.")).toEqual([]);
  });
});
