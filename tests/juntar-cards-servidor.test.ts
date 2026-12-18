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
import type { EntradaDasPendencias } from '../src/modelo/pendencias';

/* Juntar cards (#495, ADR 0015 item 8), pela API, com o Trello e o Teable de mentira: o card A (entregue, com as artes
   feitas) recebe o card B (com uma arte nova, da mesma chamada escrita de outro jeito). Juntar B em A deixa A com as
   artes dos dois, B arquivado no Trello e a Produção de B apagada; o desfazer volta tudo. */

const DIA = 86_400_000;
const ha = (n: number) => new Date(Date.now() - n * DIA).toISOString();
const card = (n: number) => `c0ffee${String(n).padStart(18, '0')}`;
const registro = (id: string, fields: Record<string, unknown>) => ({ id, fields });
const NOMES = { ARTE_producao: 'arte_producao_pg', exibicoes: 'exibicoes_pg', designers: 'designers_pg', atracoes: 'atracoes_pg' };
const ENV = { CADASTRO_ADMINS: 'chefe@empresa.com', ...TEABLE_FALSO, TEABLE_PG_URL: 'postgres://falso', TEABLE_PG_ESQUEMA: 'bseFalso', TRELLO_KEY: 'chave-falsa', TRELLO_TOKEN: 'token-falso-do-trello', TRELLO_LISTA_SP: 'entradaSP', TRELLO_SAIDA_SP: 'saidaSP', TRELLO_QUADRO: 'quadroFalso', TEABLE_ARTE_PRODUCAO: 'tblFalso_bseFalso_ARTE_producao' };

const linhas = () => [
  registro('recA', { card_ID: card(51), claquete: 'Novela Sinfonia 20/12 SP', designers: '["Ana Souza"]', entregue: true, artes: 'HOJE | AMANHÃ', data_entrada: ha(3), data_entrega: ha(1), __last_modified_time: ha(1) }),
  registro('recB', { card_ID: card(52), claquete: 'NOVELA SINFONIA 20-12 SP', status: '["PRODUZINDO"]', designers: '["Caio Prates"]', artes: 'CHROMA', data_entrada: ha(1), __last_modified_time: ha(1) }),
  registro('recC', { card_ID: card(53), claquete: 'Jornal da Noite 21/12 SP', designers: '[]', artes: 'VINHETA', data_entrada: ha(1), __last_modified_time: ha(1) }),
  registro('recRio', { card_ID: card(54), claquete: 'RIO Novela Sinfonia 20/12', praca: '["RJ"]', designers: '[]', artes: 'HOJE', data_entrada: ha(1), __last_modified_time: ha(1) }),
];
const designers = () => [
  registro('recDesignerAna', { designer: 'Ana Souza', email: 'ana@empresa.com', designer_ID: 'membroAna', status: 'ativo' }),
  registro('recDesignerCaio', { designer: 'Caio Prates', email: 'caio@empresa.com', designer_ID: 'membroCaio', status: 'ativo' }),
];
type Pedido = { metodo: string; caminho: string; consulta: Record<string, string> };
type Item = { id: string; name: string; state: 'complete' | 'incomplete'; card: string };

