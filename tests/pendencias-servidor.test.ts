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
import { CABECALHO_DO_VER_COMO } from '../src/modelo/verComo';
import type { EntradaDasPendencias } from '../src/modelo/pendencias';

/* A rota de leitura das Pendências (#594), com o servidor de verdade, o banco na memória e o Teable e o Trello de
   mentira (claquetes e cards inventados): só o Administrador lê; os casos ignorados antes continuam fora; a lixeira das
   Duplicadas tira o card e fecha o caso, e o desfazer devolve; o estado da aba (o modo só olhar, a aba desligada) vem
   junto. Os Resolvidos (#596): o apagar vira um passo de hoje, que se desfaz até o fim do dia, antes e depois dos 60 s,
   se a Produção não mudou. */

const DIA = 86_400_000;
const ha = (n: number) => new Date(Date.now() - n * DIA).toISOString();
const card = (n: number) => `c0ffee${String(n).padStart(18, '0')}`;
const registro = (id: string, fields: Record<string, unknown>) => ({ id, fields });
const NOMES = { ARTE_producao: 'arte_producao_pg', exibicoes: 'exibicoes_pg', designers: 'designers_pg' };
const CHEFE = 'chefe@empresa.com';
const ENV = { TRELLO_AVISO: '0', CADASTRO_ADMINS: CHEFE, ...TEABLE_FALSO, TEABLE_PG_URL: 'postgres://falso', TEABLE_PG_ESQUEMA: 'bseFalso', TRELLO_KEY: 'chave-falsa', TRELLO_TOKEN: 'token-falso-do-trello', TRELLO_LISTA_SP: 'entradaSP', TRELLO_SAIDA_SP: 'saidaSP', TRELLO_QUADRO: 'quadroFalso' };
const VIRADA = 'Virada na Avenida 31/12 SP';
const PRAIA = 'Praia Fictícia 20/12 RJ';

let parar: (() => Promise<void>) | null = null;
afterEach(async () => {
  await parar?.();
  parar = null;
});

async function preparado(env: Record<string, string> = {}) {
  const pedidosAoTrello: string[] = [];
  const db = abrirBanco(':memory:');
  const linhas = [
    registro('recUm', { card_ID: card(1), claquete: VIRADA, praca: 'SP', status: '["ENTRADA"]', designers: '["Designer Fictícia"]', artes: 'VINHETA | HOJE', arquivado: true, data_entrada: ha(3), __last_modified_time: ha(3) }),
    registro('recDois', { card_ID: card(2), claquete: VIRADA, praca: 'SP', status: '["ENTRADA"]', designers: '[]', artes: 'VINHETA', data_entrada: ha(2), __last_modified_time: ha(2) }),
    registro('recTres', { card_ID: card(3), claquete: PRAIA, praca: 'RJ', status: '["ENTRADA"]', designers: '[]', artes: 'HOJE', data_entrada: ha(4), __last_modified_time: ha(4) }),
    registro('recQuatro', { card_ID: card(4), claquete: PRAIA, praca: 'RJ', status: '["ENTRADA"]', designers: '[]', artes: 'HOJE', data_entrada: ha(1), __last_modified_time: ha(1) }),
  ];
  const teable = teableFalso(NOMES, { registros: { ARTE_producao: linhas, exibicoes: [], designers: [] } });
  const buscar = async (endereco: string, init: RequestInit = {}) => {
    if (endereco.startsWith(TEABLE_FALSO.TEABLE_URL)) return teable(endereco, init);
    const url = new URL(endereco);
    const metodo = init.method ?? 'GET';
    pedidosAoTrello.push(`${metodo} ${url.pathname}`);
    const doCard = /^\/1\/cards\/([0-9a-f]{24})$/.exec(url.pathname);
    if (doCard) return metodo === 'DELETE' ? Response.json({}) : Response.json({ id: doCard[1], closed: false, checklists: [] });
    // o card recriado (#68): um card novo, com outro número
    if (metodo === 'POST' && url.pathname === '/1/cards') return Response.json({ id: card(90 + pedidosAoTrello.length), url: 'https://trello.com/c/novo' });
    if (metodo === 'POST' && url.pathname === '/1/checklists') return Response.json({ id: 'lista-falsa' });
    return Response.json(metodo === 'GET' ? [] : {});
  };
  const app = criarApp({ db, env: { ...ENV, ...env }, buscarNoTeable: teable, abrirPg: teable.abrirPg, trello: (env: unknown, deps: Record<string, unknown>) => criarTrello(env, { ...deps, buscar }) });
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
  const como =
    (email: string, verComo?: string) =>
    (caminho: string, init: RequestInit = {}) =>
      fetch(base + caminho, { ...init, headers: { 'cf-access-authenticated-user-email': email, 'content-type': 'application/json', ...(verComo ? { [CABECALHO_DO_VER_COMO]: verComo } : {}), ...init.headers } });
  const chefe = como(CHEFE);
  const post = (caminho: string, corpo: unknown) => chefe(caminho, { method: 'POST', body: JSON.stringify(corpo) });
  const ler = async () => (await (await chefe('/api/pendencias')).json()) as EntradaDasPendencias;
  return { app, db, como, chefe, post, ler, pedidosAoTrello };
}

