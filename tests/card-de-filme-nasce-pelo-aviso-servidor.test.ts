// @vitest-environment node
import { createHmac } from 'node:crypto';
import { createServer } from 'node:http';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
// @ts-expect-error módulo JS sem tipos
import { abrirBanco, criarApp } from '../servidor/app.mjs';
// @ts-expect-error módulo JS sem tipos
import { criarTrello } from '../servidor/trello.mjs';
// @ts-expect-error módulo JS sem tipos
import { TEABLE_FALSO, teableFalso } from './fixtures/teable-falso.mjs';

/* #355 (a virada de um quarto de volta, parte 2): o card criado na lista dos Filmes (pelo FilmeBOT ou pelo PROMeiro)
   nasce, pelo aviso e pela recuperação, já como card de filme, com as regras dele (o due não vira prazo, a praça vem do
   campo, só o ativo de ontem em diante), na hora. Quem é card de filme é a regra das praças (a etiqueta, #282), não a
   lista. A leitura dos cards de filme de 5 em 5 minutos fica de reserva e não duplica. E, com o Teable fora, a pergunta
   de V2 responde pelas Produções (#355). Trello e Teable de mentira; ids, nomes e segredos inventados. */

const CHEFE = 'chefe@empresa.com';
const SEGREDO = 'segredo-de-mentira';
const PROMEIRO = 'https://promeiro.exemplo.com';
const ROTA = '/api/trello/aviso';
const CALLBACK = `${PROMEIRO}${ROTA}`;
const QUADRO = 'quadroFalso';
const ENV = {
  TRELLO_AVISO: '1',
  CADASTRO_ADMINS: CHEFE,
  TRELLO_KEY: 'k',
  TRELLO_TOKEN: 't',
  TRELLO_QUADRO: QUADRO,
  TRELLO_LISTA: 'lReserva',
  TRELLO_LISTA_SP: 'lEntradaSP',
  TRELLO_SAIDA_SP: 'lSaidaSP',
  TRELLO_LISTA_FILMES: 'lFilmes',
  TRELLO_LISTA_ENTREGUES: 'lEntregues',
  TRELLO_CAMPO_PRACA: 'cPraca',
  TRELLO_PRACAS: 'SP=opSP,G5=opG5',
  TRELLO_SEGREDO: SEGREDO,
  PROMEIRO_URL: `${PROMEIRO}/`,
  ...TEABLE_FALSO,
  TEABLE_PG_URL: 'postgres://falso',
  TEABLE_PG_ESQUEMA: 'bseFalso',
};

type CardFalso = { name: string; idList: string; labels?: { id: string; name: string }[]; due?: string | null; customFieldItems?: { idCustomField: string; idValue: string }[] };
type Acao = { id: string; type: string; date: string; [k: string]: unknown };

