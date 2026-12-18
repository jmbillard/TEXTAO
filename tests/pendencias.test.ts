import { describe, expect, it } from 'vitest';
import type { AvisoDaManutencao } from '../src/modelo/avisosDaManutencao';
import { abaInicial, claquetesRepetidas, faltaResolvida, listasComPendencias, pendencias, quantasPendencias, veAsPendencias, trechoQueDifere, vizinhosDe, CAMPOS_DA_PRODUCAO, faltasDaProducao, type CardNaComparacao, type CasoDasPendencias, type EntradaDasPendencias, type PassoResolvido, type ProducaoDasPendencias } from '../src/modelo/pendencias';
import type { AtracaoDasPendencias } from '../src/modelo/faltasDasAtracoes';

/* O modelo puro das Pendências (#594, #596, #597): as Produções, as Duplicadas, os Resolvidos e as contagens. Claquetes e
   cards fictícios. */

const card = (codigo: string, entrada: string, o: Partial<CardNaComparacao> = {}): CardNaComparacao => ({
  card: `c0ffee00000000000000${codigo}`,
  producao: `p-${codigo}`,
  codigo,
  claquete: 'Virada na Avenida 31/12 SP',
  entrada,
  etapa: 'entrada',
  designers: [],
  roteiro: null,
  artes: [],
  url: `https://trello.com/c/${codigo}`,
  ...o,
});
const caso = (id: string, praca: string, titulo: string, cards: CardNaComparacao[]): CasoDasPendencias => ({ id, titulo, praca, cards: cards.map((c) => ({ ...c, claquete: titulo })) });
const dia = (n: number) => `2026-12-${String(n).padStart(2, '0')}T13:00:00.000Z`;
// k2 virou caso no dia 5 (o segundo card), k3 no dia 8, k1 no dia 11
const CASOS = [
  caso('k1', 'SP', 'Virada na Avenida 31/12 SP', [card('aa01', dia(1)), card('aa02', dia(11))]),
  caso('k2', 'RJ', 'Rio Fictício 20/12 RJ', [card('bb01', dia(2)), card('bb02', dia(5)), card('bb03', dia(14))]),
  caso('k3', 'SP', 'Cozinha Ação 03/12 SP', [card('cc01', dia(7)), card('cc02', dia(8))]),
];
const passo = (id: string, em: string, itens: PassoResolvido['itens'], texto = `Passo ${id}`): PassoResolvido => ({ id, lista: 'duplicadas', texto, em, itens });
let itens = 0;
const item = (rotulo: string, naoDesfaz: string | null = null) => ({ id: String(++itens), rotulo, verbo: 'Devolver a Produção', naoDesfaz, confirma: null });
const entrada = (duplicadas = CASOS, o: Partial<EntradaDasPendencias> = {}, resolvidos: PassoResolvido[] = [], producoes: ProducaoDasPendencias[] = [], manutencao: AvisoDaManutencao[] = []): EntradaDasPendencias => ({ itens: { atracoes: [], producoes, duplicadas, manutencao, resolvidos }, desligadas: [], soOlhar: false, atracoes: [], categorias: [], caminhos: [], ...o });
const MANUTENCAO = { id: 'manutencao', nome: 'Manutenção', icone: 'ajustes', total: 0, comPraca: true, desligada: false };
const daLista = (p: ReturnType<typeof pendencias>, id: string) => p.listas.find((l) => l.id === id)!;
const dup = (p: ReturnType<typeof pendencias>) => daLista(p, 'duplicadas');

