/* Cada card na própria linha da Pauta: a claquete com card do G5 e card de SP são duas linhas, e o nome segue a regra da
   praça (SP termina em "SP", o G5 não leva nada). Nomes fictícios. */
import { describe, expect, it } from 'vitest';
import { chaveNoDia, claqueteComPraca, claquetesParaEscolher, cruzarComAProducao, linhaDaPauta, producoesComDia, soAsQueCasam, type ProducaoNaPauta } from '../src/modelo/pauta';
import { comORascunho, juntarAPublicada } from '../src/modelo/pautaPublicada';
import { claquetesPorPraca, juntarDeNovo, separarLinhas, separarPosicoes } from '../src/modelo/pautaPorPraca';
import { PRACAS_DE_FABRICA, chaveSemPraca } from '../src/modelo/pracas';

const DIA = '2026-12-27';
const semPraca = (chave: string) => chaveSemPraca(chave, PRACAS_DE_FABRICA);
const card = (id: string, claquete: string, praca: string, o: Partial<ProducaoNaPauta> = {}): ProducaoNaPauta => ({ id, claquete, praca, etapa: 'entrada', artes: 2, designers: [], alta: false, entradaEm: '2026-12-22T12:00:00Z', entregaEm: null, ...o });
const linha = (texto: string, id = texto, dia = DIA, editor = '') => ({ ...linhaDaPauta({ id, claquete: texto, data: dia })!, editor });
const cruzar = (textos: string[], cards: ProducaoNaPauta[]) => cruzarComAProducao(textos.map((t) => linha(t)), cards, semPraca, PRACAS_DE_FABRICA).map((l) => [l.nome ?? l.texto, l.producoes!.map((p) => p.id).join()]);

const G5 = card('g5', 'Feira 28/12', 'G5');
const SP = card('sp', 'Feira 28/12 SP', 'SP');
const SP_SEM_NOME = card('sp', 'Feira 28/12', 'SP');

