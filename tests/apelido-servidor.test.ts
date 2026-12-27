// @vitest-environment node
import { createServer } from 'node:http';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { afterEach, describe, expect, it, onTestFinished, vi } from 'vitest';
// @ts-expect-error módulo JS sem tipos
import { abrirBanco, criarApp, fazerBackup } from '../servidor/app.mjs';
// @ts-expect-error módulo JS sem tipos
import { criarTrello } from '../servidor/trello.mjs';
// @ts-expect-error módulo JS sem tipos
import { comTabelas } from '../servidor/tabelas-do-teable.mjs';

/* O apelido da Claquete e as versões lidas do roteiro (#120) pela API: o apelido mora no id da Claquete (ADR 0015,
   #492), no SQLite do PROMeiro (e no backup); qualquer pessoa logada dá e tira, e o envio ao Trello e ao Teable
   continua com a claquete original. Trello e Teable falsos; claquetes, ids e endereços inventados. */

const ENV = {
  ACESSO: 'aberto',
  TRELLO_KEY: 'k',
  TRELLO_TOKEN: 't',
  TRELLO_LISTA: 'listaG5',
  TEABLE_URL: 'http://teable:3000',
  TEABLE_TOKEN: 'um-token-so',
  TEABLE_ARTE_PRODUCAO: 'tblProducao',
  ...comTabelas({ ARTE_producao: 'producao' }),
};
const semDescoberta = async () => ({ ok: false, status: 503, json: async () => ({}), text: async () => '' });

/** Trello e Teable (a API) de mentira, num fetch só: cada pedido fica em `pedidos`. */
function falsos() {
  const pedidos: { metodo: string; url: URL; corpo: unknown }[] = [];
  const buscar = async (endereco: string, init: RequestInit = {}) => {
    const url = new URL(endereco);
    const metodo = init.method ?? 'GET';
    pedidos.push({ metodo, url, corpo: typeof init.body === 'string' ? JSON.parse(init.body) : null });
    const ok = (dados: unknown) => ({ ok: true, status: 200, json: async () => dados, text: async () => '', arrayBuffer: async () => new ArrayBuffer(4) });
    if (url.host === 'teable:3000') return ok({ records: [{ id: 'rec1' }] });
    if (url.pathname === '/1/cards' && metodo === 'POST') return ok({ id: 'card1', shortUrl: 'https://trello.com/c/CARD1' });
    return ok({});
  };
  return { buscar, consultar: async () => [], pedidos };
}

let fechar: (() => Promise<void>)[] = [];
afterEach(async () => {
  await Promise.all(fechar.map((f) => f()));
  fechar = [];
});

async function subir({ db = abrirBanco(':memory:'), trello = undefined as unknown, env = {} as Record<string, string> } = {}) {
  const app = criarApp({ db, env: { ...ENV, ...env }, buscarNoTeable: semDescoberta, ...(trello ? { trello } : {}) });
  const servidor = createServer(app);
  await new Promise<void>((ok) => servidor.listen(0, ok));
  fechar.push(async () => {
    await new Promise<void>((ok) => servidor.close(() => ok()));
    await app.fechar?.();
  });
  const base = `http://localhost:${(servidor.address() as { port: number }).port}`;
  const como = (email: string) => (caminho: string, init: RequestInit = {}) =>
    fetch(base + caminho, { ...init, headers: { 'cf-access-authenticated-user-email': email, 'content-type': 'application/json', ...init.headers } });
  return { base, db, ana: como('ana@empresa.com'), beto: como('beto@empresa.com') };
}

const P = (texto: string, arte?: string) => ({ type: 'paragraph', content: [{ type: 'text', text: texto, ...(arte ? { marks: [{ type: 'arte', attrs: { id: arte } }] } : {}) }] });
const roteiro = (claquete: string, artes: string[]) => ({
  roteiro: { meta: { claquete }, doc: { type: 'doc', content: [P('LOC: o programa fictício.'), ...artes.map((a, i) => P(a, `a${i}`))] } },
  nArtes: artes.length,
});
const darApelido = (quem: (c: string, i?: RequestInit) => Promise<Response>, roteiroId: string, apelido: string) => quem('/api/apelidos', { method: 'PUT', body: JSON.stringify({ roteiro: roteiroId, apelido }) });
const darVersoes = (quem: (c: string, i?: RequestInit) => Promise<Response>, roteiroId: string, versoes: string) => quem('/api/apelidos', { method: 'PUT', body: JSON.stringify({ roteiro: roteiroId, versoes }) });
const guardar = (quem: (c: string, i?: RequestInit) => Promise<Response>, id: string, claquete: string, artes: string[] = []) => quem(`/api/roteiros/${id}`, { method: 'PUT', body: JSON.stringify(roteiro(claquete, artes)) });

