// @vitest-environment node
import { createHmac } from 'node:crypto';
import { createServer } from 'node:http';
import WebSocket from 'ws';
import { afterEach, describe, expect, it } from 'vitest';
// @ts-expect-error módulo JS sem tipos
import { abrirBanco, criarApp } from '../servidor/app.mjs';
// @ts-expect-error módulo JS sem tipos
import { criarTrello } from '../servidor/trello.mjs';
// @ts-expect-error módulo JS sem tipos
import { criarProducoes } from '../servidor/producoes.mjs';
// @ts-expect-error módulo JS sem tipos
import { TEABLE_FALSO, teableFalso } from './fixtures/teable-falso.mjs';
// @ts-expect-error módulo JS sem tipos
import { criarTempos } from '../servidor/tempos.mjs';

/* #322: o aviso do Trello (o webhook do quadro, ligado por padrão desde o #375) é a única fonte das Produções, em dia com o que elas
   viraram: o card apagado ou arquivado fica "fora do Trello" (#297); o membro vira o designer e leva a Produzindo (#282);
   a etiqueta FILMES leva ao bloco Filmes (#282) e o status vira o marcador; o card do filme anexado liga o pôster (#283);
   o checklist mudado é lido do card (#255); o due, a lista, o nome e os campos; o card novo nasce com as etiquetas, os
   membros, o checklist e o Roteiro do envio. A recuperação pega o que se perdeu, o aviso atrasado não desfaz o mais novo,
   e o aviso que só repete o que o PROMeiro já fez (o espelho) não duplica. As telas abertas ouvem o aviso e releem.
   Os payloads seguem o formato das ações do Trello (o `action` do webhook: type, date, memberCreator, data), assinados
   como o Trello assina (HMAC-SHA1 do corpo + o callbackURL, em base64). Trello e Teable de mentira: nada é registrado
   no Trello de verdade; ids, nomes e segredos inventados. */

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
  TRELLO_LISTA_SP: 'lEntradaSP',
  TRELLO_SAIDA_SP: 'lSaidaSP',
  TRELLO_LISTA_ENTREGUES: 'lEntregues',
  TRELLO_PRACAS: 'SP=opSP,RJ=opRJ',
  TRELLO_CAMPO_PRACA: 'campoPraca',
  TRELLO_CAMPO_PRIORIDADE: 'campoPrioridade',
  TRELLO_PRIORIDADE_ALTA: 'opAlta',
  TRELLO_PRIORIDADE_MEDIA: 'opMedia',
  TRELLO_CAMPO_COMPLEXIDADE: 'campoComplexidade',
  TRELLO_COMPLEXIDADE_OPCOES: 'opBaixa,opMediaC,opAltaC',
  TRELLO_SEGREDO: SEGREDO,
  PROMEIRO_URL: `${PROMEIRO}/`,
  ...TEABLE_FALSO,
  TEABLE_PG_URL: 'postgres://falso',
  TEABLE_PG_ESQUEMA: 'bseFalso',
};

/** Um card do Trello de mentira, como a leitura do card devolve. */
type CardFalso = {
  closed?: boolean;
  labels?: { id: string; name: string; color: string }[];
  members?: { id: string; fullName: string; username: string }[];
  checklists?: { id: string; name: string; checkItems: { id: string; name: string; state: 'complete' | 'incomplete' }[] }[];
  attachments?: { id: string; url: string }[];
};
type Acao = { id: string; type: string; date: string; [k: string]: unknown };

/** O Trello de mentira: os webhooks do token, as ações do quadro (como o Trello: da mais nova à mais velha, com since,
    before, limit e filter) e os cards (a leitura do card; o shortLink vira o id). */
function trelloFalso(acoes: Acao[] = [], cards: Record<string, CardFalso> = {}, shortLinks: Record<string, string> = {}) {
  const pedidos: string[] = [];
  const webhooks: { id: string; callbackURL: string; idModel: string; active: boolean }[] = [];
  const ok = (dados: unknown) => ({ ok: true, status: 200, json: async () => dados, text: async () => JSON.stringify(dados) });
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
    if (metodo === 'GET' && rota === `/boards/${QUADRO}/actions`) {
      const p = url.searchParams;
      const tipos = (p.get('filter') ?? '').split(',').filter(Boolean);
      const lista = [...acoes].sort((a, b) => (a.date < b.date ? 1 : -1)).filter((a) => (!tipos.length || tipos.includes(a.type)) && (!p.get('since') || a.date >= String(p.get('since'))));
      return ok(lista.slice(0, Number(p.get('limit') ?? 50)));
    }
    if (metodo === 'GET' && rota.startsWith(`/boards/${QUADRO}/`)) return ok([]);
    const doCard = /^\/cards\/([A-Za-z0-9]+)$/.exec(rota);
    if (metodo === 'GET' && doCard) {
      const id = shortLinks[doCard[1]] ?? doCard[1];
      const c = cards[id];
      if (!c) return nada;
      return ok({ id, closed: !!c.closed, labels: c.labels ?? [], idMembers: (c.members ?? []).map((m) => m.id), members: c.members ?? [], checklists: c.checklists ?? [], attachments: c.attachments ?? [] });
    }
    if (metodo === 'GET' && /^\/cards\/\w+\/actions$/.test(rota)) return ok([]);
    return nada;
  };
  return { buscar, pedidos, webhooks };
}