describe('as Pendências: a fila das Duplicadas e as contagens', () => {
  it('a fila única, do caso que espera há mais tempo ao mais novo, e a aba conta quantos são', () => {
    const p = pendencias(entrada());
    expect(p.itens.duplicadas.map((c) => c.id)).toEqual(['k2', 'k3', 'k1']);
    expect(dup(p)).toEqual({ id: 'duplicadas', nome: 'Duplicadas', icone: 'paginas', total: 3, comPraca: true, desligada: false });
  });

  it('a lista desligada no servidor vem marcada', () => {
    expect(dup(pendencias(entrada([], { desligadas: ['duplicadas'] })))).toMatchObject({ total: 0, desligada: true });
  });

  it('a praça escolhida vale para a lista e para a contagem, e diz se há casos nas outras', () => {
    const p = pendencias(entrada(), { praca: 'SP' });
    expect(p.itens.duplicadas.map((c) => c.id)).toEqual(['k3', 'k1']);
    expect(dup(p).total).toBe(2);
    expect(p.noutrasPracas.duplicadas).toBe(true);
    expect(pendencias(entrada(CASOS.filter((c) => c.praca === 'SP')), { praca: 'SP' }).noutrasPracas.duplicadas).toBe(false);
    expect(pendencias(entrada()).noutrasPracas.duplicadas).toBe(false);
  });

  it('a busca não diferencia acento nem caixa, procura no título, na claquete e no código do card, e não muda o número da aba', () => {
    const achar = (busca: string) => pendencias(entrada(), { busca }).itens.duplicadas.map((c) => c.id);
    expect(achar('cozinha acao')).toEqual(['k3']);
    expect(achar('RIO FICTICIO')).toEqual(['k2']);
    expect(achar('bb03')).toEqual(['k2']);
    expect(achar('  ')).toEqual(['k2', 'k3', 'k1']);
    expect(dup(pendencias(entrada(), { busca: 'cozinha' })).total).toBe(3);
    expect(dup(pendencias(entrada(), { busca: 'cozinha', praca: 'RJ' })).total).toBe(1);
  });

  it('o card apagado sai do caso na hora, o caso fecha quando sobra um card, e a fila não muda de ordem', () => {
    const p = pendencias(entrada(), { apagadas: new Set(['p-aa01', 'p-bb02']) });
    expect(p.itens.duplicadas.map((c) => c.id)).toEqual(['k2', 'k3']);
    expect(p.itens.duplicadas[0].cards.map((c) => c.codigo)).toEqual(['bb01', 'bb03']);
    expect(dup(p).total).toBe(2);
  });

  it('a linha que só o Teable tem (sem Produção) fica no caso', () => {
    const k = caso('k9', 'SP', 'Só no Teable 01/12 SP', [card('dd01', dia(1), { producao: null }), card('dd02', dia(2)), card('dd03', dia(3))]);
    const p = pendencias(entrada([k]), { apagadas: new Set(['p-dd02']) });
    expect(p.itens.duplicadas[0].cards.map((c) => c.codigo)).toEqual(['dd01', 'dd03']);
  });
});

describe('os Resolvidos', () => {
  const HOJE = [
    passo('1', '2026-12-17T12:05:00.000Z', [item('Virada na Avenida 31/12 SP: apagado o card aa01')], 'Virada na Avenida 31/12 SP: apagado o card aa01. Fica o card aa02'),
    passo('2', '2026-12-17T14:40:00.000Z', [item('Rio Fictício 20/12 RJ: apagado o card bb02', 'A Produção já voltou.')]),
    passo('3', '2026-12-17T13:10:00.000Z', [item('Cozinha 1', 'A Produção já voltou.'), item('Cozinha 2')]),
  ];

  it('é a aba de depois das listas, do passo mais novo ao mais velho, e conta só os passos que ainda se desfazem', () => {
    const p = pendencias(entrada(CASOS, {}, HOJE));
    expect(p.listas.map((l) => l.id)).toEqual(['atracoes', 'producoes', 'duplicadas', 'manutencao']);
    expect(p.resolvidos).toEqual({ id: 'resolvidos', nome: 'Resolvidos', icone: 'historico', total: 2, comPraca: false, desligada: false });
    expect(p.itens.resolvidos.map((x) => x.id)).toEqual(['2', '3', '1']);
  });

  it('a praça não vale para eles; a busca procura no texto do passo e no de cada registro', () => {
    expect(pendencias(entrada(CASOS, {}, HOJE), { praca: 'RJ' }).itens.resolvidos).toHaveLength(3);
    expect(pendencias(entrada(CASOS, {}, HOJE), { busca: 'cozinha 2' }).itens.resolvidos.map((x) => x.id)).toEqual(['3']);
    expect(pendencias(entrada(CASOS, {}, HOJE), { busca: 'aa02' }).itens.resolvidos.map((x) => x.id)).toEqual(['1']);
  });
});