describe('o apelido da Claquete, pelo id (#492)', () => {
  it('qualquer pessoa logada dá o apelido; todos leem, com a claquete original do roteiro; quem não entrou não vê', async () => {
    const { base, ana, beto } = await subir();
    await guardar(ana, 'rot-apelido-1', 'Show Fictício 25/11 (A)');
    expect(await (await ana('/api/apelidos')).json()).toEqual([]);
    expect((await darApelido(beto, 'rot-apelido-1', 'Show Fictício 25/11 (H)')).status).toBe(200);
    expect(await (await ana('/api/apelidos')).json()).toMatchObject([{ id: expect.any(String), roteiros: ['rot-apelido-1'], original: 'Show Fictício 25/11 (A)', apelido: 'Show Fictício 25/11 (H)', por: 'Beto', producoes: [] }]);
    expect((await fetch(`${base}/api/apelidos`)).status).toBe(401);
  });

  it('dois roteiros com o mesmo nome que não caem na mesma Produção são duas Claquetes: o apelido fica numa só', async () => {
    const { ana } = await subir();
    await guardar(ana, 'rot-apelido-1', 'Show Fictício 25/11 (A)');
    await guardar(ana, 'rot-apelido-2', 'SHOW FICTICIO 25/11 (H)');
    await darApelido(ana, 'rot-apelido-1', 'Um');
    expect((await (await ana('/api/apelidos')).json()).map((a: { roteiros: string[]; apelido: string }) => [a.roteiros, a.apelido])).toEqual([[['rot-apelido-1'], 'Um']]);
  });

  it('trocar grava por cima; "voltar ao original" (o apelido vazio ou igual à claquete) tira; apagar o roteiro não leva junto', async () => {
    const { ana } = await subir();
    await guardar(ana, 'rot-apelido-1', 'Show Fictício 25/11 (A)');
    await darApelido(ana, 'rot-apelido-1', 'Primeiro');
    await darApelido(ana, 'rot-apelido-1', 'Segundo');
    expect((await (await ana('/api/apelidos')).json()).map((a: { apelido: string }) => a.apelido)).toEqual(['Segundo']);
    await darApelido(ana, 'rot-apelido-1', '');
    expect(await (await ana('/api/apelidos')).json()).toEqual([]);
    await darApelido(ana, 'rot-apelido-1', 'Terceiro');
    await darApelido(ana, 'rot-apelido-1', 'Show Fictício 25/11 (A)');
    expect(await (await ana('/api/apelidos')).json()).toEqual([]);
    await darApelido(ana, 'rot-apelido-1', 'Quarto');
    await ana('/api/roteiros/rot-apelido-1', { method: 'DELETE' });
    // o apelido é da claquete: fica, sem o roteiro
    expect(await (await ana('/api/apelidos')).json()).toMatchObject([{ apelido: 'Quarto', original: 'Show Fictício 25/11 (A)', roteiros: [] }]);
  });

  it('vale para a Produção do roteiro; a outra praça, sem roteiro, nasce na própria Claquete', async () => {
    const db = abrirBanco(':memory:');
    const { ana } = await subir({ db });
    await guardar(ana, 'rot-apelido-1', 'Show Fictício 25/11 (A) SP');
    const agora = new Date().toISOString();
    const producao = db.prepare("INSERT INTO producoes (id, claquete, praca, etapa, roteiro_id, criada_em, atualizada_em) VALUES (?, ?, ?, 'entrada', ?, ?, ?)");
    producao.run('prod-sp', 'Show Fictício 25/11 (A) SP', 'SP', 'rot-apelido-1', agora, agora);
    producao.run('prod-rj-sem-roteiro', 'RIO Show Fictício 25/11 (A)', 'RJ', null, agora, agora);
    await darApelido(ana, 'rot-apelido-1', 'Show Fictício, a estreia');
    const [a] = await (await ana('/api/apelidos')).json();
    expect(a.producoes).toEqual(['prod-sp']);
  });

  it('no acesso privado, quem não lê o roteiro dá o apelido da Produção e o vê: o card muda, sem mostrar o roteiro', async () => {
    const db = abrirBanco(':memory:');
    const { ana, beto } = await subir({ db, env: { ACESSO: 'privado' } });
    await guardar(ana, 'rot-apelido-1', 'Show Fictício 25/11 (A)');
    const agora = new Date().toISOString();
    db.prepare("INSERT INTO producoes (id, claquete, praca, etapa, roteiro_id, criada_em, atualizada_em) VALUES ('prod-sp', 'Show Fictício 25/11 (A)', 'SP', 'entrada', 'rot-apelido-1', ?, ?)").run(agora, agora);
    const resposta = await beto('/api/apelidos', { method: 'PUT', body: JSON.stringify({ producao: 'prod-sp', apelido: 'Show Fictício, a estreia' }) });
    expect(resposta.status).toBe(200);
    const esperado = [{ original: 'Show Fictício 25/11 (A)', apelido: 'Show Fictício, a estreia', roteiros: [], producoes: ['prod-sp'] }];
    expect(await resposta.json()).toMatchObject(esperado);
    expect(await (await beto('/api/apelidos')).json()).toMatchObject(esperado);
    // sem Produção, o apelido do roteiro que ele não lê continua fora da lista
    await guardar(ana, 'rot-apelido-2', 'Outro Show 26/11 (A)');
    await darApelido(ana, 'rot-apelido-2', 'Outro');
    expect((await (await beto('/api/apelidos')).json()).map((a: { apelido: string }) => a.apelido)).toEqual(['Show Fictício, a estreia']);
  });

  it('o pedido mal feito: o roteiro que não existe, o apelido longo demais e o método', async () => {
    const { ana } = await subir();
    await guardar(ana, 'rot-apelido-1', 'Show 25/11');
    expect((await darApelido(ana, 'nao-existe-1', 'Nome')).status).toBe(404);
    expect((await darApelido(ana, 'rot-apelido-1', 'x'.repeat(201))).status).toBe(400);
    expect((await ana('/api/apelidos', { method: 'POST', body: '{}' })).status).toBe(405);
  });

  it('o apelido entra no backup', async () => {
    const db = abrirBanco(':memory:');
    const { ana } = await subir({ db });
    await guardar(ana, 'rot-apelido-1', 'Show Fictício 25/11 (A)');
    await darApelido(ana, 'rot-apelido-1', 'Show Fictício 25/11 (H)');
    const destino = fazerBackup(db, mkdtempSync(join(tmpdir(), 'promeiro-apelido-')));
    const copia = new DatabaseSync(destino);
    expect(copia.prepare("SELECT nome, apelido FROM claquetes WHERE apelido <> ''").all()).toEqual([{ nome: 'Show Fictício 25/11 (A)', apelido: 'Show Fictício 25/11 (H)' }]);
    copia.close();
  });

  it('o envio ao Trello e o registro no Teable levam a claquete original, não o apelido; o card do envio vem com o apelido', async () => {
    const f = falsos();
    const trello = (e: Record<string, string>, d: object) => criarTrello({ ...e, tabelas: ENV.tabelas }, { ...d, buscar: f.buscar, consultar: f.consultar });
    const { ana } = await subir({ trello });
    await guardar(ana, 'rot-apelido-1', 'Festa Fictícia 19/11 (A)', ['HOJE, 22H']);
    await darApelido(ana, 'rot-apelido-1', 'Festa Fictícia 19/11 (H)');
    const r = await (await ana('/api/roteiros/rot-apelido-1/trello', { method: 'POST', body: JSON.stringify({ artes: ['HOJE, 22H'], texto: 'x' }) })).json();
    expect(r.estado).toBe('enviado');
    const card = f.pedidos.find((p) => p.metodo === 'POST' && p.url.pathname === '/1/cards')!;
    expect(card.url.searchParams.get('name') ?? (card.corpo as { name: string }).name).toMatch(/19\/11 ?\(A\)$/);
    const registro = f.pedidos.find((p) => p.url.pathname === '/api/table/tblProducao/record')!.corpo as { records: { fields: { claquete: string } }[] };
    expect(registro.records[0].fields.claquete).toMatch(/^Festa Fictícia 19\/11 ?\(A\)$/);
    // o apelido continua só no PROMeiro
    expect(JSON.stringify(f.pedidos)).not.toContain('19/11 (H)');
    expect((await (await ana('/api/apelidos')).json())[0]).toMatchObject({ roteiros: ['rot-apelido-1'] });
  });
});

