import { describe, expect, it } from 'vitest';
import {
  CHAVE_DA_ORDEM_DOS_CARDS,
  CHAVE_DO_QUADRO,
  QUADRO_DE_FABRICA,
  avaliarArrasto,
  colunasDoConjunto,
  conjuntosDaOpcao,
  emBlocosDosAssociados,
  mudarAOrdemDosConjuntos,
  naOrdemDosConjuntos,
  naOrdemLivre,
  ordemDosCardsDe,
  ordenarPelaData,
  podarAOrdemDosCards,
  porDia,
  porStatus,
  quadroDe,
  recusaDaOrdemDosCards,
  recusaDoQuadro,
  type ConjuntoDoQuadro,
} from '../src/modelo/quadroDasProducoes.ts';
import type { BlocoDaPraca, CardDaProducao } from '../src/modelo/producoesPorPraca.ts';

/* #520: o quadro das Produções feito de conjuntos (as opções Trello e PROMeiro), com as etapas automáticas, a ordem livre
   dos cards e das colunas (guardadas por pessoa), os subgrupos e as regras do arrasto. Tudo puro; a tela só desenha. */

const card = (id: string, over: Partial<CardDaProducao> = {}): CardDaProducao => ({
  id, claquete: id, atracao: '', praca: 'SP', etapa: 'entrada', marcador: '', designers: [], artes: { aProduzir: 2, entregues: 0 }, alta: false, prazo: null, semCard: false, entregaEm: null, ...over,
});
const vazias = () => ({ entrada: [], produzindo: [], entregue: [] });
const bloco = (praca: string, over: Partial<BlocoDaPraca> = {}): BlocoDaPraca => ({ praca, nome: praca, colunas: vazias(), ...over });
const BLOCOS = [bloco('FILMES', { nome: 'Filmes', semOpcao: true }), bloco('G5'), bloco('SP', { nome: 'São Paulo' }), bloco('VTS', { nome: 'VTs', semOpcao: true })];
const HOJE = '2026-12-08';

describe('os conjuntos de cada opção das colunas', () => {
  it('Trello: um conjunto por praça, nas três etapas; os Filmes numa coluna só', () => {
    const c = conjuntosDaOpcao('trello', BLOCOS, 'FILMES');
    expect(c.map((j) => [j.id, j.nome, j.blocos, j.etapas])).toEqual([
      ['trello:FILMES', 'Filmes', ['FILMES'], 'juntas'],
      ['trello:G5', 'G5', ['G5'], 'separadas'],
      ['trello:SP', 'São Paulo', ['SP'], 'separadas'],
      ['trello:VTS', 'VTs', ['VTS'], 'separadas'],
    ]);
    expect(c[0].filmes).toBe(true);
  });

  it('PROMeiro: a Filmes e as Praças (todas as outras juntas), as duas com as etapas automáticas', () => {
    const c = conjuntosDaOpcao('promeiro', BLOCOS, 'FILMES');
    expect(c.map((j) => [j.id, j.nome, j.blocos, j.etapas, j.filmes])).toEqual([
      ['promeiro:filmes', 'Filmes', ['FILMES'], 'automatica', true],
      ['promeiro:pracas', 'Praças', ['G5', 'SP', 'VTS'], 'automatica', false],
    ]);
  });

  it('sem a praça dos filmes, o PROMeiro tem só as Praças', () => {
    expect(conjuntosDaOpcao('promeiro', BLOCOS.slice(1), null).map((j) => j.id)).toEqual(['promeiro:pracas']);
  });
});

