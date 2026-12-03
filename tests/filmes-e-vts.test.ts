import { describe, expect, it } from 'vitest';
import { CHAVE_DOS_FILTROS, SEM_FILTROS, contasDosFiltros, ehDoDesigner, filtrosDe, passaNosFiltros, recusaDosFiltros, soComOsFiltros } from '../src/modelo/filmesEVts.ts';
import { COLUNAS_DO_BLOCO, abertasNoComeco, blocoDoCard, blocosDasProducoes, comOCard, siglaDoBloco, type CardDaProducao, type TelaDeProducoes } from '../src/modelo/producoesPorPraca.ts';
import { cardDeFilmePelaPraca } from '../src/modelo/cardsDeFilme.ts';
import { PRACAS_DE_FABRICA, bateNoCard, claqueteDaPraca, comAsSemOpcaoDeFabrica, pracaDasListas, pracaSemOpcaoDoCard, pracasDaConfiguracao, reconhecerPraca, siglasDasPracas, type Praca } from '../src/modelo/pracas.ts';

/* #217, #282: nas Produções, os Filmes e os VTs são praças sem opção no Trello, com a regra, a ordem e o "também lida
   como" da Configuração, e o bloco delas vem das praças; a tela inteira tem os filtros "sem designer" e "meus cards".
   As regras são puras e servem às outras visões (#223). */

const card = (id: string, over: Partial<CardDaProducao> = {}): CardDaProducao => ({
  id, claquete: id, atracao: '', praca: 'G5', etapa: 'entrada', marcador: '', designers: [], artes: { aProduzir: null, entregues: 0 }, alta: false, prazo: null, semCard: false, entregaEm: null, ...over,
});
const VTS = PRACAS_DE_FABRICA.find((p) => p.sigla === 'VTS')!;
const FILMES = PRACAS_DE_FABRICA.find((p) => p.sigla === 'FILMES')!;

