// @vitest-environment node
import { createServer } from 'node:http';
import { afterEach, describe, expect, it } from 'vitest';
// @ts-expect-error módulo JS sem tipos
import { abrirBanco, criarApp } from '../servidor/app.mjs';
// @ts-expect-error módulo JS sem tipos
import { TEABLE_FALSO, teableFalso } from './fixtures/teable-falso.mjs';
// @ts-expect-error módulo JS sem tipos
import { criarTrello } from '../servidor/trello.mjs';
// @ts-expect-error módulo JS sem tipos
import { criarCadastros } from '../servidor/cadastros.mjs';
import { darPapel } from './fixtures/papeis';

/* O Pedido avulso na Entrada (#211), pela API, com o Trello e o Teable de mentira: criar o card novo (no PROMeiro e no
   Trello, pelo caminho do envio), juntar a uma Produção (a Alteração em Alterações, a Nova nas artes do pedido, a
   entregue reaberta), a claquete igual que só junta, a permissão "pedir arte" na praça, o aviso ao designer e o
   desfazer. */

const DIA = 86_400_000;
const ha = (n: number) => new Date(Date.now() - n * DIA).toISOString();
const card = (n: number) => `c0ffee${String(n).padStart(18, '0')}`;
const registro = (id: string, fields: Record<string, unknown>) => ({ id, fields });
const NOMES = { ARTE_producao: 'arte_producao_pg', exibicoes: 'exibicoes_pg', designers: 'designers_pg', atracoes: 'atracoes_pg' };
const ENV = { CADASTRO_ADMINS: 'chefe@empresa.com', ...TEABLE_FALSO, TEABLE_PG_URL: 'postgres://falso', TEABLE_PG_ESQUEMA: 'bseFalso', TRELLO_KEY: 'chave-falsa', TRELLO_TOKEN: 'token-falso-do-trello', TRELLO_LISTA_SP: 'entradaSP', TRELLO_SAIDA_SP: 'saidaSP', TRELLO_QUADRO: 'quadroFalso', TEABLE_ARTE_PRODUCAO: 'tblFalso_bseFalso_ARTE_producao' };

const linhas = () => [
  registro('recPa1', { card_ID: card(41), claquete: 'Novela Sinfonia 20/12 SP', status: '["PRODUZINDO"]', designers: '["Ana Souza"]', artes: 'HOJE | AMANHÃ', data_entrada: ha(2), __last_modified_time: ha(2) }),
  registro('recPa2', { card_ID: card(42), claquete: 'Novela Sinfonia 18/12 SP', designers: '["Caio Prates"]', entregue: true, artes: 'HOJE', data_entrada: ha(3), data_entrega: ha(1), __last_modified_time: ha(1) }),
];
const designers = () => [
  registro('recDesignerAna', { designer: 'Ana Souza', email: 'ana@empresa.com', designer_ID: 'membroAna', status: 'ativo' }),
  registro('recDesignerCaio', { designer: 'Caio Prates', email: 'caio@empresa.com', designer_ID: 'membroCaio', status: 'ativo' }),
];
const atracoes = () => [registro('recAtrNovela', { atracao: 'Novela das Nove', categoria: 'Novelas' })];
const ETIQUETAS_DO_QUADRO = [
  { id: 'lbIgnorar', name: 'IGNORAR', color: 'black' },
  { id: 'lbAlteracao', name: 'ALTERAÇÃO', color: 'orange' },
  // #282: a etiqueta dos Filmes, que já existe no quadro
  { id: 'lbFilmes', name: 'Filmes', color: 'purple' },
];
type Pedido = { metodo: string; caminho: string; consulta: Record<string, string>; corpo: Record<string, string> };
type Item = { id: string; name: string; state: 'complete' | 'incomplete'; card: string };