describe('as colunas de um conjunto (as que aparecem e as que somem)', () => {
  const [filmes, pracas] = conjuntosDaOpcao('promeiro', BLOCOS, 'FILMES');
  const trelloSP = conjuntosDaOpcao('trello', BLOCOS, 'FILMES')[2];
  const ids = (j: ConjuntoDoQuadro, cards: CardDaProducao[], o = {}) => colunasDoConjunto(j, cards, o).map((x) => `${x.id}${x.inteira ? '*' : ''}:${x.cards.map((c) => c.id).join(',')}`);

  it('automática: inteira enquanto todos estão na Entrada; separada nas três com algum adiante', () => {
    expect(ids(pracas, [card('a'), card('b')])).toEqual(['entrada*:a,b']);
    expect(ids(pracas, [card('a'), card('b', { etapa: 'produzindo' })])).toEqual(['entrada:a', 'produzindo:b', 'entregue:']);
  });

  it('automática desligada: uma coluna só, com todas as etapas', () => {
    expect(ids(pracas, [card('a'), card('b', { etapa: 'entregue' })], { semSeparar: true })).toEqual(['entrada*:a,b']);
  });

  it('automática com o card dela no ar: as três etapas, para receber o card', () => {
    expect(ids(filmes, [card('f')], { noAr: true })).toEqual(['entrada:f', 'produzindo:', 'entregue:']);
  });

  it('a coluna sem card não aparece; as etapas da praça separada aparecem sempre, vazias também', () => {
    expect(ids(pracas, [])).toEqual([]);
    expect(ids(trelloSP, [])).toEqual(['entrada:', 'produzindo:', 'entregue:']);
    const filmesNoTrello = conjuntosDaOpcao('trello', BLOCOS, 'FILMES')[0];
    expect(ids(filmesNoTrello, [])).toEqual([]);
    expect(ids(filmesNoTrello, [card('f', { etapa: 'produzindo' })])).toEqual(['filmes:f']);
  });
});

describe('a ordem livre dos cards de uma coluna', () => {
  const a = card('a', { entradaEm: '2026-12-08T10:00:00-03:00' });
  const b = card('b', { entradaEm: '2026-12-07T10:00:00-03:00' });
  const c = card('c', { entradaEm: '2026-12-06T10:00:00-03:00' });
  const sem = card('sem');

  it('sem ordem guardada, a da data: do mais perto de hoje ao mais longe; sem data, no fim', () => {
    expect(naOrdemLivre([c, sem, a, b], {}, HOJE).map((x) => x.id)).toEqual(['a', 'b', 'c', 'sem']);
    expect(naOrdemLivre([c, sem, a, b], { sentido: 'cresc' }, HOJE).map((x) => x.id)).toEqual(['c', 'b', 'a', 'sem']);
  });

  it('a ordem que a pessoa deixou vale; o card que a coluna ainda não tinha entra no topo', () => {
    expect(naOrdemLivre([a, b, c], { livre: ['c', 'a', 'b'] }, HOJE).map((x) => x.id)).toEqual(['c', 'a', 'b']);
    expect(naOrdemLivre([a, b, c], { livre: ['c', 'b'] }, HOJE).map((x) => x.id)).toEqual(['a', 'c', 'b']);
  });

  it('ordenar pela data põe a ordem da data uma vez, e a ordem continua livre', () => {
    const o = ordenarPelaData([b, a, c], 'cresc', HOJE);
    expect(o).toEqual({ sentido: 'cresc', livre: ['c', 'b', 'a'] });
    expect(naOrdemLivre([a, b, c, card('d', { entradaEm: '2026-12-08T11:00:00-03:00' })], o, HOJE).map((x) => x.id)).toEqual(['d', 'c', 'b', 'a']);
  });

  it('a data de cada etapa: a Entrada pela entrada, a Produzindo pelo prazo (ou a exibição), a Entregue pela entrega', () => {
    const p1 = card('p1', { etapa: 'produzindo', prazo: '2026-12-10T12:00:00-03:00' });
    const p2 = card('p2', { etapa: 'produzindo', exibe: '2026-12-09' });
    expect(naOrdemLivre([p1, p2], {}, HOJE).map((x) => x.id)).toEqual(['p2', 'p1']);
    const e1 = card('e1', { etapa: 'entregue', entregaEm: '2026-12-05T10:00:00-03:00' });
    const e2 = card('e2', { etapa: 'entregue', entregaEm: '2026-12-07T10:00:00-03:00' });
    expect(naOrdemLivre([e1, e2], {}, HOJE).map((x) => x.id)).toEqual(['e2', 'e1']);
  });
});

