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

/* #315: o espelho do Projeto e do Output de cada filme (a tabela dos filmes do PROMeiro, #312) em dois campos de texto
   da tabela filmes do Teable, ligados pelo nome na Configuração › Filmes. Só o Teable de mentira: filmes, servidores e
   campos inventados. */

type Linha = { id: string; fields: Record<string, unknown> };
const registro = (id: string, fields: Record<string, unknown>): Linha => ({ id, fields });
const NOMES = { ARTE_producao: 'arte_producao_pg', exibicoes: 'exibicoes_pg', designers: 'designers_pg', atracoes: 'atracoes_pg', filmes: 'filmes_pg' };
const ENV = { CADASTRO_ADMINS: 'chefe@empresa.com', ...TEABLE_FALSO, TEABLE_PG_URL: 'postgres://falso', TEABLE_PG_ESQUEMA: 'bseFalso', TRELLO_KEY: 'chave-falsa', TRELLO_TOKEN: 'token-falso-do-trello', TRELLO_LISTA_SP: 'entradaSP', TRELLO_SAIDA_SP: 'saidaSP', TRELLO_QUADRO: 'quadroFalso' };
const PROJETO = '\\\\vfx-falso\\FILMES\\TITULOS\\_S_\\SHREK (2001)';
const SAIDA = '\\\\out-falso\\ARTE RJ\\FILMES\\TITULOS\\_S_\\SHREK (2001)';
// os campos que o usuário cria à mão no Teable (texto), e um de fórmula, como os de hoje
const CAMPOS_DOS_FILMES = [
  { name: 'projeto_promeiro', type: 'singleLineText' },
  { name: 'saida_promeiro', type: 'longText' },
  { name: 'projeto da formula', type: 'formula' },
];

let parar: (() => Promise<void>) | null = null;
afterEach(async () => {
  await parar?.();
  parar = null;
});

async function preparado({ env = {}, fora = false }: { env?: Record<string, string>; fora?: boolean } = {}) {
  const db = abrirBanco(':memory:') as { prepare: (sql: string) => { run: (...a: unknown[]) => unknown; get: (...a: unknown[]) => unknown; all: (...a: unknown[]) => unknown[] } };
  const filmes = [
    registro('recShrek01', { titulo: 'SHREK', ano_de_producao: 2001, nome_da_pasta: 'SHREK (2001)', projeto_win: PROJETO, output_win: SAIDA }),
    registro('recOutro01', { titulo: 'O FILME NOVO', ano_de_producao: 2024, nome_da_pasta: '', projeto_win: '', output_win: '' }),
  ];
  const teable = teableFalso(NOMES, {
    campos: { filmes: CAMPOS_DOS_FILMES },
    registros: { ARTE_producao: [], exibicoes: [], designers: [], atracoes: [], filmes },
  });
  // a escrita do espelho cai, quando o teste pede
  if (fora) teable.estado.falhar = (metodo: string, caminho: string) => metodo === 'PATCH' && caminho.includes('tblFalso_bseFalso_filmes');
  // o Trello de mentira; o que é do Teable (a escrita pela API) vai ao Teable de mentira
  const buscar = async (endereco: string, init?: RequestInit) => (String(endereco).startsWith(TEABLE_FALSO.TEABLE_URL) ? teable(endereco, init) : Response.json([]));
  const app = criarApp({ db, env: { ...ENV, ...env }, buscarNoTeable: teable, abrirPg: teable.abrirPg, cadastros: (e: Record<string, string>) => criarCadastros(e, { buscar: teable }), trello: (e: unknown, deps: Record<string, unknown>) => criarTrello(e, { ...deps, buscar }) });
  const servidor = createServer(app);
  await new Promise<void>((ok) => servidor.listen(0, ok));
  parar = async () => {
    await app.fechar();
    await new Promise<void>((ok) => servidor.close(() => ok()));
  };
  await app.tabelasProntas;
  await app.pastasDosFilmesProntas;
  await app.espelhoDosFilmes.ocioso();
  darPapel(db as never, 'ana@empresa.com', 'admin');
  const base = `http://localhost:${(servidor.address() as { port: number }).port}`;
  const ana = (caminho: string, init: RequestInit = {}) => fetch(base + caminho, { ...init, headers: { 'cf-access-authenticated-user-email': 'ana@empresa.com', 'content-type': 'application/json', ...init.headers } });
  const ligar = (corpo: Record<string, string>) => ana('/api/filmes/espelho-no-teable', { method: 'PUT', body: JSON.stringify(corpo) });
  const escritas = () => teable.estado.pedidos.filter((p: string) => p.startsWith('PATCH') && p.includes('tblFalso_bseFalso_filmes'));
  return { db, app, ana, ligar, filmes, teable, escritas };
}

const doFilme = (filmes: Linha[], id: string) => filmes.find((f) => f.id === id)!.fields;

