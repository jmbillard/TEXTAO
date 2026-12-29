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

/* #441, item 2: o Filme no card aberto. Na Produção de uma sessão de filme (a atração do cadastro com o acervo "do
   filme", ou a Sessão da Tarde), o card escolhe o filme do banco (#420) ou digita um novo. O PROMeiro guarda o filme da
   Produção (filme_id, filme_titulo, filme_por = 'mao'), o evento "campo: filme" vai à linha do tempo, e nada vai ao
   Trello nem ao Teable. Teable e Trello de mentira, filmes e servidores inventados. */

const DIA = 86_400_000;
const ha = (n: number) => new Date(Date.now() - n * DIA).toISOString();
const card = (n: number) => `c0ffee${String(n).padStart(18, '0')}`;
const registro = (id: string, fields: Record<string, unknown>) => ({ id, fields });
const NOMES = { ARTE_producao: 'arte_producao_pg', exibicoes: 'exibicoes_pg', designers: 'designers_pg', atracoes: 'atracoes_pg', filmes: 'filmes_pg' };
const ENV = { CADASTRO_ADMINS: 'chefe@empresa.com', ...TEABLE_FALSO, TEABLE_PG_URL: 'postgres://falso', TEABLE_PG_ESQUEMA: 'bseFalso', TRELLO_KEY: 'chave-falsa', TRELLO_TOKEN: 'token-falso-do-trello', TRELLO_LISTA_SP: 'entradaSP', TRELLO_SAIDA_SP: 'saidaSP', TRELLO_QUADRO: 'quadroFalso' };
const SESSAO = card(81);
const NOVELA = card(82);

type Filme = { id: string | null; titulo: string; por: string | null } | null;
type Aberta = { sessaoDeFilme: boolean; filme: Filme; card: { poster?: string; filme?: boolean }; eventos: { tipo: string; campo?: string; antes?: string | null; depois?: string | null }[] };

let parar: (() => Promise<void>) | null = null;
afterEach(async () => {
  await parar?.();
  parar = null;
});

async function preparado() {
  const pedidosAoTrello: string[] = [];
  const pedidosAoTeable: string[] = [];
  const db = abrirBanco(':memory:') as { prepare: (sql: string) => { run: (...a: unknown[]) => unknown; get: (...a: unknown[]) => unknown; all: (...a: unknown[]) => unknown[] } };
  const teable = teableFalso(NOMES, {
    registros: {
      ARTE_producao: [
        registro('recSessao', { card_ID: SESSAO, claquete: 'SESSÃO DE SÁBADO 26/12 SP', status: '["PRODUZINDO"]', designers: '["Ana Souza"]', artes: 'TÍTULO', data_entrada: ha(1), __last_modified_time: ha(1) }),
        registro('recNovela', { card_ID: NOVELA, claquete: 'NOVELA DAS NOVE 26/12 SP', status: '["PRODUZINDO"]', designers: '["Ana Souza"]', artes: 'TÍTULO', data_entrada: ha(1), __last_modified_time: ha(1) }),
      ],
      exibicoes: [],
      designers: [registro('recDesignerAna', { designer: 'Ana Souza', email: 'ana@empresa.com', designer_ID: 'membroAna', status: 'ativo' })],
      atracoes: [registro('recAtrSessao', { atracao: 'Sessão de Sábado', categoria: 'Filme', pattern: ['SESSAO DE SABADO'], acervo: 'do filme' }), registro('recAtrNovela', { atracao: 'Novela das Nove', categoria: 'Novela', pattern: ['NOVELA DAS NOVE'] })],
      filmes: [registro('recShrek01', { titulo: 'SHREK', ano_de_producao: 2001, nome_da_pasta: 'SHREK (2001)' })],
    },
  });
  const contarTeable = Object.assign(async (endereco: string, init: RequestInit = {}) => {
    if ((init.method ?? 'GET') !== 'GET') pedidosAoTeable.push(`${init.method} ${new URL(endereco).pathname}`);
    return teable(endereco, init);
  }, teable);
  const buscar = async (endereco: string, init: RequestInit = {}) => {
    const url = new URL(endereco);
    pedidosAoTrello.push(`${init.method ?? 'GET'} ${url.pathname}`);
    const doCard = /^\/1\/cards\/([0-9a-f]{24})$/.exec(url.pathname);
    if ((init.method ?? 'GET') === 'GET' && doCard) return Response.json({ id: doCard[1], closed: false, checklists: [], attachments: [] });
    return Response.json([]);
  };
  const app = criarApp({ db, env: ENV, esperaDoAviso: 0, buscarNoTeable: contarTeable, abrirPg: teable.abrirPg, cadastros: (env: Record<string, string>) => criarCadastros(env, { buscar: contarTeable }), trello: (env: unknown, deps: Record<string, unknown>) => criarTrello(env, { ...deps, buscar }) });
  const servidor = createServer(app);
  await new Promise<void>((ok) => servidor.listen(0, ok));
  parar = async () => {
    await app.fechar();
    await new Promise<void>((ok) => servidor.close(() => ok()));
  };
  await app.tabelasProntas;
  await app.releituraPronta;
  await app.pessoasProntas;
  darPapel(db, 'ana@empresa.com', 'designer');
  const sessao = (db.prepare('SELECT id FROM producoes WHERE card_id = ?').get(SESSAO) as { id: string }).id;
  const novela = (db.prepare('SELECT id FROM producoes WHERE card_id = ?').get(NOVELA) as { id: string }).id;
  const base = `http://localhost:${(servidor.address() as { port: number }).port}`;
  const como = (email: string) => (caminho: string, init: RequestInit = {}) => fetch(base + caminho, { ...init, headers: { 'cf-access-authenticated-user-email': email, 'content-type': 'application/json', ...init.headers } });
  const ana = como('ana@empresa.com');
  const abrir = async (id: string) => (await (await ana(`/api/producoes/aberta?producao=${id}&sincronizar=0`)).json()) as Aberta;
  const ligar = (producao: string, filme: unknown, quem = ana) => quem('/api/producoes/filme', { method: 'POST', body: JSON.stringify({ producao, filme }) });
  pedidosAoTrello.length = 0;
  pedidosAoTeable.length = 0;
  return { db, ana, como, abrir, ligar, sessao, novela, pedidosAoTrello, pedidosAoTeable };
}

