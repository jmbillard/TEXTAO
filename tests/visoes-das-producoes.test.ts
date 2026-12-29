import { describe, expect, it } from 'vitest';
import { CHAVE_DA_VISAO, VISAO_DE_FABRICA, blocosDosGrupos, cargaDoGrupo, comQuem, gruposPorAtracao, gruposPorDesigner, gruposPorPraca, recusaDaVisao, todosOsCards, visaoDe, type GrupoDasProducoes } from '../src/modelo/visoesDasProducoes.ts';
import { blocosDasProducoes, siglaDoBloco, type CardDaProducao } from '../src/modelo/producoesPorPraca.ts';
import { PRACAS_DE_FABRICA } from '../src/modelo/pracas.ts';

/* #223: as Produções vistas também por designer e por atração, em grupos empilhados ou em raias. As regras são puras: os
   grupos, a carga de cada um e a escolha guardada por pessoa. */

const card = (id: string, over: Partial<CardDaProducao> = {}): CardDaProducao => ({
  id, claquete: id, atracao: '', praca: 'G5', etapa: 'entrada', marcador: '', designers: [], artes: { aProduzir: null, entregues: 0 }, alta: false, prazo: null, semCard: false, entregaEm: null, ...over,
});
const ids = (g: GrupoDasProducoes) => g.secoes.map((s) => [s.nome, s.cards.map((c) => c.id)]);
const AGORA = Date.parse('2026-11-29T15:00:00Z');

describe('a escolha da visão, guardada por pessoa (#239: a visualização e o agrupamento, independentes)', () => {
  it('sem escolha, o Kanban por praça (a tela de sempre)', () => {
    expect(visaoDe(undefined)).toEqual(VISAO_DE_FABRICA);
    expect(VISAO_DE_FABRICA).toEqual({ visualizacao: 'kanban', agrupamento: 'praca' });
    expect(visaoDe({ [CHAVE_DA_VISAO]: { visualizacao: 'lista', agrupamento: 'designer' } })).toEqual({ visualizacao: 'lista', agrupamento: 'designer' });
  });

  it('as 6 combinações valem', () => {
    for (const visualizacao of ['lista', 'kanban']) for (const agrupamento of ['praca', 'designer', 'atracao']) {
      expect(recusaDaVisao({ visualizacao, agrupamento })).toBe('');
      expect(visaoDe({ [CHAVE_DA_VISAO]: { visualizacao, agrupamento } })).toEqual({ visualizacao, agrupamento });
    }
  });

  it('a escolha antiga do #223 vira a nova: a Lista de antes era o Kanban por praça; o empilhado, a Lista; as raias, o Kanban', () => {
    const de = (visao: string, layout: string) => visaoDe({ [CHAVE_DA_VISAO]: { visao, layout } });
    expect(de('lista', 'empilhado')).toEqual({ visualizacao: 'kanban', agrupamento: 'praca' });
    expect(de('lista', 'raias')).toEqual({ visualizacao: 'kanban', agrupamento: 'praca' });
    expect(de('designer', 'empilhado')).toEqual({ visualizacao: 'lista', agrupamento: 'designer' });
    expect(de('atracao', 'raias')).toEqual({ visualizacao: 'kanban', agrupamento: 'atracao' });
  });

  it('a lembrada que não vale conta como nenhuma; a recusa diz o que mandar (a antiga não se grava mais)', () => {
    for (const ruim of [null, 'designer', { visualizacao: 'lista' }, { visualizacao: 'quadro', agrupamento: 'praca' }, { visualizacao: 'lista', agrupamento: 'pessoa' }, { visualizacao: 'lista', agrupamento: 'praca', mais: 1 }, [], { visao: 'pessoa', layout: 'raias' }]) {
      expect(visaoDe({ [CHAVE_DA_VISAO]: ruim }), JSON.stringify(ruim)).toEqual(VISAO_DE_FABRICA);
      expect(recusaDaVisao(ruim), JSON.stringify(ruim)).not.toBe('');
    }
    expect(recusaDaVisao({ visao: 'designer', layout: 'raias' })).not.toBe('');
  });
});

describe('por praça (#239): os blocos de hoje como grupos, para a Lista', () => {
  it('um grupo por bloco, na ordem dos blocos (a da pessoa), com os das praças sem opção (#282: Filmes, VTs); os entregues à parte', () => {
    const blocos = blocosDasProducoes([card('a', { praca: 'SP' }), card('b', { praca: 'SP', etapa: 'produzindo', prazo: '2026-11-30T15:00:00.000Z' }), card('e', { praca: 'SP', etapa: 'entregue', entregaEm: '2026-11-28T12:00:00.000Z' }), card('f', { daPrevia: true }), card('vt', { claquete: 'VT Festa' })], PRACAS_DE_FABRICA);
    const g = gruposPorPraca(blocos);
    expect(g.map((x) => [x.chave, x.tipo, x.nome, x.nota ?? ''])).toEqual(blocos.map((b) => [b.praca, b.semOpcao ? 'sem-opcao' : 'praca', siglaDoBloco(b), b.nome === siglaDoBloco(b) ? '' : b.nome]));
    const sp = g.find((x) => x.chave === 'SP')!;
    expect(ids(sp)).toEqual([['', ['b', 'a']]]);
    expect(sp.entregues.map((c) => c.id)).toEqual(['e']);
    expect(ids(g.find((x) => x.chave === 'FILMES')!)).toEqual([['', ['f']]]);
    expect(g.find((x) => x.chave === 'FILMES')!.nome).toBe('Filmes');
  });
});

