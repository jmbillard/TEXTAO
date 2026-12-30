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
import { criarProducoes } from '../servidor/producoes.mjs';
// @ts-expect-error módulo JS sem tipos
import { criarFilmeDoAnexo } from '../servidor/filme-do-anexo.mjs';

/* #283: o card de atração da sessão (o do IBMS) com o card do filme anexado no Trello mostra o pôster desse filme. O
   PROMeiro lê o anexo na leitura do card que o card aberto já faz (o id ou o shortLink do card do filme), acha o filme
   pela Produção do card do filme e guarda só o vínculo: a atração continua a da sessão, nada é escrito no Trello e
   nada vira anexo no PROMeiro. O card do próprio filme (o da prévia) não ganha o vínculo de outro; o card com vários
   filmes anexados fica sem pôster. */

const DIA = 86_400_000;
const ha = (n: number) => new Date(Date.now() - n * DIA).toISOString();
const card = (n: number) => `c0ffee${String(n).padStart(18, '0')}`;
const registro = (id: string, fields: Record<string, unknown>) => ({ id, fields });
const NOMES = { ARTE_producao: 'arte_producao_pg', exibicoes: 'exibicoes_pg', designers: 'designers_pg', atracoes: 'atracoes_pg' };
const ENV = { CADASTRO_ADMINS: 'chefe@empresa.com', ...TEABLE_FALSO, TEABLE_PG_URL: 'postgres://falso', TEABLE_PG_ESQUEMA: 'bseFalso', TRELLO_KEY: 'chave-falsa', TRELLO_TOKEN: 'token-falso-do-trello', TRELLO_LISTA_SP: 'entradaSP', TRELLO_SAIDA_SP: 'saidaSP', TRELLO_QUADRO: 'quadroFalso' };

// os cards (fictícios): a sessão com o card do filme anexado pelo shortLink, a sessão com dois filmes anexados e a novela
const SESSAO = card(73);
const DOIS = card(74);
const NOVELA = card(31);
// os cards dos filmes (os da prévia): o de Shrek (shortLink ShRk1234) e o de outro filme
const DO_SHREK = card(72);
const DO_OUTRO = card(75);
const linhas = () => [
  registro('recSessao', { card_ID: SESSAO, claquete: 'SESSÃO DE SÁBADO 26/12 SP', status: '["PRODUZINDO"]', designers: '["Ana Souza"]', artes: 'TÍTULO', data_entrada: ha(1), __last_modified_time: ha(1) }),
  registro('recDois', { card_ID: DOIS, claquete: 'SESSÃO DE SÁBADO 19/12 SP', status: null, designers: null, artes: 'TÍTULO', data_entrada: ha(1), __last_modified_time: ha(1) }),
  registro('recNovela', { card_ID: NOVELA, claquete: 'Novela Sinfonia 20/12 SP', status: null, designers: null, artes: 'HOJE', data_entrada: ha(2), __last_modified_time: ha(2) }),
];
const ANEXOS: Record<string, { url: string }[]> = {
  [SESSAO]: [{ url: 'https://trello.com/1/cards/x/attachments/y/download/roteiro.pdf' }, { url: 'https://trello.com/c/ShRk1234/57-shrek-2001' }],
  [DOIS]: [{ url: `https://trello.com/c/${DO_SHREK}` }, { url: `https://trello.com/c/${DO_OUTRO}` }],
  // o card do filme com o card da sessão anexado (o caminho de volta): não vira vínculo
  [DO_SHREK]: [{ url: `https://trello.com/c/${SESSAO}` }],
};
const SHORT_LINKS: Record<string, string> = { ShRk1234: DO_SHREK };

type Pedido = { metodo: string; caminho: string; consulta: Record<string, string> };
function trelloFalso() {
  const pedidos: Pedido[] = [];
  const buscar = async (endereco: string, init: RequestInit = {}) => {
    const url = new URL(endereco);
    const consulta = Object.fromEntries([...url.searchParams].filter(([k]) => k !== 'key' && k !== 'token'));
    const p = { metodo: init.method ?? 'GET', caminho: url.pathname.replace(/^\/1/, ''), consulta };
    pedidos.push(p);
    const doCard = /^\/cards\/([A-Za-z0-9]+)$/.exec(p.caminho);
    if (p.metodo === 'GET' && doCard) {
      const id = SHORT_LINKS[doCard[1]] ?? doCard[1];
      if (!/^[0-9a-f]{24}$/.test(id)) return new Response('não existe', { status: 404 });
      return Response.json({ id, closed: false, checklists: [], ...(consulta.attachments === 'true' ? { attachments: ANEXOS[id] ?? [] } : {}) });
    }
    if (p.metodo === 'GET' && /\/checklists$/.test(p.caminho)) return Response.json([]);
    if (p.metodo === 'GET' && p.caminho.startsWith('/boards/')) return Response.json([]);
    return Response.json({});
  };
  return { pedidos, buscar };
}