describe('a rota de leitura das Pendências', () => {
  it('devolve ao Administrador os casos de duplicada, com os cards que a tabela compara', async () => {
    const { ler } = await preparado();
    const l = await ler();
    expect(l.itens.duplicadas).toHaveLength(2);
    expect(l.desligadas).toEqual([]);
    const virada = l.itens.duplicadas.find((c) => c.titulo === VIRADA)!;
    expect(virada.praca).toBe('SP');
    // do card que entrou primeiro ao mais novo
    expect(virada.cards.map((c) => c.codigo)).toEqual([card(1).slice(-4), card(2).slice(-4)]);
    expect(virada.cards[0]).toMatchObject({ card: card(1), claquete: VIRADA, designers: ['Designer Fictícia'], roteiro: null, url: `https://trello.com/c/${card(1)}` });
    expect(virada.cards[0].artes.map((a) => a.nome)).toEqual(['VINHETA', 'HOJE']);
    expect(virada.cards[0].producao).toEqual(expect.any(String));
  });

  it('o modo só olhar é o da tela antiga: ligado até DUPLICADAS_SO_OLHAR=0, e muda junto com ela', async () => {
    expect((await (await preparado()).ler()).soOlhar).toBe(true);
    await parar?.();
    const { ler, post } = await preparado({ DUPLICADAS_SO_OLHAR: '0' });
    expect((await ler()).soOlhar).toBe(false);
    expect((await post('/api/duplicadas/modo', { soOlhar: true })).status).toBe(200);
    expect((await ler()).soOlhar).toBe(true);
  });

  it('sem a produção da arte, as Duplicadas vêm desligadas', async () => {
    const { ler } = await preparado({ TEABLE_PG_URL: '' });
    expect(await ler()).toEqual({ itens: { duplicadas: [], resolvidos: [] }, desligadas: ['duplicadas'], soOlhar: true });
  });

  it('recusa quem não é Administrador, e o Administrador no "ver como" outro papel', async () => {
    const { db, como } = await preparado();
    darPapel(db, 'ana@empresa.com', 'designer');
    expect((await como('ana@empresa.com')('/api/pendencias')).status).toBe(403);
    expect((await como(CHEFE, 'designer')('/api/pendencias')).status).toBe(403);
    expect((await como(CHEFE)('/api/pendencias', { method: 'POST', body: '{}' })).status).toBe(405);
  });

  it('os casos ignorados antes (na tela antiga) continuam fora da lista', async () => {
    const { ler, post } = await preparado();
    const praia = (await ler()).itens.duplicadas.find((c) => c.titulo === PRAIA)!;
    expect((await post('/api/duplicadas/ignorar', { id: praia.id, dias: 90, motivo: 'pedidos diferentes' })).status).toBe(200);
    const l = await ler();
    expect(l.itens.duplicadas.map((c) => c.titulo)).toEqual([VIRADA]);
  });

  it('a lixeira apaga pela rota que já existe e fecha o caso; o desfazer devolve o caso; nada vai ao Trello antes do prazo', async () => {
    const { ler, post, pedidosAoTrello } = await preparado();
    const virada = (await ler()).itens.duplicadas.find((c) => c.titulo === VIRADA)!;
    const [sai, fica] = virada.cards;
    const r = await post('/api/duplicadas/apagar-producao', { producao: sai.producao, fica: fica.producao });
    expect(r.status).toBe(200);
    expect((await ler()).itens.duplicadas.map((c) => c.titulo)).toEqual([PRAIA]);
    expect((await post('/api/duplicadas/devolver-producao', { producao: sai.producao })).status).toBe(200);
    expect((await ler()).itens.duplicadas.map((c) => c.titulo).sort()).toEqual([PRAIA, VIRADA].sort());
    expect(pedidosAoTrello.filter((p) => !p.startsWith('GET '))).toEqual([]);
  });
});

