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

async function preparado({ projetoDaTarde = PROJETO_DA_TARDE, projetoDoFilme = PROJETO_DO_FILME } = {}) {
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
        registro('recAtrTarde', { atracao: 'Sessão da Tarde', categoria: 'Filme', pattern: ['SESSAO DA TARDE'], acervo: 'próprio', projeto_win: projetoDaTarde, output_win: SAIDA_DA_TARDE }),
        // a Sessão de Sábado: acervo do filme, sem pastas próprias
        registro('recAtrSabado', { atracao: 'Sessão de Sábado', categoria: 'Filme', pattern: ['SESSAO DE SABADO'], acervo: 'do filme' }),
      ],
      filmes: [registro('recShrek01', { titulo: 'SHREK', ano_de_producao: 2001, nome_da_pasta: 'SHREK (2001)', projeto_win: projetoDoFilme, output_win: SAIDA_DO_FILME })],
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
  /** O Padeiro da Ana (#397): cadastrado e ligado pelo chefe; lê a lista e a Produção com a chave. */
  const doPadeiro = async () => {
    const pedir = (caminho: string, init: RequestInit = {}) => fetch(base + caminho, { ...init, headers: { 'content-type': 'application/json', ...init.headers } });
    const { chave } = (await (await pedir('/api/padeiro/cadastro', { method: 'POST', body: JSON.stringify({ usuario: 'ana', computador: 'MAC-FALSO', sistema: 'macOS 15.1', sigla: 'ANA' }) })).json()) as { chave: string };
    const chefe = { 'cf-access-authenticated-user-email': 'chefe@empresa.com' };
    const { padeiros } = (await (await pedir('/api/cadastros/padeiros', { headers: chefe })).json()) as { padeiros: { id: string; usuario: string }[] };
    const id = padeiros.find((x) => x.usuario === 'ana')!.id;
    expect((await pedir(`/api/cadastros/padeiros/${id}/ligar`, { method: 'POST', headers: chefe, body: JSON.stringify({ designer: 'recDesignerAna' }) })).status).toBe(200);
    const comChave = { 'x-chave-do-padeiro': chave };
    const lista = (await (await pedir('/api/padeiro/producoes', { headers: comChave })).json()) as { trello: { producao: string; estado: string }[] };
    const daJanela = async (producao: string) => ((await (await pedir(`/api/padeiro/producoes/${producao}`, { headers: comChave })).json()) as { producao: { estado: string } }).producao.estado;
    return { naLista: (producao: string) => lista.trello.find((c) => c.producao === producao)?.estado, daJanela };
  };
  return { ana, abrir, tarde: idDe(TARDE), sabado: idDe(SABADO), doPadeiro };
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

describe('o "pronto para abrir" do Padeiro segue a mesma regra do acervo (#397, ADR 0011)', () => {
  it('na Sessão da Tarde (acervo próprio), confere o projeto da atração, e não o do filme ligado', async () => {
    const { tarde, doPadeiro } = await preparado({ projetoDaTarde: '' });
    const { naLista, daJanela } = await doPadeiro();
    expect(naLista(tarde)).toBe('sem pasta');
    expect(await daJanela(tarde)).toBe('sem pasta');
  });

  it('a Sessão da Tarde com a pasta dela fica pronta, mesmo com o filme sem a pasta do projeto', async () => {
    const { tarde, doPadeiro } = await preparado({ projetoDoFilme: '' });
    const { naLista, daJanela } = await doPadeiro();
    expect(naLista(tarde)).toBe('pronto para abrir');
    expect(await daJanela(tarde)).toBe('pronto para abrir');
  });

  it('a Sessão de Sábado (acervo do filme) e o card do próprio filme conferem o projeto do filme', async () => {
    const { sabado, doPadeiro } = await preparado({ projetoDoFilme: '' });
    const { naLista, daJanela } = await doPadeiro();
    expect(naLista(sabado)).toBe('sem pasta');
    expect(await daJanela(sabado)).toBe('sem pasta');
    expect(naLista('p-filme')).toBe('sem pasta');
    expect(await daJanela('p-filme')).toBe('sem pasta');
  });

  it('com as pastas todas, as três ficam prontas', async () => {
    const { tarde, sabado, doPadeiro } = await preparado();
    const { naLista, daJanela } = await doPadeiro();
    for (const id of [tarde, sabado, 'p-filme']) {
      expect(naLista(id)).toBe('pronto para abrir');
      expect(await daJanela(id)).toBe('pronto para abrir');
    }
  });
});

describe('os caminhos do card para a busca da lupa (#458)', () => {
  type ComCaminhos = { id: string; caminhos?: string[] };
  const todos = (l: ComCaminhos[]) => (l ?? []).flatMap((c) => c.caminhos ?? []).join(' | ');

  it('no Hoje, o card da Sessão da Tarde leva os caminhos da atração e o da Sessão de Sábado, os do filme', async () => {
    const { ana, tarde, sabado } = await preparado();
    const hoje = (await (await ana('/api/inicio')).json()) as { meus: ComCaminhos[] };
    const dele = (id: string) => hoje.meus.find((c) => c.id === id)?.caminhos ?? [];
    expect(dele(tarde).join(' | ')).toContain('SESSAO DA TARDE');
    expect(dele(tarde).join(' | ')).not.toContain('SHREK');
    expect(dele(sabado).join(' | ')).toContain('SHREK (2001)');
  });

  it('nas Produções por praça, os mesmos caminhos vão no card', async () => {
    const { ana, tarde, sabado } = await preparado();
    const tela = (await (await ana('/api/producoes/por-praca')).json()) as { blocos: { colunas: Record<string, ComCaminhos[]> }[] };
    const cards = tela.blocos.flatMap((b) => Object.values(b.colunas).flat());
    expect(todos(cards.filter((c) => c.id === tarde))).toContain('vfx-falso');
    expect(todos(cards.filter((c) => c.id === sabado))).toContain('SHREK (2001)');
  });
});
