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

/* #312: os caminhos do filme no card. A captura: o card "SESSÃO DE SÁBADO 26/12 - SHREK (2001)" com a Saída da arte e o
   Projeto vazios ("a atração não tem pasta…") e a atração "SHREK (2001)". O card do filme (o da prévia) e o card da
   sessão ligado ao filme (#283) mostram o Projeto e a Saída do filme (os da ficha), gravados na tabela dos filmes, e a
   atração é a da sessão. Teable e Trello de mentira, servidores e filmes inventados. */

const DIA = 86_400_000;
const ha = (n: number) => new Date(Date.now() - n * DIA).toISOString();
const card = (n: number) => `c0ffee${String(n).padStart(18, '0')}`;
const registro = (id: string, fields: Record<string, unknown>) => ({ id, fields });
const NOMES = { ARTE_producao: 'arte_producao_pg', exibicoes: 'exibicoes_pg', designers: 'designers_pg', atracoes: 'atracoes_pg', filmes: 'filmes_pg' };
const ENV = { CADASTRO_ADMINS: 'chefe@empresa.com', ...TEABLE_FALSO, TEABLE_PG_URL: 'postgres://falso', TEABLE_PG_ESQUEMA: 'bseFalso', TRELLO_KEY: 'chave-falsa', TRELLO_TOKEN: 'token-falso-do-trello', TRELLO_LISTA_SP: 'entradaSP', TRELLO_SAIDA_SP: 'saidaSP', TRELLO_QUADRO: 'quadroFalso' };

// as pastas do filme como a ficha mostra (a fórmula do cadastro dos filmes, no Teable de mentira)
const PROJETO = '\\\\vfx-falso\\FILMES\\TITULOS\\_S_\\SHREK (2001)';
const SAIDA = '\\\\out-falso\\ARTE RJ\\FILMES\\TITULOS\\_S_\\SHREK (2001)';
const SESSAO = card(73);
const DO_SHREK = card(72);

type Pastas = { saida: string; projeto: string; doFilme?: true } | null;
type Aberta = { card: { atracao: string; filme?: boolean }; pastas: Pastas };

let parar: (() => Promise<void>) | null = null;
afterEach(async () => {
  await parar?.();
  parar = null;
});

async function preparado({ sessaoNoCadastro = true } = {}) {
  const pedidosAoTrello: string[] = [];
  const db = abrirBanco(':memory:') as { prepare: (sql: string) => { run: (...a: unknown[]) => unknown; get: (...a: unknown[]) => unknown; all: (...a: unknown[]) => unknown[] } };
  const filmes = [
    registro('recShrek01', { titulo: 'SHREK', ano_de_producao: 2001, nome_da_pasta: 'SHREK (2001)', projeto_win: PROJETO, output_win: SAIDA }),
    registro('recOutro01', { titulo: 'O FILME NOVO', ano_de_producao: 2024, nome_da_pasta: '', projeto_win: '', output_win: '' }),
  ];
  const teable = teableFalso(NOMES, {
    registros: {
      ARTE_producao: [registro('recSessao', { card_ID: SESSAO, claquete: 'SESSÃO DE SÁBADO 26/12 SP', status: '["PRODUZINDO"]', designers: '["Ana Souza"]', artes: 'TÍTULO', data_entrada: ha(1), __last_modified_time: ha(1) })],
      exibicoes: [],
      designers: [registro('recDesignerAna', { designer: 'Ana Souza', email: 'ana@empresa.com', designer_ID: 'membroAna', status: 'ativo' })],
      // a sessão no cadastro, sem pastas (como na captura)
      atracoes: sessaoNoCadastro ? [registro('recAtrSessao', { atracao: 'Sessão de Sábado', categoria: 'Filme', pattern: ['SESSAO DE SABADO'], acervo: 'do filme' })] : [],
      filmes,
    },
  });
  const buscar = async (endereco: string, init: RequestInit = {}) => {
    const url = new URL(endereco);
    pedidosAoTrello.push(`${init.method ?? 'GET'} ${url.pathname}`);
    const doCard = /^\/1\/cards\/([0-9a-f]{24})$/.exec(url.pathname);
    if ((init.method ?? 'GET') === 'GET' && doCard) return Response.json({ id: doCard[1], closed: false, checklists: [], attachments: [] });
    return Response.json([]);
  };
  const app = criarApp({ db, env: ENV, buscarNoTeable: teable, abrirPg: teable.abrirPg, cadastros: (env: Record<string, string>) => criarCadastros(env, { buscar: teable }), trello: (env: unknown, deps: Record<string, unknown>) => criarTrello(env, { ...deps, buscar }) });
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
  const agora = new Date().toISOString();
  // o card do filme, da prévia (#239), e o card da sessão ligado ao filme pelo anexo (#283)
  db.prepare("INSERT INTO producoes (id, claquete, praca, etapa, designers, artes, card_id, filme_id, filme_titulo, card_de_filme, criada_em, atualizada_em) VALUES ('p-shrek', 'SESSÃO DE SÁBADO 26/12 - SHREK (2001)', 'FILMES', 'entrada', '[]', '[]', ?, 'recShrek01', 'SHREK (2001)', 1, ?, ?)").run(DO_SHREK, agora, agora);
  db.prepare("UPDATE producoes SET filme_id = 'recShrek01', filme_titulo = 'SHREK (2001)' WHERE card_id = ?").run(SESSAO);
  const sessao = (db.prepare('SELECT id FROM producoes WHERE card_id = ?').get(SESSAO) as { id: string }).id;
  const base = `http://localhost:${(servidor.address() as { port: number }).port}`;
  const ana = (caminho: string, init: RequestInit = {}) => fetch(base + caminho, { ...init, headers: { 'cf-access-authenticated-user-email': 'ana@empresa.com', 'content-type': 'application/json', ...init.headers } });
  const abrir = async (id: string) => (await (await ana(`/api/producoes/aberta?producao=${id}`)).json()) as Aberta;
  return { db, app, ana, abrir, sessao, filmes, pedidosAoTrello };
}

