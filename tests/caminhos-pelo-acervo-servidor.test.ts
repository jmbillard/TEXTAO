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

/* #390: os caminhos seguem o acervo da atração. O caso: o card "S.TARDE 3/12" ligado ao filme do dia pela grade (#324)
   passou a mostrar a saída e o projeto do filme (TITULOS\\_S_\\…), e as bases continuaram as da Sessão da Tarde. A
   Sessão da Tarde tem acervo próprio (a arte é dela, nas pastas dela); só a atração de acervo "do filme" usa as pastas
   do filme ligado. O card do próprio filme continua com as do filme. Teable e Trello de mentira, servidores e filmes
   inventados. */

const DIA = 86_400_000;
const ha = (n: number) => new Date(Date.now() - n * DIA).toISOString();
const card = (n: number) => `c0ffee${String(n).padStart(18, '0')}`;
const registro = (id: string, fields: Record<string, unknown>) => ({ id, fields });
const NOMES = { ARTE_producao: 'arte_producao_pg', exibicoes: 'exibicoes_pg', designers: 'designers_pg', atracoes: 'atracoes_pg', filmes: 'filmes_pg' };
const ENV = { CADASTRO_ADMINS: 'chefe@empresa.com', ...TEABLE_FALSO, TEABLE_PG_URL: 'postgres://falso', TEABLE_PG_ESQUEMA: 'bseFalso', TRELLO_KEY: 'chave-falsa', TRELLO_TOKEN: 'token-falso-do-trello', TRELLO_LISTA_SP: 'entradaSP', TRELLO_SAIDA_SP: 'saidaSP', TRELLO_QUADRO: 'quadroFalso' };

const PROJETO_DO_FILME = '\\\\vfx-falso\\FILMES\\TITULOS\\_S_\\SHREK (2001)';
const SAIDA_DO_FILME = '\\\\out-falso\\ARTE RJ\\FILMES\\TITULOS\\_S_\\SHREK (2001)';
const PROJETO_DA_TARDE = '\\\\vfx-falso\\FILMES\\SESSAO DA TARDE\\PROJETOS';
const SAIDA_DA_TARDE = '\\\\out-falso\\ARTE RJ\\FILMES\\SESSAO DA TARDE';
const TARDE = card(81);
const SABADO = card(82);
const DO_FILME = card(83);

type Pastas = { saida: string; projeto: string; doFilme?: true } | null;
type Aberta = { card: { atracao: string; filme?: boolean }; pastas: Pastas };

let parar: (() => Promise<void>) | null = null;
afterEach(async () => {
  await parar?.();
  parar = null;
});

