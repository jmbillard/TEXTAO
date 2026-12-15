import { describe, expect, it } from 'vitest';
import type { FilmeLido, PaginaDaPrevia } from '../src/dados/armazenamento';
import { montarFileiras } from '../src/filmes/fileiras';
import { faixasDoVeu, fileirasDaPrevia, ladoDaPagina, posicaoNasFileiras, rolagemMinima, trechoDaFileira } from '../src/filmes/fileiraDaVez';

const filme = (titulo: string, sessao: string, poster: number | null): FilmeLido => ({ titulo, sessao, poster, data: '04/01/2027', ano: 2020, inedito: false }) as FilmeLido;
const caixa = (x: number, y: number) => ({ x, y, width: 100, height: 150 });
const coluna = (x: number, y: number) => ({ x, y: y - 50, width: 100, height: 230 });
/** Uma página fictícia: três pôsteres em cima e dois embaixo (a Sessão da Tarde), cada um com a coluna dele. */
const pagina = (numero: number, filmes: FilmeLido[], extra: Partial<PaginaDaPrevia> = {}): PaginaDaPrevia => ({
  numero,
  util: numero - 1,
  estado: 'lida',
  erro: '',
  filmes,
  sessoes: [],
  posteres: [caixa(100, 100), caixa(300, 100), caixa(500, 100), caixa(100, 400), caixa(300, 400)].map((c) => ({ caixa: c, coluna: coluna(c.x, c.y) })),
  vagas: [],
  tamanho: { width: 1000, height: 700 },
  fileiraDeCima: [0, 1, 2],
  ...extra,
});

describe('o pôster sem filme', () => {
  it('ganha um card na fileira do pôster dele, no lugar dele', () => {
    const f = montarFileiras(pagina(2, [filme('KONG', 'SUPERCINE', 0), filme('RIVAIS', 'TELA QUENTE', 2), filme('TARDE UM', 'SESSÃO DA TARDE', 3)]));
    expect(f.cima.map((it) => [it.tipo, it.i])).toEqual([['filme', 0], ['completar', 1], ['filme', 1]]);
    expect(f.baixo.map((it) => [it.tipo, it.i])).toEqual([['filme', 2], ['completar', 4]]);
  });

  it('o pôster do filme que a pessoa tirou da página não ganha o card (R3)', () => {
    const p = pagina(2, [filme('KONG', 'SUPERCINE', 0), filme('RIVAIS', 'TELA QUENTE', 2), filme('TARDE UM', 'SESSÃO DA TARDE', 3), filme('TARDE DOIS', 'SESSÃO DA TARDE', 4)]);
    p.posteres[1] = { ...p.posteres[1], doFilmeTirado: true };
    expect(montarFileiras(p).cima.map((it) => it.tipo)).toEqual(['filme', 'filme']);
  });

  it('numa página de uma fileira só, fica em cima', () => {
    const f = montarFileiras(pagina(2, [filme('KONG', 'SUPERCINE', 0)], { fileiraDeCima: [] }));
    expect(f.cima.map((it) => it.tipo)).toEqual(['filme', 'completar', 'completar', 'completar', 'completar']);
    expect(f.baixo).toEqual([]);
  });
});

describe('uma fileira por vez', () => {
  const todos = (n: number) => pagina(n, [0, 1, 2].map((k) => filme(`F${k}`, 'SUPERCINE', k)).concat([filme('T3', 'SESSÃO DA TARDE', 3), filme('T4', 'SESSÃO DA TARDE', 4)]));
  const soEmCima = (n: number) => pagina(n, [0, 1, 2].map((k) => filme(`G${k}`, 'SUPERCINE', k)), { posteres: [caixa(100, 100), caixa(300, 100), caixa(500, 100)].map((c) => ({ caixa: c })), fileiraDeCima: [] });

  it('as fileiras com card, página por página; a fileira sem card fica de fora, e a página que não foi lida também; a com erro de leitura é uma parada só', () => {
    const paginas = [todos(2), soEmCima(3), { ...todos(4), estado: 'erro' as const }, todos(5)];
    expect(fileirasDaPrevia(paginas).map((f) => `${f.util}:${f.lado}`)).toEqual(['1:cima', '1:baixo', '2:cima', '3:cima', '4:cima', '4:baixo']);
  });

  it('a anterior e a próxima pulam o que não tem card e param na página com erro', () => {
    const paginas = [todos(2), soEmCima(3), { ...todos(4), estado: 'erro' as const }, todos(5)];
    const fileiras = fileirasDaPrevia(paginas);
    expect(posicaoNasFileiras(fileiras, paginas, 3, 'cima')).toMatchObject({ k: 2, total: 6, anterior: { numero: 2, lado: 'baixo' }, proxima: { numero: 4, lado: 'cima', erro: true } });
    expect(posicaoNasFileiras(fileiras, paginas, 4, 'cima')).toMatchObject({ k: 3, anterior: { numero: 3, lado: 'cima' }, proxima: { numero: 5, lado: 'cima' } });
    expect(posicaoNasFileiras(fileiras, paginas, 5, 'baixo')).toMatchObject({ k: 5, proxima: null });
    expect(posicaoNasFileiras(fileiras, paginas, 2, 'cima')).toMatchObject({ k: 0, anterior: null });
    // a página sem card embaixo começa pelo lado que tem
    expect(ladoDaPagina(fileiras, 3, 'baixo')).toBe('cima');
    expect(ladoDaPagina(fileiras, 2, 'baixo')).toBe('baixo');
  });
});

describe('o véu da fileira que não está na vez', () => {
  it('uma faixa por fileira, do cabeçalho à legenda, com o limite no vão entre as colunas', () => {
    // as colunas de cima vão de 50 a 280; as de baixo, de 350 a 580: o limite fica em 315
    expect(faixasDoVeu(pagina(2, []))).toEqual({ cima: { topo: 50 / 700, pe: 315 / 700 }, baixo: { topo: 315 / 700, pe: 580 / 700 } });
  });

  it('com as colunas uma sobre a outra, o limite cai no vão entre os pôsteres, e nenhum pôster é cortado', () => {
    const p = pagina(2, []);
    p.posteres = p.posteres.map((po, k) => ({ ...po, coluna: k < 3 ? { ...po.coluna!, height: 320 } : po.coluna }));
    const f = faixasDoVeu(p)!;
    expect(f.cima.pe * 700).toBe(325);
    expect(f.cima.pe * 700).toBeGreaterThanOrEqual(250);
    expect(f.baixo.topo * 700).toBeLessThanOrEqual(400);
  });

  it('a página de uma fileira só não tem véu; a fileira vai com as colunas inteiras', () => {
    const p = pagina(2, [], { fileiraDeCima: [] });
    expect(faixasDoVeu(p)).toBeNull();
    expect(trechoDaFileira(p, 'cima')).toEqual({ topo: 50 / 700, pe: 580 / 700 });
  });

  it('a página rola o mínimo para a fileira da vez ficar inteira acima da barra', () => {
    expect(rolagemMinima({ topo: 100, pe: 600 }, 8, 800)).toBe(0);
    expect(rolagemMinima({ topo: 300, pe: 900 }, 8, 800)).toBe(100);
    expect(rolagemMinima({ topo: -40, pe: 300 }, 8, 800)).toBe(-48);
    // maior que a tela: o topo à vista
    expect(rolagemMinima({ topo: 100, pe: 1200 }, 8, 800)).toBe(92);
  });
});