describe('os Filmes e os VTs como praças sem opção no Trello (#282)', () => {
  it('de fábrica: os Filmes ("tem a etiqueta" FILMES) e os VTs ("começa com" VT ou RIO VT, antes do RJ), sem opção nem lista', () => {
    expect(PRACAS_DE_FABRICA.map((p) => [p.sigla, p.semOpcao ?? false])).toEqual([['G5', false], ['FILMES', true], ['VTS', true], ['RJ', false], ['SP', false], ['INTER', false]]);
    expect(FILMES.regra).toEqual({ onde: 'etiqueta', palavras: ['FILMES', 'FILME'] });
    expect(VTS.regra).toEqual({ onde: 'comeco', palavras: ['VT', 'RIO VT'] });
    expect([FILMES, VTS].map((p) => [p.entrada, p.saida, p.opcao, p.padrao])).toEqual([['', '', '', false], ['', '', '', false]]);
    // nem as variáveis de hoje dão lista ou opção a elas
    const env = { TRELLO_LISTA_FILMES: 'listaDosFilmes', TRELLO_LISTA_VTS: 'x', TRELLO_PRACAS: 'FILMES=o1,VTS=o2' };
    expect(pracasDaConfiguracao(env).filter((p) => p.semOpcao).map((p) => [p.entrada, p.opcao])).toEqual([['', ''], ['', '']]);
  });

  it('não dizem a praça da claquete: "VT Festa" é da padrão, "RIO VT Festa" é do RJ (a praça do card no Trello)', () => {
    expect(reconhecerPraca('VT Festa', PRACAS_DE_FABRICA)).toBe('G5');
    expect(reconhecerPraca('RIO VT Festa', PRACAS_DE_FABRICA)).toBe('RJ');
    expect(reconhecerPraca('VT Festa SP', PRACAS_DE_FABRICA)).toBe('SP');
    expect(siglasDasPracas(PRACAS_DE_FABRICA)).toEqual(['G5', 'RJ', 'SP', 'INTER']);
  });

  it('a regra no card: "começa com" a palavra inteira, também depois da praça; "tem a etiqueta", sem caixa nem acento', () => {
    for (const c of ['VT Upfront 2027', 'RIO VT Convenção', 'Rio VT Prêmio 3/12', 'vt resultados 3T', 'VT-Acionistas', 'RIO(VT) Festa', 'VT', 'Rio-VT Festa']) expect(bateNoCard(VTS.regra, { claquete: c }), c).toBe(true);
    for (const c of ['VTV Festa', 'Convite 2/12', 'Show da Noite VT', 'Festa VT 3/12', 'RIOVT Festa', 'RIOS VT', 'Avt 2', '', 'RIO']) expect(bateNoCard(VTS.regra, { claquete: c }), c).toBe(false);
    expect(bateNoCard(FILMES.regra, { claquete: 'X', etiquetasDoTrello: ['Filmes'] })).toBe(true);
    expect(bateNoCard(FILMES.regra, { claquete: 'X', etiquetasDoTrello: ['filme'] })).toBe(true);
    expect(bateNoCard(FILMES.regra, { claquete: 'X', etiquetasDoTrello: ['PRODUZINDO'] })).toBe(false);
    // o card da prévia conta mesmo sem a etiqueta
    expect(bateNoCard(FILMES.regra, { claquete: 'X', daPrevia: true })).toBe(true);
    expect(bateNoCard(FILMES.regra, { claquete: 'Filmes' })).toBe(false);
  });

  it('a ordem decide: com os VTs antes do RJ, "RIO VT …" é VT; com o RJ antes, fica no RJ', () => {
    expect(pracaSemOpcaoDoCard({ claquete: 'RIO VT Festa' }, PRACAS_DE_FABRICA)?.sigla).toBe('VTS');
    const rjAntes = ['G5', 'RJ', 'FILMES', 'VTS', 'SP', 'INTER'].map((s) => PRACAS_DE_FABRICA.find((p) => p.sigla === s)!);
    expect(pracaSemOpcaoDoCard({ claquete: 'RIO VT Festa' }, rjAntes)).toBeNull();
    expect(pracaSemOpcaoDoCard({ claquete: 'VT Festa' }, rjAntes)?.sigla).toBe('VTS');
    // o "também lida como" da praça sem opção vale no fim da claquete, quando nenhuma regra bate
    const comTambem = PRACAS_DE_FABRICA.map((p) => (p.sigla === 'VTS' ? { ...p, tambem: ['ACIONISTAS'] } : p));
    expect(pracaSemOpcaoDoCard({ claquete: 'Resultados 3T ACIONISTAS' }, comTambem)?.sigla).toBe('VTS');
  });

  it('a lista vem da praça sem opção quando ela tem (as que já existem); senão, a da praça do card', () => {
    const comListas = PRACAS_DE_FABRICA.map((p) => (p.sigla === 'G5' ? { ...p, entrada: 'eG5', saida: 'sG5' } : p.sigla === 'FILMES' ? { ...p, entrada: 'listaDosFilmes' } : p));
    expect(pracaDasListas({ claquete: 'Filme', praca: 'G5', daPrevia: true }, comListas)).toMatchObject({ entrada: 'listaDosFilmes', saida: 'sG5' });
    expect(pracaDasListas({ claquete: 'VT Festa', praca: 'G5' }, comListas)).toMatchObject({ sigla: 'G5', entrada: 'eG5', saida: 'sG5' });
    expect(pracaDasListas({ claquete: 'Show', praca: 'G5' }, comListas)).toMatchObject({ sigla: 'G5', entrada: 'eG5' });
  });

  it('a claquete do pedido ganha a marca da praça sem opção quando ainda não tem: o "VT" na frente; a etiqueta, como veio', () => {
    expect(claqueteDaPraca('FESTA 3/12', VTS)).toBe('VT FESTA 3/12');
    expect(claqueteDaPraca('VT FESTA 3/12', VTS)).toBe('VT FESTA 3/12');
    expect(claqueteDaPraca('RIO VT FESTA', VTS)).toBe('RIO VT FESTA');
    expect(claqueteDaPraca('SUPERCINE 5/12', FILMES)).toBe('SUPERCINE 5/12');
  });

  it('a coleção salva antes ganha os Filmes e os VTs antes da primeira praça do Trello com regra; a que já tem, fica', () => {
    const antigas: Praca[] = PRACAS_DE_FABRICA.filter((p) => !p.semOpcao).map((p) => ({ ...p }));
    expect(comAsSemOpcaoDeFabrica(antigas).map((p) => p.sigla)).toEqual(['G5', 'FILMES', 'VTS', 'RJ', 'SP', 'INTER']);
    const jaTem = [...antigas, { ...VTS, sigla: 'EVENTOS' }];
    expect(comAsSemOpcaoDeFabrica(jaTem).map((p) => p.sigla)).toEqual(['G5', 'RJ', 'SP', 'INTER', 'EVENTOS']);
  });

  it('a salva sem opção: sem opção nem padrão; "tem a etiqueta" só nela', () => {
    const lidas = pracasDaConfiguracao({ PRACAS: JSON.stringify([{ sigla: 'FILMES', semOpcao: true, padrao: true, opcao: 'x', regra: { onde: 'etiqueta', palavras: ['Filmes'] } }, { sigla: 'G5' }, { sigla: 'XX', regra: { onde: 'etiqueta', palavras: ['A'] } }]) });
    expect(lidas.map((p) => [p.sigla, p.semOpcao ?? false, p.padrao, p.opcao, p.regra?.onde ?? null])).toEqual([['FILMES', true, false, '', 'etiqueta'], ['G5', false, true, '', null], ['XX', false, false, '', null]]);
    // só praças sem opção: valem as de fábrica
    expect(pracasDaConfiguracao({ PRACAS: JSON.stringify([{ sigla: 'FILMES', semOpcao: true }]) }).map((p) => p.sigla)).toEqual(PRACAS_DE_FABRICA.map((p) => p.sigla));
  });
});

