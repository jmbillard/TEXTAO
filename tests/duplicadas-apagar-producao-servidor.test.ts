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

/* As Duplicadas com as Produções do PROMeiro, pela API, com o Teable e o Trello de mentira (claquetes e cards
   inventados): o card que não existe mais no Trello sai das Duplicadas (a Produção fica), e o Apagar da Produção pela
   lixeira da tela (a Produção sai do PROMeiro e, depois do desfazer, o card sai do Trello; a linha do Teable, o n8n tira). */

const DIA = 86_400_000;
const ha = (n: number) => new Date(Date.now() - n * DIA).toISOString();
const card = (n: number) => `c0ffee${String(n).padStart(18, '0')}`;
const registro = (id: string, fields: Record<string, unknown>) => ({ id, fields });
const NOMES = { ARTE_producao: 'arte_producao_pg', exibicoes: 'exibicoes_pg', designers: 'designers_pg' };
const ENV = { TRELLO_AVISO: '0', CADASTRO_ADMINS: 'chefe@empresa.com', ...TEABLE_FALSO, TEABLE_PG_URL: 'postgres://falso', TEABLE_PG_ESQUEMA: 'bseFalso', TRELLO_KEY: 'chave-falsa', TRELLO_TOKEN: 'token-falso-do-trello', TRELLO_LISTA_SP: 'entradaSP', TRELLO_SAIDA_SP: 'saidaSP', TRELLO_QUADRO: 'quadroFalso' };
const CLAQUETE = 'Virada na Avenida 31/12 SP';

let parar: (() => Promise<void>) | null = null;
afterEach(async () => {
  await parar?.();
  parar = null;
});

type Resumo = { id: string; claquete: string; cards: number };
type Lista = { pendentes: number; casos: Resumo[] };
type CardDoCaso = { id: string; producao: string | null; url: string };

async function preparado(env: Record<string, string> = ENV) {
  const pedidosAoTrello: string[] = [];
  const noTrello = new Map<string, 'aberto' | 'apagado'>([
    [card(1), 'aberto'],
    [card(2), 'aberto'],
  ]);
  const db = abrirBanco(':memory:');
  const linhas = [
    registro('recUm', { card_ID: card(1), claquete: CLAQUETE, praca: 'SP', status: '["ENTRADA"]', designers: '[]', artes: 'HOJE', arquivado: true, data_entrada: ha(2), __last_modified_time: ha(2) }),
    registro('recDois', { card_ID: card(2), claquete: CLAQUETE, praca: 'SP', status: '["ENTRADA"]', designers: '[]', artes: 'HOJE', data_entrada: ha(1), __last_modified_time: ha(1) }),
  ];
  const teable = teableFalso(NOMES, { registros: { ARTE_producao: linhas, exibicoes: [], designers: [] } });
  const buscar = async (endereco: string, init: RequestInit = {}) => {
    // o que é do Teable vai ao Teable de mentira
    if (endereco.startsWith(TEABLE_FALSO.TEABLE_URL)) return teable(endereco, init);
    const url = new URL(endereco);
    const metodo = init.method ?? 'GET';
    pedidosAoTrello.push(`${metodo} ${url.pathname}`);
    const doCard = /^\/1\/cards\/([0-9a-f]{24})$/.exec(url.pathname);
    if (doCard) {
      if (metodo === 'DELETE') {
        noTrello.set(doCard[1], 'apagado');
        return Response.json({});
      }
      if ((noTrello.get(doCard[1]) ?? 'apagado') === 'apagado') return new Response('The requested resource was not found.', { status: 404 });
      return Response.json({ id: doCard[1], closed: false, checklists: [] });
    }
    return Response.json([]);
  };
  const app = criarApp({ db, env, buscarNoTeable: teable, abrirPg: teable.abrirPg, trello: (env: unknown, deps: Record<string, unknown>) => criarTrello(env, { ...deps, buscar }) });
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
  const post = (quem: ReturnType<typeof como>, caminho: string, corpo: unknown) => quem(caminho, { method: 'POST', body: JSON.stringify(corpo) });
  const lista = async () => (await (await chefe('/api/duplicadas')).json()) as Lista;
  const caso = async () => {
    const id = (await lista()).casos.find((c) => c.claquete === CLAQUETE)!.id;
    return (await (await chefe(`/api/duplicadas/caso?id=${encodeURIComponent(id)}`)).json()) as { cards?: CardDoCaso[]; saiuDasDuplicadas?: string };
  };
  const producaoDo = async (n: number) => (await caso()).cards!.find((c) => c.id === card(n))!.producao!;
  const deletes = () => pedidosAoTrello.filter((p) => p.startsWith('DELETE'));
  return { app, db, como, chefe, post, lista, caso, producaoDo, deletes, noTrello, linhas, pedidosAoTrello };
}

