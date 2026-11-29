import { describe, expect, it } from 'vitest';
import { CHAVE_DOS_FILTROS, SEM_FILTROS, contasDosFiltros, ehDoDesigner, ehFilme, ehVT, filmeSemDesigner, filtrosDe, passaNosFiltros, recusaDosFiltros, soComOsFiltros } from '../src/modelo/filmesEVts.ts';
import { BLOCO_DOS_FILMES, BLOCO_DOS_VTS, COLUNAS_DO_BLOCO, blocoDoCard, blocosDasProducoes, comOCard, siglaDoBloco, type CardDaProducao, type TelaDeProducoes } from '../src/modelo/producoesPorPraca.ts';
import { PRACAS_DE_FABRICA } from '../src/modelo/pracas.ts';

/* #217: nas Produções, os filmes sem designer e os VTs ganham blocos próprios, ao lado das praças, e a tela inteira
   tem os filtros "sem designer" e "meus cards". As regras são puras e servem às outras visões (#223). */

const card = (id: string, over: Partial<CardDaProducao> = {}): CardDaProducao => ({
  id, claquete: id, atracao: '', praca: 'G5', etapa: 'entrada', marcador: '', designers: [], artes: { aProduzir: null, entregues: 0 }, alta: false, prazo: null, semCard: false, entregaEm: null, ...over,
});

describe('a regra do VT', () => {
  it('VT no começo do nome, também depois do RIO', () => {
    for (const c of ['VT Upfront 2027', 'RIO VT Convenção', 'Rio VT Prêmio 3/12', 'vt resultados 3T', 'VT-Acionistas', 'RIO(VT) Festa', 'VT']) expect(ehVT(c, PRACAS_DE_FABRICA), c).toBe(true);
  });

  it('não é VT: o vt no meio de uma palavra, o VT fora do começo, nem o RIO sem separador', () => {
    for (const c of ['VTV Festa', 'Convite 2/12', 'Show da Noite VT', 'Festa VT 3/12', 'RIOVT Festa', 'RIOS VT', 'Avt 2', '', 'RIO']) expect(ehVT(c, PRACAS_DE_FABRICA), c).toBe(false);
  });

  it('o RIO é a regra da praça: com outra palavra no começo, ela sai no lugar', () => {
    const comBH = [...PRACAS_DE_FABRICA, { sigla: 'BH', nome: 'Belo Horizonte', padrao: false, regra: { onde: 'comeco' as const, palavras: ['BH'] }, tambem: [], entrada: '', saida: '', opcao: '' }];
    expect(ehVT('BH VT Festa', comBH)).toBe(true);
    expect(ehVT('BH VT Festa', PRACAS_DE_FABRICA)).toBe(false);
  });
});

describe('a regra do filme', () => {
  it('filme é a Produção ligada a um filme; sem designer, é filme sem designer', () => {
    expect(ehFilme(card('a', { filme: true }))).toBe(true);
    expect(ehFilme(card('a'))).toBe(false);
    expect(filmeSemDesigner(card('a', { filme: true }))).toBe(true);
    expect(filmeSemDesigner(card('a', { filme: true, designers: ['Dora Lima'] }))).toBe(false);
    expect(filmeSemDesigner(card('a'))).toBe(false);
  });
});

describe('o bloco de cada card', () => {
  it('o VT no bloco dos VTs, o filme sem designer no dos filmes, o resto na praça; nunca repetido', () => {
    expect(blocoDoCard(card('VT Upfront', { praca: 'G5' }), PRACAS_DE_FABRICA)).toBe(BLOCO_DOS_VTS);
    expect(blocoDoCard(card('RIO VT Festa', { praca: 'RJ' }), PRACAS_DE_FABRICA)).toBe(BLOCO_DOS_VTS);
    expect(blocoDoCard(card('Filme', { filme: true }), PRACAS_DE_FABRICA)).toBe(BLOCO_DOS_FILMES);
    expect(blocoDoCard(card('Filme', { filme: true, designers: ['Dora'] }), PRACAS_DE_FABRICA)).toBe('G5');
    expect(blocoDoCard(card('Show', { praca: 'SP' }), PRACAS_DE_FABRICA)).toBe('SP');
  });

  it('os blocos: as praças, e no fim os filmes sem designer e os VTs (também vazios), cada card num só', () => {
    const cards = [card('Show SP', { praca: 'SP' }), card('VT Upfront'), card('Filme', { filme: true }), card('Filme pego', { filme: true, designers: ['Dora'], etapa: 'produzindo' })];
    const blocos = blocosDasProducoes(cards, PRACAS_DE_FABRICA);
    expect(blocos.map((b) => [b.praca, b.tipo ?? 'praca', siglaDoBloco(b), b.nome])).toEqual([
      ['G5', 'praca', 'G5', 'Rede (G5)'],
      ['RJ', 'praca', 'RJ', 'Rio'],
      ['SP', 'praca', 'SP', 'São Paulo'],
      ['INTER', 'praca', 'INTER', 'Internacional'],
      [BLOCO_DOS_FILMES, 'filmes', 'Filmes', 'sem designer'],
      [BLOCO_DOS_VTS, 'vts', 'VTs', 'acionistas, reuniões e eventos'],
    ]);
    const ids = Object.fromEntries(blocos.map((b) => [b.praca, COLUNAS_DO_BLOCO.flatMap((k) => b.colunas[k].map((c) => c.id))]));
    expect(ids).toMatchObject({ G5: ['Filme pego'], SP: ['Show SP'], [BLOCO_DOS_FILMES]: ['Filme'], [BLOCO_DOS_VTS]: ['VT Upfront'] });
    expect(blocosDasProducoes([], PRACAS_DE_FABRICA).filter((b) => b.tipo).map((b) => b.praca)).toEqual([BLOCO_DOS_FILMES, BLOCO_DOS_VTS]);
  });

  it('o filme que ganha designer sai do bloco dos filmes para a praça, e volta quando fica sem', () => {
    const filme = card('Filme', { filme: true });
    const tela: TelaDeProducoes = { entregueDias: 3, voce: { designer: 'Lia' }, blocos: blocosDasProducoes([filme], PRACAS_DE_FABRICA) };
    const onde = (t: TelaDeProducoes) => t.blocos.filter((b) => COLUNAS_DO_BLOCO.some((k) => b.colunas[k].length)).map((b) => b.praca);
    const pego = comOCard(tela, { ...filme, designers: ['Lia'], etapa: 'produzindo' }, PRACAS_DE_FABRICA);
    expect(onde(pego)).toEqual(['G5']);
    expect(onde(comOCard(pego, filme, PRACAS_DE_FABRICA))).toEqual([BLOCO_DOS_FILMES]);
  });
});