describe('o Kanban por designer e por atração (#239): uma faixa de colunas por grupo', () => {
  it('cada grupo vira um bloco com as colunas da etapa, na ordem dos grupos; o título e a nota do grupo', () => {
    const g = gruposPorDesigner([card('a', { designers: ['Dora Lima'] }), card('b', { designers: ['Dora Lima'], etapa: 'produzindo' }), card('e', { designers: ['Dora Lima'], etapa: 'entregue', entregaEm: '2026-11-28T12:00:00.000Z' }), card('s'), card('vt', { claquete: 'VT Festa' })], null);
    const b = blocosDosGrupos(g);
    expect(b.map((x) => [x.praca, siglaDoBloco(x), x.nome])).toEqual([
      ['sem-designer', 'Sem designer', 'Sem designer'],
      ['designer:DORA LIMA', 'Dora Lima', 'Dora Lima'],
    ]);
    const dora = b[1];
    expect([dora.colunas.entrada, dora.colunas.produzindo, dora.colunas.entregue].map((cs) => cs.map((c) => c.id))).toEqual([['a'], ['b'], ['e']]);
    // #350: o VT sem designer fica no Sem designer (os Filmes e os VTs são praças, não grupos, por designer)
    expect(b[0].colunas.entrada.map((c) => c.id).sort()).toEqual(['s', 'vt']);
  });
});

describe('todos os cards da tela', () => {
  it('de todos os blocos e colunas, cada um uma vez só', () => {
    const tela = { entregueDias: 3, voce: { designer: null }, blocos: blocosDasProducoes([card('a'), card('b', { etapa: 'entregue' }), card('vt', { claquete: 'VT Festa' }), card('f', { daPrevia: true })], PRACAS_DE_FABRICA) };
    expect(todosOsCards(tela).map((c) => c.id).sort()).toEqual(['a', 'b', 'f', 'vt']);
  });
});