describe('os caminhos do filme no card (#312)', () => {
  it('a captura: o card do filme (o da prévia) mostra o Projeto e a Saída do filme, e a atração é a da sessão', async () => {
    const { abrir } = await preparado();
    const aberta = await abrir('p-shrek');
    expect(aberta.card.atracao).toBe('Sessão de Sábado');
    expect(aberta.pastas).toEqual({ saida: SAIDA, projeto: PROJETO, doFilme: true });
  });

  it('o card da sessão ligado ao filme (#283) usa os caminhos do filme, não os da atração', async () => {
    const { abrir, sessao } = await preparado();
    const aberta = await abrir(sessao);
    expect(aberta.card).toMatchObject({ atracao: 'Sessão de Sábado', filme: true });
    expect(aberta.pastas).toEqual({ saida: SAIDA, projeto: PROJETO, doFilme: true });
  });

  it('a sessão fora do cadastro não vira o filme: o card fica sem atração (o seletor oferece cadastrar)', async () => {
    const { abrir } = await preparado({ sessaoNoCadastro: false });
    const aberta = await abrir('p-shrek');
    expect(aberta.card.atracao).toBe('');
    expect(aberta.pastas).toEqual({ saida: SAIDA, projeto: PROJETO, doFilme: true });
  });

  it('cada filme da tabela tem as duas pastas gravadas: os que já existem, uma vez, pelo que a ficha mostra', async () => {
    const { db, app } = await preparado();
    await app.pastasDosFilmesProntas;
    const linhas = db.prepare('SELECT filme, projeto, saida, origem FROM filmes_pastas ORDER BY filme').all();
    expect(linhas).toEqual([
      { filme: 'recOutro01', projeto: '', saida: '', origem: 'sem regra' },
      { filme: 'recShrek01', projeto: PROJETO, saida: SAIDA, origem: 'cadastro' },
    ]);
  });

  it('a regra dos caminhos dos filmes, com os tokens, vale para o filme sem as pastas e para o filme novo; o gravado não muda', async () => {
    const { db, app, ana, abrir, filmes, pedidosAoTrello } = await preparado();
    await app.pastasDosFilmesProntas;
    const regra = { projeto: '\\\\vfx-falso\\FILMES\\TITULOS\\_{letra}_\\{atracao} ({ano_producao})', saida: '\\\\out-falso\\ARTE RJ\\FILMES\\TITULOS\\_{letra}_\\{atracao} ({ano_producao})' };
    // só quem tem a permissão dos filmes muda a regra
    darPapel(db as never, 'ana@empresa.com', 'convidado');
    expect((await ana('/api/filmes/regra-dos-caminhos', { method: 'PUT', body: JSON.stringify(regra) })).status).toBe(403);
    darPapel(db as never, 'ana@empresa.com', 'admin');
    const r = await ana('/api/filmes/regra-dos-caminhos', { method: 'PUT', body: JSON.stringify(regra) });
    expect(r.status).toBe(200);
    expect((await (await ana('/api/filmes/regra-dos-caminhos')).json()).regra).toEqual(regra);
    // o filme que estava sem pasta ganha as da regra; o Shrek fica como estava (a pasta já existe)
    const outro = db.prepare("SELECT projeto, saida, origem FROM filmes_pastas WHERE filme = 'recOutro01'").get();
    expect(outro).toEqual({ projeto: '\\\\vfx-falso\\FILMES\\TITULOS\\_F_\\O FILME NOVO (2024)', saida: '\\\\out-falso\\ARTE RJ\\FILMES\\TITULOS\\_F_\\O FILME NOVO (2024)', origem: 'regra' });
    expect(db.prepare("SELECT origem FROM filmes_pastas WHERE filme = 'recShrek01'").get()).toEqual({ origem: 'cadastro' });
    // o filme que entra no cadastro depois é gravado pela regra quando um card o pede
    filmes.push(registro('recNovo0001', { titulo: 'A VOLTA DO TESTE', ano_de_producao: 2025, projeto_win: '', output_win: '' }));
    db.prepare("UPDATE producoes SET filme_id = 'recNovo0001', filme_titulo = 'A VOLTA DO TESTE (2025)' WHERE id = 'p-shrek'").run();
    expect((await abrir('p-shrek')).pastas).toEqual({ saida: '\\\\out-falso\\ARTE RJ\\FILMES\\TITULOS\\_V_\\A VOLTA DO TESTE (2025)', projeto: '\\\\vfx-falso\\FILMES\\TITULOS\\_V_\\A VOLTA DO TESTE (2025)', doFilme: true });
    // nada foi ao Trello
    expect(pedidosAoTrello.filter((p) => !p.startsWith('GET'))).toEqual([]);
  });
});
