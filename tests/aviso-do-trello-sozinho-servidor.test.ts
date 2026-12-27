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

/* #324: com o aviso do Trello como única fonte (#322), o que só a releitura do Teable trazia passa a ser do próprio
   PROMeiro: o envio guarda as artes e a quantidade na Produção na hora; o card de sessão novo (ou que mudou de nome) é
   ligado ao filme pela grade (a exibição da sessão no dia), e o anexo do card do filme manda; tirar o anexo desliga o
   pôster; o card movido para outro quadro fica "fora do Trello". Trello e Teable de mentira: nada é registrado no Trello
   de verdade; ids, nomes e segredos inventados. */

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
  TRELLO_LISTA: 'lEntradaSP',
  TRELLO_LISTA_SP: 'lEntradaSP',
  TRELLO_SAIDA_SP: 'lSaidaSP',
  TRELLO_LISTA_ENTREGUES: 'lEntregues',
  TRELLO_PRACAS: 'SP=opSP,RJ=opRJ',
  TRELLO_SEGREDO: SEGREDO,
  PROMEIRO_URL: `${PROMEIRO}/`,
  ...TEABLE_FALSO,
  TEABLE_PG_URL: 'postgres://falso',
  TEABLE_PG_ESQUEMA: 'bseFalso',
};

type CardFalso = {
  name?: string;
  idBoard?: string;
  closed?: boolean;
  checklists?: { id: string; name: string; checkItems: { id: string; name: string; state: 'complete' | 'incomplete' }[] }[];
  attachments?: { id: string; url: string }[];
};

/** O Trello de mentira: os webhooks, o card criado pelo envio (com o checklist que ele cria), os anexos e a leitura do
    card (o shortLink vira o id). */