describe('#365: a praça Filmes fica marcada de forma explícita', () => {
  const EVENTOS: Praca = { ...FILMES, sigla: 'EVENTOS', nome: 'Eventos', regra: { onde: 'etiqueta', palavras: ['EVENTO'] }, filmes: undefined };
  it('de fábrica, só a Filmes é a dos filmes', () => {
    expect(PRACAS_DE_FABRICA.filter((p) => p.filmes).map((p) => p.sigla)).toEqual(['FILMES']);
  });
  it('a coleção salva antes do #365 (sem a marca) ganha a marca na praça FILMES sem opção; a salva com a marca fica com ela', () => {
    const antes = pracasDaConfiguracao({ PRACAS: JSON.stringify([{ sigla: 'G5', padrao: true }, { sigla: 'EVENTOS', semOpcao: true, regra: { onde: 'etiqueta', palavras: ['EVENTO'] } }, { sigla: 'FILMES', semOpcao: true, regra: { onde: 'etiqueta', palavras: ['FILMES', 'FILME'] } }]) });
    expect(antes.map((p) => [p.sigla, p.filmes ?? false])).toEqual([['G5', false], ['EVENTOS', false], ['FILMES', true]]);
    const marcada = pracasDaConfiguracao({ PRACAS: JSON.stringify([{ sigla: 'G5', padrao: true }, { sigla: 'CINEMA', semOpcao: true, filmes: true, regra: { onde: 'etiqueta', palavras: ['FILMES'] } }, { sigla: 'FILMES', semOpcao: true, regra: { onde: 'etiqueta', palavras: ['FILME'] } }]) });
    expect(marcada.map((p) => [p.sigla, p.filmes ?? false])).toEqual([['G5', false], ['CINEMA', true], ['FILMES', false]]);
    // a marca é de uma só, e só da praça sem opção no Trello
    const duas = pracasDaConfiguracao({ PRACAS: JSON.stringify([{ sigla: 'G5', padrao: true, filmes: true }, { sigla: 'A', semOpcao: true, filmes: true }, { sigla: 'B', semOpcao: true, filmes: true }]) });
    expect(duas.map((p) => [p.sigla, p.filmes ?? false])).toEqual([['G5', false], ['A', true], ['B', false]]);
  });
  it('outra praça com regra de etiqueta não vira filme, nem antes dos Filmes; o card da prévia fica nos Filmes', () => {
    const pracas = [PRACAS_DE_FABRICA[0], EVENTOS, ...PRACAS_DE_FABRICA.slice(1)];
    expect(cardDeFilmePelaPraca({ name: 'FESTA 25/12', labels: [{ name: 'EVENTO' }] }, pracas)).toBe(false);
    expect(blocoDoCard({ claquete: 'FESTA 25/12', praca: 'G5', etiquetasDoTrello: ['EVENTO'] }, pracas)).toBe('EVENTOS');
    expect(cardDeFilmePelaPraca({ name: 'SUPERCINE 25/12 - X', labels: [{ name: 'FILMES' }] }, pracas)).toBe(true);
    expect(blocoDoCard({ claquete: 'SUPERCINE 25/12 - X', praca: 'G5', daPrevia: true }, pracas)).toBe('FILMES');
  });
});