describe('os subgrupos', () => {
  it('o dia: os cards de cada dia, na ordem da coluna', () => {
    const a = card('a', { entradaEm: '2026-12-08T10:00:00-03:00' });
    const b = card('b', { entradaEm: '2026-12-07T10:00:00-03:00' });
    const c = card('c', { entradaEm: '2026-12-08T09:00:00-03:00' });
    expect(porDia([a, b, c], {}, HOJE).map((d) => [d.dia, d.cards.map((x) => x.id)])).toEqual([
      ['2026-12-08', ['a', 'c']],
      ['2026-12-07', ['b']],
    ]);
    expect(porDia([a, b, c], { sentido: 'cresc' }, HOJE).map((d) => d.dia)).toEqual(['2026-12-07', '2026-12-08']);
  });

  it('o dia sem data: na Entrada e no Entregue, hoje (o que acabou de chegar); em Produzindo, o "sem data"', () => {
    const entregue = card('e', { etapa: 'entregue' });
    const entrada = card('n', { etapa: 'entrada' });
    const produzindo = card('p', { etapa: 'produzindo' });
    expect(porDia([entregue], {}, HOJE).map((d) => d.dia)).toEqual([HOJE]);
    expect(porDia([entrada], {}, HOJE).map((d) => d.dia)).toEqual([HOJE]);
    expect(porDia([produzindo], {}, HOJE).map((d) => d.dia)).toEqual([null]);
  });

  it('o status: as etiquetas pelo nome, o "Sem status" no fim; o card com duas fica nas duas', () => {
    const a = card('a', { etiquetas: [{ nome: 'Em aprovação', automatica: false }] });
    const b = card('b');
    const c = card('c', { etiquetas: [{ nome: 'Aguardando material', automatica: false }, { nome: 'Em aprovação', automatica: false }] });
    expect(porStatus([a, b, c], {}, HOJE).map((g) => [g.nome, g.cards.map((x) => x.id)])).toEqual([
      ['Aguardando material', ['c']],
      ['Em aprovação', ['a', 'c']],
      ['Sem status', ['b']],
    ]);
  });
});

describe('o arrasto', () => {
  const [, pracas] = conjuntosDaOpcao('promeiro', BLOCOS, 'FILMES');
  const [filmesP] = conjuntosDaOpcao('promeiro', BLOCOS, 'FILMES');
  const trello = conjuntosDaOpcao('trello', BLOCOS, 'FILMES');
  const em = (conjunto: ConjuntoDoQuadro, coluna: string) => ({ conjunto, coluna });

  it('para outra etapa, pelo ARRASTA_PARA das Produções', () => {
    expect(avaliarArrasto(card('a'), em(pracas, 'entrada'), em(pracas, 'produzindo'))).toEqual({ etapa: 'produzindo', marcarArtes: false });
    expect(avaliarArrasto(card('a', { etapa: 'entregue' }), em(pracas, 'entregue'), em(pracas, 'produzindo'))).toEqual({ recusa: 'Da Entregue, o card só volta para a Entrada.' });
    expect(avaliarArrasto(card('a', { etapa: 'produzindo' }), em(pracas, 'produzindo'), em(pracas, 'entrada'))).toEqual({ etapa: 'entrada', marcarArtes: false });
  });

  it('direto da Entrada para a Entregue: as artes pendentes ficam feitas; com todas feitas, só muda de coluna', () => {
    expect(avaliarArrasto(card('a', { artes: { aProduzir: 3, entregues: 1 } }), em(pracas, 'entrada'), em(pracas, 'entregue'))).toEqual({ etapa: 'entregue', marcarArtes: true });
    expect(avaliarArrasto(card('a', { artes: { aProduzir: 2, entregues: 2 } }), em(pracas, 'entrada'), em(pracas, 'entregue'))).toEqual({ etapa: 'entregue', marcarArtes: false });
  });

  it('na mesma coluna, nada muda (a ordem é do arrasto dentro da coluna)', () => {
    expect(avaliarArrasto(card('a'), em(pracas, 'entrada'), em(pracas, 'entrada'))).toEqual({ nada: true });
    expect(avaliarArrasto(card('a', { etapa: 'produzindo' }), em(trello[0], 'filmes'), em(trello[0], 'filmes'))).toEqual({ nada: true });
  });

  it('para outro conjunto: o card fica na praça dele', () => {
    expect(avaliarArrasto(card('a', { praca: 'SP' }), em(trello[2], 'entrada'), em(trello[1], 'entrada'))).toEqual({ recusa: 'O card é da praça SP: só muda de etapa dentro dela. A praça muda no card aberto.' });
    expect(avaliarArrasto(card('f', { praca: 'FILMES' }), em(filmesP, 'entrada'), em(pracas, 'produzindo'))).toEqual({ recusa: 'O card de filme fica na coluna Filmes: só muda de etapa dentro dela.' });
  });

  it('na coluna inteira (a automática com tudo na Entrada), soltar vale como a Entrada', () => {
    expect(avaliarArrasto(card('a', { etapa: 'produzindo' }), em(pracas, 'produzindo'), em(pracas, 'entrada'))).toEqual({ etapa: 'entrada', marcarArtes: false });
  });
});