describe('as versões à mão no apelido (#152)', () => {
  it('a claquete sem código e sem versão no roteiro recebe as versões à mão; o nome continua o original', async () => {
    const { ana, beto } = await subir();
    await guardar(ana, 'rot-mao-1', 'Show Fictício 27/11', ['AO VIVO']);
    expect((await darVersoes(beto, 'rot-mao-1', '(ah)')).status).toBe(200);
    const [a] = await (await ana('/api/apelidos')).json();
    expect(a).toMatchObject({ roteiros: ['rot-mao-1'], apelido: '', versoes: 'AH', por: 'Beto' });
    expect(a.versoesDaChamada).toEqual({ lista: expect.any(Array), de: 'mao' });
  });

  it('o nome e as versões se editam cada um sem mexer no outro; os dois vazios tiram o apelido', async () => {
    const { ana } = await subir();
    await guardar(ana, 'rot-mao-2', 'Show Fictício 27/11 (A)');
    await darVersoes(ana, 'rot-mao-2', 'MNT');
    await darApelido(ana, 'rot-mao-2', 'A grade fictícia');
    expect(await (await ana('/api/apelidos')).json()).toMatchObject([{ apelido: 'A grade fictícia', versoes: 'MNT' }]);
    await darApelido(ana, 'rot-mao-2', '');
    expect(await (await ana('/api/apelidos')).json()).toMatchObject([{ apelido: '', versoes: 'MNT' }]);
    // as versões vazias voltam ao valor inicial (o código do nome): sem nada à mão nem nome novo, o apelido sai
    await darVersoes(ana, 'rot-mao-2', '');
    expect(await (await ana('/api/apelidos')).json()).toEqual([]);
  });

  it('sem nada à mão, o apelido diz as versões iniciais e de onde vieram (o nome, senão o roteiro)', async () => {
    const { ana } = await subir();
    await guardar(ana, 'rot-mao-3', 'Show Fictício 27/11', ['HOJE']);
    await darApelido(ana, 'rot-mao-3', 'A estreia fictícia');
    const [a] = await (await ana('/api/apelidos')).json();
    expect([a.versoes, a.versoesDaChamada.de, a.versoesDaChamada.lista.map((v: { codigo: string }) => v.codigo)]).toEqual(['', 'roteiro', ['H']]);
    await darApelido(ana, 'rot-mao-3', 'A estreia fictícia 27/11 (N)');
    expect((await (await ana('/api/apelidos')).json())[0].versoesDaChamada.de).toBe('apelido');
  });

  it('o código desconhecido é recusado; as versões entram no backup; o envio continua com a claquete original', async () => {
    const db = abrirBanco(':memory:');
    const { ana } = await subir({ db });
    await guardar(ana, 'rot-mao-4', 'Show Fictício 27/11 (A)');
    expect((await darVersoes(ana, 'rot-mao-4', 'XYZ')).status).toBe(400);
    expect((await darVersoes(ana, 'rot-mao-4', 'AA')).status).toBe(400);
    await darVersoes(ana, 'rot-mao-4', 'H');
    const destino = fazerBackup(db, mkdtempSync(join(tmpdir(), 'promeiro-versoes-')));
    const copia = new DatabaseSync(destino);
    expect(copia.prepare('SELECT nome, apelido, versoes FROM claquetes WHERE versoes IS NOT NULL').all()).toEqual([{ nome: 'Show Fictício 27/11 (A)', apelido: '', versoes: 'H' }]);
    copia.close();
    // a claquete guardada não muda
    expect((await (await ana('/api/roteiros')).json())[0].meta.claquete).toBe('Show Fictício 27/11 (A)');
  });
});