/** O Trello de mentira: o checklist de cada card, os arquivados, os comentários e os membros, lidos e mudados de verdade. */
function trelloFalso() {
  const pedidos: Pedido[] = [];
  let n = 0;
  const estado = {
    recusar: null as null | ((p: Pedido) => boolean),
    itens: [
      { id: `item${++n}`, name: 'HOJE', state: 'complete', card: card(51) },
      { id: `item${++n}`, name: 'AMANHÃ', state: 'complete', card: card(51) },
      { id: `item${++n}`, name: 'CHROMA', state: 'incomplete', card: card(52) },
    ] as Item[],
    arquivados: new Set<string>(),
    comentarios: [] as { id: string; card: string; texto: string }[],
    membros: [] as { card: string; membro: string }[],
    lista: {} as Record<string, string>,
  };
  const listaDe = new Map<string, string>([[`lista${card(51)}`, card(51)], [`lista${card(52)}`, card(52)]]);
  const buscar = async (endereco: string, init: RequestInit = {}) => {
    const url = new URL(endereco);
    const consulta = Object.fromEntries([...url.searchParams].filter(([k]) => k !== 'key' && k !== 'token'));
    const p = { metodo: init.method ?? 'GET', caminho: url.pathname.replace(/^\/1/, ''), consulta };
    pedidos.push(p);
    if (estado.recusar?.(p)) return new Response('recusado de mentira', { status: 400 });
    const doCard = /^\/cards\/([^/]+)\/checklists$/.exec(p.caminho);
    if (p.metodo === 'GET' && doCard) {
      const lista = [...listaDe].find(([, c]) => c === doCard[1])?.[0];
      return Response.json(lista ? [{ id: lista, name: 'ARTES PRODUZIDAS', checkItems: estado.itens.filter((i) => i.card === doCard[1]) }] : []);
    }
    const oCard = /^\/cards\/([^/]+)$/.exec(p.caminho);
    if (oCard && p.metodo === 'GET') return Response.json({ id: oCard[1], closed: estado.arquivados.has(oCard[1]), idBoard: 'quadroFalso', checklists: [], attachments: [] });
    if (oCard && p.metodo === 'PUT') {
      if (consulta.closed === 'true') estado.arquivados.add(oCard[1]);
      if (consulta.closed === 'false') estado.arquivados.delete(oCard[1]);
      if (consulta.idList) estado.lista[oCard[1]] = consulta.idList;
      return Response.json({ id: oCard[1] });
    }
    const comentar = /^\/cards\/([^/]+)\/actions\/comments$/.exec(p.caminho);
    if (comentar && p.metodo === 'POST') {
      const c = { id: `acao${++n}`, card: comentar[1], texto: consulta.text };
      estado.comentarios.push(c);
      return Response.json({ id: c.id });
    }
    const acao = /^\/actions\/([^/]+)$/.exec(p.caminho);
    if (acao && p.metodo === 'DELETE') estado.comentarios = estado.comentarios.filter((c) => c.id !== acao[1]);
    const membro = /^\/cards\/([^/]+)\/idMembers(?:\/([^/]+))?$/.exec(p.caminho);
    if (membro && p.metodo === 'POST') estado.membros.push({ card: membro[1], membro: consulta.value });
    if (membro && p.metodo === 'DELETE') estado.membros = estado.membros.filter((m) => !(m.card === membro[1] && m.membro === membro[2]));
    const apagar = /\/checklists\/[^/]+\/checkItems\/([^/]+)$/.exec(p.caminho);
    if (apagar && p.metodo === 'DELETE') estado.itens = estado.itens.filter((i) => i.id !== apagar[1]);
    const incluir = /^\/checklists\/([^/]+)\/checkItems$/.exec(p.caminho);
    if (p.metodo === 'POST' && incluir) {
      const item: Item = { id: `item${++n}`, name: consulta.name, state: consulta.checked === 'true' ? 'complete' : 'incomplete', card: listaDe.get(incluir[1]) ?? '' };
      estado.itens.push(item);
      return Response.json(item);
    }
    if (p.metodo === 'GET' && /^\/boards\/quadroFalso\/(lists|customFields|labels)$/.test(p.caminho)) return Response.json([]);
    if (p.metodo === 'GET' && /^\/lists\/[^/]+\/cards$/.test(p.caminho)) return Response.json([]);
    return Response.json({});
  };
  return { pedidos, estado, buscar };
}

let parar: (() => Promise<void>) | null = null;
afterEach(async () => {
  await parar?.();
  parar = null;
});

type Card = { id: string; claquete: string; praca: string; etapa: string };
type Evento = { tipo: string; campo?: string; antes: string | null; depois: string | null; origem?: string };
type Aberta = { eventos: Evento[]; artesDoCard: { nome: string; feita: boolean; designers?: string[] }[]; designers?: string[] };
type Banco = { prepare: (sql: string) => { run: (...a: unknown[]) => unknown; get: (...a: unknown[]) => unknown; all: (...a: unknown[]) => unknown[] } };