describe('a linha da pauta é de um card só', () => {
  it.each([['com o SP no nome do card', SP], ['sem o SP no nome do card', SP_SEM_NOME]])('a linha "SP" é do card de SP e a sem praça, do G5 (%s)', (_, sp) => {
    expect(cruzar(['Feira 28/12 (AH)', 'Feira 28/12 SP (AH)'], [G5, sp])).toEqual([['Feira 28/12 (AH)', 'g5'], ['Feira 28/12 SP (AH)', 'sp']]);
    expect(cruzar(['Feira 28/12 (AH)', 'Feira 28/12 SP (AH)'], [sp, G5])).toEqual([['Feira 28/12 (AH)', 'g5'], ['Feira 28/12 SP (AH)', 'sp']]);
  });
  it('"Rede" é do G5, e a palavra sai do nome', () => expect(cruzar(['Feira 28/12 REDE (AH)', 'Feira 28/12 Rede'], [SP, G5])).toEqual([['Feira 28/12 (AH)', 'g5'], ['Feira 28/12', 'g5']]));
  it('só com o card de SP, a linha sem praça é dele, e o nome mostra SP', () => {
    for (const sp of [SP, SP_SEM_NOME]) expect(cruzar(['Feira 28/12 (AH)', 'Feira 28/12 REDE'], [sp])).toEqual([['Feira 28/12 SP (AH)', 'sp'], ['Feira 28/12 SP', 'sp']]);
  });
  it('só com o card do G5, a linha "SP" continua ligada a ele, como está escrita', () => expect(cruzar(['Feira 28/12 SP'], [G5])).toEqual([['Feira 28/12 SP', 'g5']]));
  it('no dia, o mesmo card nunca fica em duas claquetes: a da praça dele o tira da emprestada, que fica como está escrita', () => {
    expect(cruzar(['Feira 28/12 SP', 'Feira 28/12 (AH)'], [G5])).toEqual([['Feira 28/12 SP', ''], ['Feira 28/12 (AH)', 'g5']]);
    expect(cruzar(['Feira 28/12', 'Feira 28/12 SP'], [SP])).toEqual([['Feira 28/12', ''], ['Feira 28/12 SP', 'sp']]);
    const [semCard] = cruzarComAProducao([linha('Feira 28/12', 'a', DIA), linha('Feira 28/12 SP', 'b', DIA)], [SP], semPraca, PRACAS_DE_FABRICA);
    expect([semCard.nome, semCard.cardDeOutra, soAsQueCasam([semCard]).linhas]).toEqual([undefined, 'sp', [semCard]]);
    // a linha de outro dia não conta: a mesma claquete em dois dias é o mesmo card
    expect(cruzarComAProducao([linha('Feira 28/12', 'a', DIA), linha('Feira 28/12 SP', 'b', '2026-12-24')], [SP], semPraca, PRACAS_DE_FABRICA).map((l) => [l.nome ?? l.texto, l.producoes?.[0]?.id])).toEqual([['Feira 28/12 SP', 'sp'], ['Feira 28/12 SP', 'sp']]);
    // duas emprestadas: só uma fica com ele
    expect(cruzar(['Feira 28/12 SP', 'Feira 28/12 IN'], [G5]).filter(([, id]) => id)).toHaveLength(1);
  });
  it('o card de nome igual ao da linha ganha do que só é igual sem o "RJ" do fim', () => {
    const [semRJ, comRJ] = [card('sem', 'Feira 28/12', 'SP'), card('com', 'Feira 28/12 RJ', 'SP')];
    for (const cards of [[semRJ, comRJ], [comRJ, semRJ]]) expect(cruzar(['Feira 28/12 RJ SP', 'Feira 28/12 SP'], cards).map(([, id]) => id)).toEqual(['com', 'sem']);
    expect(cruzar(['Feira 28/12 RJ'], [card('g5', 'Feira 28/12', 'G5'), comRJ])).toEqual([['Feira 28/12 RJ SP', 'com']]);
    // sem outro, vale o que só difere nele
    expect(cruzar(['Feira 28/12 RJ SP'], [semRJ])).toEqual([['Feira 28/12 RJ SP', 'sem']]);
    expect(cruzar(['Feira 28/12 SP'], [comRJ])).toEqual([['Feira 28/12 SP', 'com']]);
  });
  it('o card do G5 que leva outra palavra dele no nome a mantém', () => expect(cruzar(['Feira 28/12 MG'], [card('mg', 'Feira 28/12 MG', 'G5')])).toEqual([['Feira 28/12 MG', 'mg']]));
  it('o Rio leva o "RIO" na frente, também quando o card não o traz', () => {
    const rj = card('rj', 'Feira 28/12', 'RJ');
    expect(cruzar(['Feira 28/12', 'RIO Feira 28/12 (AH)'], [G5, rj])).toEqual([['Feira 28/12', 'g5'], ['RIO Feira 28/12 (AH)', 'rj']]);
    expect(cruzar(['Feira 28/12'], [rj])).toEqual([['RIO Feira 28/12', 'rj']]);
  });
  it('a praça sem palavra na regra termina na sigla', () => expect(cruzar(['Feira 28/12', 'Feira 28/12 IN'], [G5, card('in', 'Feira 28/12', 'IN')])).toEqual([['Feira 28/12', 'g5'], ['Feira 28/12 IN', 'in']]));
  it('duas da mesma praça: a que entrou por último', () => expect(cruzar(['Feira 28/12 SP', 'Feira 28/12'], [G5, SP, card('sp2', 'Feira 28/12 SP', 'SP', { entradaEm: '2026-12-23T12:00:00Z' })]).map(([, id]) => id)).toEqual(['sp2', 'g5']));
  it('o código solto do card de SP acha a linha dele, e o de SP não toma a do G5', () => {
    const n = card('n', 'Feira 28/12 N', 'SP');
    expect(cruzar(['Feira 28/12 SP (N)', 'Feira 28/12 SP', 'Feira 28/12 (N)'], [G5, SP, n]).map(([, id]) => id)).toEqual(['n', 'sp', 'g5']);
  });
  it('a chave e a praça separam as linhas da mesma claquete', () => {
    const [a, b, c] = cruzarComAProducao(['Feira 28/12 (AH)', 'Feira 28/12 (H)', 'Feira 28/12 SP'].map((t) => linha(t)), [G5, SP], semPraca, PRACAS_DE_FABRICA);
    expect(a.chave).toBe(b.chave);
    expect(c.chave).not.toBe(a.chave);
  });
});

describe('o nome com a praça', () => {
  it.each([
    ['Feira 28/12', 'SP', 'Feira 28/12 SP'],
    ['Feira 28/12 SP', 'SP', 'Feira 28/12 SP'],
    ['Feira 28/12 (AH)', 'SP', 'Feira 28/12 SP (AH)'],
    ['Feira 28/12 SP (AH)', 'SP', 'Feira 28/12 SP (AH)'],
    ['Feira 28/12 AH', 'SP', 'Feira 28/12 SP (AH)'],
    ['Feira 28/12 (AH)', 'G5', 'Feira 28/12 (AH)'],
    ['Feira 28/12', '', 'Feira 28/12'],
    ['Feira 28/12', 'RJ', 'RIO Feira 28/12'],
    ['RIO Feira 28/12', 'RJ', 'RIO Feira 28/12'],
  ])('%s da %s: %s', (nome, praca, esperado) => expect(claqueteComPraca(nome, praca, PRACAS_DE_FABRICA)).toBe(esperado));
});