let parar: (() => Promise<void>) | null = null;
afterEach(async () => {
  await parar?.();
  parar = null;
});

type Card = { id: string; claquete: string; atracao: string; praca: string; poster?: string; filme?: boolean; daPrevia?: boolean };
type Banco = { prepare: (sql: string) => { run: (...a: unknown[]) => unknown } };

async function preparado() {
  const t = trelloFalso();
  const db = abrirBanco(':memory:') as Banco;
  const teable = teableFalso(NOMES, { registros: { ARTE_producao: linhas(), exibicoes: [], designers: [], atracoes: [] } });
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
  // os cards dos filmes, da prévia (o PROMeiro guarda a Produção deles com o filme)
  const agora = new Date().toISOString();
  const doFilme = db.prepare("INSERT INTO producoes (id, claquete, praca, etapa, designers, artes, card_id, filme_id, filme_titulo, card_de_filme, criada_em, atualizada_em) VALUES (?, ?, 'SP', 'entrada', '[]', '[]', ?, ?, ?, 1, ?, ?)");
  doFilme.run('p-shrek', 'SESSÃO DE SÁBADO 26/12 - SHREK (2001)', DO_SHREK, 'recShrek01', 'SHREK (2001)', agora, agora);
  doFilme.run('p-outro', 'SUPERCINE 19/12 - OUTRO FILME (2020)', DO_OUTRO, 'recOutro01', 'OUTRO FILME (2020)', agora, agora);
  const base = `http://localhost:${(servidor.address() as { port: number }).port}`;
  const ana = (caminho: string) => fetch(base + caminho, { headers: { 'cf-access-authenticated-user-email': 'ana@empresa.com' } });
  const cards = async () => ((await (await ana('/api/producoes/por-praca')).json()) as { blocos: { colunas: Record<string, Card[]> }[] }).blocos.flatMap((b) => Object.values(b.colunas).flat());
  const daClaquete = async (inicio: string) => (await cards()).find((c) => c.claquete.startsWith(inicio))!;
  const abrir = async (id: string) => ((await (await ana(`/api/producoes/aberta?producao=${id}`)).json()) as { card: Card }).card;
  return { t, cards, daClaquete, abrir };
}

describe('o pôster do filme anexado ao card da atração da sessão (#283)', () => {
  it('abrir o card da sessão lê o anexo (pelo shortLink) e o card ganha o pôster do filme; o card continua da sessão', async () => {
    const { t, daClaquete, abrir } = await preparado();
    const sessao = await daClaquete('SESSÃO DE SÁBADO 26/12 SP');
    const aberto = await abrir(sessao.id);
    expect(aberto.poster).toBe('/api/filmes/poster/recShrek01');
    // o filme é só o vínculo (#282): o card continua da sessão, na praça dele, e não vira card de filme
    expect(aberto).toMatchObject({ praca: 'SP', filme: true });
    expect(aberto.daPrevia).toBeUndefined();
    // na lista também, depois de aberto
    expect((await daClaquete('SESSÃO DE SÁBADO 26/12 SP')).poster).toBe('/api/filmes/poster/recShrek01');
    // nada escrito no Trello: só leituras (o card com os anexos e o id do shortLink)
    expect(t.pedidos.filter((p) => p.metodo !== 'GET')).toEqual([]);
    expect(t.pedidos.some((p) => p.caminho === `/cards/${SESSAO}` && p.consulta.attachments === 'true')).toBe(true);
  });

  it('o card com dois filmes anexados fica sem filme e sem pôster', async () => {
    const { daClaquete, abrir } = await preparado();
    const dois = await daClaquete('SESSÃO DE SÁBADO 19/12 SP');
    const aberto = await abrir(dois.id);
    expect(aberto.poster).toBeUndefined();
    expect(aberto.filme).toBeUndefined();
  });

  it('o card do próprio filme (o da prévia) não ganha o vínculo de outro card anexado; o card sem anexo fica como está', async () => {
    const { cards, daClaquete, abrir } = await preparado();
    const shrek = (await cards()).find((c) => c.id === 'p-shrek')!;
    expect((await abrir(shrek.id)).poster).toBe('/api/filmes/poster/recShrek01');
    const novela = await daClaquete('Novela Sinfonia');
    const aberta = await abrir(novela.id);
    expect(aberta.poster).toBeUndefined();
    expect(aberta.filme).toBeUndefined();
  });
});

