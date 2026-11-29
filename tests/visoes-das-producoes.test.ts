import { describe, expect, it } from 'vitest';
import { CHAVE_DA_VISAO, VISAO_DE_FABRICA, cargaDoGrupo, comQuem, gruposPorAtracao, gruposPorDesigner, recusaDaVisao, todosOsCards, visaoDe, type GrupoDasProducoes } from '../src/modelo/visoesDasProducoes.ts';
import { blocosDasProducoes, type CardDaProducao } from '../src/modelo/producoesPorPraca.ts';
import { PRACAS_DE_FABRICA } from '../src/modelo/pracas.ts';

/* #223: as Produções vistas também por designer e por atração, em grupos empilhados ou em raias. As regras são puras: os
   grupos, a carga de cada um e a escolha guardada por pessoa. */

const card = (id: string, over: Partial<CardDaProducao> = {}): CardDaProducao => ({
  id, claquete: id, atracao: '', praca: 'G5', etapa: 'entrada', marcador: '', designers: [], artes: { aProduzir: null, entregues: 0 }, alta: false, prazo: null, semCard: false, entregaEm: null, ...over,
});
const ids = (g: GrupoDasProducoes) => g.secoes.map((s) => [s.nome, s.cards.map((c) => c.id)]);
const AGORA = Date.parse('2026-11-29T15:00:00Z');

describe('a escolha da visão, guardada por pessoa', () => {
  it('sem escolha, a Lista empilhada', () => {
    expect(visaoDe(undefined)).toEqual(VISAO_DE_FABRICA);
    expect(VISAO_DE_FABRICA).toEqual({ visao: 'lista', layout: 'empilhado' });
    expect(visaoDe({ [CHAVE_DA_VISAO]: { visao: 'designer', layout: 'raias' } })).toEqual({ visao: 'designer', layout: 'raias' });
  });

  it('a lembrada que não vale conta como nenhuma; a recusa diz o que mandar', () => {
    for (const ruim of [null, 'designer', { visao: 'designer' }, { visao: 'pessoa', layout: 'raias' }, { visao: 'atracao', layout: 'grade' }, { visao: 'lista', layout: 'raias', mais: 1 }, []]) {
      expect(visaoDe({ [CHAVE_DA_VISAO]: ruim }), JSON.stringify(ruim)).toEqual(VISAO_DE_FABRICA);
      expect(recusaDaVisao(ruim), JSON.stringify(ruim)).not.toBe('');
    }
    for (const visao of ['lista', 'designer', 'atracao']) for (const layout of ['empilhado', 'raias']) expect(recusaDaVisao({ visao, layout })).toBe('');
  });
});

describe('todos os cards da tela', () => {
  it('de todos os blocos e colunas, cada um uma vez só', () => {
    const tela = { entregueDias: 3, voce: { designer: null }, blocos: blocosDasProducoes([card('a'), card('b', { etapa: 'entregue' }), card('vt', { claquete: 'VT Festa' }), card('f', { filme: true })], PRACAS_DE_FABRICA) };
    expect(todosOsCards(tela).map((c) => c.id).sort()).toEqual(['a', 'b', 'f', 'vt']);
  });
});