describe('os Resolvidos das Pendências', () => {
  const apagarOPrimeiro = async (s: Awaited<ReturnType<typeof preparado>>) => {
    const virada = (await s.ler()).itens.duplicadas.find((c) => c.titulo === VIRADA)!;
    const [sai, fica] = virada.cards;
    expect((await s.post('/api/duplicadas/apagar-producao', { producao: sai.producao, fica: fica.producao })).status).toBe(200);
    return { sai, fica, passo: (await s.ler()).itens.resolvidos[0] };
  };
  const titulos = async (s: Awaited<ReturnType<typeof preparado>>) => (await s.ler()).itens.duplicadas.map((c) => c.titulo).sort();

  it('o apagar aparece como passo de hoje, com a lista, o verbo e o registro; desfeito antes dos 60 s, o caso volta e o passo sai', async () => {
    const s = await preparado();
    const { passo } = await apagarOPrimeiro(s);
    expect(passo).toEqual({ id: expect.any(String), lista: 'duplicadas', texto: `${VIRADA}: apagado o card 0001. Fica o card 0002`, verbo: 'Recriar a Produção', em: expect.any(String), itens: [{ rotulo: `${VIRADA}: apagado o card 0001`, recusa: null }] });
    const r = await s.post('/api/pendencias/desfazer', { passo: passo.id });
    expect(r.status).toBe(200);
    expect(await r.json()).toMatchObject({ producoes: [expect.any(String)] });
    expect(await titulos(s)).toEqual([PRAIA, VIRADA].sort());
    expect((await s.ler()).itens.resolvidos).toEqual([]);
    expect(s.pedidosAoTrello.filter((p) => !p.startsWith('GET '))).toEqual([]);
    // o mesmo passo não se desfaz duas vezes
    expect((await s.post('/api/pendencias/desfazer', { passo: passo.id })).status).toBe(409);
  });

  it('depois dos 60 s, com o card fora do Trello, o desfazer recria o card pelo servidor', async () => {
    const s = await preparado({ DUPLICADAS_SO_OLHAR: '0' });
    const { sai, passo } = await apagarOPrimeiro(s);
    expect(await s.app.apagarNoTrelloAgora(sai.producao)).toMatchObject({ ok: true });
    expect(s.pedidosAoTrello).toContain(`DELETE /1/cards/${card(1)}`);
    expect((await s.ler()).itens.resolvidos[0]).toMatchObject({ id: passo.id, itens: [{ recusa: null }] });
    const r = await s.post('/api/pendencias/desfazer', { passo: passo.id });
    expect(r.status).toBe(200);
    expect(s.pedidosAoTrello).toContain('POST /1/cards');
    expect((await s.ler()).itens.resolvidos).toEqual([]);
  });

  it('o Desfazer da caixinha também tira o passo da aba', async () => {
    const s = await preparado();
    const { sai } = await apagarOPrimeiro(s);
    expect((await s.post('/api/duplicadas/devolver-producao', { producao: sai.producao })).status).toBe(200);
    expect((await s.ler()).itens.resolvidos).toEqual([]);
  });

  it('o passo de ontem não aparece e não se desfaz', async () => {
    const s = await preparado();
    const { passo } = await apagarOPrimeiro(s);
    s.db.prepare('UPDATE pendencias_passos SET em = ? WHERE id = ?').run(new Date(Date.now() - DIA - 3_600_000).toISOString(), Number(passo.id));
    expect((await s.ler()).itens.resolvidos).toEqual([]);
    const r = await s.post('/api/pendencias/desfazer', { passo: passo.id });
    expect(r.status).toBe(409);
    expect(await r.json()).toEqual({ erro: 'Este passo é de outro dia: o desfazer vale só até o fim do dia do passo.' });
    expect(await titulos(s)).toEqual([PRAIA]);
  });

  it('o registro que mudou depois do passo: a aba não o conta, e o desfazer recusa e diz por quê', async () => {
    const s = await preparado();
    const { sai, passo } = await apagarOPrimeiro(s);
    // a Produção voltou por outro caminho (o desfazer do card aberto) e foi apagada de novo
    expect((await s.post('/api/producoes/devolver', { producao: sai.producao })).status).toBe(200);
    expect((await s.ler()).itens.resolvidos[0].itens).toEqual([{ rotulo: `${VIRADA}: apagado o card 0001`, recusa: 'A Produção já voltou.' }]);
    let r = await s.post('/api/pendencias/desfazer', { passo: passo.id });
    expect(r.status).toBe(409);
    expect(await r.json()).toEqual({ erro: 'Não desfiz. A Produção já voltou.' });
    expect((await s.post('/api/producoes/apagar', { producao: sai.producao })).status).toBe(200);
    r = await s.post('/api/pendencias/desfazer', { passo: passo.id, item: 0 });
    expect(await r.json()).toEqual({ erro: 'Não desfiz. A Produção foi apagada de novo depois deste passo.' });
    expect((await s.chefe(`/api/producoes/aberta?producao=${sai.producao}`)).status).toBe(404);
  });

  it('só o Administrador desfaz, e só os passos dele', async () => {
    const s = await preparado();
    const { passo } = await apagarOPrimeiro(s);
    darPapel(s.db, 'ana@empresa.com', 'designer');
    const pedir = (quem: ReturnType<typeof s.como>) => quem('/api/pendencias/desfazer', { method: 'POST', body: JSON.stringify({ passo: passo.id }) });
    expect((await pedir(s.como('ana@empresa.com'))).status).toBe(403);
    expect((await pedir(s.como(CHEFE, 'designer'))).status).toBe(403);
    expect((await s.chefe('/api/pendencias/desfazer')).status).toBe(405);
    s.db.prepare('UPDATE pendencias_passos SET quem = ? WHERE id = ?').run('outro.chefe@empresa.com', Number(passo.id));
    expect((await pedir(s.chefe)).status).toBe(404);
    expect((await s.ler()).itens.resolvidos).toEqual([]);
  });
});