describe('a Manutenção (#602)', () => {
  const base = { tambem: null, codigo: '', url: null };
  const fora = (id: string, praca: string, em: string, o: Partial<AvisoDaManutencao> = {}): AvisoDaManutencao => ({ ...base, id: `fora:${id}`, tipo: 'fora', producao: id, titulo: `Fora ${id} 01/12 ${praca}`, praca, em, como: 'apagado', artes: { entregues: 0, total: 0 }, apagadaHoje: null, ...o }) as AvisoDaManutencao;
  const parou = (id: string, praca: string, em: string): AvisoDaManutencao => ({ ...base, id: `apagar:${id}`, tipo: 'apagar', producao: id, titulo: `Parou ${id} 02/12 ${praca}`, praca, codigo: `cc${id}`, em, por: 'Pessoa Fictícia', teable: true, trello: false, erro: null });
  const AVISOS = [fora('p1', 'SP', dia(9)), parou('p2', 'RJ', dia(3)), fora('p3', 'SP', dia(5))];

  it('uma fila só dos dois tipos, do que espera há mais tempo ao mais novo, com a praça e a busca pelo código', () => {
    const p = pendencias(entrada([], {}, [], [], AVISOS));
    expect(p.itens.manutencao.map((a) => a.id)).toEqual(['apagar:p2', 'fora:p3', 'fora:p1']);
    expect(daLista(p, 'manutencao')).toEqual({ ...MANUTENCAO, total: 3 });
    expect(pendencias(entrada([], {}, [], [], AVISOS), { praca: 'SP' }).itens.manutencao.map((a) => a.producao)).toEqual(['p3', 'p1']);
    expect(pendencias(entrada([], {}, [], [], AVISOS), { busca: 'CCP2' }).itens.manutencao.map((a) => a.producao)).toEqual(['p2']);
  });

  it('a Produção fora do Trello apagada agora nesta janela sai na hora; o apagar que parou fica', () => {
    const p = pendencias(entrada([], {}, [], [], AVISOS), { apagadas: new Set(['p1', 'p2']) });
    expect(p.itens.manutencao.map((a) => a.id)).toEqual(['apagar:p2', 'fora:p3']);
  });

  it('entra nas portas com a unidade dela e os títulos como claquetes', () => {
    expect(listasComPendencias(entrada([], {}, [], [], AVISOS))).toEqual([{ id: 'manutencao', nome: 'Manutenção', total: 3, unidade: { um: 'aviso', varios: 'avisos' }, nomes: ['Parou p2 02/12 RJ', 'Fora p3 01/12 SP', 'Fora p1 01/12 SP'], claquetes: true }]);
  });
});

describe('as portas das Pendências (#595): o bloco do Hoje e a bolinha da Configuração', () => {
  it('uma linha por lista com itens, contada em todas as praças como a tela conta, com os títulos na ordem da fila', () => {
    const listas = listasComPendencias(entrada());
    expect(listas).toEqual([{ id: 'duplicadas', nome: 'Duplicadas', total: 3, unidade: { um: 'caso', varios: 'casos' }, nomes: ['Rio Fictício 20/12 RJ', 'Cozinha Ação 03/12 SP', 'Virada na Avenida 31/12 SP'], claquetes: true }]);
    // a bolinha da Configuração soma as listas
    expect(quantasPendencias(listas)).toBe(3);
    expect(quantasPendencias([])).toBe(0);
  });
  it('a lista sem itens não ganha linha', () => {
    expect(listasComPendencias(entrada([]))).toEqual([]);
    expect(listasComPendencias(entrada([], { desligadas: ['duplicadas'] }))).toEqual([]);
    // os Resolvidos são o que já foi feito: não viram porta
    expect(listasComPendencias(entrada([], {}, [passo('1', '2026-12-17T12:05:00.000Z', [item('Um')])]))).toEqual([]);
  });
});

