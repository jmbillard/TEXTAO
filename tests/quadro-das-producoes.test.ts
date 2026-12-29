import { describe, expect, it } from 'vitest';
import {
  CHAVE_DA_ORDEM_DOS_CARDS,
  CHAVE_DO_QUADRO,
  QUADRO_DE_FABRICA,
  avaliarArrasto,
  colunasDoConjunto,
  comONomeDaEtapa,
  conjuntosDoQuadro,
  emBlocosDosAssociados,
  escolherOSubgrupo,
  mudarAOrdemDosConjuntos,
  mudarOSeparar,
  naOrdemDosConjuntos,
  naOrdemLivre,
  ordemDosCardsDe,
  naOrdemDaData,
  juntarOsAnteriores,
  ordenarPelaData,
  podarAOrdemDosCards,
  porDia,
  porEtapa,
  atracoesDaColuna,
  comAsAtracoes,
  nomeDaAtracao,
  porAtracao,
  porStatus,
  quadroDe,
  CHAVE_DAS_COLUNAS_RECOLHIDAS,
  colunasRecolhidasDe,
  recusaDasColunasRecolhidas,
  recusaDaOrdemDosCards,
  recusaDoQuadro,
  subgrupoDaColuna,
  subgruposDoMenu,
  type ConjuntoDoQuadro,
} from '../src/modelo/quadroDasProducoes.ts';
import { cardNaEtapa, type BlocoDaPraca, type CardDaProducao } from '../src/modelo/producoesPorPraca.ts';

/* #520: o quadro das Produções feito de conjuntos (a Filmes e as Praças), com as etapas automáticas, a ordem livre
   dos cards e das colunas (guardadas por pessoa), os subgrupos e as regras do arrasto. Tudo puro; a tela só desenha. */

const card = (id: string, over: Partial<CardDaProducao> = {}): CardDaProducao => ({
  id, claquete: id, atracao: '', praca: 'SP', etapa: 'entrada', marcador: '', designers: [], artes: { aProduzir: 2, entregues: 0 }, alta: false, prazo: null, semCard: false, entregaEm: null, ...over,
});
const vazias = () => ({ entrada: [], produzindo: [], entregue: [] });
const bloco = (praca: string, over: Partial<BlocoDaPraca> = {}): BlocoDaPraca => ({ praca, nome: praca, colunas: vazias(), ...over });
const BLOCOS = [bloco('FILMES', { nome: 'Filmes', semOpcao: true }), bloco('G5'), bloco('SP', { nome: 'São Paulo' }), bloco('VTS', { nome: 'VTs', semOpcao: true })];
const HOJE = '2026-12-08';

describe('os conjuntos do quadro', () => {
  it('a Filmes e as Praças (todas as outras juntas), as duas com as etapas automáticas', () => {
    const c = conjuntosDoQuadro(BLOCOS, 'FILMES');
    expect(c.map((j) => [j.id, j.nome, j.blocos, j.filmes])).toEqual([
      ['promeiro:filmes', 'Filmes', ['FILMES'], true],
      ['promeiro:pracas', 'Praças', ['G5', 'SP', 'VTS'], false],
    ]);
  });

  it('sem a praça dos filmes, só as Praças', () => {
    expect(conjuntosDoQuadro(BLOCOS.slice(1), null).map((j) => j.id)).toEqual(['promeiro:pracas']);
  });
});