describe('o espelho dos caminhos dos filmes no Teable (#315)', () => {
  it('sem os campos ligados, nada vai ao Teable e nada quebra', async () => {
    const { ana, escritas, filmes, db } = await preparado();
    expect(escritas()).toEqual([]);
    expect(db.prepare('SELECT COUNT(*) AS n FROM filmes_pastas').get()).toEqual({ n: 2 });
    expect(doFilme(filmes, 'recShrek01')).not.toHaveProperty('projeto_promeiro');
    const secao = await (await ana('/api/filmes/espelho-no-teable')).json();
    expect(secao).toMatchObject({ campos: [{ id: 'projeto', nome: '', campo: '' }, { id: 'saida', nome: '', campo: '' }], sugeridos: { projeto: 'projeto_promeiro', saida: 'saida_promeiro' }, inteiro: null });
  });

  it('a conferência: o campo tem de existir e ser de texto; o que não passa é recusado e nada muda', async () => {
    const { ligar, ana, escritas } = await preparado();
    const naoExiste = await ligar({ projeto: 'projeto_que_nao_ha', saida: 'saida_promeiro' });
    expect(naoExiste.status).toBe(422);
    expect((await naoExiste.json()).erro).toBe('Projeto: "projeto_que_nao_ha" não existe na tabela filmes do Teable.');
    const formula = await ligar({ projeto: 'projeto da formula', saida: 'saida_promeiro' });
    expect(formula.status).toBe(422);
    expect((await formula.json()).erro).toBe('Projeto: "projeto da formula" não é de texto (é fórmula).');
    const repetido = await ligar({ projeto: 'projeto_promeiro', saida: 'PROJETO_PROMEIRO' });
    expect(repetido.status).toBe(422);
    expect((await (await ana('/api/filmes/espelho-no-teable')).json()).campos.map((c: { nome: string }) => c.nome)).toEqual(['', '']);
    expect(escritas()).toEqual([]);
  });

  it('só quem tem a permissão de filmes liga o espelho', async () => {
    const { db, ligar } = await preparado();
    darPapel(db as never, 'ana@empresa.com', 'convidado');
    expect((await ligar({ projeto: 'projeto_promeiro', saida: 'saida_promeiro' })).status).toBe(403);
  });

  it('ligados, a primeira vez espelha todos os filmes (uma vez), pelo nome do campo como está no Teable', async () => {
    const { ligar, app, filmes, escritas, ana } = await preparado();
    const r = await ligar({ projeto: 'Projeto_Promeiro', saida: ' saida_promeiro ' });
    expect(r.status).toBe(200);
    expect((await r.json()).campos).toMatchObject([{ id: 'projeto', nome: 'projeto_promeiro', campo: 'projeto_promeiro' }, { id: 'saida', nome: 'saida_promeiro', campo: 'saida_promeiro' }]);
    await app.espelhoDosFilmes.ocioso();
    expect(doFilme(filmes, 'recShrek01')).toMatchObject({ projeto_promeiro: PROJETO, saida_promeiro: SAIDA, projeto_win: PROJETO });
    expect(doFilme(filmes, 'recOutro01')).toMatchObject({ projeto_promeiro: '', saida_promeiro: '' });
    // um PATCH de vários registros; ligar de novo os mesmos campos não espelha tudo outra vez
    expect(escritas()).toEqual(['PATCH /api/table/tblFalso_bseFalso_filmes/record']);
    expect((await ligar({ projeto: 'projeto_promeiro', saida: 'saida_promeiro' })).status).toBe(200);
    await app.espelhoDosFilmes.ocioso();
    expect(escritas()).toHaveLength(1);
    expect((await (await ana('/api/filmes/espelho-no-teable')).json()).inteiro).toMatchObject({ filmes: 2 });
  });

  it('ligados, cada gravação vai ao Teable: completar pela regra, o filme novo e o título mudado pela ficha', async () => {
    const { ligar, app, filmes, ana, db } = await preparado();
    await ligar({ projeto: 'projeto_promeiro', saida: 'saida_promeiro' });
    await app.espelhoDosFilmes.ocioso();
    // completar pela regra: o filme sem pasta ganha as da regra, e o Teable também
    const regra = { projeto: '\\\\vfx-falso\\FILMES\\_{letra}_\\{atracao} ({ano_producao})', saida: '\\\\out-falso\\FILMES\\_{letra}_\\{atracao} ({ano_producao})' };
    expect((await ana('/api/filmes/regra-dos-caminhos', { method: 'PUT', body: JSON.stringify(regra) })).status).toBe(200);
    await app.espelhoDosFilmes.ocioso();
    expect(doFilme(filmes, 'recOutro01')).toMatchObject({ projeto_promeiro: '\\\\vfx-falso\\FILMES\\_F_\\O FILME NOVO (2024)', saida_promeiro: '\\\\out-falso\\FILMES\\_F_\\O FILME NOVO (2024)' });
    // o filme novo, gravado quando o card do filme o pede (pela regra)
    filmes.push(registro('recNovo0001', { titulo: 'A VOLTA DO TESTE', ano_de_producao: 2025, projeto_win: '', output_win: '' }));
    const agora = new Date().toISOString();
    db.prepare("INSERT INTO producoes (id, claquete, praca, etapa, designers, artes, card_id, filme_id, filme_titulo, card_de_filme, criada_em, atualizada_em) VALUES ('p-novo', 'SESSÃO DE SÁBADO 26/12 - A VOLTA DO TESTE (2025)', 'FILMES', 'entrada', '[]', '[]', 'c0ffee000000000000000072', 'recNovo0001', 'A VOLTA DO TESTE (2025)', 1, ?, ?)").run(agora, agora);
    expect((await ana('/api/producoes/aberta?producao=p-novo')).status).toBe(200);
    await app.espelhoDosFilmes.ocioso();
    expect(doFilme(filmes, 'recNovo0001')).toMatchObject({ projeto_promeiro: '\\\\vfx-falso\\FILMES\\_V_\\A VOLTA DO TESTE (2025)', saida_promeiro: '\\\\out-falso\\FILMES\\_V_\\A VOLTA DO TESTE (2025)' });
    // #518: o título mudado pela ficha muda o caminho automático, e o Teable recebe o novo
    expect((await ana('/api/filmes/cadastro/recOutro01', { method: 'PATCH', body: JSON.stringify({ titulo: 'O OUTRO NOME' }) })).status).toBe(200);
    await app.espelhoDosFilmes.ocioso();
    expect(doFilme(filmes, 'recOutro01')).toMatchObject({ titulo: 'O OUTRO NOME', projeto_promeiro: '\\\\vfx-falso\\FILMES\\_O_\\O OUTRO NOME (2024)', saida_promeiro: '\\\\out-falso\\FILMES\\_O_\\O OUTRO NOME (2024)' });
    // o caminho à mão (o do cadastro, diferente da regra) não muda com o título: nada vai ao Teable
    doFilme(filmes, 'recShrek01').projeto_promeiro = 'mexido no Teable';
    expect((await ana('/api/filmes/cadastro/recShrek01', { method: 'PATCH', body: JSON.stringify({ titulo: 'SHREK 2' }) })).status).toBe(200);
    await app.espelhoDosFilmes.ocioso();
    expect(doFilme(filmes, 'recShrek01')).toMatchObject({ titulo: 'SHREK 2', projeto_promeiro: 'mexido no Teable', saida_promeiro: SAIDA });
  });

  it('com os campos já ligados na partida, o espelho inteiro vai depois do preenchimento', async () => {
    const { filmes, escritas } = await preparado({ env: { TEABLE_FILMES_CAMPO_PROJETO: 'projeto_promeiro', TEABLE_FILMES_CAMPO_SAIDA: 'saida_promeiro' } });
    expect(escritas()).toHaveLength(1);
    expect(doFilme(filmes, 'recShrek01')).toMatchObject({ projeto_promeiro: PROJETO, saida_promeiro: SAIDA });
  });

  it('o Teable que falha não muda nada no PROMeiro, e o espelho inteiro fica para a próxima vez', async () => {
    const { ligar, app, db, ana, teable, filmes } = await preparado({ fora: true });
    expect((await ligar({ projeto: 'projeto_promeiro', saida: 'saida_promeiro' })).status).toBe(200);
    await app.espelhoDosFilmes.ocioso();
    expect(doFilme(filmes, 'recShrek01')).not.toHaveProperty('projeto_promeiro');
    expect((await (await ana('/api/filmes/espelho-no-teable')).json()).inteiro).toBeNull();
    expect(db.prepare("SELECT projeto FROM filmes_pastas WHERE filme = 'recShrek01'").get()).toEqual({ projeto: PROJETO });
    // o Teable volta: ligar de novo manda todos
    teable.estado.falhar = null;
    expect((await ligar({})).status).toBe(200);
    await app.espelhoDosFilmes.ocioso();
    expect(doFilme(filmes, 'recShrek01')).toMatchObject({ projeto_promeiro: PROJETO, saida_promeiro: SAIDA });
  });

  it('desligar (os nomes vazios): nada mais vai ao Teable', async () => {
    const { ligar, app, escritas, ana } = await preparado({ env: { TEABLE_FILMES_CAMPO_PROJETO: 'projeto_promeiro', TEABLE_FILMES_CAMPO_SAIDA: 'saida_promeiro' } });
    expect((await ligar({ projeto: '', saida: '' })).status).toBe(200);
    const regra = { projeto: '\\\\vfx-falso\\{atracao}', saida: '\\\\out-falso\\{atracao}' };
    await ana('/api/filmes/regra-dos-caminhos', { method: 'PUT', body: JSON.stringify(regra) });
    await app.espelhoDosFilmes.ocioso();
    expect(escritas()).toHaveLength(1);
  });
});
