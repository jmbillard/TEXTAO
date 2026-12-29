// @vitest-environment node
import { createHmac } from 'node:crypto';
import { createServer, request } from 'node:http';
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
import { novosDesde } from '../src/modelo/comentariosDoCard';
import { darPapel } from './fixtures/papeis';
import { chaveDeArte } from '../src/modelo/diferencas';
import type { CardComPartes as Partes } from '../src/modelo/escolhasDoJuntar';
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
  [card(51)]: { nome: 'Novela Sinfonia 20/12 SP', lista: 'saidaSP', membros: ['membroAna'], checklists: [{ itens: [{ nome: 'HOJE' }, { nome: 'AMANHÃ' }] }] },
  [card(52)]: { nome: 'NOVELA SINFONIA 20-12 SP', lista: 'entradaSP', membros: ['membroCaio'], checklists: [{ itens: [{ nome: 'CHROMA' }, { nome: 'LETTERING' }] }] },
  [card(53)]: { nome: 'Jornal da Noite 21/12 SP', lista: 'entradaSP' },
  [card(54)]: { lista: 'entradaRJ' },
});

type Pedido = { metodo: string; caminho: string; consulta: Record<string, string> };
type Falso = {
  buscar: (u: string, i?: RequestInit) => Promise<Response>;
  pedidos: Pedido[];
  estado: { perder: null | ((p: Pedido) => boolean); recusar: null | ((p: Pedido) => boolean | number); atraso: number; itens: { id: string; card: string; name: string; state: string }[]; checklists: { id: string; card: string }[]; comentarios: { id: string; card: string; texto: string }[] };
  itensDe: (card: string) => string[];
  checklistsDe: (card: string) => number;
  cardDe: (card: string) => { nome: string; prazo: string | null; lista: string | null; arquivado: boolean; membros: string[] };
};

let parar: (() => Promise<void>) | null = null;
afterEach(async () => {
  await parar?.();
  parar = null;
});

type Card = { id: string; claquete: string; praca: string; etapa: string };
type Aberta = { artesDoCard: { nome: string; feita: boolean; fogo?: number; designers?: string[] }[] };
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
  const avisar = async (type: string, data: Record<string, unknown>, em = new Date().toISOString()) => {
    const texto = JSON.stringify({ action: { id: `acaoDoAviso${++n}`, idMemberCreator: 'membroAna', type, date: em, data: { board: { id: 'quadroFalso', name: 'Quadro' }, ...data }, memberCreator: { id: 'membroAna', fullName: 'Ana Souza', username: 'ana' } } });
    await fetch(`${base}/api/trello/aviso`, { method: 'POST', body: texto, headers: { 'content-type': 'application/json', 'x-trello-webhook': createHmac('sha1', SEGREDO).update(texto + `${PROMEIRO}/api/trello/aviso`).digest('base64') } });
    await app.avisosEmDia();
    await app.avisosEmDia();
  };
  type Lidas = { sai: Partes; fica: Partes; visto: string; podePrazo: Record<string, boolean>; pessoas: { nome: string }[]; erro?: string };
  const partes = async (producao: string, destino: string, quem = ana) => {
    const r = await quem(`/api/producoes/juntar/partes?${new URLSearchParams({ producao, destino })}`);
    return { status: r.status, corpo: (await r.json()) as Lidas };
  };
  /** Junta com as escolhas, como a janela: lê as partes e manda o `visto` delas. */
  const juntarCom = async (producao: string, destino: string, escolhas: Record<string, string>, mudancas: Record<string, string | null> = {}): Promise<Resposta> => {
    const { visto } = (await partes(producao, destino)).corpo;
    const r = await post(ana, '/api/producoes/juntar', { producao, destino, escolhas, artes: mudancas, visto });
    return { status: r.status, corpo: await r.json() };
  };
  /** Tudo o que os dois cards têm no PROMeiro, no Trello e no Teable, sem as horas da mudança: o que o desfazer devolve. */
  const tudo = () => {
    const linhas = (sql: string) => (db.prepare(sql).all() as Record<string, unknown>[]).map(({ atualizada_em: _, ...l }) => l);
    return {
      producoes: linhas('SELECT * FROM producoes ORDER BY id').map((l) => ({ ...l, checklist_visto: l.checklist_visto && (JSON.parse(String(l.checklist_visto)) as { itens: { nome: string; feito: boolean }[] }).itens.map((i) => `${i.nome}:${i.feito}`) })),
      anexos: linhas('SELECT id, tipo, chave, card, trello FROM anexos ORDER BY id'),
      notas: linhas('SELECT * FROM notas_das_alteracoes ORDER BY id'),
      envios: linhas('SELECT * FROM envios ORDER BY roteiro_id'),
      conversa: ['conversa_do_card ORDER BY id', 'avisos_da_conversa ORDER BY comentario_id, email', 'visitas_da_conversa ORDER BY email, producao', 'conversa_juntada'].map((t) => linhas(`SELECT * FROM ${t}`)),
      roteiros: linhas('SELECT id, meta, claquete_id FROM roteiros ORDER BY id'),
      trello: [51, 52, 53].map((n) => ({ ...t.cardDe(card(n)), itens: t.itensDe(card(n)), membros: [...t.cardDe(card(n)).membros].sort() })),
      comentarios: t.estado.comentarios.length,
      atracoesNoTeable: producaoDaArte.map((l) => ((l.fields.atracao ?? []) as { id: string }[]).map((x) => x.id)),
    };
  };
  return { base, tudo, partes, juntarCom, retomar: () => (app as unknown as { retomarOJuntar: () => Promise<void> }).retomarOJuntar(), teable, db, app, ana, caio, como, post, duplicadas, trello: t, juntar, desfazer, destinos, aberta, artes, naTela, linha, marcadas, escritasNoTeable, avisar, a: daCard(51), b: daCard(52), c: daCard(53), rio: daCard(54) };
}