describe('o bloco de cada card', () => {
  it('o card da prévia (a etiqueta Filmes) no dos Filmes, com ou sem designer; o VT no dos VTs; o resto na praça', () => {
    expect(blocoDoCard(card('VT Upfront', { praca: 'G5' }), PRACAS_DE_FABRICA)).toBe('VTS');
    expect(blocoDoCard(card('RIO VT Festa', { praca: 'RJ' }), PRACAS_DE_FABRICA)).toBe('VTS');
    expect(blocoDoCard(card('Filme', { daPrevia: true }), PRACAS_DE_FABRICA)).toBe('FILMES');
    expect(blocoDoCard(card('Filme', { daPrevia: true, designers: ['Dora'], etapa: 'produzindo' }), PRACAS_DE_FABRICA)).toBe('FILMES');
    expect(blocoDoCard(card('Filme', { etiquetasDoTrello: ['FILMES'], designers: ['Dora'], etapa: 'entregue' }), PRACAS_DE_FABRICA)).toBe('FILMES');
    expect(blocoDoCard(card('Show', { praca: 'SP' }), PRACAS_DE_FABRICA)).toBe('SP');
  });

  it('o card de atração da sessão (o do IBMS), mesmo ligado a um filme, fica na praça da exibição', () => {
    expect(blocoDoCard(card('SESSAO DE SABADO 12/12 - ESPOSA DE MENTIRINHA', { filme: true, praca: 'G5' }), PRACAS_DE_FABRICA)).toBe('G5');
    expect(blocoDoCard(card('RIO SUPERCINE 5/12', { filme: true, praca: 'RJ' }), PRACAS_DE_FABRICA)).toBe('RJ');
  });

  it('os blocos: um por praça, na ordem das praças (as sem opção também, vazias), cada card num só', () => {
    const cards = [card('Show SP', { praca: 'SP' }), card('VT Upfront'), card('Filme', { daPrevia: true }), card('Filme pego', { daPrevia: true, designers: ['Dora'], etapa: 'produzindo' }), card('Sessao', { filme: true })];
    const blocos = blocosDasProducoes(cards, PRACAS_DE_FABRICA);
    expect(blocos.map((b) => [b.praca, b.semOpcao ?? false, siglaDoBloco(b), b.nome])).toEqual([
      ['G5', false, 'G5', 'Rede (G5)'],
      ['FILMES', true, 'Filmes', 'Filmes'],
      ['VTS', true, 'VTs', 'VTs'],
      ['RJ', false, 'RJ', 'Rio'],
      ['SP', false, 'SP', 'São Paulo'],
      ['INTER', false, 'INTER', 'Internacional'],
    ]);
    const ids = Object.fromEntries(blocos.map((b) => [b.praca, COLUNAS_DO_BLOCO.flatMap((k) => b.colunas[k].map((c) => c.id))]));
    expect(ids).toMatchObject({ G5: ['Sessao'], SP: ['Show SP'], FILMES: ['Filme', 'Filme pego'], VTS: ['VT Upfront'] });
  });

  it('o Produzir não leva o card da prévia para a praça: ele fica nos Filmes em todas as etapas', () => {
    const filme = card('Filme', { daPrevia: true });
    const tela: TelaDeProducoes = { entregueDias: 3, voce: { designer: 'Lia' }, blocos: blocosDasProducoes([filme], PRACAS_DE_FABRICA) };
    const onde = (t: TelaDeProducoes) => t.blocos.filter((b) => COLUNAS_DO_BLOCO.some((k) => b.colunas[k].length)).map((b) => [b.praca, COLUNAS_DO_BLOCO.find((k) => b.colunas[k].length)]);
    const pego = comOCard(tela, { ...filme, designers: ['Lia'], etapa: 'produzindo' }, PRACAS_DE_FABRICA);
    expect(onde(pego)).toEqual([['FILMES', 'produzindo']]);
    expect(onde(comOCard(pego, { ...filme, designers: ['Lia'], etapa: 'entregue' }, PRACAS_DE_FABRICA))).toEqual([['FILMES', 'entregue']]);
  });

  it('#419: as praças sem opção abrem junto com as outras; só no corte ficam depois delas', () => {
    const siglas = PRACAS_DE_FABRICA.map((p) => p.sigla);
    // #412: todas as praças abrem (sem o limite de 3); #419: as sem opção também, sem esperar sobrar lugar
    expect(abertasNoComeco(siglas, [], 3, ['FILMES', 'VTS'])).toEqual(siglas);
    expect(abertasNoComeco(siglas, [], 6, ['FILMES', 'VTS'])).toEqual(siglas);
    // no celular (até 3), as do Trello primeiro
    expect(abertasNoComeco(siglas, [], 3, ['FILMES', 'VTS'], 3)).toEqual(['G5', 'RJ', 'SP']);
    expect(abertasNoComeco(siglas, ['RJ', 'SP', 'INTER'], 3, ['FILMES', 'VTS'])).toEqual(['G5', 'FILMES', 'VTS']);
    // todas recolhidas: as do Trello primeiro
    expect(abertasNoComeco(siglas, siglas, 2, ['FILMES', 'VTS'])).toEqual(['G5', 'RJ']);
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