let parar: (() => Promise<void>) | null = null;
afterEach(async () => {
  await parar?.();
  parar = null;
});

type Linha = { id: string; fields: Record<string, unknown> };
type Evento = { tipo: string; campo?: string; antes: string | null; depois: string | null; acao: string };
type Producao = { id: string; claquete: string; praca: string; etapa: string; marcador: string; designers: string[]; artes: string[]; artesMarcadas: string[]; arquivada: boolean; foraDoTrello: string | null; etiquetasDoTrello: string[]; naLista: boolean; filmeId: string | null; roteiroId: string | null; exibicaoEm: string | null; eventos: Evento[] };

async function comServidor({ acoes = [] as Acao[], cards = {} as Record<string, CardFalso>, shortLinks = {} as Record<string, string>, producaoDaArte = [] as Linha[], designers = [] as Linha[], db = abrirBanco(':memory:'), opcoes = {} as Record<string, unknown> } = {}) {
  const falso = trelloFalso(acoes, cards, shortLinks);
  // #499: as linhas de tempo do log, todas (o limite 0)
  const tempos: string[] = [];
  const teable = teableFalso({ ARTE_producao: 'arte_producao_pg', designers: 'designers_pg' }, { registros: { ARTE_producao: producaoDaArte, designers } });
  const app = criarApp({ db, env: ENV, buscarNoTeable: teable, abrirPg: teable.abrirPg, esperaDoAviso: 0, tempos: criarTempos({ limite: 0, log: (l: string) => tempos.push(l) }), trello: (e: Record<string, string>) => criarTrello(e, { buscar: falso.buscar, consultar: teable.consultar }), ...opcoes });
  const servidor = createServer(app);
  servidor.on('upgrade', app.upgrade);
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
  const chefe = (caminho: string, init: RequestInit = {}) => fetch(base + caminho, { ...init, headers: { 'cf-access-authenticated-user-email': CHEFE, ...init.headers } });
  /** A Produção do card (com os eventos), depois de a fila dos avisos andar (as leituras do card também). */
  const doCard = async (card: string): Promise<Producao | undefined> => {
    await app.avisosEmDia();
    await app.avisosEmDia();
    return ((await (await chefe(`/api/producoes?card=${card}`)).json()) as { producoes: Producao[] }).producoes[0];
  };
  /** Os cards da tela das Produções (por praça), com o bloco de cada um. */
  const naTela = async () => {
    const t = (await (await chefe('/api/producoes/por-praca')).json()) as { blocos: { praca: string; colunas: Record<string, { id: string; claquete: string; marcador: string; etiquetasDoTrello?: string[] }[]> }[] };
    return t.blocos.flatMap((b) => Object.entries(b.colunas).flatMap(([coluna, cs]) => cs.map((c) => ({ ...c, bloco: b.praca, coluna }))));
  };
  return { app, base, db, falso, avisar, chefe, doCard, naTela, tempos };
}

const QUEM = { id: 'membroUm', fullName: 'Designer Um', username: 'designerum' };
let n = 0;
/** Uma ação do Trello como o webhook manda: o `action` (com o quadro, a lista e o card em `data`) e o `model` (o quadro). */
const aviso = (type: string, data: Record<string, unknown>, date = '2026-11-26T12:40:00.000Z') => ({
  action: {
    id: `acao${++n}`,
    idMemberCreator: QUEM.id,
    type,
    date,
    data: { board: { id: QUADRO, name: 'Quadro de teste', shortLink: 'QdTst123' }, list: { id: 'lEntradaSP', name: 'SP ENTRADA' }, ...data },
    memberCreator: { ...QUEM, avatarHash: null, initials: 'DU' },
  },
  model: { id: QUADRO, name: 'Quadro de teste' },
});
const doCardNoAviso = (id: string, nome = 'Show da Noite 20/11 SP') => ({ id, name: nome, idShort: 412, shortLink: `s${id}`.slice(0, 8) });
const criado = (id: string, nome?: string) => aviso('createCard', { card: doCardNoAviso(id, nome) });

