// @vitest-environment node
import { createServer } from 'node:http';
import WebSocket from 'ws';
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

/* O "ver como" no app inteiro (#404): o pedido com o cabeçalho do papel visto vale em todas as rotas (não só no Hoje),
   com as permissões que o Administrador tem e o papel visto também tem; as ações ficam com o nome dele. Só o
   Administrador pede, também pelo tempo real (o WebSocket leva o papel na URL). Trello e Teable de mentira; claquetes e
   pessoas inventadas. */

const DIA = 86_400_000;
const ha = (n: number) => new Date(Date.now() - n * DIA).toISOString();
const dm = (n: number) => new Date(Date.now() + n * DIA).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit' });
const card = (n: number) => `c0ffee${String(n).padStart(18, '0')}`;
const registro = (id: string, fields: Record<string, unknown>) => ({ id, fields });
const NOMES = { ARTE_producao: 'arte_producao_pg', exibicoes: 'exibicoes_pg', designers: 'designers_pg', atracoes: 'atracoes_pg' };
const CHEFE = 'chefe@empresa.com';
const DORA = 'dora@empresa.com';
const EDU = 'edu@empresa.com';
const ENV = { CADASTRO_ADMINS: CHEFE, ...TEABLE_FALSO, TEABLE_PG_URL: 'postgres://falso', TEABLE_PG_ESQUEMA: 'bseFalso', TRELLO_KEY: 'chave-falsa', TRELLO_TOKEN: 'token-falso-do-trello', TRELLO_LISTA_SP: 'entradaSP', TRELLO_SAIDA_SP: 'saidaSP', TRELLO_QUADRO: 'quadroFalso' };

let parar: (() => Promise<void>) | null = null;
afterEach(async () => {
  await parar?.();
  parar = null;
});

async function preparado() {
  const db = abrirBanco(':memory:');
  const teable = teableFalso(NOMES, {
    registros: {
      ARTE_producao: [registro('recHoje', { card_ID: card(1), claquete: `Novela Sinfonia ${dm(0)} SP`, artes: 'HOJE', data_entrada: ha(2), __last_modified_time: ha(2) })],
      exibicoes: [],
      designers: [],
      atracoes: [],
    },
  });
  const buscar = async () => Response.json([]);
  const app = criarApp({ db, env: ENV, buscarNoTeable: teable, abrirPg: teable.abrirPg, cadastros: (env: Record<string, string>) => criarCadastros(env, { buscar: teable }), trello: (env: unknown, deps: Record<string, unknown>) => criarTrello(env, { ...deps, buscar }) });
  const servidor = createServer(app);
  servidor.on('upgrade', app.upgrade);
  await new Promise<void>((ok) => servidor.listen(0, ok));
  parar = async () => {
    await app.fechar();
    await new Promise<void>((ok) => servidor.close(() => ok()));
  };
  await app.tabelasProntas;
  await app.releituraPronta;
  await app.pessoasProntas;
  const base = `http://localhost:${(servidor.address() as { port: number }).port}`;
  const como = (email: string, verComo?: string) => (caminho: string, init: RequestInit = {}) => fetch(base + caminho, { ...init, headers: { 'cf-access-authenticated-user-email': email, 'content-type': 'application/json', ...(verComo ? { 'x-ver-como': verComo } : {}), ...init.headers } });
  for (const e of [CHEFE, DORA, EDU]) await como(e)('/api/eu');
  // a Dora é Designer de verdade (todas as praças); o Edu, Editor
  darPapel(db, DORA, 'designer');
  darPapel(db, EDU, 'editor');
  const producao = (db.prepare('SELECT id FROM producoes LIMIT 1').get() as { id: string }).id;
  /** Abre o tempo real e diz se o servidor aceitou (o status da recusa, ou 101). */
  const tempoReal = (email: string, query: string) =>
    new Promise<number>((ok) => {
      const ws = new WebSocket(`${base.replace('http', 'ws')}/api/eventos${query}`, { headers: { 'cf-access-authenticated-user-email': email, origin: base } });
      ws.on('open', () => {
        ws.close();
        ok(101);
      });
      ws.on('unexpected-response', (_req, r) => ok(r.statusCode ?? 0));
      ws.on('error', () => ok(0));
    });
  return { db, como, producao, tempoReal };
}

describe('o "ver como" vale no app inteiro (#404)', () => {
  it('em cada rota, o Administrador vendo como Designer recebe a mesma resposta que a Designer de verdade', async () => {
    const { como } = await preparado();
    for (const rota of ['/api/configuracao/papeis', '/api/duplicadas', '/api/configuracao', '/api/campanhas', '/api/producoes/campanhas']) {
      const [visto, deVerdade] = await Promise.all([como(CHEFE, 'designer')(rota), como(DORA)(rota)]);
      expect([rota, visto.status]).toEqual([rota, deVerdade.status]);
    }
    // e como Editor, o mesmo que o Editor
    for (const rota of ['/api/configuracao/papeis', '/api/duplicadas']) expect((await como(CHEFE, 'editor')(rota)).status).toBe((await como(EDU)(rota)).status);
  });

  it('o servidor recusa o que o papel visto não pode: vendo como Designer, o Administrador não apaga o comentário dos outros', async () => {
    const { como, producao } = await preparado();
    const escrito = await como(DORA)(`/api/producoes/${producao}/conversa`, { method: 'POST', body: JSON.stringify({ texto: 'a arte vai hoje' }) });
    const { comentario } = (await escrito.json()) as { comentario: { id: string } };
    const conversa = (await (await como(CHEFE, 'designer')(`/api/producoes/${producao}/conversa`)).json()) as { admin: boolean };
    expect(conversa.admin).toBe(false);
    expect((await como(CHEFE, 'designer')(`/api/producoes/${producao}/conversa/${comentario.id}/apagar`, { method: 'POST' })).status).toBe(403);
    // sem o "ver como", o Administrador apaga
    expect((await como(CHEFE)(`/api/producoes/${producao}/conversa/${comentario.id}/apagar`, { method: 'POST' })).status).toBe(200);
  });

  it('as ações feitas no "ver como" ficam com o nome do Administrador', async () => {
    const { como, producao } = await preparado();
    const r = await como(CHEFE, 'designer')(`/api/producoes/${producao}/conversa`, { method: 'POST', body: JSON.stringify({ texto: 'revisado' }) });
    expect(r.status).toBe(201);
    const { comentario } = (await r.json()) as { comentario: { autor: { email: string } } };
    expect(comentario.autor.email).toBe(CHEFE);
  });

  it('quem não é Administrador não usa o papel visto, em nenhuma rota nem no tempo real', async () => {
    const { como, tempoReal } = await preparado();
    for (const rota of ['/api/producoes/campanhas', '/api/campanhas', '/api/inicio']) expect((await como(DORA, 'redator')(rota)).status).toBe(403);
    expect((await como(EDU, 'designer')('/api/campanhas')).status).toBe(403);
    expect(await tempoReal(DORA, '?ver-como=redator')).toBe(403);
    expect(await tempoReal(DORA, '')).toBe(101);
    // o Administrador entra no tempo real com o papel visto; com um papel que não existe, não
    expect(await tempoReal(CHEFE, '?ver-como=designer')).toBe(101);
    expect(await tempoReal(CHEFE, '?ver-como=sumiu')).toBe(400);
  });
});
