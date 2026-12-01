/* O Hoje (#269): a tela inicial, montada por blocos escolhidos pelas permissões (nunca pelo nome do papel), e os
   caminhos do topo que cada papel usa no celular. Os cards do Designer: os Meus cards (os dele, ainda por entregar) e
   o que Chegou (a Entrada sem designer, nas praças em que ele pega). Claquetes e nomes inventados. */
import { describe, expect, it } from 'vitest';
import { areaDoHoje, blocosDoHoje, caminhosDoPapel, cardsDoHoje, cardsQueMudaram, comOCardNoHoje, comPrazoHoje, quandoChegou, type MudancaDoCard } from '../src/modelo/hoje';
import { PAPEIS_INICIAIS, permissoesDoPapel, type Permissao } from '../src/modelo/papeis';
import type { CardDaProducao } from '../src/modelo/producoesPorPraca';

const doPapel = (id: string) => permissoesDoPapel(id, PAPEIS_INICIAIS);

describe('os blocos do Hoje, pelas permissões', () => {
  it('o Designer vê Meus cards e Chegou, e a coluna da direita com os Avisos e a Fila', () => {
    expect(blocosDoHoje(doPapel('designer'))).toEqual({ colunas: [['meus'], ['chegou']], lateral: ['avisos', 'fila'] });
  });

  it('o Produtor do design herda os blocos do Designer', () => {
    expect(blocosDoHoje(doPapel('produtor'))).toEqual({ colunas: [['meus'], ['chegou']], lateral: ['avisos', 'fila'] });
  });

  it('quem não atribui arte não vê os blocos do Designer nem a Fila; os Avisos são de todos', () => {
    expect(blocosDoHoje(doPapel('redator'))).toEqual({ colunas: [[], []], lateral: ['avisos'] });
    expect(blocosDoHoje(doPapel('editor'))).toEqual({ colunas: [[], []], lateral: ['avisos'] });
  });

  it('um papel novo com a permissão das Produções ganha os blocos sozinho, sem o nome de papel nenhum', () => {
    const novo: Permissao[] = ['ver', 'producoes'];
    expect(blocosDoHoje(novo)).toEqual({ colunas: [['meus'], ['chegou']], lateral: ['avisos'] });
  });
});

describe('os caminhos do topo que o papel usa (o celular)', () => {
  it('o Designer: Hoje, Fila e Produções', () => {
    expect(caminhosDoPapel(doPapel('designer'))).toEqual(['hoje', 'agenda', 'producoes']);
  });
  it('o Editor: Hoje, as Produções da edição e a Pauta', () => {
    expect(caminhosDoPapel(doPapel('editor'))).toEqual(['hoje', 'producoes', 'pauta']);
  });
  it('o Redator: Hoje, Roteiros e Pauta', () => {
    expect(caminhosDoPapel(doPapel('redator'))).toEqual(['hoje', 'roteiros', 'pauta']);
  });
  it('o Convidado com o OK: só o Hoje', () => {
    expect(caminhosDoPapel(['ver'])).toEqual(['hoje']);
  });
});

const card = (id: string, c: Partial<CardDaProducao> = {}): CardDaProducao => ({
  id, claquete: `Claquete ${id}`, atracao: '', praca: 'SP', etapa: 'entrada', marcador: '', designers: [], artes: { aProduzir: 1, entregues: 0 }, alta: false, prazo: null, semCard: false, entregaEm: null, ...c,
});

describe('os cards do Designer no Hoje', () => {
  const todas = () => true;
  it('Meus cards: os dele por entregar, pelo prazo (sem prazo no fim); Chegou: a Entrada sem designer', () => {
    const cards = [
      card('tarde', { etapa: 'produzindo', designers: ['Lia Moraes'], prazo: '2026-12-01T18:00:00.000Z' }),
      card('cedo', { etapa: 'entrada', designers: ['lia moraes'], prazo: '2026-11-30T15:00:00.000Z' }),
      card('sem-prazo', { etapa: 'produzindo', designers: ['Dora Lima', 'Lia Moraes'] }),
      card('entregue', { etapa: 'entregue', designers: ['Lia Moraes'] }),
      card('da-dora', { etapa: 'produzindo', designers: ['Dora Lima'] }),
      card('chegou-1', { prazo: '2026-12-02T13:00:00.000Z' }),
      card('chegou-2'),
    ];
    const h = cardsDoHoje(cards, { designer: 'Lia Moraes', pega: todas });
    expect(h.meus.map((c) => c.id)).toEqual(['cedo', 'tarde', 'sem-prazo']);
    expect(h.chegou.map((c) => c.id)).toEqual(['chegou-1', 'chegou-2']);
  });

  it('o que chegou é só das praças em que a pessoa pega; sem o designer ligado, nada é dela', () => {
    const cards = [card('sp', { praca: 'SP' }), card('rj', { praca: 'RJ' }), card('meu', { etapa: 'produzindo', designers: ['Lia Moraes'] })];
    expect(cardsDoHoje(cards, { designer: 'Lia Moraes', pega: (p) => p === 'SP' }).chegou.map((c) => c.id)).toEqual(['sp']);
    expect(cardsDoHoje(cards, { designer: null, pega: todas })).toEqual({ meus: [], chegou: [] });
  });

  it('o card que muda vai para o bloco certo: o Produzir leva do Chegou aos Meus cards, o Entregue tira dos Meus cards', () => {
    const antes = cardsDoHoje([card('a'), card('b', { etapa: 'produzindo', designers: ['Lia Moraes'] })], { designer: 'Lia Moraes', pega: todas });
    const pegou = comOCardNoHoje(antes, card('a', { etapa: 'produzindo', designers: ['Lia Moraes'] }), 'Lia Moraes');
    expect([pegou.meus.map((c) => c.id), pegou.chegou.map((c) => c.id)]).toEqual([['b', 'a'], []]);
    const entregou = comOCardNoHoje(pegou, card('b', { etapa: 'entregue', designers: ['Lia Moraes'] }), 'Lia Moraes');
    expect([entregou.meus.map((c) => c.id), entregou.chegou.map((c) => c.id)]).toEqual([['a'], []]);
    // o desfazer devolve o card ao lugar dele
    const voltou = comOCardNoHoje(entregou, card('b', { etapa: 'produzindo', designers: ['Lia Moraes'] }), 'Lia Moraes');
    expect(voltou.meus.map((c) => c.id)).toEqual(['a', 'b']);
    // o card de outra pessoa (alguém pegou o que chegou) sai do Chegou
    expect(comOCardNoHoje(antes, card('a', { etapa: 'produzindo', designers: ['Dora Lima'] }), 'Lia Moraes').chegou).toEqual([]);
  });
});