async function preparado() {
  const t = trelloFalso();
  const db = abrirBanco(':memory:') as Banco;
  const teable = teableFalso(NOMES, { registros: { ARTE_producao: linhas(), exibicoes: [], designers: designers(), atracoes: [] } });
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
  const daCard = (n: number) => (db.prepare('SELECT id FROM producoes WHERE card_id = ?').get(card(n)) as { id: string }).id;
  const juntar = async (producao: string, destino: string, quem = ana) => {
    const r = await quem('/api/producoes/juntar', { method: 'POST', body: JSON.stringify({ producao, destino }) });
    return { status: r.status, corpo: (await r.json()) as { feito?: boolean; erro?: string; destino?: Card } };
  };
  const desfazer = async (producao: string, quem = ana) => {
    const r = await quem('/api/producoes/juntar/desfazer', { method: 'POST', body: JSON.stringify({ producao }) });
    return { status: r.status, corpo: (await r.json()) as { feito?: boolean; erro?: string } };
  };
  const destinos = async (producao: string, busca = '') => (await (await ana(`/api/producoes/juntar?producao=${producao}${busca ? `&busca=${encodeURIComponent(busca)}` : ''}`)).json()) as { sugeridos: Card[]; outros: Card[] };
  const aberta = async (id: string) => (await (await ana(`/api/producoes/aberta?producao=${id}&sincronizar=0`)).json()) as Aberta;
  // as listas das Produções (a tela, o Hoje, as contagens) leem as não apagadas
  const naTela = async () => await (await ana('/api/producoes/por-praca')).text();
  const duplicadas = async () => ((await (await como('chefe@empresa.com')('/api/pendencias')).json()) as EntradaDasPendencias).itens.duplicadas.map((c) => c.cards.map((x) => x.producao).sort());
  return { db, ana, como, duplicadas, trello: t, juntar, desfazer, destinos, aberta, naTela, a: daCard(51), b: daCard(52), c: daCard(53), rio: daCard(54) };
}

