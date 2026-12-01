import { describe, expect, it } from 'vitest';
import { bateNaBusca, palavrasDaBusca, telaNaBusca, temAsPalavras } from '../src/modelo/buscaDasProducoes.ts';
import { PRACAS_DE_FABRICA } from '../src/modelo/pracas.ts';
import type { CardDaProducao, TelaDeProducoes } from '../src/modelo/producoesPorPraca.ts';

/* #350: a busca das Produções filtra na visualização escolhida (o Kanban e a Lista): as mesmas praças e colunas, só
   com os cards que batem, mais as entregues antigas que a busca do servidor trouxe, na coluna Entregue. */

const card = (id: string, campos: Partial<CardDaProducao> = {}): CardDaProducao => ({
  id,
  claquete: `Claquete ${id}`,
  atracao: '',
  praca: 'SP',
  etapa: 'entrada',
  marcador: '',
  designers: [],
  artes: { aProduzir: null, entregues: 0 },
  alta: false,
  prazo: null,
  semCard: false,
  entregaEm: null,
  ...campos,
});

const tela = (...cards: CardDaProducao[]): TelaDeProducoes => ({
  entregueDias: 3,
  voce: { designer: null },
  blocos: ['SP', 'RJ'].map((praca) => ({
    praca,
    nome: praca,
    colunas: { entrada: cards.filter((c) => c.praca === praca && c.etapa === 'entrada'), produzindo: cards.filter((c) => c.praca === praca && c.etapa === 'produzindo'), entregue: cards.filter((c) => c.praca === praca && c.etapa === 'entregue') },
  })),
});

const ids = (t: TelaDeProducoes) => Object.fromEntries(t.blocos.map((b) => [b.praca, { entrada: b.colunas.entrada.map((c) => c.id), produzindo: b.colunas.produzindo.map((c) => c.id), entregue: b.colunas.entregue.map((c) => c.id) }]));

describe('a regra das palavras (a mesma do servidor)', () => {
  it('cada palavra pelo começo de uma palavra, sem caixa, acento e pontuação', () => {
    expect(temAsPalavras(palavrasDaBusca('FESTA praca'), ['Festa na Praça 04/12'])).toBe(true);
    expect(temAsPalavras(palavrasDaBusca('esta'), ['Festa na Praça'])).toBe(false);
    expect(temAsPalavras(palavrasDaBusca('cc'), ['VT COPA FEM(CCXP)'])).toBe(true);
    expect(palavrasDaBusca('  ')).toEqual([]);
  });
  it('no card: a claquete, a atração, os designers, o redator, o editor e as campanhas', () => {
    const c = card('a', { claquete: 'Jogo 4/12', atracao: 'Futebol', designers: ['Lia Moraes'], redator: 'Dora Lins', editor: 'Edu Lopes', campanhas: [{ id: 'k', nome: 'Verão' }] });
    for (const t of ['jogo', 'futebol', 'lia', 'dora', 'edu', 'verao', 'jogo lia']) expect(bateNaBusca(c, t), t).toBe(true);
    expect(bateNaBusca(c, 'jogo zeca')).toBe(false);
  });
});

describe('a tela na busca (#350)', () => {
  const sp = card('sp-festa', { claquete: 'Festa 4/12' });
  const sp2 = card('sp-jogo', { claquete: 'Jogo 4/12', etapa: 'produzindo' });
  const rj = card('rj-festa', { claquete: 'Festa RJ 4/12', praca: 'RJ', etapa: 'entregue' });
  const t = tela(sp, sp2, rj);

  it('as mesmas praças e colunas, só com os cards que batem', () => {
    const n = telaNaBusca(t, (c) => bateNaBusca(c, 'festa'), [], PRACAS_DE_FABRICA);
    expect(n.blocos.map((b) => b.praca)).toEqual(['SP', 'RJ']);
    expect(ids(n)).toEqual({ SP: { entrada: ['sp-festa'], produzindo: [], entregue: [] }, RJ: { entrada: [], produzindo: [], entregue: ['rj-festa'] } });
  });

  it('as entregues antigas que a busca do servidor trouxe entram na coluna Entregue da praça delas', () => {
    const antiga = card('sp-antiga', { claquete: 'Festa 20/11', etapa: 'entregue', entregaEm: '2026-11-21T15:00:00Z' });
    const n = telaNaBusca(t, (c) => bateNaBusca(c, 'festa'), [antiga, sp], PRACAS_DE_FABRICA);
    expect(ids(n).SP).toEqual({ entrada: ['sp-festa'], produzindo: [], entregue: ['sp-antiga'] });
  });

  it('o que o servidor achou e está na tela fica, mesmo sem bater aqui (o servidor manda)', () => {
    const n = telaNaBusca(t, () => false, [sp2], PRACAS_DE_FABRICA);
    expect(ids(n).SP).toEqual({ entrada: [], produzindo: ['sp-jogo'], entregue: [] });
  });

  it('nada bate: as praças ficam, vazias', () => {
    const n = telaNaBusca(t, (c) => bateNaBusca(c, 'zzz'), [], PRACAS_DE_FABRICA);
    expect(n.blocos.map((b) => b.praca)).toEqual(['SP', 'RJ']);
    expect(n.blocos.every((b) => !b.colunas.entrada.length && !b.colunas.produzindo.length && !b.colunas.entregue.length)).toBe(true);
  });
});