describe('a opção "Mostrar o código das versões" (#152), lembrada por pessoa', () => {
  const lembrar = (quem: (c: string, i?: RequestInit) => Promise<Response>, valor: unknown) => quem('/api/eu/preferencias', { method: 'PUT', body: JSON.stringify({ 'versoes.codigo': valor }) });
  it('cada pessoa liga ou desliga; o valor que não é ligado nem desligado é recusado', async () => {
    const { ana, beto } = await subir();
    expect((await lembrar(ana, false)).status).toBe(200);
    expect((await (await ana('/api/eu')).json()).preferencias).toMatchObject({ 'versoes.codigo': false });
    expect((await (await beto('/api/eu')).json()).preferencias?.['versoes.codigo']).toBeUndefined();
    expect((await lembrar(ana, 'sim')).status).toBe(400);
  });
});

describe('as versões lidas do roteiro', () => {
  it('saem das artes do roteiro guardado e vêm na fila, com as etiquetas', async () => {
    const { ana } = await subir();
    await ana('/api/roteiros/rot-versoes-1', { method: 'PUT', body: JSON.stringify(roteiro('Show Fictício 25/11 (A)', ['HOJE, 22H30', 'AMANHÃ', 'AO VIVO'])) });
    const [r] = await (await ana('/api/roteiros')).json();
    expect(r.versoesLidas).toEqual([
      { codigo: 'A', rotulo: 'amanhã', conhecida: true },
      { codigo: 'H', rotulo: 'hoje', conhecida: true },
    ]);
    // a arte desmarcada sai, e a versão com ela
    await ana('/api/roteiros/rot-versoes-1', { method: 'PUT', body: JSON.stringify(roteiro('Show Fictício 25/11 (A)', ['AO VIVO'])) });
    expect((await (await ana('/api/roteiros')).json())[0].versoesLidas).toEqual([]);
  });
});

