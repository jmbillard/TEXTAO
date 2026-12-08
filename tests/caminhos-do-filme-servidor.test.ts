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
    // #518: o que é do Teable (a edição da ficha) vai ao Teable de mentira
    if (String(endereco).startsWith(TEABLE_FALSO.TEABLE_URL)) return teable(endereco, init);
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
  return { db, app, ana, abrir, sessao, filmes, pedidosAoTrello, teable };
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

  it('cada filme da tabela tem as duas pastas gravadas: os que já existem, uma vez, pelo que a ficha mostra (#518: sem regra, à mão)', async () => {
    const { db, app } = await preparado();
    await app.pastasDosFilmesProntas;
    const linhas = db.prepare('SELECT filme, projeto, saida, projeto_a_mao, saida_a_mao FROM filmes_pastas ORDER BY filme').all();
    expect(linhas).toEqual([
      { filme: 'recOutro01', projeto: '', saida: '', projeto_a_mao: null, saida_a_mao: null },
      { filme: 'recShrek01', projeto: PROJETO, saida: SAIDA, projeto_a_mao: PROJETO, saida_a_mao: SAIDA },
    ]);
  });

  it('a regra dos caminhos dos filmes, com os tokens, vale para o filme sem caminho à mão e para o filme novo; o à mão não muda', async () => {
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
    // o filme sem caminho à mão segue a regra; o Shrek fica com o à mão
    const outro = db.prepare("SELECT projeto, saida, projeto_a_mao FROM filmes_pastas WHERE filme = 'recOutro01'").get();
    expect(outro).toEqual({ projeto: '\\\\vfx-falso\\FILMES\\TITULOS\\_F_\\O FILME NOVO (2024)', saida: '\\\\out-falso\\ARTE RJ\\FILMES\\TITULOS\\_F_\\O FILME NOVO (2024)', projeto_a_mao: null });
    expect(db.prepare("SELECT projeto_a_mao FROM filmes_pastas WHERE filme = 'recShrek01'").get()).toEqual({ projeto_a_mao: PROJETO });
    // o filme que entra no cadastro depois é gravado pela regra quando um card o pede
    filmes.push(registro('recNovo0001', { titulo: 'A VOLTA DO TESTE', ano_de_producao: 2025, projeto_win: '', output_win: '' }));
    db.prepare("UPDATE producoes SET filme_id = 'recNovo0001', filme_titulo = 'A VOLTA DO TESTE (2025)' WHERE id = 'p-shrek'").run();
    expect((await abrir('p-shrek')).pastas).toEqual({ saida: '\\\\out-falso\\ARTE RJ\\FILMES\\TITULOS\\_V_\\A VOLTA DO TESTE (2025)', projeto: '\\\\vfx-falso\\FILMES\\TITULOS\\_V_\\A VOLTA DO TESTE (2025)', doFilme: true });
    // nada foi ao Trello
    expect(pedidosAoTrello.filter((p) => !p.startsWith('GET'))).toEqual([]);
  });
});