/** O Trello de mentira: os cards criados, o checklist de cada card (lido e mudado de verdade) e cada pedido anotado. */
function trelloFalso() {
  const pedidos: Pedido[] = [];
  let n = 0;
  const itens: Item[] = [
    ...['HOJE', 'AMANHÃ'].map((name) => ({ id: `item${++n}`, name, state: 'incomplete' as const, card: card(41) })),
    { id: `item${++n}`, name: 'HOJE', state: 'complete' as const, card: card(42) },
  ];
  const listaDe = new Map<string, string>([['lista41', card(41)], ['lista42', card(42)]]);
  const estado = { recusar: null as null | ((p: Pedido) => boolean), itens, cards: [] as { id: string; nome: string; lista: string }[], apagados: [] as string[], listas: {} as Record<string, { id: string; pos: number }[]> };
  const buscar = async (endereco: string, init: RequestInit = {}) => {
    const url = new URL(endereco);
    const consulta = Object.fromEntries([...url.searchParams].filter(([k]) => k !== 'key' && k !== 'token'));
    let corpo: Record<string, string> = {};
    try {
      corpo = typeof init.body === 'string' ? JSON.parse(init.body) : {};
    } catch {
      corpo = {};
    }
    const p = { metodo: init.method ?? 'GET', caminho: url.pathname.replace(/^\/1/, ''), consulta, corpo };
    pedidos.push(p);
    if (estado.recusar?.(p)) return new Response('recusado de mentira', { status: 400 });
    const doCard = /^\/cards\/([^/]+)\/checklists$/.exec(p.caminho);
    if (p.metodo === 'GET' && doCard) {
      const lista = [...listaDe].find(([, c]) => c === doCard[1])?.[0];
      return Response.json(lista ? [{ id: lista, name: 'ARTES PRODUZIDAS', checkItems: estado.itens.filter((i) => i.card === doCard[1]) }] : []);
    }
    if (p.metodo === 'GET' && p.caminho === '/boards/quadroFalso/labels') return Response.json(ETIQUETAS_DO_QUADRO);
    // os cards (id e pos) de cada lista, para o GET /lists/{id}/cards (#362)
    const daLista = /^\/lists\/([^/]+)\/cards$/.exec(p.caminho);
    if (p.metodo === 'GET' && daLista) return Response.json(estado.listas[daLista[1]] ?? []);
    if (p.metodo === 'GET' && /^\/boards\/quadroFalso\/(lists|customFields)$/.test(p.caminho)) return Response.json([]);
    if (p.metodo === 'POST' && p.caminho === '/cards') {
      const id = `cardnovo${String(estado.cards.length + 1).padStart(16, '0')}`;
      estado.cards.push({ id, nome: corpo.name, lista: corpo.idList });
      return Response.json({ id, shortUrl: `https://trello.com/c/${id}` });
    }
    if (p.metodo === 'POST' && p.caminho === '/checklists') {
      const id = `lista${consulta.idCard}`;
      listaDe.set(id, consulta.idCard);
      return Response.json({ id });
    }
    const apagarCard = /^\/cards\/([^/]+)$/.exec(p.caminho);
    if (apagarCard && p.metodo === 'DELETE') estado.apagados.push(apagarCard[1]);
    const apagar = /\/checklists\/[^/]+\/checkItems\/([^/]+)$/.exec(p.caminho);
    if (apagar && p.metodo === 'DELETE') estado.itens = estado.itens.filter((i) => i.id !== apagar[1]);
    const incluir = /^\/checklists\/([^/]+)\/checkItems$/.exec(p.caminho);
    if (p.metodo === 'POST' && incluir) {
      const item: Item = { id: `item${++n}`, name: consulta.name, state: consulta.checked === 'true' ? 'complete' : 'incomplete', card: listaDe.get(incluir[1]) ?? '' };
      estado.itens.push(item);
      return Response.json(item);
    }
    return Response.json({});
  };
  return { pedidos, estado, buscar };
}

/** Uma lista com três cards fora de ordem: o 2º lugar fica na pos 1536, entre a do 1º (1024) e a do 2º (2048). */
const TRES_CARDS = () => [
  { id: 'cardC', pos: 4096 },
  { id: 'cardA', pos: 1024 },
  { id: 'cardB', pos: 2048 },
];

let parar: (() => Promise<void>) | null = null;
afterEach(async () => {
  await parar?.();
  parar = null;
});

type Card = { id: string; claquete: string; praca: string; etapa: string; atracao: string; prazo: string | null; semCard: boolean; criadaPor?: string; etiquetas?: { nome: string; automatica: boolean }[] };
type Evento = { tipo: string; campo?: string; antes: string | null; depois: string | null; origem?: string };
type Aberta = { eventos: Evento[]; artesDoCard: { nome: string }[] };
type Resposta = { pedido: string; producao: Card | null; aviso?: string; erro?: string; igual?: { id: string; claquete: string }; frase?: string };
type Banco = { prepare: (sql: string) => { run: (...a: unknown[]) => unknown; get: (...a: unknown[]) => unknown; all: (...a: unknown[]) => unknown[] } };