/** O Trello de mentira: os webhooks, as ações do quadro, a lista dos filmes e a leitura do card (com as etiquetas). */
function trelloFalso(acoes: Acao[], cards: Record<string, CardFalso>) {
  const webhooks: { id: string; callbackURL: string; idModel: string; active: boolean }[] = [];
  const lidasDoQuadro: string[] = [];
  const ok = (dados: unknown) => ({ ok: true, status: 200, json: async () => dados, text: async () => JSON.stringify(dados) });
  const nada = { ok: false, status: 404, json: async () => ({}), text: async () => 'not found' };
  const doCard = (id: string) => {
    const c = cards[id];
    return { id, name: c.name, idBoard: QUADRO, idList: c.idList, closed: false, due: c.due ?? null, dueComplete: false, labels: c.labels ?? [], idMembers: [], members: [], checklists: [], customFieldItems: c.customFieldItems ?? [], attachments: [] };
  };
  const buscar = async (endereco: string, init: RequestInit = {}) => {
    const url = new URL(endereco);
    const metodo = init.method ?? 'GET';
    const rota = url.pathname.replace(/^\/1/, '');
    if (metodo === 'GET' && rota === '/tokens/t/webhooks') return ok(webhooks);
    if (metodo === 'POST' && rota === '/webhooks') {
      const novo = { id: `webhook${webhooks.length + 1}`, active: true, ...JSON.parse(String(init.body)) };
      webhooks.push(novo);
      return ok(novo);
    }
    if (metodo === 'GET' && rota === `/boards/${QUADRO}/actions`) {
      const p = url.searchParams;
      return ok([...acoes].sort((a, b) => (a.date < b.date ? 1 : -1)).filter((a) => !p.get('since') || a.date >= String(p.get('since'))));
    }
    // #365: a leitura dos cards de filme lê os cards abertos do quadro (o nome e as etiquetas) e, dos de filme, o card
    // inteiro pelo /batch
    if (metodo === 'GET' && rota === `/boards/${QUADRO}/cards`) {
      lidasDoQuadro.push(url.searchParams.get('fields') ?? '');
      return ok(Object.keys(cards).map((id) => ({ id, name: cards[id].name, idList: cards[id].idList, labels: cards[id].labels ?? [] })));
    }
    if (metodo === 'GET' && rota.startsWith(`/boards/${QUADRO}/`)) return ok([]);
    if (metodo === 'GET' && rota === '/lists/lFilmes/cards') return ok(Object.keys(cards).filter((id) => cards[id].idList === 'lFilmes').map(doCard));
    if (metodo === 'GET' && rota === '/batch')
      return ok(String(url.searchParams.get('urls') ?? '').split(',').map((u) => {
        const id = /\/cards\/([0-9a-f]{24})/.exec(u)?.[1] ?? '';
        return cards[id] ? { 200: doCard(id) } : { 404: 'not found' };
      }));
    const umCard = /^\/cards\/([A-Za-z0-9]+)$/.exec(rota);
    if (metodo === 'GET' && umCard) return cards[umCard[1]] ? ok(doCard(umCard[1])) : nada;
    if (metodo === 'GET' && /^\/cards\/\w+\/actions$/.test(rota)) return ok([]);
    return nada;
  };
  return { buscar, lidasDoQuadro };
}

let parar: (() => Promise<void>) | null = null;
// as exibições daqui são de 26/12 a 31/12: com o relógio de verdade, as que passam deixam de virar card
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], shouldAdvanceTime: true });
  vi.setSystemTime(new Date('2026-12-20T12:00:00-03:00'));
});
afterEach(async () => {
  await parar?.();
  parar = null;
  vi.useRealTimers();
});

type Evento = { tipo: string; acao: string; depois: string | null };
type Producao = { id: string; claquete: string; praca: string; etapa: string; daPrevia: boolean; prazoEm: string | null; exibicaoEm: string | null; filmeTitulo: string | null; eventos: Evento[] };

/** 24 hex: o card do Trello (os cards de filme pedem o id de verdade). */
const ID = (n: number) => `6a1b2c3d4e5f60718293a4b${n.toString(16)}`;
const ha = (min: number) => new Date(Date.now() - min * 60_000).toISOString();
const QUEM = { id: 'membroBot', fullName: 'Robô dos Filmes', username: 'robo' };
const criacao = (id: string, card: string, nome: string, lista: string, date = new Date().toISOString()): Acao => ({
  id,
  type: 'createCard',
  date,
  idMemberCreator: QUEM.id,
  memberCreator: QUEM,
  data: { board: { id: QUADRO, name: 'Quadro de teste' }, card: { id: card, name: nome, idShort: 7, shortLink: 'sLnk0001' }, list: { id: lista, name: lista } },
});
const FILMES = [{ id: 'etqFilmes', name: 'FILMES' }];
/** A exibição ligada ao card (a tabela de exibições do Teable de mentira). */
const exibicao = (card: string, data: string, titulo: string) => ({ id: `exb${card.slice(-3)}`, fields: { sessao: { id: 'recSabado', title: 'Sessão de Sábado' }, data_de_exibicao: data, filme: [{ id: `recF${card.slice(-3)}`, title: titulo }], exibicao: `SESSÃO DE SÁBADO - ${titulo}`, card_ID: card, labels: [] } });