describe('os caminhos dos filmes seguem o título, com o à mão na ficha (#518)', () => {
  const REGRA = { projeto: '\\\\vfx-falso\\FILMES\\TITULOS\\_{letra}_\\{atracao} ({ano_producao})', saida: '\\\\out-falso\\ARTE RJ\\FILMES\\TITULOS\\_{letra}_\\{atracao} ({ano_producao})' };
  const pela = (letra: string, pasta: string) => ({ projeto: `\\\\vfx-falso\\FILMES\\TITULOS\\_${letra}_\\${pasta}`, saida: `\\\\out-falso\\ARTE RJ\\FILMES\\TITULOS\\_${letra}_\\${pasta}` });
  type Caminho = { caminho: string; aMao: string | null };
  type Banco = { filmes: { id: string; projeto: { win: string }; output: { win: string }; caminhos?: { projeto: Caminho; saida: Caminho } }[] };
  /** Os caminhos da ficha no formato da agenda, como o PATCH e o PUT devolvem (o Mac sai do Windows). */
  const naFicha = (projeto: string, saida: string, aMao: { projeto?: string; saida?: string } = {}) => ({
    projeto: { win: projeto, mac: '' },
    output: { win: saida, mac: '' },
    caminhos: { projeto: { caminho: projeto, aMao: aMao.projeto ?? null }, saida: { caminho: saida, aMao: aMao.saida ?? null } },
  });

  it('editar o título muda o automático na ficha, no card e no banco; o à mão não muda, e apagá-lo volta ao automático', async () => {
    const { db, app, ana, abrir, teable, pedidosAoTrello } = await preparado();
    await app.pastasDosFilmesProntas;
    darPapel(db as never, 'ana@empresa.com', 'admin');
    expect((await ana('/api/filmes/regra-dos-caminhos', { method: 'PUT', body: JSON.stringify(REGRA) })).status).toBe(200);
    db.prepare("UPDATE producoes SET filme_id = 'recOutro01', filme_titulo = 'O FILME NOVO (2024)' WHERE id = 'p-shrek'").run();
    const doBanco = async () => ((await (await ana('/api/filmes/banco')).json()) as Banco).filmes.find((f) => f.id === 'recOutro01')!;

    // o título mudado pela ficha: o caminho automático acompanha na resposta, no card e no banco
    const titulo = await ana('/api/filmes/cadastro/recOutro01', { method: 'PATCH', body: JSON.stringify({ titulo: 'A Nova Versão' }) });
    expect(titulo.status).toBe(200);
    const novo = pela('N', 'A NOVA VERSAO (2024)');
    expect((await titulo.json()).pastas).toEqual(naFicha(novo.projeto, novo.saida));
    expect((await abrir('p-shrek')).pastas).toEqual({ ...novo, doFilme: true });
    expect(await doBanco()).toMatchObject({ projeto: { win: novo.projeto }, output: { win: novo.saida }, caminhos: { projeto: { aMao: null }, saida: { aMao: null } } });

    // o Projeto à mão, só ele; quem não tem a permissão de filmes não muda
    const AMAO = 'P:\\FALSO\\PASTA FEITA A MAO';
    darPapel(db as never, 'ana@empresa.com', 'convidado');
    expect((await ana('/api/filmes/pastas/recOutro01', { method: 'PUT', body: JSON.stringify({ projeto: AMAO }) })).status).toBe(403);
    darPapel(db as never, 'ana@empresa.com', 'admin');
    const escritasAntes = teable.estado.pedidos.filter((p: string) => !p.startsWith('GET')).length;
    const mao = await ana('/api/filmes/pastas/recOutro01', { method: 'PUT', body: JSON.stringify({ projeto: AMAO }) });
    expect(mao.status).toBe(200);
    expect(await mao.json()).toEqual({ pastas: naFicha(AMAO, novo.saida, { projeto: AMAO }), antes: { projeto: '' }, depois: { projeto: AMAO } });
    // nada vai ao Teable (o espelho do #315 está desligado)
    expect(teable.estado.pedidos.filter((p: string) => !p.startsWith('GET')).length).toBe(escritasAntes);

    // o título muda de novo: o à mão fica, a Saída segue o título
    await ana('/api/filmes/cadastro/recOutro01', { method: 'PATCH', body: JSON.stringify({ titulo: 'Outro Título' }) });
    const outro = pela('O', 'OUTRO TITULO (2024)');
    expect((await abrir('p-shrek')).pastas).toEqual({ projeto: AMAO, saida: outro.saida, doFilme: true });
    expect(await doBanco()).toMatchObject({ projeto: { win: AMAO }, output: { win: outro.saida }, caminhos: { projeto: { aMao: AMAO }, saida: { aMao: null } } });

    // apagar o à mão (o vazio) volta ao automático; o histórico do filme guarda as duas mudanças
    const apagado = await ana('/api/filmes/pastas/recOutro01', { method: 'PUT', body: JSON.stringify({ projeto: '' }) });
    expect(await apagado.json()).toEqual({ pastas: naFicha(outro.projeto, outro.saida), antes: { projeto: AMAO }, depois: { projeto: '' } });
    expect((await abrir('p-shrek')).pastas).toEqual({ ...outro, doFilme: true });
    const { historico } = (await (await ana('/api/filmes/cadastro/recOutro01')).json()) as { historico: { campo: string; antes: string; depois: string }[] };
    expect(historico.filter((m) => m.campo === 'projeto').map((m) => [m.antes, m.depois])).toEqual([
      ['P:\\FALSO\\PASTA FEITA A MAO', ''],
      ['', 'P:\\FALSO\\PASTA FEITA A MAO'],
    ]);
    // o caminho igual ao automático é o automático
    const igual = await ana('/api/filmes/pastas/recOutro01', { method: 'PUT', body: JSON.stringify({ saida: outro.saida }) });
    expect((await igual.json()).pastas.caminhos.saida.aMao).toBeNull();
    expect(pedidosAoTrello.filter((p) => !p.startsWith('GET'))).toEqual([]);
  });

  it('o à mão com tokens: o PUT guarda e devolve o cru para editar, mostra o resolvido, e gravar o mesmo não vira mudança', async () => {
    const { db, app, ana } = await preparado();
    await app.pastasDosFilmesProntas;
    darPapel(db as never, 'ana@empresa.com', 'admin');
    expect((await ana('/api/filmes/regra-dos-caminhos', { method: 'PUT', body: JSON.stringify(REGRA) })).status).toBe(200);
    const CRU = 'P:\\FALSO\\_{letra}_\\{atracao}';
    const RESOLVIDO = 'P:\\FALSO\\_F_\\O FILME NOVO';
    const auto = pela('F', 'O FILME NOVO (2024)');
    const pedir = async (projeto: string) => (await ana('/api/filmes/pastas/recOutro01', { method: 'PUT', body: JSON.stringify({ projeto }) })).json();
    expect(await pedir(CRU)).toEqual({ pastas: { ...naFicha(RESOLVIDO, auto.saida, { projeto: CRU }) }, antes: { projeto: '' }, depois: { projeto: CRU } });
    // o mesmo de novo (com espaços em volta): antes e depois iguais, e o histórico não ganha linha
    expect(await pedir(` ${CRU} `)).toMatchObject({ antes: { projeto: CRU }, depois: { projeto: CRU } });
    // a regra escrita à mão dá o automático: é o automático
    expect(await pedir(REGRA.projeto)).toMatchObject({ pastas: { caminhos: { projeto: { caminho: auto.projeto, aMao: null } } }, antes: { projeto: CRU }, depois: { projeto: '' } });
    const { historico } = (await (await ana('/api/filmes/cadastro/recOutro01')).json()) as { historico: { campo: string; antes: string; depois: string }[] };
    expect(historico.filter((m) => m.campo === 'projeto').map((m) => [m.antes, m.depois])).toEqual([
      [CRU, ''],
      ['', CRU],
    ]);
    // a agenda leva o cru (o que o lápis edita) e o resolvido (o que se vê)
    await pedir(CRU);
    const banco = ((await (await ana('/api/filmes/banco')).json()) as Banco).filmes.find((f) => f.id === 'recOutro01')!;
    expect(banco.caminhos!.projeto).toEqual({ caminho: RESOLVIDO, aMao: CRU });
    expect(banco.projeto.win).toBe(RESOLVIDO);
  });

  it('o pedido sem o Projeto nem a Saída é recusado, e o filme fora do cadastro dá 404', async () => {
    const { db, app, ana } = await preparado();
    await app.pastasDosFilmesProntas;
    darPapel(db as never, 'ana@empresa.com', 'admin');
    expect((await ana('/api/filmes/pastas/recOutro01', { method: 'PUT', body: JSON.stringify({ projeto: 3 }) })).status).toBe(400);
    expect((await ana('/api/filmes/pastas/recNaoExiste', { method: 'PUT', body: JSON.stringify({ projeto: 'P:\\X' }) })).status).toBe(404);
    expect((await ana('/api/filmes/pastas/recOutro01')).status).toBe(405);
  });
});