async function preparado() {
  const db = abrirBanco(':memory:') as { prepare: (sql: string) => { run: (...a: unknown[]) => unknown; get: (...a: unknown[]) => unknown; all: (...a: unknown[]) => unknown[] } };
  const teable = teableFalso(NOMES, {
    registros: {
      ARTE_producao: [
        registro('recTarde', { card_ID: TARDE, claquete: 'SESSAO DA TARDE 03/12 SP', status: '["PRODUZINDO"]', designers: '["Ana Souza"]', artes: 'TÍTULO', data_entrada: ha(1), __last_modified_time: ha(1) }),
        registro('recSabado', { card_ID: SABADO, claquete: 'SESSÃO DE SÁBADO 06/12 SP', status: '["PRODUZINDO"]', designers: '["Ana Souza"]', artes: 'TÍTULO', data_entrada: ha(1), __last_modified_time: ha(1) }),
      ],
      exibicoes: [],
      designers: [registro('recDesignerAna', { designer: 'Ana Souza', email: 'ana@empresa.com', designer_ID: 'membroAna', status: 'ativo' })],
      atracoes: [
        // a Sessão da Tarde: acervo próprio, com as pastas dela no cadastro
        registro('recAtrTarde', { atracao: 'Sessão da Tarde', categoria: 'Filme', pattern: ['SESSAO DA TARDE'], acervo: 'próprio', projeto_win: PROJETO_DA_TARDE, output_win: SAIDA_DA_TARDE }),
        // a Sessão de Sábado: acervo do filme, sem pastas próprias
        registro('recAtrSabado', { atracao: 'Sessão de Sábado', categoria: 'Filme', pattern: ['SESSAO DE SABADO'], acervo: 'do filme' }),
      ],
      filmes: [registro('recShrek01', { titulo: 'SHREK', ano_de_producao: 2001, nome_da_pasta: 'SHREK (2001)', projeto_win: PROJETO_DO_FILME, output_win: SAIDA_DO_FILME })],
    },
  });
  const buscar = async (endereco: string, init: RequestInit = {}) => {
    const url = new URL(endereco);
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
  // os dois cards ligados ao filme do dia pela grade (#324) e o card do próprio filme (o da prévia)
  db.prepare("UPDATE producoes SET filme_id = 'recShrek01', filme_titulo = 'SHREK (2001)', filme_por = 'grade' WHERE card_id IN (?, ?)").run(TARDE, SABADO);
  db.prepare("INSERT INTO producoes (id, claquete, praca, etapa, designers, artes, card_id, filme_id, filme_titulo, card_de_filme, criada_em, atualizada_em) VALUES ('p-filme', 'SESSAO DA TARDE 03/12 - SHREK (2001)', 'FILMES', 'entrada', '[]', '[]', ?, 'recShrek01', 'SHREK (2001)', 1, ?, ?)").run(DO_FILME, agora, agora);
  const idDe = (c: string) => (db.prepare('SELECT id FROM producoes WHERE card_id = ?').get(c) as { id: string }).id;
  const base = `http://localhost:${(servidor.address() as { port: number }).port}`;
  const ana = (caminho: string, init: RequestInit = {}) => fetch(base + caminho, { ...init, headers: { 'cf-access-authenticated-user-email': 'ana@empresa.com', 'content-type': 'application/json', ...init.headers } });
  const abrir = async (id: string) => (await (await ana(`/api/producoes/aberta?producao=${id}`)).json()) as Aberta;
  return { ana, abrir, tarde: idDe(TARDE), sabado: idDe(SABADO) };
}

describe('os caminhos seguem o acervo da atração (#390)', () => {
  it('a captura: a Sessão da Tarde (acervo próprio) ligada ao filme pela grade fica com a saída e o projeto dela', async () => {
    const { abrir, tarde } = await preparado();
    const aberta = await abrir(tarde);
    expect(aberta.card).toMatchObject({ atracao: 'Sessão da Tarde', filme: true });
    expect(aberta.pastas).toMatchObject({ saida: SAIDA_DA_TARDE, projeto: PROJETO_DA_TARDE });
    expect(aberta.pastas).not.toHaveProperty('doFilme');
  });

  it('a Sessão de Sábado (acervo do filme) ligada ao filme continua com os caminhos do filme', async () => {
    const { abrir, sabado } = await preparado();
    expect((await abrir(sabado)).pastas).toEqual({ saida: SAIDA_DO_FILME, projeto: PROJETO_DO_FILME, doFilme: true });
  });

  it('o card do próprio filme não muda: os caminhos do filme, mesmo com a atração de acervo próprio', async () => {
    const { abrir } = await preparado();
    const aberta = await abrir('p-filme');
    expect(aberta.card.atracao).toBe('Sessão da Tarde');
    expect(aberta.pastas).toEqual({ saida: SAIDA_DO_FILME, projeto: PROJETO_DO_FILME, doFilme: true });
  });

  it('no Hoje, o copiar da saída do card da Sessão da Tarde leva a pasta dela', async () => {
    const { ana, tarde, sabado } = await preparado();
    const hoje = (await (await ana('/api/inicio')).json()) as { extras: Record<string, { pastas: Pastas }> };
    expect(hoje.extras[tarde]?.pastas).toMatchObject({ saida: SAIDA_DA_TARDE });
    expect(hoje.extras[tarde]?.pastas).not.toHaveProperty('doFilme');
    expect(hoje.extras[sabado]?.pastas).toEqual({ saida: SAIDA_DO_FILME, projeto: PROJETO_DO_FILME, doFilme: true });
  });
});
