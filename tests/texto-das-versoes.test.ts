// @vitest-environment node
/* #506: o texto de cada versão guardada é tirado uma vez só (exportar o roteiro inteiro por versão, a cada leitura da
   lista, deixava o servidor parado meio segundo a cada card aberto). Roteiros e textos inventados. */
import { describe, expect, it } from 'vitest';
// @ts-expect-error módulo JS sem tipos
import { memoDoTextoDasVersoes } from '../servidor/texto-das-versoes.mjs';

const versao = (n: number, criado_em = `2026-12-0${n}T10:00:00.000Z`) => ({ n, criado_em });

describe('a marca do texto das versões (#506)', () => {
  it('tira o texto de cada versão uma vez só; o mesmo texto dá a mesma marca', () => {
    const calculadas: string[] = [];
    const memo = memoDoTextoDasVersoes({ calcular: (_meta: string, doc: string) => (calculadas.push(doc), doc.toUpperCase()) });
    const lidas: number[] = [];
    const ler = (n: number, doc: string) => () => (lidas.push(n), { meta: '{}', doc });
    const lista = () => [memo.marca('rotA', versao(1), ler(1, 'um')), memo.marca('rotA', versao(2), ler(2, 'um')), memo.marca('rotA', versao(3), ler(3, 'dois'))];
    const primeira = lista();
    expect(primeira[0]).toBe(primeira[1]);
    expect(primeira[1]).not.toBe(primeira[2]);
    expect(lista()).toEqual(primeira);
    expect(calculadas).toEqual(['um', 'um', 'dois']);
    // o JSON da versão só é lido na primeira vez
    expect(lidas).toEqual([1, 2, 3]);
  });

  it('o roteiro criado de novo com o mesmo id (outra data) não usa a marca de antes; a que não lê vale só por ela', () => {
    let vez = 0;
    const memo = memoDoTextoDasVersoes({ calcular: (_m: string, doc: string) => (vez++, doc === 'quebrado' ? null : doc) });
    const a = memo.marca('rotB', versao(1), () => ({ meta: '{}', doc: 'antes' }));
    const b = memo.marca('rotB', versao(1, '2026-12-07T11:00:00.000Z'), () => ({ meta: '{}', doc: 'depois' }));
    expect(a).not.toBe(b);
    expect(vez).toBe(2);
    expect(memo.marca('rotB', versao(2), () => ({ meta: '{}', doc: 'quebrado' }))).toBe('#2');
    expect(memo.marca('rotB', versao(3), () => undefined)).toBe('#3');
  });

  it('lembra só até o limite (as mais antigas saem primeiro)', () => {
    let vez = 0;
    const memo = memoDoTextoDasVersoes({ calcular: () => (vez++, 'x'), limite: 2 });
    const ler = () => ({ meta: '{}', doc: '{}' });
    for (const n of [1, 2, 3]) memo.marca('rotC', versao(n), ler);
    expect(vez).toBe(3);
    memo.marca('rotC', versao(3), ler);
    expect(vez).toBe(3);
    memo.marca('rotC', versao(1), ler);
    expect(vez).toBe(4);
  });
});