describe('quando chegou, no item do Chegou', () => {
  it('o dia como a tela escreve e a hora curta, em São Paulo', () => {
    expect(quandoChegou('2026-11-30T12:40:00.000Z', '2026-11-30')).toBe('chegou hoje, 9h40');
    expect(quandoChegou('2026-11-29T19:00:00.000Z', '2026-11-30')).toBe('chegou ontem, 16h');
    expect(quandoChegou('2026-11-27T14:00:00.000Z', '2026-11-30')).toBe('chegou sex 27/11, 11h');
    expect(quandoChegou(null, '2026-11-30')).toBe('');
  });
});

describe('o resumo do Hoje', () => {
  it('os cards com prazo hoje, em São Paulo (o prazo das 23h de hoje ainda é hoje)', () => {
    const cards = [card('a', { prazo: '2026-12-01T02:00:00.000Z' }), card('b', { prazo: '2026-12-01T15:00:00.000Z' }), card('c')];
    expect(comPrazoHoje(cards, '2026-11-30').map((c) => c.id)).toEqual(['a']);
  });
});

describe('a barra do topo do Hoje', () => {
  it('a da área do trabalho da pessoa: a arte, a edição ou a escrita, nessa ordem; sem nenhuma, a da Designer', () => {
    expect(areaDoHoje(doPapel('designer'))).toBe('designer');
    expect(areaDoHoje(doPapel('produtor'))).toBe('designer');
    expect(areaDoHoje(doPapel('editor'))).toBe('editor');
    expect(areaDoHoje(doPapel('produtor-edicao'))).toBe('editor');
    expect(areaDoHoje(doPapel('redator'))).toBe('redator');
    expect(areaDoHoje(['ver'])).toBe('designer');
  });
});

describe('a marca "mudou" (#271)', () => {
  const eu = { email: 'lia@empresa.com', nomes: ['Lia Moraes'] };
  const dora = { email: 'dora@empresa.com', nome: 'Dora Lima' };
  const m = (producao: string, quando: string, quem: MudancaDoCard['quem'] = dora, tipo = 'arte-marcada'): MudancaDoCard => ({ producao, quando, quem, tipo });

  it('o card que outra pessoa mudou depois da última vez que a pessoa o abriu está marcado; o de antes, não', () => {
    const abertos = { a: '2026-11-30T12:00:00.000Z', b: '2026-11-30T12:00:00.000Z' };
    const mudancas = [m('a', '2026-11-30T12:05:00.000Z'), m('b', '2026-11-30T11:59:00.000Z')];
    expect(cardsQueMudaram(mudancas, { abertos, eu })).toEqual(['a']);
  });

  it('o que a própria pessoa mudou não marca (pelo e-mail ou pelo nome, como o Trello grava)', () => {
    const abertos = { a: '2026-11-30T12:00:00.000Z' };
    const depois = '2026-11-30T13:00:00.000Z';
    expect(cardsQueMudaram([m('a', depois, { email: 'LIA@empresa.com', nome: '' })], { abertos, eu })).toEqual([]);
    expect(cardsQueMudaram([m('a', depois, { email: '', nome: 'lia moraes' })], { abertos, eu })).toEqual([]);
    // a releitura da produção da arte (sem quem) é mudança de outra pessoa
    expect(cardsQueMudaram([m('a', depois, null, 'campo')], { abertos, eu })).toEqual(['a']);
  });

  it('o card que a pessoa nunca abriu não tem marca; abrir o projeto no After não é mudança do card', () => {
    const depois = '2026-11-30T13:00:00.000Z';
    expect(cardsQueMudaram([m('nunca', depois)], { abertos: {}, eu })).toEqual([]);
    expect(cardsQueMudaram([m('a', depois, dora, 'abriu-o-projeto')], { abertos: { a: '2026-11-30T12:00:00.000Z' }, eu })).toEqual([]);
  });

  it('cada card aparece uma vez só, na ordem em que chegou', () => {
    const abertos = { a: '2026-11-30T12:00:00.000Z', b: '2026-11-30T12:00:00.000Z' };
    const mudancas = [m('b', '2026-11-30T12:01:00.000Z'), m('a', '2026-11-30T12:02:00.000Z'), m('b', '2026-11-30T12:03:00.000Z')];
    expect(cardsQueMudaram(mudancas, { abertos, eu })).toEqual(['b', 'a']);
  });
});