describe('o aviso em dia com as Produções (#322)', () => {
  it('card apagado no Trello (deleteCard) marca a Produção "fora do Trello" na hora (#297)', async () => {
    const { avisar, doCard } = await comServidor();
    await avisar(criado('cardApagado'));
    expect((await avisar(aviso('deleteCard', { card: { id: 'cardApagado', idShort: 412 } }, '2026-11-26T13:00:00.000Z'))).status).toBe(200);
    const p = await doCard('cardApagado');
    expect(p).toMatchObject({ foraDoTrello: 'apagado', arquivada: false });
    expect(p!.eventos.map((e) => [e.tipo, e.depois])).toEqual([
      ['criada', 'entrada'],
      ['fora-do-trello', 'apagado'],
    ]);
  });

  it('card arquivado no Trello (updateCard closed) arquiva e marca "fora do Trello"; desarquivado, volta', async () => {
    const { avisar, doCard } = await comServidor();
    await avisar(criado('cardArquivado'));
    await avisar(aviso('updateCard', { card: { ...doCardNoAviso('cardArquivado'), closed: true }, old: { closed: false } }, '2026-11-26T13:00:00.000Z'));
    expect(await doCard('cardArquivado')).toMatchObject({ etapa: 'arquivada', arquivada: true, foraDoTrello: 'arquivado' });
    await avisar(aviso('updateCard', { card: { ...doCardNoAviso('cardArquivado'), closed: false }, old: { closed: true } }, '2026-11-26T14:00:00.000Z'));
    expect(await doCard('cardArquivado')).toMatchObject({ etapa: 'entrada', arquivada: false, foraDoTrello: null });
  });

  it('membro no card vira designer e leva a Produzindo, como o Produzir; sem ninguém, volta para a Entrada (#282)', async () => {
    const { avisar, doCard, naTela } = await comServidor({ designers: [{ id: 'recRafa', fields: { designer: 'Rafaela Designer', status: 'ativo', designer_ID: 'membroDois' } }] });
    await avisar(criado('cardMembro'));
    await avisar(aviso('addMemberToCard', { card: doCardNoAviso('cardMembro'), idMember: 'membroDois', member: { id: 'membroDois', name: 'rafa no trello' } }, '2026-11-26T13:00:00.000Z'));
    expect(await doCard('cardMembro')).toMatchObject({ designers: ['Rafaela Designer'], etapa: 'produzindo' });
    expect((await naTela()).find((c) => c.claquete === 'Show da Noite 20/11 SP')).toMatchObject({ coluna: 'produzindo' });
    await avisar(aviso('removeMemberFromCard', { card: doCardNoAviso('cardMembro'), idMember: 'membroDois', member: { id: 'membroDois', name: 'rafa no trello' } }, '2026-11-26T14:00:00.000Z'));
    const p = await doCard('cardMembro');
    expect(p).toMatchObject({ designers: [], etapa: 'entrada' });
    expect(p!.eventos.slice(1).map((e) => [e.tipo, e.antes, e.depois])).toEqual([
      ['designer-entrou', null, 'Rafaela Designer'],
      ['etapa', 'entrada', 'produzindo'],
      ['designer-saiu', 'Rafaela Designer', null],
      ['etapa', 'produzindo', 'entrada'],
    ]);
  });

  it('a etiqueta FILMES leva o card ao bloco Filmes na hora; tirada, volta à praça (#282)', async () => {
    const { avisar, naTela, doCard } = await comServidor();
    await avisar(criado('cardFilmes', 'Sessão da Tarde 26/12 SP'));
    await doCard('cardFilmes');
    expect((await naTela()).find((c) => c.claquete === 'Sessão da Tarde 26/12 SP')).toMatchObject({ bloco: 'SP' });
    await avisar(aviso('addLabelToCard', { card: doCardNoAviso('cardFilmes', 'Sessão da Tarde 26/12 SP'), label: { id: 'etqFilmes', name: 'FILMES', color: 'purple' }, text: 'FILMES' }, '2026-11-26T13:00:00.000Z'));
    expect(await doCard('cardFilmes')).toMatchObject({ etiquetasDoTrello: ['FILMES'] });
    expect((await naTela()).find((c) => c.claquete === 'Sessão da Tarde 26/12 SP')).toMatchObject({ bloco: 'FILMES' });
    await avisar(aviso('removeLabelFromCard', { card: doCardNoAviso('cardFilmes', 'Sessão da Tarde 26/12 SP'), label: { id: 'etqFilmes', name: 'FILMES', color: 'purple' }, text: 'FILMES' }, '2026-11-26T14:00:00.000Z'));
    await doCard('cardFilmes');
    expect((await naTela()).find((c) => c.claquete === 'Sessão da Tarde 26/12 SP')).toMatchObject({ bloco: 'SP' });
  });

  it('a etiqueta de status (AGUARDANDO MATERIAL) vira o marcador e leva a Produzindo, como a releitura fazia', async () => {
    const { avisar, doCard } = await comServidor();
    await avisar(criado('cardStatus'));
    await avisar(aviso('addLabelToCard', { card: doCardNoAviso('cardStatus'), label: { id: 'etqAguardando', name: 'AGUARDANDO MATERIAL', color: 'yellow' } }, '2026-11-26T13:00:00.000Z'));
    expect(await doCard('cardStatus')).toMatchObject({ etapa: 'produzindo', marcador: 'Aguardando material' });
  });

  it('o card do filme anexado ao card da sessão liga o pôster (#283), pelo shortLink do link', async () => {
    const FILME = 'c0ffee000000000000000072';
    const { avisar, doCard, db } = await comServidor({ cards: { [FILME]: {} }, shortLinks: { ShRk1234: FILME } });
    // o card do filme (o da prévia), com o filme
    const agora = new Date().toISOString();
    (db as { prepare: (s: string) => { run: (...a: unknown[]) => unknown } })
      .prepare("INSERT INTO producoes (id, claquete, praca, etapa, designers, artes, card_id, filme_id, filme_titulo, card_de_filme, criada_em, atualizada_em) VALUES ('p-shrek', 'SESSÃO DE SÁBADO 26/12 - SHREK (2001)', 'SP', 'entrada', '[]', '[]', ?, 'recShrek01', 'SHREK (2001)', 1, ?, ?)")
      .run(FILME, agora, agora);
    await avisar(criado('cardSessao', 'SESSÃO DE SÁBADO 26/12 SP'));
    await avisar(aviso('addAttachmentToCard', { card: doCardNoAviso('cardSessao', 'SESSÃO DE SÁBADO 26/12 SP'), attachment: { id: 'anexo1', name: 'https://trello.com/c/ShRk1234/57-shrek-2001', url: 'https://trello.com/c/ShRk1234/57-shrek-2001', previewUrl: null } }, '2026-11-26T13:00:00.000Z'));
    expect(await doCard('cardSessao')).toMatchObject({ filmeId: 'recShrek01', claquete: 'SESSÃO DE SÁBADO 26/12 SP' });
  });

  it('o checklist mudado no Trello (item novo, renomeado) é lido do card: as artes da Produção seguem (#255)', async () => {
    const cards: Record<string, CardFalso> = { cardChecklist: { checklists: [{ id: 'ck1', name: 'ARTES', checkItems: [{ id: 'i1', name: 'GC SHOW', state: 'incomplete' }] }] } };
    const { avisar, doCard } = await comServidor({ cards });
    await avisar(criado('cardChecklist'));
    expect((await doCard('cardChecklist'))!.artes).toEqual(['GC SHOW']);
    cards.cardChecklist.checklists![0].checkItems.push({ id: 'i2', name: 'LETTERING', state: 'complete' });
    await avisar(aviso('createCheckItem', { card: doCardNoAviso('cardChecklist'), checklist: { id: 'ck1', name: 'ARTES' }, checkItem: { id: 'i2', name: 'LETTERING', state: 'complete' } }, '2026-11-26T13:00:00.000Z'));
    expect(await doCard('cardChecklist')).toMatchObject({ artes: ['GC SHOW', 'LETTERING'], artesMarcadas: ['LETTERING'] });
    cards.cardChecklist.checklists![0].checkItems[0].name = 'GC DO SHOW';
    await avisar(aviso('updateCheckItem', { card: doCardNoAviso('cardChecklist'), checklist: { id: 'ck1', name: 'ARTES' }, checkItem: { id: 'i1', name: 'GC DO SHOW', state: 'incomplete' }, old: { name: 'GC SHOW' } }, '2026-11-26T13:10:00.000Z'));
    expect((await doCard('cardChecklist'))!.artes).toEqual(['GC DO SHOW', 'LETTERING']);
  });

  it('vários itens novos seguidos no checklist (#499): o card aberto lê todos de uma vez e as telas são avisadas', async () => {
    const cards: Record<string, CardFalso> = { cardVarios: { checklists: [{ id: 'ck1', name: 'ARTES', checkItems: [{ id: 'i1', name: 'GC SHOW', state: 'incomplete' }] }] } };
    const { avisar, doCard, chefe, base, app } = await comServidor({ cards });
    await avisar(criado('cardVarios'));
    const p0 = (await doCard('cardVarios'))!;
    // o card está aberto: a leitura de sempre (a primeira, que fixa o visto)
    const aberta = async () => ((await (await chefe(`/api/producoes/aberta?producao=${p0.id}`)).json()) as { artes: { nome: string }[]; artesDoCard: { nome: string }[] }).artesDoCard.map((a) => a.nome);
    expect(await aberta()).toEqual(['GC SHOW']);
    const ws = new WebSocket(base.replace('http', 'ws') + '/api/eventos?so=comentarios', { headers: { 'cf-access-authenticated-user-email': 'ana@empresa.com' } });
    const recebidos: { tipo: string }[] = [];
    ws.on('message', (m) => recebidos.push(JSON.parse(String(m))));
    await new Promise((ok) => ws.on('open', ok));
    // alguém adiciona vários itens no Trello, um atrás do outro (o Trello avisa cada um)
    const itens = ['LETTERING', 'TÍTULO', 'CHAMADA', 'ENCERRAMENTO'];
    for (const [i, nome] of itens.entries()) {
      cards.cardVarios.checklists![0].checkItems.push({ id: `n${i}`, name: nome, state: 'incomplete' });
      await avisar(aviso('createCheckItem', { card: doCardNoAviso('cardVarios'), checklist: { id: 'ck1', name: 'ARTES' }, checkItem: { id: `n${i}`, name: nome, state: 'incomplete' } }, `2026-11-26T13:0${i}:00.000Z`));
    }
    await app.avisosEmDia();
    await new Promise((r) => setTimeout(r, 800));
    expect(recebidos).toContainEqual({ tipo: 'producoes' });
    expect(await aberta()).toEqual(['GC SHOW', ...itens]);
    ws.close();
  });

  it('o tempo de cada trecho vai ao log (#499): a /aberta rápida e a inteira, o aviso até o "mudou" e a leitura do card', async () => {
    const cards: Record<string, CardFalso> = { cardTempo: { checklists: [{ id: 'ck1', name: 'ARTES', checkItems: [{ id: 'i1', name: 'GC SHOW', state: 'incomplete' }] }] } };
    const { avisar, doCard, chefe, tempos, app } = await comServidor({ cards });
    await avisar(criado('cardTempo'));
    const p = (await doCard('cardTempo'))!;
    tempos.length = 0;
    await chefe(`/api/producoes/aberta?producao=${p.id}&sincronizar=0`);
    await chefe(`/api/producoes/aberta?producao=${p.id}`);
    expect(tempos[0]).toMatch(/^\[tempo\] \/aberta \d+ ms \(rápida\): .*pauta \d+.*aberta \d+$/);
    // (o checklist acabou de ser lido pelo aviso do card novo: a inteira não vai ao Trello de novo, MEMO_MS)
    expect(tempos[1]).toMatch(/^\[tempo\] \/aberta \d+ ms \(inteira\): sincronizar \d+.*aberta \d+$/);
    tempos.length = 0;
    cards.cardTempo.checklists![0].checkItems.push({ id: 'n1', name: 'LETTERING', state: 'incomplete' });
    await avisar(aviso('createCheckItem', { card: doCardNoAviso('cardTempo'), checklist: { id: 'ck1', name: 'ARTES' }, checkItem: { id: 'n1', name: 'LETTERING', state: 'incomplete' } }, '2026-11-26T13:00:00.000Z'));
    await app.avisosEmDia();
    await app.avisosEmDia();
    await new Promise((r) => setTimeout(r, 50));
    // #499: o item novo vai direto às artes, e o "mudou" sai na hora; a leitura do card depois só confere
    expect(tempos).toContainEqual(expect.stringMatching(/^\[tempo\] aviso createCheckItem \d+ ms: fila \d+, anotar \d+, artes \d+, mudou \d+$/));
    expect(tempos).toContainEqual(expect.stringMatching(/^\[tempo\] leitura do card pelo aviso \d+ ms \(nada mudou\): espera \d+, teable \d+, trello \d+/));
  });

  it('o item novo do checklist vai direto às artes e às telas, sem esperar a leitura do card (#499); a conferência vem depois', async () => {
    const cards: Record<string, CardFalso> = { cardJa: { checklists: [{ id: 'ck1', name: 'ARTES', checkItems: [{ id: 'i1', name: 'GC SHOW', state: 'incomplete' }] }] } };
    const { avisar, doCard, chefe, base, app, falso } = await comServidor({ cards, opcoes: { esperaDaConferencia: 300, releituraDaVelha: 2000 } });
    await avisar(criado('cardJa'));
    const p0 = (await doCard('cardJa'))!;
    const rapida = async () => ((await (await chefe(`/api/producoes/aberta?producao=${p0.id}&sincronizar=0`)).json()) as { artesDoCard: { nome: string }[] }).artesDoCard.map((a) => a.nome);
    expect(await rapida()).toEqual(['GC SHOW']);
    const ws = new WebSocket(base.replace('http', 'ws') + '/api/eventos?so=comentarios', { headers: { 'cf-access-authenticated-user-email': 'ana@empresa.com' } });
    const recebidos: { tipo: string }[] = [];
    ws.on('message', (m) => recebidos.push(JSON.parse(String(m))));
    await new Promise((ok) => ws.on('open', ok));
    const lidasAntes = falso.pedidos.filter((u: string) => u.includes('/cards/cardJa')).length;
    // dois itens novos, um atrás do outro; o Trello ainda não os mostra na leitura (a leitura velha)
    for (const [i, nome] of ['LETTERING', 'TÍTULO'].entries()) await avisar(aviso('createCheckItem', { card: doCardNoAviso('cardJa'), checklist: { id: 'ck1', name: 'ARTES' }, checkItem: { id: `n${i}`, name: nome, state: 'incomplete' } }, `2026-11-26T13:0${i}:00.000Z`));
    await new Promise((r) => setTimeout(r, 150));
    // na hora: as artes e o "mudou", sem ler o card no Trello
    expect(await rapida()).toEqual(['GC SHOW', 'LETTERING', 'TÍTULO']);
    expect(recebidos).toContainEqual(expect.objectContaining({ tipo: 'mudou' }));
    expect(falso.pedidos.filter((u: string) => u.includes('/cards/cardJa')).length).toBe(lidasAntes);
    // a conferência: a primeira leitura é velha (o Trello ainda sem os itens) e não desfaz; relê depois, e nesse
    // meio-tempo o Trello passa a mostrar os itens
    await new Promise((r) => setTimeout(r, 350));
    expect(falso.pedidos.filter((u: string) => u.includes('/cards/cardJa')).length).toBeGreaterThan(lidasAntes);
    expect(await rapida()).toEqual(['GC SHOW', 'LETTERING', 'TÍTULO']);
    cards.cardJa.checklists![0].checkItems.push({ id: 'n0', name: 'LETTERING', state: 'incomplete' }, { id: 'n1', name: 'TÍTULO', state: 'incomplete' });
    await app.avisosEmDia();
    expect(await rapida()).toEqual(['GC SHOW', 'LETTERING', 'TÍTULO']);
    ws.close();
  });

  it('marcar a arte no checklist, mudar o due, a lista, o nome e os campos chegam à Produção', async () => {
    const { avisar, doCard, chefe } = await comServidor();
    await avisar(criado('cardTudo'));
    await avisar(aviso('updateCheckItemStateOnCard', { card: doCardNoAviso('cardTudo'), checklist: { id: 'ck1', name: 'ARTES' }, checkItem: { id: 'i1', name: 'GC SHOW', state: 'complete' } }, '2026-11-26T12:50:00.000Z'));
    await avisar(aviso('updateCard', { card: { ...doCardNoAviso('cardTudo'), due: '2026-11-28T21:00:00.000Z' }, old: { due: null } }, '2026-11-26T12:55:00.000Z'));
    await avisar(aviso('updateCard', { card: { ...doCardNoAviso('cardTudo'), idList: 'lProduzindo' }, old: { idList: 'lEntradaSP' }, listBefore: { id: 'lEntradaSP', name: 'SP ENTRADA' }, listAfter: { id: 'lProduzindo', name: 'PRODUZINDO' } }, '2026-11-26T13:00:00.000Z'));
    await avisar(aviso('updateCard', { card: doCardNoAviso('cardTudo', 'Show da Noite 21/11 SP'), old: { name: 'Show da Noite 20/11 SP' } }, '2026-11-26T13:05:00.000Z'));
    const campo = (id: string, valor: string | null, velho: string | null, date: string) =>
      aviso('updateCustomFieldItem', { card: doCardNoAviso('cardTudo'), customField: { id, name: 'Campo', type: 'list' }, customFieldItem: { id: `item-${id}`, idCustomField: id, idModel: 'cardTudo', modelType: 'card', idValue: valor }, old: { idValue: velho } }, date);
    await avisar(campo('campoPrioridade', 'opAlta', null, '2026-11-26T13:10:00.000Z'));
    await avisar(campo('campoComplexidade', 'opAltaC', null, '2026-11-26T13:11:00.000Z'));
    await avisar(campo('campoPraca', 'opRJ', 'opSP', '2026-11-26T13:12:00.000Z'));
    const p = await doCard('cardTudo');
    expect(p).toMatchObject({ claquete: 'Show da Noite 21/11 SP', etapa: 'produzindo', praca: 'RJ', naLista: true, artesMarcadas: ['GC SHOW'] });
    expect(p!.eventos.slice(1).map((e) => [e.tipo, e.campo ?? null, e.depois])).toEqual([
      ['arte-marcada', null, 'GC SHOW'],
      ['campo', 'entrega', '2026-11-28T21:00:00.000Z'],
      ['etapa', null, 'produzindo'],
      ['campo', 'claquete', 'Show da Noite 21/11 SP'],
      ['campo', 'prioridade', 'ALTA'],
      ['campo', 'complexidade', 'ALTA'],
      ['campo', 'praca', 'RJ'],
    ]);
    // a complexidade na Produção (a da tela, que pesa no prazo sugerido)
    const tela = (await (await chefe('/api/producoes/por-praca')).json()) as { blocos: { colunas: Record<string, { claquete: string; prioridade?: boolean }[]> }[] };
    expect(tela.blocos.flatMap((b) => Object.values(b.colunas).flat()).find((c) => c.claquete === 'Show da Noite 21/11 SP')).toBeTruthy();
  });

  it('o card novo nasce com as etiquetas, os membros e o checklist com que foi criado (a leitura do card)', async () => {
    const cards: Record<string, CardFalso> = {
      cardNovo: {
        labels: [{ id: 'etqFilmes', name: 'FILMES', color: 'purple' }],
        members: [{ id: 'membroTres', fullName: 'Caio Designer', username: 'caio' }],
        checklists: [{ id: 'ck1', name: 'ARTES', checkItems: [{ id: 'i1', name: 'TÍTULO', state: 'incomplete' }] }],
      },
    };
    const { avisar, doCard, naTela } = await comServidor({ cards });
    await avisar(criado('cardNovo', 'Esposa de Mentirinha (2011)'));
    const p = await doCard('cardNovo');
    expect(p).toMatchObject({ etiquetasDoTrello: ['FILMES'], designers: ['Caio Designer'], etapa: 'produzindo', artes: ['TÍTULO'] });
    expect((await naTela()).find((c) => c.claquete === 'Esposa de Mentirinha (2011)')).toMatchObject({ bloco: 'FILMES', coluna: 'produzindo' });
  });

  it('o card novo do envio ganha o Roteiro (o texto, a exibição), também quando o aviso chega antes de o envio terminar', async () => {
    const { avisar, doCard, db } = await comServidor();
    const banco = db as { prepare: (s: string) => { run: (...a: unknown[]) => unknown } };
    const agora = new Date().toISOString();
    banco.prepare("INSERT INTO roteiros (id, dono_email, dono_nome, publico, meta, doc, criado_em, atualizado_em) VALUES ('rot1', ?, 'Chefe', 1, ?, '{}', ?, ?)").run(CHEFE, JSON.stringify({ programa: 'Show da Noite', dataExibicao: '2026-11-28' }), agora, agora);
    // o aviso chegou antes do envio terminar: sem Roteiro
    await avisar(criado('cardDoEnvio'));
    expect(await doCard('cardDoEnvio')).toMatchObject({ roteiroId: null });
    banco.prepare("INSERT INTO roteiros (id, dono_email, dono_nome, publico, meta, doc, criado_em, atualizado_em) VALUES ('rot2', ?, 'Chefe', 1, ?, '{}', ?, ?)").run(CHEFE, JSON.stringify({ programa: 'Jornal', dataExibicao: '2026-11-29' }), agora, agora);
    // o envio terminou: a rota do envio liga a Produção do card ao Roteiro (o mesmo que ela chama)
    banco.prepare("INSERT INTO envios (roteiro_id, estado, card_id, url, em) VALUES ('rot1', 'enviado', 'cardDoEnvio', 'https://trello.com/c/x', ?)").run(agora);
    expect(criarProducoes(db).ligarORoteiroDoCard('cardDoEnvio')).toBe(true);
    expect(await doCard('cardDoEnvio')).toMatchObject({ roteiroId: 'rot1', exibicaoEm: '2026-11-28' });
    // o card já enviado quando o aviso chega: o Roteiro na criação
    banco.prepare("INSERT INTO envios (roteiro_id, estado, card_id, url, em) VALUES ('rot2', 'enviado', 'cardJaEnviado', 'https://trello.com/c/y', ?)").run(agora);
    await avisar(criado('cardJaEnviado', 'Jornal 29/11 SP'));
    expect(await doCard('cardJaEnviado')).toMatchObject({ roteiroId: 'rot2', exibicaoEm: '2026-11-29' });
  });

  it('o aviso atrasado (mais velho que o último da família) fica no histórico e não desfaz o mais novo', async () => {
    const { avisar, doCard } = await comServidor();
    await avisar(criado('cardAtrasado'));
    await avisar(aviso('removeLabelFromCard', { card: doCardNoAviso('cardAtrasado'), label: { id: 'etqFilmes', name: 'FILMES', color: 'purple' } }, '2026-11-26T15:00:00.000Z'));
    await avisar(aviso('addLabelToCard', { card: doCardNoAviso('cardAtrasado'), label: { id: 'etqFilmes', name: 'FILMES', color: 'purple' } }, '2026-11-26T14:00:00.000Z'));
    await avisar(aviso('updateCard', { card: doCardNoAviso('cardAtrasado', 'Nome Novo 22/11 SP'), old: { name: 'Show da Noite 20/11 SP' } }, '2026-11-26T16:00:00.000Z'));
    await avisar(aviso('updateCard', { card: doCardNoAviso('cardAtrasado', 'Nome Velho 21/11 SP'), old: { name: 'Show da Noite 20/11 SP' } }, '2026-11-26T15:30:00.000Z'));
    const p = await doCard('cardAtrasado');
    expect(p).toMatchObject({ etiquetasDoTrello: [], claquete: 'Nome Novo 22/11 SP' });
    expect(p!.eventos.filter((e) => e.tipo !== 'criada')).toHaveLength(4);
  });

  it('o que o PROMeiro fez e o Trello devolve (o espelho) não duplica: o membro, a arte, o due igual ao prazo', async () => {
    const { avisar, doCard, db } = await comServidor();
    await avisar(criado('cardEspelho'));
    const p0 = await doCard('cardEspelho');
    const banco = db as { prepare: (s: string) => { run: (...a: unknown[]) => unknown } };
    // o PROMeiro pegou (o designer entrou e a etapa foi para Produzindo) e definiu o prazo
    const ins = banco.prepare("INSERT INTO eventos (id, producao_id, tipo, campo, antes, depois, quem_id, quem_nome, quando, origem, anotado_em) VALUES (?, ?, ?, ?, ?, ?, 'rafa@empresa.com', 'Rafa', '2026-11-26T13:00:00.000Z', 'PROMeiro', '2026-11-26T13:00:00.000Z')");
    ins.run('ev1', p0!.id, 'designer-entrou', null, null, 'Rafa');
    ins.run('ev2', p0!.id, 'etapa', null, 'entrada', 'produzindo');
    banco.prepare("UPDATE producoes SET designers = '[\"Rafa\"]', etapa = 'produzindo', prazo_em = '2026-11-28T21:00:00.000Z' WHERE id = ?").run(p0!.id);
    // o Trello devolve o membro e o due que o PROMeiro pôs lá
    await avisar(aviso('addMemberToCard', { card: doCardNoAviso('cardEspelho'), idMember: 'membroRafa', member: { id: 'membroRafa', name: 'Rafa' } }, '2026-11-26T13:00:02.000Z'));
    await avisar(aviso('updateCard', { card: { ...doCardNoAviso('cardEspelho'), due: '2026-11-28T21:00:00.000Z' }, old: { due: null } }, '2026-11-26T13:00:03.000Z'));
    const p = await doCard('cardEspelho');
    expect(p!.eventos.map((e) => e.tipo)).toEqual(['criada', 'designer-entrou', 'etapa']);
    expect(p).toMatchObject({ designers: ['Rafa'], etapa: 'produzindo' });
  });

  it('a recuperação ao subir pega o que se perdeu também dos tipos novos (apagado, etiqueta, nome)', async () => {
    const agora = Date.now();
    const ha = (min: number) => new Date(agora - min * 60_000).toISOString();
    const doQuadro = (id: string, type: string, date: string, data: Record<string, unknown>): Acao => ({ id, type, date, idMemberCreator: QUEM.id, memberCreator: QUEM, data: { board: { id: QUADRO }, ...data } });
    const acoes = [
      doQuadro('perdidaEtiqueta', 'addLabelToCard', ha(40), { card: { id: 'cardR1' }, label: { id: 'etqFilmes', name: 'FILMES', color: 'purple' } }),
      doQuadro('perdidaNome', 'updateCard', ha(30), { card: { id: 'cardR1', name: 'Novela das Nove 22/11 SP' }, old: { name: 'Novela das Nove 21/11 SP' } }),
      doQuadro('perdidaApagado', 'deleteCard', ha(20), { card: { id: 'cardR2', idShort: 9 }, list: { id: 'lEntradaSP' } }),
    ];
    const producaoDaArte = [
      { id: 'recR1', fields: { card_ID: 'cardR1', claquete: 'Novela das Nove 21/11 SP', data_entrada: ha(60) } },
      { id: 'recR2', fields: { card_ID: 'cardR2', claquete: 'Jornal 21/11 SP', data_entrada: ha(60) } },
    ];
    const { doCard } = await comServidor({ acoes, producaoDaArte });
    expect(await doCard('cardR1')).toMatchObject({ claquete: 'Novela das Nove 22/11 SP', etiquetasDoTrello: ['FILMES'] });
    expect(await doCard('cardR2')).toMatchObject({ foraDoTrello: 'apagado' });
  });

  it('as telas abertas ouvem: quem escuta em silêncio recebe "producoes" depois do aviso que mudou uma Produção', async () => {
    const { avisar, base, app } = await comServidor();
    const ws = new WebSocket(base.replace('http', 'ws') + '/api/eventos?so=comentarios', { headers: { 'cf-access-authenticated-user-email': 'ana@empresa.com' } });
    const recebidos: { tipo: string }[] = [];
    ws.on('message', (m) => recebidos.push(JSON.parse(String(m))));
    await new Promise((ok) => ws.on('open', ok));
    const corpo = criado('cardAoVivo');
    await avisar(corpo);
    await app.avisosEmDia();
    await new Promise((r) => setTimeout(r, 800));
    expect(recebidos).toContainEqual({ tipo: 'producoes' });
    // o aviso que não muda nada (o mesmo de novo) não avisa de novo
    const antes = recebidos.filter((e) => e.tipo === 'producoes').length;
    await avisar(corpo);
    await app.avisosEmDia();
    await new Promise((r) => setTimeout(r, 800));
    expect(recebidos.filter((e) => e.tipo === 'producoes')).toHaveLength(antes);
    ws.close();
  });
});