describe('por designer', () => {
  const cards = [
    card('semA', { prazo: '2026-12-02T15:00:00.000Z' }),
    card('filmeSem', { daPrevia: true }),
    card('liaA', { designers: ['Lia Moraes'], etapa: 'produzindo' }),
    card('duas', { designers: ['Dora Lima', 'Lia Moraes'] }),
    card('doraEntregue', { designers: ['Dora Lima'], etapa: 'entregue', entregaEm: '2026-11-28T15:00:00.000Z' }),
    card('doraEntregueHoje', { designers: ['dora lima'], etapa: 'entregue', entregaEm: '2026-11-29T12:00:00.000Z' }),
    card('filmeDora', { daPrevia: true, designers: ['Dora Lima'] }),
    card('sessaoDora', { filme: true, designers: ['Dora Lima'] }),
    card('vtLia', { claquete: 'RIO VT Convenção', designers: ['Lia Moraes'] }),
    card('vtSem', { claquete: 'VT Upfront' }),
    card('abel', { designers: ['Abel Souza'] }),
  ];

  it('o Sem designer sempre primeiro; você depois; os outros pelo nome; os Filmes e os VTs não são grupos (#350)', () => {
    const g = gruposPorDesigner(cards, 'Lia Moraes');
    expect(g.map((x) => [x.tipo, x.nome])).toEqual([
      ['sem-designer', 'Sem designer'],
      ['designer', 'Lia Moraes'],
      ['designer', 'Abel Souza'],
      ['designer', 'Dora Lima'],
    ]);
    // o filme e o VT sem designer ficam no Sem designer
    expect(ids(g[0]).flatMap(([, cs]) => cs).sort()).toEqual(['filmeSem', 'semA', 'vtSem']);
  });

  it('#363: a Produção de vários designers aparece no grupo de cada um; o card da sessão ligado ao filme fica com o designer', () => {
    const g = gruposPorDesigner(cards, 'Lia Moraes');
    const dora = g.find((x) => x.nome === 'Dora Lima')!;
    expect(ids(dora).flatMap(([, cs]) => cs).sort()).toEqual(['duas', 'filmeDora', 'sessaoDora']);
    expect(dora.designer).toBe('Dora Lima');
    expect(ids(g.find((x) => x.nome === 'Lia Moraes')!).flatMap(([, cs]) => cs).sort()).toEqual(['duas', 'liaA', 'vtLia']);
    // cada card em algum grupo; o de dois designers, nos dois
    const todos = g.flatMap((x) => [...x.secoes.flatMap((s) => s.cards), ...x.entregues]).map((c) => c.id);
    expect(todos.sort()).toEqual([...cards.map((c) => c.id), 'duas'].sort());
  });

  it('#363: a contagem de cada grupo conta o card uma vez por designer; o mesmo designer repetido no card, uma vez só', () => {
    const g = gruposPorDesigner([card('x', { designers: ['Dora Lima', 'Lia Moraes', 'dora lima'], etapa: 'produzindo' }), card('y', { designers: ['Lia Moraes'] })], null);
    expect(g.map((x) => [x.nome, cargaDoGrupo(x, AGORA).total])).toEqual([
      ['Sem designer', 0],
      ['Dora Lima', 1],
      ['Lia Moraes', 2],
    ]);
    // no Kanban, o bloco de cada um tem o card na coluna dele
    const b = blocosDosGrupos(g);
    expect(b.map((x) => [x.praca, x.colunas.produzindo.map((c) => c.id)])).toEqual([
      ['sem-designer', []],
      ['designer:DORA LIMA', ['x']],
      ['designer:LIA MORAES', ['x']],
    ]);
  });

  it('#350: o card de filme e o de VT vão para o designer que pegou; sem designer, para o Sem designer', () => {
    const g = gruposPorDesigner(cards, 'Lia Moraes');
    const onde = (id: string) => g.find((x) => x.secoes.some((s) => s.cards.some((c) => c.id === id)))?.nome;
    expect([onde('filmeDora'), onde('vtLia'), onde('filmeSem'), onde('vtSem')]).toEqual(['Dora Lima', 'Lia Moraes', 'Sem designer', 'Sem designer']);
  });

  it('os entregues à parte, do mais novo para o mais velho; o mesmo designer sem caixa nem acento num grupo só', () => {
    const g = gruposPorDesigner(cards, null);
    const dora = g.find((x) => x.nome === 'Dora Lima')!;
    expect(dora.entregues.map((c) => c.id)).toEqual(['doraEntregueHoje', 'doraEntregue']);
    // sem você, os designers só pelo nome
    expect(g.map((x) => x.nome)).toEqual(['Sem designer', 'Abel Souza', 'Dora Lima', 'Lia Moraes']);
  });

  it('sem nenhum card, o Sem designer fica, vazio', () => {
    const g = gruposPorDesigner([], 'Lia Moraes');
    expect(g.map((x) => x.tipo)).toEqual(['sem-designer']);
    expect(g.every((x) => !x.secoes.length && !x.entregues.length)).toBe(true);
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
    card('filme', { atracao: 'Operação Litoral', daPrevia: true }),
    card('sessao', { atracao: 'Sessão da Tarde', filme: true }),
    card('semCat', { atracao: 'Show Novo' }),
    card('semAtracao'),
    card('vt', { claquete: 'VT Upfront', atracao: 'Comercial' }),
  ];

  it('os grupos são as categorias pelo nome; depois as sem categoria; os Filmes e os VTs não são grupos (#350)', () => {
    const g = gruposPorAtracao(cards, categoriaDe);
    expect(g.map((x) => [x.tipo, x.nome])).toEqual([
      ['categoria', 'Esportes'],
      ['categoria', 'Filmes'],
      ['categoria', 'Novelas'],
      ['sem-categoria', 'Sem categoria'],
    ]);
  });

  it('as atrações dentro, pelo nome, com os cards na ordem do prazo; o filme e o VT na categoria da atração deles (#350)', () => {
    const g = gruposPorAtracao(cards, categoriaDe);
    expect(ids(g[2])).toEqual([['Coração de Ferro', ['cora']], ['Vale do Sol', ['vale2', 'vale1']]]);
    expect(ids(g[1])).toEqual([['Sessão da Tarde', ['sessao']]]);
    expect(ids(g[3])).toEqual([['Comercial', ['vt']], ['Operação Litoral', ['filme']], ['Show Novo', ['semCat']], ['Sem atração', ['semAtracao']]]);
    expect(g[0].entregues.map((c) => c.id)).toEqual(['copaEntregue']);
    expect(ids(g[0])).toEqual([['Copa do Brasil', ['copa']]]);
  });

  it('a categoria sem caixa nem acento é uma só', () => {
    const g = gruposPorAtracao([card('a', { atracao: 'A' }), card('b', { atracao: 'B' })], (a) => (a === 'A' ? 'Variedades' : 'variedades '));
    expect(g.filter((x) => x.tipo === 'categoria').map((x) => [x.nome, ids(x)])).toEqual([['Variedades', [['A', ['a']], ['B', ['b']]]]]);
  });

  it('cada card uma vez só', () => {
    const g = gruposPorAtracao(cards, categoriaDe);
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
    ).find((x) => x.nome === 'Dora Lima')!;
    expect(cargaDoGrupo(g, AGORA)).toEqual({ total: 5, andamento: 4, atrasadas: 2, produzindo: 1, entrada: 1 });
  });
});

describe('o filme sem sessão não tem atração à vista', () => {
  it('no agrupamento por atração, vai para o "Sem atração"', () => {
    const grupos = gruposPorAtracao([card('filme', { atracao: 'O Farol', atracaoDoFilme: true }), card('sem')], () => 'Cinema');
    expect(grupos.flatMap((g) => g.secoes.map((s) => [s.nome, s.cards.map((c) => c.id).sort()]))).toEqual([['Sem atração', ['filme', 'sem']]]);
  });
});