async function preparado() {
  const t = trelloFalso();
  const db = abrirBanco(':memory:') as Banco;
  const teable = teableFalso(NOMES, { registros: { ARTE_producao: linhas(), exibicoes: [], designers: designers(), atracoes: atracoes() } });
  const app = criarApp({ db, env: ENV, buscarNoTeable: teable, abrirPg: teable.abrirPg, cadastros: (env: Record<string, string>) => criarCadastros(env, { buscar: teable }), trello: (env: unknown, deps: Record<string, unknown>) => criarTrello(env, { ...deps, buscar: (u: string, i?: RequestInit) => (u.startsWith(TEABLE_FALSO.TEABLE_URL) ? teable(u, i) : t.buscar(u, i)) }) });
  const servidor = createServer(app);
  await new Promise<void>((ok) => servidor.listen(0, ok));
  parar = async () => {
    await app.fechar();
    await new Promise<void>((ok) => servidor.close(() => ok()));
  };
  await app.tabelasProntas;
  await app.releituraPronta;
  await app.pessoasProntas;
  const base = `http://localhost:${(servidor.address() as { port: number }).port}`;
  const como = (email: string) => (caminho: string, init: RequestInit = {}) => fetch(base + caminho, { ...init, headers: { 'cf-access-authenticated-user-email': email, 'content-type': 'application/json', ...init.headers } });
  const ana = como('ana@empresa.com');
  const caio = como('caio@empresa.com');
  const edu = como('edu@empresa.com');
  const daClaquete = (inicio: string) => (db.prepare('SELECT id FROM producoes WHERE claquete LIKE ?').get(`${inicio}%`) as { id: string }).id;
  const pedir = async (corpo: Record<string, unknown>, quem = edu) => {
    const r = await quem('/api/producoes/pedido', { method: 'POST', body: JSON.stringify(corpo) });
    return { status: r.status, corpo: (await r.json()) as Resposta };
  };
  const desfazer = async (pedido: string, quem = edu) => {
    const r = await quem('/api/producoes/pedido/desfazer', { method: 'POST', body: JSON.stringify({ pedido }) });
    return { status: r.status, corpo: (await r.json()) as Resposta & { desfeito?: string } };
  };
  const aberta = async (id: string) => (await (await ana(`/api/producoes/aberta?producao=${id}`)).json()) as Aberta;
  const escritas = () => t.pedidos.filter((p) => p.metodo !== 'GET');
  return { db, ana, caio, edu, trello: t, teable, pedir, desfazer, aberta, daClaquete, escritas, novela: daClaquete('Novela Sinfonia 20'), entregue: daClaquete('Novela Sinfonia 18') };
}