describe('por designer', () => {
  const cards = [
    card('semA', { prazo: '2026-12-02T15:00:00.000Z' }),
    card('filmeSem', { filme: true }),
    card('liaA', { designers: ['Lia Moraes'], etapa: 'produzindo' }),
    card('duas', { designers: ['Dora Lima', 'Lia Moraes'] }),
    card('doraEntregue', { designers: ['Dora Lima'], etapa: 'entregue', entregaEm: '2026-11-28T15:00:00.000Z' }),
    card('doraEntregueHoje', { designers: ['dora lima'], etapa: 'entregue', entregaEm: '2026-11-29T12:00:00.000Z' }),
    card('filmeDora', { filme: true, designers: ['Dora Lima'] }),
    card('vtLia', { claquete: 'RIO VT Convenção', designers: ['Lia Moraes'] }),
    card('vtSem', { claquete: 'VT Upfront' }),
    card('abel', { designers: ['Abel Souza'] }),
  ];

  it('o Sem designer sempre primeiro, com os filmes sem designer à parte; você depois; os outros pelo nome; os VTs no fim', () => {
    const g = gruposPorDesigner(cards, 'Lia Moraes', PRACAS_DE_FABRICA);
    expect(g.map((x) => [x.tipo, x.nome])).toEqual([
      ['sem-designer', 'Sem designer'],
      ['designer', 'Lia Moraes'],
      ['designer', 'Abel Souza'],
      ['designer', 'Dora Lima'],
      ['vts', 'VTs'],
    ]);
    expect(ids(g[0])).toEqual([['Produções', ['semA']], ['Filmes sem designer', ['filmeSem']]]);
    expect(g[0].secoes.map((s) => s.chave)).toEqual(['producoes', 'filmes']);
    expect(g[4].nota).toBe('acionistas, reuniões e eventos');
  });

  it('a Produção de vários designers aparece uma vez só, no grupo do primeiro; o filme com designer fica com ele', () => {
    const g = gruposPorDesigner(cards, 'Lia Moraes', PRACAS_DE_FABRICA);
    const dora = g.find((x) => x.nome === 'Dora Lima')!;
    expect(ids(dora)).toEqual([['', ['duas', 'filmeDora']]]);
    expect(dora.designer).toBe('Dora Lima');
    expect(ids(g.find((x) => x.nome === 'Lia Moraes')!)).toEqual([['', ['liaA']]]);
    const todos = g.flatMap((x) => [...x.secoes.flatMap((s) => s.cards), ...x.entregues]).map((c) => c.id);
    expect(todos.sort()).toEqual(cards.map((c) => c.id).sort());
  });

  it('o VT fica só no grupo dos VTs (como o bloco do #217), também o que tem designer', () => {
    const g = gruposPorDesigner(cards, 'Lia Moraes', PRACAS_DE_FABRICA);
    expect(ids(g.at(-1)!)).toEqual([['', ['vtLia', 'vtSem']]]);
  });

  it('os entregues à parte, do mais novo para o mais velho; o mesmo designer sem caixa nem acento num grupo só', () => {
    const g = gruposPorDesigner(cards, null, PRACAS_DE_FABRICA);
    const dora = g.find((x) => x.nome === 'Dora Lima')!;
    expect(dora.entregues.map((c) => c.id)).toEqual(['doraEntregueHoje', 'doraEntregue']);
    // sem você, os designers só pelo nome
    expect(g.map((x) => x.nome)).toEqual(['Sem designer', 'Abel Souza', 'Dora Lima', 'Lia Moraes', 'VTs']);
  });

  it('sem nenhum card, os grupos fixos ficam (o Sem designer e os VTs), vazios', () => {
    const g = gruposPorDesigner([], 'Lia Moraes', PRACAS_DE_FABRICA);
    expect(g.map((x) => x.tipo)).toEqual(['sem-designer', 'vts']);
    expect(g[0].secoes.map((s) => s.cards.length)).toEqual([0, 0]);
  });

  it('"com" diz os outros designers do card, fora o do grupo', () => {
    expect(comQuem(card('x', { designers: ['Dora Lima', 'Lia Moraes', 'Enzo Prado'] }), 'dora lima')).toEqual(['Lia Moraes', 'Enzo Prado']);
    expect(comQuem(card('x', { designers: ['Dora Lima'] }), 'Dora Lima')).toEqual([]);
  });
});