describe('o que falta escalar', () => {
  const escolhas = (cards: ProducaoNaPauta[], textos: string[]) => {
    const noDia = producoesComDia(cruzarComAProducao(textos.map((t) => linha(t)), cards, semPraca, PRACAS_DE_FABRICA));
    return claquetesParaEscolher(cards, DIA, semPraca, { noDia, pracas: PRACAS_DE_FABRICA }).map((c) => [c.claquete, c.producoes.join()]);
  };
  it('são duas claquetes, e a de SP fica na lista com a do G5 num dia', () => {
    expect(new Map(escolhas([G5, SP_SEM_NOME], []) as [string, string][])).toEqual(new Map([['Feira 28/12', 'g5'], ['Feira 28/12 SP', 'sp']]));
    expect(escolhas([G5, SP_SEM_NOME], ['Feira 28/12 (AH)'])).toEqual([['Feira 28/12 SP', 'sp']]);
    expect(escolhas([G5, SP_SEM_NOME], ['Feira 28/12 SP'])).toEqual([['Feira 28/12', 'g5']]);
  });
  it.each(['G5', 'SP', 'RJ'])('dois cards da %s cujos nomes só diferem no "RJ" são dois, e o que não está no dia continua na lista', (praca) => {
    const cards = [card('sem', 'Feira 28/12 (AH)', praca), card('com', 'Feira 28/12 RJ (AH)', praca)];
    expect(escolhas(cards, []).map(([, ids]) => ids).sort()).toEqual(['com', 'sem']);
    const escrita = (c: ProducaoNaPauta) => claqueteComPraca(c.claquete, praca, PRACAS_DE_FABRICA);
    expect(escolhas(cards, [escrita(cards[0])])).toEqual([[escrita(cards[1]), 'com']]);
    expect(escolhas(cards, [escrita(cards[1])])).toEqual([[escrita(cards[0]), 'sem']]);
  });
  it('o "RJ" do nome de um card do G5 não o junta ao card do Rio', () => {
    const escolhidas = claquetesParaEscolher([card('g5', 'Feira 28/12 RJ', 'G5'), card('rio', 'Feira 28/12', 'RJ')], DIA, semPraca, { pracas: PRACAS_DE_FABRICA });
    expect(new Set(escolhidas.map((c) => c.chave)).size).toBe(2);
    expect(escolhidas.map((c) => c.claquete).sort()).toEqual(['Feira 28/12 RJ', 'RIO Feira 28/12']);
  });
  it('a chave do dia separa as praças e junta as grafias do mesmo card', () => {
    const chave = chaveNoDia([G5, SP], DIA, semPraca, PRACAS_DE_FABRICA);
    expect(chave('Feira 28/12 (AH)')).toBe(chave('Feira 28/12 REDE'));
    expect(chave('Feira 28/12 SP (AH)')).toBe(chave('Feira 28/12 SP'));
    expect(chave('Feira 28/12 SP')).not.toBe(chave('Feira 28/12'));
    const soSp = chaveNoDia([SP], DIA, semPraca, PRACAS_DE_FABRICA);
    expect(soSp('Feira 28/12')).toBe(soSp('Feira 28/12 SP'));
  });
});

describe('publicar e reler', () => {
  const posicao = (texto: string) => [{ id: 'p', turno: 'manha', editor: 'Ana Exemplo', ilha: '', horario: '6h às 15h', demandas: [{ id: 'd', texto }], avisos: [] }];
  const chaves = (cards: ProducaoNaPauta[]) => (texto: string, dia: string) => chaveNoDia(cards, dia, semPraca, PRACAS_DE_FABRICA)(texto);
  it('a mesma claquete escrita de outro jeito no Teable não dobra; a da outra praça entra', () => {
    const doTeable = [linha('Feira 28/12 REDE', 't1')];
    const junta = (texto: string, cards: ProducaoNaPauta[]) => juntarAPublicada(doTeable, [{ dia: DIA, posicoes: posicao(texto) }], chaves(cards)).map((l) => l.texto);
    expect(junta('Feira 28/12 (AH)', [G5, SP])).toEqual(['Feira 28/12 REDE']);
    expect(junta('Feira 28/12 SP (AH)', [G5, SP])).toEqual(['Feira 28/12 REDE', 'Feira 28/12 SP (AH)']);
    expect(junta('Feira 28/12 SP', [SP])).toEqual(['Feira 28/12 REDE']);
  });
  it('mudar a de SP de lugar no rascunho não leva a do G5', () => {
    const linhas = [linha('Feira 28/12', 't1', DIA, 'Ana Exemplo'), linha('Feira 28/12 SP', 't2', DIA, 'Ana Exemplo')];
    const chaveDe = chaves([G5, SP]);
    const levadas = [{ demanda: 'd', dia: DIA, editor: 'Ana Exemplo', claquete: 'Feira 28/12 SP' }];
    const r = comORascunho(linhas, [{ dia: DIA, posicoes: posicao('Feira 28/12 SP').map((p) => ({ ...p, editor: 'Beto Fictício' })), paraDistribuir: [], publicada: null }], { ondeEsta: () => ({ dia: DIA, editor: 'Beto Fictício' }), ehLevada: () => true, levadas, chaveDe });
    expect(r.map((l) => [l.texto, l.editor])).toEqual([['Feira 28/12', 'Ana Exemplo'], ['Feira 28/12 SP', 'Beto Fictício']]);
  });
});

