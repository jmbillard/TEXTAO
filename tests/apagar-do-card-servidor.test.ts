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

/* Apagar no card aberto e a marca "fora do Trello" (#297), pela API, com o Teable e o Trello de mentira (nomes, cards
   e praças inventados). Apagar vale para quem mexe nos cards da praça; só no PROMeiro, a linha do Teable fica e o card
   sai da tela; o desfazer devolve. Com o Trello, o card sai de lá só depois do prazo do desfazer, pelo Apagar das
   Duplicadas (a cópia no Registro). O card apagado ou arquivado direto no Trello ganha a marca, sem webhook. */

const DIA = 86_400_000;
const ha = (n: number) => new Date(Date.now() - n * DIA).toISOString();
const card = (n: number) => `c0ffee${String(n).padStart(18, '0')}`;
const registro = (id: string, fields: Record<string, unknown>) => ({ id, fields });
const NOMES = { ARTE_producao: 'arte_producao_pg', exibicoes: 'exibicoes_pg', designers: 'designers_pg' };
const ENV = { TRELLO_AVISO: '0', CADASTRO_ADMINS: 'chefe@empresa.com', ...TEABLE_FALSO, TEABLE_PG_URL: 'postgres://falso', TEABLE_PG_ESQUEMA: 'bseFalso', TRELLO_KEY: 'chave-falsa', TRELLO_TOKEN: 'token-falso-do-trello', TRELLO_LISTA_SP: 'entradaSP', TRELLO_SAIDA_SP: 'saidaSP', TRELLO_LISTA_RJ: 'entradaRJ', TRELLO_SAIDA_RJ: 'saidaRJ', TRELLO_QUADRO: 'quadroFalso' };

let parar: (() => Promise<void>) | null = null;
afterEach(async () => {
  await parar?.();
  parar = null;
});

type Card = { id: string; claquete: string; praca: string; foraDoTrello?: boolean };

