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
// @ts-expect-error módulo JS sem tipos
import { criarPrioridade } from '../servidor/prioridade.mjs';
// @ts-expect-error módulo JS sem tipos
import { criarProducoes } from '../servidor/producoes.mjs';
import { darPapel } from './fixtures/papeis';

/* A prioridade à mão (#247): o clique direito no título põe ou tira a prioridade. Pela API, com o Trello e o Teable de
   mentira: quem pode (a permissão de atribuir arte e mudar a prioridade), o PROMeiro grava primeiro (o card da tela, a
   linha do tempo) e o campo Prioridade do card no Trello recebe a ALTA ou vazio; o Trello que recusa não desfaz nada. */

const DIA = 86_400_000;
const ha = (n: number) => new Date(Date.now() - n * DIA).toISOString();
const card = (n: number) => `c0ffee${String(n).padStart(18, '0')}`;
const registro = (id: string, fields: Record<string, unknown>) => ({ id, fields });
const NOMES = { ARTE_producao: 'arte_producao_pg', exibicoes: 'exibicoes_pg', designers: 'designers_pg' };
const ENV = { CADASTRO_ADMINS: 'chefe@empresa.com', ...TEABLE_FALSO, TEABLE_PG_URL: 'postgres://falso', TEABLE_PG_ESQUEMA: 'bseFalso', TRELLO_KEY: 'chave-falsa', TRELLO_TOKEN: 'token-falso-do-trello', TRELLO_LISTA_SP: 'entradaSP', TRELLO_SAIDA_SP: 'saidaSP', TRELLO_QUADRO: 'quadroFalso', TRELLO_CAMPO_PRIORIDADE: 'campoPrio', TRELLO_PRIORIDADE_ALTA: 'opcaoAlta' };

const linhas = () => [
  registro('recPr1', { card_ID: card(41), claquete: 'Novela Sinfonia 20/12 SP', status: '["PRODUZINDO"]', designers: '["Ana Souza"]', artes: 'HOJE | AMANHÃ', prioridade: 'MÉDIA', data_entrada: ha(2), __last_modified_time: ha(2) }),
  registro('recPr2', { card_ID: card(42), claquete: 'Cozinha de Vó 20/12 SP', status: null, designers: null, artes: 'VINHETA', prioridade: 'ALTA', data_entrada: ha(1), __last_modified_time: ha(1) }),
];
const designers = () => [registro('recDesignerAna', { designer: 'Ana Souza', email: 'ana@empresa.com', designer_ID: 'membroAna', status: 'ativo' })];

type Pedido = { metodo: string; caminho: string; corpo: unknown };
function trelloFalso() {
  const pedidos: Pedido[] = [];
  const estado = { recusar: false };
  const buscar = async (endereco: string, init: RequestInit = {}) => {
    const url = new URL(endereco);
    const p = { metodo: init.method ?? 'GET', caminho: url.pathname.replace(/^\/1/, ''), corpo: init.body ? JSON.parse(String(init.body)) : null };
    pedidos.push(p);
    if (estado.recusar && p.metodo !== 'GET') return new Response('recusado de mentira', { status: 400 });
    if (p.metodo === 'GET' && /^\/boards\/quadroFalso\/(lists|customFields|labels)$/.test(p.caminho)) return Response.json([]);
    return Response.json({});
  };
  return { pedidos, estado, buscar };
}

let parar: (() => Promise<void>) | null = null;
afterEach(async () => {
  await parar?.();
  parar = null;
});

type Card = { id: string; claquete: string; alta: boolean };
type Evento = { tipo: string; campo?: string; antes: string | null; depois: string | null; origem?: string; quem: string | null };

