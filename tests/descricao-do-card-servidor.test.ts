// @vitest-environment node
import { createServer } from 'node:http';
import { afterEach, describe, expect, it } from 'vitest';
// @ts-expect-error módulo JS sem tipos
import { abrirBanco, criarApp } from '../servidor/app.mjs';
// @ts-expect-error módulo JS sem tipos
import { TEABLE_FALSO, teableFalso } from './fixtures/teable-falso.mjs';
// @ts-expect-error módulo JS sem tipos
import { criarTrello } from '../servidor/trello.mjs';
import { darPapel } from './fixtures/papeis';

/* A Descrição do card (#253): só no PROMeiro, em markdown. Escreve quem mexe na Produção (`producoes`) e quem edita as
   chamadas (`editar`); o servidor confere. A mudança entra na linha do tempo ("editou a descrição") e nada vai ao
   Trello (o Trello de mentira guarda os pedidos). Nomes, cards e textos inventados. */

const DIA = 86_400_000;
const ha = (n: number) => new Date(Date.now() - n * DIA).toISOString();
const card = (n: number) => `c0ffee${String(n).padStart(18, '0')}`;
const registro = (id: string, fields: Record<string, unknown>) => ({ id, fields });
const NOMES = { ARTE_producao: 'arte_producao_pg', exibicoes: 'exibicoes_pg', designers: 'designers_pg' };
const ENV = { CADASTRO_ADMINS: 'chefe@empresa.com', ...TEABLE_FALSO, TEABLE_PG_URL: 'postgres://falso', TEABLE_PG_ESQUEMA: 'bseFalso', TRELLO_KEY: 'chave-falsa', TRELLO_TOKEN: 'token-falso-do-trello', TRELLO_LISTA_SP: 'entradaSP', TRELLO_SAIDA_SP: 'saidaSP', TRELLO_QUADRO: 'quadroFalso' };
const TEXTO = 'Atenção ao **logo novo**:\n\n- usar a versão _clara_\n- ver o [guia](https://exemplo.com/guia)\n\nO código é `A12`.';

let parar: (() => Promise<void>) | null = null;
afterEach(async () => {
  await parar?.();
  parar = null;
});

type Evento = { tipo: string; campo?: string; antes: string | null; depois: string | null; quem: string | null };
type Aberta = { descricao: string; eventos: Evento[] };

async function preparado() {
  const pedidosAoTrello: string[] = [];
  const db = abrirBanco(':memory:');
  const teable = teableFalso(NOMES, {
    registros: {
      ARTE_producao: [registro('recDe1', { card_ID: card(41), claquete: 'Novela Sinfonia 20/12 SP', status: '["PRODUZINDO"]', designers: '["Ana Souza"]', artes: 'HOJE', data_entrada: ha(2), __last_modified_time: ha(2) })],
      exibicoes: [],
      designers: [registro('recDesignerAna', { designer: 'Ana Souza', email: 'ana@empresa.com', designer_ID: 'membroAna', status: 'ativo' })],
    },
  });
  const buscar = async (endereco: string, init: RequestInit = {}) => {
    pedidosAoTrello.push(`${init.method ?? 'GET'} ${new URL(endereco).pathname}`);
    return Response.json([]);
  };
  const app = criarApp({ db, env: ENV, buscarNoTeable: teable, abrirPg: teable.abrirPg, trello: (env: unknown, deps: Record<string, unknown>) => criarTrello(env, { ...deps, buscar }) });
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
  const blocos = (await (await ana('/api/producoes/por-praca')).json()) as { blocos: { colunas: Record<string, { id: string }[]> }[] };
  const novela = blocos.blocos.flatMap((b) => Object.values(b.colunas).flat())[0].id;
  const escrever = (texto: unknown, quem = ana) => quem('/api/producoes/descricao', { method: 'POST', body: JSON.stringify({ producao: novela, descricao: texto }) });
  const aberta = async () => (await (await ana(`/api/producoes/aberta?producao=${novela}`)).json()) as Aberta;
  return { db, como, escrever, aberta, pedidosAoTrello };
}

const escritas = (pedidos: string[]) => pedidos.filter((p) => !p.startsWith('GET'));

describe('a Descrição do card (#253)', () => {
  it('quem mexe na Produção escreve em markdown: guarda, entra na linha do tempo e nada vai ao Trello', async () => {
    const { db, escrever, aberta, pedidosAoTrello } = await preparado();
    darPapel(db, 'ana@empresa.com', 'designer');
    expect((await aberta()).descricao).toBe('');
    const antes = escritas(pedidosAoTrello).length;
    const r = await escrever(`  ${TEXTO}  `);
    expect(r.status).toBe(200);
    const corpo = await r.json();
    expect(corpo.aberta.descricao).toBe(TEXTO);
    expect(corpo.antes).toBe('');
    const evento = (await aberta()).eventos.find((e) => e.campo === 'descricao');
    expect(evento).toMatchObject({ tipo: 'campo', campo: 'descricao', quem: 'Ana Souza' });
    // o mesmo texto de novo não grava nada
    expect((await (await escrever(TEXTO)).json()).feito.eventos).toEqual([]);
    // o desfazer é escrever o de antes ('' tira)
    expect((await (await escrever('')).json()).aberta.descricao).toBe('');
    expect(escritas(pedidosAoTrello).length).toBe(antes);
  });

  it('o editor (a permissão editar) também escreve; quem não tem nenhuma das duas, 403', async () => {
    const { db, como, escrever, aberta } = await preparado();
    darPapel(db, 'edu@empresa.com', 'editor');
    darPapel(db, 'visita@empresa.com', 'convidado');
    expect((await escrever('Do editor: *corte* no fim.', como('edu@empresa.com'))).status).toBe(200);
    expect((await aberta()).descricao).toBe('Do editor: *corte* no fim.');
    const recusa = await escrever('Não pode.', como('visita@empresa.com'));
    expect(recusa.status).toBe(403);
    expect((await aberta()).descricao).toBe('Do editor: *corte* no fim.');
  });

  it('o texto torto ou longo demais volta 400; a Produção que não existe, 404', async () => {
    const { db, como, escrever } = await preparado();
    darPapel(db, 'ana@empresa.com', 'designer');
    expect((await escrever(42)).status).toBe(400);
    expect((await escrever('x'.repeat(20_001))).status).toBe(400);
    const r = await como('ana@empresa.com')('/api/producoes/descricao', { method: 'POST', body: JSON.stringify({ producao: 'nao-existe', descricao: 'oi' }) });
    expect(r.status).toBe(404);
  });
});