describe('quem vê as Pendências e as portas (#594, #595)', () => {
  it('só o Administrador de verdade, e ninguém na demonstração', () => {
    expect(veAsPendencias({ administradorDeVerdade: true, demonstracao: false })).toBe(true);
    expect(veAsPendencias({ administradorDeVerdade: false, demonstracao: false })).toBe(false);
    expect(veAsPendencias({ administradorDeVerdade: true, demonstracao: true })).toBe(false);
  });
});

describe('a aba em que a tela abre', () => {
  it('a pedida, se existe; senão a primeira com o que resolver; sem nada, a primeira', () => {
    const listas = pendencias(entrada()).listas;
    expect(abaInicial(listas, 'duplicadas')).toBe('duplicadas');
    expect(abaInicial(listas, 'resolvidos')).toBe('resolvidos');
    expect(abaInicial(listas, 'outra')).toBe('duplicadas');
    expect(abaInicial(pendencias(entrada([])).listas)).toBe('atracoes');
  });

  it('os Resolvidos não abrem a tela sozinhos, mesmo com o que desfazer', () => {
    const p = pendencias(entrada([], {}, [passo('1', '2026-12-17T12:05:00.000Z', [item('Um')])]));
    expect(p.resolvidos.total).toBe(1);
    expect(abaInicial(p.listas)).toBe('atracoes');
  });
});

describe('o trecho da claquete que difere entre os cards', () => {
  it('marca o meio diferente e guarda o começo e o fim iguais', () => {
    expect(trechoQueDifere('Virada (B) 31/12 SP', ['Virada (B) 31/12 SP', 'Virada (C) 31/12 SP'])).toEqual({ antes: 'Virada (', meio: 'B', depois: ') 31/12 SP' });
  });
  it('com todas iguais, nada a marcar', () => {
    expect(trechoQueDifere('Virada 31/12 SP', ['Virada 31/12 SP', 'Virada 31/12 SP'])).toBeNull();
  });
  it('quando o outro card tem um trecho a mais, o meio fica vazio no lugar dele', () => {
    expect(trechoQueDifere('Virada 31/12 SP', ['Virada 31/12 SP', 'Virada Extra 31/12 SP'])).toEqual({ antes: 'Virada ', meio: '', depois: '31/12 SP' });
  });
});