async function comServidor({ acoes = [] as Acao[], cards = {} as Record<string, CardFalso>, depois = {} as Record<string, CardFalso>, exibicoes = [] as { id: string; fields: Record<string, unknown> }[], producao = [] as { id: string; fields: Record<string, unknown> }[], env = {} as Record<string, string> } = {}) {
  const falso = trelloFalso(acoes, cards);
  const teable = teableFalso({ ARTE_producao: 'arte_producao_pg', designers: 'designers_pg', exibicoes: 'exibicoes_pg', filmes: 'filmes_pg' }, { registros: { ARTE_producao: producao, designers: [], exibicoes, filmes: [] } });
  const db = abrirBanco(':memory:');
  const app = criarApp({ db, env: { ...ENV, ...env }, buscarNoTeable: teable, abrirPg: teable.abrirPg, esperaDoAviso: 0, trello: (e: Record<string, string>, d: Record<string, unknown>) => criarTrello(e, { ...d, buscar: falso.buscar, consultar: teable.consultar }) });
  const servidor = createServer(app);
  await new Promise<void>((ok) => servidor.listen(0, ok));
  parar = async () => {
    await app.fechar();
    await new Promise<void>((ok) => servidor.close(() => ok()));
  };
  const base = `http://localhost:${(servidor.address() as { port: number }).port}`;
  await app.tabelasProntas;
  await app.pessoasProntas;
  await app.avisoPronto;
  await app.recuperacaoPronta;
  await app.cardsDeFilmeProntos;
  // os cards que nascem depois da subida (a leitura dos filmes da subida não os viu)
  Object.assign(cards, depois);
  const avisar = (corpo: unknown) => {
    const texto = JSON.stringify(corpo);
    return fetch(base + ROTA, { method: 'POST', body: texto, headers: { 'content-type': 'application/json', 'x-trello-webhook': createHmac('sha1', SEGREDO).update(texto + CALLBACK).digest('base64') } });
  };
  const chefe = (caminho: string) => fetch(base + caminho, { headers: { 'cf-access-authenticated-user-email': CHEFE } });
  const lerCard = async (card: string): Promise<Producao[]> => ((await (await chefe(`/api/producoes?card=${card}`)).json()) as { producoes: Producao[] }).producoes;
  /** As Produções do card, depois de a fila dos avisos andar e a leitura dos filmes pedida por ela terminar. */
  const doCard = async (card: string, esperar = 0): Promise<Producao[]> => {
    await app.avisosEmDia();
    await app.avisosEmDia();
    for (let i = 0; i < 40; i++) {
      const ps = await lerCard(card);
      if (ps.length >= esperar) return ps;
      await new Promise((ok) => setTimeout(ok, 25));
    }
    return lerCard(card);
  };
  return { app, teable, avisar, doCard, chefe, falso };
}

describe('o card de filme nasce pelo aviso, já com as regras dele (#355)', () => {
  it('criado na lista dos Filmes com a etiqueta FILMES: card de filme na hora (sem prazo do due, a praça do campo, o filme da exibição); a leitura de 5 em 5 min não duplica', async () => {
    const card = ID(1);
    const cards: Record<string, CardFalso> = { [card]: { name: 'SESSÃO DE SÁBADO 26/12 - SHREK', idList: 'lFilmes', labels: FILMES, due: '2026-12-20T15:00:00.000Z', customFieldItems: [{ idCustomField: 'cPraca', idValue: 'opSP' }] } };
    const { avisar, doCard, app } = await comServidor({ depois: cards, exibicoes: [exibicao(card, '2026-12-26T22:30:00.000Z', 'SHREK (2001)')] });
    expect((await avisar({ action: criacao('criouFilme', card, cards[card].name, 'lFilmes'), model: { id: QUADRO } })).status).toBe(200);
    const [p, ...outras] = await doCard(card, 1);
    expect(outras).toEqual([]);
    expect(p).toMatchObject({ claquete: 'SESSÃO DE SÁBADO 26/12 - SHREK', praca: 'SP', etapa: 'entrada', daPrevia: true, prazoEm: null, exibicaoEm: '2026-12-26T22:30:00.000Z', filmeTitulo: 'SHREK (2001)' });
    expect(p.eventos.filter((e) => e.tipo === 'criada')).toHaveLength(1);
    // a leitura de reserva e o mesmo aviso de novo (pela recuperação): uma Produção só, um "criada" só
    await app.lerOsCardsDeFilme();
    await avisar({ action: criacao('criouFilme', card, cards[card].name, 'lFilmes'), model: { id: QUADRO } });
    await app.recuperarOQueFaltou();
    const depois = await doCard(card, 1);
    expect(depois).toHaveLength(1);
    expect(depois[0].id).toBe(p.id);
    expect(depois[0].eventos.filter((e) => e.tipo === 'criada')).toHaveLength(1);
  });

  it('a recuperação (o webhook fora) também cria o card de filme como card de filme', async () => {
    const card = ID(2);
    const cards: Record<string, CardFalso> = { [card]: { name: 'SESSÃO DE SÁBADO 27/12 - RIO', idList: 'lFilmes', labels: FILMES } };
    const acoes: Acao[] = [];
    const { doCard, app } = await comServidor({ acoes, depois: cards, exibicoes: [exibicao(card, '2026-12-27T22:30:00.000Z', 'RIO (2011)')] });
    // o card nasceu com o webhook fora: só a recuperação vê a criação
    acoes.push(criacao('criouRecuperado', card, cards[card].name, 'lFilmes', ha(3)));
    expect(await app.recuperarOQueFaltou()).toMatchObject({ lidas: 1 });
    const ps = await doCard(card, 1);
    expect(ps).toHaveLength(1);
    expect(ps[0]).toMatchObject({ daPrevia: true, filmeTitulo: 'RIO (2011)' });
  });

  it('só o ativo de ontem em diante: o card de filme de um filme que já passou não vira Produção', async () => {
    const card = ID(3);
    const cards: Record<string, CardFalso> = { [card]: { name: 'SESSÃO DE SÁBADO 01/11 - VELHO', idList: 'lFilmes', labels: FILMES } };
    const { avisar, doCard, app } = await comServidor({ depois: cards, exibicoes: [exibicao(card, '2026-11-01T22:30:00.000Z', 'VELHO (1990)')] });
    await avisar({ action: criacao('criouVelho', card, cards[card].name, 'lFilmes'), model: { id: QUADRO } });
    await doCard(card);
    await app.lerOsCardsDeFilme();
    expect(await doCard(card)).toEqual([]);
  });

  it('sem a etiqueta dos Filmes (a regra das praças não põe o card no bloco), segue como antes: a Produção comum do aviso', async () => {
    const card = ID(4);
    const cards: Record<string, CardFalso> = { [card]: { name: 'SESSÃO DE SÁBADO 28/12 - SEM ETIQUETA', idList: 'lFilmes' } };
    const { avisar, doCard } = await comServidor({ depois: cards, exibicoes: [exibicao(card, '2026-12-28T22:30:00.000Z', 'SEM ETIQUETA (2000)')] });
    await avisar({ action: criacao('criouSemEtiqueta', card, cards[card].name, 'lFilmes'), model: { id: QUADRO } });
    const [p] = await doCard(card, 1);
    expect(p).toMatchObject({ daPrevia: false, etapa: 'entrada' });
  });
});

