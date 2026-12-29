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

/* Editar o filme pela ficha (#216): o título, o ano, o título original (quando o cadastro tem a coluna) e o pôster, e
   trocar o filme da exibição. Quem tem a permissão `filmes` muda; o Teable (de mentira) recebe, a cópia do PROMeiro
   (a Produção do card, o pôster guardado) acompanha, e cada mudança entra no histórico do filme, com quem e quando.
   Títulos, cards e e-mails inventados. */

const ANA = 'ana@empresa.com';
const VISITA = 'visita@empresa.com';
const ENV = {
  ...TEABLE_FALSO,
  TEABLE_PG_URL: 'postgres://falso',
  TEABLE_PG_ESQUEMA: 'bseFalso',
  TRELLO_KEY: 'chave-falsa',
  TRELLO_TOKEN: 'token-falso-do-trello',
};
const NOMES = { ARTE_producao: 'arte_producao_pg', exibicoes: 'exibicoes_pg', designers: 'designers_pg', filmes: 'filmes_pg' };
type Registro = { id: string; fields: Record<string, unknown> };
const registro = (id: string, fields: Record<string, unknown>): Registro => ({ id, fields });
const dia = (n: number) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date(Date.now() + n * 86_400_000));

const filmes = () => [
  registro('recGrinch00', { titulo: 'O Grinch', ano_de_producao: 2019, nome_da_pasta: 'O GRINCH', poster: null }),
  registro('recGrinch18', { titulo: 'O Grinch', ano_de_producao: 2018, nome_da_pasta: 'O GRINCH (2018)', poster: null }),
  registro('recFarol000', { titulo: 'Viagem ao Farol', ano_de_producao: 2021, nome_da_pasta: 'VIAGEM AO FAROL', poster: null }),
];
const exibicoes = () => [
  registro('recExGrinch', { filme: { id: 'recGrinch00', title: 'O Grinch' }, data_de_exibicao: new Date(`${dia(2)}T00:00:00-03:00`).toISOString(), sessao: { id: 'recS1', title: 'Sessão da Tarde' }, inedito: false, link: 'https://trello.com/c/cardFalsoG', card_ID: 'cardFalsoG', labels: null }),
  // a exibição de identidade própria: o card dela tem o nome da exibição ("SESSÃO DD/MM - TÍTULO (ANO) INÉDITO", #251)
  registro('recExSuper1', { exibicao: `SUPERCINE ${ddmm(3)} - O GRINCH`, filme: { id: 'recGrinch00', title: 'O Grinch' }, data_de_exibicao: new Date(`${dia(3)}T22:30:00-03:00`).toISOString(), sessao: { id: 'recS2', title: 'Supercine' }, inedito: true, link: 'https://trello.com/c/cardFalsoS', card_ID: 'cardFalsoS', labels: null }),
];
const ddmm = (n: number) => `${dia(n).slice(8, 10)}/${dia(n).slice(5, 7)}`;

/** Um JPEG de mentira (a assinatura do arquivo e uns bytes). */
const jpeg = (marca: string) => Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.from(marca)]);

let parar: (() => Promise<void>) | null = null;
afterEach(async () => {
  await parar?.();
  parar = null;
});

/** O Trello de mentira: guarda os pedidos (o método, o caminho e o corpo) e falha quando `falhar` diz. */
function trelloFalso() {
  const estado = { pedidos: [] as { metodo: string; caminho: string; corpo: Record<string, unknown> | null }[], falhar: false };
  const buscar = async (url: string, init?: RequestInit) => {
    const metodo = init?.method ?? 'GET';
    const caminho = new URL(url).pathname.replace(/^\/1/, '');
    estado.pedidos.push({ metodo, caminho, corpo: typeof init?.body === 'string' ? JSON.parse(init.body) : null });
    return estado.falhar ? new Response('fora do ar', { status: 503 }) : Response.json({});
  };
  return { estado, buscar };
}