describe('juntar cards (#495)', () => {
  it('o card A, com as artes feitas, recebe a arte nova do card B: B sai arquivado no Trello e apagado no PROMeiro; o desfazer volta tudo', async () => {
    const { juntar, desfazer, aberta, trello, a, b, db, naTela, duplicadas } = await preparado();
    // as duas são um caso das Duplicadas (a mesma claquete pela key)
    expect(await duplicadas()).toEqual([[a, b].sort()]);
    const antesDeA = await aberta(a);
    expect(antesDeA.artesDoCard.map((x) => [x.nome, x.feita])).toEqual([
      ['HOJE', true],
      ['AMANHÃ', true],
    ]);

    const r = await juntar(b, a);
    expect(r.status, JSON.stringify(r.corpo)).toBe(200);
    // A fica com as artes dos dois, com o estado de cada uma e quem fez; o nome e a claquete continuam os dele
    const depois = await aberta(a);
    expect(depois.artesDoCard.map((x) => [x.nome, x.feita])).toEqual([
      ['HOJE', true],
      ['AMANHÃ', true],
      ['CHROMA', false],
    ]);
    expect(r.corpo.destino).toMatchObject({ id: a, claquete: 'Novela Sinfonia 20/12 SP' });
    // a arte por fazer reabre o card entregue (a regra do Reabrir), com os designers dos dois
    const linhaDeA = db.prepare('SELECT etapa, designers FROM producoes WHERE id = ?').get(a) as { etapa: string; designers: string };
    expect(linhaDeA.etapa).toBe('entrada');
    expect(JSON.parse(linhaDeA.designers)).toEqual(['Ana Souza', 'Caio Prates']);
    // a linha do tempo das duas registra a junção
    expect(depois.eventos.some((e) => e.tipo === 'cards-juntados' && e.campo === 'recebeu')).toBe(true);
    const eventosDeB = db.prepare("SELECT tipo, campo FROM eventos WHERE producao_id = ? AND tipo = 'cards-juntados'").all(b);
    expect(eventosDeB).toEqual([{ tipo: 'cards-juntados', campo: 'saiu' }]);
    // B sai das listas: a Produção é apagada (não conta duas vezes)
    expect(await naTela()).not.toContain(b);
    expect(await duplicadas()).toEqual([]);
    expect(JSON.parse((db.prepare('SELECT apagada FROM producoes WHERE id = ?').get(b) as { apagada: string }).apagada)).toMatchObject({ juntada: { fica: a } });
    // no Trello: o checklist de A ganha o item, B ganha o comentário que aponta para A e é arquivado
    expect(trello.estado.itens.filter((i) => i.card === card(51)).map((i) => [i.name, i.state])).toEqual([
      ['HOJE', 'complete'],
      ['AMANHÃ', 'complete'],
      ['CHROMA', 'incomplete'],
    ]);
    expect(trello.estado.arquivados.has(card(52))).toBe(true);
    expect(trello.estado.comentarios).toEqual([{ id: expect.any(String), card: card(52), texto: expect.stringContaining(`https://trello.com/c/${card(51)}`) }]);
    expect(trello.estado.membros).toContainEqual({ card: card(51), membro: 'membroCaio' });
    expect(trello.estado.lista[card(51)]).toBe('entradaSP');
    // nada vai ao Teable
    expect(trello.pedidos.some((p) => p.metodo !== 'GET' && /teable|\/api\/table/.test(p.caminho))).toBe(false);

    // o desfazer devolve tudo
    const d = await desfazer(b);
    expect(d.status, JSON.stringify(d.corpo)).toBe(200);
    expect((await aberta(a)).artesDoCard.map((x) => [x.nome, x.feita])).toEqual([
      ['HOJE', true],
      ['AMANHÃ', true],
    ]);
    expect(db.prepare('SELECT etapa, designers, apagada FROM producoes WHERE id = ?').get(a)).toMatchObject({ etapa: 'entregue', designers: '["Ana Souza"]', apagada: null });
    expect((db.prepare('SELECT apagada FROM producoes WHERE id = ?').get(b) as { apagada: string | null }).apagada).toBeNull();
    expect(await naTela()).toContain(b);
    expect(await duplicadas()).toEqual([[a, b].sort()]);
    expect(db.prepare("SELECT COUNT(*) AS n FROM eventos WHERE tipo = 'cards-juntados'").get()).toEqual({ n: 0 });
    expect(trello.estado.itens.filter((i) => i.card === card(51)).map((i) => i.name)).toEqual(['HOJE', 'AMANHÃ']);
    expect(trello.estado.arquivados.has(card(52))).toBe(false);
    expect(trello.estado.comentarios).toEqual([]);
    expect(trello.estado.membros).toEqual([]);
    expect(trello.estado.lista[card(51)]).toBe('saidaSP');
  });

  it('os destinos: só a mesma praça, primeiro a mesma claquete pela key; a busca acha qualquer card da praça', async () => {
    const { destinos, a, b, c, rio } = await preparado();
    const r = await destinos(b);
    expect(r.sugeridos.map((x) => x.id)).toEqual([a]);
    expect(r.outros.map((x) => x.id)).toContain(c);
    expect([...r.sugeridos, ...r.outros].map((x) => x.id)).not.toContain(b);
    expect([...r.sugeridos, ...r.outros].map((x) => x.id)).not.toContain(rio);
    const achados = await destinos(b, 'jornal');
    expect([...achados.sugeridos, ...achados.outros].map((x) => x.id)).toEqual([c]);
  });

  it('recusa: outra praça, o mesmo card e quem não atribui arte na praça; o Trello que recusa não muda nada', async () => {
    const { juntar, como, db, trello, a, b, rio, aberta } = await preparado();
    expect((await juntar(b, rio)).status).toBe(400);
    expect((await juntar(b, b)).status).toBe(400);
    darPapel(db, 'edu@empresa.com', 'editor');
    expect((await juntar(b, a, como('edu@empresa.com'))).status).toBe(403);
    trello.estado.recusar = (p) => p.metodo === 'PUT' && p.consulta.closed === 'true';
    const r = await juntar(b, a);
    expect(r.status).toBe(502);
    expect((await aberta(a)).artesDoCard.map((x) => x.nome)).toEqual(['HOJE', 'AMANHÃ']);
    expect((db.prepare('SELECT apagada FROM producoes WHERE id = ?').get(b) as { apagada: string | null }).apagada).toBeNull();
    expect(trello.estado.itens.filter((i) => i.card === card(51)).map((i) => i.name)).toEqual(['HOJE', 'AMANHÃ']);
    expect(trello.estado.comentarios).toEqual([]);
  });
});