describe('a ordem dos conjuntos (a alça no topo das colunas), por opção', () => {
  it('na ordem guardada; os que ela não tem, depois, na ordem de sempre', () => {
    expect(naOrdemDosConjuntos(['a', 'b', 'c'], ['c', 'a'])).toEqual(['c', 'a', 'b']);
    expect(naOrdemDosConjuntos(['a', 'b', 'c'], [])).toEqual(['a', 'b', 'c']);
  });

  it('mudar a ordem dos que estão à vista deixa os escondidos onde estavam', () => {
    // b está escondido (um filtro): a e c trocam de lugar, b fica no meio
    expect(mudarAOrdemDosConjuntos(['a', 'b', 'c'], ['c', 'a'])).toEqual(['c', 'b', 'a']);
  });
});

describe('os associados lado a lado', () => {
  it('o card associado vai embaixo do primeiro, num bloco; separados, cada um sozinho', () => {
    const a = card('a');
    const b = card('b', { associadoA: 'a' });
    const c = card('c');
    expect(emBlocosDosAssociados([b, a, c], true).map((x) => [x.id, (x.associados ?? []).map((y) => y.id)])).toEqual([
      ['a', ['b']],
      ['c', []],
    ]);
    expect(emBlocosDosAssociados([b, a, c], false).map((x) => x.id)).toEqual(['b', 'a', 'c']);
  });

  it('o associado cujo primeiro não está na coluna fica sozinho', () => {
    expect(emBlocosDosAssociados([card('b', { associadoA: 'x' })], true).map((x) => x.id)).toEqual(['b']);
  });
});

describe('as preferências do quadro, guardadas por pessoa', () => {
  it('sem nada guardado, o PROMeiro com o subgrupo do dia', () => {
    expect(quadroDe(undefined)).toEqual(QUADRO_DE_FABRICA);
    expect(QUADRO_DE_FABRICA).toEqual({ colunas: 'promeiro', subgrupo: 'dia', ordem: {}, semSeparar: [] });
  });

  it('o guardado vale; o que não é do formato, não', () => {
    const q = { colunas: 'trello', subgrupo: null, ordem: { trello: ['trello:SP', 'trello:G5'] }, semSeparar: ['promeiro:pracas'] };
    expect(recusaDoQuadro(q)).toBe('');
    expect(quadroDe({ [CHAVE_DO_QUADRO]: q })).toEqual(q);
    expect(recusaDoQuadro({ ...q, colunas: 'designer' })).not.toBe('');
    expect(recusaDoQuadro({ ...q, subgrupo: 'atracao' })).not.toBe('');
    expect(recusaDoQuadro({ ...q, ordem: { trello: [1] } })).not.toBe('');
    expect(quadroDe({ [CHAVE_DO_QUADRO]: { colunas: 'x' } })).toEqual(QUADRO_DE_FABRICA);
  });

  it('a ordem dos cards de cada coluna: a lista dos ids e o sentido', () => {
    const o = { 'promeiro:pracas/entrada': { livre: ['a', 'b'], sentido: 'cresc' } };
    expect(recusaDaOrdemDosCards(o)).toBe('');
    expect(ordemDosCardsDe({ [CHAVE_DA_ORDEM_DOS_CARDS]: o })).toEqual(o);
    expect(recusaDaOrdemDosCards({ x: { livre: 'a' } })).not.toBe('');
    expect(recusaDaOrdemDosCards({ x: { sentido: 'lado' } })).not.toBe('');
    expect(ordemDosCardsDe(undefined)).toEqual({});
  });

  it('o que se guarda leva só os cards que ainda estão no quadro', () => {
    expect(podarAOrdemDosCards({ k: { livre: ['a', 'x', 'b'] }, vazia: { livre: ['x'] } }, new Set(['a', 'b']))).toEqual({ k: { livre: ['a', 'b'] } });
  });
});
