// @vitest-environment node
import { createHmac } from 'node:crypto';
import { createServer } from 'node:http';
import { afterEach, describe, expect, it } from 'vitest';
// @ts-expect-error módulo JS sem tipos
import { abrirBanco, criarApp } from '../servidor/app.mjs';
// @ts-expect-error módulo JS sem tipos
import { TEABLE_FALSO, teableFalso } from './fixtures/teable-falso.mjs';
// @ts-expect-error módulo JS sem tipos
import { trelloFalso } from './fixtures/trello-falso.mjs';
// @ts-expect-error módulo JS sem tipos
import { criarTrello } from '../servidor/trello.mjs';
// @ts-expect-error módulo JS sem tipos
import { criarCadastros } from '../servidor/cadastros.mjs';
import { darPapel } from './fixtures/papeis';
import { chaveDeArte } from '../src/modelo/diferencas';
import type { EntradaDasPendencias } from '../src/modelo/pendencias';

/* Juntar cards (#495, ADR 0015 item 8), pela API, com o Trello e o Teable de mentira: o card A (entregue) recebe o card
   B (com uma arte nova, da mesma chamada escrita de outro jeito). Juntar B em A deixa A com as artes dos dois, B
   arquivado no Trello e a Produção de B apagada; o desfazer grava o contrário. Tudo fictício. */

const DIA = 86_400_000;
const ha = (n: number) => new Date(Date.now() - n * DIA).toISOString();
const card = (n: number) => `c0ffee${String(n).padStart(18, '0')}`;
const registro = (id: string, fields: Record<string, unknown>) => ({ id, fields });
const NOMES = { ARTE_producao: 'arte_producao_pg', exibicoes: 'exibicoes_pg', designers: 'designers_pg', atracoes: 'atracoes_pg' };
const SEGREDO = 'segredo-de-mentira';
const PROMEIRO = 'https://promeiro.exemplo.com';
const ENV = {
  CADASTRO_ADMINS: 'chefe@empresa.com',
  ...TEABLE_FALSO,
  TEABLE_PG_URL: 'postgres://falso',
  TEABLE_PG_ESQUEMA: 'bseFalso',
  TRELLO_KEY: 'chave-falsa',
  TRELLO_TOKEN: 'token-falso-do-trello',
  TRELLO_LISTA_SP: 'entradaSP',
  TRELLO_SAIDA_SP: 'saidaSP',
  TRELLO_QUADRO: 'quadroFalso',
  TEABLE_ARTE_PRODUCAO: 'tblFalso_bseFalso_ARTE_producao',
  TRELLO_AVISO: '1',
  TRELLO_SEGREDO: SEGREDO,
  PROMEIRO_URL: `${PROMEIRO}/`,
};

const linhas = () => [
  registro('recA', { card_ID: card(51), claquete: 'Novela Sinfonia 20/12 SP', designers: '["Ana Souza"]', entregue: true, artes: 'HOJE | AMANHÃ', data_entrada: ha(3), data_entrega: ha(1), __last_modified_time: ha(1) }),
  registro('recB', { card_ID: card(52), claquete: 'NOVELA SINFONIA 20-12 SP', status: '["PRODUZINDO"]', designers: '["Caio Prates"]', artes: 'CHROMA | LETTERING', data_entrada: ha(1), __last_modified_time: ha(1) }),
  registro('recC', { card_ID: card(53), claquete: 'Jornal da Noite 21/12 SP', status: '["PRODUZINDO"]', designers: '[]', artes: 'VINHETA', data_entrada: ha(1), __last_modified_time: ha(1) }),
  registro('recRio', { card_ID: card(54), claquete: 'RIO Novela Sinfonia 20/12', praca: '["RJ"]', designers: '[]', artes: 'HOJE', data_entrada: ha(1), __last_modified_time: ha(1) }),
];
const designers = (caioComMembro = true) => [
  registro('recDesignerAna', { designer: 'Ana Souza', email: 'ana@empresa.com', designer_ID: 'membroAna', status: 'ativo' }),
  registro('recDesignerCaio', { designer: 'Caio Prates', email: 'caio@empresa.com', ...(caioComMembro ? { designer_ID: 'membroCaio' } : {}), status: 'ativo' }),
];
/** O Trello do começo: A com as artes no checklist (sem marca), B com as dele, C sem checklist. */
const cardsNoTrello = () => ({
  [card(51)]: { lista: 'saidaSP', membros: ['membroAna'], checklists: [{ itens: [{ nome: 'HOJE' }, { nome: 'AMANHÃ' }] }] },
  [card(52)]: { lista: 'entradaSP', membros: ['membroCaio'], checklists: [{ itens: [{ nome: 'CHROMA' }, { nome: 'LETTERING' }] }] },
  [card(53)]: { lista: 'entradaSP' },
  [card(54)]: { lista: 'entradaRJ' },
});

