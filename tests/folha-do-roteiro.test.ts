/* A folha do roteiro no editor (#257): a folha única ou as páginas A4, a preferência e as quebras. */
import { describe, expect, it } from 'vitest';
import { CHAVE_DA_FOLHA, folhaDe, medidasDoA4, paginasAte, quebrasDasFolhas, recusaDaFolha } from '../src/modelo/folhaDoRoteiro';

describe('a escolha da folha', () => {
  it('a folha única de fábrica; vale unica ou a4', () => {
    expect(folhaDe(undefined)).toBe('unica');
    expect(folhaDe({ [CHAVE_DA_FOLHA]: 'a4' })).toBe('a4');
    expect(folhaDe({ [CHAVE_DA_FOLHA]: 'carta' })).toBe('unica');
    expect(recusaDaFolha('a4')).toBe('');
    expect(recusaDaFolha('unica')).toBe('');
    expect(recusaDaFolha({})).not.toBe('');
  });
});

describe('as páginas A4', () => {
  it('a altura na proporção do A4 e a margem de 2,5 cm, pela largura', () => {
    expect(medidasDoA4(630)).toEqual({ altura: 891, margem: 75, respiro: 28 });
  });

  // páginas de 1000 de altura, 100 de margem e 20 de respiro: a área da primeira vai de 100 a 900; a da segunda, de
  // 1120 a 1920
  const m = { altura: 1000, margem: 100, respiro: 20 };

  it('o bloco que passa do fim da área vai para o alto da página seguinte', () => {
    const { quebras, fim } = quebrasDasFolhas([300, 300, 300, 300], 150, m);
    // 150 → 450 → 750; o terceiro (750 a 1050) passa de 900: vai para 1120
    expect(quebras).toEqual([{ antes: 2, altura: 370 }]);
    expect(fim).toBe(1120 + 300 + 300);
  });

  it('o que cabe não quebra; muitas páginas quebram uma vez cada', () => {
    expect(quebrasDasFolhas([100, 100], 150, m).quebras).toEqual([]);
    const { quebras } = quebrasDasFolhas(Array(30).fill(100), 100, m);
    expect(quebras.map((q) => q.antes)).toEqual([8, 16, 24]);
  });

  it('o bloco maior que a página fica onde está (não se parte um parágrafo)', () => {
    const { quebras, fim } = quebrasDasFolhas([1500, 100], 100, m);
    // o grande começa a página e passa para a área da seguinte; o de depois continua dali
    expect(quebras).toEqual([]);
    expect(fim).toBe(1700);
  });

  it('as páginas cobrem a folha até o fim do que está nela', () => {
    expect(paginasAte(500, m)).toBe(1);
    // o pé da folha na margem de baixo da primeira: nada de página em branco
    expect(paginasAte(950, m)).toBe(1);
    expect(paginasAte(1500, m)).toBe(2);
    expect(paginasAte(0, m)).toBe(1);
  });
});