describe('as versões da chamada nos cards (#121), prontas da API', () => {
  type Versoes = { lista: { codigo: string; rotulo: string }[]; de: string | null };
  const rotulos = (v: Versoes) => v.lista.map((x) => x.rotulo);
  /** O roteiro com a data de exibição (o dia das etiquetas sem data na claquete) e as artes marcadas. */
  const comData = (quem: (c: string, i?: RequestInit) => Promise<Response>, id: string, claquete: string, artes: string[] = []) =>
    quem(`/api/roteiros/${id}`, { method: 'PUT', body: JSON.stringify({ roteiro: { meta: { claquete, dataExibicao: '2026-11-27' }, doc: roteiro(claquete, artes).roteiro.doc }, nArtes: artes.length }) });
  const daAgenda = async (quem: (c: string, i?: RequestInit) => Promise<Response>, id: string) =>
    ((await (await quem('/api/roteiros')).json()) as { id: string; versoesDaChamada: Versoes }[]).find((r) => r.id === id)!.versoesDaChamada;
  const daTela = async (quem: (c: string, i?: RequestInit) => Promise<Response>, id: string) =>
    ((await (await quem('/api/producoes/por-praca')).json()) as { blocos: { colunas: Record<string, { id: string; versoesDaChamada: Versoes }[]> }[] }).blocos
      .flatMap((b) => Object.values(b.colunas).flat())
      .find((c) => c.id === id)!.versoesDaChamada;
  const producao = (db: { prepare: (s: string) => { run: (...a: unknown[]) => void } }, id: string, claquete: string, roteiroId: string | null) => {
    const agora = new Date().toISOString();
    db.prepare("INSERT INTO producoes (id, claquete, praca, etapa, roteiro_id, criada_em, atualizada_em) VALUES (?, ?, 'RJ', 'entrada', ?, ?, ?)").run(id, claquete, roteiroId, agora, agora);
  };

  it('na agenda: o código entre parênteses no nome aparece, sobre o das artes do roteiro, sem aviso', async () => {
    const { ana } = await subir();
    await comData(ana, 'rot-card-1', 'Show Fictício 27/11 (H)', ['AMANHÃ, 22H30']);
    const v = await daAgenda(ana, 'rot-card-1');
    expect([rotulos(v), v.de]).toEqual([['hoje'], 'nome']);
  });

  it('na agenda: o "(AH)" do nome aparece; o apelido com código (é à mão) vale sobre ele', async () => {
    const { ana } = await subir();
    await comData(ana, 'rot-card-2', 'Show Fictício 27/11 (AH)', ['AO VIVO']);
    expect((await daAgenda(ana, 'rot-card-2')).de).toBe('nome');
    await darApelido(ana, 'rot-card-2', 'Show Fictício 27/11 (N)');
    const v = await daAgenda(ana, 'rot-card-2');
    expect([rotulos(v), v.de]).toEqual([['nesta sex'], 'apelido']);
    // o apelido sem código: volta o do nome
    await darApelido(ana, 'rot-card-2', 'A estreia fictícia');
    expect((await daAgenda(ana, 'rot-card-2')).de).toBe('nome');
  });

  it('na agenda: o apelido com código vale sobre o roteiro; sem versão em lugar nenhum, a lista vazia', async () => {
    const { ana } = await subir();
    await comData(ana, 'rot-card-3', 'Show Fictício 27/11 (H)', ['AMANHÃ']);
    await darApelido(ana, 'rot-card-3', 'Show Fictício 27/11 (A)');
    expect((await daAgenda(ana, 'rot-card-3')).de).toBe('apelido');
    // outra claquete: o apelido é da Claquete (#492)
    await comData(ana, 'rot-card-4', 'Festa Fictícia 27/11', ['AO VIVO']);
    expect(await daAgenda(ana, 'rot-card-4')).toEqual({ lista: [], de: null });
  });

  it('na agenda: o nome sem código fica com as versões do roteiro (#152)', async () => {
    const { ana } = await subir();
    await comData(ana, 'rot-card-7', 'Show Fictício 27/11', ['AMANHÃ, 22H30']);
    const v = await daAgenda(ana, 'rot-card-7');
    expect([rotulos(v), v.de]).toEqual([['amanhã'], 'roteiro']);
  });

  it('as versões à mão (#152) valem na agenda e na tela de produções, sobre o nome e o roteiro', async () => {
    const db = abrirBanco(':memory:');
    const { ana } = await subir({ db });
    await comData(ana, 'rot-card-8', 'Show Fictício 27/11 (H)', ['AMANHÃ']);
    producao(db, 'prod-a-mao', 'Show Fictício 27/11 (H) RJ', 'rot-card-8');
    expect((await darVersoes(ana, 'rot-card-8', 'pn')).status).toBe(200);
    const v = await daAgenda(ana, 'rot-card-8');
    // o roteiro diz (A): não é divergência, e nada de aviso (#406)
    expect(v).toEqual({ lista: expect.any(Array), de: 'mao' });
    expect([v.lista.map((x) => x.codigo).join(''), v.de]).toEqual(['PN', 'mao']);
    expect((await daTela(ana, 'prod-a-mao')).de).toBe('mao');
  });

  it('na tela de produções: o código entre parênteses da claquete dela aparece, com ou sem roteiro', async () => {
    const db = abrirBanco(':memory:');
    const { ana } = await subir({ db });
    await comData(ana, 'rot-card-5', 'Show Fictício 27/11 (H)', ['AMANHÃ, 22H30']);
    producao(db, 'prod-com-roteiro', 'Show Fictício 27/11 (H) RJ', 'rot-card-5');
    producao(db, 'prod-sem-roteiro', 'Festa Fictícia 27/11 (AH) RJ', null);
    producao(db, 'prod-sem-versao', 'Festa Fictícia 27/11', null);
    const comRoteiro = await daTela(ana, 'prod-com-roteiro');
    expect([rotulos(comRoteiro), comRoteiro.de]).toEqual([['hoje'], 'nome']);
    expect((await daTela(ana, 'prod-sem-roteiro')).de).toBe('nome');
    expect(await daTela(ana, 'prod-sem-versao')).toEqual({ lista: [], de: null });
  });

  it('na tela de produções: o apelido do roteiro vale para a Produção dele', async () => {
    // antes do 27/11 da claquete: o ano dela e o "próxima sex" saem do dia de hoje
    vi.useFakeTimers({ toFake: ['Date'], shouldAdvanceTime: true });
    onTestFinished(() => void vi.useRealTimers());
    vi.setSystemTime(new Date('2026-11-20T12:00:00-03:00'));
    const db = abrirBanco(':memory:');
    const { ana } = await subir({ db });
    await comData(ana, 'rot-card-6', 'Show Fictício 27/11', ['AO VIVO']);
    producao(db, 'prod-apelido', 'Show Fictício 27/11 RJ', 'rot-card-6');
    await darApelido(ana, 'rot-card-6', 'Show Fictício 27/11 (P)');
    const v = await daTela(ana, 'prod-apelido');
    expect([rotulos(v), v.de]).toEqual([['próxima sex'], 'apelido']);
  });
});