describe('as Produções sem atração (#597)', () => {
  const producao = (id: string, claquete: string, praca: string, entrega: string | null, o: Partial<ProducaoDasPendencias> = {}): ProducaoDasPendencias => ({ id, claquete, praca, codigo: `${id}00`.slice(-4), url: `https://trello.com/c/${id}`, entrega, faltas: ['atracao'], roteiro: null, ...o });
  const PRODUCOES = [
    producao('p1', 'Show da Laje 27/12 RJ', 'RJ', dia(23)),
    producao('p2', 'Clássicos da Vila 19/12 RJ', 'RJ', null),
    producao('p3', 'Corrida da Virada 31/12 SP', 'SP', dia(9)),
    producao('p4', 'Corrida da Virada 31/12 SP', 'SP', dia(20), { codigo: 'ab12' }),
  ];
  const comProducoes = (o: Partial<EntradaDasPendencias> = {}) => entrada([], o, [], PRODUCOES);

  it('na ordem da entrega, da mais antiga para a mais nova, e as sem data no fim; a aba conta e vem antes das Duplicadas', () => {
    const p = pendencias(comProducoes());
    expect(p.itens.producoes.map((x) => x.id)).toEqual(['p3', 'p4', 'p1', 'p2']);
    expect(daLista(p, 'producoes')).toEqual({ id: 'producoes', nome: 'Produções', icone: 'colunas', total: 4, comPraca: true, desligada: false });
    expect(abaInicial(p.listas)).toBe('producoes');
  });

  it('no empate da entrega e da claquete, o código do card decide (o id da Produção é aleatório)', () => {
    const z = producao('z9', 'Bola na Rede 20/12 SP', 'SP', null, { codigo: 'aa01' });
    const a = producao('a1', 'Bola na Rede 20/12 SP', 'SP', null, { codigo: 'bb02' });
    expect(pendencias(entrada([], {}, [], [a, z])).itens.producoes.map((x) => x.id)).toEqual(['z9', 'a1']);
  });

  it('a praça escolhida, a busca na claquete e no código do card', () => {
    expect(pendencias(comProducoes(), { praca: 'RJ' }).itens.producoes.map((x) => x.id)).toEqual(['p1', 'p2']);
    expect(pendencias(comProducoes(), { busca: 'classicos' }).itens.producoes.map((x) => x.id)).toEqual(['p2']);
    expect(pendencias(comProducoes(), { busca: 'AB12' }).itens.producoes.map((x) => x.id)).toEqual(['p4']);
  });

  it('a pílula "sem atração" aparece quando há Produção sem atração na praça, e filtra sem mudar o número da aba', () => {
    const p = pendencias(comProducoes(), { filtro: 'atracao' });
    expect(p.pilulas.producoes).toEqual([{ id: 'atracao', nome: 'sem atração' }]);
    expect(p.itens.producoes).toHaveLength(4);
    expect(daLista(p, 'producoes').total).toBe(4);
    expect(pendencias(entrada()).pilulas.producoes).toEqual([]);
    // a lista sem filtros não tem pílulas, e o filtro de outra lista não vale para ela
    expect(pendencias(entrada(), { filtro: 'atracao' }).pilulas.duplicadas).toEqual([]);
    expect(pendencias(entrada(), { filtro: 'atracao' }).itens.duplicadas).toHaveLength(3);
  });

  it('as portas contam as Produções pelas claquetes, na ordem da entrega', () => {
    expect(listasComPendencias(comProducoes())[0]).toEqual({ id: 'producoes', nome: 'Produções', total: 4, unidade: { um: 'Produção', varios: 'Produções' }, nomes: ['Corrida da Virada 31/12 SP', 'Corrida da Virada 31/12 SP', 'Show da Laje 27/12 RJ', 'Clássicos da Vila 19/12 RJ'], claquetes: true });
  });

  it('a claquete que se repete na lista ganha o código do card', () => {
    expect([...claquetesRepetidas(PRODUCOES)]).toEqual(['Corrida da Virada 31/12 SP']);
    expect(claquetesRepetidas(PRODUCOES.slice(0, 3)).size).toBe(0);
    // a tela conta sobre a lista inteira, como o servidor: a praça e a busca não mudam
    expect([...pendencias(comProducoes(), { praca: 'SP', busca: 'ab12' }).repetidas]).toEqual(['Corrida da Virada 31/12 SP']);
  });

  it('a falta resolvida agora sai do item; o item sai da lista só quando não falta mais nada', () => {
    // a Produção com duas faltas
    const duas = producao('p5', 'Festa no Morro 30/12 RJ', 'RJ', dia(1), { faltas: ['atracao', 'redator'] });
    const lista = entrada([], {}, [], [...PRODUCOES, duas]);
    const uma = pendencias(lista, { resolvidas: new Set([faltaResolvida('p5', 'atracao'), faltaResolvida('p1', 'atracao')]) });
    expect(uma.itens.producoes.map((x) => x.id)).toEqual(['p5', 'p3', 'p4', 'p2']);
    expect(uma.itens.producoes[0].faltas).toEqual(['redator']);
    expect(daLista(uma, 'producoes').total).toBe(4);
    const todas = pendencias(lista, { resolvidas: new Set([faltaResolvida('p5', 'atracao'), faltaResolvida('p5', 'redator')]) });
    expect(todas.itens.producoes.map((x) => x.id)).not.toContain('p5');
  });

  it('#598: o redator falta só na Produção com Roteiro; a vertical pede como as outras', () => {
    expect(faltasDaProducao({ atracao: '', roteiro: 'r1', redator: '' })).toEqual(['atracao', 'redator']);
    expect(faltasDaProducao({ atracao: 'Show da Laje', roteiro: 'r2', redator: ' ' })).toEqual(['redator']);
    // sem Roteiro, ninguém escreveu
    expect(faltasDaProducao({ atracao: '', roteiro: null, redator: '' })).toEqual(['atracao']);
    expect(faltasDaProducao({ atracao: 'Show da Laje', roteiro: 'r3', redator: 'Redatora Fictícia' })).toEqual([]);
  });

  it('#598: a pílula "sem redator" vem depois da "sem atração" e filtra; a coluna do redator é a segunda', () => {
    const vertical = producao('v1', 'Vert(Show da Laje/F1) 27/12 RJ', 'RJ', dia(2), { faltas: ['redator'] });
    const lista = entrada([], {}, [], [producao('r1', 'Show da Laje 27/12 RJ', 'RJ', dia(5), { faltas: ['atracao', 'redator'] }), producao('s1', 'Corrida da Virada 31/12 SP', 'SP', null), vertical]);
    expect(CAMPOS_DA_PRODUCAO.map((c) => c.id)).toEqual(['atracao', 'redator']);
    expect(pendencias(lista).pilulas.producoes).toEqual([
      { id: 'atracao', nome: 'sem atração' },
      { id: 'redator', nome: 'sem redator' },
    ]);
    expect(pendencias(lista, { filtro: 'redator' }).itens.producoes.map((x) => x.id)).toEqual(['v1', 'r1']);
    expect(pendencias(lista, { praca: 'SP' }).pilulas.producoes).toEqual([{ id: 'atracao', nome: 'sem atração' }]);
  });
});