function trelloFalso(cards: Record<string, CardFalso> = {}, shortLinks: Record<string, string> = {}) {
  const pedidos: string[] = [];
  const webhooks: { id: string; callbackURL: string; idModel: string; active: boolean }[] = [];
  let novos = 0;
  const ok = (dados: unknown) => ({ ok: true, status: 200, json: async () => dados, text: async () => JSON.stringify(dados), arrayBuffer: async () => new ArrayBuffer(4) });
  const nada = { ok: false, status: 404, json: async () => ({}), text: async () => 'not found' };
  const buscar = async (endereco: string, init: RequestInit = {}) => {
    const url = new URL(endereco);
    const metodo = init.method ?? 'GET';
    const rota = url.pathname.replace(/^\/1/, '');
    pedidos.push(`${metodo} ${rota}`);
    if (metodo === 'GET' && rota === '/tokens/t/webhooks') return ok(webhooks);
    if (metodo === 'POST' && rota === '/webhooks') {
      const novo = { id: `webhook${webhooks.length + 1}`, active: true, ...JSON.parse(String(init.body)) };
      webhooks.push(novo);
      return ok(novo);
    }
    if (metodo === 'GET' && rota.startsWith(`/boards/${QUADRO}/`)) return ok([]);
    // o envio: o card novo, o checklist das artes e os itens
    if (metodo === 'POST' && rota === '/cards') {
      const corpo = JSON.parse(String(init.body));
      const id = `cardEnviado${++novos}`;
      cards[id] = { name: corpo.name, checklists: [] };
      return ok({ id, shortUrl: `https://trello.com/c/ENV${novos}` });
    }
    if (metodo === 'POST' && rota === '/checklists') {
      const card = cards[String(url.searchParams.get('idCard'))];
      const lista = { id: `ck${card.checklists!.length + 1}`, name: String(url.searchParams.get('name')), checkItems: [] };
      card.checklists!.push(lista);
      return ok({ id: lista.id });
    }
    const doItem = /^\/checklists\/(\w+)\/checkItems$/.exec(rota);
    if (metodo === 'POST' && doItem) {
      const lista = Object.values(cards).flatMap((c) => c.checklists ?? []).find((l) => l.id === doItem[1])!;
      lista.checkItems.push({ id: `i${lista.checkItems.length + 1}`, name: String(url.searchParams.get('name')), state: 'incomplete' });
      return ok({});
    }
    if (metodo === 'POST' && /^\/cards\/\w+\/attachments$/.test(rota)) return ok({ id: 'anexoPdf' });
    if (metodo === 'PUT' && /\/customField\//.test(rota)) return ok({});
    const doCard = /^\/cards\/([A-Za-z0-9]+)$/.exec(rota);
    if (metodo === 'GET' && doCard) {
      const id = shortLinks[doCard[1]] ?? doCard[1];
      const c = cards[id];
      if (!c) return nada;
      return ok({ id, name: c.name, idBoard: c.idBoard ?? QUADRO, closed: !!c.closed, labels: [], idMembers: [], members: [], checklists: c.checklists ?? [], attachments: c.attachments ?? [] });
    }
    if (metodo === 'GET' && /^\/cards\/\w+\/actions$/.test(rota)) return ok([]);
    return nada;
  };
  return { buscar, pedidos, cards };
}

let parar: (() => Promise<void>) | null = null;
afterEach(async () => {
  await parar?.();
  parar = null;
});

type Linha = { id: string; fields: Record<string, unknown> };
type Producao = { id: string; claquete: string; artes: string[]; artesQuantidade: number | null; filmeId: string | null; filmeTitulo: string | null; foraDoTrello: string | null; roteiroId: string | null };

async function comServidor({ cards = {} as Record<string, CardFalso>, shortLinks = {} as Record<string, string>, exibicoes = [] as Linha[], atracoes = [] as Linha[], producaoDaArte = [] as Linha[] } = {}) {
  const falso = trelloFalso(cards, shortLinks);
  const nomes: Record<string, string> = { ARTE_producao: 'arte_producao_pg', designers: 'designers_pg' };
  if (exibicoes.length) nomes.exibicoes = 'exibicoes_pg';
  if (atracoes.length) nomes.atracoes = 'atracoes_pg';
  const teable = teableFalso(nomes, { registros: { ARTE_producao: producaoDaArte, designers: [], exibicoes, atracoes } });
  const db = abrirBanco(':memory:');
  const app = criarApp({ db, env: ENV, buscarNoTeable: teable, abrirPg: teable.abrirPg, esperaDoAviso: 0, trello: (e: Record<string, string>) => criarTrello(e, { buscar: falso.buscar, consultar: teable.consultar }) });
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
  const avisar = (corpo: unknown) => {
    const texto = JSON.stringify(corpo);
    return fetch(base + ROTA, { method: 'POST', body: texto, headers: { 'content-type': 'application/json', 'x-trello-webhook': createHmac('sha1', SEGREDO).update(texto + CALLBACK).digest('base64') } });
  };
  const chefe = (caminho: string, init: RequestInit = {}) => fetch(base + caminho, { ...init, headers: { 'cf-access-authenticated-user-email': CHEFE, 'content-type': 'application/json', ...init.headers } });
  /** A Produção do card, depois de a fila dos avisos andar (as leituras do card também). */
  const doCard = async (card: string): Promise<Producao | undefined> => {
    await app.avisosEmDia();
    await app.avisosEmDia();
    return ((await (await chefe(`/api/producoes?card=${card}`)).json()) as { producoes: Producao[] }).producoes[0];
  };
  /** A Produção do card como a tela das Produções mostra (o total das artes). */
  const naTela = async (claquete: string) => {
    const t = (await (await chefe('/api/producoes/por-praca')).json()) as { blocos: { colunas: Record<string, { claquete: string; artes?: { aProduzir: number | null } }[]> }[] };
    return t.blocos.flatMap((b) => Object.values(b.colunas).flat()).find((c) => c.claquete === claquete);
  };
  const roteiro = (id: string, meta: Record<string, unknown>) => {
    const agora = new Date().toISOString();
    (db as { prepare: (s: string) => { run: (...a: unknown[]) => unknown } })
      .prepare("INSERT INTO roteiros (id, dono_email, dono_nome, publico, meta, doc, criado_em, atualizado_em) VALUES (?, ?, 'Chefe', 1, ?, ?, ?, ?)")
      .run(id, CHEFE, JSON.stringify(meta), JSON.stringify({ type: 'doc', content: [] }), agora, agora);
  };
  const enviar = (id: string, artes: string[]) => chefe(`/api/roteiros/${id}/trello`, { method: 'POST', body: JSON.stringify({ artes }) });
  return { app, db, falso, avisar, chefe, doCard, naTela, roteiro, enviar };
}

const QUEM = { id: 'membroUm', fullName: 'Designer Um', username: 'designerum' };
let n = 0;
const aviso = (type: string, data: Record<string, unknown>, date = '2026-11-26T12:40:00.000Z') => ({
  action: {
    id: `acao${++n}`,
    idMemberCreator: QUEM.id,
    type,
    date,
    data: { board: { id: QUADRO, name: 'Quadro de teste' }, list: { id: 'lEntradaSP', name: 'SP ENTRADA' }, ...data },
    memberCreator: QUEM,
  },
  model: { id: QUADRO, name: 'Quadro de teste' },
});
const doCardNoAviso = (id: string, nome: string) => ({ id, name: nome, idShort: 412, shortLink: `s${id}`.slice(0, 8) });
const criado = (id: string, nome: string) => aviso('createCard', { card: doCardNoAviso(id, nome) });

/** A exibição da grade (a tabela de exibições): a sessão, o dia e o filme. */
const exibicao = (id: string, sessao: string, quando: string, filme: { id: string; title: string }, card = '') => ({
  id,
  fields: { sessao: { id: `rec${sessao.replace(/\W/g, '')}`, title: sessao }, data_de_exibicao: quando, filme: [filme], exibicao: `${sessao.toUpperCase()} - ${filme.title}`, card_ID: card, labels: [] },
});
const SHREK = { id: 'recShrek01', title: 'SHREK (2001)' };
const FLORES = { id: 'recFlores01', title: 'FLORES DE AÇO (2012)' };
const SABADO = { id: 'recAtrSabado', fields: { atracao: 'Sessão de Sábado', pattern: [{ id: 'k1', title: 'SESSAO DE SABADO' }] } };

describe('o envio guarda as artes do card na Produção (#324)', () => {
  it('o envio termina antes de o aviso do card novo chegar: a Produção nasce com as artes e a quantidade do envio', async () => {
    const { avisar, doCard, naTela, roteiro, enviar, falso } = await comServidor();
    roteiro('rotArtes', { claquete: 'Show da Noite 28/11 SP', praca: 'SP', programa: 'Show da Noite', dataExibicao: '2026-11-28' });
    const resposta = await enviar('rotArtes', ['GC SHOW', 'LETTERING DO SHOW']);
    expect(resposta.status).toBe(200);
    // #354: a Produção nasce no envio, sem esperar o aviso
    expect(await doCard('cardEnviado1')).toMatchObject({ artes: ['GC SHOW', 'LETTERING DO SHOW'], artesQuantidade: 2, roteiroId: 'rotArtes' });
    // o aviso do card chega depois (sem o checklist lido ainda): só confirma
    await avisar(criado('cardEnviado1', 'Show da Noite 28/11 SP'));
    const depois = await doCard('cardEnviado1');
    expect(depois).toMatchObject({ artes: ['GC SHOW', 'LETTERING DO SHOW'], artesQuantidade: 2, roteiroId: 'rotArtes' });
    expect((await naTela('Show da Noite 28/11 SP'))?.artes).toMatchObject({ aProduzir: 2 });
    // e nada do Trello de verdade: só o falso
    expect(falso.pedidos).toContain('POST /cards');
  });

  it('a Produção já existe quando o envio termina: as artes e a quantidade entram nela, sem a coluna do Teable', async () => {
    const cards: Record<string, CardFalso> = {};
    const { avisar, doCard, naTela, roteiro, enviar, db } = await comServidor({ cards });
    roteiro('rotJornal', { claquete: 'Jornal 29/11 SP', praca: 'SP', programa: 'Jornal', dataExibicao: '2026-11-29' });
    // o aviso chega primeiro (a Produção nasce sem artes): o card que o envio vai criar é o cardEnviado1
    cards.cardEnviado1 = { name: 'Jornal 29/11 SP', checklists: [] };
    await avisar(criado('cardEnviado1', 'Jornal 29/11 SP'));
    expect(await doCard('cardEnviado1')).toMatchObject({ artes: [], artesQuantidade: null });
    delete cards.cardEnviado1;
    const r = await enviar('rotJornal', ['VINHETA', 'GC JORNAL', 'SELO']);
    expect(r.status, await r.clone().text()).toBe(200);
    expect(await doCard('cardEnviado1')).toMatchObject({ artes: ['VINHETA', 'GC JORNAL', 'SELO'], artesQuantidade: 3 });
    expect((await naTela('Jornal 29/11 SP'))?.artes).toMatchObject({ aProduzir: 3 });
    // a coluna da produção da arte (o Teable) não foi lida de volta: a Produção já tinha
    const linha = (db as { prepare: (s: string) => { get: (...a: unknown[]) => { teable_registro: string | null } } }).prepare("SELECT teable_registro FROM producoes WHERE card_id = 'cardEnviado1'").get();
    expect(linha.teable_registro).toBeNull();
  });
});

describe('o filme do card de sessão pela grade (#324)', () => {
  // antes das sessões de dezembro: o ano da claquete sai do dia de hoje
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'], shouldAdvanceTime: true });
    vi.setSystemTime(new Date('2026-12-01T12:00:00-03:00'));
  });
  afterEach(() => vi.useRealTimers());
  it('o card de sessão novo chega pelo aviso já ligado ao filme pela grade (a sessão e o dia), sem o Teable da produção', async () => {
    const exibicoes = [exibicao('exb1', 'Sessão de Sábado', '2026-12-26T22:30:00.000Z', SHREK), exibicao('exb2', 'Supercine', '2026-12-26T23:59:00.000Z', FLORES)];
    const { avisar, doCard } = await comServidor({ exibicoes, atracoes: [SABADO], cards: { cardSessao: { name: 'SESSÃO DE SÁBADO 26/12 SP' } } });
    await avisar(criado('cardSessao', 'SESSÃO DE SÁBADO 26/12 SP'));
    expect(await doCard('cardSessao')).toMatchObject({ filmeId: 'recShrek01', filmeTitulo: 'SHREK (2001)' });
  });

  it('dois filmes na sessão do dia (ambíguo) ou nenhum: sem filme', async () => {
    const exibicoes = [exibicao('exb1', 'Sessão de Sábado', '2026-12-26T22:30:00.000Z', SHREK), exibicao('exb2', 'Sessão de Sábado', '2026-12-26T23:59:00.000Z', FLORES)];
    const { avisar, doCard } = await comServidor({ exibicoes, atracoes: [SABADO], cards: { cardDois: { name: 'SESSÃO DE SÁBADO 26/12 SP' }, cardNenhum: { name: 'SESSÃO DE SÁBADO 27/12 SP' } } });
    await avisar(criado('cardDois', 'SESSÃO DE SÁBADO 26/12 SP'));
    await avisar(criado('cardNenhum', 'SESSÃO DE SÁBADO 27/12 SP'));
    expect(await doCard('cardDois')).toMatchObject({ filmeId: null });
    expect(await doCard('cardNenhum')).toMatchObject({ filmeId: null });
  });

  it('o nome mudado (outro dia) liga o filme do novo dia pela grade', async () => {
    const exibicoes = [exibicao('exb1', 'Sessão de Sábado', '2026-12-26T22:30:00.000Z', SHREK), exibicao('exb2', 'Sessão de Sábado', '2026-12-19T22:30:00.000Z', FLORES)];
    const cards: Record<string, CardFalso> = { cardMuda: { name: 'SESSÃO DE SÁBADO 19/12 SP' } };
    const { avisar, doCard } = await comServidor({ exibicoes, atracoes: [SABADO], cards });
    await avisar(criado('cardMuda', 'SESSÃO DE SÁBADO 19/12 SP'));
    expect(await doCard('cardMuda')).toMatchObject({ filmeId: 'recFlores01' });
    cards.cardMuda.name = 'SESSÃO DE SÁBADO 26/12 SP';
    await avisar(aviso('updateCard', { card: doCardNoAviso('cardMuda', 'SESSÃO DE SÁBADO 26/12 SP'), old: { name: 'SESSÃO DE SÁBADO 19/12 SP' } }, '2026-11-26T13:00:00.000Z'));
    expect(await doCard('cardMuda')).toMatchObject({ claquete: 'SESSÃO DE SÁBADO 26/12 SP', filmeId: 'recShrek01' });
  });

  it('o anexo do card do filme manda sobre a grade; tirar o anexo desliga o pôster', async () => {
    const FILME = 'c0ffee000000000000000099';
    const exibicoes = [exibicao('exb1', 'Sessão de Sábado', '2026-12-26T22:30:00.000Z', SHREK)];
    const cards: Record<string, CardFalso> = { [FILME]: {}, cardAnexo: { name: 'SESSÃO DE SÁBADO 26/12 SP' } };
    const { avisar, doCard, db } = await comServidor({ exibicoes, atracoes: [SABADO], cards, shortLinks: { FlRs1234: FILME } });
    // o card do filme (o da prévia) é de outro filme
    const agora = new Date().toISOString();
    (db as { prepare: (s: string) => { run: (...a: unknown[]) => unknown } })
      .prepare("INSERT INTO producoes (id, claquete, praca, etapa, designers, artes, card_id, filme_id, filme_titulo, card_de_filme, criada_em, atualizada_em) VALUES ('p-flores', 'SESSÃO DE SÁBADO 26/12 - FLORES DE AÇO', 'SP', 'entrada', '[]', '[]', ?, 'recFlores01', 'FLORES DE AÇO (2012)', 1, ?, ?)")
      .run(FILME, agora, agora);
    await avisar(criado('cardAnexo', 'SESSÃO DE SÁBADO 26/12 SP'));
    expect(await doCard('cardAnexo')).toMatchObject({ filmeId: 'recShrek01' });
    // a equipe anexa o card do filme: ele manda
    const link = 'https://trello.com/c/FlRs1234/57-flores-de-aco';
    cards.cardAnexo.attachments = [{ id: 'anexo1', url: link }];
    await avisar(aviso('addAttachmentToCard', { card: doCardNoAviso('cardAnexo', 'SESSÃO DE SÁBADO 26/12 SP'), attachment: { id: 'anexo1', name: link, url: link } }, '2026-11-26T13:00:00.000Z'));
    expect(await doCard('cardAnexo')).toMatchObject({ filmeId: 'recFlores01' });
    // o nome mudado não troca o filme do anexo pela grade
    await avisar(aviso('updateCard', { card: doCardNoAviso('cardAnexo', 'SESSÃO DE SÁBADO 26/12 SP (A)'), old: { name: 'SESSÃO DE SÁBADO 26/12 SP' } }, '2026-11-26T13:05:00.000Z'));
    expect(await doCard('cardAnexo')).toMatchObject({ filmeId: 'recFlores01' });
    // tirado o anexo: o pôster sai
    cards.cardAnexo.attachments = [];
    await avisar(aviso('deleteAttachmentFromCard', { card: doCardNoAviso('cardAnexo', 'SESSÃO DE SÁBADO 26/12 SP (A)'), attachment: { id: 'anexo1', name: link } }, '2026-11-26T13:10:00.000Z'));
    expect(await doCard('cardAnexo')).toMatchObject({ filmeId: null, filmeTitulo: null });
  });

  it('tirar outro anexo (um arquivo) não desliga o filme da grade', async () => {
    const exibicoes = [exibicao('exb1', 'Sessão de Sábado', '2026-12-26T22:30:00.000Z', SHREK)];
    const { avisar, doCard } = await comServidor({ exibicoes, atracoes: [SABADO], cards: { cardArquivo: { name: 'SESSÃO DE SÁBADO 26/12 SP' } } });
    await avisar(criado('cardArquivo', 'SESSÃO DE SÁBADO 26/12 SP'));
    await avisar(aviso('deleteAttachmentFromCard', { card: doCardNoAviso('cardArquivo', 'SESSÃO DE SÁBADO 26/12 SP'), attachment: { id: 'anexoPdf', name: 'roteiro.pdf' } }, '2026-11-26T13:10:00.000Z'));
    expect(await doCard('cardArquivo')).toMatchObject({ filmeId: 'recShrek01' });
  });

  it('#441: o filme escolhido à mão no card manda sobre a grade, e tirar um anexo não o desliga', async () => {
    const exibicoes = [exibicao('exb1', 'Sessão de Sábado', '2026-12-26T22:30:00.000Z', SHREK), exibicao('exb2', 'Sessão de Sábado', '2026-12-19T22:30:00.000Z', SHREK)];
    const cards: Record<string, CardFalso> = { cardAMao: { name: 'SESSÃO DE SÁBADO 26/12 SP' } };
    const { avisar, doCard, db } = await comServidor({ exibicoes, atracoes: [SABADO], cards });
    await avisar(criado('cardAMao', 'SESSÃO DE SÁBADO 26/12 SP'));
    expect(await doCard('cardAMao')).toMatchObject({ filmeId: 'recShrek01', filmePor: 'grade' });
    // a pessoa escolhe outro filme no card aberto (o caminho do card: filme_por = 'mao')
    (db as { prepare: (s: string) => { run: (...a: unknown[]) => unknown } }).prepare("UPDATE producoes SET filme_id = 'recFlores01', filme_titulo = 'FLORES DE AÇO (2012)', filme_por = 'mao' WHERE card_id = 'cardAMao'").run();
    // o nome mudado (a grade pede de novo) não troca o filme escolhido
    cards.cardAMao.name = 'SESSÃO DE SÁBADO 19/12 SP';
    await avisar(aviso('updateCard', { card: doCardNoAviso('cardAMao', 'SESSÃO DE SÁBADO 19/12 SP'), old: { name: 'SESSÃO DE SÁBADO 26/12 SP' } }, '2026-11-26T13:00:00.000Z'));
    expect(await doCard('cardAMao')).toMatchObject({ filmeId: 'recFlores01', filmePor: 'mao' });
    // tirar o anexo de um card do Trello também não
    const link = 'https://trello.com/c/OuTr1234/58-outro';
    await avisar(aviso('deleteAttachmentFromCard', { card: doCardNoAviso('cardAMao', 'SESSÃO DE SÁBADO 19/12 SP'), attachment: { id: 'anexo2', name: link, url: link } }, '2026-11-26T13:10:00.000Z'));
    expect(await doCard('cardAMao')).toMatchObject({ filmeId: 'recFlores01', filmePor: 'mao' });
  });
});

