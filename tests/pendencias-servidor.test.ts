// @vitest-environment node
import { createServer } from 'node:http';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
// @ts-expect-error módulo JS sem tipos
import { abrirBanco, criarApp } from '../servidor/app.mjs';
// @ts-expect-error módulo JS sem tipos
import { TEABLE_FALSO, teableFalso } from './fixtures/teable-falso.mjs';
// @ts-expect-error módulo JS sem tipos
import { criarTrello } from '../servidor/trello.mjs';
import { darPapel } from './fixtures/papeis';
import { CABECALHO_DO_VER_COMO } from '../src/modelo/verComo';
import { MAXIMO_DO_LOTE, pendencias, type EntradaDasPendencias } from '../src/modelo/pendencias';
import { grupoDoCard } from '../src/modelo/duplicadas';
// @ts-expect-error módulo JS sem tipos
import { criarTabelaDoRegistro } from '../servidor/copia-do-card.mjs';

/* A rota de leitura das Pendências (#594), com o servidor de verdade, o banco na memória e o Teable e o Trello de
   mentira (claquetes e cards inventados): só o Administrador lê; os casos que a tela antiga ignorou continuam fora
   (#604); a aba desligada vem junto. Os Resolvidos (#596): o apagar vira um passo de hoje, que se desfaz até o fim do dia, antes e depois dos 60 s,
   se a Produção não mudou. */

const DIA = 86_400_000;
const ha = (n: number) => new Date(Date.now() - n * DIA).toISOString();
const card = (n: number) => `c0ffee${String(n).padStart(18, '0')}`;
const registro = (id: string, fields: Record<string, unknown>) => ({ id, fields });
const NOMES = { ARTE_producao: 'arte_producao_pg', exibicoes: 'exibicoes_pg', designers: 'designers_pg', ARTES_acervo: 'acervo_pg', atracoes: 'atracoes_pg', KEY_atracoes: 'key_atracoes_pg' };
const CHEFE = 'chefe@empresa.com';
const ENV = { TRELLO_AVISO: '0', CADASTRO_ADMINS: CHEFE, ...TEABLE_FALSO, TEABLE_PG_URL: 'postgres://falso', TEABLE_PG_ESQUEMA: 'bseFalso', TRELLO_KEY: 'chave-falsa', TRELLO_TOKEN: 'token-falso-do-trello', TRELLO_LISTA_SP: 'entradaSP', TRELLO_SAIDA_SP: 'saidaSP', TRELLO_QUADRO: 'quadroFalso' };
const VIRADA = 'Virada na Avenida 31/12 SP';
const PRAIA = 'Praia Fictícia 20/12 RJ';
const SEM_CARD = 'Sem Card Fictício 22/12 SP';
const FESTIVAL = 'Festival Inventado';

let parar: (() => Promise<void>) | null = null;
// o passo dos Resolvidos é o de hoje: perto da meia-noite, o relógio adiantado em 66 s cairia no dia seguinte
beforeEach(() => {
  const hoje = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
  vi.useFakeTimers({ toFake: ['Date'], shouldAdvanceTime: true });
  vi.setSystemTime(new Date(`${hoje}T12:00:00-03:00`));
});
afterEach(async () => {
  await parar?.();
  parar = null;
  vi.useRealTimers();
});

async function preparado(env: Record<string, string> = {}, antes: (db: ReturnType<typeof abrirBanco>) => void = () => {}) {
  const pedidosAoTrello: string[] = [];
  const db = abrirBanco(':memory:');
  antes(db);
  const linhas = [
    registro('recUm', { card_ID: card(1), claquete: VIRADA, praca: 'SP', status: '["ENTRADA"]', designers: '["Designer Fictícia"]', artes: 'VINHETA | HOJE', arquivado: true, data_entrada: ha(3), __last_modified_time: ha(3) }),
    registro('recDois', { card_ID: card(2), claquete: VIRADA, praca: 'SP', status: '["ENTRADA"]', designers: '[]', artes: 'VINHETA', data_entrada: ha(2), __last_modified_time: ha(2) }),
    registro('recTres', { card_ID: card(3), claquete: PRAIA, praca: 'RJ', status: '["ENTRADA"]', designers: '[]', artes: 'HOJE', data_entrada: ha(4), __last_modified_time: ha(4) }),
    registro('recQuatro', { card_ID: card(4), claquete: PRAIA, praca: 'RJ', status: '["ENTRADA"]', designers: '[]', artes: 'HOJE', data_entrada: ha(1), __last_modified_time: ha(1) }),
    // a Produção sem card no Trello
    registro('recCinco', { card_ID: null, claquete: SEM_CARD, praca: 'SP', status: '["ENTRADA"]', designers: '[]', artes: 'HOJE', data_entrada: ha(1), __last_modified_time: ha(1) }),
  ];
  // duas artes do acervo ligadas à linha do card 0001
  const acervo = ['HOJE', 'VINHETA'].map((arte, i) => registro(`recArte${i}`, { arte, tipo: 'RDP', atracao: null, filme: null, claquete: [{ id: 'recUm', title: VIRADA }] }));
  // as atrações (#597): a Virada tem a key da claquete (as Produções dela acham a atração); o Festival não tem key
  const atracoes = [registro('recAtrVirada', { atracao: 'Virada na Avenida', categoria: 'SHOWS', pattern: ['VIRADA NA AVENIDA'] }), registro('recAtrFestival', { atracao: FESTIVAL, categoria: 'SHOWS', pattern: [] })];
  const keys: ReturnType<typeof registro>[] = [];
  const teable = teableFalso(NOMES, { registros: { ARTE_producao: linhas, exibicoes: [], designers: [], ARTES_acervo: acervo, atracoes, KEY_atracoes: keys } });
  // o Trello que segura o DELETE do card até o teste soltar (o card saindo do Trello)
  const trelloPreso = { sim: false, soltar: () => {}, chegou: Promise.resolve() };
  // o Trello que recusa o DELETE do card (o apagar que parou no Trello, #602)
  const trelloRecusa = { sim: false, status: 500 };
  // o Trello que recusa o comentário no card que fica (o recriar que para no último passo, #68) e o n8n que já criou a
  // linha do card novo quando ele apareceu no quadro
  const trelloComenta = { falha: false };
  const n8n = { criaLinha: false };
  // a conferência do card no Trello antes da lixeira (#604): o card que sumiu de lá (404) e o Trello fora do ar
  const trelloLe = { sumiu: new Set<string>(), fora: false };
  let chegou = () => {};
  trelloPreso.chegou = new Promise<void>((ok) => (chegou = ok));
  const buscar = async (endereco: string, init: RequestInit = {}) => {
    if (endereco.startsWith(TEABLE_FALSO.TEABLE_URL)) return teable(endereco, init);
    const url = new URL(endereco);
    const metodo = init.method ?? 'GET';
    pedidosAoTrello.push(`${metodo} ${url.pathname}`);
    const doCard = /^\/1\/cards\/([0-9a-f]{24})$/.exec(url.pathname);
    if (doCard && metodo === 'GET' && trelloLe.fora) return new Response('{"message":"fora do ar"}', { status: 503 });
    if (doCard && metodo === 'GET' && trelloLe.sumiu.has(doCard[1])) return new Response('{"message":"card não existe"}', { status: 404 });
    if (doCard && metodo === 'DELETE' && trelloRecusa.sim) return new Response('{"message":"falha de mentira"}', { status: trelloRecusa.status });
    if (doCard && metodo === 'DELETE' && trelloPreso.sim) {
      chegou();
      await new Promise<void>((ok) => (trelloPreso.soltar = ok));
    }
    if (doCard) return metodo === 'DELETE' ? Response.json({}) : Response.json({ id: doCard[1], closed: false, checklists: [] });
    if (metodo === 'POST' && /\/actions\/comments$/.test(url.pathname)) return trelloComenta.falha ? new Response('{"message":"falha de mentira"}', { status: 500 }) : Response.json({ id: `comentario${pedidosAoTrello.length}` });
    // o card recriado (#68): um card novo, com outro número
    if (metodo === 'POST' && url.pathname === '/1/cards') {
      const novo = card(90 + pedidosAoTrello.length);
      if (n8n.criaLinha) linhas.push(registro(`recDoN8n${pedidosAoTrello.length}`, { card_ID: novo, claquete: VIRADA, praca: 'SP', status: '[]', designers: '[]', data_entrada: ha(0), __last_modified_time: ha(0) }));
      return Response.json({ id: novo, url: `https://trello.com/c/${novo}` });
    }
    if (metodo === 'POST' && url.pathname === '/1/checklists') return Response.json({ id: 'lista-falsa' });
    return Response.json(metodo === 'GET' ? [] : {});
  };
  // o relógio do servidor, que o teste adianta (o prazo do Trello, a virada do dia)
  let adiante = 0;
  const relogio = () => new Date(Date.now() + adiante);
  // o Postgres de mentira com o filtro pelo card ou pelo id (o "= ANY" da linha do card recriado e da entrega das artes)
  const consultar = async (sql: string, params: unknown[] = []) => {
    const linhas = (await teable.consultar(sql, params)) as Record<string, unknown>[];
    const coluna = /"(card_ID|__id)"\s*=\s*ANY/.exec(sql)?.[1];
    return coluna ? linhas.filter((l) => (params[0] as unknown[]).includes(l[coluna])) : linhas;
  };
  const abrirPg = async () => ({ query: async (sql: string, params: unknown[]) => ({ rows: await consultar(sql, params) }), end: async () => {} });
  const app = criarApp({ db, env: { ...ENV, ...env }, relogio, buscarNoTeable: teable, abrirPg, trello: (env: unknown, deps: Record<string, unknown>) => criarTrello(env, { ...deps, buscar }) });
  const servidor = createServer(app);
  // a sala ao vivo do roteiro (#598: o redator dado com a revisão aberta)
  servidor.on('upgrade', app.upgrade);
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
  return { app, base, db, como, chefe, post, ler, pedidosAoTrello, trelloPreso, trelloRecusa, trelloComenta, trelloLe, n8n, acervo, atracoes, keys, teable, producao: linhas, andar: (ms: number) => void (adiante += ms) };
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

  it('sem a produção da arte, as Duplicadas vêm desligadas', async () => {
    const { ler } = await preparado({ TEABLE_PG_URL: '' });
    expect(await ler()).toMatchObject({ itens: { duplicadas: [], manutencao: [], resolvidos: [] }, desligadas: ['duplicadas'] });
  });

  it('recusa quem não é Administrador, e o Administrador no "ver como" outro papel', async () => {
    const { db, como } = await preparado();
    darPapel(db, 'ana@empresa.com', 'designer');
    expect((await como('ana@empresa.com')('/api/pendencias')).status).toBe(403);
    expect((await como(CHEFE, 'designer')('/api/pendencias')).status).toBe(403);
    expect((await como(CHEFE)('/api/pendencias', { method: 'POST', body: '{}' })).status).toBe(405);
  });

  it('os casos que a tela antiga ignorou continuam fora da lista (#604); o reaberto e o que ganhou card novo voltam', async () => {
    // as linhas que a tela antiga gravou no registro (ninguém mais ignora nem reabre): lidas quando o servidor sobe
    const caso = grupoDoCard({ nome: PRAIA, praca: 'RJ' }).id;
    const praia = [card(3), card(4)];
    const comAs = (acoes: [string, string[]][]) => (db: ReturnType<typeof abrirBanco>) => {
      criarTabelaDoRegistro(db);
      const anotar = db.prepare(`INSERT INTO duplicadas_registro (acao, caso, claquete, praca, cards, por_email, por_nome, em, motivo) VALUES (?, ?, ?, 'RJ', ?, ?, 'Chefe', ?, 'pedidos diferentes')`);
      acoes.forEach(([acao, cards], i) => anotar.run(acao, caso, PRAIA, JSON.stringify(cards), CHEFE, ha(2 - i)));
    };
    const titulos = async (acoes: [string, string[]][]) => {
      await parar?.();
      const { ler } = await preparado({}, comAs(acoes));
      return (await ler()).itens.duplicadas.map((c) => c.titulo).sort();
    };
    expect(await titulos([['ignorar', praia]])).toEqual([VIRADA]);
    expect(await titulos([['ignorar', praia], ['reabrir', praia]])).toEqual([PRAIA, VIRADA].sort());
    // ignorado só com um dos cards de agora: o outro entrou depois, e o caso volta
    expect(await titulos([['ignorar', [card(3)]]])).toEqual([PRAIA, VIRADA].sort());
  });
});