describe('o card de filme com vários filmes (#283)', () => {
  it('o card da semana (as exibições de vários filmes) perde o filme guardado antes: sem filme e sem pôster', () => {
    const db = abrirBanco(':memory:');
    const producoes = criarProducoes(db);
    const agora = new Date().toISOString();
    db.prepare("INSERT INTO producoes (id, claquete, praca, etapa, designers, artes, card_id, filme_id, filme_titulo, card_de_filme, criada_em, atualizada_em) VALUES ('p-semana', 'SESSÃO DA TARDE 30/11 A 04/12 - TÍTULOS', 'SP', 'entrada', '[]', '[]', ?, 'recFlores01', 'FLORES DE AÇO (2012)', 1, ?, ?)").run(card(80), agora, agora);
    const doCard = { cardId: card(80), claquete: 'SESSÃO DA TARDE 30/11 A 04/12 - TÍTULOS', praca: 'SP', etapa: 'entrada', marcador: '', designers: [], artes: [], artesMarcadas: [], entradaEm: null, exibicaoEm: null, filmeId: null, filmeTitulo: null, arquivada: false, prioridade: null, etiquetas: [] };
    // sem a marca dos vários filmes (a exibição que não trouxe o filme), o filme guardado fica
    producoes.dosCardsDeFilme([{ producao: doCard, criar: false }], agora);
    expect(producoes.uma('p-semana').filmeId).toBe('recFlores01');
    producoes.dosCardsDeFilme([{ producao: { ...doCard, variosFilmes: true }, criar: false }], agora);
    expect(producoes.uma('p-semana')).toMatchObject({ filmeId: null, filmeTitulo: null });
  });
});

describe('o filme pela grade segue a ordem da atração (#648)', () => {
  const DIA_NO_AR = '2026-12-26';
  const grade = ['Sessão Escolhida', 'Sessão do Roteiro', 'Sessão da Claquete'].map((sessao) => ({ sessao, dia: DIA_NO_AR, filme: { id: `rec ${sessao}`, titulo: `Filme da ${sessao}` } }));

  /** O título do filme ligado pela grade à Produção com esta escolhida e este Roteiro, ou null. */
  async function ligado(escolhida: string | null, programa: string) {
    let titulo: string | null = null;
    const producoes = {
      uma: () => ({ atracao: escolhida, claquete: 'SESSÃO INVENTADA 26/12', exibicaoEm: null }),
      roteiroDe: () => ({ meta: { programa, dataExibicao: DIA_NO_AR } }),
      ligarOFilme: (_id: string, filme: { titulo: string }) => !!(titulo = filme.titulo),
      desligarOFilme: () => false,
    };
    const trello = () => ({ exibicoesDoDia: async () => grade, atracaoDaClaquete: async () => 'Sessão da Claquete' });
    await criarFilmeDoAnexo({ producoes, trello }).pelaGrade('p', new Date('2026-12-20T12:00:00Z'));
    return titulo;
  }

  it('a escolhida no card, depois a do Roteiro, depois a da claquete', async () => {
    expect(await ligado('Sessão Escolhida', 'Sessão do Roteiro')).toBe('Filme da Sessão Escolhida');
    expect(await ligado(null, 'Sessão do Roteiro')).toBe('Filme da Sessão do Roteiro');
    expect(await ligado(null, '')).toBe('Filme da Sessão da Claquete');
  });

  it('a atração desligada vale: não liga o filme pelo Roteiro nem pela claquete', async () => {
    expect(await ligado('', 'Sessão do Roteiro')).toBeNull();
  });
});