async function preparado() {
  const t = trelloFalso();
  const db = abrirBanco(':memory:');
  const teable = teableFalso(NOMES, { registros: { ARTE_producao: linhas(), exibicoes: [], designers: designers() } });
  const app = criarApp({ db, env: ENV, buscarNoTeable: teable, abrirPg: teable.abrirPg, cadastros: (env: Record<string, string>) => criarCadastros(env, { buscar: teable }), trello: (env: unknown, deps: Record<string, unknown>) => criarTrello(env, { ...deps, buscar: t.buscar }) });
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
  const cards = async () => ((await (await ana('/api/producoes/por-praca')).json()) as { blocos: { colunas: Record<string, Card[]> }[] }).blocos.flatMap((b) => Object.values(b.colunas).flat());
  const daClaquete = async (inicio: string) => (await cards()).find((c) => c.claquete.startsWith(inicio))!;
  const mudar = (corpo: Record<string, unknown>) => ana('/api/prioridade', { method: 'POST', body: JSON.stringify(corpo) });
  const eventos = async (id: string) => ((await (await ana(`/api/producoes/aberta?producao=${id}`)).json()) as { eventos: Evento[] }).eventos.filter((e) => e.origem === 'PROMeiro');
  const escritas = () => t.pedidos.filter((p) => p.metodo !== 'GET');
  return { db, ana, trello: t, daClaquete, mudar, eventos, escritas };
}

describe('a prioridade à mão pela API (#247)', () => {
  it('a MÉDIA da produção da arte é "sem prioridade"; a ALTA é com', async () => {
    const { daClaquete } = await preparado();
    expect((await daClaquete('Novela')).alta).toBe(false);
    expect((await daClaquete('Cozinha')).alta).toBe(true);
  });

  it('pôr a prioridade: o card da tela muda, a linha do tempo ganha o "prioridade alta" e o Trello recebe a ALTA no campo que o card já tem', async () => {
    const { daClaquete, mudar, eventos, escritas } = await preparado();
    const novela = (await daClaquete('Novela')).id;
    const r = await mudar({ producoes: [novela], com: true });
    expect(r.status).toBe(200);
    expect(await r.json()).toMatchObject({ alta: true, feito: { producoes: [novela], trello: ['prioridade-alta'] } });
    expect((await daClaquete('Novela')).alta).toBe(true);
    expect((await eventos(novela)).map((e) => [e.campo, e.antes, e.depois, e.quem])).toEqual([['prioridade', null, 'ALTA', 'Ana Souza']]);
    expect(escritas()).toEqual([{ metodo: 'PUT', caminho: `/cards/${card(41)}/customField/campoPrio/item`, corpo: { idValue: 'opcaoAlta' } }]);
  });

  it('tirar a prioridade: o campo do card fica vazio; e o desfazer (pôr de novo) volta', async () => {
    const { daClaquete, mudar, eventos, escritas } = await preparado();
    const cozinha = (await daClaquete('Cozinha')).id;
    expect((await mudar({ producoes: [cozinha], com: false })).status).toBe(200);
    expect((await daClaquete('Cozinha')).alta).toBe(false);
    expect(escritas().at(-1)).toEqual({ metodo: 'PUT', caminho: `/cards/${card(42)}/customField/campoPrio/item`, corpo: { idValue: '', value: '' } });
    expect((await mudar({ producoes: [cozinha], com: true })).status).toBe(200);
    expect((await daClaquete('Cozinha')).alta).toBe(true);
    expect((await eventos(cozinha)).map((e) => [e.antes, e.depois])).toEqual([['ALTA', null], [null, 'ALTA']]);
  });

  it('o mesmo que já vale não muda nada nem vai ao Trello', async () => {
    const { daClaquete, mudar, escritas } = await preparado();
    const cozinha = (await daClaquete('Cozinha')).id;
    const r = await mudar({ producoes: [cozinha], com: true });
    expect(await r.json()).toMatchObject({ alta: true, feito: { producoes: [], trello: [] } });
    expect(escritas()).toEqual([]);
  });

  it('o Trello que recusa não desfaz: a prioridade fica no PROMeiro e vem o aviso', async () => {
    const { daClaquete, mudar, trello } = await preparado();
    trello.estado.recusar = true;
    const novela = (await daClaquete('Novela')).id;
    const r = await mudar({ producoes: [novela], com: true });
    expect(r.status).toBe(200);
    expect(((await r.json()) as { aviso: string }).aviso).toMatch(/só no PROMeiro/);
    expect((await daClaquete('Novela')).alta).toBe(true);
  });

  it('quem não tem a permissão de atribuir arte e mudar a prioridade é recusado, e nada muda', async () => {
    const { db, daClaquete, mudar, escritas } = await preparado();
    darPapel(db, 'ana@empresa.com', 'editor');
    const novela = (await daClaquete('Novela')).id;
    const r = await mudar({ producoes: [novela], com: true });
    expect(r.status).toBe(403);
    expect((await daClaquete('Novela')).alta).toBe(false);
    expect(escritas()).toEqual([]);
  });

  it('o pedido sem o com/sem ou sem a claquete é recusado', async () => {
    const { daClaquete, mudar } = await preparado();
    const novela = (await daClaquete('Novela')).id;
    expect((await mudar({ producoes: [novela] })).status).toBe(400);
    expect((await mudar({ com: true })).status).toBe(400);
    expect((await mudar({ producoes: ['nao-existe'], com: true })).status).toBe(404);
  });
});