describe('o apelido pela Produção, com ou sem roteiro (#492)', () => {
  const pelaProducao = (quem: (c: string, i?: RequestInit) => Promise<Response>, producao: string, mudanca: { apelido?: string; versoes?: string }) =>
    quem('/api/apelidos', { method: 'PUT', body: JSON.stringify({ producao, ...mudanca }) });
  const producao = (db: { prepare: (s: string) => { run: (...a: unknown[]) => void } }, id: string, claquete: string, roteiroId: string | null = null, cardId: string | null = null) => {
    const agora = new Date().toISOString();
    db.prepare("INSERT INTO producoes (id, claquete, praca, etapa, roteiro_id, card_id, exibicao_em, criada_em, atualizada_em) VALUES (?, ?, 'RJ', 'entrada', ?, ?, '2026-11-28', ?, ?)").run(id, claquete, roteiroId, cardId, agora, agora);
  };
  const daTela = async (quem: (c: string, i?: RequestInit) => Promise<Response>, id: string) =>
    ((await (await quem('/api/producoes/por-praca')).json()) as { blocos: { colunas: Record<string, { id: string; versoesDaChamada: { lista: { codigo: string }[]; de: string | null } }[]> }[] }).blocos
      .flatMap((b) => Object.values(b.colunas).flat())
      .find((c) => c.id === id)!.versoesDaChamada;
  const codigo = (v: { lista: { codigo: string }[] }) => v.lista.map((x) => x.codigo).join('');

  it('a Produção sem roteiro recebe as versões à mão na Claquete dela, e mostra o código, com a origem à mão', async () => {
    const db = abrirBanco(':memory:');
    const { ana, beto } = await subir({ db });
    producao(db, 'prod-sem-roteiro', 'Festa Fictícia 28/11 RJ');
    expect((await pelaProducao(beto, 'prod-sem-roteiro', { versoes: 'pn' })).status).toBe(200);
    expect(await (await ana('/api/apelidos')).json()).toMatchObject([{ original: 'Festa Fictícia 28/11 RJ', apelido: '', versoes: 'PN', roteiros: [], producoes: ['prod-sem-roteiro'], por: 'Beto' }]);
    const v = await daTela(ana, 'prod-sem-roteiro');
    expect([codigo(v), v.de]).toEqual(['PN', 'mao']);
  });

  it('a Produção que não existe é 404; sem alvo, 400; o nome da claquete não é alvo', async () => {
    const db = abrirBanco(':memory:');
    const { ana } = await subir({ db });
    producao(db, 'prod-alvo', 'Festa Fictícia 28/11 (A) RJ');
    expect((await pelaProducao(ana, 'prod-alvo', { apelido: 'A festa' })).status).toBe(200);
    expect(await (await ana('/api/apelidos')).json()).toMatchObject([{ apelido: 'A festa', producoes: ['prod-alvo'] }]);
    expect((await pelaProducao(ana, 'prod-nao-existe', { apelido: 'X' })).status).toBe(404);
    expect((await ana('/api/apelidos', { method: 'PUT', body: JSON.stringify({ apelido: 'X' }) })).status).toBe(400);
    expect((await ana('/api/apelidos', { method: 'PUT', body: JSON.stringify({ claquete: 'Festa Fictícia 28/11', apelido: 'X' }) })).status).toBe(400);
  });

  it('o roteiro que cai na Produção que já existe usa o apelido dela; o roteiro dizendo outra versão não gera aviso (#406)', async () => {
    const db = abrirBanco(':memory:');
    const { ana } = await subir({ db });
    producao(db, 'prod-antes', 'Show Fictício 27/11', null, 'card-antes');
    await pelaProducao(ana, 'prod-antes', { versoes: 'H' });
    await guardar(ana, 'rot-chegou', 'SHOW FICTÍCIO 27/11', ['AMANHÃ, 22H']);
    // lido antes de cair na Produção: nasce na própria Claquete, sem apelido
    expect((await (await ana('/api/apelidos')).json())[0].roteiros).toEqual([]);
    db.prepare("INSERT INTO envios (roteiro_id, estado, card_id, url, em) VALUES ('rot-chegou', 'duplicado', 'card-antes', 'https://trello.com/c/card-antes', ?)").run(new Date().toISOString());
    expect(await (await ana('/api/apelidos')).json()).toMatchObject([{ versoes: 'H', roteiros: ['rot-chegou'] }]);
    const [r] = await (await ana('/api/roteiros')).json();
    expect([codigo(r.versoesDaChamada), r.versoesDaChamada.de]).toEqual(['H', 'mao']);
    expect(r.versoesDaChamada).not.toHaveProperty('conflito');
    // a claquete guardada não muda
    expect(r.meta.claquete).toBe('SHOW FICTÍCIO 27/11');
  });
});