describe('os filtros "sem designer" e "meus cards"', () => {
  const a = card('a');
  const b = card('b', { designers: ['Lia Moura', 'Renata Sá'] });
  const c = card('c', { designers: ['Renata Sá'] });
  const d = card('d', { designers: ['lia moura'] });

  it('"meus cards" acha a Produção para todos os designers dela, sem caixa nem acento', () => {
    expect(ehDoDesigner(b, 'Lia Moura')).toBe(true);
    expect(ehDoDesigner(b, 'Renata Sa')).toBe(true);
    expect(ehDoDesigner(d, 'Lia Moura')).toBe(true);
    expect(ehDoDesigner(c, 'Lia Moura')).toBe(false);
    expect(ehDoDesigner(b, null)).toBe(false);
  });

  it('sem filtro, tudo; com um, só os dele; com os dois, os de um ou de outro', () => {
    const passam = (f: typeof SEM_FILTROS, voce: string | null = 'Lia Moura') => [a, b, c, d].filter((x) => passaNosFiltros(x, f, voce)).map((x) => x.id);
    expect(passam(SEM_FILTROS)).toEqual(['a', 'b', 'c', 'd']);
    expect(passam({ semDesigner: true, meus: false })).toEqual(['a']);
    expect(passam({ semDesigner: false, meus: true })).toEqual(['b', 'd']);
    expect(passam({ semDesigner: true, meus: true })).toEqual(['a', 'b', 'd']);
    // sem o designer ligado, "meus cards" não filtra
    expect(passam({ semDesigner: false, meus: true }, null)).toEqual(['a', 'b', 'c', 'd']);
    expect(passam({ semDesigner: true, meus: true }, null)).toEqual(['a']);
  });

  it('a tela com os filtros: os mesmos blocos, só com os que passam; e as contagens de cada filtro', () => {
    const tela = { entregueDias: 3, voce: { designer: 'Lia Moura' }, blocos: blocosDasProducoes([a, b, c, { ...d, etapa: 'entregue' as const }], PRACAS_DE_FABRICA) };
    expect(soComOsFiltros(tela, SEM_FILTROS, 'Lia Moura')).toBe(tela);
    const filtrada = soComOsFiltros(tela, { semDesigner: false, meus: true }, 'Lia Moura');
    expect(filtrada.blocos.map((x) => x.praca)).toEqual(tela.blocos.map((x) => x.praca));
    expect(filtrada.blocos[0].colunas).toEqual({ entrada: [b], produzindo: [], entregue: [{ ...d, etapa: 'entregue' }] });
    expect(contasDosFiltros(tela, 'Lia Moura')).toEqual({ semDesigner: 1, meus: 2 });
    expect(contasDosFiltros(tela, null)).toEqual({ semDesigner: 1, meus: 0 });
  });

  it('lembrados por pessoa: o que não vale conta como nenhum', () => {
    expect(filtrosDe({ [CHAVE_DOS_FILTROS]: { semDesigner: true, meus: false } })).toEqual({ semDesigner: true, meus: false });
    expect(filtrosDe({ [CHAVE_DOS_FILTROS]: { semDesigner: true } })).toEqual(SEM_FILTROS);
    expect(filtrosDe({ [CHAVE_DOS_FILTROS]: 'meus' })).toEqual(SEM_FILTROS);
    expect(filtrosDe(undefined)).toEqual(SEM_FILTROS);
    expect(recusaDosFiltros({ semDesigner: false, meus: true })).toBe('');
    for (const ruim of [null, 'meus', { semDesigner: 1, meus: false }, { semDesigner: true, meus: false, outro: true }]) expect(recusaDosFiltros(ruim)).toBe('Filtros das Produções inválidos: mande { semDesigner, meus }, os dois sim ou não.');
  });
});