describe('as colunas de um conjunto (as que aparecem e as que somem)', () => {
  const ids = (cards: CardDaProducao[], o = {}) => colunasDoConjunto(cards, o).map((x) => `${x.id}${x.inteira ? '*' : ''}:${x.cards.map((c) => c.id).join(',')}`);

  it('inteira enquanto todos estão na Entrada; separada nas três com algum adiante', () => {
    expect(ids([card('a'), card('b')])).toEqual(['entrada*:a,b']);
    expect(ids([card('a'), card('b', { etapa: 'produzindo' })])).toEqual(['entrada:a', 'produzindo:b', 'entregue:']);
  });

  it('com o "Separar em etapas" desligado: uma coluna só, com todas as etapas', () => {
    expect(ids([card('a'), card('b', { etapa: 'entregue' })], { semSeparar: true })).toEqual(['entrada*:a,b']);
  });

  it('com o card dela no ar: as três etapas, para receber o card', () => {
    expect(ids([card('f')], { noAr: true })).toEqual(['entrada:f', 'produzindo:', 'entregue:']);
  });

  it('a coluna sem card não aparece', () => {
    expect(ids([])).toEqual([]);
  });

  it('A-S5 (#629): na busca, a coluna inteira com tudo na Entrada leva o nome da etapa, e não o do conjunto', () => {
    const [inteira] = colunasDoConjunto([card('a')]);
    expect(comONomeDaEtapa(inteira, false)).toBe(false);
    expect(comONomeDaEtapa(inteira, true)).toBe(true);
    // com o "Separar em etapas" desligado, a coluna mistura as etapas: fica o nome do conjunto, também na busca
    const [misturada] = colunasDoConjunto([card('a'), card('b', { etapa: 'entregue' })], { semSeparar: true });
    expect(comONomeDaEtapa(misturada, true)).toBe(false);
    // a coluna de uma etapa já tem o nome dela
    for (const c of colunasDoConjunto([card('a'), card('b', { etapa: 'produzindo' })])) expect(comONomeDaEtapa(c, false)).toBe(true);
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

describe('os vencidos na Produzindo', () => {
  const produzindo = (id: string, prazo: string) => card(id, { etapa: 'produzindo', prazo });
  const cards = [produzindo('ontem', '2026-12-07T15:00:00Z'), produzindo('amanha', '2026-12-09T15:00:00Z'), produzindo('hoje', '2026-12-08T15:00:00Z'), produzindo('antes', '2026-12-05T15:00:00Z')];

  it('ficam na frente, o mais atrasado primeiro; sem a opção (nas outras colunas), depois dos que vêm', () => {
    expect(naOrdemDaData(cards, undefined, HOJE, true).map((c) => c.id)).toEqual(['antes', 'ontem', 'hoje', 'amanha']);
    expect(naOrdemDaData(cards, undefined, HOJE).map((c) => c.id)).toEqual(['hoje', 'amanha', 'ontem', 'antes']);
  });

  it('também nos dias e no "Ordenar" do menu', () => {
    expect(porDia(cards, { vencidosNaFrente: true }, HOJE).map((d) => d.dia)).toEqual(['2026-12-05', '2026-12-07', '2026-12-08', '2026-12-09']);
    expect(ordenarPelaData(cards, 'decresc', HOJE, true).livre).toEqual(['antes', 'ontem', 'hoje', 'amanha']);
  });

  it('os "dias anteriores": os de mais de uma semana num subgrupo só; os da última semana, hoje e os seguintes ficam', () => {
    const p = (id: string, dia: string) => produzindo(id, `${dia}T18:00:00-03:00`);
    const dias = porDia([p('hoje', HOJE), p('a', '2026-11-20'), p('b', '2026-11-30'), p('semana', '2026-12-01'), p('depois', '2026-12-10')], { vencidosNaFrente: true }, HOJE);
    const juntos = juntarOsAnteriores(dias, HOJE);
    expect(juntos.map((d) => d.id)).toEqual(['anteriores', '2026-12-01', HOJE, '2026-12-10']);
    expect(juntos[0].cards.map((c) => c.id)).toEqual(['a', 'b']);
    expect(juntos[0].dias?.map((d) => d.id)).toEqual(['2026-11-20', '2026-11-30']);
    expect(juntarOsAnteriores(dias.slice(2), HOJE)).toEqual(dias.slice(2));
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

  it('a atração: de A a Z sem contar acento nem caixa, o "Sem atração" no fim; dentro, a ordem da coluna, sem virar os grupos com o sentido', () => {
    const cards = [card('s', { atracao: 'Supercine' }), card('x'), card('t1', { atracao: 'Tela Quente' }), card('a', { atracao: 'Águas' }), card('z', { atracao: 'além' }), card('t2', { atracao: 'Tela Quente' })];
    const grupos = (sentido: 'cresc' | 'decresc') => porAtracao(cards, { sentido, livre: ['t2', 's', 't1', 'a', 'z', 'x'] }, HOJE).map((g) => [g.nome, g.cards.map((x) => x.id)]);
    const esperado = [
      ['Águas', ['a']],
      ['além', ['z']],
      ['Supercine', ['s']],
      ['Tela Quente', ['t2', 't1']],
      ['Sem atração', ['x']],
    ];
    expect(grupos('cresc')).toEqual(esperado);
    expect(grupos('decresc')).toEqual(esperado);
  });

  it('a atração: o mesmo nome com outra caixa ou espaço é um grupo só, com o nome do primeiro card', () => {
    const cards = [card('a', { atracao: 'novela' }), card('b', { atracao: 'Novela' }), card('c', { atracao: 'NOVELA ' }), card('d', { atracao: '   ' }), card('e'), card('f', { atracao: 'Sem atração' })];
    expect(porAtracao(cards, { livre: ['c', 'a', 'b', 'd', 'e', 'f'] }, HOJE).map((g) => [g.id, g.nome, g.cards.map((x) => x.id)])).toEqual([
      ['atracao:NOVELA', 'NOVELA', ['c', 'a', 'b']],
      ['atracao:SEM ATRACAO', 'Sem atração', ['f']],
      ['atracao:', 'Sem atração', ['d', 'e']],
    ]);
  });

  it('o filtro da coluna: a atração com outra caixa ou acento é uma linha só, com o nome do primeiro card (#643)', () => {
    const cards = [card('a', { atracao: 'Novela' }), card('b', { atracao: 'novela' }), card('c', { atracao: 'Além' }), card('d')];
    expect(atracoesDaColuna(cards)).toEqual([
      { id: 'ALEM', nome: 'Além', n: 1 },
      { id: 'NOVELA', nome: 'Novela', n: 2 },
      { id: '', nome: 'Sem atração', n: 1 },
    ]);
    expect(comAsAtracoes(cards, ['NOVELA', '']).map((c) => c.id)).toEqual(['a', 'b', 'd']);
    expect(comAsAtracoes(cards)).toEqual(cards);
    expect(nomeDaAtracao('SAIU DO QUADRO', cards)).toBe('SAIU DO QUADRO');
  });

  it('a etapa: Entrada, Produzindo e Entregue, nessa ordem, só as que têm card', () => {
    const a = card('a', { etapa: 'entregue' });
    const b = card('b', { etapa: 'entrada' });
    const c = card('c', { etapa: 'entregue' });
    expect(porEtapa([a, b, c], { livre: ['c', 'a', 'b'] }, HOJE).map((g) => [g.nome, g.cards.map((x) => x.id)])).toEqual([
      ['Entrada', ['b']],
      ['Entregue', ['c', 'a']],
    ]);
  });
});

describe('o subgrupo de cada coluna (no menu ⋮)', () => {
  const PRACAS = 'promeiro:pracas';
  const FILMES = 'promeiro:filmes';

  it('a escolha de antes, do quadro todo, vale em toda coluna até ela ter a dela', () => {
    const antes = quadroDe({ [CHAVE_DO_QUADRO]: { subgrupo: 'status', ordem: {}, semSeparar: [] } });
    expect(subgrupoDaColuna(antes, PRACAS, 'entrada')).toBe('status');
    expect(subgrupoDaColuna(antes, FILMES, 'produzindo')).toBe('status');
    const depois = escolherOSubgrupo(antes, PRACAS, 'produzindo', null);
    expect(subgrupoDaColuna(depois, PRACAS, 'produzindo')).toBeNull();
    expect(subgrupoDaColuna(depois, PRACAS, 'entrada')).toBe('status');
    expect(subgrupoDaColuna(depois, FILMES, 'produzindo')).toBe('status');
  });

  it('a Etapa só aparece no menu com o "Separar em etapas automaticamente" desligado', () => {
    expect(subgruposDoMenu(QUADRO_DE_FABRICA, PRACAS)).toEqual(['dia', 'status', 'atracao']);
    const desligado = mudarOSeparar(QUADRO_DE_FABRICA, PRACAS, false);
    expect(subgruposDoMenu(desligado, PRACAS)).toEqual(['dia', 'status', 'etapa', 'atracao']);
    expect(subgruposDoMenu(desligado, FILMES)).toEqual(['dia', 'status', 'atracao']);
  });

  it('ligar o automático devolve a coluna da Etapa ao subgrupo padrão; as outras escolhas ficam', () => {
    const desligado = mudarOSeparar({ ...QUADRO_DE_FABRICA, subgrupo: 'status' }, PRACAS, false);
    const comEtapa = escolherOSubgrupo(escolherOSubgrupo(desligado, PRACAS, 'entrada', 'etapa'), FILMES, 'entrada', 'dia');
    expect(subgrupoDaColuna(comEtapa, PRACAS, 'entrada')).toBe('etapa');
    const ligado = mudarOSeparar(comEtapa, PRACAS, true);
    expect(ligado.semSeparar).toEqual([]);
    expect(subgrupoDaColuna(ligado, PRACAS, 'entrada')).toBe('status');
    expect(subgrupoDaColuna(ligado, FILMES, 'entrada')).toBe('dia');
    // a Etapa guardada com o automático ligado (outro aparelho) também vale como o padrão
    expect(subgrupoDaColuna({ ...comEtapa, semSeparar: [] }, PRACAS, 'entrada')).toBe('status');
  });
});

describe('o arrasto', () => {
  const [filmesP, pracas] = conjuntosDoQuadro(BLOCOS, 'FILMES');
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
    expect(avaliarArrasto(card('f', { etapa: 'produzindo', praca: 'FILMES' }), em(filmesP, 'produzindo'), em(filmesP, 'produzindo'))).toEqual({ nada: true });
  });

  it('para outro conjunto: o card fica na praça dele', () => {
    expect(avaliarArrasto(card('a', { praca: 'SP' }), em(pracas, 'entrada'), em(filmesP, 'entrada'))).toEqual({ recusa: 'O card é da praça SP: só muda de etapa dentro dela. A praça muda no card aberto.' });
    expect(avaliarArrasto(card('f', { praca: 'FILMES' }), em(filmesP, 'entrada'), em(pracas, 'produzindo'))).toEqual({ recusa: 'O card de filme fica na coluna Filmes: só muda de etapa dentro dela.' });
  });

  it('na coluna inteira (a automática com tudo na Entrada), soltar vale como a Entrada', () => {
    expect(avaliarArrasto(card('a', { etapa: 'produzindo' }), em(pracas, 'produzindo'), em(pracas, 'entrada'))).toEqual({ etapa: 'entrada', marcarArtes: false });
  });
});

describe('a ordem dos conjuntos (a alça no topo das colunas)', () => {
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

describe('as colunas recolhidas ou abertas, guardadas por pessoa', () => {
  it('sem nada guardado, nenhuma escolha (cada coluna como começa)', () => {
    expect(colunasRecolhidasDe(undefined)).toEqual({});
    expect(colunasRecolhidasDe({})).toEqual({});
  });

  it('o guardado vale (a Entregue aberta, a Entrada recolhida); o que não é do formato, não', () => {
    const c = { 'promeiro:pracas/entregue': false, 'promeiro:pracas/entrada': true };
    expect(recusaDasColunasRecolhidas(c)).toBe('');
    expect(recusaDasColunasRecolhidas({})).toBe('');
    expect(colunasRecolhidasDe({ [CHAVE_DAS_COLUNAS_RECOLHIDAS]: c })).toEqual(c);
    for (const ruim of [null, [], 'sim', { a: 'sim' }, { a: 1 }]) {
      expect(recusaDasColunasRecolhidas(ruim)).not.toBe('');
      expect(colunasRecolhidasDe({ [CHAVE_DAS_COLUNAS_RECOLHIDAS]: ruim })).toEqual({});
    }
  });
});

describe('as preferências do quadro, guardadas por pessoa', () => {
  it('sem nada guardado, o subgrupo do dia', () => {
    expect(quadroDe(undefined)).toEqual(QUADRO_DE_FABRICA);
    expect(QUADRO_DE_FABRICA).toEqual({ subgrupo: 'dia', subgrupos: {}, ordem: {}, semSeparar: [] });
  });

  it('o guardado vale; o que não é do formato, não', () => {
    const q = { subgrupo: null, subgrupos: { 'promeiro:pracas/entrada': 'etapa', 'promeiro:filmes/entrada': null }, ordem: { promeiro: ['promeiro:pracas', 'promeiro:filmes'] }, semSeparar: ['promeiro:pracas'] };
    expect(recusaDoQuadro(q)).toBe('');
    expect(quadroDe({ [CHAVE_DO_QUADRO]: q })).toEqual(q);
    expect(recusaDoQuadro({ ...q, subgrupo: 'atracao' })).not.toBe('');
    expect(recusaDoQuadro({ ...q, subgrupo: 'etapa' })).not.toBe('');
    expect(recusaDoQuadro({ ...q, subgrupos: { x: 'semana' } })).not.toBe('');
    expect(recusaDoQuadro({ ...q, subgrupos: { x: 'atracao' } })).toBe('');
    expect(recusaDoQuadro({ ...q, subgrupos: ['dia'] })).not.toBe('');
    expect(recusaDoQuadro({ ...q, ordem: { promeiro: [1] } })).not.toBe('');
    expect(quadroDe({ [CHAVE_DO_QUADRO]: { subgrupo: 'x' } })).toEqual(QUADRO_DE_FABRICA);
  });

  it('quem tinha o layout "trello" guardado vê o quadro de sempre, sem erro: a escolha antiga e a ordem dela são ignoradas', () => {
    const antigo = { colunas: 'trello', subgrupo: 'status', ordem: { trello: ['trello:SP', 'trello:G5'], promeiro: ['promeiro:pracas'] }, semSeparar: ['promeiro:pracas'] };
    expect(recusaDoQuadro(antigo)).toBe('');
    expect(quadroDe({ [CHAVE_DO_QUADRO]: antigo })).toEqual({ subgrupo: 'status', subgrupos: {}, ordem: { promeiro: ['promeiro:pracas'] }, semSeparar: ['promeiro:pracas'] });
    expect(quadroDe({ [CHAVE_DO_QUADRO]: { ...antigo, ordem: { trello: ['trello:SP'] } } })).toEqual({ subgrupo: 'status', subgrupos: {}, ordem: {}, semSeparar: ['promeiro:pracas'] });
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

describe('a vaga de chegada do arrasto é o lugar do card largado (relato de 17/12/2026)', () => {
  const AGORA = new Date('2026-12-08T15:00:00-03:00');
  const primeiraDoHoje = (cards: CardDaProducao[]) => porDia(cards, {}, HOJE).find((s) => s.dia === HOJE)?.cards.map((c) => c.id);

  it('o card largado na Entregue é entregue agora: no topo do hoje, também antes da resposta do servidor', () => {
    const jogo = card('jogo', { etapa: 'entregue', entregaEm: '2026-12-08T14:59:00-03:00' });
    const festa = cardNaEtapa(card('festa', { artes: { aProduzir: 1, entregues: 0 } }), 'entregue', { designer: 'Lia', arrasto: true, agora: AGORA });
    expect(festa.entregaEm).toBe(AGORA.toISOString());
    expect(primeiraDoHoje([jogo, festa])).toEqual(['festa', 'jogo']);
    // o arrasto da Entrada direto para a Entregue continua riscando a arte e pondo quem arrastou
    expect(festa.artes.entregues).toBe(1);
    expect(festa.designers).toEqual(['Lia']);
  });

  it('as outras mudanças: Produzir põe quem muda, voltar de Produzindo tira, e a entrega antiga fica', () => {
    expect(cardNaEtapa(card('a', { designers: ['Dora'] }), 'produzindo', { designer: 'Lia', agora: AGORA })).toMatchObject({ etapa: 'produzindo', designers: ['Dora', 'Lia'], entregaEm: null });
    expect(cardNaEtapa(card('a', { etapa: 'produzindo', designers: ['Dora', 'Lia'] }), 'entrada', { designer: 'Lia', agora: AGORA }).designers).toEqual(['Dora']);
    expect(cardNaEtapa(card('a', { etapa: 'entregue', designers: ['Lia'], entregaEm: '2026-12-07T10:00:00-03:00' }), 'entrada', { designer: 'Lia', agora: AGORA })).toMatchObject({ designers: ['Lia'], entregaEm: '2026-12-07T10:00:00-03:00' });
  });

  it('na mesma data, a ordem dos cards, e não a da lista: a cópia no fim da lista cai no mesmo lugar do card', () => {
    const show = card('show', { claquete: 'Show', entradaEm: '2026-12-07T10:00:00-03:00' });
    const festa = card('festa', { claquete: 'Festa', alta: true, entradaEm: '2026-12-07T10:00:00-03:00' });
    const ids = (cs: CardDaProducao[]) => porDia(cs, {}, HOJE).flatMap((s) => s.cards.map((c) => c.id));
    expect(ids([show, festa])).toEqual(['festa', 'show']);
    expect(ids([festa, show])).toEqual(['festa', 'show']);
  });
});

describe('o filme sem sessão não tem atração à vista', () => {
  const filme = card('filme', { atracao: 'O Farol', atracaoDoFilme: true });
  const sem = card('sem');
  const ligada = card('ligada', { atracao: 'O Farol' });
  it('cai no "Sem atração" no subgrupo e no filtro da coluna; a ligada com o mesmo nome tem o grupo dela', () => {
    expect(porAtracao([filme, sem, ligada], {}, HOJE).map((g) => [g.nome, g.cards.map((c) => c.id).sort()])).toEqual([
      ['O Farol', ['ligada']],
      ['Sem atração', ['filme', 'sem']],
    ]);
    expect(atracoesDaColuna([filme, sem, ligada]).map((a) => [a.nome, a.n])).toEqual([
      ['O Farol', 1],
      ['Sem atração', 2],
    ]);
  });
});