describe('por atração', () => {
  const CATEGORIAS: Record<string, string> = { 'Vale do Sol': 'Novelas', 'Coração de Ferro': 'Novelas', 'Copa do Brasil': 'Esportes', 'Sessão da Tarde': 'Filmes' };
  const categoriaDe = (a: string) => CATEGORIAS[a] ?? '';
  const cards = [
    card('vale1', { atracao: 'Vale do Sol', prazo: '2026-12-01T15:00:00.000Z' }),
    card('vale2', { atracao: 'Vale do Sol', designers: ['Lia Moraes'], prazo: '2026-11-30T15:00:00.000Z' }),
    card('cora', { atracao: 'Coração de Ferro' }),
    card('copa', { atracao: 'Copa do Brasil' }),
    card('copaEntregue', { atracao: 'Copa do Brasil', etapa: 'entregue', entregaEm: '2026-11-28T15:00:00.000Z' }),
    card('filme', { atracao: 'Operação Litoral', filme: true }),
    card('sessao', { atracao: 'Sessão da Tarde', filme: true }),
    card('semCat', { atracao: 'Show Novo' }),
    card('semAtracao'),
    card('vt', { claquete: 'VT Upfront', atracao: 'Comercial' }),
  ];

  it('os grupos são as categorias pelo nome; depois os Filmes, as sem categoria e os VTs', () => {
    const g = gruposPorAtracao(cards, categoriaDe, PRACAS_DE_FABRICA);
    expect(g.map((x) => [x.tipo, x.nome])).toEqual([
      ['categoria', 'Esportes'],
      ['categoria', 'Novelas'],
      ['filmes', 'Filmes'],
      ['sem-categoria', 'Sem categoria'],
      ['vts', 'VTs'],
    ]);
  });

  it('as atrações dentro, pelo nome, com os cards na ordem do prazo; o filme de categoria "Filmes" fica no grupo dos filmes', () => {
    const g = gruposPorAtracao(cards, categoriaDe, PRACAS_DE_FABRICA);
    expect(ids(g[1])).toEqual([['Coração de Ferro', ['cora']], ['Vale do Sol', ['vale2', 'vale1']]]);
    expect(ids(g[2])).toEqual([['Operação Litoral', ['filme']], ['Sessão da Tarde', ['sessao']]]);
    expect(ids(g[3])).toEqual([['Show Novo', ['semCat']], ['sem atração', ['semAtracao']]]);
    expect(ids(g[4])).toEqual([['Comercial', ['vt']]]);
    expect(g[0].entregues.map((c) => c.id)).toEqual(['copaEntregue']);
    expect(ids(g[0])).toEqual([['Copa do Brasil', ['copa']]]);
  });

  it('a categoria sem caixa nem acento é uma só', () => {
    const g = gruposPorAtracao([card('a', { atracao: 'A' }), card('b', { atracao: 'B' })], (a) => (a === 'A' ? 'Variedades' : 'variedades '), PRACAS_DE_FABRICA);
    expect(g.filter((x) => x.tipo === 'categoria').map((x) => [x.nome, ids(x)])).toEqual([['Variedades', [['A', ['a']], ['B', ['b']]]]]);
  });

  it('cada card uma vez só', () => {
    const g = gruposPorAtracao(cards, categoriaDe, PRACAS_DE_FABRICA);
    const todos = g.flatMap((x) => [...x.secoes.flatMap((s) => s.cards), ...x.entregues]).map((c) => c.id);
    expect(todos.sort()).toEqual(cards.map((c) => c.id).sort());
  });
});

describe('a carga de cada grupo', () => {
  it('o total, as em andamento, as atrasadas (só pelo prazo) e as partes da barrinha', () => {
    const g = gruposPorDesigner(
      [
        card('a', { designers: ['Dora Lima'], prazo: '2026-11-28T15:00:00.000Z' }),
        card('b', { designers: ['Dora Lima'], etapa: 'produzindo', prazo: '2026-11-29T12:00:00.000Z' }),
        card('c', { designers: ['Dora Lima'], etapa: 'produzindo' }),
        card('d', { designers: ['Dora Lima'] }),
        card('e', { designers: ['Dora Lima'], etapa: 'entregue', prazo: '2026-11-20T12:00:00.000Z' }),
      ],
      null,
      PRACAS_DE_FABRICA,
    ).find((x) => x.nome === 'Dora Lima')!;
    expect(cargaDoGrupo(g, AGORA)).toEqual({ total: 5, andamento: 4, atrasadas: 2, produzindo: 1, entrada: 1 });
  });
});