type Pedido = { metodo: string; caminho: string; consulta: Record<string, string> };
type Falso = {
  buscar: (u: string, i?: RequestInit) => Promise<Response>;
  pedidos: Pedido[];
  estado: { recusar: null | ((p: Pedido) => boolean | number); atraso: number; itens: { id: string; card: string; name: string }[]; comentarios: { id: string; card: string; texto: string }[] };
  itensDe: (card: string) => string[];
  checklistsDe: (card: string) => number;
  cardDe: (card: string) => { lista: string | null; arquivado: boolean; membros: string[] };
};

let parar: (() => Promise<void>) | null = null;
afterEach(async () => {
  await parar?.();
  parar = null;
});

type Card = { id: string; claquete: string; praca: string; etapa: string };
type Aberta = { artesDoCard: { nome: string; feita: boolean; designers?: string[] }[] };
type Banco = { prepare: (sql: string) => { run: (...a: unknown[]) => unknown; get: (...a: unknown[]) => unknown; all: (...a: unknown[]) => unknown[] } };
type Resposta = { status: number; corpo: { feito?: boolean; erro?: string; destino?: Card } };

async function preparado({ caioComMembro = true, producaoDaArte = linhas(), atracoes = [] as ReturnType<typeof registro>[] } = {}) {
  const t = trelloFalso(cardsNoTrello()) as Falso;
  const db = abrirBanco(':memory:') as Banco;
  const teable = teableFalso(NOMES, { registros: { ARTE_producao: producaoDaArte, exibicoes: [], designers: designers(caioComMembro), atracoes } });
  const app = criarApp({
    db,
    env: ENV,
    buscarNoTeable: teable,
    abrirPg: teable.abrirPg,
    esperaDoAviso: 0,
    cadastros: (env: Record<string, string>) => criarCadastros(env, { buscar: teable }),
    trello: (env: unknown, deps: Record<string, unknown>) => criarTrello(env, { ...deps, buscar: (u: string, i?: RequestInit) => (u.startsWith(TEABLE_FALSO.TEABLE_URL) ? teable(u, i) : t.buscar(u, i)) }),
  });
  const servidor = createServer(app);
  await new Promise<void>((ok) => servidor.listen(0, ok));
  parar = async () => {
    await app.fechar();
    await new Promise<void>((ok) => servidor.close(() => ok()));
  };
  await app.tabelasProntas;
  await app.releituraPronta;
  await app.pessoasProntas;
  await app.avisoPronto;
  await app.recuperacaoPronta;
  const base = `http://localhost:${(servidor.address() as { port: number }).port}`;
  const como = (email: string) => (caminho: string, init: RequestInit = {}) => fetch(base + caminho, { ...init, headers: { 'cf-access-authenticated-user-email': email, 'content-type': 'application/json', ...init.headers } });
  const ana = como('ana@empresa.com');
  const caio = como('caio@empresa.com');
  const post = (quem: ReturnType<typeof como>, caminho: string, corpo: unknown) => quem(caminho, { method: 'POST', body: JSON.stringify(corpo) });
  const daCard = (n: number) => (db.prepare('SELECT id FROM producoes WHERE card_id = ?').get(card(n)) as { id: string }).id;
  const juntar = async (producao: string, destino: string, quem = ana): Promise<Resposta> => {
    const r = await post(quem, '/api/producoes/juntar', { producao, destino });
    return { status: r.status, corpo: await r.json() };
  };
  const desfazer = async (producao: string, quem = ana, extra = {}): Promise<Resposta> => {
    const r = await post(quem, '/api/producoes/juntar/desfazer', { producao, ...extra });
    return { status: r.status, corpo: await r.json() };
  };
  const destinos = async (producao: string, busca = '') => (await (await ana(`/api/producoes/juntar?producao=${producao}${busca ? `&busca=${encodeURIComponent(busca)}` : ''}`)).json()) as { sugeridos: Card[]; outros: Card[] };
  const aberta = async (id: string) => (await (await ana(`/api/producoes/aberta?producao=${id}&sincronizar=0`)).json()) as Aberta;
  const artes = async (id: string) => (await aberta(id)).artesDoCard.map((x) => `${x.nome}:${x.feita}`);
  const naTela = async () => await (await ana('/api/producoes/por-praca')).text();
  const duplicadas = async () => ((await (await como('chefe@empresa.com')('/api/pendencias')).json()) as EntradaDasPendencias).itens.duplicadas.map((c) => c.cards.map((x) => x.producao).sort());
  const linha = (id: string) => db.prepare('SELECT etapa, designers, apagada, fogo_das_artes, ia_das_artes FROM producoes WHERE id = ?').get(id) as { etapa: string; designers: string; apagada: string | null; fogo_das_artes: string; ia_das_artes: string };
  const marcadas = (id: string) => db.prepare("SELECT depois, quem_nome FROM eventos WHERE producao_id = ? AND tipo = 'arte-marcada' ORDER BY anotado_em, rowid").all(id) as { depois: string; quem_nome: string }[];
  const escritasNoTeable = () => (teable.estado.pedidos as string[]).filter((p) => !p.startsWith('GET ')).length;
  /** O aviso do Trello (o webhook), assinado como o Trello assina. */
  let n = 0;
  const avisar = async (type: string, data: Record<string, unknown>) => {
    const texto = JSON.stringify({ action: { id: `acaoDoAviso${++n}`, idMemberCreator: 'membroAna', type, date: new Date().toISOString(), data: { board: { id: 'quadroFalso', name: 'Quadro' }, ...data }, memberCreator: { id: 'membroAna', fullName: 'Ana Souza', username: 'ana' } } });
    await fetch(`${base}/api/trello/aviso`, { method: 'POST', body: texto, headers: { 'content-type': 'application/json', 'x-trello-webhook': createHmac('sha1', SEGREDO).update(texto + `${PROMEIRO}/api/trello/aviso`).digest('base64') } });
    await app.avisosEmDia();
    await app.avisosEmDia();
  };
  return { db, app, ana, caio, como, post, duplicadas, trello: t, juntar, desfazer, destinos, aberta, artes, naTela, linha, marcadas, escritasNoTeable, avisar, a: daCard(51), b: daCard(52), c: daCard(53), rio: daCard(54) };
}

