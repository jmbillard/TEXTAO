// @vitest-environment node
/* A API da escala da arte, o campo `por` (#396): a escrita pode dizer, num campo opcional, o e-mail de quem está mudando.
   O histórico mostra "Nome (pela API)"; sem o campo, continua "API". O e-mail tem de ser de uma pessoa do PROMeiro: se
   não for, 400 e nada muda. A escrita com o `por` continua sendo da API (confirma o plantão). E-mails e tokens
   inventados. */
import { createServer, type Server } from 'node:http';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
// @ts-expect-error módulo JS sem tipos
import { criarCadastros } from '../servidor/cadastros.mjs';
// @ts-expect-error módulo JS sem tipos
import { abrirBanco, criarApp } from '../servidor/app.mjs';
// @ts-expect-error módulo JS sem tipos
import { ehDaApi, porDoPedido, quemMudou } from '../servidor/api-da-escala-da-arte.mjs';

const ENV = { TEABLE_URL: 'http://teable:3000', TEABLE_TOKEN: 'um-token-so', CADASTRO_ADMINS: 'chefe@empresa.com' };
const ESCRITA = 'token-de-escrita-da-escala';
const CHEFE = 'chefe@empresa.com';
const PRI = 'pri.produtora@empresa.com';
const ANA = 'ana.lima@empresa.com';
const AGORA = new Date('2026-12-02T17:00:00.000Z');
const ROTA = '/api/publico/escala-da-arte';

describe('o `por` da escrita pela API (#396), as regras', () => {
  const pessoas = [PRI, ANA];
  it('sem o campo, a API; com o e-mail de uma pessoa do PROMeiro, ela pela API; senão, o erro', () => {
    expect(porDoPedido({}, pessoas)).toEqual({ por: 'API' });
    expect(porDoPedido(null, pessoas)).toEqual({ por: 'API' });
    expect(porDoPedido({ por: '' }, pessoas)).toEqual({ por: 'API' });
    expect(porDoPedido({ por: ' Pri.Produtora@Empresa.com ' }, pessoas)).toEqual({ por: `${PRI} (pela API)` });
    expect(porDoPedido({ por: 'ninguem@empresa.com' }, pessoas)).toEqual({ erro: expect.stringMatching(/pessoa do PROMeiro/) });
    expect(porDoPedido({ por: 42 }, pessoas)).toEqual({ erro: expect.stringMatching(/e-mail/) });
  });
  it('quem: "API" ou "Nome (pela API)"; a origem é da API nos dois', () => {
    const nome = (e: string) => (e === PRI ? 'Pri Produtora' : e);
    expect(quemMudou('API', nome)).toBe('API');
    expect(quemMudou(`${PRI} (pela API)`, nome)).toBe('Pri Produtora (pela API)');
    expect(quemMudou(PRI, nome)).toBe('Pri Produtora');
    expect(ehDaApi('API')).toBe(true);
    expect(ehDaApi(`${PRI} (pela API)`)).toBe(true);
    expect(ehDaApi(PRI)).toBe(false);
  });
});

describe('o `por` da escrita pela API (#396), no servidor', () => {
  let servidor: Server;
  let base = '';
  let db: ReturnType<typeof abrirBanco>;
  const como = (email: string) => (caminho: string, init: RequestInit = {}) =>
    fetch(base + caminho, { ...init, headers: { 'cf-access-authenticated-user-email': email, 'content-type': 'application/json', ...init.headers } });
  const chefe = como(CHEFE);
  const api = (caminho: string, metodo: string, corpo?: object) => fetch(base + ROTA + caminho, { method: metodo, headers: { 'content-type': 'application/json', authorization: `Bearer ${ESCRITA}` }, ...(corpo ? { body: JSON.stringify(corpo) } : {}) });
  type Entrada = { quem: string; por: string; linhas: { oque: string; antes: string; depois: string }[] };
  const historico = async (): Promise<Entrada[]> => (await (await chefe('/api/configuracao/historico')).json()).entradas;
  let minutos = 0;

  beforeAll(async () => {
    const buscar = async () => ({ ok: true, status: 200, json: async () => ({ records: [] }), text: async () => '' });
    db = abrirBanco(':memory:');
    const app = criarApp({ db, env: { ESCALA_DA_ARTE_API_TOKEN: ESCRITA }, relogio: () => new Date(AGORA.getTime() + (minutos += 1) * 60_000), cadastros: criarCadastros(ENV, { buscar }) });
    servidor = createServer(app);
    await new Promise<void>((ok) => servidor.listen(0, ok));
    base = `http://localhost:${(servidor.address() as { port: number }).port}`;
    for (const e of [PRI, ANA]) await como(e)('/api/eu');
    const papel = (email: string, p: string) => chefe('/api/configuracao/pessoas', { method: 'POST', body: JSON.stringify({ acao: 'papel', email, papel: p }) });
    expect((await papel(PRI, 'produtor')).status).toBe(200);
    expect((await papel(ANA, 'designer')).status).toBe(200);
  });
  afterAll(() => servidor.close());

  it('com o `por`, o histórico mostra "Nome (pela API)"; a exceção guarda quem; sem ele, "API"', async () => {
    const r = await api('/excecoes', 'POST', { email: ANA, tipo: 'folga', de: '2026-12-01', por: PRI });
    expect(r.status).toBe(201);
    const { excecao } = await r.json();
    const [ultima] = await historico();
    expect(ultima.quem).toMatch(/ \(pela API\)$/);
    expect(ultima.linhas).toEqual([{ oque: expect.stringMatching(/^Escala do design · /), antes: '—', depois: 'folga 1/12' }]);
    expect(db.prepare('SELECT por FROM arte_excecoes WHERE id = ?').get(excecao.id).por).toBe(`${PRI} (pela API)`);
    // o DELETE também leva o `por` no corpo
    expect((await api(`/excecoes/${excecao.id}`, 'DELETE', { por: PRI })).status).toBe(200);
    expect((await historico())[0].quem).toMatch(/ \(pela API\)$/);
    expect((await api('/excecoes', 'POST', { email: ANA, tipo: 'folga', de: '2026-12-02' })).status).toBe(201);
    expect((await historico())[0]).toMatchObject({ por: 'API', quem: 'API' });
  });

  it('o e-mail que não é de uma pessoa do PROMeiro: 400, e nada muda', async () => {
    const antes = (await historico()).length;
    const r = await api('/excecoes', 'POST', { email: ANA, tipo: 'folga', de: '2026-12-03', por: 'ninguem@empresa.com' });
    expect(r.status).toBe(400);
    expect((await r.json()).erro).toMatch(/pessoa do PROMeiro/);
    expect((await api('/supervisao', 'PUT', { ordem: [ANA], inicio: '2026-12-05', por: 'ninguem@empresa.com' })).status).toBe(400);
    expect((await api('/supervisao/trocas', 'POST', { dia: '2026-12-25', email: ANA, por: 'ninguem@empresa.com' })).status).toBe(400);
    expect((await historico()).length).toBe(antes);
  });

  it('a escrita com o `por` continua sendo da API: o plantão que ela toca fica confirmado, por quem', async () => {
    expect((await api('/excecoes', 'POST', { email: ANA, tipo: 'plantao', de: '2026-12-12', turno: 'plantao-8h', por: PRI })).status).toBe(201);
    const semana = await (await como(ANA)('/api/escala-da-arte?semana=2026-12-07')).json();
    expect(semana.supervisao.confirmacoes).toEqual([expect.objectContaining({ chave: '2026-12-12', por: `${PRI} (pela API)`, quem: expect.stringMatching(/ \(pela API\)$/) })]);
  });
});