describe('o card movido para outro quadro (#324)', () => {
  it('fica "fora do Trello" (movido) na hora, a leitura do card não tira a marca, e trazido de volta, perde', async () => {
    const cards: Record<string, CardFalso> = { cardMovido: { name: 'Show da Noite 20/11 SP' } };
    const { avisar, doCard } = await comServidor({ cards });
    await avisar(criado('cardMovido', 'Show da Noite 20/11 SP'));
    cards.cardMovido.idBoard = 'quadroDeFora';
    await avisar(aviso('moveCardFromBoard', { card: doCardNoAviso('cardMovido', 'Show da Noite 20/11 SP'), boardTarget: { id: 'quadroDeFora' } }, '2026-11-26T13:00:00.000Z'));
    expect(await doCard('cardMovido')).toMatchObject({ foraDoTrello: 'movido' });
    // uma leitura do card (o checklist mudado) não desfaz: o card está em outro quadro
    await avisar(aviso('createCheckItem', { card: doCardNoAviso('cardMovido', 'Show da Noite 20/11 SP'), checkItem: { id: 'i9', name: 'X' } }, '2026-11-26T13:05:00.000Z'));
    expect(await doCard('cardMovido')).toMatchObject({ foraDoTrello: 'movido' });
    // trazido de volta ao quadro: volta ao Trello
    cards.cardMovido.idBoard = QUADRO;
    await avisar(aviso('moveCardToBoard', { card: doCardNoAviso('cardMovido', 'Show da Noite 20/11 SP'), boardSource: { id: 'quadroDeFora' } }, '2026-11-26T14:00:00.000Z'));
    expect(await doCard('cardMovido')).toMatchObject({ foraDoTrello: null });
  });
});