describe('juntar cards (#495)', () => {
  it('B entra em A: A fica com as artes dos dois e reabre sem marcar as dele; B sai arquivado e apagado; o desfazer grava o contrário', async () => {
    const { juntar, desfazer, artes, trello, a, b, db, linha, naTela, duplicadas, marcadas, escritasNoTeable } = await preparado();
    expect(await duplicadas()).toEqual([[a, b].sort()]);
    // A está entregue: as artes dele contam como feitas sem marca nenhuma (#382)
    expect(await artes(a)).toEqual(['HOJE:true', 'AMANHÃ:true']);
    const noTeable = escritasNoTeable();

    const r = await juntar(b, a);
    expect(r.status, JSON.stringify(r.corpo)).toBe(200);
    expect(r.corpo.destino).toMatchObject({ id: a, claquete: 'Novela Sinfonia 20/12 SP' });
    // a arte por fazer reabre A pela regra do Reabrir: conta de novo o que foi marcado (nada), sem marcar nada
    expect(await artes(a)).toEqual(['HOJE:false', 'AMANHÃ:false', 'CHROMA:false', 'LETTERING:false']);
    expect(marcadas(a)).toEqual([]);
    expect(linha(a)).toMatchObject({ etapa: 'entrada' });
    expect(JSON.parse(linha(a).designers)).toEqual(['Ana Souza', 'Caio Prates']);
    expect(trello.pedidos.filter((p) => p.metodo === 'PUT' && /checkItem/.test(p.caminho))).toEqual([]);
    // a linha do tempo das duas registra a junção
    expect(db.prepare("SELECT producao_id AS id, campo FROM eventos WHERE tipo = 'cards-juntados' ORDER BY id").all()).toEqual(expect.arrayContaining([{ id: a, campo: 'recebeu' }, { id: b, campo: 'saiu' }]));
    // B sai das listas e das contagens (apagada como juntada)
    expect(await naTela()).not.toContain(b);
    expect(await duplicadas()).toEqual([]);
    expect(JSON.parse(linha(b).apagada!)).toMatchObject({ como: 'juntada' });
    // no Trello: o checklist de A ganha os itens, Caio entra, A volta à entrada; B ganha o comentário com o link e é arquivado
    expect(trello.itensDe(card(51))).toEqual(['HOJE:incomplete', 'AMANHÃ:incomplete', 'CHROMA:incomplete', 'LETTERING:incomplete']);
    expect(trello.cardDe(card(51))).toMatchObject({ lista: 'entradaSP', membros: ['membroAna', 'membroCaio'] });
    expect(trello.cardDe(card(52)).arquivado).toBe(true);
    expect(trello.estado.comentarios).toEqual([{ id: expect.any(String), card: card(52), texto: expect.stringContaining(`https://trello.com/c/${card(51)}`) }]);
    // nada vai ao Teable
    expect(escritasNoTeable()).toBe(noTeable);

    const d = await desfazer(b);
    expect(d.status, JSON.stringify(d.corpo)).toBe(200);
    expect(await artes(a)).toEqual(['HOJE:true', 'AMANHÃ:true']);
    expect(linha(a)).toMatchObject({ etapa: 'entregue', designers: '["Ana Souza"]', apagada: null });
    expect(linha(b).apagada).toBeNull();
    expect(await naTela()).toContain(b);
    expect(await duplicadas()).toEqual([[a, b].sort()]);
    // o rastro fica: a junção e o desfazer dela, nas duas linhas do tempo
    const juntados = db.prepare("SELECT producao_id AS id, campo FROM eventos WHERE tipo = 'cards-juntados'").all();
    expect(juntados).toEqual(expect.arrayContaining([{ id: a, campo: 'desfeita' }, { id: b, campo: 'desfeita' }]));
    expect(trello.itensDe(card(51))).toEqual(['HOJE:incomplete', 'AMANHÃ:incomplete']);
    expect(trello.cardDe(card(51))).toMatchObject({ lista: 'saidaSP', membros: ['membroAna'] });
    expect(trello.cardDe(card(52)).arquivado).toBe(false);
    expect(trello.estado.comentarios).toEqual([]);
    expect(escritasNoTeable()).toBe(noTeable);
    // um desfazer já feito não se repete
    expect((await desfazer(b)).status).toBe(409);
  });

  it('quem fez, os designers das artes, o fogo, o uso de IA, os anexos e as notas das Alterações vão junto (e voltam)', async () => {
    const { juntar, desfazer, artes, post, caio, ana, db, a, b, c, linha, marcadas } = await preparado();
    expect((await post(caio, '/api/producoes/arte', { producao: b, arte: 'CHROMA', acao: 'marcar' })).status).toBe(200);
    expect((await post(ana, '/api/producoes/designer-da-arte', { producao: b, arte: 'CHROMA', designer: 'Caio Prates', entra: true })).status).toBe(200);
    expect((await post(caio, '/api/producoes/fogo', { producao: b, arte: 'CHROMA', nivel: 3 })).status).toBe(200);
    expect((await post(caio, '/api/producoes/ia', { producao: b, arte: 'LETTERING', nivel: 2 })).status).toBe(200);
    db.prepare("INSERT INTO anexos (id, tipo, chave, nome, mime, dados, em, quem, tamanho, trello) VALUES ('anexoB', 'card', ?, 'ref.png', 'image/png', x'00', ?, 'Caio Prates', 1, 'espelhoB')").run(b, new Date().toISOString());
    db.prepare("INSERT INTO notas_das_alteracoes (id, producao, arte, autor_email, autor_nome, papel, texto, em) VALUES ('notaB', ?, ?, 'caio@empresa.com', 'Caio Prates', 'designer', 'nota fictícia', ?)").run(b, chaveDeArte('CHROMA'), new Date().toISOString());

    // C está em produção: nada reabre
    const r = await juntar(b, c);
    expect(r.status, JSON.stringify(r.corpo)).toBe(200);
    expect(await artes(c)).toEqual(['VINHETA:false', 'CHROMA:true', 'LETTERING:false']);
    expect(marcadas(c)).toEqual([{ depois: 'CHROMA', quem_nome: 'Caio Prates' }]);
    expect((await (await ana(`/api/producoes/aberta?producao=${c}&sincronizar=0`)).json()).artesDoCard.find((x: { nome: string }) => x.nome === 'CHROMA').designers).toEqual(['Caio Prates']);
    expect(JSON.parse(linha(c).fogo_das_artes)).toEqual({ [chaveDeArte('CHROMA')]: 3 });
    expect(JSON.parse(linha(c).ia_das_artes)).toEqual({ [chaveDeArte('LETTERING')]: 2 });
    expect(db.prepare("SELECT chave, card, trello FROM anexos WHERE id = 'anexoB'").get()).toEqual({ chave: c, card: card(53), trello: null });
    expect(db.prepare("SELECT producao FROM notas_das_alteracoes WHERE id = 'notaB'").get()).toEqual({ producao: c });

    expect((await desfazer(b)).status).toBe(200);
    expect(await artes(c)).toEqual(['VINHETA:false']);
    expect(linha(c)).toMatchObject({ fogo_das_artes: '{}', ia_das_artes: '{}' });
    expect(db.prepare("SELECT chave, card, trello FROM anexos WHERE id = 'anexoB'").get()).toEqual({ chave: b, card: card(52), trello: 'espelhoB' });
    expect(db.prepare("SELECT producao FROM notas_das_alteracoes WHERE id = 'notaB'").get()).toEqual({ producao: b });
    expect(await artes(b)).toEqual(['CHROMA:true', 'LETTERING:false']);
    void a;
  });

  it('a arte feita sem marca do card entregue que sai entra marcada em nome de quem entregou', async () => {
    const { juntar, post, caio, a, b, c, marcadas } = await preparado();
    expect((await post(caio, '/api/producoes/etapa', { producao: b, etapa: 'entregue' })).status).toBe(200);
    expect((await juntar(b, c)).status).toBe(200);
    expect(marcadas(c)).toEqual([
      { depois: 'CHROMA', quem_nome: 'Caio Prates' },
      { depois: 'LETTERING', quem_nome: 'Caio Prates' },
    ]);
    void a;
  });

  it('o destino sem checklist ganha um só; o desfazer apaga o checklist criado', async () => {
    const { juntar, desfazer, trello, a, c } = await preparado();
    expect((await juntar(a, c)).status).toBe(200);
    expect(trello.pedidos.filter((p) => p.metodo === 'POST' && p.caminho === '/checklists')).toHaveLength(1);
    expect(trello.checklistsDe(card(53))).toBe(1);
    expect(trello.itensDe(card(53))).toEqual(['HOJE:complete', 'AMANHÃ:complete']);
    expect((await desfazer(a)).status).toBe(200);
    expect(trello.checklistsDe(card(53))).toBe(0);
  });

  it('o desfazer vale até 60 s (com a folga da rede); depois, 409', async () => {
    const { juntar, desfazer, db, a, b } = await preparado();
    expect((await juntar(b, a)).status).toBe(200);
    db.prepare('UPDATE juntadas SET em = ?').run(new Date(Date.now() - 70_000).toISOString());
    expect((await desfazer(b)).corpo.erro).toMatch(/tempo/);
  });

  it('o destino que mudou depois da junção não se desfaz', async () => {
    const { juntar, desfazer, post, ana, a, b, artes, linha, trello } = await preparado();
    expect((await juntar(b, a)).status).toBe(200);
    expect((await post(ana, '/api/producoes/etapa', { producao: a, etapa: 'produzindo' })).status).toBe(200);
    const d = await desfazer(b);
    expect(d.status).toBe(409);
    expect(d.corpo.erro).toMatch(/mudou/);
    expect(linha(a).etapa).toBe('produzindo');
    expect(await artes(a)).toContain('CHROMA:false');
    expect(trello.cardDe(card(52)).arquivado).toBe(true);
  });

  it('o item ou o comentário que já saiu do Trello não trava o desfazer', async () => {
    const { juntar, desfazer, trello, a, b, linha } = await preparado();
    expect((await juntar(b, a)).status).toBe(200);
    trello.estado.itens = trello.estado.itens.filter((i) => !(i.card === card(51) && i.name === 'CHROMA'));
    trello.estado.comentarios = [];
    const d = await desfazer(b);
    expect(d.status, JSON.stringify(d.corpo)).toBe(200);
    expect(trello.itensDe(card(51))).toEqual(['HOJE:incomplete', 'AMANHÃ:incomplete']);
    expect(trello.cardDe(card(52)).arquivado).toBe(false);
    expect(linha(b).apagada).toBeNull();
  });

  it('o Trello que falha no meio do desfazer guarda o que falta; a próxima tentativa termina', async () => {
    const { juntar, desfazer, trello, a, b, linha } = await preparado();
    expect((await juntar(b, a)).status).toBe(200);
    trello.estado.recusar = (p) => p.metodo === 'PUT' && p.consulta.closed === 'false';
    expect((await desfazer(b)).status).toBe(502);
    expect(linha(b).apagada).not.toBeNull();
    trello.estado.recusar = null;
    expect((await desfazer(b)).status).toBe(200);
    expect(trello.cardDe(card(52)).arquivado).toBe(false);
    expect(trello.estado.comentarios).toEqual([]);
  });

  it('o desfazer confere a praça do destino guardado, não a que vem no pedido', async () => {
    const { juntar, desfazer, db, a, b, rio } = await preparado();
    expect((await juntar(b, a)).status).toBe(200);
    darPapel(db, 'ana@empresa.com', 'designer', 'Ana Souza');
    db.prepare('UPDATE usuarios SET pracas = ? WHERE email = ?').run('["SP"]', 'ana@empresa.com');
    expect((await desfazer(b, undefined, { destino: rio })).status).toBe(200);
  });

  it('a juntada não volta pelo desfazer do Apagar, e o eco do arquivamento no Trello não vira evento', async () => {
    const { juntar, post, ana, db, a, b, avisar } = await preparado();
    expect((await juntar(b, a)).status).toBe(200);
    expect((await post(ana, '/api/producoes/devolver', { producao: b })).status).toBe(409);
    await avisar('updateCard', { card: { id: card(52), name: 'NOVELA SINFONIA 20-12 SP', closed: true }, old: { closed: false }, list: { id: 'entradaSP', name: 'SP ENTRADA' } });
    expect(db.prepare("SELECT COUNT(*) AS n FROM eventos WHERE producao_id = ? AND tipo = 'arquivada'").get(b)).toEqual({ n: 0 });
  });

  it('concorrência: o mesmo card em dois destinos, ou os dois cruzados, ao mesmo tempo: um junta, o outro é recusado', async () => {
    const um = await preparado();
    um.trello.estado.atraso = 30;
    const [r1, r2] = await Promise.all([um.juntar(um.b, um.a), um.juntar(um.b, um.c)]);
    expect([r1.status, r2.status].sort()).toEqual([200, 409]);
    const comChroma = [await um.artes(um.a), await um.artes(um.c)].filter((x) => x.some((y) => y.startsWith('CHROMA')));
    expect(comChroma).toHaveLength(1);
    expect(um.trello.estado.comentarios).toHaveLength(1);
    await parar?.();
    parar = null;

    const dois = await preparado();
    dois.trello.estado.atraso = 30;
    const [s1, s2] = await Promise.all([dois.juntar(dois.b, dois.a), dois.juntar(dois.a, dois.b)]);
    expect([s1.status, s2.status].sort()).toEqual([200, 409]);
    const apagadas = [dois.linha(dois.a).apagada, dois.linha(dois.b).apagada].filter(Boolean);
    expect(apagadas).toHaveLength(1);
  });

  it('nas Duplicadas, o Juntar vira um passo dos Resolvidos, e o desfazer do passo desfaz a junção', async () => {
    const { como, post, a, b, linha, artes, duplicadas } = await preparado();
    const chefe = como('chefe@empresa.com');
    const r = await post(chefe, '/api/pendencias/juntar', { producao: b, fica: a });
    const corpo = (await r.json()) as { passo?: string; erro?: string };
    expect(r.status, JSON.stringify(corpo)).toBe(200);
    expect(corpo.passo).toBeTruthy();
    expect(await duplicadas()).toEqual([]);
    const d = await post(chefe, '/api/pendencias/desfazer', { passo: corpo.passo });
    expect(d.status, await d.clone().text()).toBe(200);
    expect(await d.json()).toMatchObject({ producoes: [b] });
    expect(linha(b).apagada).toBeNull();
    expect(await artes(a)).toEqual(['HOJE:true', 'AMANHÃ:true']);
    // desfeito pela caixinha (o desfazer do juntar), o passo conta como desfeito
    const outra = (await (await post(chefe, '/api/pendencias/juntar', { producao: b, fica: a })).json()) as { passo: string };
    expect((await post(chefe, '/api/producoes/juntar/desfazer', { producao: b })).status).toBe(200);
    expect((await post(chefe, '/api/pendencias/desfazer', { passo: outra.passo })).status).toBe(409);
  });

  it('o card fora do Trello junta só no PROMeiro: nada é comentado nem arquivado', async () => {
    const { juntar, desfazer, db, trello, a, b, artes, linha } = await preparado();
    db.prepare('UPDATE producoes SET fora_do_trello = ? WHERE id = ?').run(JSON.stringify({ como: 'apagado', em: new Date().toISOString() }), b);
    expect((await juntar(b, a)).status).toBe(200);
    expect(await artes(a)).toContain('CHROMA:false');
    expect(trello.estado.comentarios).toEqual([]);
    expect(trello.cardDe(card(52)).arquivado).toBe(false);
    expect(linha(b).apagada).not.toBeNull();
    expect((await desfazer(b)).status).toBe(200);
    expect(linha(b).apagada).toBeNull();
  });

  it('o designer sem o membro no cadastro não entra no card do Trello: recusa e pede o cadastro', async () => {
    const { juntar, a, b, linha } = await preparado({ caioComMembro: false });
    const r = await juntar(b, a);
    expect(r.status).toBe(403);
    expect(r.corpo.erro).toMatch(/Caio Prates.*cadastro/);
    expect(linha(b).apagada).toBeNull();
  });

  it('recusa: outra praça, o mesmo card e quem não atribui arte na praça; o Trello que recusa não muda nada', async () => {
    const { juntar, como, db, trello, a, b, rio, artes, linha } = await preparado();
    expect((await juntar(b, rio)).status).toBe(400);
    expect((await juntar(b, b)).status).toBe(400);
    darPapel(db, 'edu@empresa.com', 'editor');
    expect((await juntar(b, a, como('edu@empresa.com'))).status).toBe(403);
    trello.estado.recusar = (p) => p.metodo === 'PUT' && p.consulta.closed === 'true';
    expect((await juntar(b, a)).status).toBe(502);
    expect(await artes(a)).toEqual(['HOJE:true', 'AMANHÃ:true']);
    expect(linha(b).apagada).toBeNull();
    expect(trello.itensDe(card(51))).toEqual(['HOJE:incomplete', 'AMANHÃ:incomplete']);
    expect(trello.cardDe(card(51)).membros).toEqual(['membroAna']);
    expect(trello.estado.comentarios).toEqual([]);
  });

  it('os destinos: só a mesma praça, primeiro a mesma claquete; a busca acha qualquer card da praça', async () => {
    const { destinos, a, b, c, rio } = await preparado();
    const r = await destinos(b);
    expect(r.sugeridos.map((x) => x.id)).toEqual([a]);
    expect(r.outros.map((x) => x.id)).toContain(c);
    expect([...r.sugeridos, ...r.outros].map((x) => x.id)).not.toContain(b);
    expect([...r.sugeridos, ...r.outros].map((x) => x.id)).not.toContain(rio);
    const achados = await destinos(b, 'jornal');
    expect([...achados.sugeridos, ...achados.outros].map((x) => x.id)).toEqual([c]);
  });

  it('as duas chamadas da mesma atração com claquetes diferentes se acham: pela atração, pela key e pelo apelido', async () => {
    const DOMINGO = registro('recAtrDomingo', { atracao: 'Domingão', categoria: 'Variedades', pattern: ['DOMINGAO', 'QQS1M', 'QUEM QUER SER UM MILIONARIO'] });
    const { destinos, db, a, b } = await preparado({
      atracoes: [DOMINGO],
      producaoDaArte: [
        registro('recA', { card_ID: card(51), claquete: 'Domingao(Milionario)3/1', designers: '[]', artes: 'ABERTURA', status: '["PRODUZINDO"]', data_entrada: ha(2), __last_modified_time: ha(1) }),
        registro('recB', { card_ID: card(52), claquete: 'QQS1M - FILME ÚNICO 2 PERGUNTAS (PAH)', designers: '[]', artes: 'PERGUNTA', status: '["PRODUZINDO"]', data_entrada: ha(1), __last_modified_time: ha(1) }),
        ...Array.from({ length: 40 }, (_, i) => registro(`recOutro${i}`, { card_ID: card(60 + i), claquete: `Jornal ${i} 21/12 SP`, designers: '[]', artes: 'VINHETA', data_entrada: ha(0.5), __last_modified_time: ha(0.5) })),
        registro('recC', { card_ID: card(53), claquete: 'Jornal da Noite 21/12 SP', designers: '[]', artes: 'VINHETA', data_entrada: ha(1), __last_modified_time: ha(1) }),
        registro('recRio', { card_ID: card(54), claquete: 'RIO Novela Sinfonia 20/12', praca: '["RJ"]', designers: '[]', artes: 'HOJE', data_entrada: ha(1), __last_modified_time: ha(1) }),
      ],
    });
    // a mesma atração: um é sugestão do outro
    expect((await destinos(a)).sugeridos.map((x) => x.id)).toContain(b);
    expect((await destinos(b)).sugeridos.map((x) => x.id)).toContain(a);
    // a busca pela key da atração acha o card de claquete diferente
    expect((await destinos(a, 'quem quer ser')).outros.concat((await destinos(a, 'quem quer ser')).sugeridos).map((x) => x.id)).toContain(b);
    expect((await destinos(b, 'domingao')).outros.concat((await destinos(b, 'domingao')).sugeridos).map((x) => x.id)).toContain(a);
    // o apelido da Claquete: a busca acha
    const claquete = (id: string) => (db.prepare('SELECT claquete_id FROM producoes WHERE id = ?').get(id) as { claquete_id: string }).claquete_id;
    db.prepare("UPDATE claquetes SET apelido = 'Milionário de domingo' WHERE id IN (?, ?)").run(claquete(a), claquete(b));
    const pelaBusca = await destinos(b, 'milionário de domingo');
    expect([...pelaBusca.sugeridos, ...pelaBusca.outros].map((x) => x.id)).toEqual([a]);
  });
});