describe('os vizinhos do item que sai', () => {
  it('os de depois, do mais perto ao mais longe, e os de antes, também do mais perto', () => {
    expect(vizinhosDe(['a', 'b', 'c', 'd'], 'b')).toEqual({ depois: ['c', 'd'], antes: ['a'] });
    expect(vizinhosDe(['a', 'b', 'c'], 'c')).toEqual({ depois: [], antes: ['b', 'a'] });
    expect(vizinhosDe(['a'], 'x')).toEqual({ depois: ['a'], antes: [] });
  });
});

describe('a aba Atrações (#600)', () => {
  const atracao = (id: string, nome: string, campos: ('keys' | 'categoria')[]): AtracaoDasPendencias => ({ id, nome, categoria: campos.includes('categoria') ? '' : 'SHOWS', keys: campos.includes('keys') ? [] : ['KEY'], faltas: campos.map((campo) => ({ campo })), claquetes: [], ligaveis: [] });
  const ATRACOES = [atracao('a1', 'Torneio Inventado', ['categoria']), atracao('a2', 'Arena Fictícia', ['keys', 'categoria']), atracao('a3', 'Show da Laje', ['keys'])];
  const comAtracoes = (): EntradaDasPendencias => ({ ...entrada([]), itens: { ...entrada([]).itens, atracoes: ATRACOES } });

  it('vem primeiro, na ordem do nome, e abre a tela', () => {
    const p = pendencias(comAtracoes());
    expect(p.itens.atracoes.map((a) => a.nome)).toEqual(['Arena Fictícia', 'Show da Laje', 'Torneio Inventado']);
    expect(p.listas[0]).toMatchObject({ id: 'atracoes', total: 3, comPraca: false });
    expect(abaInicial(p.listas)).toBe('atracoes');
  });

  it('as pílulas filtram pelo que falta sem mudar o número da aba', () => {
    const p = pendencias(comAtracoes(), { filtro: 'keys' });
    expect(p.pilulas.atracoes.map((f) => f.nome)).toEqual(['sem keys', 'sem categoria']);
    expect(p.itens.atracoes.map((a) => a.id)).toEqual(['a2', 'a3']);
    expect(daLista(p, 'atracoes').total).toBe(3);
  });

  it('a busca acha pelo nome', () => {
    expect(pendencias(comAtracoes(), { busca: 'laje' }).itens.atracoes.map((a) => a.id)).toEqual(['a3']);
  });
});