describe('"PRACAS": o editor faz todas', () => {
  const porPraca = (cards: ProducaoNaPauta[]) => (texto: string, dia: string) => claquetesPorPraca(texto, dia, cards, semPraca, PRACAS_DE_FABRICA);
  const chaves = (cards: ProducaoNaPauta[]) => (texto: string, dia: string) => chaveNoDia(cards, dia, semPraca, PRACAS_DE_FABRICA)(texto);
  const separar = (linhas: ReturnType<typeof linha>[], cards: ProducaoNaPauta[]) => cruzarComAProducao(separarLinhas(linhas, porPraca(cards), chaves(cards)), cards, semPraca, PRACAS_DE_FABRICA).map((l) => [l.id, l.texto, l.editor, l.producoes?.map((p) => p.id).join() ?? l.tipo]);

  it('vira uma linha por card, com o mesmo editor, e as infos vão nas duas', () => {
    expect(separar([linha('Feira 28/12 PRACAS (AH)', 't', DIA, 'Ana Exemplo'), linha('VEM PRONTA', 'i', DIA, 'Ana Exemplo'), linha('Show 29/12', 'x', DIA, 'Ana Exemplo')], [G5, SP_SEM_NOME])).toEqual([
      ['t', 'Feira 28/12 (AH)', 'Ana Exemplo', 'g5'],
      ['i', 'VEM PRONTA', 'Ana Exemplo', 'info'],
      ['t-SP', 'Feira 28/12 SP (AH)', 'Ana Exemplo', 'sp'],
      ['i-SP', 'VEM PRONTA', 'Ana Exemplo', 'info'],
      ['x', 'Show 29/12', 'Ana Exemplo', ''],
    ]);
  });
  it('só com um card, é a linha dele; sem nenhum, fica como está escrita', () => {
    expect(separar([linha('Feira 28/12 PRACAS', 't')], [SP]).map(([, texto]) => texto)).toEqual(['Feira 28/12 SP']);
    expect(separar([linha('Outra 28/12 PRACAS', 't')], [SP]).map(([, texto]) => texto)).toEqual(['Outra 28/12 PRACAS']);
  });
  it('a que também está escrita à parte no dia fica só com a escrita à parte', () => {
    expect(separar([linha('Feira 28/12 PRACAS', 't', DIA, 'Ana Exemplo'), linha('Feira 28/12 SP', 's', DIA, 'Beto Fictício')], [G5, SP])).toEqual([['t', 'Feira 28/12', 'Ana Exemplo', 'g5'], ['s', 'Feira 28/12 SP', 'Beto Fictício', 'sp']]);
  });
  it('no rascunho, separar e juntar de novo devolve o que estava gravado', () => {
    const posicoes = [{ id: 'p', turno: 'manha', editor: 'Ana Exemplo', ilha: '', horario: '6h às 15h', demandas: [{ id: 'a', texto: 'Show 29/12' }, { id: 'd', texto: 'Feira 28/12 PRACAS' }, { id: 'i', texto: 'VEM PRONTA' }], avisos: [] }];
    const cards = [G5, SP];
    const separadas = separarPosicoes(posicoes, DIA, porPraca(cards), chaves(cards)).map((p) => ({ ...p, demandas: p.demandas.map(({ id, texto }) => ({ id, texto })) }));
    expect(separadas[0].demandas.map((d) => [d.id, d.texto])).toEqual([['a', 'Show 29/12'], ['d', 'Feira 28/12'], ['i', 'VEM PRONTA'], ['d-SP', 'Feira 28/12 SP'], ['i-SP', 'VEM PRONTA']]);
    expect(juntarDeNovo(separadas, DIA, { id: 'd', texto: 'Feira 28/12 PRACAS' }, porPraca(cards))).toEqual(posicoes);
    // com a de SP noutro lugar, não junta
    expect(juntarDeNovo(separadas.map((p) => ({ ...p, demandas: p.demandas.filter((d) => d.id !== 'd-SP') })), DIA, { id: 'd', texto: 'Feira 28/12 PRACAS' }, porPraca(cards))).toBeNull();
  });
});