describe('os Resolvidos das Pendências', () => {
  type S = Awaited<ReturnType<typeof preparado>>;
  type Passo = EntradaDasPendencias['itens']['resolvidos'][number];
  const apagar = async (s: S, titulo = VIRADA) => {
    const caso = (await s.ler()).itens.duplicadas.find((c) => c.titulo === titulo)!;
    const [sai, fica] = caso.cards;
    expect((await s.post('/api/pendencias/apagar', { producao: sai.producao, fica: fica.producao })).status).toBe(200);
    return { sai, fica, passo: (await s.ler()).itens.resolvidos[0] };
  };
  const titulos = async (s: S) => (await s.ler()).itens.duplicadas.map((c) => c.titulo).sort();
  const desfazer = (s: S, passo: Passo, item?: unknown) => s.post('/api/pendencias/desfazer', { passo: passo.id, ...(item === undefined ? {} : { item }) });
  const passoDe = async (s: S, id: string) => (await s.ler()).itens.resolvidos.find((p) => p.id === id);
  /** Passa dos 65 s do apagar: o Trello que esperava vai já (o agendado do servidor, com o relógio adiante). */
  const passarDoPrazo = async (s: S, producao: string) => {
    s.andar(66_000);
    expect(await s.app.apagarNoTrelloAgora(producao)).toMatchObject({ ok: true });
  };

  it('o apagar pelas Pendências vira passo de hoje; antes do prazo, o desfazer devolve a Produção, o caso volta e o passo sai', async () => {
    const s = await preparado();
    const { passo } = await apagar(s);
    expect(passo).toEqual({ id: expect.any(String), lista: 'duplicadas', texto: `${VIRADA}: apagado o card 0001. Fica o card 0002`, em: expect.any(String), itens: [{ id: expect.any(String), rotulo: `${VIRADA}: apagado o card 0001. Fica o card 0002`, verbo: 'Devolver a Produção', naoDesfaz: null, confirma: null }] });
    const r = await desfazer(s, passo);
    expect(r.status).toBe(200);
    expect(await r.json()).toMatchObject({ producoes: [expect.any(String)], recriados: [] });
    expect(await titulos(s)).toEqual([PRAIA, VIRADA].sort());
    expect((await s.ler()).itens.resolvidos).toEqual([]);
    expect(s.pedidosAoTrello.filter((p) => !p.startsWith('GET '))).toEqual([]);
    expect((await desfazer(s, passo)).status).toBe(409);
  });

  it('entre os 60 e os 65 s, o desfazer ainda devolve; com o card saindo do Trello, diz para tentar daqui a pouco', async () => {
    const s = await preparado();
    const { sai, passo } = await apagar(s);
    s.andar(62_000);
    expect((await desfazer(s, passo)).status).toBe(200);
    const outro = (await apagar(s)).passo;
    s.trelloPreso.sim = true;
    const saindo = s.app.apagarNoTrelloAgora(sai.producao);
    await s.trelloPreso.chegou;
    const r = await desfazer(s, outro);
    expect(await r.json()).toEqual({ erro: 'O card está saindo do Trello agora. Tente de novo daqui a pouco.', producoes: [], recriados: [] });
    s.trelloPreso.soltar();
    await saindo;
    expect((await passoDe(s, outro.id))?.itens[0]).toMatchObject({ verbo: 'Recriar o card', naoDesfaz: null });
  });

  it('depois dos 65 s, o desfazer recria o card com as artes do acervo e o roteiro guardado, e pede a confirmação antes', async () => {
    const s = await preparado();
    await s.chefe('/api/roteiros/rot-virada', { method: 'PUT', body: JSON.stringify({ roteiro: { meta: { claquete: VIRADA }, doc: { type: 'doc', content: [] } }, nArtes: 1 }) });
    await s.chefe('/api/roteiros/rot-virada/trello', { method: 'POST', body: JSON.stringify({ jaEsta: { card: card(1) } }) });
    const { sai, passo } = await apagar(s);
    await passarDoPrazo(s, sai.producao!);
    expect(s.pedidosAoTrello).toContain(`DELETE /1/cards/${card(1)}`);
    // o n8n tira a linha do card apagado
    s.producao.splice(s.producao.findIndex((l) => l.id === 'recUm'), 1);
    // as artes do acervo e o roteiro passaram ao card que fica
    expect(s.acervo.map((a) => (a.fields.claquete as { id: string }[])[0].id)).toEqual(['recDois', 'recDois']);
    expect(((await (await s.chefe('/api/roteiros/rot-virada/trello')).json()) as { url: string }).url).toBe(`https://trello.com/c/${card(2)}`);
    const item = (await passoDe(s, passo.id))!.itens[0];
    expect(item).toMatchObject({ verbo: 'Recriar o card', naoDesfaz: null, confirma: { codigo: '0001', claquete: VIRADA, praca: 'SP', fica: card(2), religadas: 2, roteiros: 1 } });
    const r = await desfazer(s, passo, item.id);
    expect(r.status).toBe(200);
    const { recriados } = (await r.json()) as { recriados: { card: string; religadas: number; roteiros: number }[] };
    const novo = recriados[0].card;
    expect(recriados[0]).toMatchObject({ religadas: 2, roteiros: 1 });
    expect(s.pedidosAoTrello).toContain('POST /1/cards');
    // as artes e o roteiro voltam ao card novo
    const linhaNova = s.producao.find((l) => l.fields.card_ID === novo)!;
    expect(s.acervo.map((a) => (a.fields.claquete as { id: string }[])[0].id)).toEqual([linhaNova.id, linhaNova.id]);
    expect(((await (await s.chefe('/api/roteiros/rot-virada/trello')).json()) as { url: string }).url).toBe(`https://trello.com/c/${novo}`);
    expect(await passoDe(s, passo.id)).toBeUndefined();
  });

  it('dois desfazer ao mesmo tempo depois dos 65 s: um card novo só', async () => {
    const s = await preparado();
    const { sai, passo } = await apagar(s);
    await passarDoPrazo(s, sai.producao!);
    const [um, dois] = await Promise.all([desfazer(s, passo), desfazer(s, passo)]);
    expect([um.status, dois.status].sort()).toEqual([200, 409]);
    expect(s.pedidosAoTrello.filter((p) => p === 'POST /1/cards')).toHaveLength(1);
  });

  /* O recriar (#68), que antes também se testava pelo Registro da tela antiga (#604): o comentário no card que ficou, a
     linha que o n8n já criou e o recriar que falha no meio. */
  const recriarDepoisDoPrazo = async (s: S) => {
    await s.chefe('/api/roteiros/rot-virada', { method: 'PUT', body: JSON.stringify({ roteiro: { meta: { claquete: VIRADA }, doc: { type: 'doc', content: [] } }, nArtes: 1 }) });
    await s.chefe('/api/roteiros/rot-virada/trello', { method: 'POST', body: JSON.stringify({ jaEsta: { card: card(1) } }) });
    const { sai, passo } = await apagar(s);
    await passarDoPrazo(s, sai.producao!);
    s.producao.splice(s.producao.findIndex((l) => l.id === 'recUm'), 1);
    s.pedidosAoTrello.length = 0;
    return { passo, item: (await passoDe(s, passo.id))!.itens[0] };
  };
  const linhasDoCard = (s: S, id: string) => s.producao.filter((l) => l.fields.card_ID === id);

  it('o recriar comenta no card que ficou, com o código do card novo', async () => {
    const s = await preparado();
    const { passo, item } = await recriarDepoisDoPrazo(s);
    const { recriados } = (await (await desfazer(s, passo, item.id)).json()) as { recriados: { card: string }[] };
    const novo = recriados[0].card;
    expect(s.pedidosAoTrello).toEqual(expect.arrayContaining(['POST /1/cards', `POST /1/cards/${card(2)}/actions/comments`]));
    expect(s.pedidosAoTrello.indexOf(`POST /1/cards/${card(2)}/actions/comments`)).toBeGreaterThan(s.pedidosAoTrello.indexOf('POST /1/cards'));
    expect(linhasDoCard(s, novo)).toHaveLength(1);
  });

  it('a linha que o n8n já criou para o card novo não nasce em dobro: o acervo vai para ela', async () => {
    const s = await preparado();
    const { passo, item } = await recriarDepoisDoPrazo(s);
    s.n8n.criaLinha = true;
    const { recriados } = (await (await desfazer(s, passo, item.id)).json()) as { recriados: { card: string }[] };
    const doCard = linhasDoCard(s, recriados[0].card);
    expect(doCard.map((l) => l.id)).toEqual([expect.stringMatching(/^recDoN8n/)]);
    expect(s.acervo.map((a) => (a.fields.claquete as { id: string }[])[0].id)).toEqual([doCard[0].id, doCard[0].id]);
  });

  it('o recriar que falha no comentário desfaz tudo: o card novo e a linha saem, o acervo e o roteiro voltam; dá para tentar de novo', async () => {
    const s = await preparado();
    const { passo, item } = await recriarDepoisDoPrazo(s);
    s.trelloComenta.falha = true;
    const r = await desfazer(s, passo, item.id);
    expect(r.status).not.toBe(200);
    expect((await r.json()).erro).toMatch(/Nada ficou no Trello\. O que tinha sido feito foi desfeito\./);
    // o card novo foi criado e saiu do Trello
    expect(s.pedidosAoTrello).toContain('POST /1/cards');
    expect(s.pedidosAoTrello.filter((p) => /^DELETE \/1\/cards\//.test(p))).toHaveLength(1);
    expect(s.producao.map((l) => l.id).sort()).toEqual(['recCinco', 'recDois', 'recQuatro', 'recTres']);
    expect(s.acervo.map((a) => (a.fields.claquete as { id: string }[])[0].id)).toEqual(['recDois', 'recDois']);
    expect(((await (await s.chefe('/api/roteiros/rot-virada/trello')).json()) as { url: string }).url).toBe(`https://trello.com/c/${card(2)}`);
    expect((await passoDe(s, passo.id))?.itens[0]).toMatchObject({ verbo: 'Recriar o card', naoDesfaz: null });
    s.trelloComenta.falha = false;
    expect((await desfazer(s, passo, item.id)).status).toBe(200);
    expect(await passoDe(s, passo.id)).toBeUndefined();
  });

  it('o desfazer que sempre falharia não aparece: o porquê fica no lugar e o passo sai da conta', async () => {
    // a Produção sem card: a linha já saiu do Teable
    const s = await preparado();
    const semCard = ((await (await s.chefe('/api/producoes?registro=recCinco')).json()) as { producoes: { id: string }[] }).producoes[0].id;
    expect((await s.post('/api/pendencias/apagar', { producao: semCard, fica: null })).status).toBe(200);
    const linhaSaiu = (await s.ler()).itens.resolvidos[0];
    await passarDoPrazo(s, semCard);
    expect((await passoDe(s, linhaSaiu.id))!.itens[0].naoDesfaz).toBe('A linha já foi apagada do banco de dados: o desfazer passou do prazo.');
    expect(await (await desfazer(s, linhaSaiu)).json()).toEqual({ erro: 'Não desfiz. A linha já foi apagada do banco de dados: o desfazer passou do prazo.' });
    // o card que saiu do Trello e já foi recriado (o registro marca o apagar como recriado)
    const { sai, passo } = await apagar(s);
    await passarDoPrazo(s, sai.producao!);
    s.db.prepare(`UPDATE duplicadas_registro SET estado = 'recriado' WHERE acao = 'apagar' AND card = ?`).run(card(1));
    expect((await passoDe(s, passo.id))!.itens[0].naoDesfaz).toBe('Este card já foi recriado (ou está sendo recriado agora).');
    expect(pendencias(await s.ler()).resolvidos.total).toBe(0);
  });

  it('o Desfazer do card aberto também conta: o passo sai dos Resolvidos', async () => {
    const s = await preparado();
    const { sai, passo } = await apagar(s);
    expect((await s.post('/api/producoes/devolver', { producao: sai.producao })).status).toBe(200);
    expect(await passoDe(s, passo.id)).toBeUndefined();
    expect(await (await desfazer(s, passo)).json()).toEqual({ erro: 'Este passo já foi desfeito.' });
  });

  it('a caixinha do desfazer vale até o prazo dela, mesmo virando o dia; passado o prazo, o passo de ontem não se desfaz', async () => {
    const s = await preparado();
    // o relógio do servidor às 23:59:40 de São Paulo (02:59:40 UTC)
    const alvo = new Date();
    alvo.setUTCHours(2, 59, 40, 0);
    if (alvo.getTime() < Date.now()) alvo.setUTCDate(alvo.getUTCDate() + 1);
    s.andar(alvo.getTime() - Date.now());
    const virada = (await apagar(s)).passo;
    const praia = (await apagar(s, PRAIA)).passo;
    // 00:00:10 do dia seguinte: dentro da caixinha
    s.andar(30_000);
    expect((await desfazer(s, virada)).status).toBe(200);
    // 00:01:20: a caixinha já fechou, e o passo é de ontem
    s.andar(70_000);
    expect(await (await desfazer(s, praia)).json()).toEqual({ erro: 'Este passo é de outro dia: o desfazer vale só até o fim do dia do passo.' });
  });

  it('o Apagar do card aberto com o Trello vira passo nos Resolvidos de quem apagou, e o Recriar vale depois do prazo', async () => {
    const s = await preparado();
    const [sai, fica] = (await s.ler()).itens.duplicadas.find((c) => c.titulo === VIRADA)!.cards;
    expect(await (await s.post('/api/producoes/apagar', { producao: sai.producao, trello: true })).json()).toEqual({ feito: true, producao: sai.producao, trello: true, passo: expect.any(String) });
    const passo = (await s.ler()).itens.resolvidos[0];
    expect(passo).toMatchObject({ lista: 'producoes', texto: `${VIRADA}: apagado o card 0001`, itens: [{ verbo: 'Devolver a Produção', naoDesfaz: null, confirma: null }] });
    await passarDoPrazo(s, sai.producao!);
    const item = (await passoDe(s, passo.id))!.itens[0];
    expect(item).toMatchObject({ verbo: 'Recriar o card', naoDesfaz: null, confirma: { codigo: '0001', claquete: VIRADA, praca: 'SP', fica: null, religadas: 0, roteiros: 0 } });
    const r = await desfazer(s, passo, item.id);
    expect(r.status).toBe(200);
    expect(((await r.json()) as { recriados: unknown[] }).recriados).toHaveLength(1);
    expect(await passoDe(s, passo.id)).toBeUndefined();
    // só no PROMeiro, nenhum passo: a caixinha do card aberto devolve
    expect(await (await s.post('/api/producoes/apagar', { producao: fica.producao, trello: false })).json()).toEqual({ feito: true, producao: fica.producao, trello: false });
    expect((await s.ler()).itens.resolvidos).toEqual([]);
  });

  it('a lixeira confere no Trello o card que sai e o que fica: o que sumiu (404) ganha a marca "fora do Trello", e nada se apaga', async () => {
    const s = await preparado();
    const [sai, fica] = (await s.ler()).itens.duplicadas.find((c) => c.titulo === PRAIA)!.cards;
    s.trelloLe.sumiu.add(card(4));
    const r = await s.post('/api/pendencias/apagar', { producao: sai.producao, fica: fica.producao });
    expect(r.status).toBe(409);
    expect((await r.json()).erro).toBe('Não apaguei: o card 0004 não existe mais no Trello. O caso foi relido.');
    expect(s.pedidosAoTrello).toContain(`GET /1/cards/${card(4)}`);
    const l = await s.ler();
    expect(l.itens.duplicadas.map((c) => c.titulo)).toEqual([VIRADA]);
    expect(l.itens.manutencao.map((a) => a.id)).toEqual([`fora:${fica.producao}`]);
    expect(l.itens.resolvidos).toEqual([]);
  });

  it('com o Trello fora do ar, a lixeira apaga sem conferir e diz', async () => {
    const s = await preparado();
    s.trelloLe.fora = true;
    const caso = (await s.ler()).itens.duplicadas.find((c) => c.titulo === PRAIA)!;
    const r = await s.post('/api/pendencias/apagar', { producao: caso.cards[0].producao, fica: caso.cards[1].producao });
    expect(r.status).toBe(200);
    expect((await r.json()).aviso).toMatch(/^Não conferi os cards no Trello: Trello respondeu 503/);
    expect((await s.ler()).itens.resolvidos).toHaveLength(1);
  });

  it('a Produção que voltou e foi apagada de novo: o passo velho não volta nem desfaz o apagar novo', async () => {
    const s = await preparado();
    const { sai, passo } = await apagar(s);
    expect((await s.post('/api/producoes/devolver', { producao: sai.producao })).status).toBe(200);
    // o relógio de mentira anda de 20 em 20 ms: sem isto, os dois apagares caem no mesmo instante
    vi.setSystemTime(Date.now() + 1000);
    expect((await s.post('/api/producoes/apagar', { producao: sai.producao })).status).toBe(200);
    expect(await passoDe(s, passo.id)).toBeUndefined();
    expect(await (await desfazer(s, passo)).json()).toEqual({ erro: 'Este passo já foi desfeito.' });
    expect((await s.chefe(`/api/producoes/aberta?producao=${sai.producao}`)).status).toBe(404);
  });

  it('o passo de ontem (o relógio passou da meia-noite de São Paulo) não aparece e não se desfaz', async () => {
    const s = await preparado();
    const { passo } = await apagar(s);
    s.andar(DIA);
    expect((await s.ler()).itens.resolvidos).toEqual([]);
    const r = await desfazer(s, passo);
    expect(r.status).toBe(409);
    expect(await r.json()).toEqual({ erro: 'Este passo é de outro dia: o desfazer vale só até o fim do dia do passo.' });
    expect(await titulos(s)).toEqual([PRAIA]);
  });

  it('o lote de vários registros: um item sai pelo id, o resto pelo passo inteiro', async () => {
    const s = await preparado();
    const apagadas = [];
    for (const titulo of [VIRADA, PRAIA]) {
      const [sai, fica] = (await s.ler()).itens.duplicadas.find((c) => c.titulo === titulo)!.cards;
      expect((await s.post('/api/pendencias/apagar', { producao: sai.producao, fica: fica.producao })).status).toBe(200);
      const [p] = ((await (await s.chefe(`/api/producoes?card=${sai.card}`)).json()) as { producoes: { id: string; apagada: { em: string } }[] }).producoes;
      apagadas.push({ tipo: 'apagar-da-duplicada', alvo: p.id, marca: p.apagada.em, contexto: { claquete: titulo, card: sai.codigo, fica: fica.codigo } });
    }
    const id = s.app.registrarPassoDasPendencias({ quem: CHEFE, lista: 'duplicadas', itens: apagadas });
    const lote = (await passoDe(s, id))!;
    expect(lote.texto).toBe(`${VIRADA}: apagado o card 0001. Fica o card 0002 e mais 1`);
    expect((await desfazer(s, lote, lote.itens[1].id)).status).toBe(200);
    expect(await titulos(s)).toEqual([PRAIA]);
    expect((await passoDe(s, id))!.itens.map((i) => i.id)).toEqual([lote.itens[0].id]);
    expect((await desfazer(s, lote)).status).toBe(200);
    expect(await titulos(s)).toEqual([PRAIA, VIRADA].sort());
    expect(await passoDe(s, id)).toBeUndefined();
  });

  it('só o Administrador desfaz, só os passos dele, e o item tem de ser o id de um item', async () => {
    const s = await preparado({ CADASTRO_ADMINS: `${CHEFE},outro.chefe@empresa.com` });
    const { passo } = await apagar(s);
    darPapel(s.db, 'ana@empresa.com', 'designer');
    const pedir = (quem: ReturnType<typeof s.como>) => quem('/api/pendencias/desfazer', { method: 'POST', body: JSON.stringify({ passo: passo.id }) });
    expect((await pedir(s.como('ana@empresa.com'))).status).toBe(403);
    expect((await pedir(s.como(CHEFE, 'designer'))).status).toBe(403);
    expect((await s.chefe('/api/pendencias/desfazer')).status).toBe(405);
    expect((await pedir(s.como('outro.chefe@empresa.com'))).status).toBe(404);
    for (const item of [-1, 0, 1.5, 'abc', {}]) expect((await desfazer(s, passo, item)).status).toBe(400);
    expect(await (await s.como('outro.chefe@empresa.com')('/api/pendencias')).json()).toMatchObject({ itens: { resolvidos: [] } });
    expect((await s.ler()).itens.resolvidos).toHaveLength(1);
  });
});

/* As portas (#595): o bloco Pendências do Hoje conta como a rota conta, só para o Administrador de verdade. As linhas de
   pessoas e de sistema continuam para quem cuida da Configuração. */
describe('o bloco Pendências do Hoje', () => {
  type Linha = { id: string; n: number; nomes: string[]; ir: { t: string; aba?: string } };
  const doBloco = async (r: Response) => ((await r.json()) as { pendencias?: Linha[] }).pendencias;

  it('uma linha por lista com itens, com o número e os títulos da rota, levando à aba dela', async () => {
    const { chefe, ler } = await preparado();
    const casos = (await ler()).itens.duplicadas;
    const linhas = await doBloco(await chefe('/api/inicio'));
    const daLista = linhas?.find((l) => l.ir.t === 'pendencias' && l.id === 'duplicadas');
    expect(daLista).toMatchObject({ id: 'duplicadas', ir: { aba: 'duplicadas' }, n: casos.length });
    expect([...(daLista?.nomes ?? [])].sort()).toEqual(casos.map((c) => c.titulo).sort());
  });

  it('a contagem da porta da Configuração soma o que o bloco do Hoje conta, e só o Administrador de verdade a lê', async () => {
    const { chefe, como } = await preparado();
    const linhas = await doBloco(await chefe('/api/inicio'));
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
      const linhas = await doBloco(await pedir('/api/inicio'));
      expect(linhas?.map((l) => l.id)).toContain('esperando');
      expect(linhas?.filter((l) => l.ir.t === 'pendencias')).toEqual([]);
    }
  });
});

/* A Manutenção (#602): a Produção fora do Trello e o apagar que parou no meio aparecem, somem quando resolvidos e voltam
   com o desfazer dos Resolvidos; o "Tentar de novo" refaz só o que falhou. */
describe('a Manutenção das Pendências', () => {
  type S = Awaited<ReturnType<typeof preparado>>;
  type Passo = EntradaDasPendencias['itens']['resolvidos'][number];
  const idDoRegistro = async (s: S, registro: string) => ((await (await s.chefe(`/api/producoes?registro=${registro}`)).json()) as { producoes: { id: string }[] }).producoes[0].id;
  const foraDoTrello = (s: S, producao: string, como: 'apagado' | 'movido' | 'arquivado') => s.db.prepare('UPDATE producoes SET fora_do_trello = ? WHERE id = ?').run(JSON.stringify({ como, em: new Date().toISOString() }), producao);
  const avisos = async (s: S) => (await s.ler()).itens.manutencao;
  const desfazer = (s: S, passo: Passo) => s.post('/api/pendencias/desfazer', { passo: passo.id });
  const ultimoPasso = async (s: S) => (await s.ler()).itens.resolvidos[0];
  /** O prazo do desfazer passou: o apagar vai ao Teable e ao Trello agora. */
  const passarDoPrazo = async (s: S, producao: string) => {
    s.andar(66_000);
    return s.app.apagarNoTrelloAgora(producao);
  };
  const naoGet = (pedidos: string[]) => pedidos.filter((p) => !p.startsWith('GET '));

  it('a Produção fora do Trello aparece com o caso de Duplicadas ligado; o arquivado não é aviso', async () => {
    const s = await preparado();
    const [um, dois] = [await idDoRegistro(s, 'recUm'), await idDoRegistro(s, 'recDois')];
    // a Produção arquivada (a do card 0001) não é aviso, nem o card arquivado no Trello
    foraDoTrello(s, um, 'movido');
    foraDoTrello(s, dois, 'movido');
    foraDoTrello(s, await idDoRegistro(s, 'recTres'), 'arquivado');
    const caso = (await s.ler()).itens.duplicadas.find((c) => c.titulo === VIRADA)!;
    expect(await avisos(s)).toEqual([
      { id: `fora:${dois}`, tipo: 'fora', producao: dois, titulo: VIRADA, praca: 'SP', codigo: '0002', em: expect.any(String), como: 'movido', url: `https://trello.com/c/${card(2)}`, artes: { entregues: 0, total: 1 }, tambem: { caso: caso.id, codigos: ['0001'] }, apagadaHoje: null },
    ]);
    expect(pendencias(await s.ler()).listas.find((l) => l.id === 'manutencao')).toMatchObject({ nome: 'Manutenção', icone: 'ajustes', total: 1 });
  });

  it('"Manter sem card" tira o aviso, vira um passo, e o desfazer traz o aviso de volta; o card que sai de novo avisa de novo', async () => {
    const s = await preparado();
    const sem = await idDoRegistro(s, 'recTres');
    foraDoTrello(s, sem, 'apagado');
    const r = await s.post('/api/pendencias/manter-sem-card', { producao: sem });
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual({ feito: true, producao: sem, passo: expect.any(String) });
    expect(await avisos(s)).toEqual([]);
    const passo = await ultimoPasso(s);
    expect(passo).toMatchObject({ lista: 'manutencao', texto: `${PRAIA}: fica sem card (o card 0003 saiu do Trello)`, itens: [{ verbo: 'Voltar a avisar', naoDesfaz: null }] });
    expect((await desfazer(s, passo)).status).toBe(200);
    expect((await avisos(s)).map((a) => a.id)).toEqual([`fora:${sem}`]);
    expect((await s.ler()).itens.resolvidos).toEqual([]);
    // mantida de novo, e o card volta ao Trello e sai outra vez: o aviso volta
    expect((await s.post('/api/pendencias/manter-sem-card', { producao: sem })).status).toBe(200);
    s.andar(1000);
    s.db.prepare('UPDATE producoes SET fora_do_trello = ? WHERE id = ?').run(JSON.stringify({ como: 'apagado', em: new Date(Date.now() + 1000).toISOString() }), sem);
    expect((await avisos(s)).map((a) => a.id)).toEqual([`fora:${sem}`]);
    expect((await s.post('/api/pendencias/manter-sem-card', { producao: await idDoRegistro(s, 'recQuatro') })).status).toBe(404);
  });

  it('"Apagar a Produção" fora do Trello é só no PROMeiro: nada vai ao Trello nem ao Teable, e o desfazer vale depois dos 60 s', async () => {
    const s = await preparado();
    const sem = await idDoRegistro(s, 'recTres');
    foraDoTrello(s, sem, 'apagado');
    const r = await s.post('/api/pendencias/apagar', { producao: sem, fica: null, lista: 'manutencao' });
    expect(await r.json()).toMatchObject({ feito: true, trello: false, passo: expect.any(String) });
    expect(await avisos(s)).toEqual([]);
    const passo = await ultimoPasso(s);
    expect(passo).toMatchObject({ lista: 'manutencao', texto: `${PRAIA}: apagada a Produção do card 0003, que já tinha saído do Trello`, itens: [{ verbo: 'Devolver a Produção', naoDesfaz: null }] });
    // passado o prazo da caixinha, nada sai: a linha (com as artes do acervo) fica no Teable
    expect(await passarDoPrazo(s, sem)).toBeNull();
    expect(s.teable.estado.pedidos.filter((p: string) => p.startsWith('DELETE'))).toEqual([]);
    expect(naoGet(s.pedidosAoTrello)).toEqual([]);
    expect((await ultimoPasso(s)).itens[0].naoDesfaz).toBeNull();
    expect((await desfazer(s, passo)).status).toBe(200);
    expect((await avisos(s)).map((a) => a.id)).toEqual([`fora:${sem}`]);
  });

  it('o card que voltou ao Trello não se apaga pela Manutenção', async () => {
    const s = await preparado();
    const sem = await idDoRegistro(s, 'recTres');
    foraDoTrello(s, sem, 'apagado');
    expect((await avisos(s)).map((a) => a.id)).toEqual([`fora:${sem}`]);
    // o card volta ao quadro antes do clique
    s.db.prepare('UPDATE producoes SET fora_do_trello = NULL WHERE id = ?').run(sem);
    const r = await s.post('/api/pendencias/apagar', { producao: sem, fica: null, lista: 'manutencao' });
    expect(r.status).toBe(409);
    expect((await r.json()).erro).toMatch(/voltou ao Trello/);
    await passarDoPrazo(s, sem);
    expect(naoGet(s.pedidosAoTrello)).toEqual([]);
    expect((await s.ler()).itens.resolvidos).toEqual([]);
  });

  it('o apagar que parou no Trello com o card que já sumiu de lá (404): o "Tentar de novo" termina e o aviso some', async () => {
    const s = await preparado();
    const [um, dois] = [await idDoRegistro(s, 'recUm'), await idDoRegistro(s, 'recDois')];
    expect((await s.post('/api/pendencias/apagar', { producao: um, fica: dois })).status).toBe(200);
    s.trelloRecusa.sim = true;
    await passarDoPrazo(s, um);
    expect((await avisos(s)).map((a) => a.id)).toEqual([`apagar:${um}`]);
    // alguém apaga o card à mão no Trello: o DELETE seguinte responde 404
    s.trelloRecusa.status = 404;
    expect((await s.post('/api/pendencias/tentar-de-novo', { producao: um })).status).toBe(200);
    expect(await avisos(s)).toEqual([]);
  });

  it('o aviso diz que a pessoa apagou hoje a duplicada dele nas Duplicadas', async () => {
    const s = await preparado();
    const [um, dois] = [await idDoRegistro(s, 'recUm'), await idDoRegistro(s, 'recDois')];
    expect((await s.post('/api/pendencias/apagar', { producao: um, fica: dois })).status).toBe(200);
    foraDoTrello(s, dois, 'movido');
    expect((await avisos(s))[0]).toMatchObject({ producao: dois, apagadaHoje: '0001', tambem: null });
    // para outro Administrador, não
    const outro = await (await s.como('outro.chefe@empresa.com')('/api/pendencias')).json();
    expect(outro.itens?.manutencao?.[0]?.apagadaHoje ?? null).toBeNull();
  });

  it('o apagar que parou no Teable aparece; "Deixar no Teable" tira o aviso e o desfazer o traz de volta', async () => {
    const s = await preparado();
    const sem = await idDoRegistro(s, 'recCinco');
    expect((await s.post('/api/pendencias/apagar', { producao: sem, fica: null })).status).toBe(200);
    s.teable.estado.falhar = (metodo: string) => metodo === 'DELETE';
    expect(await passarDoPrazo(s, sem)).toMatchObject({ status: 502 });
    expect(await avisos(s)).toEqual([{ id: `apagar:${sem}`, tipo: 'apagar', producao: sem, titulo: 'Sem Card Fictício 22/12 SP', praca: 'SP', codigo: '', em: expect.any(String), url: null, por: expect.any(String), teable: true, trello: false, erro: expect.any(String), tambem: null }]);
    const r = await s.post('/api/pendencias/deixar-no-teable', { producao: sem });
    expect(r.status).toBe(200);
    expect(await avisos(s)).toEqual([]);
    const passo = await ultimoPasso(s);
    expect(passo).toMatchObject({ lista: 'manutencao', texto: 'Sem Card Fictício 22/12 SP: a linha fica no banco de dados', itens: [{ verbo: 'Voltar a avisar', naoDesfaz: null }] });
    expect((await desfazer(s, passo)).status).toBe(200);
    expect((await avisos(s)).map((a) => a.id)).toEqual([`apagar:${sem}`]);
    expect((await s.post('/api/pendencias/deixar-no-teable', { producao: await idDoRegistro(s, 'recTres') })).status).toBe(409);
  });

  it('"Tentar de novo" no Teable: falhou de novo, o aviso fica; respondeu, a linha sai e o aviso some', async () => {
    const s = await preparado();
    const sem = await idDoRegistro(s, 'recCinco');
    expect((await s.post('/api/pendencias/apagar', { producao: sem, fica: null })).status).toBe(200);
    s.teable.estado.falhar = (metodo: string) => metodo === 'DELETE';
    await passarDoPrazo(s, sem);
    const deNovo = await s.post('/api/pendencias/tentar-de-novo', { producao: sem });
    expect(deNovo.status).toBe(502);
    expect((await avisos(s)).map((a) => a.id)).toEqual([`apagar:${sem}`]);
    s.teable.estado.falhar = null;
    expect((await s.post('/api/pendencias/tentar-de-novo', { producao: sem })).status).toBe(200);
    expect(await avisos(s)).toEqual([]);
    expect(await ultimoPasso(s)).toMatchObject({ lista: 'manutencao', texto: 'Sem Card Fictício 22/12 SP: o apagar terminou', itens: [{ naoDesfaz: 'O que faltava do apagar foi feito: não se desfaz por aqui.' }] });
    expect((await s.post('/api/pendencias/tentar-de-novo', { producao: sem })).status).toBe(409);
  });

  it('"Tentar de novo" refaz só o que falhou: com o acervo já passado, só o card vai ao Trello', async () => {
    const s = await preparado();
    const [um, dois] = [await idDoRegistro(s, 'recUm'), await idDoRegistro(s, 'recDois')];
    expect((await s.post('/api/pendencias/apagar', { producao: um, fica: dois })).status).toBe(200);
    s.trelloRecusa.sim = true;
    await passarDoPrazo(s, um);
    expect(s.acervo.map((a) => (a.fields.claquete as { id: string }[])[0].id)).toEqual(['recDois', 'recDois']);
    expect(await avisos(s)).toEqual([expect.objectContaining({ id: `apagar:${um}`, teable: false, trello: true, codigo: '0001' })]);
    // com o card ainda no Trello, a linha não fica no Teable
    expect((await s.post('/api/pendencias/deixar-no-teable', { producao: um })).status).toBe(409);
    s.trelloRecusa.sim = false;
    const acervoAntes = s.teable.estado.pedidos.filter((p: string) => p.startsWith('PATCH')).length;
    const deletesAntes = s.pedidosAoTrello.filter((p) => p === `DELETE /1/cards/${card(1)}`).length;
    expect((await s.post('/api/pendencias/tentar-de-novo', { producao: um })).status).toBe(200);
    expect(s.teable.estado.pedidos.filter((p: string) => p.startsWith('PATCH')).length).toBe(acervoAntes);
    expect(s.pedidosAoTrello.filter((p) => p === `DELETE /1/cards/${card(1)}`).length).toBe(deletesAntes + 1);
    expect(await avisos(s)).toEqual([]);
  });

  it('"Tentar de novo" depois do acervo que falhou refaz o acervo e o Trello', async () => {
    const s = await preparado();
    const [um, dois] = [await idDoRegistro(s, 'recUm'), await idDoRegistro(s, 'recDois')];
    expect((await s.post('/api/pendencias/apagar', { producao: um, fica: dois })).status).toBe(200);
    s.teable.estado.falhar = (metodo: string) => metodo === 'PATCH';
    await passarDoPrazo(s, um);
    expect(await avisos(s)).toEqual([expect.objectContaining({ id: `apagar:${um}`, teable: true, trello: true })]);
    expect(naoGet(s.pedidosAoTrello)).toEqual([]);
    s.teable.estado.falhar = null;
    expect((await s.post('/api/pendencias/tentar-de-novo', { producao: um })).status).toBe(200);
    expect(s.acervo.map((a) => (a.fields.claquete as { id: string }[])[0].id)).toEqual(['recDois', 'recDois']);
    expect(s.pedidosAoTrello).toContain(`DELETE /1/cards/${card(1)}`);
    expect(await avisos(s)).toEqual([]);
  });

  it('só o Administrador age na Manutenção', async () => {
    const s = await preparado();
    darPapel(s.db, 'ana@empresa.com', 'designer');
    for (const caminho of ['/api/pendencias/manter-sem-card', '/api/pendencias/tentar-de-novo', '/api/pendencias/deixar-no-teable', '/api/pendencias/voltar-o-trello', '/api/pendencias/deixar-o-trello'])
      for (const pedir of [s.como('ana@empresa.com'), s.como(CHEFE, 'designer')]) expect((await pedir(caminho, { method: 'POST', body: '{}' })).status).toBe(403);
  });
});

describe('as Produções sem atração (#597)', () => {
  const doCard = (n: number) => card(n).slice(-4);

  it('a rota lista as Produções dos últimos 90 dias sem atração, com o código, o card e a entrega; a que acha a atração pela key fica fora', async () => {
    const { ler } = await preparado();
    const l = await ler();
    const ps = l.itens.producoes;
    expect(ps.map((p) => p.claquete).sort()).toEqual([PRAIA, PRAIA, SEM_CARD]);
    const praia = ps.find((p) => p.codigo === doCard(3))!;
    expect(praia).toMatchObject({ praca: 'RJ', url: `https://trello.com/c/${card(3)}`, faltas: ['atracao'], entrega: null });
    expect(ps.find((p) => p.claquete === SEM_CARD)).toMatchObject({ codigo: '', url: null });
    expect(l.atracoes).toEqual(expect.arrayContaining([FESTIVAL, 'Virada na Avenida']));
    // a aba das Produções vem antes das Duplicadas (as Atrações, #600, vêm antes: as do teste não têm categoria)
    expect(pendencias(l).listas.map((x) => [x.id, x.total])).toEqual([['atracoes', 2], ['producoes', 3], ['duplicadas', 2], ['manutencao', 0]]);
  });

  it('ligar grava pela rota do card: a Produção sai, o passo vai para os Resolvidos, e o desfazer a devolve', async () => {
    const { ler, post } = await preparado();
    const praia = (await ler()).itens.producoes.find((p) => p.codigo === doCard(3))!;
    const r = await post('/api/pendencias/ligar', { producoes: [praia.id], campo: 'atracao', valor: FESTIVAL });
    expect(r.status).toBe(200);
    const { passo } = (await r.json()) as { passo: string };
    let l = await ler();
    expect(l.itens.producoes.map((p) => p.id)).not.toContain(praia.id);
    expect(l.itens.producoes).toHaveLength(2);
    // a claquete se repete na lista: o passo leva o código do card
    expect(l.itens.resolvidos).toEqual([expect.objectContaining({ lista: 'producoes', texto: `${PRAIA} (${doCard(3)}): atração ${FESTIVAL}`, itens: [expect.objectContaining({ verbo: 'Desligar a atração', naoDesfaz: null })] })]);
    expect(l.itens.resolvidos[0].id).toBe(passo);
    const desfeito = await post('/api/pendencias/desfazer', { passo });
    expect(desfeito.status).toBe(200);
    l = await ler();
    expect(l.itens.producoes.map((p) => p.id)).toContain(praia.id);
    expect(l.itens.resolvidos).toEqual([]);
  });

  it('ligar a uma atração sem key liga só aquela Produção e não grava a key na atração', async () => {
    const { ler, post, chefe, keys, atracoes } = await preparado();
    const [praia, outra] = (await ler()).itens.producoes.filter((p) => p.claquete === PRAIA);
    expect((await post('/api/pendencias/ligar', { producoes: [praia.id], campo: 'atracao', valor: FESTIVAL })).status).toBe(200);
    expect(keys).toEqual([]);
    expect(atracoes.find((a) => a.id === 'recAtrFestival')?.fields.pattern).toEqual([]);
    const cadastro = (await (await chefe('/api/cadastros')).json()) as { atracoes: { nome: string; keys: unknown[] }[] };
    expect(cadastro.atracoes.find((a) => a.nome === FESTIVAL)?.keys).toEqual([]);
    // a outra Produção da mesma claquete continua sem atração
    expect((await ler()).itens.producoes.map((p) => p.id)).toContain(outra.id);
  });

  it('recusa o que não dá: a atração fora do cadastro, a Produção que já tem atração, quem não é Administrador', async () => {
    const { ler, post, db, como } = await preparado();
    const [praia] = (await ler()).itens.producoes;
    expect((await post('/api/pendencias/ligar', { producoes: [praia.id], campo: 'atracao', valor: 'Atração Que Não Existe' })).status).toBe(404);
    expect((await post('/api/pendencias/ligar', { producoes: [praia.id], campo: 'atracao', valor: '' })).status).toBe(400);
    expect((await post('/api/pendencias/ligar', { producoes: [''], campo: 'atracao', valor: FESTIVAL })).status).toBe(400);
    expect((await post('/api/pendencias/ligar', { producoes: [praia.id], campo: 'atracao', valor: FESTIVAL })).status).toBe(200);
    expect((await post('/api/pendencias/ligar', { producoes: [praia.id], campo: 'atracao', valor: FESTIVAL })).status).toBe(409);
    expect((await ler()).itens.resolvidos).toHaveLength(1);
    darPapel(db, 'ana@empresa.com', 'designer');
    expect((await como('ana@empresa.com')('/api/pendencias/ligar', { method: 'POST', body: JSON.stringify({ producoes: [praia.id], campo: 'atracao', valor: FESTIVAL }) })).status).toBe(403);
  });

  it('a atração trocada depois (no card) não se desfaz pelo passo; desligada depois, o passo sai dos Resolvidos', async () => {
    const { ler, post, db } = await preparado();
    const [praia, outra] = (await ler()).itens.producoes.filter((p) => p.claquete === PRAIA);
    // o card aberto de outra pessoa grava a atração da Produção no PROMeiro
    const noCard = (id: string, atracao: string) => db.prepare('UPDATE producoes SET atracao = ? WHERE id = ?').run(atracao, id);
    await post('/api/pendencias/ligar', { producoes: [praia.id], campo: 'atracao', valor: FESTIVAL });
    noCard(praia.id, 'Virada na Avenida');
    const [passo] = (await ler()).itens.resolvidos;
    expect(passo.itens[0].naoDesfaz).toMatch(/Virada na Avenida/);
    expect((await post('/api/pendencias/desfazer', { passo: passo.id })).status).toBe(409);

    await post('/api/pendencias/ligar', { producoes: [outra.id], campo: 'atracao', valor: FESTIVAL });
    expect((await ler()).itens.resolvidos).toHaveLength(2);
    noCard(outra.id, '');
    expect((await ler()).itens.resolvidos.map((x) => x.id)).toEqual([passo.id]);
  });

  const atracaoGuardada = (db: { prepare: (sql: string) => { get: (id: string) => unknown } }, id: string) => (db.prepare('SELECT atracao FROM producoes WHERE id = ?').get(id) as { atracao: string | null }).atracao;
  const linksDaLinha = (producao: ReturnType<typeof registro>[], id: string) => ((producao.find((l) => l.id === id)!.fields.atracao ?? []) as { id: string }[]).map((x) => x.id);

  it('o Desfazer volta a Produção a sem escolha (null) e tira do Teable só o link que o ligar pôs', async () => {
    const { ler, post, db, producao } = await preparado();
    // a linha do card já tinha um link a outra atração no Teable
    producao.find((l) => l.id === 'recTres')!.fields.atracao = [{ id: 'recAtrVirada', title: 'Virada na Avenida' }];
    const praia = (await ler()).itens.producoes.find((p) => p.codigo === doCard(3))!;
    const r = await post('/api/pendencias/ligar', { producoes: [praia.id], campo: 'atracao', valor: FESTIVAL });
    const { passo } = (await r.json()) as { passo: string };
    expect(linksDaLinha(producao, 'recTres')).toEqual(['recAtrFestival', 'recAtrVirada']);
    expect((await post('/api/pendencias/desfazer', { passo })).status).toBe(200);
    expect(atracaoGuardada(db, praia.id)).toBeNull();
    expect(linksDaLinha(producao, 'recTres')).toEqual(['recAtrVirada']);
  });

  it('a Produção desfeita volta a ler a atração: a key gravada depois nas Atrações (#600) a tira da lista', async () => {
    const { ler, post } = await preparado();
    const [praia] = (await ler()).itens.producoes.filter((p) => p.claquete === PRAIA);
    const { passo } = (await (await post('/api/pendencias/ligar', { producoes: [praia.id], campo: 'atracao', valor: FESTIVAL })).json()) as { passo: string };
    expect((await post('/api/pendencias/desfazer', { passo })).status).toBe(200);
    const festival = (await ler()).itens.atracoes.find((a) => a.nome === FESTIVAL)!;
    expect((await post('/api/pendencias/atracao', { atracao: festival.id, campo: 'keys', valor: ['PRAIA FICTICIA'] })).status).toBe(200);
    expect((await ler()).itens.producoes.map((p) => p.claquete)).not.toContain(PRAIA);
  });

  it('o link que já estava no Teable antes de ligar fica lá depois do Desfazer', async () => {
    const { ler, post, producao } = await preparado();
    producao.find((l) => l.id === 'recTres')!.fields.atracao = [{ id: 'recAtrFestival', title: FESTIVAL }];
    const praia = (await ler()).itens.producoes.find((p) => p.codigo === doCard(3))!;
    const { passo } = (await (await post('/api/pendencias/ligar', { producoes: [praia.id], campo: 'atracao', valor: FESTIVAL })).json()) as { passo: string };
    expect((await post('/api/pendencias/desfazer', { passo })).status).toBe(200);
    expect(linksDaLinha(producao, 'recTres')).toEqual(['recAtrFestival']);
  });

  it('logo depois de cadastrar a atração pelo seletor, o ligar aceita a Produção que passou a achá-la pela claquete', async () => {
    const { ler, post, chefe, db } = await preparado();
    const [praia, outra] = (await ler()).itens.producoes.filter((p) => p.claquete === PRAIA);
    const cadastro = await chefe('/api/cadastros/atracoes', { method: 'POST', body: JSON.stringify({ nome: 'Praia Fictícia', keys: ['PRAIA FICTICIA'], categoria: 'SHOWS', acervo: 'proprio', campos: {} }) });
    expect(cadastro.status).toBe(200);
    // a claquete agora acha a atração: as duas saem da lista
    expect((await ler()).itens.producoes.map((p) => p.id)).not.toContain(praia.id);
    const r = await post('/api/pendencias/ligar', { producoes: [praia.id], campo: 'atracao', valor: 'Praia Fictícia' });
    expect(r.status).toBe(200);
    expect(atracaoGuardada(db, praia.id)).toBe('Praia Fictícia');
    // outra atração, que ela não acha pela claquete, continua recusada
    expect((await post('/api/pendencias/ligar', { producoes: [outra.id], campo: 'atracao', valor: FESTIVAL })).status).toBe(409);
  });

  it('liga várias Produções num passo só, um item por Produção; o campo que não existe é recusado', async () => {
    const { ler, post } = await preparado();
    const [praia, outra] = (await ler()).itens.producoes.filter((p) => p.claquete === PRAIA);
    expect((await post('/api/pendencias/ligar', { producoes: [praia.id], campo: 'designer', valor: FESTIVAL })).status).toBe(400);
    const r = await post('/api/pendencias/ligar', { producoes: [praia.id, outra.id], campo: 'atracao', valor: FESTIVAL });
    expect(r.status).toBe(200);
    const l = await ler();
    expect(l.itens.producoes.map((p) => p.claquete)).toEqual([SEM_CARD]);
    expect(l.itens.resolvidos).toHaveLength(1);
    expect(l.itens.resolvidos[0].itens).toHaveLength(2);
  });

  it('o Administrador sem a ligação de designer liga a atração no card aberto e assina com o nome dele', async () => {
    const { ler, chefe, db } = await preparado();
    const praia = (await ler()).itens.producoes.find((p) => p.codigo === doCard(3))!;
    const r = await chefe('/api/producoes/atracao', { method: 'POST', body: JSON.stringify({ producao: praia.id, atracao: FESTIVAL }) });
    expect(r.status).toBe(200);
    expect(atracaoGuardada(db, praia.id)).toBe(FESTIVAL);
    const evento = db.prepare("SELECT quem_id, quem_nome FROM eventos WHERE producao_id = ? AND campo = 'atracao'").get(praia.id) as { quem_id: string; quem_nome: string };
    expect(evento.quem_id).toBe(CHEFE);
    expect(evento.quem_nome).toBeTruthy();
  });
});

describe('as Produções sem redator (#598)', () => {
  const VERTICAL = 'Vert(Virada na Avenida/F1) 30/12 SP';
  type Db = { prepare: (sql: string) => { run: (...a: unknown[]) => unknown; get: (...a: unknown[]) => unknown } };
  const idDoCard = (db: Db, n: number) => (db.prepare('SELECT id FROM producoes WHERE card_id = ?').get(card(n)) as { id: string }).id;
  const idDaClaquete = (db: Db, claquete: string) => (db.prepare('SELECT id FROM producoes WHERE claquete = ?').get(claquete) as { id: string }).id;
  /** um Roteiro guardado (`meta` fictícia) ligado à Produção */
  const ligarRoteiro = (db: Db, producao: string, roteiro: string, meta: Record<string, unknown>) => {
    const em = new Date().toISOString();
    db.prepare('INSERT INTO roteiros (id, dono_email, dono_nome, meta, doc, n_artes, criado_em, atualizado_em) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').run(roteiro, CHEFE, 'Chefe', JSON.stringify(meta), JSON.stringify({ type: 'doc', content: [] }), 0, em, em);
    db.prepare('UPDATE producoes SET roteiro_id = ? WHERE id = ?').run(roteiro, producao);
  };
  const metaDe = (db: Db, roteiro: string) => JSON.parse((db.prepare('SELECT meta FROM roteiros WHERE id = ?').get(roteiro) as { meta: string }).meta) as { claquete?: string; redator?: string; revisar?: string[] };

  /** a Virada (que acha a atração) com Roteiro sem redator; a vertical sem card, com Roteiro sem redator; a Praia do
      card 3 com Roteiro e redator; a Praia do card 4 sem Roteiro */
  async function comRoteiros() {
    const t = await preparado();
    t.db.prepare('UPDATE producoes SET claquete = ? WHERE card_id IS NULL').run(VERTICAL);
    ligarRoteiro(t.db, idDoCard(t.db, 2), 'rot-virada', { claquete: VIRADA, redator: '', revisar: ['Sem redator', 'Sem data'] });
    ligarRoteiro(t.db, idDaClaquete(t.db, VERTICAL), 'rot-vertical', { claquete: VERTICAL });
    ligarRoteiro(t.db, idDoCard(t.db, 3), 'rot-praia', { claquete: PRAIA, redator: 'Redatora Fictícia' });
    return t;
  }

  it('a rota lista as Produções com Roteiro e sem redator, a vertical também; a sem Roteiro não pede redator', async () => {
    const { ler, db } = await comRoteiros();
    const l = await ler();
    const faltas = Object.fromEntries(l.itens.producoes.map((p) => [p.codigo || p.claquete, p.faltas]));
    expect(faltas).toEqual({ [card(2).slice(-4)]: ['redator'], [VERTICAL]: ['atracao', 'redator'], [card(3).slice(-4)]: ['atracao'], [card(4).slice(-4)]: ['atracao'] });
    expect(l.itens.producoes.find((p) => p.id === idDoCard(db, 2))?.claquete).toBe(VIRADA);
    const p = pendencias(l, { filtro: 'redator' });
    expect(p.pilulas.producoes.map((x) => x.nome)).toEqual(['sem atração', 'sem redator']);
    expect(p.itens.producoes.map((x) => x.claquete).sort()).toEqual([VERTICAL, VIRADA].sort());
  });

  it('escolher grava o redator no Roteiro ligado: sai da lista, o card mostra o redator e o desfazer devolve', async () => {
    const { ler, post, db, chefe } = await comRoteiros();
    const virada = idDoCard(db, 2);
    const r = await post('/api/pendencias/ligar', { producoes: [virada], campo: 'redator', valor: 'Redatora Fictícia' });
    expect(r.status).toBe(200);
    const { passo } = (await r.json()) as { passo: string };
    // o que revisar é refeito pela regra de toda gravação: sai o "Sem redator"
    expect(metaDe(db, 'rot-virada')).toEqual({ claquete: VIRADA, redator: 'Redatora Fictícia', revisar: ['Nenhuma arte', 'Sem data'] });
    let l = await ler();
    expect(l.itens.producoes.map((x) => x.id)).not.toContain(virada);
    expect(l.itens.resolvidos).toEqual([expect.objectContaining({ id: passo, lista: 'producoes', texto: `${VIRADA}: redator Redatora Fictícia`, itens: [expect.objectContaining({ verbo: 'Tirar o redator', naoDesfaz: null })] })]);
    // o card aberto e o roteiro ligado
    const busca = (await (await chefe(`/api/producoes/busca?q=${encodeURIComponent('Virada na Avenida')}`)).json()) as { cards: { id: string; redator?: string }[] };
    expect(busca.cards.find((c) => c.id === virada)?.redator).toBe('Redatora Fictícia');
    const roteiro = (await (await chefe('/api/roteiros/rot-virada')).json()) as { meta: { redator: string } };
    expect(roteiro.meta.redator).toBe('Redatora Fictícia');

    expect((await post('/api/pendencias/desfazer', { passo })).status).toBe(200);
    // o desfazer grava o redator vazio (o PUT seguinte da revisão aberta não traz o de antes de volta) e o "Sem redator"
    // volta no lugar dele
    expect(metaDe(db, 'rot-virada')).toEqual({ claquete: VIRADA, redator: '', revisar: ['Nenhuma arte', 'Sem redator', 'Sem data'] });
    l = await ler();
    expect(l.itens.producoes.find((x) => x.id === virada)?.faltas).toEqual(['redator']);
    expect(l.itens.resolvidos).toEqual([]);
  });

  it('a vertical sem atração: o redator sai do item e a atração fica', async () => {
    const { ler, post, db } = await comRoteiros();
    const vertical = idDaClaquete(db, VERTICAL);
    expect((await post('/api/pendencias/ligar', { producoes: [vertical], campo: 'redator', valor: 'Nome Novo Fictício' })).status).toBe(200);
    expect(metaDe(db, 'rot-vertical').redator).toBe('Nome Novo Fictício');
    expect((await ler()).itens.producoes.find((x) => x.id === vertical)?.faltas).toEqual(['atracao']);
  });

  it('recusa a Produção sem Roteiro ou que já tem redator, e o nome vazio; o redator mudado depois não se desfaz', async () => {
    const { ler, post, db } = await comRoteiros();
    expect((await post('/api/pendencias/ligar', { producoes: [idDoCard(db, 4)], campo: 'redator', valor: 'Redatora Fictícia' })).status).toBe(409);
    expect((await post('/api/pendencias/ligar', { producoes: [idDoCard(db, 3)], campo: 'redator', valor: 'Redatora Fictícia' })).status).toBe(409);
    expect((await post('/api/pendencias/ligar', { producoes: [idDoCard(db, 2)], campo: 'redator', valor: ' ' })).status).toBe(400);
    expect(metaDe(db, 'rot-praia').redator).toBe('Redatora Fictícia');

    await post('/api/pendencias/ligar', { producoes: [idDoCard(db, 2)], campo: 'redator', valor: 'Redatora Fictícia' });
    // a revisão troca o redator depois
    db.prepare('UPDATE roteiros SET meta = ? WHERE id = ?').run(JSON.stringify({ claquete: VIRADA, redator: 'Outro Redator' }), 'rot-virada');
    const [passo] = (await ler()).itens.resolvidos;
    expect(passo.itens[0].naoDesfaz).toMatch(/Outro Redator/);
    expect((await post('/api/pendencias/desfazer', { passo: passo.id })).status).toBe(409);
    // tirado depois pela revisão: o passo sai dos Resolvidos
    db.prepare('UPDATE roteiros SET meta = ? WHERE id = ?').run(JSON.stringify({ claquete: VIRADA }), 'rot-virada');
    expect((await ler()).itens.resolvidos).toEqual([]);
  });

  it('o Roteiro de várias Produções (uma por praça) recebe o redator num item só, e todas saem da lista', async () => {
    const { ler, post, db } = await comRoteiros();
    const [virada, praia] = [idDoCard(db, 2), idDoCard(db, 4)];
    db.prepare('UPDATE producoes SET roteiro_id = ? WHERE id = ?').run('rot-virada', praia);
    expect((await ler()).itens.producoes.filter((x) => x.roteiro === 'rot-virada').map((x) => x.id).sort()).toEqual([virada, praia].sort());
    // pedir as duas não repete o Roteiro no passo
    const r = await post('/api/pendencias/ligar', { producoes: [virada, praia], campo: 'redator', valor: 'Redatora Fictícia' });
    expect(r.status).toBe(200);
    let l = await ler();
    expect(l.itens.producoes.filter((x) => x.faltas.includes('redator')).map((x) => x.id)).not.toContain(praia);
    expect(l.itens.producoes.find((x) => x.id === praia)?.faltas).toEqual(['atracao']);
    const [passo] = l.itens.resolvidos;
    expect(passo.itens).toHaveLength(1);
    expect(passo.texto).toBe(`${VIRADA}, ${PRAIA}: redator Redatora Fictícia`);
    expect((await post('/api/pendencias/desfazer', { passo: passo.id })).status).toBe(200);
    l = await ler();
    expect(l.itens.producoes.filter((x) => x.faltas.includes('redator')).map((x) => x.id)).toEqual(expect.arrayContaining([virada, praia]));
  });

  it('pedir uma Produção do Roteiro resolve as irmãs: um item com as claquetes de todas', async () => {
    const { ler, post, db } = await comRoteiros();
    const praia = idDoCard(db, 4);
    db.prepare('UPDATE producoes SET roteiro_id = ? WHERE id = ?').run('rot-virada', praia);
    expect((await post('/api/pendencias/ligar', { producoes: [idDoCard(db, 2)], campo: 'redator', valor: 'Redatora Fictícia' })).status).toBe(200);
    // a irmã não pede mais o redator, e pedir por ela agora é recusado
    expect((await post('/api/pendencias/ligar', { producoes: [praia], campo: 'redator', valor: 'Outro Nome' })).status).toBe(409);
    expect((await ler()).itens.resolvidos[0].texto).toBe(`${VIRADA}, ${PRAIA}: redator Redatora Fictícia`);
  });

  it('o lote das marcadas (#599): um passo só, um item por Roteiro (a irmã de praça vem junto), e o desfazer devolve todas', async () => {
    const { ler, post, db } = await comRoteiros();
    const [virada, praia, vertical] = [idDoCard(db, 2), idDoCard(db, 4), idDaClaquete(db, VERTICAL)];
    // a Praia do card 4 é a outra praça do Roteiro da Virada: a tela marca a Virada e a vertical
    db.prepare('UPDATE producoes SET roteiro_id = ? WHERE id = ?').run('rot-virada', praia);
    const r = await post('/api/pendencias/ligar', { producoes: [virada, vertical], campo: 'redator', valor: 'Redatora Fictícia' });
    expect(r.status).toBe(200);
    let l = await ler();
    expect(l.itens.producoes.filter((x) => x.faltas.includes('redator'))).toEqual([]);
    expect(l.itens.resolvidos).toHaveLength(1);
    const [passo] = l.itens.resolvidos;
    expect(passo.itens.map((i) => i.rotulo)).toEqual([`${VIRADA}, ${PRAIA}: redator Redatora Fictícia`, `${VERTICAL}: redator Redatora Fictícia`]);
    expect(passo.texto).toBe(`${VIRADA}, ${PRAIA}: redator Redatora Fictícia e mais 1`);
    expect((await post('/api/pendencias/desfazer', { passo: passo.id })).status).toBe(200);
    l = await ler();
    expect(l.itens.producoes.filter((x) => x.faltas.includes('redator')).map((x) => x.id).sort()).toEqual([virada, praia, vertical].sort());
    expect(l.itens.resolvidos).toEqual([]);
  });

  it('o lote cheio (#599): o corpo com 200 ids longos chega; com 201 o servidor diz o máximo; o grande demais diz o limite em KB', async () => {
    const { post } = await comRoteiros();
    const ids = (n: number) => Array.from({ length: n }, (_, i) => `rec${String(i).padStart(97, '0')}`);
    // os ids não existem: o pedido passa do corpo e chega à conferência das Produções
    const cheio = await post('/api/pendencias/ligar', { producoes: ids(MAXIMO_DO_LOTE), campo: 'atracao', valor: FESTIVAL });
    expect(cheio.status).toBe(409);
    const demais = await post('/api/pendencias/ligar', { producoes: ids(MAXIMO_DO_LOTE + 1), campo: 'atracao', valor: FESTIVAL });
    expect([demais.status, (await demais.json()).erro]).toEqual([400, `Até ${MAXIMO_DO_LOTE} Produções de uma vez.`]);
    const grande = await post('/api/pendencias/ligar', { producoes: ids(400), campo: 'atracao', valor: FESTIVAL });
    expect(grande.status).toBe(413);
    expect((await grande.json()).erro).toMatch(/^Não consegui terminar: Pedido grande demais para guardar \(até 26 KB\)\.$/);
  });

  it('o lote da atração (#599): um item por Produção, e a que não tem mais a falta recusa o lote inteiro sem gravar nada', async () => {
    const { ler, post, db } = await comRoteiros();
    const [praia3, praia4, vertical, virada] = [idDoCard(db, 3), idDoCard(db, 4), idDaClaquete(db, VERTICAL), idDoCard(db, 2)];
    // a Virada acha a atração: o lote que a inclui é recusado, e nada muda
    expect((await post('/api/pendencias/ligar', { producoes: [praia3, virada], campo: 'atracao', valor: FESTIVAL })).status).toBe(409);
    expect((await ler()).itens.resolvidos).toEqual([]);
    const r = await post('/api/pendencias/ligar', { producoes: [praia3, praia4, vertical], campo: 'atracao', valor: FESTIVAL });
    expect(r.status).toBe(200);
    const l = await ler();
    // a vertical continua sem redator: sai só a falta da atração
    expect(l.itens.producoes.map((x) => [x.id, x.faltas])).toEqual(expect.arrayContaining([[vertical, ['redator']]]));
    expect(l.itens.producoes.map((x) => x.id)).not.toContain(praia3);
    expect(l.itens.resolvidos).toHaveLength(1);
    expect(l.itens.resolvidos[0].itens).toHaveLength(3);
  });

  it('o nome com quebra de linha fica numa linha só', async () => {
    const { post, db } = await comRoteiros();
    expect((await post('/api/pendencias/ligar', { producoes: [idDoCard(db, 2)], campo: 'redator', valor: ' Redatora\n\tFictícia ' })).status).toBe(200);
    expect(metaDe(db, 'rot-virada').redator).toBe('Redatora Fictícia');
  });

  it('com a revisão aberta, grava só o redator e o que revisar na sala: o que a revisora mudou e ainda não gravou fica', async () => {
    const { base, post, db } = await comRoteiros();
    const Y = await import('yjs');
    const sinc = await import('y-protocols/sync');
    const cod = await import('lib0/encoding');
    const dec = await import('lib0/decoding');
    const { default: WS } = await import('ws');
    const doc = new Y.Doc();
    const ws = new WS(base.replace('http', 'ws') + '/api/colab/rot-virada', { headers: { 'cf-access-authenticated-user-email': CHEFE } });
    ws.binaryType = 'arraybuffer';
    ws.on('message', (dados: ArrayBuffer) => {
      const d = dec.createDecoder(new Uint8Array(dados));
      if (dec.readVarUint(d) !== 0) return;
      const e = cod.createEncoder();
      cod.writeVarUint(e, 0);
      sinc.readSyncMessage(d, e, doc, ws);
      if (cod.length(e) > 1) ws.send(cod.toUint8Array(e));
    });
    doc.on('update', (u: Uint8Array, origem: unknown) => {
      if (origem === ws || ws.readyState !== 1) return;
      const e = cod.createEncoder();
      cod.writeVarUint(e, 0);
      sinc.writeUpdate(e, u);
      ws.send(cod.toUint8Array(e));
    });
    await new Promise<void>((ok) => ws.on('open', () => ok()));
    const pausa = () => new Promise((ok) => setTimeout(ok, 150));
    // a revisão aberta preenche a meta da sala (como o editor faz) e a revisora troca o título, ainda sem gravar
    const meta = doc.getMap('meta');
    doc.transact(() => {
      for (const [k, v] of Object.entries(metaDe(db, 'rot-virada'))) meta.set(k, v);
      meta.set('titulo', 'Título digitado agora');
    });
    await pausa();
    expect((await post('/api/pendencias/ligar', { producoes: [idDoCard(db, 2)], campo: 'redator', valor: 'Redatora Fictícia' })).status).toBe(200);
    await pausa();
    expect(meta.toJSON()).toEqual({ claquete: VIRADA, titulo: 'Título digitado agora', redator: 'Redatora Fictícia', revisar: ['Nenhuma arte', 'Sem data'] });
    // no banco, só as duas chaves juntam
    expect(metaDe(db, 'rot-virada')).toEqual({ claquete: VIRADA, redator: 'Redatora Fictícia', revisar: ['Nenhuma arte', 'Sem data'] });
    ws.close();
  });
});