async function preparado() {
  const pedidosAoTrello: string[] = [];
  // o estado de cada card no Trello de mentira: no quadro, arquivado ou apagado
  const noTrello = new Map<string, 'aberto' | 'arquivado' | 'apagado'>([
    [card(1), 'aberto'],
    [card(2), 'aberto'],
  ]);
  const db = abrirBanco(':memory:');
  const linhas = [
    registro('recSP', { card_ID: card(1), claquete: 'Novela Sinfonia 20/12 SP', praca: 'SP', status: '["ENTRADA"]', designers: '[]', artes: 'HOJE', data_entrada: ha(1), __last_modified_time: ha(1) }),
    registro('recRJ', { card_ID: card(2), claquete: 'Festa na Praça 21/12 RJ', praca: 'RJ', status: '["ENTRADA"]', designers: '[]', artes: 'HOJE', data_entrada: ha(1), __last_modified_time: ha(1) }),
  ];
  const teable = teableFalso(NOMES, {
    registros: {
      ARTE_producao: linhas,
      exibicoes: [],
      designers: [registro('recAna', { designer: 'Ana Souza', email: 'ana@empresa.com', designer_ID: 'membroAna', status: 'ativo' })],
    },
  });
  const buscar = async (endereco: string, init: RequestInit = {}) => {
    const url = new URL(endereco);
    const metodo = init.method ?? 'GET';
    pedidosAoTrello.push(`${metodo} ${url.pathname}`);
    const doCard = /^\/1\/cards\/([0-9a-f]{24})$/.exec(url.pathname);
    if (doCard) {
      const estado = noTrello.get(doCard[1]) ?? 'apagado';
      if (metodo === 'DELETE') {
        noTrello.set(doCard[1], 'apagado');
        return Response.json({});
      }
      if (estado === 'apagado') return new Response('The requested resource was not found.', { status: 404 });
      return Response.json({ id: doCard[1], closed: estado === 'arquivado', checklists: [] });
    }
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
  const chefe = como('chefe@empresa.com');
  const naTela = async (): Promise<Card[]> => {
    const r = (await (await chefe('/api/producoes/por-praca')).json()) as { blocos: { colunas: Record<string, Card[]> }[] };
    return r.blocos.flatMap((b) => Object.values(b.colunas).flat());
  };
  const idDe = async (praca: string) => (await naTela()).find((c) => c.praca === praca)!.id;
  const post = (quem: ReturnType<typeof como>, caminho: string, corpo: unknown) => quem(caminho, { method: 'POST', body: JSON.stringify(corpo) });
  const deletes = () => pedidosAoTrello.filter((p) => p.startsWith('DELETE /1/cards/'));
  return { app, db, como, chefe, naTela, idDe, post, deletes, noTrello, linhas };
}

describe('apagar no card aberto (#297)', () => {
  it('só quem mexe nos cards da praça apaga (o servidor recusa os outros)', async () => {
    const { db, como, idDe, post, naTela } = await preparado();
    darPapel(db, 'ana@empresa.com', 'designer');
    db.prepare('UPDATE usuarios SET pracas = ? WHERE email = ?').run('["SP"]', 'ana@empresa.com');
    darPapel(db, 'edu@empresa.com', 'editor');
    const rj = await idDe('RJ');
    const sp = await idDe('SP');
    const recusa = await post(como('ana@empresa.com'), '/api/producoes/apagar', { producao: rj });
    expect(recusa.status).toBe(403);
    expect((await recusa.json()).erro).toMatch(/RJ/);
    expect((await post(como('edu@empresa.com'), '/api/producoes/apagar', { producao: sp })).status).toBe(403);
    expect((await naTela()).length).toBe(2);
    expect((await post(como('ana@empresa.com'), '/api/producoes/apagar', { producao: sp })).status).toBe(200);
    expect((await naTela()).map((c) => c.praca)).toEqual(['RJ']);
  });

  it('só no PROMeiro: sai da tela, da busca e do card aberto, a linha do Teable fica e o desfazer devolve igual', async () => {
    const { chefe, idDe, post, naTela, deletes, linhas, app } = await preparado();
    const sp = await idDe('SP');
    const antes = (await naTela()).find((c) => c.id === sp);
    const r = await post(chefe, '/api/producoes/apagar', { producao: sp, trello: false });
    expect(await r.json()).toMatchObject({ feito: true, trello: false });
    expect((await naTela()).some((c) => c.id === sp)).toBe(false);
    expect((await chefe(`/api/producoes/aberta?producao=${sp}`)).status).toBe(404);
    expect(((await (await chefe('/api/producoes/busca?q=sinfonia')).json()) as { cards: Card[] }).cards).toEqual([]);
    // a releitura do Teable não traz de volta: a linha continua lá
    await app.relerAProducao();
    expect((await naTela()).some((c) => c.id === sp)).toBe(false);
    expect(linhas.some((l) => l.id === 'recSP')).toBe(true);
    expect((await post(chefe, '/api/producoes/devolver', { producao: sp })).status).toBe(200);
    expect((await naTela()).find((c) => c.id === sp)).toEqual(antes);
    expect(deletes()).toEqual([]);
  });

  it('com o Trello: nada sai de lá antes do prazo; o desfazer cancela; passado o prazo, sai e a cópia vai ao Registro', async () => {
    const { app, chefe, idDe, post, naTela, deletes, noTrello } = await preparado();
    const sp = await idDe('SP');
    expect(await (await post(chefe, '/api/producoes/apagar', { producao: sp, trello: true })).json()).toMatchObject({ feito: true, trello: true });
    expect(deletes()).toEqual([]);
    expect((await post(chefe, '/api/producoes/devolver', { producao: sp })).status).toBe(200);
    // o desfeito não vai ao Trello nem quando o prazo passar
    expect(await app.apagarNoTrelloAgora(sp)).toBeNull();
    expect(deletes()).toEqual([]);
    expect((await naTela()).some((c) => c.id === sp)).toBe(true);

    await post(chefe, '/api/producoes/apagar', { producao: sp, trello: true });
    expect(await app.apagarNoTrelloAgora(sp)).toMatchObject({ ok: true });
    expect(deletes()).toEqual([`DELETE /1/cards/${card(1)}`]);
    expect(noTrello.get(card(1))).toBe('apagado');
    // a cópia no Registro das Duplicadas, recriável
    const { registro } = (await (await chefe('/api/duplicadas/registro')).json()) as { registro: { acao: string; card: string; estado: string; fica: string | null; claquete: string }[] };
    expect(registro[0]).toMatchObject({ acao: 'apagar', card: card(1), estado: 'feito', fica: null, claquete: 'Novela Sinfonia 20/12 SP' });
    const copia = await (await chefe(`/api/duplicadas/copia?id=${(registro[0] as unknown as { id: number }).id}`)).json();
    expect(copia.copia).toMatchObject({ card: card(1), praca: 'SP', fica: null, producaoDaArte: expect.anything() });
    // depois que saiu do Trello, o desfazer não volta mais por aqui
    expect((await post(chefe, '/api/producoes/devolver', { producao: sp })).status).toBe(409);
    expect((await naTela()).some((c) => c.id === sp)).toBe(false);
  });
});

describe('o card fora do Trello (#297)', () => {
  it('apagado ou arquivado direto no Trello: a leitura de abrir o card põe a marca no lugar do link, e o Apagar não oferece o Trello', async () => {
    const { chefe, idDe, post, naTela, deletes, noTrello, app } = await preparado();
    const sp = await idDe('SP');
    const rj = await idDe('RJ');
    const aberta = async (id: string) => (await (await chefe(`/api/producoes/aberta?producao=${id}`)).json()) as { trello: string | null; foraDoTrello?: boolean };
    expect(await aberta(sp)).toMatchObject({ trello: `https://trello.com/c/${card(1)}` });
    expect((await aberta(sp)).foraDoTrello).toBeUndefined();
    noTrello.set(card(1), 'apagado');
    noTrello.set(card(2), 'arquivado');
    // a releitura dos checklists (a que já existe) também vê
    await app.releituraDosChecklists();
    expect(await aberta(sp)).toMatchObject({ trello: null, foraDoTrello: true });
    expect(await aberta(rj)).toMatchObject({ trello: null, foraDoTrello: true });
    expect((await naTela()).every((c) => c.foraDoTrello)).toBe(true);
    // o card continua nas Produções até alguém apagar; o Apagar é só no PROMeiro
    expect(await (await post(chefe, '/api/producoes/apagar', { producao: sp, trello: true })).json()).toMatchObject({ trello: false });
    expect(await app.apagarNoTrelloAgora(sp)).toBeNull();
    expect(deletes()).toEqual([]);
    // o card desarquivado no Trello perde a marca na leitura seguinte
    noTrello.set(card(2), 'aberto');
    await app.releituraDosChecklists();
    expect(await aberta(rj)).toMatchObject({ trello: `https://trello.com/c/${card(2)}` });
  });
});