describe('juntar cards (#495)', () => {
  it('B entra em A: A fica com as artes dos dois e reabre, com as dele entregues; B sai arquivado e apagado; o desfazer grava o contrário', async () => {
    const { juntar, desfazer, artes, trello, a, b, db, linha, naTela, duplicadas, marcadas, escritasNoTeable } = await preparado();
    expect(await duplicadas()).toEqual([[a, b].sort()]);
    // A está entregue: as artes dele contam como feitas sem marca nenhuma (#382)
    expect(await artes(a)).toEqual(['HOJE:true', 'AMANHÃ:true']);
    const noTeable = escritasNoTeable();

    const r = await juntar(b, a);
    expect(r.status, JSON.stringify(r.corpo)).toBe(200);
    expect(r.corpo.destino).toMatchObject({ id: a, claquete: 'Novela Sinfonia 20/12 SP' });
    // a arte que chegou por fazer reabre A; as dele, que contavam pela etapa, ficam entregues por marca (#608)
    expect(await artes(a)).toEqual(['HOJE:true', 'AMANHÃ:true', 'CHROMA:false', 'LETTERING:false']);
    expect(marcadas(a).map((m) => m.depois)).toEqual(['HOJE', 'AMANHÃ']);
    expect(linha(a)).toMatchObject({ etapa: 'entrada' });
    expect(JSON.parse(linha(a).designers)).toEqual(['Ana Souza', 'Caio Prates']);
    // a linha do tempo das duas registra a junção
    expect(db.prepare("SELECT producao_id AS id, campo FROM eventos WHERE tipo = 'cards-juntados' ORDER BY id").all()).toEqual(expect.arrayContaining([{ id: a, campo: 'recebeu' }, { id: b, campo: 'saiu' }]));
    // B sai das listas e das contagens (apagada como juntada)
    expect(await naTela()).not.toContain(b);
    expect(await duplicadas()).toEqual([]);
    expect(JSON.parse(linha(b).apagada!)).toMatchObject({ como: 'juntada' });
    // no Trello: o checklist de A ganha os itens, Caio entra, A volta à entrada; B ganha o comentário com o link e é arquivado
    expect(trello.itensDe(card(51))).toEqual(['HOJE:complete', 'AMANHÃ:complete', 'CHROMA:incomplete', 'LETTERING:incomplete']);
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

const NOVELA = registro('recAtrNovela', { atracao: 'Novela Sinfonia', categoria: 'Novelas', pattern: ['NOVELA SINFONIA'] });
const JORNAL = registro('recAtrJornal', { atracao: 'Jornal da Noite', categoria: 'Jornalismo', pattern: ['JORNAL DA NOITE'] });

/** O caso cheio: B (sai) e C (fica, no Produzindo) com artes nos dois, alterações, designers, prazo, descrição, roteiro,
    apelido, fogo, anexos e notas diferentes, e o link da atração no Teable. */
async function cheio() {
  const producaoDaArte = linhas();
  producaoDaArte[2].fields.artes = 'VINHETA | CHROMA | GC';
  producaoDaArte[2].fields.designers = '["Ana Souza"]';
  producaoDaArte[2].fields.atracao = [{ id: 'recAtrJornal', title: 'Jornal da Noite' }, { id: 'recAtrOutra', title: 'Outra' }];
  const x = await preparado({ producaoDaArte, atracoes: [NOVELA, JORNAL] });
  // a Ana junta e também muda o prazo
  x.db.prepare("UPDATE papeis SET permissoes = json_insert(permissoes, '$[#]', 'prazo') WHERE id = 'designer'").run();
  const { post, ana, caio, como, db, b, c, trello } = x;
  const certo = async (r: Promise<Response>) => expect((await r).status).toBe(200);
  trello.cardDe(card(53)).membros.push('membroAna');
  await trello.buscar(`https://api.trello.com/1/checklists?idCard=${card(53)}&name=ARTES`, { method: 'POST' });
  for (const nome of ['VINHETA', 'CHROMA', 'GC']) await trello.buscar(`https://api.trello.com/1/checklists/${trello.estado.checklists.find((l) => l.card === card(53))!.id}/checkItems?name=${nome}&pos=bottom`, { method: 'POST' });
  const chefe = como('chefe@empresa.com');
  for (const [id, prazo] of [[b, '2027-01-04T18:00:00.000Z'], [c, '2027-01-05T15:00:00.000Z']]) await certo(post(chefe, '/api/producoes/prazo', { producao: id, prazo }));
  await certo(post(ana, '/api/producoes/descricao', { producao: b, descricao: 'a descrição de B' }));
  await certo(post(caio, '/api/producoes/arte', { producao: b, arte: 'CHROMA', acao: 'marcar' }));
  await certo(post(ana, '/api/producoes/arte', { producao: c, arte: 'VINHETA', acao: 'marcar' }));
  await certo(post(ana, '/api/producoes/arte', { producao: c, arte: 'trocar a cor', acao: 'incluir', alteracao: true }));
  await certo(post(caio, '/api/producoes/arte', { producao: b, arte: 'trocar a fonte', acao: 'incluir', alteracao: true }));
  await certo(post(ana, '/api/producoes/designer-da-arte', { producao: c, arte: 'VINHETA', designer: 'Ana Souza', entra: true }));
  await certo(post(caio, '/api/producoes/designer-da-arte', { producao: b, arte: 'LETTERING', designer: 'Caio Prates', entra: true }));
  await certo(post(ana, '/api/producoes/fogo', { producao: c, arte: 'GC', nivel: 3 }));
  await certo(post(caio, '/api/producoes/fogo', { producao: b, arte: 'LETTERING', nivel: 2 }));
  const doc = JSON.stringify({ type: 'doc', content: [] });
  for (const [roteiro, id, n, claquete] of [['rotB', b, 52, 'NOVELA SINFONIA 20-12 SP'], ['rotC', c, 53, 'Jornal da Noite 21/12 SP']] as const) {
    db.prepare("INSERT INTO roteiros (id, dono_email, dono_nome, meta, doc, criado_em, atualizado_em) VALUES (?, 'ana@empresa.com', 'Ana Souza', ?, ?, ?, ?)").run(roteiro, JSON.stringify({ claquete }), doc, ha(2), ha(2));
    db.prepare("INSERT INTO envios (roteiro_id, estado, card_id, url, em) VALUES (?, 'enviado', ?, ?, ?)").run(roteiro, card(n), `https://trello.com/c/${card(n)}`, ha(2));
    db.prepare('UPDATE producoes SET roteiro_id = ? WHERE id = ?').run(roteiro, id);
    db.prepare("INSERT INTO anexos (id, tipo, chave, nome, mime, dados, em, card) VALUES (?, 'roteiro', ?, 'roteiro.pdf', 'application/pdf', x'00', ?, ?)").run(`pdf-${roteiro}`, roteiro, ha(2), card(n));
    db.prepare("INSERT INTO anexos (id, tipo, chave, nome, mime, dados, em, quem, tamanho, trello, card) VALUES (?, 'card', ?, ?, 'image/png', x'00', ?, 'Ana Souza', 1, ?, ?)").run(`anexo-${roteiro}`, id, `${roteiro}.png`, ha(1), `espelho-${roteiro}`, card(n));
  }
  db.prepare("INSERT INTO notas_das_alteracoes (id, producao, arte, autor_email, autor_nome, papel, texto, em) VALUES ('notaB', ?, ?, 'caio@empresa.com', 'Caio Prates', 'designer', 'nota fictícia', ?)").run(b, chaveDeArte('ALTERAÇÃO: trocar a fonte'), ha(1));
  for (const [quem, id] of [[ana, b], [caio, c]] as const) expect((await post(quem, `/api/producoes/${id}/conversa`, { texto: 'um comentário fictício' })).status).toBe(201);
  // as leituras que acertam as Claquetes, os vínculos do texto e o checklist visto, antes da foto
  for (const id of [b, c]) await ana(`/api/producoes/aberta?producao=${id}`);
  const claquete = (id: string) => (db.prepare('SELECT claquete_id FROM producoes WHERE id = ?').get(id) as { claquete_id: string }).claquete_id;
  db.prepare("UPDATE claquetes SET apelido = 'A novela' WHERE id = ?").run(claquete(b));
  await ana('/api/producoes/por-praca');
  return x;
}
/** Sem o que é rastro: a posição na lista de anexos e os comentários não mudam, e o resto tem de voltar igual. */
const igualAoDeAntes = (depois: unknown, antes: unknown) => expect(depois).toEqual(antes);

describe('juntar cards com as escolhas (#608)', () => {
  it('as partes dos dois cards vêm para a confirmação, com as pessoas; outra praça e quem não junta, não', async () => {
    const { partes, b, c, rio, como, db } = await cheio();
    const { status, corpo } = await partes(b, c);
    expect(status).toBe(200);
    expect(corpo.sai).toMatchObject({ id: b, claquete: 'NOVELA SINFONIA 20-12 SP', apelido: 'A novela', atracao: 'Novela Sinfonia', prazo: '2027-01-04T18:00:00.000Z', descricao: 'a descrição de B', roteiro: { id: 'rotB', versao: 1 }, designers: ['Caio Prates'] });
    expect(corpo.sai.artes).toEqual([{ nome: 'CHROMA', feita: true }, { nome: 'LETTERING', feita: false }]);
    expect(corpo.sai.alteracoes.map((a) => a.nome)).toEqual(['ALTERAÇÃO: trocar a fonte']);
    expect(corpo.fica.anexos).toEqual([expect.objectContaining({ id: 'anexo-rotC', nome: 'rotC.png', quem: 'Ana Souza' })]);
    expect(corpo.pessoas.map((p) => p.nome)).toContain('Caio Prates');
    expect((await partes(c, b)).corpo.visto).toBe(corpo.visto);
    expect((await partes(b, rio)).status).toBe(400);
    expect((await partes(b, 'nada')).status).toBe(404);
    darPapel(db, 'edu@empresa.com', 'editor');
    expect((await partes(b, c, como('edu@empresa.com'))).status).toBe(403);
  });

  it('sem escolhas (a versão antiga aberta), as listas juntam, os campos ficam, e a arte entregue num dos dois fica entregue', async () => {
    const { juntar, desfazer, artes, b, c, linha, trello, tudo, db } = await cheio();
    const antes = tudo();
    expect((await juntar(b, c)).status).toBe(200);
    // CHROMA: por fazer no que fica, entregue por Caio no que sai
    expect(await artes(c)).toEqual(['VINHETA:true', 'CHROMA:true', 'GC:false', 'ALTERAÇÃO: trocar a cor:false', 'LETTERING:false', 'ALTERAÇÃO: trocar a fonte:false']);
    expect(db.prepare("SELECT quem_nome FROM eventos WHERE producao_id = ? AND tipo = 'arte-marcada' AND depois = 'CHROMA'").get(c)).toEqual({ quem_nome: 'Caio Prates' });
    expect(trello.itensDe(card(53))).toContain('CHROMA:complete');
    expect(trello.cardDe(card(53))).toMatchObject({ nome: 'Jornal da Noite 21/12 SP', prazo: '2027-01-05T15:00:00.000Z' });
    expect(db.prepare('SELECT claquete, descricao, roteiro_id FROM producoes WHERE id = ?').get(c)).toEqual({ claquete: 'Jornal da Noite 21/12 SP', descricao: '', roteiro_id: 'rotC' });
    expect(JSON.parse(linha(c).designers)).toEqual(['Ana Souza', 'Caio Prates']);
    expect((await desfazer(b)).status).toBe(200);
    igualAoDeAntes(tudo(), antes);
  });

  it('a mesma arte entregue no card Entregue que fica e por fazer no que sai continua entregue quando ele reabre', async () => {
    const { a, b, juntar, desfazer, artes, post, ana, trello, tudo } = await preparado();
    expect((await post(ana, '/api/producoes/arte', { producao: b, arte: 'HOJE', acao: 'incluir' })).status).toBe(200);
    const antes = tudo();
    expect((await juntar(b, a)).status).toBe(200);
    expect(await artes(a)).toEqual(['HOJE:true', 'AMANHÃ:true', 'CHROMA:false', 'LETTERING:false']);
    expect(trello.itensDe(card(51)).slice(0, 2)).toEqual(['HOJE:complete', 'AMANHÃ:complete']);
    expect((await desfazer(b)).status).toBe(200);
    igualAoDeAntes(tudo(), antes);
  });

  it('o prazo do outro card pede a permissão do prazo no card que fica, também nas Duplicadas; quem criou a Produção pode', async () => {
    const { partes, juntarCom, desfazer, como, ana, post, db, b, c, tudo } = await cheio();
    db.prepare("UPDATE papeis SET permissoes = (SELECT json_group_array(value) FROM json_each(permissoes) WHERE value <> 'prazo') WHERE id = 'designer'").run();
    const antes = tudo();
    expect((await partes(b, c, ana)).corpo.podePrazo).toEqual({ [b]: false, [c]: false });
    const recusado = await juntarCom(b, c, { prazo: 'sai' });
    expect([recusado.status, recusado.corpo.erro]).toEqual([403, expect.stringMatching(/permissão do prazo/)]);
    igualAoDeAntes(tudo(), antes);
    // sem trocar o prazo, junta; e as outras partes não pedem essa permissão
    expect((await juntarCom(b, c, { prazo: 'fica', descricao: 'sai' })).status).toBe(200);
    expect((await desfazer(b)).status).toBe(200);
    db.prepare("INSERT INTO eventos (id, producao_id, tipo, campo, quem_id, quando, anotado_em) VALUES ('evPedido', ?, 'pedido', 'criado', 'ana@empresa.com', ?, ?)").run(c, ha(3), ha(3));
    expect((await partes(b, c, ana)).corpo.podePrazo).toEqual({ [b]: false, [c]: true });
    expect((await juntarCom(b, c, { prazo: 'sai' })).status).toBe(200);
    expect((await desfazer(b)).status).toBe(200);
    // o administrador tem a permissão nas Duplicadas
    const chefe = como('chefe@empresa.com');
    const { visto } = (await partes(b, c, chefe)).corpo;
    const nasDuplicadas = await post(chefe, '/api/pendencias/juntar', { producao: b, fica: c, escolhas: { prazo: 'sai' }, artes: {}, visto });
    expect(nasDuplicadas.status, await nasDuplicadas.clone().text()).toBe(200);
  });

  const TUDO_DO_SAI = { nome: 'sai', atracao: 'sai', prazo: 'sai', descricao: 'sai', roteiro: 'sai', artes: 'sai', alteracoes: 'sai', anexos: 'sai', designers: 'sai' };
  const TUDO_DO_FICA = Object.fromEntries(Object.keys(TUDO_DO_SAI).map((k) => [k, 'fica']));

  it('tudo do card que sai: o destino fica com as partes dele nos três sistemas; o desfazer devolve tudo', async () => {
    const { juntarCom, desfazer, artes, b, c, db, trello, tudo, partes, ana } = await cheio();
    const antes = tudo();
    const doSai = (await partes(b, c)).corpo.sai;
    const r = await juntarCom(b, c, TUDO_DO_SAI);
    expect(r.status, JSON.stringify(r.corpo)).toBe(200);
    expect(r.corpo.destino).toMatchObject({ id: c, claquete: 'NOVELA SINFONIA 20-12 SP', atracao: 'Novela Sinfonia', prazo: '2027-01-04T18:00:00.000Z' });
    // CHROMA continua sendo o item do destino, agora entregue; os outros dele saem
    expect((await artes(c)).sort()).toEqual(['ALTERAÇÃO: trocar a fonte:false', 'CHROMA:true', 'LETTERING:false']);
    const ficou = db.prepare('SELECT claquete, descricao, roteiro_id, designers, designers_das_artes FROM producoes WHERE id = ?').get(c) as Record<string, string>;
    expect(ficou).toMatchObject({ claquete: doSai.claquete, descricao: doSai.descricao, roteiro_id: 'rotB', designers: '["Caio Prates"]', designers_das_artes: JSON.stringify({ LETTERING: ['Caio Prates'] }) });
    expect(trello.cardDe(card(53))).toMatchObject({ nome: doSai.claquete, prazo: doSai.prazo, membros: ['membroCaio'], arquivado: false });
    expect(trello.itensDe(card(53)).sort()).toEqual(['ALTERAÇÃO: trocar a fonte:incomplete', 'CHROMA:complete', 'LETTERING:incomplete']);
    expect(tudo().atracoesNoTeable[2]).toEqual(['recAtrNovela', 'recAtrOutra']);
    expect(db.prepare("SELECT id, chave FROM anexos WHERE tipo = 'card' ORDER BY id").all()).toEqual([{ id: 'anexo-rotB', chave: c }, { id: 'anexo-rotC', chave: b }]);
    expect(db.prepare('SELECT roteiro_id, card_id FROM envios ORDER BY roteiro_id').all()).toEqual([{ roteiro_id: 'rotB', card_id: card(53) }, { roteiro_id: 'rotC', card_id: card(52) }]);
    // o card aberto (que lê o texto, o checklist e o apelido) não muda as escolhas nem fecha a porta do desfazer
    const aberta = (await (await ana(`/api/producoes/aberta?producao=${c}`)).json()) as Aberta;
    expect(aberta.artesDoCard.map((x) => `${x.nome}:${x.fogo}`).sort()).toEqual(['ALTERAÇÃO: trocar a fonte:1', 'CHROMA:1', 'LETTERING:2']);
    expect((await desfazer(b)).status).toBe(200);
    igualAoDeAntes(tudo(), antes);
    // a leitura do card depois do desfazer não apaga o item que voltou com outro id
    await ana(`/api/producoes/aberta?producao=${c}`);
    expect(await artes(c)).toEqual(['VINHETA:true', 'CHROMA:false', 'GC:false', 'ALTERAÇÃO: trocar a cor:false']);
  });

  it('tudo do card que fica: só o outro sai, e a arte entregue nele fica entregue; o desfazer devolve tudo', async () => {
    const { juntarCom, desfazer, artes, b, c, tudo, trello } = await cheio();
    const antes = tudo();
    expect((await juntarCom(b, c, TUDO_DO_FICA)).status).toBe(200);
    expect(await artes(c)).toEqual(['VINHETA:true', 'CHROMA:true', 'GC:false', 'ALTERAÇÃO: trocar a cor:false']);
    const depois = tudo();
    expect(depois.anexos).toEqual(antes.anexos);
    expect(depois.trello[2]).toEqual({ ...antes.trello[2], itens: antes.trello[2].itens.map((i) => i.replace('CHROMA:incomplete', 'CHROMA:complete')) });
    expect(trello.cardDe(card(52)).arquivado).toBe(true);
    expect((await desfazer(b)).status).toBe(200);
    igualAoDeAntes(tudo(), antes);
  });

  /* O filme sem sessão: a atração é só o título, que não está à vista nem gravado. Juntar sem escolher a atração não a
     grava (vazia, ela ficaria desligada para sempre). */
  const comFilmes = async (atracoes: ReturnType<typeof registro>[] = []) => {
    const x = await preparado({ atracoes });
    x.db.prepare("UPDATE producoes SET filme_titulo = 'DUNA (2021)', filme_por = 'mao' WHERE id = ?").run(x.c);
    x.db.prepare("INSERT INTO roteiros (id, dono_email, dono_nome, meta, doc, criado_em, atualizado_em) VALUES ('rotFilme', 'ana@empresa.com', 'Ana Souza', ?, ?, ?, ?)").run(JSON.stringify({ claquete: 'NOVELA SINFONIA 20-12 SP' }), JSON.stringify({ type: 'doc', content: [] }), ha(2), ha(2));
    x.db.prepare("UPDATE producoes SET roteiro_id = 'rotFilme' WHERE id = ?").run(x.b);
    const gravada = () => (x.db.prepare('SELECT atracao FROM producoes WHERE id = ?').get(x.c) as { atracao: string | null }).atracao;
    const trocas = () => (x.db.prepare("SELECT antes, depois FROM eventos WHERE producao_id = ? AND campo = 'atracao'").all(x.c) as { antes: string | null; depois: string | null }[]);
    const naBusca = async () => ((await (await x.ana('/api/producoes/busca?q=duna')).json()) as { cards: { id: string; atracao: string; atracaoDoFilme?: boolean }[] }).cards.map((k) => [k.id, k.atracao, k.atracaoDoFilme]);
    return { ...x, gravada, trocas, naBusca };
  };
  it.each<[string, Record<string, string>]>([
    ['o nome', { nome: 'sai' }],
    ['o roteiro', { roteiro: 'sai' }],
    ['o nome e o roteiro', { nome: 'sai', roteiro: 'sai' }],
  ])('num filme sem sessão, ficar com %s do outro card não mexe na atração', async (_, escolhas) => {
    const { juntarCom, aberta, b, c, gravada, trocas, naBusca } = await comFilmes();
    expect((await juntarCom(b, c, escolhas)).status).toBe(200);
    expect(gravada()).toBeNull();
    expect(trocas()).toEqual([]);
    // a busca e os caminhos seguem pelo título
    expect(await naBusca()).toEqual([[c, 'DUNA (2021)', true]]);
    expect((await aberta(c)) as unknown).toMatchObject({ card: { atracao: 'DUNA (2021)', atracaoDoFilme: true } });
  });

  /* As 64 combinações: de quem vêm o nome, o roteiro e a atração × o card que fica ser filme × qual dos dois a claquete
     liga a uma atração do cadastro. Vale a atração que a pessoa escolheu; o filme nunca fica com '', que tiraria o título
     dos caminhos e da busca; o desfazer devolve a coluna como estava. */
  const lados = ['fica', 'sai'] as const;
  const combinacoes = lados.flatMap((nome) => lados.flatMap((roteiro) => lados.flatMap((atracao) => [false, true].flatMap((filme) => [[], [NOVELA], [JORNAL], [NOVELA, JORNAL]].map((cadastro) => ({ nome, roteiro, atracao, filme, cadastro, ligados: cadastro.length === 2 ? 'os dois' : cadastro[0] === NOVELA ? 'o que sai' : cadastro.length ? 'o que fica' : 'nenhum' }))))));
  it.each(combinacoes)('nome do $nome, roteiro do $roteiro, atração do $atracao, filme $filme, ligados pela claquete: $ligados', async ({ nome, roteiro, atracao, filme, cadastro }) => {
    const { db, partes, juntarCom, desfazer, aberta, b, c } = await preparado({ atracoes: cadastro });
    if (filme) db.prepare("UPDATE producoes SET filme_titulo = 'DUNA (2021)', filme_por = 'mao' WHERE id = ?").run(c);
    for (const [id, doc, claquete] of [['rotB', b, 'NOVELA SINFONIA 20-12 SP'], ['rotC', c, 'Jornal da Noite 21/12 SP']]) {
      db.prepare("INSERT INTO roteiros (id, dono_email, dono_nome, meta, doc, criado_em, atualizado_em) VALUES (?, 'ana@empresa.com', 'Ana Souza', ?, ?, ?, ?)").run(id, JSON.stringify({ claquete }), JSON.stringify({ type: 'doc', content: [] }), ha(2), ha(2));
      db.prepare('UPDATE producoes SET roteiro_id = ? WHERE id = ?').run(id, doc);
    }
    const gravada = () => (db.prepare('SELECT atracao FROM producoes WHERE id = ?').get(c) as { atracao: string | null }).atracao;
    const aVista = async () => {
      const { card } = (await aberta(c)) as unknown as { card: { atracao?: string; atracaoDoFilme?: boolean } };
      return card.atracaoDoFilme ? '' : (card.atracao ?? '');
    };
    const trocas = () => db.prepare("SELECT antes, depois FROM eventos WHERE producao_id = ? AND campo = 'atracao' ORDER BY rowid").all(c) as { antes: string | null; depois: string | null }[];
    const lidas = (await partes(b, c)).corpo;
    const escolhida = (atracao === 'sai' ? lidas.sai : lidas.fica).atracao;
    const [antes, aVistaAntes] = [gravada(), await aVista()];

    expect((await juntarCom(b, c, { nome, roteiro, atracao })).status).toBe(200);
    const depois = await aVista();
    if (escolhida || !filme) expect(depois).toBe(escolhida);
    if (filme) expect(gravada()).not.toBe('');
    // no filme sem o que gravar, a atração lida do nome novo aparece como em qualquer troca de nome, sem evento
    if (depois !== aVistaAntes && (escolhida || !filme)) expect(trocas().at(-1)?.depois || '').toBe(depois);

    expect((await desfazer(b)).status).toBe(200);
    expect(gravada()).toBe(antes);
    expect(await aVista()).toBe(aVistaAntes);
    if (trocas().length) expect(trocas().at(-1)?.depois || '').toBe(aVistaAntes);
  });

  it('no filme com a atração lida do nome, o "sem atração" do outro card não tira o vínculo nem escreve que ela saiu', async () => {
    const producaoDaArte = linhas();
    producaoDaArte[2].fields.atracao = [{ id: 'recAtrJornal', title: 'Jornal da Noite' }];
    const { db, juntarCom, aberta, b, c } = await preparado({ producaoDaArte, atracoes: [JORNAL] });
    db.prepare("UPDATE producoes SET filme_titulo = 'DUNA (2021)', filme_por = 'mao' WHERE id = ?").run(c);
    expect((await juntarCom(b, c, { atracao: 'sai' })).status).toBe(200);
    expect(db.prepare("SELECT COUNT(*) AS n FROM eventos WHERE producao_id = ? AND campo = 'atracao'").get(c)).toEqual({ n: 0 });
    expect(producaoDaArte[2].fields.atracao).toEqual([{ id: 'recAtrJornal', title: 'Jornal da Noite' }]);
    expect((await aberta(c)) as unknown).toMatchObject({ card: { atracao: 'Jornal da Noite' } });
  });

  it('num filme sem sessão, a atração escolhida do outro card é gravada e entra na linha do tempo', async () => {
    const { juntarCom, b, c, gravada, trocas } = await comFilmes([NOVELA]);
    expect((await juntarCom(b, c, { nome: 'sai', atracao: 'sai' })).status).toBe(200);
    expect(gravada()).toBe('Novela Sinfonia');
    expect(trocas()).toEqual([{ antes: null, depois: 'Novela Sinfonia' }]);
  });

  it('a atração escolhida não muda com o nome e o roteiro do outro card', async () => {
    const { juntarCom, desfazer, partes, a, b, c, tudo, ana } = await cheio();
    const antes = tudo();
    expect((await juntarCom(b, c, { ...TUDO_DO_SAI, atracao: 'fica' })).corpo.destino).toMatchObject({ claquete: 'NOVELA SINFONIA 20-12 SP', atracao: 'Jornal da Noite' });
    await ana('/api/producoes/por-praca');
    expect((await partes(a, c)).corpo.fica).toMatchObject({ claquete: 'NOVELA SINFONIA 20-12 SP', apelido: 'A novela', atracao: 'Jornal da Noite' });
    expect((await desfazer(b)).status).toBe(200);
    igualAoDeAntes(tudo(), antes);
  });

  it('as artes renomeadas e apagadas na lista dos dois juntos, dos dois cards; o desfazer devolve nomes, marcas e lugares', async () => {
    const { juntarCom, desfazer, artes, b, c, tudo, trello, db } = await cheio();
    const antes = tudo();
    const r = await juntarCom(b, c, {}, { VINHETA: 'VINHETA NOVA', GC: null, CHROMA: 'CHROMA FINAL', LETTERING: 'LETTERING FINAL' });
    expect(r.status, JSON.stringify(r.corpo)).toBe(200);
    expect(await artes(c)).toEqual(['VINHETA NOVA:true', 'CHROMA FINAL:true', 'ALTERAÇÃO: trocar a cor:false', 'LETTERING FINAL:false', 'ALTERAÇÃO: trocar a fonte:false']);
    expect(trello.itensDe(card(53))).toEqual(['VINHETA NOVA:complete', 'CHROMA FINAL:complete', 'ALTERAÇÃO: trocar a cor:incomplete', 'LETTERING FINAL:incomplete', 'ALTERAÇÃO: trocar a fonte:incomplete']);
    expect(JSON.parse((db.prepare('SELECT designers_das_artes AS d FROM producoes WHERE id = ?').get(c) as { d: string }).d)).toEqual({ [chaveDeArte('VINHETA NOVA')]: ['Ana Souza'], [chaveDeArte('LETTERING FINAL')]: ['Caio Prates'] });
    expect((await desfazer(b)).status).toBe(200);
    igualAoDeAntes(tudo(), antes);
  });

  it('a arte renomeada na lista com o nome de uma apagada do destino fica no card; o desfazer devolve tudo', async () => {
    const { juntarCom, desfazer, artes, b, c, tudo, trello, post, ana } = await cheio();
    expect((await post(ana, '/api/producoes/arte', { producao: c, arte: 'GC', acao: 'apagar' })).status).toBe(200);
    const antes = tudo();
    const r = await juntarCom(b, c, {}, { VINHETA: 'GC' });
    expect(r.status, JSON.stringify(r.corpo)).toBe(200);
    expect(await artes(c)).toEqual(['GC:true', 'CHROMA:true', 'ALTERAÇÃO: trocar a cor:false', 'LETTERING:false', 'ALTERAÇÃO: trocar a fonte:false']);
    expect(trello.itensDe(card(53)).filter((i: string) => i.startsWith('GC'))).toEqual(['GC:complete']);
    expect((await desfazer(b)).status).toBe(200);
    igualAoDeAntes(tudo(), antes);
  });

  it('a arte que toma o nome de uma apagada do destino leva o fogo e o uso de IA dela; o desfazer devolve tudo', async () => {
    const { juntarCom, desfazer, b, c, tudo, post, ana } = await cheio();
    const marcas = async () => ((await (await ana(`/api/producoes/aberta?producao=${c}`)).json()) as { artesDoCard: { nome: string; fogo: number; ia: number }[] }).artesDoCard.map((a) => [a.nome, a.fogo, a.ia]);
    for (const [rota, corpo] of [['ia', { arte: 'VINHETA', nivel: 2 }], ['arte', { arte: 'GC', acao: 'apagar' }]] as const) expect((await post(ana, `/api/producoes/${rota}`, { producao: c, ...corpo })).status).toBe(200);
    const antes = tudo();
    // GC foi apagada com o fogo 3
    expect((await juntarCom(b, c, {}, { VINHETA: 'GC' })).status).toBe(200);
    expect(await marcas()).toContainEqual(['GC', 1, 2]);
    expect((await desfazer(b)).status).toBe(200);
    igualAoDeAntes(tudo(), antes);
  });

  it('o Trello ou o Teable que recusa em qualquer passo não muda nada', async () => {
    const { juntarCom, b, c, tudo, trello, teable, retomar } = await cheio();
    const antes = tudo();
    const mudancas = { VINHETA: 'VINHETA NOVA', GC: null };
    const escolhas = { ...TUDO_DO_SAI, artes: 'juntar' };
    const comecou = trello.pedidos.length;
    // quantas escritas o juntar inteiro faz
    let total = 0;
    trello.estado.recusar = (p) => p.metodo === 'PUT' && p.consulta.closed === 'true';
    expect((await juntarCom(b, c, escolhas, mudancas)).status).toBe(502);
    total = trello.pedidos.slice(comecou).filter((p) => p.metodo !== 'GET').findIndex((p) => p.consulta.closed === 'true') + 1;
    expect(total).toBeGreaterThan(8);
    igualAoDeAntes(tudo(), antes);
    for (let passo = 1; passo < total; passo++) {
      let n = 0;
      trello.estado.recusar = (p) => p.metodo !== 'GET' && ++n === passo;
      const r = await juntarCom(b, c, escolhas, mudancas);
      expect(r.status, `a escrita ${passo}`).toBe(502);
      expect(r.corpo.erro).toMatch(/^O Trello recusou/);
      igualAoDeAntes(tudo(), antes);
    }
    trello.estado.recusar = null;
    teable.estado.falhar = (metodo: string) => metodo === 'PATCH';
    expect((await juntarCom(b, c, escolhas, mudancas)).corpo.erro).toMatch(/^O banco de dados não respondeu, tente de novo em instantes\. /);
    // o Teable que falhou pode ter gravado: a volta espera ele responder
    teable.estado.falhar = null;
    await retomar();
    igualAoDeAntes(tudo(), antes);
  });

  it('a resposta do Trello que se perde em qualquer passo: ele fez, e a junção desfaz também esse passo', async () => {
    const { juntarCom, b, c, tudo, trello, linha } = await cheio();
    const antes = tudo();
    const escolhas = { ...TUDO_DO_SAI, artes: 'juntar', alteracoes: 'juntar' };
    const mudancas = { VINHETA: 'VINHETA NOVA', GC: null };
    let passo = 0;
    let r: Resposta;
    do {
      let n = 0;
      passo++;
      trello.estado.perder = (p) => p.metodo !== 'GET' && ++n === passo;
      r = await juntarCom(b, c, escolhas, mudancas);
      if (r.status === 200) break;
      expect(r.corpo.erro, `a escrita ${passo}`).toMatch(/^O Trello recusou: .* 504 .*Nada mudou\.$/);
      expect(linha(b).apagada).toBeNull();
      igualAoDeAntes(tudo(), antes);
    } while (passo < 60);
    expect(passo).toBeGreaterThan(9);
  });

  it('a resposta perdida ao criar o checklist não deixa checklist sobrando', async () => {
    const { juntar, trello, b, c } = await preparado();
    for (const passo of [1, 2, 3]) {
      let n = 0;
      trello.estado.perder = (p) => p.metodo !== 'GET' && ++n === passo;
      expect((await juntar(b, c)).status).toBe(502);
      expect(trello.checklistsDe(card(53)), `a escrita ${passo}`).toBe(0);
    }
  });

  it('a volta que o Trello não deixa: a resposta diz, os cards esperam, e a retomada tenta até conseguir', async () => {
    const { juntarCom, juntar, b, c, a, tudo, trello, retomar, avisar, naTela } = await cheio();
    const antes = tudo();
    let fora = false;
    trello.estado.perder = (p) => p.metodo === 'PUT' && p.consulta.closed === 'true' && (fora = true);
    trello.estado.recusar = (p) => fora && p.metodo !== 'GET' && 503;
    const r = await juntarCom(b, c, TUDO_DO_SAI);
    expect([r.status, r.corpo.erro]).toEqual([502, expect.stringMatching(/ainda não voltou ao que era/)]);
    expect(trello.cardDe(card(52)).arquivado).toBe(true);
    // o aviso do arquivamento não tira o card da tela, e ele não se junta a outro enquanto não volta
    await avisar('updateCard', { card: { id: card(52), name: 'NOVELA SINFONIA 20-12 SP', closed: true }, old: { closed: false }, list: { id: 'entradaSP', name: 'SP ENTRADA' } });
    expect(await naTela()).toContain(b);
    expect((await juntar(b, a)).corpo.erro).toMatch(/ainda está voltando no Trello/);
    await retomar();
    expect(trello.cardDe(card(52)).arquivado).toBe(true);
    // volta uma escrita por vez: a retomada continua de onde parou
    for (let i = 0; i < 40 && trello.estado.recusar; i++) {
      let n = 0;
      trello.estado.recusar = (p) => p.metodo !== 'GET' && ++n > 1 && 503;
      await retomar();
      if (n <= 1) trello.estado.recusar = null;
    }
    igualAoDeAntes(tudo(), antes);
    trello.estado.perder = null;
    expect((await juntarCom(b, c, TUDO_DO_SAI)).status).toBe(200);
  });

  it('o servidor que cai no meio: na subida, o que a junção fez no Trello volta', async () => {
    const { juntarCom, b, c, db, tudo, trello, retomar } = await cheio();
    const antes = tudo();
    trello.estado.perder = (p) => p.consulta.closed === 'true';
    trello.estado.recusar = (p) => p.consulta.closed === 'false' && 503;
    expect((await juntarCom(b, c, TUDO_DO_SAI)).status).toBe(502);
    db.prepare("UPDATE juntadas SET estado = 'juntando'").run();
    trello.estado.recusar = trello.estado.perder = null;
    await retomar();
    igualAoDeAntes(tudo(), antes);
    expect(db.prepare('SELECT estado FROM juntadas').get()).toEqual({ estado: 'falhou' });
  });

  it('o card que muda enquanto o Trello escreve: nada se grava, o Trello volta, e a resposta diz quando ele não voltou', async () => {
    const { juntarCom, b, c, db, tudo, trello, retomar } = await cheio();
    const daTela = tudo();
    let mexeu = false;
    // a mudança chega no último passo, depois da conferência do começo
    const mexer = (p: Pedido) => {
      if (p.consulta.closed === 'true') (mexeu = true), db.prepare("UPDATE producoes SET descricao = 'escrita no meio' WHERE id = ?").run(c);
      return false;
    };
    trello.estado.recusar = mexer;
    const r = await juntarCom(b, c, { descricao: 'sai', nome: 'sai' });
    expect([r.status, r.corpo.erro, mexeu]).toEqual([409, expect.stringMatching(/mudou enquanto juntava.*Nada mudou\.$/), true]);
    db.prepare("UPDATE producoes SET descricao = '' WHERE id = ?").run(c);
    igualAoDeAntes(tudo(), daTela);
    trello.estado.recusar = (p) => mexer(p) || (p.consulta.closed === 'false' && 503);
    expect((await juntarCom(b, c, { descricao: 'sai', nome: 'sai' })).corpo.erro).toMatch(/ainda não voltou ao que era/);
    trello.estado.recusar = null;
    await retomar();
    db.prepare("UPDATE producoes SET descricao = '' WHERE id = ?").run(c);
    igualAoDeAntes(tudo(), daTela);
  });

  it('o fogo, o uso de IA e o designer da arte mudados com a janela aberta também contam como mudança', async () => {
    const { partes, post, ana, caio, b, c } = await cheio();
    for (const [caminho, corpo, quem] of [['fogo', { arte: 'GC', nivel: 2 }, ana], ['ia', { arte: 'GC', nivel: 1 }, ana], ['designer-da-arte', { arte: 'GC', designer: 'Ana Souza', entra: true }, caio]] as const) {
      const { visto } = (await partes(b, c)).corpo;
      expect((await post(quem, `/api/producoes/${caminho}`, { producao: c, ...corpo })).status, caminho).toBe(200);
      expect((await post(ana, '/api/producoes/juntar', { producao: b, destino: c, escolhas: {}, visto })).status, caminho).toBe(409);
    }
  });

  it('a resposta que não chegou à tela: o pedido diz se juntou', async () => {
    const { partes, post, ana, b, c, desfazer } = await cheio();
    const comoFicou = async (pedido: string) => ((await (await ana(`/api/producoes/juntar/pedido?${new URLSearchParams({ producao: b, pedido })}`)).json()) as { estado: string }).estado;
    expect(await comoFicou('p1')).toBe('nao');
    const { visto } = (await partes(b, c)).corpo;
    expect((await post(ana, '/api/producoes/juntar', { producao: b, destino: c, escolhas: {}, visto, pedido: 'p1' })).status).toBe(200);
    expect([await comoFicou('p1'), await comoFicou('p2')]).toEqual(['feita', 'nao']);
    expect((await desfazer(b)).status).toBe(200);
    expect(await comoFicou('p1')).toBe('nao');
  });

  it('o roteiro do outro card traz o vínculo das artes, o texto lido e a Claquete; a nota e o checklist visto acompanham', async () => {
    const { juntarCom, desfazer, b, c, db, ana, trello, artes } = await cheio();
    db.prepare("UPDATE producoes SET artes_origem = ?, texto_visto = 'texto de B' WHERE id = ?").run(JSON.stringify({ [chaveDeArte('CHROMA')]: 'CHROMA', [chaveDeArte('LETTERING')]: 'LETRAS' }), b);
    const linhaDe = (id: string) => db.prepare('SELECT claquete_id, artes_origem, texto_visto, checklist_visto FROM producoes WHERE id = ?').get(id) as Record<string, string>;
    const [deB, deC] = [linhaDe(b), linhaDe(c)];
    const doRoteiro = (id: string) => (db.prepare('SELECT claquete_id AS k FROM roteiros WHERE id = ?').get(id) as { k: string }).k;
    const antes = [doRoteiro('rotB'), doRoteiro('rotC')];
    expect((await juntarCom(b, c, { roteiro: 'sai', nome: 'fica' }, { LETTERING: 'LETTERING NOVO' })).status).toBe(200);
    const depois = linhaDe(c);
    expect(JSON.parse(depois.artes_origem)).toMatchObject({ [chaveDeArte('CHROMA')]: 'CHROMA', [chaveDeArte('LETTERING NOVO')]: 'LETRAS' });
    expect(depois.texto_visto).toBe('texto de B');
    // o roteiro é da Claquete do card em que ficou
    expect([depois.claquete_id, doRoteiro('rotB')]).toEqual([deC.claquete_id, deC.claquete_id]);
    // o checklist visto tem o que a junção pôs no Trello: a leitura seguinte não muda nada
    const vistos = (JSON.parse(depois.checklist_visto) as { itens: { nome: string; feito: boolean }[] }).itens.map((i) => `${i.nome}:${i.feito ? 'complete' : 'incomplete'}`);
    expect(vistos.sort()).toEqual(trello.itensDe(card(53)).sort());
    const lidas = await artes(c);
    await ana(`/api/producoes/aberta?producao=${c}`);
    expect(await artes(c)).toEqual(lidas);
    // a nota escrita depois numa alteração de B volta com ela
    db.prepare("INSERT INTO notas_das_alteracoes (id, producao, arte, autor_email, autor_nome, papel, texto, em) VALUES ('depois', ?, ?, 'ana@empresa.com', 'Ana Souza', 'designer', 'escrita depois', ?)").run(c, chaveDeArte('ALTERAÇÃO: trocar a fonte'), ha(0));
    expect((await desfazer(b)).status).toBe(200);
    expect(db.prepare("SELECT producao FROM notas_das_alteracoes WHERE id = 'depois'").get()).toEqual({ producao: b });
    expect([linhaDe(b).claquete_id, doRoteiro('rotB'), doRoteiro('rotC')]).toEqual([deB.claquete_id, ...antes]);
    expect(JSON.parse(linhaDe(c).checklist_visto).itens).toEqual(JSON.parse(deC.checklist_visto).itens);
  });

  /** B (sai) e C (fica), na Produzindo, com as artes dadas. */
  const comArtes = async (deB: string, deC: string, etapaDeC = 'PRODUZINDO') => {
    const producaoDaArte = linhas();
    producaoDaArte[1].fields.artes = deB;
    Object.assign(producaoDaArte[2].fields, { artes: deC, status: `["${etapaDeC}"]`, entregue: etapaDeC === 'ENTREGUE' });
    return preparado({ producaoDaArte });
  };

  it('a arte de vários tipos: renomear um tipo mexe só nele, e nenhuma arte some', async () => {
    const { juntarCom, desfazer, partes, artes, b, c, db } = await comArtes('GC (A) | VINHETA', 'GC (A) | GC (B) | VINHETA');
    const { fica } = (await partes(b, c)).corpo;
    expect(fica.artes.map((a) => a.nome)).toEqual(['GC (A)', 'GC (B)', 'VINHETA']);
    // o topo da janela conta como o card: a de vários tipos vale uma
    expect(fica.conta).toEqual({ entregues: 0, total: 2 });
    const itens = () => { const l = db.prepare('SELECT artes, artes_renomeadas, artes_novas, artes_apagadas FROM producoes WHERE id = ?').get(c); return l; };
    const antes = itens();
    expect((await juntarCom(b, c, {}, { 'GC A': 'ABERTURA NOVA' })).status).toBe(200);
    expect(await artes(c)).toEqual(['ABERTURA NOVA:false', 'GC (B):false', 'VINHETA:false']);
    expect((await desfazer(b)).status).toBe(200);
    expect(itens()).toEqual(antes);
  });

  it('a entregue de um tipo continua entregue, e a de outro tipo não ganha a entrega dela', async () => {
    const x = await comArtes('HOJE (RDP) | HOJE (CRT) | GC', 'HOJE (RDP)', 'ENTREGUE');
    const { juntarCom, post, caio, artes, b, c, db, partes } = x;
    expect((await post(caio, '/api/producoes/arte', { producao: b, arte: 'HOJE', acao: 'marcar' })).status).toBe(200);
    expect((await partes(b, c)).corpo.sai.artes).toEqual([{ nome: 'HOJE (RDP)', feita: true }, { nome: 'HOJE (CRT)', feita: true }, { nome: 'GC', feita: false }]);
    expect((await juntarCom(b, c, { artes: 'sai' })).status).toBe(200);
    expect(await artes(c)).toEqual(['HOJE:true', 'GC:false']);
    expect((JSON.parse((db.prepare('SELECT artes_marcadas AS m FROM producoes WHERE id = ?').get(c) as { m: string }).m) as string[]).map(chaveDeArte).sort()).toEqual(['HOJE CRT', 'HOJE RDP']);
    await parar?.();
    parar = null;
    const y = await comArtes('HOJE (TV)', 'HOJE (RDP)');
    expect((await y.post(y.caio, '/api/producoes/arte', { producao: y.b, arte: 'HOJE (TV)', acao: 'marcar' })).status).toBe(200);
    expect((await y.juntarCom(y.b, y.c, {})).status).toBe(200);
    expect(JSON.parse((y.db.prepare('SELECT artes_marcadas AS m FROM producoes WHERE id = ?').get(y.c) as { m: string }).m)).toEqual(['HOJE (TV)']);
  });

  it('a GC entregue não entrega a GC (A) e a GC (B) por fazer do outro card', async () => {
    const { juntarCom, desfazer, post, ana, artes, partes, b, c, rio, db } = await comArtes('GC (A) | GC (B)', 'GC');
    db.prepare("UPDATE producoes SET praca = 'SP' WHERE id = ?").run(rio);
    expect((await post(ana, '/api/producoes/arte', { producao: c, arte: 'GC', acao: 'marcar' })).status).toBe(200);
    expect((await juntarCom(b, c, {})).status).toBe(200);
    // só a GC fica entregue, como a janela mostrou; a linha das três no card só fica quando todas ficarem
    expect((await partes(rio, c)).corpo.fica.artes).toEqual([{ nome: 'GC', feita: true }, { nome: 'GC (A)', feita: false }, { nome: 'GC (B)', feita: false }]);
    expect(await artes(c)).toEqual(['GC:false']);
    expect((await desfazer(b)).status).toBe(200);
    expect(await artes(c)).toEqual(['GC:true']);
  });

  it('os designers, o fogo e o uso de IA seguem a arte quando ela passa a ter vários tipos ou deixa de ter', async () => {
    const { juntarCom, post, ana, caio, b, c, aberta, linha } = await comArtes('HOJE (CRT)', 'HOJE (RDP) | GC (A) | GC (B)');
    for (const [arte, nivel] of [['HOJE (RDP)', 3], ['GC', 2]] as const) {
      expect((await post(ana, '/api/producoes/fogo', { producao: c, arte, nivel })).status).toBe(200);
      expect((await post(ana, '/api/producoes/designer-da-arte', { producao: c, arte, designer: 'Ana Souza', entra: true })).status).toBe(200);
    }
    expect((await post(caio, '/api/producoes/ia', { producao: b, arte: 'HOJE (CRT)', nivel: 1 })).status).toBe(200);
    expect((await juntarCom(b, c, {}, { 'GC A': null })).status).toBe(200);
    expect((await aberta(c)).artesDoCard.map((a) => [a.nome, a.fogo, a.designers])).toEqual([['HOJE', 3, ['Ana Souza']], ['GC (B)', 2, ['Ana Souza']]]);
    expect(JSON.parse(linha(c).ia_das_artes)).toEqual({ HOJE: 1 });
  });

  it('o desfazer que falha em qualquer passo continua de onde parou, sem item em dobro', async () => {
    const { juntarCom, desfazer, b, c, tudo, trello, linha } = await cheio();
    const antes = tudo();
    expect((await juntarCom(b, c, { ...TUDO_DO_SAI, artes: 'juntar' }, { VINHETA: 'VINHETA NOVA', GC: null })).status).toBe(200);
    let tentativas = 0;
    let r: Resposta;
    // cada tentativa faz uma escrita e cai na seguinte
    do {
      let n = 0;
      trello.estado.recusar = (p) => p.metodo !== 'GET' && ++n > 1;
      r = await desfazer(b);
      if (r.status !== 200) expect(linha(b).apagada).not.toBeNull();
    } while (r.status === 502 && ++tentativas < 60);
    expect(r.status, JSON.stringify(r.corpo)).toBe(200);
    expect(tentativas).toBeGreaterThan(8);
    trello.estado.recusar = null;
    igualAoDeAntes(tudo(), antes);
    expect((await desfazer(b)).status).toBe(409);
  });

  it('o card que mudou com a janela aberta: nada se junta, e a resposta diz que mudou', async () => {
    const { partes, post, ana, b, c, linha } = await cheio();
    const { visto } = (await partes(b, c)).corpo;
    expect((await post(ana, '/api/producoes/descricao', { producao: c, descricao: 'nova' })).status).toBe(200);
    const r = await post(ana, '/api/producoes/juntar', { producao: b, destino: c, escolhas: { descricao: 'sai' }, visto });
    expect(r.status).toBe(409);
    expect(await r.json()).toEqual({ erro: expect.stringMatching(/mudou enquanto a janela/) });
    expect(linha(b).apagada).toBeNull();
    // as escolhas sem o visto não são de janela nenhuma
    expect((await post(ana, '/api/producoes/juntar', { producao: b, destino: c, escolhas: {} })).status).toBe(409);
  });

  it('as escolhas que não existem são recusadas', async () => {
    const { juntarCom, b, c, linha } = await cheio();
    expect((await juntarCom(b, c, { nome: 'juntar' })).status).toBe(400);
    expect((await juntarCom(b, c, { artes: 'fica' }, { GC: null })).status).toBe(400);
    expect((await juntarCom(b, c, {}, { GC: 'VINHETA' })).corpo.erro).toMatch(/Já há uma arte/);
    expect(linha(b).apagada).toBeNull();
  });

  it('o pedido repetido e os dois desfazer ao mesmo tempo valem uma vez', async () => {
    const { partes, post, ana, b, c, tudo, trello, desfazer } = await cheio();
    const antes = tudo();
    trello.estado.atraso = 5;
    const { visto } = (await partes(b, c)).corpo;
    const pedir = () => post(ana, '/api/producoes/juntar', { producao: b, destino: c, escolhas: TUDO_DO_SAI, visto }).then((r) => r.status);
    expect((await Promise.all([pedir(), pedir()])).sort()).toEqual([200, 409]);
    expect(await pedir()).toBe(404);
    expect(trello.estado.comentarios).toHaveLength(1);
    expect((await Promise.all([desfazer(b), desfazer(b)])).map((r) => r.status).sort()).toEqual([200, 409]);
    igualAoDeAntes(tudo(), antes);
  });

  it('nas Duplicadas, as escolhas valem igual, e o desfazer do passo devolve tudo', async () => {
    const { partes, post, como, b, c, tudo, artes } = await cheio();
    const antes = tudo();
    const chefe = como('chefe@empresa.com');
    const { visto } = (await partes(b, c)).corpo;
    const r = await post(chefe, '/api/pendencias/juntar', { producao: b, fica: c, escolhas: TUDO_DO_SAI, visto });
    const { passo } = (await r.json()) as { passo: string };
    expect(r.status).toBe(200);
    expect((await artes(c)).sort()).toEqual(['ALTERAÇÃO: trocar a fonte:false', 'CHROMA:true', 'LETTERING:false']);
    expect((await post(chefe, '/api/pendencias/desfazer', { passo })).status).toBe(200);
    igualAoDeAntes(tudo(), antes);
  });
});

describe('a conversa do card que sai passa para o que fica (#608)', () => {
  type Dito = { id: string; fio: string | null; texto: string; autor: { email: string }; criadoEm: string; chegouEm?: string; arquivos: { nome: string; caminho: string }[] };
  type Lida = { comentarios: Dito[]; ultimaVisita: string | null; eu: string };
  async function comConversa() {
    const x = await preparado();
    const { post, ana, caio, db, b, c } = x;
    // a Ana e o Caio já entraram: são citáveis
    for (const [email, nome] of [['ana@empresa.com', 'Ana Souza'], ['caio@empresa.com', 'Caio Prates']]) darPapel(db as never, email, 'designer', nome);
    db.prepare('UPDATE usuarios SET visto_em = ?').run(new Date().toISOString());
    const passa = () => new Promise((ok) => setTimeout(ok, 3));
    const dizer = async (quem: typeof ana, id: string, corpo: Record<string, unknown>) => {
      const r = await post(quem, `/api/producoes/${id}/conversa`, corpo);
      expect(r.status, await r.clone().text()).toBe(201);
      await passa();
      return ((await r.json()) as { comentario: Dito }).comentario;
    };
    const ler = async (quem: typeof ana, id: string) => (await (await quem(`/api/producoes/${id}/conversa`)).json()) as Lida;
    const visitar = async (quem: typeof ana, id: string) => (await post(quem, `/api/producoes/${id}/conversa/visto`, {}), await passa());
    const novos = async (quem: typeof ana, id: string) => {
      const l = await ler(quem, id);
      return novosDesde(l.comentarios as never, l.ultimaVisita, l.eu).map((n) => l.comentarios.find((k) => k.id === n)!.texto);
    };
    const sino = async (quem: typeof ana) => ((await (await quem('/api/avisos')).json()) as { cards: Record<string, { n: number }> }).cards;
    const textos = async (id: string) => (await ler(ana, id)).comentarios.map((k) => k.texto);
    const subir = async (id: string) => ((await (await caio(`/api/producoes/${id}/conversa/arquivo`, { method: 'POST', body: 'conteúdo fictício', headers: { 'content-type': 'application/octet-stream', 'x-arquivo': 'nota.txt' } })).json()) as { arquivo: { id: string } }).arquivo.id;
    const um = await dizer(ana, b, { texto: 'B1' });
    await dizer(ana, c, { texto: 'C1' });
    await dizer(caio, b, { texto: 'B1 resposta', fio: um.id });
    const arquivo = await subir(b);
    await dizer(caio, b, { texto: 'B2 @Ana Souza', arquivos: [arquivo] });
    return { ...x, dizer, ler, visitar, novos, sino, textos, subir, um, arquivo };
  }

  it('vira uma conversa só, em ordem de data, com o autor, a resposta, o arquivo e o aviso; o desfazer devolve tudo', async () => {
    const { juntar, desfazer, b, c, ana, ler, textos, sino, um, tudo, caio } = await comConversa();
    const daConversa = () => [tudo().conversa, tudo().anexos];
    const antes = daConversa();
    const deB = (await ler(ana, b)).comentarios;
    expect(await sino(ana)).toMatchObject({ [b]: { n: 1 } });
    expect((await juntar(b, c)).status).toBe(200);
    const { comentarios } = await ler(ana, c);
    expect(comentarios.map((k) => k.texto)).toEqual(['B1', 'C1', 'B1 resposta', 'B2 @Ana Souza']);
    for (const d of deB) expect(comentarios.find((k) => k.id === d.id)).toMatchObject(d);
    expect(comentarios[2].fio).toBe(um.id);
    expect(await (await ana(comentarios[3].arquivos[0].caminho)).text()).toBe('conteúdo fictício');
    // o aviso antigo leva ao card que fica, sem aviso novo
    expect(await sino(ana)).toEqual({ [c]: { n: 1, claquete: 'Jornal da Noite 21/12 SP' } });
    expect(await sino(caio)).toEqual({});
    expect((await desfazer(b)).status).toBe(200);
    expect(await textos(c)).toEqual(['C1']);
    igualAoDeAntes(daConversa(), antes);
  });

  it('o lido continua lido e o não lido, não lido, também depois de o card que ficou ser juntado a outro', async () => {
    const { juntar, desfazer, a, b, c, ana, caio, novos, visitar, dizer } = await comConversa();
    // a Ana leu B e nunca abriu C; o Caio leu C e nunca abriu B
    await visitar(ana, b);
    await visitar(caio, c);
    await dizer(caio, b, { texto: 'B3' });
    expect([await novos(ana, b), await novos(caio, b), await novos(caio, c)]).toEqual([['B3'], ['B1'], []]);
    expect((await juntar(b, c)).status).toBe(200);
    expect([await novos(ana, c), await novos(caio, c)]).toEqual([['B3'], ['B1']]);
    expect((await juntar(c, a)).status).toBe(200);
    expect([await novos(ana, a), await novos(caio, a)]).toEqual([['B3'], ['B1']]);
    // lido depois de juntar, continua lido no card de onde veio
    await visitar(ana, a);
    expect(await novos(ana, a)).toEqual([]);
    expect((await desfazer(c)).status).toBe(200);
    expect([await novos(ana, c), await novos(caio, c)]).toEqual([[], ['B1']]);
  });

  it('o que se escreve depois de juntar fica no card que fica, também da aba que ainda mostra o que saiu', async () => {
    const { juntar, desfazer, b, c, ana, caio, dizer, ler, textos, subir, um } = await comConversa();
    const solto = await subir(b);
    expect((await juntar(b, c)).status).toBe(200);
    await dizer(ana, c, { texto: 'depois, em C', fio: um.id });
    await dizer(caio, b, { texto: 'depois, pela aba de B', arquivos: [solto] });
    expect((await textos(c)).slice(-2)).toEqual(['depois, em C', 'depois, pela aba de B']);
    expect((await desfazer(b)).status).toBe(200);
    expect(await textos(b)).toEqual(['B1', 'B1 resposta', 'B2 @Ana Souza']);
    const emC = (await ler(ana, c)).comentarios;
    // a resposta cujo comentário voltou para B vira um comentário de C, à vista
    expect(emC.map((k) => [k.texto, k.fio])).toEqual([['C1', null], ['depois, em C', null], ['depois, pela aba de B', null]]);
    expect(emC[2].arquivos).toHaveLength(1);
  });

  it('a gravação que falha depois de a conversa passar não some com comentário nem o deixa nos dois, ao juntar e ao desfazer', async () => {
    const { juntar, desfazer, b, c, db, textos } = await comConversa();
    const emB = await textos(b);
    const falhar = () => db.prepare("CREATE TRIGGER falha BEFORE UPDATE OF apagada ON producoes BEGIN SELECT RAISE(ABORT, 'falha de mentira'); END").run();
    falhar();
    expect((await juntar(b, c)).status).toBe(500);
    expect([await textos(b), await textos(c)]).toEqual([emB, ['C1']]);
    db.prepare('DROP TRIGGER falha').run();
    expect((await juntar(b, c)).status).toBe(200);
    const juntos = await textos(c);
    falhar();
    expect((await desfazer(b)).status).toBe(502);
    expect(await textos(c)).toEqual(juntos);
    db.prepare('DROP TRIGGER falha').run();
    expect((await desfazer(b)).status).toBe(200);
    expect([await textos(b), await textos(c)]).toEqual([emB, ['C1']]);
  });

  it('nas Duplicadas também, e com os cards invertidos', async () => {
    const { como, post, b, c, textos } = await comConversa();
    const chefe = como('chefe@empresa.com');
    expect((await post(chefe, '/api/pendencias/juntar', { producao: c, fica: b })).status).toBe(200);
    expect(await textos(b)).toEqual(['B1', 'C1', 'B1 resposta', 'B2 @Ana Souza']);
  });
});

/** O cabeçalho do pedido chega já, e o corpo só quando o teste manda (`solta`). @returns { status: do pedido, solta } */
const comOCorpoDepois = (base: string, caminho: string, corpo: string, headers = {}) => {
  const pedido = request(base + caminho, { method: 'POST', headers: { 'cf-access-authenticated-user-email': 'ana@empresa.com', 'content-type': 'application/json', ...headers } });
  const status = new Promise<number>((ok, falhou) => pedido.on('response', (r) => (r.resume(), ok(r.statusCode!))).on('error', falhou));
  pedido.flushHeaders();
  return { status, solta: () => pedido.end(corpo) };
};
const passa = (ms = 40) => new Promise((ok) => setTimeout(ok, ms));

describe('a volta que para no meio não perde conteúdo (#608)', () => {
  const TUDO = { nome: 'sai', atracao: 'sai', prazo: 'sai', descricao: 'sai', roteiro: 'sai', artes: 'juntar', alteracoes: 'juntar', anexos: 'juntar', designers: 'juntar' };
  const doCard = (n: number, nome: string) => ({ card: { id: card(n), name: nome } });
  const arquivado = { ...doCard(52, 'NOVELA SINFONIA 20-12 SP'), old: { closed: false } };
  const estadoDe = (db: Banco) => (db.prepare('SELECT estado FROM juntadas ORDER BY em DESC').get() as { estado: string }).estado;

  it.each([8, 9, 10, 11])('o desfazer que para na escrita %i do Trello: o aviso de lá e o relógio não atrapalham, e ele termina sozinho', async (ate) => {
    const { juntarCom, desfazer, b, c, db, tudo, trello, artes, avisar, retomar, naTela } = await cheio();
    const antes = tudo();
    expect((await juntarCom(b, c, TUDO, { VINHETA: 'VINHETA NOVA', GC: null })).status).toBe(200);
    const juntas = await artes(c);
    let n = 0;
    trello.estado.recusar = (p) => p.metodo !== 'GET' && ++n >= ate;
    const parou = await desfazer(b);
    expect([parou.status, parou.corpo.erro]).toEqual([502, expect.stringMatching(/ainda não terminou.*Manutenção das Pendências/)]);
    // o checklist pela metade não muda o card que fica, nem pela leitura nem pelas ações
    await avisar('addChecklistToCard', { ...doCard(53, 'Jornal'), checklist: { id: trello.estado.checklists.find((l) => l.card === card(53))?.id ?? 'x', name: 'ARTES' } });
    await avisar('deleteCheckItem', { ...doCard(53, 'Jornal'), checklist: { id: 'x', name: 'ARTES' }, checkItem: { id: 'y', name: 'CHROMA', state: 'incomplete' } });
    expect(await artes(c)).toEqual(juntas);
    // nem os 60 s
    db.prepare("UPDATE juntadas SET em = '2020-01-01T00:00:00.000Z'").run();
    trello.estado.recusar = null;
    await retomar();
    igualAoDeAntes(tudo(), antes);
    expect(await naTela()).toContain(b);
    expect((await desfazer(b)).status).toBe(409);
  });

  it('o segundo Desfazer, depois de o card mudar, também termina; o prazo mudado no meio fica', async () => {
    const { juntarCom, desfazer, b, c, db, trello, post, como, linha } = await cheio();
    expect((await juntarCom(b, c, TUDO)).status).toBe(200);
    let n = 0;
    trello.estado.recusar = (p) => p.metodo !== 'GET' && ++n >= 4 && 503;
    expect((await desfazer(b)).status).toBe(502);
    trello.estado.recusar = null;
    const prazo = '2027-02-02T12:00:00.000Z';
    expect((await post(como('chefe@empresa.com'), '/api/producoes/prazo', { producao: c, prazo })).status).toBe(200);
    expect((await desfazer(b)).status).toBe(200);
    expect(linha(b).apagada).toBeNull();
    expect([trello.cardDe(card(53)).prazo, db.prepare('SELECT prazo_em FROM producoes WHERE id = ?').get(c)]).toEqual([prazo, { prazo_em: prazo }]);
  });

  it('o servidor que cai com o desfazer no meio termina na subida, uma vez só', async () => {
    const { juntarCom, desfazer, b, c, tudo, trello, retomar } = await cheio();
    const antes = tudo();
    expect((await juntarCom(b, c, TUDO)).status).toBe(200);
    trello.estado.recusar = (p) => p.metodo !== 'GET' && 503;
    expect((await desfazer(b)).status).toBe(502);
    trello.estado.recusar = null;
    trello.estado.atraso = 5;
    await Promise.all([retomar(), retomar(), desfazer(b)]);
    await retomar();
    trello.estado.atraso = 0;
    igualAoDeAntes(tudo(), antes);
  });

  it('a leitura do Trello que começou antes do juntar não tira as artes que chegaram', async () => {
    const { juntarCom, b, c, db, artes, avisar, trello } = await cheio();
    let solta = () => {};
    const espera = new Promise<void>((ok) => (solta = ok));
    const buscar = trello.buscar;
    let presas = 0;
    // a primeira leitura do checklist de C responde com o de antes, só depois da junção
    trello.buscar = async (u, i) => {
      const r = await buscar(u, i);
      if (!presas && (i?.method ?? 'GET') === 'GET' && u.includes(`/cards/${card(53)}`)) (presas++, await espera);
      return r;
    };
    const lido = avisar('addChecklistToCard', { ...doCard(53, 'Jornal'), checklist: { id: 'x', name: 'ARTES' } });
    await passa();
    expect(presas).toBe(1);
    const juntou = await juntarCom(b, c, TUDO);
    solta();
    await lido;
    expect(juntou.status).toBe(200);
    expect((await artes(c)).join()).toMatch(/LETTERING/);
    expect(db.prepare("SELECT antes FROM eventos WHERE producao_id = ? AND tipo = 'arte-apagada'").all(c)).toEqual([]);
  });

  it.each(['comentario', 'arquivo'])('o %s que chega durante a junção vai para o card que fica', async (tipo) => {
    const { juntar, b, c, base, db } = await cheio();
    const pedido =
      tipo === 'comentario'
        ? comOCorpoDepois(base, `/api/producoes/${b}/conversa`, JSON.stringify({ texto: 'escrito no meio' }))
        : comOCorpoDepois(base, `/api/producoes/${b}/conversa/arquivo`, 'conteúdo fictício', { 'content-type': 'application/octet-stream', 'x-arquivo': 'nota.txt' });
    await passa();
    expect((await juntar(b, c)).status).toBe(200);
    pedido.solta();
    expect(await pedido.status).toBe(201);
    const onde = tipo === 'comentario' ? db.prepare("SELECT producao AS id FROM conversa_do_card WHERE texto = 'escrito no meio'").get() : db.prepare("SELECT chave AS id FROM anexos WHERE nome = 'nota.txt'").get();
    expect(onde).toEqual({ id: c });
  });

  it('o arquivamento que chega depois de "Nada mudou" não tira o card da tela, e o card volta no Trello', async () => {
    const { juntarCom, b, c, trello, avisar, naTela, retomar, db } = await cheio();
    trello.estado.recusar = (p) => p.consulta.closed === 'true';
    expect((await juntarCom(b, c, TUDO)).corpo.erro).toMatch(/Nada mudou\.$/);
    expect(estadoDe(db)).toBe('falhou');
    trello.estado.recusar = null;
    // o Trello arquivou mesmo assim, e o aviso chega atrasado
    trello.cardDe(card(52)).arquivado = true;
    await avisar('updateCard', { ...arquivado, card: { ...arquivado.card, closed: true }, list: { id: 'entradaSP', name: 'SP ENTRADA' } });
    expect(await naTela()).toContain(b);
    await retomar();
    expect(trello.cardDe(card(52)).arquivado).toBe(false);
    // o arquivado de verdade, bem depois da junção, sai da tela
    db.prepare("UPDATE juntadas SET em = ?, terminou_em = ?").run(ha(0.5), ha(0.4));
    trello.cardDe(card(52)).arquivado = true;
    await avisar('updateCard', { ...arquivado, card: { ...arquivado.card, closed: true }, list: { id: 'entradaSP', name: 'SP ENTRADA' } });
    expect(await naTela()).not.toContain(b);
    await retomar();
    expect(trello.cardDe(card(52)).arquivado).toBe(true);
  });

  it('o arquivamento fora de ordem, depois do desfazer, também não tira o card da tela', async () => {
    const { juntarCom, desfazer, b, c, avisar, naTela, trello, retomar } = await cheio();
    expect((await juntarCom(b, c, TUDO)).status).toBe(200);
    const quando = new Date().toISOString();
    expect((await desfazer(b)).status).toBe(200);
    await avisar('updateCard', { ...arquivado, card: { ...arquivado.card, closed: true }, list: { id: 'entradaSP', name: 'SP ENTRADA' } }, quando);
    await retomar();
    expect(await naTela()).toContain(b);
    expect(trello.cardDe(card(52)).arquivado).toBe(false);
  });

  it('a volta que o Trello nunca aceita: depois de 5 recusas os cards ficam livres, com o aviso na Manutenção', async () => {
    const { juntarCom, juntar, b, c, a, trello, retomar, post, como, db } = await cheio();
    const chefe = como('chefe@empresa.com');
    const manutencao = async () => ((await (await chefe('/api/pendencias')).json()) as EntradaDasPendencias).itens;
    const itens = trello.itensDe(card(53));
    trello.estado.recusar = (p) => p.consulta.closed === 'true' || (p.metodo === 'PUT' && p.consulta.name === 'Jornal da Noite 21/12 SP');
    expect((await juntarCom(b, c, TUDO)).corpo.erro).toMatch(/ainda não voltou/);
    expect((await manutencao()).manutencao).toEqual([]);
    for (let i = 0; i < 4; i++) await retomar();
    expect(estadoDe(db)).toBe('falhou');
    // o resto voltou: só o nome recusado ficou
    expect(trello.itensDe(card(53))).toEqual(itens);
    const aviso = { id: `juntar:${c}`, tipo: 'juntar', producao: c, desfeita: false, erro: expect.stringMatching(/400/), outro: { titulo: 'NOVELA SINFONIA 20-12 SP', codigo: expect.any(String) } };
    expect((await manutencao()).manutencao).toEqual([expect.objectContaining(aviso)]);
    expect((await post(chefe, '/api/pendencias/voltar-o-trello', { producao: c })).status).toBe(502);
    // "Deixar assim" tira o aviso, e o desfazer do passo o traz de volta
    expect((await post(chefe, '/api/pendencias/deixar-o-trello', { producao: c })).status).toBe(200);
    let l = await manutencao();
    expect(l.manutencao).toEqual([]);
    expect(l.resolvidos[0]).toMatchObject({ lista: 'manutencao', itens: [{ verbo: 'Voltar a avisar', naoDesfaz: null }] });
    expect((await post(chefe, '/api/pendencias/desfazer', { passo: l.resolvidos[0].id })).status).toBe(200);
    l = await manutencao();
    expect([l.manutencao.length, l.resolvidos.length]).toEqual([1, 0]);
    // "Tentar de novo", com o Trello aceitando
    trello.estado.recusar = null;
    expect((await post(chefe, '/api/pendencias/voltar-o-trello', { producao: c })).status).toBe(200);
    expect(trello.cardDe(card(53)).nome).toBe('Jornal da Noite 21/12 SP');
    expect((await manutencao()).manutencao).toEqual([]);
    expect((await juntar(b, a)).status).toBe(200);
  });

  it('o banco que recusa a atração no desfazer conta as recusas, termina na 5ª e avisa na Manutenção', async () => {
    const { juntarCom, desfazer, b, c, db, teable, retomar, como, linha, post } = await cheio();
    expect((await juntarCom(b, c, TUDO)).status).toBe(200);
    teable.estado.falhar = (metodo: string) => (metodo === 'PATCH' ? 422 : false);
    const parou = await desfazer(b);
    expect(parou.status).toBe(502);
    expect(parou.corpo.erro).toMatch(/não aceitou a gravação.*Manutenção das Pendências/);
    expect(parou.corpo.erro).not.toMatch(/voltam sozinhos/);
    expect(db.prepare('SELECT estado, tentativas FROM juntadas').get()).toEqual({ estado: 'desfazendo', tentativas: 1 });
    for (let i = 0; i < 4; i++) await retomar();
    expect([estadoDe(db), linha(b).apagada]).toEqual(['desfeita', null]);
    const { itens } = (await (await como('chefe@empresa.com')('/api/pendencias')).json()) as EntradaDasPendencias;
    expect(itens.manutencao).toEqual([expect.objectContaining({ tipo: 'juntar', producao: c, desfeita: true, erro: expect.stringMatching(/banco de dados não aceitou/) })]);
    const outra = await (await post(como('chefe@empresa.com'), '/api/pendencias/voltar-o-trello', { producao: c })).json();
    expect(outra).toEqual({ erro: 'O banco de dados não aceitou a gravação, fale com o administrador.' });
  });

  it('o banco que recusa a atração no juntar diz a recusa uma vez e não deixa volta pendurada', async () => {
    const { juntarCom, b, c, db, teable } = await cheio();
    teable.estado.falhar = (metodo: string) => (metodo === 'PATCH' ? 422 : false);
    const r = await juntarCom(b, c, TUDO);
    expect(r.corpo.erro).toBe('O banco de dados não aceitou a gravação, fale com o administrador. Nada mudou.');
    expect(estadoDe(db)).toBe('falhou');
  });

  it('o desfazer com o banco sem permissão espera, sem contar recusa', async () => {
    const { juntarCom, desfazer, b, c, db, teable } = await cheio();
    expect((await juntarCom(b, c, TUDO)).status).toBe(200);
    teable.estado.falhar = (metodo: string) => (metodo === 'PATCH' ? 401 : false);
    expect((await desfazer(b)).corpo.erro).toMatch(/voltam sozinhos/);
    expect(db.prepare('SELECT estado, tentativas FROM juntadas').get()).toEqual({ estado: 'desfazendo', tentativas: 0 });
  });

  it('o desfazer que o Trello nunca aceita termina no PROMeiro, com o aviso', async () => {
    const { juntarCom, desfazer, b, c, db, trello, retomar, como, linha } = await cheio();
    expect((await juntarCom(b, c, TUDO)).status).toBe(200);
    trello.estado.recusar = (p) => p.metodo === 'PUT' && p.consulta.name === 'Jornal da Noite 21/12 SP';
    expect((await desfazer(b)).status).toBe(502);
    for (let i = 0; i < 4; i++) await retomar();
    expect([estadoDe(db), linha(b).apagada]).toEqual(['desfeita', null]);
    const { itens } = (await (await como('chefe@empresa.com')('/api/pendencias')).json()) as EntradaDasPendencias;
    expect(itens.manutencao).toEqual([expect.objectContaining({ tipo: 'juntar', producao: c, desfeita: true })]);
  });

  it.each([1, 4, 8, 11])('o que o Trello não aceitou voltar, da escrita %i em diante, não mexe nas artes do card; "Tentar de novo" termina', async (ate) => {
    const { juntarCom, desfazer, b, c, db, tudo, trello, retomar, avisar, artes, post, como } = await cheio();
    const antes = tudo();
    const daC = await artes(c);
    expect((await juntarCom(b, c, TUDO, { VINHETA: 'VINHETA NOVA', GC: null })).status).toBe(200);
    let n = 0;
    trello.estado.recusar = (p) => p.metodo !== 'GET' && ++n >= ate;
    expect((await desfazer(b)).status).toBe(502);
    for (let i = 0; i < 4; i++) await retomar();
    expect(estadoDe(db)).toBe('desfeita');
    const ler = () => avisar('addChecklistToCard', { ...doCard(53, 'Jornal'), checklist: { id: 'x', name: 'ARTES' } });
    await ler();
    expect(await artes(c)).toEqual(daC);
    trello.estado.recusar = null;
    expect((await post(como('chefe@empresa.com'), '/api/pendencias/voltar-o-trello', { producao: c })).status).toBe(200);
    igualAoDeAntes(tudo(), antes);
    await ler();
    expect(await artes(c)).toEqual(daC);
  });

  it('o Trello fora do ar não gasta as tentativas', async () => {
    const { juntarCom, b, c, db, tudo, trello, retomar } = await cheio();
    const antes = tudo();
    trello.estado.perder = (p) => p.consulta.closed === 'true';
    trello.estado.recusar = (p) => p.consulta.closed === 'false' && 503;
    expect((await juntarCom(b, c, TUDO)).status).toBe(502);
    for (let i = 0; i < 8; i++) await retomar();
    expect(estadoDe(db)).toBe('voltando');
    trello.estado.recusar = trello.estado.perder = null;
    await retomar();
    igualAoDeAntes(tudo(), antes);
  });

  it('a volta atrasada não passa por cima do prazo mudado enquanto voltava', async () => {
    const { juntarCom, b, c, trello, retomar, post, como } = await cheio();
    trello.estado.perder = (p) => p.consulta.closed === 'true';
    trello.estado.recusar = (p) => p.consulta.closed === 'false' && 503;
    expect((await juntarCom(b, c, TUDO)).status).toBe(502);
    trello.estado.recusar = trello.estado.perder = null;
    const prazo = '2027-02-02T12:00:00.000Z';
    expect((await post(como('chefe@empresa.com'), '/api/producoes/prazo', { producao: c, prazo })).status).toBe(200);
    await retomar();
    expect(trello.cardDe(card(53)).prazo).toBe(prazo);
  });

  it('o designer da arte e o fogo mudados durante a gravação: nada se grava, e a mudança fica', async () => {
    for (const [coluna, valor] of [['fogo_das_artes', '{"CHROMA":3}'], ['designers_das_artes', '{"CHROMA":["Ana Souza"]}']]) {
      const { juntarCom, b, c, db, trello } = await cheio();
      trello.estado.recusar = (p) => (p.consulta.closed === 'true' && db.prepare(`UPDATE producoes SET ${coluna} = ? WHERE id = ?`).run(valor, c), false);
      const r = await juntarCom(b, c, TUDO);
      expect([r.status, r.corpo.erro], coluna).toEqual([409, expect.stringMatching(/mudou enquanto juntava/)]);
      expect(db.prepare(`SELECT ${coluna} AS v FROM producoes WHERE id = ?`).get(c)).toEqual({ v: valor });
      await parar?.();
      parar = null;
    }
  });
});