describe('com o Teable fora, a pergunta de V2 responde pelas Produções (#355)', () => {
  it('a claquete que já é Produção continua perguntando a V2', async () => {
    const card = ID(5);
    const cards: Record<string, CardFalso> = { [card]: { name: 'Novela das Nove 21/12 SP', idList: 'lEntradaSP' } };
    const { avisar, doCard, teable, chefe } = await comServidor({ depois: cards });
    await avisar({ action: criacao('criouNovela', card, cards[card].name, 'lEntradaSP'), model: { id: QUADRO } });
    expect(await doCard(card, 1)).toHaveLength(1);
    teable.estado.fora = true;
    const r = await (await chefe(`/api/producao?claquete=${encodeURIComponent('NOVELA DAS NOVE 21/12 SP')}`)).json();
    expect(r).toMatchObject({ card, claquete: 'Novela das Nove 21/12 SP', url: `https://trello.com/c/${card}` });
    expect(await (await chefe(`/api/producao?claquete=${encodeURIComponent('Outra Coisa 21/12')}`)).json()).toBeNull();
  });
});

/** A ação de pôr uma etiqueta no card (o aviso do Trello). */
const etiquetaPosta = (id: string, card: string, nome: string, etiqueta: { id: string; name: string }, date = new Date().toISOString()): Acao => ({
  id,
  type: 'addLabelToCard',
  date,
  idMemberCreator: QUEM.id,
  memberCreator: QUEM,
  data: { board: { id: QUADRO, name: 'Quadro de teste' }, card: { id: card, name: nome, idShort: 8, shortLink: 'sLnk0002' }, label: { ...etiqueta, color: 'purple' }, text: etiqueta.name },
});