describe('a Claquete tem id (ADR 0015, #492)', () => {
  /** O roteiro gravado direto no banco, com o dia em que chegou (a regra da letra olha a data). */
  const noBanco = (db: { prepare: (s: string) => { run: (...a: unknown[]) => void } }, id: string, meta: Record<string, unknown>, criadoEm: string) =>
    db.prepare("INSERT INTO roteiros (id, dono_email, dono_nome, publico, meta, doc, criado_em, atualizado_em) VALUES (?, 'ana@empresa.com', 'Ana', 1, ?, '{}', ?, ?)").run(id, JSON.stringify(meta), criadoEm, criadoEm);
  const producaoDo = (db: { prepare: (s: string) => { run: (...a: unknown[]) => void } }, id: string, claquete: string, roteiroId: string, cardId: string, em: string) =>
    db.prepare("INSERT INTO producoes (id, claquete, praca, etapa, roteiro_id, card_id, entrada_em, criada_em, atualizada_em) VALUES (?, ?, 'G5', 'entrada', ?, ?, ?, ?, ?)").run(id, claquete, roteiroId, cardId, em, em, em);
  const lidos = async (ana: (c: string, i?: RequestInit) => Promise<Response>) => (await (await ana('/api/apelidos')).json()) as { id: string; apelido: string; roteiros: string[]; producoes: string[] }[];

  it('a repetição: a Chef(Fut)3/11 do ano seguinte nasce numa Claquete nova, sem o apelido da primeira', async () => {
    const db = abrirBanco(':memory:');
    const { ana } = await subir({ db });
    noBanco(db, 'rot-2025', { claquete: 'Chef(Fut)3/11' }, '2025-11-01T12:00:00.000Z');
    producaoDo(db, 'prod-2025', 'Chef(Fut)3/11', 'rot-2025', 'card-2025', '2025-11-01T13:00:00.000Z');
    noBanco(db, 'rot-2026', { claquete: 'Chef(Fut)3/11' }, '2026-11-01T12:00:00.000Z');
    producaoDo(db, 'prod-2026', 'Chef(Fut)3/11', 'rot-2026', 'card-2026', '2026-11-01T13:00:00.000Z');
    expect((await darApelido(ana, 'rot-2025', 'O chef do ano passado')).status).toBe(200);
    expect((await lidos(ana)).map((a) => [a.apelido, a.roteiros, a.producoes])).toEqual([['O chef do ano passado', ['rot-2025'], ['prod-2025']]]);
    // duas Claquetes com o mesmo nome, uma por ano
    expect(new Set((db.prepare('SELECT claquete_id FROM producoes').all() as { claquete_id: string }[]).map((l) => l.claquete_id)).size).toBe(2);
    // a de agora, sem apelido: a tela de produções não o mostra
    const tela = await (await ana('/api/producoes/por-praca')).json();
    expect(JSON.stringify(tela)).not.toContain('O chef do ano passado');
  });

  it('o V2 que herda o card entra na Claquete da Produção e mantém o apelido', async () => {
    const db = abrirBanco(':memory:');
    const { ana } = await subir({ db });
    await guardar(ana, 'rot-v1', 'Show Fictício 25/11');
    const agora = new Date().toISOString();
    db.prepare("INSERT INTO envios (roteiro_id, estado, card_id, url, em) VALUES ('rot-v1', 'enviado', 'card-v', 'https://trello.com/c/card-v', ?)").run(agora);
    producaoDo(db, 'prod-v', 'Show Fictício 25/11', 'rot-v1', 'card-v', agora);
    await darApelido(ana, 'rot-v1', 'A estreia fictícia');
    await guardar(ana, 'rot-v2', 'Show Fictício 25/11 V2');
    // lido antes de herdar: a V2 nasce sozinha, e o herdar a leva à Claquete da anterior
    await lidos(ana);
    expect((await ana('/api/roteiros/rot-v2/trello', { method: 'POST', body: JSON.stringify({ herdarDe: 'rot-v1' }) })).status).toBe(200);
    expect((await lidos(ana)).map((a) => [a.apelido, a.roteiros, a.producoes])).toEqual([['A estreia fictícia', ['rot-v1', 'rot-v2'], ['prod-v']]]);
  });

  it('o roteiro enviado ao card de uma Produção que já existe (o reenvio, a releitura) entra na Claquete dela', async () => {
    const db = abrirBanco(':memory:');
    const { ana } = await subir({ db });
    noBanco(db, 'rot-letra-a', { claquete: 'Festa Fictícia 19/11' }, '2026-11-10T12:00:00.000Z');
    producaoDo(db, 'prod-a', 'Festa Fictícia 19/11', 'rot-letra-a', 'card-a', '2026-11-10T13:00:00.000Z');
    await darApelido(ana, 'rot-letra-a', 'A festa');
    noBanco(db, 'rot-de-novo', { claquete: 'Festa Fictícia 19/11' }, '2026-11-12T12:00:00.000Z');
    db.prepare("INSERT INTO envios (roteiro_id, estado, card_id, url, em) VALUES ('rot-de-novo', 'enviado', 'card-a', 'https://trello.com/c/card-a', '2026-11-12T13:00:00.000Z')").run();
    expect((await lidos(ana)).map((a) => a.roteiros)).toEqual([['rot-letra-a', 'rot-de-novo']]);
  });

  it('a Produção que nasce do envio entra na Claquete do roteiro: o apelido dado na Fila vale no card', async () => {
    const db = abrirBanco(':memory:');
    const { ana } = await subir({ db });
    await guardar(ana, 'rot-fila', 'Festa Fictícia 20/11');
    await darApelido(ana, 'rot-fila', 'A festa da fila');
    // o aviso do card chega antes de o envio terminar: a Produção nasce e é lida antes de saber do roteiro
    producaoDo(db, 'prod-fila', 'Festa Fictícia 20/11', null as unknown as string, 'card-fila', new Date().toISOString());
    await lidos(ana);
    db.prepare("INSERT INTO envios (roteiro_id, estado, card_id, url, em) VALUES ('rot-fila', 'enviado', 'card-fila', 'https://trello.com/c/card-fila', ?)").run(new Date().toISOString());
    expect((await lidos(ana)).map((a) => [a.apelido, a.roteiros, a.producoes])).toEqual([['A festa da fila', ['rot-fila'], ['prod-fila']]]);
  });

  it('a Claquete tem várias Produções, de praças diferentes quando associadas à mão (#494): o apelido vale em todas', async () => {
    const db = abrirBanco(':memory:');
    const { ana } = await subir({ db });
    noBanco(db, 'rot-filme', { claquete: 'Filme Fictício 5/12' }, '2026-11-20T12:00:00.000Z');
    producaoDo(db, 'prod-filme', 'Filme Fictício 5/12', 'rot-filme', 'card-filme', '2026-11-20T13:00:00.000Z');
    db.prepare("INSERT INTO producoes (id, claquete, praca, etapa, card_id, entrada_em, criada_em, atualizada_em) VALUES ('prod-sessao', 'Sessão Fictícia 5/12 SP', 'SP', 'entrada', 'card-sessao', ?, ?, ?)").run('2026-11-21T12:00:00.000Z', '2026-11-21T12:00:00.000Z', '2026-11-21T12:00:00.000Z');
    await darApelido(ana, 'rot-filme', 'O filme fictício');
    // nasceu sozinha, na própria Claquete; a associação à mão (#494) a põe na do filme
    expect((await lidos(ana))[0].producoes).toEqual(['prod-filme']);
    db.prepare("UPDATE producoes SET claquete_id = (SELECT claquete_id FROM producoes WHERE id = 'prod-filme') WHERE id = 'prod-sessao'").run();
    expect((await lidos(ana)).map((a) => [a.apelido, a.producoes])).toEqual([['O filme fictício', ['prod-filme', 'prod-sessao']]]);
    const sessao = await (await ana('/api/producoes/por-praca')).json();
    expect(JSON.stringify(sessao)).toContain('prod-sessao');
  });

  it('a letra B entra na Claquete da A (mesmo nome sem a letra, mesma praça, até 92 dias antes)', async () => {
    const db = abrirBanco(':memory:');
    const { ana } = await subir({ db });
    noBanco(db, 'rot-letra-a', { claquete: 'Chef(Fut)3/11' }, '2026-10-30T12:00:00.000Z');
    noBanco(db, 'rot-letra-b', { claquete: 'Chef(Fut)3/11 B', letra: 'B' }, '2026-11-02T12:00:00.000Z');
    // outra praça: nasce na própria
    noBanco(db, 'rot-b-sp', { claquete: 'Chef(Fut)3/11 B SP', letra: 'B', praca: 'SP' }, '2026-11-02T12:00:00.000Z');
    // fora dos 92 dias: nasce na própria
    noBanco(db, 'rot-b-longe', { claquete: 'Chef(Fut)3/11 B', letra: 'B' }, '2027-03-01T12:00:00.000Z');
    await darApelido(ana, 'rot-letra-a', 'O chef');
    expect((await lidos(ana)).map((a) => [a.apelido, a.roteiros])).toEqual([['O chef', ['rot-letra-a', 'rot-letra-b']]]);
    // a Claquete mostra o nome do roteiro mais novo
    expect((await (await ana('/api/apelidos')).json())[0].original).toBe('Chef(Fut)3/11 B');
  });
});

describe('sem migração: os apelidos guardados pelo nome são descartados (ADR 0015)', () => {
  it('a tabela dos apelidos pelo nome (#154) e a por roteiro de antes dela somem; nenhum apelido volta', async () => {
    const db = abrirBanco(':memory:');
    db.exec('CREATE TABLE apelidos (chave TEXT PRIMARY KEY, original TEXT NOT NULL, apelido TEXT NOT NULL, versoes TEXT, por_email TEXT NOT NULL, por_nome TEXT NOT NULL, em TEXT NOT NULL)');
    db.exec("INSERT INTO apelidos VALUES ('SHOW FICTICIO 27 11', 'Show Fictício 27/11', 'O velho', 'A', 'ana@empresa.com', 'Ana', '2026-11-01T00:00:00Z')");
    db.exec('CREATE TABLE apelidos_por_roteiro (roteiro_id TEXT PRIMARY KEY, apelido TEXT NOT NULL)');
    const { ana } = await subir({ db });
    await guardar(ana, 'rot-velho', 'Show Fictício 27/11');
    expect(db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name LIKE 'apelidos%'").all()).toEqual([]);
    expect(await (await ana('/api/apelidos')).json()).toEqual([]);
  });
});