async function preparado({ comTituloOriginal = false } = {}) {
  const db = abrirBanco(':memory:');
  const registros = { ARTE_producao: [], exibicoes: exibicoes(), designers: [], filmes: filmes() };
  if (comTituloOriginal) registros.filmes[0].fields.titulo_original = 'How the Grinch Stole Christmas';
  const teable = teableFalso(NOMES, { registros, campos: comTituloOriginal ? { filmes: [{ name: 'titulo_original', type: 'singleLineText' }] } : {} });
  const trello = trelloFalso();
  const app = criarApp({ db, env: ENV, buscarNoTeable: teable, abrirPg: teable.abrirPg, trello: (e: unknown, deps: Record<string, unknown>) => criarTrello(e, { ...deps, buscar: (url: string, init?: RequestInit) => (url.startsWith(TEABLE_FALSO.TEABLE_URL) ? teable(url, init) : trello.buscar(url, init)) }) });
  await app.releituraPronta;
  const servidor = createServer(app);
  await new Promise<void>((ok) => servidor.listen(0, ok));
  parar = async () => {
    await app.fechar();
    await new Promise<void>((ok) => servidor.close(() => ok()));
  };
  const base = `http://localhost:${(servidor.address() as { port: number }).port}`;
  const pedir = async (caminho: string, metodo = 'GET', corpo?: unknown, quem = ANA) => {
    const r = await fetch(`${base}${caminho}`, { method: metodo, headers: { 'cf-access-authenticated-user-email': quem, 'content-type': 'application/json' }, body: corpo === undefined ? undefined : JSON.stringify(corpo) });
    return { status: r.status, corpo: (await r.json().catch(() => null)) as Record<string, unknown> & { erro?: string } };
  };
  type Banco = { prepare: (s: string) => { run: (...a: unknown[]) => void; get: (...a: unknown[]) => Record<string, unknown> | undefined } };
  const banco = db as Banco;
  const producaoDoCard = (id: string, card: string, filme: string, titulo: string) =>
    banco
      .prepare(`INSERT INTO producoes (id, claquete, etapa, designers, card_id, filme_id, filme_titulo, entrada_em, arquivada, criada_em, atualizada_em) VALUES (?, 'X', 'entrada', '[]', ?, ?, ?, ?, 0, ?, ?)`)
      .run(id, card, filme, titulo, '2026-11-26T14:03:00.000Z', '2026-11-26T14:03:00.000Z', '2026-11-26T14:03:00.000Z');
  const daProducao = (id: string) => banco.prepare('SELECT filme_id, filme_titulo FROM producoes WHERE id = ?').get(id);
  return { db, teable, trello: trello.estado, registros, pedir, producaoDoCard, daProducao, base };
}

const filmeDe = (registros: { filmes: Registro[] }, id: string) => registros.filmes.find((f) => f.id === id)!.fields;

