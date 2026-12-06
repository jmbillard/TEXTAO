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

/* #441, item 7: a demora em "lendo artes" ao abrir o card. A leitura do card aberto (`/api/producoes/aberta`) esperava a
   leitura do checklist no Trello (o card, e às vezes as ações dele) antes de responder: no Trello lento, o card ficava
   esse tempo sem as artes. Com `sincronizar=0`, ela responde na hora com o que o PROMeiro já sabe, sem pedir nada ao
   Trello; a leitura de sempre (sem o parâmetro) continua trazendo o checklist. O Trello e o Teable são de mentira. */

const DIA = 86_400_000;
const ha = (n: number) => new Date(Date.now() - n * DIA).toISOString();
const CARD = 'c0ffee000000000000000441';
const CHEFE = 'chefe@empresa.com';
const NOMES = { ARTE_producao: 'arte_producao_pg', designers: 'designers_pg', atracoes: 'atracoes_pg' };
const ENV = { TRELLO_AVISO: '0', CADASTRO_ADMINS: CHEFE, ...TEABLE_FALSO, TEABLE_PG_URL: 'postgres://falso', TEABLE_PG_ESQUEMA: 'bseFalso', TRELLO_KEY: 'chave-falsa', TRELLO_TOKEN: 'token-falso-do-trello', TRELLO_LISTA_RJ: 'entradaRJ', TRELLO_SAIDA_RJ: 'saidaRJ', TRELLO_QUADRO: 'quadroFalso' };

let parar: (() => Promise<void>) | null = null;
afterEach(async () => {
  await parar?.();
  parar = null;
});

async function preparado() {
  const linha = { id: 'recCard441', fields: { card_ID: CARD, claquete: 'FESTA FICTICIA 02/12 RJ', status: '[]', designers: null, arquivado: false, entregue: false, artes: 'TITULO | SABADO', artes_quantidade: 2, data_entrada: ha(1), __last_modified_time: ha(1) } };
  const designers = [{ id: 'recChefe', fields: { designer: 'Chefe Designer', email: CHEFE, status: 'ativo', designer_ID: 'membroChefe' } }];
  const producaoDaArte: (typeof linha)[] = [linha];
  const teable = teableFalso(NOMES, { registros: { ARTE_producao: producaoDaArte, designers, atracoes: [] } });
  // o Trello de mentira: o item da primeira arte foi corrigido lá ("TITULO DO FILME")
  const pedidos: string[] = [];
  const buscar = async (endereco: string, init: RequestInit = {}) => {
    const url = new URL(endereco);
    if (url.origin === new URL(TEABLE_FALSO.TEABLE_URL).origin) return teable(endereco, init);
    const c = url.pathname.replace(/^\/1/, '');
    pedidos.push(`${init.method ?? 'GET'} ${c}`);
    const lista = [{ id: 'lista1', name: 'ARTES PRODUZIDAS', checkItems: [{ id: 'item1', name: 'TITULO DO FILME', state: 'incomplete' }, { id: 'item2', name: 'SABADO', state: 'incomplete' }] }];
    if (/^\/cards\/[0-9a-f]{24}$/.test(c)) return Response.json({ id: CARD, closed: false, idBoard: 'quadroFalso', checklists: lista, attachments: [] });
    return Response.json((init.method ?? 'GET') === 'GET' ? [] : {});
  };
  const db = abrirBanco(':memory:');
  const app = criarApp({ db, env: ENV, esperaDoAviso: 0, buscarNoTeable: teable, abrirPg: teable.abrirPg, cadastros: (env: Record<string, string>) => criarCadastros(env, { buscar: teable }), trello: (env: unknown, deps: Record<string, unknown>) => criarTrello(env, { ...deps, buscar }) });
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
  const chefe = (caminho: string, init: RequestInit = {}) => fetch(base + caminho, { ...init, headers: { 'cf-access-authenticated-user-email': CHEFE, 'content-type': 'application/json', ...init.headers } });
  // a carga da subida já trouxe a Produção (o PROMeiro estava vazio)
  const producao = String(db.prepare('SELECT id FROM producoes').get().id);
  pedidos.length = 0;
  return { chefe, producao, pedidos };
}

type Aberta = { artesDoCard: { nome: string }[]; card?: { id: string } };

describe('o card aberto sem esperar o Trello (#441)', () => {
  it('com sincronizar=0, responde com o que o PROMeiro sabe, sem pedir nada ao Trello', async () => {
    const { chefe, producao, pedidos } = await preparado();
    const r = await chefe(`/api/producoes/aberta?producao=${producao}&sincronizar=0`);
    expect(r.status).toBe(200);
    const a = (await r.json()) as Aberta;
    expect(a.card?.id).toBe(producao);
    expect(a.artesDoCard.map((x) => x.nome)).toEqual(['TITULO', 'SABADO']);
    expect(pedidos).toEqual([]);
  });

  it('a leitura de sempre continua trazendo o checklist do Trello', async () => {
    const { chefe, producao, pedidos } = await preparado();
    const a = (await (await chefe(`/api/producoes/aberta?producao=${producao}`)).json()) as Aberta;
    expect(pedidos.some((p) => p.startsWith(`GET /cards/${CARD}`))).toBe(true);
    expect(a.artesDoCard.map((x) => x.nome)).toEqual(['TITULO DO FILME', 'SABADO']);
    // depois dela, a rápida já tem o nome do Trello (o PROMeiro guardou)
    const rapida = (await (await chefe(`/api/producoes/aberta?producao=${producao}&sincronizar=0`)).json()) as Aberta;
    expect(rapida.artesDoCard.map((x) => x.nome)).toEqual(['TITULO DO FILME', 'SABADO']);
  });
});

describe('a lista das artes leve (#499)', () => {
  it('com so=artes, só as artes do card (e o que fica em volta delas no card), do banco, iguais às da leitura rápida', async () => {
    const { chefe, producao, pedidos } = await preparado();
    const r = await chefe(`/api/producoes/aberta?producao=${producao}&so=artes`);
    expect(r.status).toBe(200);
    const leve = (await r.json()) as Record<string, unknown>;
    expect(Object.keys(leve).sort()).toEqual(['artesDoCard', 'artesEmDuvida', 'descricao', 'roteiro', 'voce']);
    const rapida = (await (await chefe(`/api/producoes/aberta?producao=${producao}&sincronizar=0`)).json()) as Record<string, unknown>;
    for (const k of Object.keys(leve)) expect(leve[k], k).toEqual(rapida[k]);
    expect(pedidos).toEqual([]);
    expect((await chefe('/api/producoes/aberta?producao=nao-existe&so=artes')).status).toBe(404);
  });
});