/* As portas (#595): o bloco Pendências do Hoje conta como a rota conta, só para o Administrador de verdade. As linhas de
   pessoas e de sistema continuam para quem cuida da Configuração. */
describe('o bloco Pendências do Hoje', () => {
  type Linha = { id: string; n: number; nomes: string[]; ir: { t: string; aba?: string } };
  const precisa = async (r: Response) => ((await r.json()) as { precisa?: Linha[] }).precisa;

  it('uma linha por lista com itens, com o número e os títulos da rota, levando à aba dela', async () => {
    const { chefe, ler } = await preparado();
    const casos = (await ler()).itens.duplicadas;
    const linhas = await precisa(await chefe('/api/inicio'));
    const daLista = linhas?.find((l) => l.ir.t === 'pendencias');
    expect(daLista).toMatchObject({ id: 'duplicadas', ir: { aba: 'duplicadas' }, n: casos.length });
    expect([...(daLista?.nomes ?? [])].sort()).toEqual(casos.map((c) => c.titulo).sort());
  });

  it('a contagem da porta da Configuração soma o que o bloco do Hoje conta, e só o Administrador de verdade a lê', async () => {
    const { chefe, como } = await preparado();
    const linhas = await precisa(await chefe('/api/inicio'));
    const contagem = await chefe('/api/pendencias/contagem');
    expect(contagem.status).toBe(200);
    expect(await contagem.json()).toEqual({ total: (linhas ?? []).filter((l) => l.ir.t === 'pendencias').reduce((soma, l) => soma + l.n, 0) });
    expect((await como(CHEFE, 'designer')('/api/pendencias/contagem')).status).toBe(403);
    expect((await como('ana@empresa.com')('/api/pendencias/contagem')).status).toBe(403);
  });

  it('quem cuida da Configuração sem ser Administrador, e o Administrador no "ver como" esse papel, ficam com as linhas de pessoas e sem as das listas', async () => {
    const { db, como } = await preparado();
    db.prepare('INSERT INTO papeis (id, nome, ordem, permissoes, criado_em) VALUES (?, ?, ?, ?, ?)').run('cuida-da-config', 'Cuida da Configuração', 50, JSON.stringify(['ver', 'configuracao']), new Date().toISOString());
    darPapel(db, 'ana@empresa.com', 'cuida-da-config', 'Ana');
    await como('bia@empresa.com')('/api/eu');
    darPapel(db, 'bia@empresa.com', 'convidado');
    for (const pedir of [como('ana@empresa.com'), como(CHEFE, 'cuida-da-config')]) {
      const linhas = await precisa(await pedir('/api/inicio'));
      expect(linhas?.map((l) => l.id)).toContain('esperando');
      expect(linhas?.filter((l) => l.ir.t === 'pendencias')).toEqual([]);
    }
  });
});
