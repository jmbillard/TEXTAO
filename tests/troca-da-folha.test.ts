/* A troca Coluna ⇄ Página do editor (#393): as contas do corte, da separação e da rolagem ancorada. */
import { describe, expect, it } from 'vitest';
import { blocoAVista, DURACAO_DA_TROCA, deslocamentoDasFolhas, quadrosDaFolha, quadrosDoBloco } from '../src/modelo/trocaDaFolha';

describe('o bloco à vista (a âncora da rolagem)', () => {
  const blocos = [
    { topo: -300, fim: -100 },
    { topo: -100, fim: 40 },
    { topo: 40, fim: 200 },
  ];

  it('é o primeiro que ainda passa da linha do alto da tela (embaixo do topo preso)', () => {
    expect(blocoAVista(blocos, 64)).toBe(2);
    expect(blocoAVista(blocos, 0)).toBe(1);
    expect(blocoAVista(blocos, -400)).toBe(0);
  });

  it('com a tela abaixo do texto, o último; sem blocos, nenhum', () => {
    expect(blocoAVista(blocos, 900)).toBe(2);
    expect(blocoAVista([], 0)).toBe(-1);
  });
});

describe('quanto cada folha anda', () => {
  const folhas = [
    { topo: 0, altura: 1000 },
    { topo: 1030, altura: 1000 },
    { topo: 2060, altura: 1000 },
  ];

  it('a folha anda junto com os blocos que estão nela (o primeiro bloco dela)', () => {
    const blocos = [
      { topo: 120, dy: 0 },
      { topo: 600, dy: 0 },
      { topo: 1150, dy: -180 },
      { topo: 1500, dy: -180 },
      { topo: 2180, dy: -390 },
    ];
    expect(deslocamentoDasFolhas(folhas, blocos)).toEqual([0, -180, -390]);
  });

  it('a folha sem bloco nenhum (o pé, a decupagem) anda como a de cima', () => {
    expect(deslocamentoDasFolhas(folhas, [{ topo: 120, dy: 0 }, { topo: 1150, dy: -180 }])).toEqual([0, -180, -180]);
    expect(deslocamentoDasFolhas(folhas, [])).toEqual([0, 0, 0]);
  });
});

describe('os quadros da troca', () => {
  it('dura de 250 a 400 ms', () => {
    expect(DURACAO_DA_TROCA).toBeGreaterThanOrEqual(250);
    expect(DURACAO_DA_TROCA).toBeLessThanOrEqual(400);
  });

  it('Coluna → Página: primeiro o corte aparece com a folha parada; depois os pedaços se afastam e a borda da página aparece', () => {
    const q = quadrosDaFolha('separar', -180, 0);
    expect(q[0]).toMatchObject({ offset: 0, y: -180, corte: 0, borda: 0 });
    const corte = q.find((x) => x.corte === 1)!;
    expect(corte.y).toBe(-180);
    expect(corte.borda).toBe(0);
    expect(corte.offset).toBeGreaterThan(0);
    expect(corte.offset).toBeLessThan(0.5);
    expect(q[q.length - 1]).toMatchObject({ offset: 1, y: 0, corte: 0, borda: 1 });
    expect(q.map((x) => x.offset)).toEqual([...q.map((x) => x.offset)].sort((a, b) => a - b));
  });

  it('Página → Coluna: as páginas se aproximam primeiro, e a emenda some quando se juntam', () => {
    const q = quadrosDaFolha('juntar', 0, -180);
    expect(q[0]).toMatchObject({ offset: 0, y: 0, corte: 0, borda: 1 });
    const juntas = q.find((x) => x.y === -180)!;
    expect(juntas.offset).toBeLessThan(1);
    expect(juntas.borda).toBe(0);
    expect(q[q.length - 1]).toMatchObject({ offset: 1, y: -180, corte: 0, borda: 0 });
  });

  it('o bloco anda com a folha dele, nos mesmos tempos', () => {
    const f = quadrosDaFolha('separar', -180, 0);
    const b = quadrosDoBloco('separar', -180);
    expect(b.map((x) => [x.offset, x.y])).toEqual(f.map((x) => [x.offset, x.y]));
    expect(b[b.length - 1].y).toBe(0);
    expect(quadrosDoBloco('juntar', 240)[0].y).toBe(240);
    expect(quadrosDoBloco('juntar', 240).at(-1)!.y).toBe(0);
  });
});