describe('#365: card de filme é o que tem a etiqueta FILMES, em qualquer lista', () => {
  it('a etiqueta fora da lista dos Filmes: o card criado na entrada de uma praça com FILMES nasce card de filme', async () => {
    const card = ID(6);
    const cards: Record<string, CardFalso> = { [card]: { name: 'SESSÃO DE SÁBADO 29/12 - FORA DA LISTA', idList: 'lEntradaSP', labels: FILMES } };
    const { avisar, doCard } = await comServidor({ depois: cards, exibicoes: [exibicao(card, '2026-12-29T22:30:00.000Z', 'FORA DA LISTA (2003)')] });
    await avisar({ action: criacao('criouForaDaLista', card, cards[card].name, 'lEntradaSP'), model: { id: QUADRO } });
    const [p, ...outras] = await doCard(card, 1);
    expect(outras).toEqual([]);
    expect(p).toMatchObject({ daPrevia: true, etapa: 'entrada', filmeTitulo: 'FORA DA LISTA (2003)' });
  });

  it('a leitura de 5 em 5 minutos lê os cards do quadro, não só os da lista dos Filmes', async () => {
    const card = ID(7);
    const cards: Record<string, CardFalso> = {
      [card]: { name: 'SESSÃO DE SÁBADO 30/12 - NO QUADRO', idList: 'lQualquer', labels: FILMES },
      // sem a etiqueta, nem na lista dos filmes é card de filme
      [ID(8)]: { name: 'SESSÃO DE SÁBADO 30/12 - SEM A ETIQUETA', idList: 'lFilmes' },
    };
    const { app, doCard, falso } = await comServidor({ cards, exibicoes: [exibicao(card, '2026-12-30T22:30:00.000Z', 'NO QUADRO (2010)'), exibicao(ID(8), '2026-12-30T22:30:00.000Z', 'SEM A ETIQUETA (2010)')] });
    await app.lerOsCardsDeFilme();
    expect(falso.lidasDoQuadro.length).toBeGreaterThan(0);
    expect(await doCard(card, 1)).toMatchObject([{ daPrevia: true, filmeTitulo: 'NO QUADRO (2010)' }]);
    expect(await doCard(ID(8))).toEqual([]);
  });

  it('a etiqueta posta depois (o FilmeBOT) converte a Produção comum em card de filme, a mesma, sem levar a Produzindo', async () => {
    const card = ID(9);
    const cards: Record<string, CardFalso> = { [card]: { name: 'SESSÃO DE SÁBADO 31/12 - DEPOIS', idList: 'lEntradaSP' } };
    const { avisar, doCard } = await comServidor({ depois: cards, exibicoes: [exibicao(card, '2026-12-31T22:30:00.000Z', 'DEPOIS (2015)')] });
    await avisar({ action: criacao('criouComum', card, cards[card].name, 'lEntradaSP'), model: { id: QUADRO } });
    const [comum] = await doCard(card, 1);
    expect(comum).toMatchObject({ daPrevia: false, etapa: 'entrada' });
    cards[card].labels = FILMES;
    expect((await avisar({ action: etiquetaPosta('posFilmes', card, cards[card].name, FILMES[0]), model: { id: QUADRO } })).status).toBe(200);
    let ps: Producao[] = [];
    for (let i = 0; i < 40 && !ps[0]?.daPrevia; i++) {
      ps = await doCard(card, 1);
      if (!ps[0]?.daPrevia) await new Promise((ok) => setTimeout(ok, 25));
    }
    expect(ps).toHaveLength(1);
    expect(ps[0]).toMatchObject({ id: comum.id, daPrevia: true, etapa: 'entrada', filmeTitulo: 'DEPOIS (2015)' });
    expect(ps[0].eventos.filter((e) => e.tipo === 'criada')).toHaveLength(1);
  });

  it('FILMES não é etiqueta de trabalho: o aviso dela na Produção comum não a leva a Produzindo', async () => {
    const card = ID(10);
    // o card lido ainda sem a etiqueta: a Produção segue comum, só com o aviso da etiqueta
    const cards: Record<string, CardFalso> = { [card]: { name: 'Novela das Sete 22/12 SP', idList: 'lEntradaSP' } };
    const { avisar, doCard } = await comServidor({ depois: cards });
    await avisar({ action: criacao('criouNovela7', card, cards[card].name, 'lEntradaSP'), model: { id: QUADRO } });
    expect(await doCard(card, 1)).toMatchObject([{ etapa: 'entrada' }]);
    await avisar({ action: etiquetaPosta('posFilmes7', card, cards[card].name, FILMES[0]), model: { id: QUADRO } });
    const [p] = await doCard(card, 1);
    expect(p.eventos.some((e) => e.tipo === 'etiqueta')).toBe(true);
    expect(p).toMatchObject({ etapa: 'entrada' });
  });
});