describe('o card que não existe mais no Trello sai das Duplicadas', () => {
  it('a marca "fora do Trello" de card apagado (do aviso, da releitura, do card aberto) tira a Produção da dupla', async () => {
    const { chefe, lista, producaoDo, noTrello, app } = await preparado();
    expect((await lista()).casos.map((c) => c.claquete)).toEqual([CLAQUETE]);
    const dois = await producaoDo(2);
    noTrello.set(card(2), 'apagado');
    // a leitura de abrir o card (a que já existia) põe a marca
    await chefe(`/api/producoes/aberta?producao=${dois}`);
    await app.releituraDosChecklists();
    expect((await lista()).casos).toEqual([]);
    // a Produção continua no PROMeiro, sem o link do Trello
    expect(await (await chefe(`/api/producoes/aberta?producao=${dois}`)).json()).toMatchObject({ trello: null, foraDoTrello: true });
  });

  it('o arquivado que a releitura não lê: o caso aberto confere, o 404 vira a marca na Produção e a dupla some', async () => {
    const { chefe, caso, lista, producaoDo, noTrello } = await preparado();
    const um = await producaoDo(1);
    noTrello.set(card(1), 'apagado');
    expect(await caso()).toEqual({ saiuDasDuplicadas: `O card …${card(1).slice(-4)} não existe mais no Trello: a Produção dele saiu das Duplicadas.` });
    expect((await lista()).casos).toEqual([]);
    expect(await (await chefe(`/api/producoes/aberta?producao=${um}`)).json()).toMatchObject({ trello: null, foraDoTrello: true });
  });

  it('sem o Trello configurado, nada muda (nenhuma conferência)', async () => {
    // sem a chave e o token: o PROMeiro sem o conector do Trello (ADR 0013)
    const { caso, noTrello, pedidosAoTrello } = await preparado({ ...ENV, TRELLO_KEY: '', TRELLO_TOKEN: '' });
    noTrello.set(card(1), 'apagado');
    expect((await caso()).cards?.map((c) => c.id)).toEqual([card(1), card(2)]);
    expect(pedidosAoTrello).toEqual([]);
  });
});

describe('apagar a Produção pela lixeira das Duplicadas', () => {
  it('qualquer um que vê as Duplicadas (a manutenção) apaga; o servidor recusa quem não vê', async () => {
    const { db, como, post, producaoDo, lista } = await preparado();
    darPapel(db, 'ana@empresa.com', 'designer');
    const um = await producaoDo(1);
    const recusa = await post(como('ana@empresa.com'), '/api/duplicadas/apagar-producao', { producao: um });
    expect(recusa.status).toBe(403);
    expect((await lista()).casos).toHaveLength(1);
  });

  it('sai na hora das Duplicadas e das Produções; o desfazer devolve sem tocar no Trello; passado o prazo, o card sai do Trello', async () => {
    const { app, chefe, post, producaoDo, lista, deletes, linhas, noTrello } = await preparado();
    const um = await producaoDo(1);
    const r = await post(chefe, '/api/duplicadas/apagar-producao', { producao: um });
    expect(r.status).toBe(200);
    expect(await r.json()).toMatchObject({ feito: true, producao: um, trello: true, teable: true });
    // sobrou uma: a dupla deixa de ser duplicada
    expect((await lista()).casos).toEqual([]);
    expect((await chefe(`/api/producoes/aberta?producao=${um}`)).status).toBe(404);
    // o desfazer devolve
    expect((await post(chefe, '/api/duplicadas/devolver-producao', { producao: um })).status).toBe(200);
    expect((await lista()).casos.map((c) => c.claquete)).toEqual([CLAQUETE]);
    expect(await app.apagarNoTrelloAgora(um)).toBeNull();
    expect(linhas.some((l) => l.id === 'recUm')).toBe(true);
    expect(deletes()).toEqual([]);

    await post(chefe, '/api/duplicadas/apagar-producao', { producao: um });
    expect(linhas.some((l) => l.id === 'recUm')).toBe(true);
    expect(await app.apagarNoTrelloAgora(um)).toMatchObject({ ok: true });
    expect(deletes()).toEqual([`DELETE /1/cards/${card(1)}`]);
    expect(noTrello.get(card(1))).toBe('apagado');
    // a linha quem tira é o fluxo PROMO: DB do n8n, quando o card some: o PROMeiro não apaga a mesma linha junto
    expect(linhas.some((l) => l.id === 'recUm')).toBe(true);
    // depois que saiu do Trello, o desfazer não volta mais
    expect((await post(chefe, '/api/duplicadas/devolver-producao', { producao: um })).status).toBe(409);
    // a releitura do Teable não a traz de volta
    await app.relerAProducao();
    expect((await lista()).casos).toEqual([]);
  });
});