describe('a prioridade à mão nos Roteiros (#247)', () => {
  const ctx = (naLista: string[], pracas: Record<string, boolean> = {}) => ({
    trello: { listaDePrioridade: async (chaves: string[]) => new Set(chaves.filter((c) => naLista.includes(c))) },
    email: 'ana@empresa.com',
    nome: 'Ana Souza',
    pode: (praca: string | null) => pracas[praca ?? ''] ?? true,
    roteiroDe: (id: string) => (id === 'r1' ? { claquete: 'Encontro 30/11 (H)', praca: 'SP' } : id === 'r2' ? { claquete: 'Terra 30/11-2 (H)', praca: 'SP' } : null),
  });
  const montar = () => {
    const db = abrirBanco(':memory:');
    return criarPrioridade({ db, producoes: criarProducoes(db) });
  };
  const itens = [{ id: 'r1', claquete: 'Encontro 30/11 (H)' }, { id: 'r2', claquete: 'Terra 30/11-2 (H)' }];

  it('o andamento leva o ajuste: o da fila que entra à mão ganha o andamento vazio, o que sai à mão perde a prioridade', async () => {
    const p = montar();
    const lido = { r2: { status: [], designers: [], entregue: false, entrega: null, prioridade: true } };
    // nenhum ajuste: vale a lista
    expect(p.noAndamento(lido, itens)).toEqual(lido);
    const chaveR2 = 'TERRA 30 11 2 H';
    expect((await p.mudar({ roteiro: 'r1', com: true }, ctx([chaveR2]))).status).toBe(200);
    expect((await p.mudar({ roteiro: 'r2', com: false }, ctx([chaveR2]))).status).toBe(200);
    const depois = p.noAndamento(lido, itens);
    expect(depois.r1).toEqual({ status: [], designers: [], entregue: false, entrega: null, prioridade: true });
    expect(depois.r2).toBeUndefined();
    // o lido (guardado por 30 s) não mudou
    expect(lido.r2.prioridade).toBe(true);
  });

  it('a lista seguinte que muda a claquete vale mais que o ajuste', async () => {
    const p = montar();
    await p.mudar({ roteiro: 'r1', com: true }, ctx([]));
    // a lista seguinte traz a r1 e depois a tira: vale a lista
    const naLista = { r1: { status: [], designers: [], entregue: false, entrega: null, prioridade: true } };
    expect(p.noAndamento(naLista, itens).r1?.prioridade).toBe(true);
    await p.mudar({ roteiro: 'r1', com: false }, ctx(['ENCONTRO 30 11 H']));
    expect(p.noAndamento({}, itens).r1).toBeUndefined();
    expect(p.noAndamento(naLista, itens).r1).toBeUndefined();
  });

  it('a praça sem a permissão recusa; o Roteiro que não existe, 404', async () => {
    const p = montar();
    expect((await p.mudar({ roteiro: 'r1', com: true }, ctx([], { SP: false }))).status).toBe(403);
    expect((await p.mudar({ roteiro: 'nada', com: true }, ctx([]))).status).toBe(404);
  });
});