describe('o Pedido avulso (#211)', () => {
  it('criar: o card nasce na entrada da praça no Trello (o checklist, a descrição, o prazo) e a Produção na Entrada; a Alteração solta ganha a etiqueta Alteração', async () => {
    const { db, pedir, trello, aberta } = await preparado();
    darPapel(db, 'edu@empresa.com', 'editor');
    const r = await pedir({ acao: 'criar', claquete: 'novela 05/12 chroma', praca: 'SP', artes: ['chroma 1', 'chroma 2'], classificacao: 'alteracao', atracao: 'Novela das Nove', prazo: '2026-12-05T18:00:00.000Z' });
    expect(r.status, JSON.stringify(r.corpo)).toBe(201);
    expect(r.corpo.aviso).toBeUndefined();
    expect(trello.estado.cards).toEqual([{ id: expect.stringMatching(/^cardnovo/), nome: 'NOVELA 05/12 CHROMA', lista: 'entradaSP' }]);
    const novo = trello.estado.cards[0].id;
    const post = trello.pedidos.find((p) => p.metodo === 'POST' && p.caminho === '/cards')!;
    expect(post.corpo.due).toBe('2026-12-05T18:00:00.000Z');
    expect(trello.estado.itens.filter((i) => i.card === novo).map((i) => i.name)).toEqual(['ALTERAÇÃO: CHROMA 1', 'ALTERAÇÃO: CHROMA 2']);
    // a Produção na Entrada da praça, com a atração, o prazo e o card; quem pediu é quem criou
    expect(r.corpo.producao).toMatchObject({ claquete: 'NOVELA 05/12 CHROMA', praca: 'SP', etapa: 'entrada', atracao: 'Novela das Nove', prazo: '2026-12-05T18:00:00.000Z', semCard: false, criadaPor: 'edu@empresa.com' });
    // a etiqueta automática Alteração (#237), no PROMeiro e no card
    expect(r.corpo.producao?.etiquetas).toContainEqual({ nome: 'Alteração', automatica: true });
    // o "novo" na Entrada
    expect((r.corpo.producao as unknown as { pedidoNovo?: boolean }).pedidoNovo).toBe(true);
    expect(trello.pedidos.some((p) => p.metodo === 'POST' && p.caminho === `/cards/${novo}/idLabels` && p.consulta.value === 'lbAlteracao')).toBe(true);
    // a linha do tempo
    const a = await aberta(r.corpo.producao!.id);
    expect(a.eventos.filter((e) => e.origem === 'PROMeiro' && e.tipo !== 'etiqueta').map((e) => [e.tipo, e.campo ?? '', e.depois])).toEqual([
      ['criada', '', 'entrada'],
      ['pedido', 'criado', 'alteracao'],
    ]);
    // a linha da produção da arte no Teable, como o envio faz
    expect(db.prepare('SELECT teable_registro FROM producoes WHERE card_id = ?').get(novo)).toMatchObject({ teable_registro: expect.any(String) });
  });

  it('a claquete igual à de uma Produção aberta na mesma praça só pode ser juntada; mudada ("… CHROMA"), cria', async () => {
    const { db, pedir, trello } = await preparado();
    darPapel(db, 'edu@empresa.com', 'designer');
    const igual = await pedir({ acao: 'criar', claquete: 'Novela Sinfonia 20/12 SP', praca: 'SP', artes: ['chroma'], classificacao: 'nova' });
    expect(igual.status).toBe(409);
    expect(igual.corpo.igual?.claquete).toBe('Novela Sinfonia 20/12 SP');
    expect(trello.estado.cards).toEqual([]);
    // a entregue com a mesma claquete não trava
    expect((await pedir({ acao: 'criar', claquete: 'Novela Sinfonia 18/12 SP', praca: 'SP', artes: ['chroma'], classificacao: 'nova' })).status).toBe(201);
    expect((await pedir({ acao: 'criar', claquete: 'Novela Sinfonia 20/12 SP chroma', praca: 'SP', artes: ['chroma'], classificacao: 'nova' })).status).toBe(201);
    expect(trello.estado.cards.map((c) => c.nome)).toEqual(['NOVELA SINFONIA 18/12 SP', 'NOVELA SINFONIA 20/12 SP CHROMA']);
  });

  it('juntar: a Alteração vai para Alterações (no checklist com "ALTERAÇÃO: ") e a Nova para as artes do pedido; nenhum card novo', async () => {
    const { db, pedir, novela, trello, aberta } = await preparado();
    darPapel(db, 'edu@empresa.com', 'editor');
    const alt = await pedir({ acao: 'juntar', producao: novela, artes: ['selo'], classificacao: 'alteracao' });
    expect(alt.status, JSON.stringify(alt.corpo)).toBe(200);
    const nova = await pedir({ acao: 'juntar', producao: novela, artes: ['vinheta'], classificacao: 'nova' });
    expect(nova.status).toBe(200);
    expect(trello.estado.cards).toEqual([]);
    expect(trello.estado.itens.filter((i) => i.card === card(41)).map((i) => i.name)).toEqual(['HOJE', 'AMANHÃ', 'ALTERAÇÃO: SELO', 'VINHETA']);
    expect((await aberta(novela)).artesDoCard.map((a) => a.nome)).toEqual(expect.arrayContaining(['ALTERAÇÃO: SELO', 'VINHETA']));
    // as mesmas artes de novo: já estão
    expect((await pedir({ acao: 'juntar', producao: novela, artes: ['vinheta'], classificacao: 'nova' })).status).toBe(409);
  });

  it('juntar a uma entregue: ela volta para a Entrada, e o card para a entrada da praça', async () => {
    const { db, pedir, entregue, trello, escritas } = await preparado();
    darPapel(db, 'edu@empresa.com', 'designer');
    // #362: a reaberta vai em 2º na entrada, como o Entregar (#348)
    trello.estado.listas.entradaSP = TRES_CARDS();
    const r = await pedir({ acao: 'juntar', producao: entregue, artes: ['selo'], classificacao: 'alteracao' });
    expect(r.status).toBe(200);
    expect(r.corpo.producao?.etapa).toBe('entrada');
    expect(escritas().map((p) => [p.metodo, p.caminho, p.consulta.idList ?? p.consulta.name ?? ''])).toEqual(
      expect.arrayContaining([
        ['POST', '/checklists/lista42/checkItems', 'ALTERAÇÃO: SELO'],
        ['PUT', `/cards/${card(42)}`, 'entradaSP'],
      ]),
    );
    expect(trello.pedidos.filter((p) => p.metodo === 'PUT' && p.caminho === `/cards/${card(42)}`).map((p) => p.consulta)).toEqual([{ idList: 'entradaSP', pos: '1536' }]);
  });

  it('o Trello que recusa não impede o juntar: fica no PROMeiro, com o aviso; e o criar deixa a Produção sem card', async () => {
    const { db, pedir, novela, trello, aberta } = await preparado();
    darPapel(db, 'edu@empresa.com', 'designer');
    trello.estado.recusar = (x) => x.metodo !== 'GET';
    const j = await pedir({ acao: 'juntar', producao: novela, artes: ['selo'], classificacao: 'alteracao' });
    expect(j.status).toBe(200);
    expect(j.corpo.aviso).toMatch(/^O pedido ficou só no PROMeiro/);
    expect((await aberta(novela)).artesDoCard.map((a) => a.nome)).toContain('ALTERAÇÃO: SELO');
    const c = await pedir({ acao: 'criar', claquete: 'NOVELA 06/12', praca: 'SP', artes: ['chroma'], classificacao: 'nova' });
    expect(c.status).toBe(201);
    expect(c.corpo.aviso).toMatch(/^A Produção ficou só no PROMeiro, sem card/);
    expect(c.corpo.producao?.semCard).toBe(true);
  });

  it('a permissão "pedir arte": o redator continua pela Fila; a praça vale; sem classificação ou sem arte, recusa', async () => {
    const { db, pedir, novela } = await preparado();
    darPapel(db, 'edu@empresa.com', 'redator');
    expect((await pedir({ acao: 'criar', claquete: 'X 01/12', praca: 'SP', artes: ['a'], classificacao: 'nova' })).status).toBe(403);
    expect((await pedir({ acao: 'juntar', producao: novela, artes: ['a'], classificacao: 'nova' })).status).toBe(403);
    darPapel(db, 'edu@empresa.com', 'designer');
    db.prepare("UPDATE usuarios SET pracas = '[\"RJ\"]' WHERE email = 'edu@empresa.com'").run();
    expect((await pedir({ acao: 'criar', claquete: 'X 01/12', praca: 'SP', artes: ['a'], classificacao: 'nova' })).status).toBe(403);
    expect((await pedir({ acao: 'juntar', producao: novela, artes: ['a'], classificacao: 'nova' })).status).toBe(403);
    db.prepare("UPDATE usuarios SET pracas = NULL WHERE email = 'edu@empresa.com'").run();
    expect((await pedir({ acao: 'criar', claquete: 'X 01/12', praca: 'SP', artes: [], classificacao: 'nova' })).status).toBe(400);
    expect((await pedir({ acao: 'criar', claquete: 'X 01/12', praca: 'SP', artes: ['a'], classificacao: '' })).status).toBe(400);
    expect((await pedir({ acao: 'criar', claquete: '', praca: 'SP', artes: ['a'], classificacao: 'nova' })).status).toBe(400);
  });

  it('o aviso ao designer: juntado a um card com designer, ele recebe a bolinha no topo, como numa menção', async () => {
    const { db, pedir, novela, ana, caio } = await preparado();
    darPapel(db, 'edu@empresa.com', 'editor');
    const avisos = async (quem: typeof ana) => ((await (await quem('/api/avisos')).json()) as { cards?: Record<string, { n: number }> }).cards ?? {};
    expect(await avisos(ana)).toEqual({});
    const r = await pedir({ acao: 'juntar', producao: novela, artes: ['selo', 'dia 13'], classificacao: 'alteracao' });
    expect(r.status).toBe(200);
    expect(await avisos(ana)).toEqual({ [novela]: { n: 1, claquete: 'Novela Sinfonia 20/12 SP' } });
    // quem não está na Produção não recebe
    expect(await avisos(caio)).toEqual({});
    const conversa = (await (await ana(`/api/producoes/${novela}/conversa`)).json()) as { comentarios: { texto: string }[] };
    expect(conversa.comentarios.map((c) => c.texto)).toEqual(['Pedido avulso: 2 alterações (SELO, DIA 13).']);
  });

  it('desfazer o criar: o card sai do Trello e a Produção do PROMeiro; só quem pediu, e uma vez', async () => {
    const { db, pedir, desfazer, trello, ana, teable } = await preparado();
    darPapel(db, 'edu@empresa.com', 'designer');
    const r = await pedir({ acao: 'criar', claquete: 'NOVELA 06/12', praca: 'SP', artes: ['chroma'], classificacao: 'nova' });
    const id = r.corpo.producao!.id;
    const registro = (db.prepare('SELECT teable_registro FROM producoes WHERE id = ?').get(id) as { teable_registro: string }).teable_registro;
    expect(registro).toMatch(/^recFalso/);
    expect((await desfazer(r.corpo.pedido, ana)).status).toBe(404);
    const d = await desfazer(r.corpo.pedido);
    expect(d.status, JSON.stringify(d.corpo)).toBe(200);
    expect(d.corpo.desfeito).toBe('criar');
    expect(trello.estado.apagados).toEqual([trello.estado.cards[0].id]);
    expect(db.prepare('SELECT id FROM producoes WHERE id = ?').get(id)).toBeUndefined();
    // e a linha da produção da arte sai do Teable
    expect(teable.estado.pedidos).toContain(`DELETE /api/table/tblFalso_bseFalso_ARTE_producao/record/${registro}`);
    expect((await desfazer(r.corpo.pedido)).status).toBe(409);
  });

  it('desfazer o juntar: as artes que entraram saem (do PROMeiro e do checklist) e a reaberta volta para a Entregue; o aviso sai junto', async () => {
    const { db, pedir, desfazer, entregue, trello, aberta, caio } = await preparado();
    darPapel(db, 'edu@empresa.com', 'designer');
    const r = await pedir({ acao: 'juntar', producao: entregue, artes: ['selo'], classificacao: 'alteracao' });
    expect(r.corpo.producao?.etapa).toBe('entrada');
    const avisos = async () => ((await (await caio('/api/avisos')).json()) as { cards?: Record<string, unknown> }).cards ?? {};
    expect(Object.keys(await avisos())).toEqual([entregue]);
    // #362: a volta à saída põe o card em 2º
    trello.estado.listas.saidaSP = TRES_CARDS();
    const d = await desfazer(r.corpo.pedido);
    expect(d.status, JSON.stringify(d.corpo)).toBe(200);
    expect(d.corpo.producao?.etapa).toBe('entregue');
    expect((await aberta(entregue)).artesDoCard.map((a) => a.nome)).toEqual(['HOJE']);
    expect(trello.estado.itens.filter((i) => i.card === card(42)).map((i) => i.name)).toEqual(['HOJE']);
    expect(trello.pedidos.filter((p) => p.metodo === 'PUT' && p.caminho === `/cards/${card(42)}` && p.consulta.idList === 'saidaSP').map((p) => p.consulta)).toEqual([{ idList: 'saidaSP', pos: '1536' }]);
    expect(await avisos()).toEqual({});
    expect((await aberta(entregue)).eventos.filter((e) => e.tipo === 'pedido').map((e) => e.campo)).toEqual(['juntado', 'desfeito']);
  });

  it('a sugestão: as Produções parecidas da mesma praça e a claquete igual', async () => {
    const { db, edu } = await preparado();
    darPapel(db, 'edu@empresa.com', 'editor');
    const ler = async (q: string) => (await (await edu(`/api/producoes/pedido/sugestoes?${q}`)).json()) as { parecidas: Card[]; igual: { claquete: string } | null };
    const s = await ler('praca=SP&claquete=novela%20sinfonia%2020%2F12%20sp');
    expect(s.parecidas.map((c) => c.claquete)).toEqual(['Novela Sinfonia 20/12 SP']);
    expect(s.igual?.claquete).toBe('Novela Sinfonia 20/12 SP');
    const todas = await ler('praca=SP&claquete=novela');
    expect(todas.parecidas.map((c) => c.claquete)).toEqual(['Novela Sinfonia 20/12 SP', 'Novela Sinfonia 18/12 SP']);
    expect((await ler('praca=RJ&claquete=novela')).parecidas).toEqual([]);
    const rascunho = (await (await edu('/api/producoes/pedido')).json()) as { atracoes: { nome: string }[]; pracas: string[] };
    expect(rascunho.atracoes.map((a) => a.nome)).toContain('Novela das Nove');
    expect(rascunho.pracas).toContain('SP');
    // #282: os Filmes e os VTs depois das praças, com o nome deles
    expect(rascunho.pracas.slice(-2)).toEqual(['FILMES', 'VTS']);
    expect((rascunho as unknown as { nomes: Record<string, string> }).nomes).toEqual({ FILMES: 'Filmes', VTS: 'VTs' });
  });

  it('o prazo sugerido do rascunho (#293): pela exibição escrita na claquete e as artes; sem a exibição, nenhum', async () => {
    const { db, edu } = await preparado();
    darPapel(db, 'edu@empresa.com', 'editor');
    const em = new Date().toISOString();
    const inserir = db.prepare("INSERT INTO producoes (id, claquete, praca, etapa, artes, entrega_em, exibicao_em, criada_em, atualizada_em) VALUES (?, ?, 'SP', 'entregue', '[]', ?, ?, ?, ?)");
    // três entregues de SP há 10 dias, ao meio-dia de São Paulo, que foram ao ar 2 dias depois
    const dia = (n: number) => new Date(Date.now() - n * 86_400_000).toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
    for (const n of [1, 2, 3]) inserir.run(`antiga${n}`, `Antiga ${n}`, `${dia(10)}T15:00:00.000Z`, dia(8), em, em);
    const ler = async (q: string) => (await (await edu(`/api/producoes/pedido/sugestoes?${q}`)).json()) as { prazoSugerido?: string };
    // uma quarta-feira bem à frente: 2 dias antes é a segunda, às 18h de São Paulo
    expect((await ler('praca=SP&claquete=festa&exibe=2030-01-09&artes=1')).prazoSugerido).toBe('2030-01-07T21:00:00.000Z');
    expect((await ler('praca=SP&claquete=festa')).prazoSugerido).toBeUndefined();
  });

  it('#282: o pedido dos VTs ganha o "VT" na frente e fica na praça que a claquete diz; o dos Filmes nasce com a etiqueta Filmes que já existe', async () => {
    const { db, pedir, trello } = await preparado();
    darPapel(db, 'edu@empresa.com', 'editor');
    const vt = await pedir({ acao: 'criar', claquete: 'festa acionistas 3/12 sp', praca: 'VTS', artes: ['vinheta'], classificacao: 'nova' });
    expect(vt.status, JSON.stringify(vt.corpo)).toBe(201);
    expect(vt.corpo.producao).toMatchObject({ claquete: 'VT FESTA ACIONISTAS 3/12 SP', praca: 'SP' });
    expect(trello.estado.cards.at(-1)).toMatchObject({ nome: 'VT FESTA ACIONISTAS 3/12 SP', lista: 'entradaSP' });
    // nada de opção nova no campo Praça nem lista nova
    expect(trello.pedidos.some((p) => p.metodo === 'POST' && /customField\/[^/]+\/options|^\/lists$|^\/labels$/.test(p.caminho))).toBe(false);
    const filme = await pedir({ acao: 'criar', claquete: 'supercine 5/12 sp', praca: 'FILMES', artes: ['título'], classificacao: 'nova' });
    expect(filme.status, JSON.stringify(filme.corpo)).toBe(201);
    expect(filme.corpo.producao).toMatchObject({ claquete: 'SUPERCINE 5/12 SP', praca: 'SP', etiquetasDoTrello: ['FILMES'] });
    const post = trello.pedidos.filter((p) => p.metodo === 'POST' && p.caminho === '/cards').at(-1)!;
    expect(post.corpo.idLabels).toBe('lbFilmes');
    // a mesma claquete de novo nos Filmes: só se junta
    const igual = await pedir({ acao: 'criar', claquete: 'SUPERCINE 5/12 SP', praca: 'FILMES', artes: ['outra'], classificacao: 'nova' });
    expect(igual.status).toBe(409);
    expect(igual.corpo.erro).toMatch(/em Filmes/);
  });

  /* #289: o rascunho não se perde. Por pessoa, no servidor: o que a pessoa escreveu (a praça, o prazo, a claquete, a
     atração, a classificação, as artes) e os anexos já enviados; volta igual em qualquer tela, recarregada ou não, e
     some quando o card é criado (ou juntado) ou quando a pessoa descarta (com o desfazer). */
  const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0x0d, 0x49, 0x48, 0x44, 0x52]);
  const RASCUNHO = { praca: 'SP', prazo: '2026-12-05T18:00:00.000Z', claquete: 'NOVELA 05/12 CHROMA', claqueteAMao: true, atracao: 'Novela das Nove', classificacao: 'alteracao', artes: ['CHROMA 1', 'CHROMA 2'], aberto: true };
  type Lido = { rascunho: (typeof RASCUNHO & { anexos: { id: string; nome: string; caminho: string }[] }) | null };
  const lerRascunho = async (quem: (c: string, i?: RequestInit) => Promise<Response>) => ((await (await quem('/api/producoes/pedido')).json()) as Lido).rascunho;
  const guardar = (quem: (c: string, i?: RequestInit) => Promise<Response>, corpo: unknown) => quem('/api/producoes/pedido/rascunho', { method: 'PUT', body: JSON.stringify(corpo) });
  const anexarNoRascunho = (quem: (c: string, i?: RequestInit) => Promise<Response>, nome: string) =>
    quem('/api/producoes/pedido/anexo', { method: 'POST', body: new Uint8Array(PNG), headers: { 'content-type': 'application/octet-stream', 'x-arquivo': encodeURIComponent(nome) } });

  it('o rascunho (#289): guardado por pessoa, volta igual; o vazio não fica; outra pessoa não vê', async () => {
    const { db, edu, ana } = await preparado();
    darPapel(db, 'edu@empresa.com', 'editor');
    darPapel(db, 'ana@empresa.com', 'designer');
    expect(await lerRascunho(edu)).toBeNull();
    expect((await guardar(edu, { rascunho: RASCUNHO })).status).toBe(200);
    expect(await lerRascunho(edu)).toEqual({ ...RASCUNHO, anexos: [] });
    expect(await lerRascunho(ana)).toBeNull();
    // o que vem a mais ou estragado é limpo: a classificação que não existe vira a Nova, as artes repetidas saem
    await guardar(edu, { rascunho: { ...RASCUNHO, classificacao: 'outra', artes: ['a', 'A', 7], prazo: 'ontem', lixo: 1 } });
    expect(await lerRascunho(edu)).toEqual({ ...RASCUNHO, classificacao: 'nova', artes: ['A'], prazo: null, anexos: [] });
    // o rascunho sem nada escrito (só a praça e a classificação) não fica
    await guardar(edu, { rascunho: { praca: 'SP', classificacao: 'nova', claquete: '', artes: [], aberto: true } });
    expect(await lerRascunho(edu)).toBeNull();
    // o redator não pede arte
    darPapel(db, 'edu@empresa.com', 'redator');
    expect((await guardar(edu, { rascunho: RASCUNHO })).status).toBe(403);
  });

  it('os anexos do rascunho (#289): guardados já, voltam com ele; tirar tira; criar leva para a Produção (e o Trello) e o rascunho some', async () => {
    const { db, edu, pedir, trello, aberta } = await preparado();
    darPapel(db, 'edu@empresa.com', 'editor');
    await guardar(edu, { rascunho: RASCUNHO });
    const r1 = await anexarNoRascunho(edu, 'referencia.png');
    expect(r1.status).toBe(200);
    const a1 = ((await r1.json()) as { anexo: { id: string; nome: string; caminho: string } }).anexo;
    const a2 = ((await (await anexarNoRascunho(edu, 'outra.png')).json()) as { anexo: { id: string } }).anexo;
    expect((await lerRascunho(edu))?.anexos.map((a) => a.nome)).toEqual(['referencia.png', 'outra.png']);
    // o endereço abre o arquivo (a prévia do anexo no rascunho)
    expect((await edu(a1.caminho)).status).toBe(200);
    expect((await edu('/api/producoes/pedido/anexo/tirar', { method: 'POST', body: JSON.stringify({ anexo: a2.id }) })).status).toBe(200);
    expect((await lerRascunho(edu))?.anexos.map((a) => a.nome)).toEqual(['referencia.png']);
    // nada foi ao Trello antes de salvar
    expect(trello.pedidos.some((p) => p.caminho.endsWith('/attachments'))).toBe(false);
    const r = await pedir({ acao: 'criar', claquete: RASCUNHO.claquete, praca: 'SP', artes: RASCUNHO.artes, classificacao: 'alteracao', atracao: RASCUNHO.atracao, prazo: RASCUNHO.prazo });
    expect(r.status, JSON.stringify(r.corpo)).toBe(201);
    const novo = trello.estado.cards[0].id;
    expect(trello.pedidos.filter((p) => p.metodo === 'POST' && p.caminho === `/cards/${novo}/attachments`)).toHaveLength(1);
    const a = (await aberta(r.corpo.producao!.id)) as Aberta & { anexos?: { nome: string }[] };
    expect(a.anexos?.map((x) => x.nome)).toEqual(['referencia.png']);
    expect(a.eventos.some((e) => e.tipo === 'anexo-incluido' && e.campo === 'referencia.png')).toBe(true);
    expect(await lerRascunho(edu)).toBeNull();
  });

  it('juntar também leva os anexos do rascunho e apaga o rascunho', async () => {
    const { db, edu, pedir, novela, aberta } = await preparado();
    darPapel(db, 'edu@empresa.com', 'designer');
    await guardar(edu, { rascunho: { ...RASCUNHO, claquete: 'NOVELA', classificacao: 'nova', artes: ['VINHETA'] } });
    await anexarNoRascunho(edu, 'referencia.png');
    expect((await pedir({ acao: 'juntar', producao: novela, artes: ['VINHETA'], classificacao: 'nova', praca: 'SP' })).status).toBe(200);
    expect(((await aberta(novela)) as Aberta & { anexos?: { nome: string }[] }).anexos?.map((x) => x.nome)).toEqual(['referencia.png']);
    expect(await lerRascunho(edu)).toBeNull();
  });

  it('descartar o rascunho (#289): some, com os anexos; o desfazer devolve tudo, igual', async () => {
    const { db, edu } = await preparado();
    darPapel(db, 'edu@empresa.com', 'editor');
    await guardar(edu, { rascunho: RASCUNHO });
    await anexarNoRascunho(edu, 'referencia.png');
    const antes = await lerRascunho(edu);
    const d = await edu('/api/producoes/pedido/rascunho', { method: 'DELETE' });
    expect(d.status).toBe(200);
    const descartado = (await d.json()) as { rascunho: typeof RASCUNHO; anexos: string[] };
    expect(descartado.anexos).toHaveLength(1);
    expect(await lerRascunho(edu)).toBeNull();
    // o desfazer: o rascunho de volta, com os anexos
    await guardar(edu, { rascunho: descartado.rascunho, voltar: descartado.anexos });
    expect(await lerRascunho(edu)).toEqual(antes);
  });
});