describe('editar o filme pela ficha (#216)', () => {
  it('o título muda no Teable, a Produção do card do filme acompanha e o histórico guarda quem mudou', async () => {
    const { pedir, registros, producaoDoCard, daProducao } = await preparado();
    producaoDoCard('prod-grinch', 'cardFalsoG', 'recGrinch00', 'O Grinch');
    const r = await pedir('/api/filmes/cadastro/recGrinch00', 'PATCH', { titulo: '  O Grinch de Natal ' });
    expect(r.status).toBe(200);
    expect(r.corpo.filme).toMatchObject({ id: 'recGrinch00', titulo: 'O Grinch de Natal', ano: 2019 });
    expect(r.corpo.antes).toEqual({ titulo: 'O Grinch' });
    expect(filmeDe(registros, 'recGrinch00').titulo).toBe('O Grinch de Natal');
    expect(daProducao('prod-grinch')).toEqual({ filme_id: 'recGrinch00', filme_titulo: 'O Grinch de Natal' });
    const ficha = await pedir('/api/filmes/cadastro/recGrinch00');
    expect(ficha.status).toBe(200);
    expect(ficha.corpo.historico).toEqual([expect.objectContaining({ campo: 'titulo', antes: 'O Grinch', depois: 'O Grinch de Natal', por: ANA, em: expect.stringMatching(/^\d{4}-\d\d-\d\dT/) })]);
  });

  it('o ano muda (vazio tira o ano); o ano torto e o título vazio voltam 400, sem nada mudar', async () => {
    const { pedir, registros } = await preparado();
    const r = await pedir('/api/filmes/cadastro/recGrinch00', 'PATCH', { ano: '2000' });
    expect(r.status).toBe(200);
    expect(r.corpo).toMatchObject({ filme: { ano: 2000 }, antes: { ano: 2019 } });
    expect(filmeDe(registros, 'recGrinch00').ano_de_producao).toBe(2000);
    for (const corpo of [{ ano: '20' }, { ano: 1700 }, { titulo: '   ' }]) {
      const recusa = await pedir('/api/filmes/cadastro/recGrinch00', 'PATCH', corpo);
      expect(recusa.status).toBe(400);
      expect(recusa.corpo.erro).toBeTruthy();
    }
    expect(filmeDe(registros, 'recGrinch00')).toMatchObject({ titulo: 'O Grinch', ano_de_producao: 2000 });
    expect((await pedir('/api/filmes/cadastro/recGrinch00', 'PATCH', { ano: '' })).corpo).toMatchObject({ filme: { ano: null } });
  });

  it('quem não tem a permissão de filmes só lê: mudar volta 403 e nada vai ao Teable', async () => {
    const { db, pedir, teable, base } = await preparado();
    darPapel(db, VISITA, 'convidado');
    expect((await pedir('/api/filmes/cadastro/recGrinch00', 'PATCH', { titulo: 'Outro' }, VISITA)).status).toBe(403);
    expect((await pedir('/api/filmes/exibicoes/recExGrinch', 'PATCH', { filme: 'recGrinch18' }, VISITA)).status).toBe(403);
    expect((await pedir('/api/filmes/cadastro/recGrinch00/poster', 'PUT', { mime: 'image/jpeg', dados: jpeg('x').toString('base64') }, VISITA)).status).toBe(403);
    expect(teable.estado.pedidos.filter((p: string) => !p.startsWith('GET'))).toEqual([]);
    // sem login, 401
    expect((await fetch(`${base}/api/filmes/cadastro/recGrinch00`)).status).toBe(401);
  });

  it('o título original só com a coluna no cadastro: sem ela, null na ficha e 400 ao mudar', async () => {
    const sem = await preparado();
    expect((await sem.pedir('/api/filmes/cadastro/recGrinch00')).corpo.filme).toMatchObject({ tituloOriginal: null });
    expect((await sem.pedir('/api/filmes/cadastro/recGrinch00', 'PATCH', { tituloOriginal: 'The Grinch' })).status).toBe(400);
    await parar?.();
    parar = null;
    const com = await preparado({ comTituloOriginal: true });
    expect((await com.pedir('/api/filmes/cadastro/recGrinch00')).corpo.filme).toMatchObject({ tituloOriginal: 'How the Grinch Stole Christmas' });
    const r = await com.pedir('/api/filmes/cadastro/recGrinch00', 'PATCH', { tituloOriginal: 'The Grinch' });
    expect(r.status).toBe(200);
    expect(r.corpo.antes).toEqual({ tituloOriginal: 'How the Grinch Stole Christmas' });
    expect(filmeDe(com.registros, 'recGrinch00').titulo_original).toBe('The Grinch');
  });

  it('com o Teable fora, a mudança volta 502 e nada muda no PROMeiro', async () => {
    const { pedir, teable, producaoDoCard, daProducao } = await preparado();
    producaoDoCard('prod-grinch', 'cardFalsoG', 'recGrinch00', 'O Grinch');
    teable.estado.falhar = (metodo: string) => metodo === 'PATCH';
    const r = await pedir('/api/filmes/cadastro/recGrinch00', 'PATCH', { titulo: 'Outro Grinch' });
    expect(r.status).toBe(502);
    expect(r.corpo.erro).toMatch(/^O banco de dados não recebeu /);
    expect(daProducao('prod-grinch')).toMatchObject({ filme_titulo: 'O Grinch' });
    expect((await pedir('/api/filmes/cadastro/recGrinch00')).corpo.historico).toEqual([]);
  });

  it('o cadastro para a busca: todos os filmes, pelo título e pelo ano', async () => {
    const { pedir } = await preparado();
    const r = await pedir('/api/filmes/cadastro');
    expect(r.status).toBe(200);
    expect(r.corpo).toEqual([
      { id: 'recGrinch18', titulo: 'O Grinch', ano: 2018 },
      { id: 'recGrinch00', titulo: 'O Grinch', ano: 2019 },
      { id: 'recFarol000', titulo: 'Viagem ao Farol', ano: 2021 },
    ]);
  });

  it('o pôster novo vai ao PROMeiro e ao Teable, no lugar do que havia; o desfazer põe o de antes de volta', async () => {
    const { pedir, registros, base } = await preparado();
    const servido = async () => {
      const r = await fetch(`${base}/api/filmes/poster/recGrinch18`, { headers: { 'cf-access-authenticated-user-email': ANA } });
      return r.ok ? Buffer.from(await r.arrayBuffer()).toString() : null;
    };
    // o primeiro pôster: não havia nenhum
    const primeiro = await pedir('/api/filmes/cadastro/recGrinch18/poster', 'PUT', { mime: 'image/jpeg', dados: jpeg('primeiro').toString('base64') });
    expect(primeiro.status).toBe(200);
    expect(primeiro.corpo.aviso).toBe('');
    expect(filmeDe(registros, 'recGrinch18').poster).toEqual([expect.objectContaining({ name: 'O Grinch.jpg', mimetype: 'image/jpeg' })]);
    expect(await servido()).toContain('primeiro');
    // o segundo toma o lugar do primeiro, nos dois lugares
    const segundo = await pedir('/api/filmes/cadastro/recGrinch18/poster', 'PUT', { mime: 'image/jpeg', dados: jpeg('segundo').toString('base64') });
    expect(filmeDe(registros, 'recGrinch18').poster).toHaveLength(1);
    expect(await servido()).toContain('segundo');
    // desfazer o segundo: o primeiro volta
    const desfeito = await pedir('/api/filmes/cadastro/recGrinch18/poster/desfazer', 'POST', { mudanca: segundo.corpo.mudanca });
    expect(desfeito.status).toBe(200);
    expect(await servido()).toContain('primeiro');
    expect(filmeDe(registros, 'recGrinch18').poster).toHaveLength(1);
    // desfazer o primeiro: o filme fica sem pôster
    expect((await pedir('/api/filmes/cadastro/recGrinch18/poster/desfazer', 'POST', { mudanca: primeiro.corpo.mudanca })).status).toBe(200);
    expect(filmeDe(registros, 'recGrinch18').poster).toEqual([]);
    expect(await servido()).toBeNull();
    // o histórico guarda cada troca
    const { corpo } = await pedir('/api/filmes/cadastro/recGrinch18');
    expect((corpo.historico as { campo: string }[]).map((h) => h.campo)).toEqual(['poster', 'poster', 'poster', 'poster']);
  });

  it('o arquivo que não é imagem é recusado; o Teable que falha deixa o pôster só no PROMeiro, com o aviso', async () => {
    const { pedir, teable, base } = await preparado();
    expect((await pedir('/api/filmes/cadastro/recGrinch18/poster', 'PUT', { mime: 'image/jpeg', dados: Buffer.from('não sou jpeg').toString('base64') })).status).toBe(400);
    expect((await pedir('/api/filmes/cadastro/recGrinch18/poster', 'PUT', { mime: 'application/pdf', dados: jpeg('x').toString('base64') })).status).toBe(400);
    teable.estado.falhar = (_m: string, caminho: string) => caminho.endsWith('/uploadAttachment');
    const r = await pedir('/api/filmes/cadastro/recGrinch18/poster', 'PUT', { mime: 'image/jpeg', dados: jpeg('so-aqui').toString('base64') });
    expect(r.status).toBe(200);
    expect(r.corpo.aviso).toMatch(/ficou só no PROMeiro/);
    const servido = await fetch(`${base}/api/filmes/poster/recGrinch18`, { headers: { 'cf-access-authenticated-user-email': ANA } });
    expect(Buffer.from(await servido.arrayBuffer()).toString()).toContain('so-aqui');
  });

  it('a exibição passa a outro filme do cadastro: o vínculo no Teable, a Produção do card e o histórico dos dois filmes', async () => {
    const { pedir, registros, producaoDoCard, daProducao } = await preparado();
    producaoDoCard('prod-grinch', 'cardFalsoG', 'recGrinch00', 'O Grinch');
    const r = await pedir('/api/filmes/exibicoes/recExGrinch', 'PATCH', { filme: 'recGrinch18' });
    expect(r.status).toBe(200);
    expect(r.corpo).toMatchObject({ exibicao: 'recExGrinch', antes: 'recGrinch00', filme: { id: 'recGrinch18', titulo: 'O Grinch', ano: 2018 } });
    expect(registros.exibicoes[0].fields.filme).toEqual({ id: 'recGrinch18' });
    expect(daProducao('prod-grinch')).toEqual({ filme_id: 'recGrinch18', filme_titulo: 'O Grinch' });
    const linha = { campo: 'exibicao', antes: 'O Grinch (2019)', depois: 'O Grinch (2018)', exibicao: 'recExGrinch' };
    expect((await pedir('/api/filmes/cadastro/recGrinch18')).corpo.historico).toEqual([expect.objectContaining(linha)]);
    expect((await pedir('/api/filmes/cadastro/recGrinch00')).corpo.historico).toEqual([expect.objectContaining(linha)]);
    // o desfazer é a troca de volta
    expect((await pedir('/api/filmes/exibicoes/recExGrinch', 'PATCH', { filme: 'recGrinch00' })).status).toBe(200);
    expect(registros.exibicoes[0].fields.filme).toEqual({ id: 'recGrinch00' });
  });

  it('a troca do filme renomeia o card da exibição no Trello, com a regra do envio (#251)', async () => {
    const { pedir, registros, trello } = await preparado();
    const r = await pedir('/api/filmes/exibicoes/recExSuper1', 'PATCH', { filme: 'recFarol000' });
    expect(r.status).toBe(200);
    expect(r.corpo.aviso ?? '').toBe('');
    const nome = `SUPERCINE ${ddmm(3)} - VIAGEM AO FAROL`;
    // o card: só o nome muda (nada novo no Trello)
    expect(trello.pedidos.filter((p) => p.metodo !== 'GET')).toEqual([{ metodo: 'PUT', caminho: '/cards/cardFalsoS', corpo: { name: `${nome} (2021) INÉDITO` } }]);
    // a exibição no Teable leva o filme novo e o nome novo
    expect(registros.exibicoes[1].fields).toMatchObject({ filme: { id: 'recFarol000' }, exibicao: nome });
  });

  it('com o Trello fora, a troca fica valendo no PROMeiro e volta o aviso (#251)', async () => {
    const { pedir, registros, trello } = await preparado();
    trello.falhar = true;
    const r = await pedir('/api/filmes/exibicoes/recExSuper1', 'PATCH', { filme: 'recGrinch18' });
    expect(r.status).toBe(200);
    expect(r.corpo.aviso).toMatch(/Trello.*nome do card/);
    expect(registros.exibicoes[1].fields).toMatchObject({ filme: { id: 'recGrinch18' }, exibicao: `SUPERCINE ${ddmm(3)} - O GRINCH` });
  });

  it('na Sessão da Tarde o card é o da semana: o nome dele não muda (#251)', async () => {
    const { pedir, trello } = await preparado();
    expect((await pedir('/api/filmes/exibicoes/recExGrinch', 'PATCH', { filme: 'recFarol000' })).status).toBe(200);
    expect(trello.pedidos.filter((p) => p.metodo !== 'GET')).toEqual([]);
  });

  it('o filme que não está no cadastro e a exibição que não existe são recusados', async () => {
    const { pedir, teable } = await preparado();
    expect((await pedir('/api/filmes/exibicoes/recExGrinch', 'PATCH', { filme: 'recNaoExiste1' })).status).toBe(400);
    expect((await pedir('/api/filmes/exibicoes/recExNenhuma', 'PATCH', { filme: 'recGrinch18' })).status).toBe(404);
    expect((await pedir('/api/filmes/cadastro/recNaoExiste1')).status).toBe(404);
    expect(teable.estado.pedidos.filter((p: string) => p.startsWith('PATCH'))).toEqual([]);
  });
});