describe('o Filme no card aberto (#441)', () => {
  it('o card aberto diz se a atração é uma sessão de filme, e o filme da Produção', async () => {
    const { abrir, sessao, novela } = await preparado();
    expect(await abrir(sessao)).toMatchObject({ sessaoDeFilme: true, filme: null });
    expect(await abrir(novela)).toMatchObject({ sessaoDeFilme: false, filme: null });
  });

  it('o filme do banco: grava a Produção, entra na linha do tempo, e o pôster aparece; nada vai ao Trello nem ao Teable', async () => {
    const { db, abrir, ligar, sessao, pedidosAoTrello, pedidosAoTeable } = await preparado();
    const r = await ligar(sessao, { id: 'recShrek01', titulo: 'SHREK (2001)' });
    expect(r.status).toBe(200);
    const corpo = (await r.json()) as { aberta: Aberta };
    expect(corpo.aberta.filme).toEqual({ id: 'recShrek01', titulo: 'SHREK (2001)', por: 'mao' });
    expect(db.prepare('SELECT filme_id, filme_titulo, filme_por FROM producoes WHERE id = ?').get(sessao)).toEqual({ filme_id: 'recShrek01', filme_titulo: 'SHREK (2001)', filme_por: 'mao' });
    const aberta = await abrir(sessao);
    expect(aberta.card).toMatchObject({ filme: true, poster: '/api/filmes/poster/recShrek01' });
    expect(aberta.eventos.filter((e) => e.tipo === 'campo' && e.campo === 'filme').map((e) => e.depois && JSON.parse(e.depois))).toEqual([{ id: 'recShrek01', titulo: 'SHREK (2001)' }]);
    expect(pedidosAoTrello.filter((p) => !p.startsWith('GET'))).toEqual([]);
    expect(pedidosAoTeable).toEqual([]);
  });

  it('o filme digitado (que ainda não está no banco): só o título, sem pôster', async () => {
    const { abrir, ligar, sessao } = await preparado();
    expect((await ligar(sessao, { titulo: '  O Filme Que Não Existe  ' })).status).toBe(200);
    const aberta = await abrir(sessao);
    expect(aberta.filme).toEqual({ id: null, titulo: 'O Filme Que Não Existe', por: 'mao' });
    expect(aberta.card.filme).toBe(true);
    expect(aberta.card.poster).toBeUndefined();
  });

  it('a atração que é só o título do filme vai marcada; a ligada com o mesmo nome, não', async () => {
    const { db, abrir, ligar, novela } = await preparado();
    db.prepare("UPDATE producoes SET claquete = 'CHAMADA ESPECIAL 26/12 SP' WHERE id = ?").run(novela);
    expect((await ligar(novela, { titulo: 'O Farol' })).status).toBe(200);
    expect((await abrir(novela)).card).toMatchObject({ atracao: 'O Farol', atracaoDoFilme: true });
    db.prepare('UPDATE producoes SET atracao = ? WHERE id = ?').run('O Farol', novela);
    const ligada = (await abrir(novela)).card as { atracao?: string; atracaoDoFilme?: boolean };
    expect(ligada).toMatchObject({ atracao: 'O Farol' });
    expect(ligada.atracaoDoFilme).toBeFalsy();
  });

  it('no filme sem sessão, ligar uma atração não põe o título como a de antes, e o `null` volta a como estava', async () => {
    const { db, ana, abrir, ligar, novela } = await preparado();
    db.prepare("UPDATE producoes SET claquete = 'CHAMADA ESPECIAL 26/12 SP' WHERE id = ?").run(novela);
    await ligar(novela, { titulo: 'O Farol' });
    const atracao = (nome: string | null) => ana('/api/producoes/atracao', { method: 'POST', body: JSON.stringify({ producao: novela, atracao: nome }) });
    const trocas = async () => (await abrir(novela)).eventos.filter((e) => e.campo === 'atracao').map((e) => [e.antes, e.depois]);
    expect((await atracao('Novela das Nove')).status).toBe(200);
    expect(await trocas()).toEqual([[null, 'Novela das Nove']]);
    expect((await atracao(null)).status).toBe(200);
    expect((await abrir(novela)).card).toMatchObject({ atracao: 'O Farol', atracaoDoFilme: true });
    expect(db.prepare('SELECT atracao FROM producoes WHERE id = ?').get(novela)).toEqual({ atracao: null });
  });

  it('ligar a atração responde o valor exato de antes, para o desfazer: nulo, desligada ou o nome', async () => {
    const { ana, novela } = await preparado();
    const antes = async (atracao: string | null) => ((await (await ana('/api/producoes/atracao', { method: 'POST', body: JSON.stringify({ producao: novela, atracao }) })).json()) as { antes?: string | null }).antes;
    expect(await antes('Novela das Nove')).toBeNull();
    expect(await antes('')).toBe('Novela das Nove');
    expect(await antes('Novela das Nove')).toBe('');
  });

  it('tirar o filme (null) e o mesmo filme de novo não grava nada', async () => {
    const { abrir, ligar, sessao } = await preparado();
    await ligar(sessao, { id: 'recShrek01', titulo: 'SHREK (2001)' });
    await ligar(sessao, { id: 'recShrek01', titulo: 'SHREK (2001)' });
    expect((await ligar(sessao, null)).status).toBe(200);
    const aberta = await abrir(sessao);
    expect(aberta.filme).toBeNull();
    expect(aberta.eventos.filter((e) => e.tipo === 'campo' && e.campo === 'filme')).toHaveLength(2);
  });

  it('recusa: quem só vê, o pedido sem título e o card de filme (o da prévia)', async () => {
    const { db, como, ligar, sessao } = await preparado();
    darPapel(db as never, 'vera@empresa.com', 'convidado');
    expect((await ligar(sessao, { titulo: 'SHREK' }, como('vera@empresa.com'))).status).toBe(403);
    expect((await ligar(sessao, { titulo: '   ' })).status).toBe(400);
    expect((await ligar(sessao, 'SHREK')).status).toBe(400);
    db.prepare('UPDATE producoes SET card_de_filme = 1 WHERE id = ?').run(sessao);
    expect((await ligar(sessao, { titulo: 'SHREK' })).status).toBe(409);
  });
});
