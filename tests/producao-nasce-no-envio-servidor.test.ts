// @vitest-environment node
import { createHmac } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { afterEach, describe, expect, it } from 'vitest';
// @ts-expect-error módulo JS sem tipos
import { abrirBanco, criarApp } from '../servidor/app.mjs';
// @ts-expect-error módulo JS sem tipos
import { criarTrello } from '../servidor/trello.mjs';
// @ts-expect-error módulo JS sem tipos
import { TEABLE_FALSO, teableFalso } from './fixtures/teable-falso.mjs';

/* #354 (a virada de um quarto de volta): com o aviso do Trello ligado, a releitura do Teable não roda, e a Produção
   precisa nascer sem ele. O envio ao Trello cria a Produção na hora, pelo card que acabou de criar (as artes, os
   designers e a praça do envio); o aviso desse card, quando chega, só confirma, sem duplicar. A recuperação do que
   faltou (o webhook fora) cria a Produção do card do PROMeiro (o envio conhecido) e do card criado numa lista de entrada
   que o aviso conhece (as das praças, a reserva, a do VT e a dos filmes); os outros cards ficam como antes. Sem regra
   nova: a criação passa pela mesma tradução do aviso (eventosDoAviso). Trello e Teable de mentira: nada é registrado
   no Trello de verdade; ids, nomes e segredos inventados. */

const CHEFE = 'chefe@empresa.com';
const SEGREDO = 'segredo-de-mentira';
const PROMEIRO = 'https://promeiro.exemplo.com';
const ROTA = '/api/trello/aviso';
const CALLBACK = `${PROMEIRO}${ROTA}`;
const QUADRO = 'quadroFalso';
const ENV = {
  TRELLO_AVISO: '1',
  CADASTRO_ADMINS: CHEFE,
  TRELLO_KEY: 'k',
  TRELLO_TOKEN: 't',
  TRELLO_QUADRO: QUADRO,
  TRELLO_LISTA: 'lReserva',
  TRELLO_LISTA_SP: 'lEntradaSP',
  TRELLO_SAIDA_SP: 'lSaidaSP',
  TRELLO_LISTA_RJ: 'lEntradaRJ',
  TRELLO_SAIDA_RJ: 'lSaidaRJ',
  TRELLO_LISTA_VT: 'lEntradaVT',
  TRELLO_LISTA_FILMES: 'lFilmes',
  TRELLO_LISTA_ENTREGUES: 'lEntregues',
  TRELLO_PRACAS: 'SP=opSP,RJ=opRJ',
  TRELLO_SEGREDO: SEGREDO,
  TRELLO_CAMPO_COMPLEXIDADE: 'cx',
  TRELLO_COMPLEXIDADE_OPCOES: 'opBaixa,opMedia,opAlta',
  PROMEIRO_URL: `${PROMEIRO}/`,
  ...TEABLE_FALSO,
  TEABLE_PG_URL: 'postgres://falso',
  TEABLE_PG_ESQUEMA: 'bseFalso',
};

type Membro = { id: string; fullName: string; username: string };
type CardFalso = {
  name?: string;
  idList?: string;
  members?: Membro[];
  closed?: boolean;
  campos?: Record<string, { idValue?: string; value?: object }>;
  anexos?: { name: string; date: string }[];
  comentarios?: { text: string; date: string }[];
  checklists?: { id: string; name: string; checkItems: { id: string; name: string; state: 'complete' | 'incomplete' }[] }[];
};
type Acao = { id: string; type: string; date: string; [k: string]: unknown };

/** O Trello de mentira: os webhooks, as ações do quadro (da mais nova à mais velha, com since, limit e filter), o card
    criado pelo envio (com a lista e o checklist) e a leitura do card. */
function trelloFalso(acoes: Acao[], cards: Record<string, CardFalso>) {
  const pedidos: string[] = [];
  const webhooks: { id: string; callbackURL: string; idModel: string; active: boolean }[] = [];
  let novos = Object.keys(cards).filter((c) => c.startsWith('cardEnviado')).length;
  let itens = novos * 100;
  const ok = (dados: unknown) => ({ ok: true, status: 200, json: async () => dados, text: async () => JSON.stringify(dados), arrayBuffer: async () => new ArrayBuffer(4) });
  const nada = { ok: false, status: 404, json: async () => ({}), text: async () => 'not found' };
  const buscar = async (endereco: string, init: RequestInit = {}) => {
    const url = new URL(endereco);
    const metodo = init.method ?? 'GET';
    const rota = url.pathname.replace(/^\/1/, '');
    pedidos.push(`${metodo} ${rota}`);
    await falso.aoPedir(`${metodo} ${rota}`);
    if (metodo === 'GET' && rota === '/tokens/t/webhooks') return ok(webhooks);
    if (metodo === 'POST' && rota === '/webhooks') {
      const novo = { id: `webhook${webhooks.length + 1}`, active: true, ...JSON.parse(String(init.body)) };
      webhooks.push(novo);
      return ok(novo);
    }
    if (metodo === 'GET' && rota === `/boards/${QUADRO}/actions`) {
      const p = url.searchParams;
      const tipos = (p.get('filter') ?? '').split(',').filter(Boolean);
      const lista = [...acoes].sort((a, b) => (a.date < b.date ? 1 : -1)).filter((a) => (!tipos.length || tipos.includes(a.type)) && (!p.get('since') || a.date >= String(p.get('since'))));
      return ok(lista.slice(0, Number(p.get('limit') ?? 50)));
    }
    if (metodo === 'GET' && rota.startsWith(`/boards/${QUADRO}/`)) return ok([]);
    if (metodo === 'POST' && rota === '/cards') {
      const corpo = JSON.parse(String(init.body));
      const id = `cardEnviado${++novos}`;
      cards[id] = { name: corpo.name, idList: corpo.idList, checklists: [] };
      return ok({ id, shortUrl: `https://trello.com/c/ENV${novos}` });
    }
    if (metodo === 'POST' && rota === '/checklists') {
      const card = cards[String(url.searchParams.get('idCard'))];
      const lista = { id: `ck${card.checklists!.length + 1}`, name: String(url.searchParams.get('name')), checkItems: [] };
      card.checklists!.push(lista);
      return ok({ id: lista.id });
    }
    const doItem = /^\/checklists\/(\w+)\/checkItems$/.exec(rota);
    if (metodo === 'POST' && doItem) {
      const lista = Object.values(cards).flatMap((c) => c.checklists ?? []).find((l) => l.id === doItem[1])!;
      const item = { id: `i${++itens}`, name: String(url.searchParams.get('name')), state: 'incomplete' as const };
      lista.checkItems.push(item);
      return ok(item);
    }
    const c = cards[/^\/cards\/(\w+)\//.exec(rota)?.[1] ?? ''];
    if (metodo === 'POST' && /^\/cards\/\w+\/(attachments|actions\/comments)$/.test(rota) && !c) return nada;
    if (metodo === 'POST' && /^\/cards\/\w+\/attachments$/.test(rota)) {
      (c.anexos ??= []).push({ name: String((init.body as FormData)?.get?.('name') ?? url.searchParams.get('url')), date: new Date().toISOString() });
      await falso.depois(`${metodo} ${rota}`);
      return ok({ id: 'anexoPdf' });
    }
    if (metodo === 'POST' && /^\/cards\/\w+\/actions\/comments$/.test(rota)) {
      (c.comentarios ??= []).push({ text: String(url.searchParams.get('text')), date: new Date().toISOString() });
      await falso.depois(`${metodo} ${rota}`);
      return ok({});
    }
    if (metodo === 'POST' && /^\/cards\/\w+\/idMembers$/.test(rota)) return ok({});
    if (metodo === 'PUT' && /\/customField\//.test(rota)) {
      if (c) (c.campos ??= {})[rota.split('/')[4]] = JSON.parse(String(init.body));
      return ok({});
    }
    const doCard = /^\/cards\/([A-Za-z0-9]+)$/.exec(rota);
    if (metodo === 'GET' && doCard) {
      const c = cards[doCard[1]];
      if (!c) return nada;
      const members = c.members ?? [];
      return ok({ id: doCard[1], name: c.name, idBoard: QUADRO, idList: c.idList, closed: !!c.closed, labels: [], idMembers: members.map((m) => m.id), members, customFieldItems: Object.entries(c.campos ?? {}).map(([idCustomField, v]) => ({ idCustomField, ...v })), checklists: c.checklists ?? [], attachments: c.anexos ?? [] });
    }
    if (metodo === 'GET' && /^\/cards\/\w+\/actions$/.test(rota)) return ok(url.searchParams.get('filter') === 'commentCard' ? (c?.comentarios ?? []).map((x, i) => ({ id: `com${i}`, date: x.date, data: { text: x.text } })) : []);
    const listas = /^\/cards\/(\w+)\/checklists$/.exec(rota);
    if (metodo === 'GET' && listas) return ok(cards[listas[1]]?.checklists ?? []);
    const umItem = /^\/cards\/(\w+)\/checkItem\/(\w+)$/.exec(rota);
    if (metodo === 'PUT' && umItem) {
      const item = cards[umItem[1]].checklists!.flatMap((l) => l.checkItems).find((i) => i.id === umItem[2]);
      if (item) item.name = url.searchParams.get('name') ?? item.name;
      return ok(item ?? {});
    }
    const sai = /^\/checklists\/(\w+)\/checkItems\/(\w+)$/.exec(rota);
    if (metodo === 'DELETE' && sai) {
      for (const l of Object.values(cards).flatMap((c) => c.checklists ?? [])) if (l.id === sai[1]) l.checkItems = l.checkItems.filter((i) => i.id !== sai[2]);
      return ok({});
    }
    return nada;
  };
  const falso = { buscar, pedidos, cards, aoPedir: (_pedido: string): void | Promise<void> => {}, depois: (_pedido: string): void | Promise<void> => {} };
  return falso;
}

let parar: (() => Promise<void>)[] = [];
afterEach(async () => {
  for (const p of parar) await p();
  parar = [];
});

type Linha = { id: string; fields: Record<string, unknown> };
type Evento = { tipo: string; acao: string; depois: string | null };
type Producao = { id: string; claquete: string; praca: string; etapa: string; designers: string[]; artes: string[]; artesQuantidade: number | null; roteiroId: string | null; teableRegistro: string | null; eventos: Evento[] };

async function comServidor({ acoes = [] as Acao[], cards = {} as Record<string, CardFalso>, exibicoes = [] as Linha[], atracoes = [] as Linha[], designers = [] as Linha[], db = abrirBanco(':memory:') as DatabaseSync } = {}) {
  const falso = trelloFalso(acoes, cards);
  const nomes: Record<string, string> = { ARTE_producao: 'arte_producao_pg', designers: 'designers_pg' };
  if (exibicoes.length) nomes.exibicoes = 'exibicoes_pg';
  if (atracoes.length) nomes.atracoes = 'atracoes_pg';
  const teable = teableFalso(nomes, { registros: { ARTE_producao: [], designers, exibicoes, atracoes } });
  const app = criarApp({ db, env: ENV, buscarNoTeable: teable, abrirPg: teable.abrirPg, esperaDoAviso: 0, trello: (e: Record<string, string>) => criarTrello(e, { buscar: falso.buscar, consultar: teable.consultar }) });
  const servidor = createServer(app);
  await new Promise<void>((ok) => servidor.listen(0, ok));
  parar.push(async () => {
    await app.fechar();
    await new Promise<void>((ok) => servidor.close(() => ok()));
  });
  const base = `http://localhost:${(servidor.address() as { port: number }).port}`;
  await app.tabelasProntas;
  await app.pessoasProntas;
  await app.avisoPronto;
  const subida = await app.recuperacaoPronta;
  const avisar = (corpo: unknown) => {
    const texto = JSON.stringify(corpo);
    return fetch(base + ROTA, { method: 'POST', body: texto, headers: { 'content-type': 'application/json', 'x-trello-webhook': createHmac('sha1', SEGREDO).update(texto + CALLBACK).digest('base64') } });
  };
  const chefe = (caminho: string, init: RequestInit = {}) => fetch(base + caminho, { ...init, headers: { 'cf-access-authenticated-user-email': CHEFE, 'content-type': 'application/json', ...init.headers } });
  /** As Produções do card (com os eventos), depois de a fila dos avisos andar. */
  const doCard = async (card: string): Promise<Producao[]> => {
    await app.avisosEmDia();
    await app.avisosEmDia();
    return ((await (await chefe(`/api/producoes?card=${card}`)).json()) as { producoes: Producao[] }).producoes;
  };
  const roteiro = (id: string, meta: Record<string, unknown>) => {
    const agora = new Date().toISOString();
    db
      .prepare("INSERT INTO roteiros (id, dono_email, dono_nome, publico, meta, doc, criado_em, atualizado_em) VALUES (?, ?, 'Chefe', 1, ?, ?, ?, ?)")
      .run(id, CHEFE, JSON.stringify(meta), JSON.stringify({ type: 'doc', content: [] }), agora, agora);
  };
  const enviar = (id: string, artes: string[]) => chefe(`/api/roteiros/${id}/trello`, { method: 'POST', body: JSON.stringify({ artes }) });
  return { app, db, falso, chefe, avisar, doCard, roteiro, enviar, subida };
}

const QUEM: Membro = { id: 'membroBot', fullName: 'Robô do Envio', username: 'robo' };
/** Uma ação do quadro, como o Trello manda no aviso e devolve na leitura das ações. */
const acao = (id: string, type: string, date: string, data: Record<string, unknown>): Acao => ({ id, type, date, idMemberCreator: QUEM.id, memberCreator: QUEM, data: { board: { id: QUADRO, name: 'Quadro de teste' }, ...data } });
const criacao = (id: string, card: string, nome: string, lista: string, date = new Date().toISOString()) => acao(id, 'createCard', date, { card: { id: card, name: nome, idShort: 7, shortLink: 'sLnk0001' }, list: { id: lista, name: lista } });

const doc = (...artes: string[]) => JSON.stringify({ type: 'doc', content: artes.map((texto, i) => ({ type: 'paragraph', content: [{ type: 'text', text: texto, marks: [{ type: 'arte', attrs: { id: `arte-${i}`, subtipo: 'selo', sugerido: false } }] }] })) });
const META = { claquete: 'Show da Noite 28/11 RJ', praca: 'RJ', programa: 'Show da Noite', dataExibicao: '2026-11-28' };
const ajudas = (s: Awaited<ReturnType<typeof comServidor>>) => {
  const mexer = (id: string, ...a: string[]) => s.db.prepare('UPDATE roteiros SET doc = ? WHERE id = ?').run(doc(...a), id);
  const gravar = async (id: string, ...a: string[]) => {
    const { roteiro, ...resto } = (await (await s.chefe(`/api/roteiros/${id}`)).json()) as { roteiro?: Record<string, unknown> };
    const r = await s.chefe(`/api/roteiros/${id}`, { method: 'PUT', body: JSON.stringify({ roteiro: { ...(roteiro ?? resto), doc: JSON.parse(doc(...a)) }, nArtes: a.length }) });
    expect(r.status).toBe(200);
  };
  const pedir = async (id: string, corpo: Record<string, unknown>) => (await s.chefe(`/api/roteiros/${id}/trello`, { method: 'POST', body: JSON.stringify(corpo) })).json();
  const checklist = () => (s.falso.cards.cardEnviado1?.checklists ?? []).flatMap((l) => l.checkItems.map((i) => i.name));
  const cards = () => s.falso.pedidos.filter((p) => p === 'POST /cards').length;
  return { ...s, mexer, gravar, pedir, checklist, cards };
};
const comRoteiro = async (...artes: string[]) => {
  const s = ajudas(await comServidor());
  s.roteiro('rotPrimeiro', META);
  s.mexer('rotPrimeiro', ...artes);
  return s;
};

/** O servidor cai quando o Trello recebe este pedido (na vez dita): outro servidor sobe com o banco e o Trello daquela hora. */
const cairEm = async (s: Awaited<ReturnType<typeof comRoteiro>>, pedido: RegExp, vez: number, mandar: () => Promise<unknown>, quando: 'aoPedir' | 'depois' = 'aoPedir') => {
  const pasta = mkdtempSync(join(tmpdir(), 'promeiro-teste-'));
  parar.push(async () => rmSync(pasta, { recursive: true }));
  let n = 0;
  let soltar = () => {};
  let cards = {};
  const caiu = new Promise<void>((ok) => {
    s.falso[quando] = (p) => {
      if (!pedido.test(p) || ++n !== vez) return;
      s.db.prepare('VACUUM INTO ?').run(join(pasta, 'banco.db'));
      cards = structuredClone(s.falso.cards);
      ok();
      return new Promise<void>((volta) => (soltar = volta));
    };
  });
  const indo = mandar();
  await caiu;
  const depois = await comServidor({ db: abrirBanco(join(pasta, 'banco.db')) as DatabaseSync, cards });
  soltar();
  await indo;
  return ajudas(depois);
};
const aFila = async (s: { chefe: (c: string) => Promise<Response> }, id: string) => ((await (await s.chefe('/api/roteiros')).json()) as { id: string; trello?: Record<string, unknown> }[]).find((r) => r.id === id)?.trello;

describe('o envio cria a Produção na hora (#354)', () => {
  it('#645: o roteiro mexido na espera do desfazer: o card nasce com o que foi enviado, e a mudança desce para ele', async () => {
    const { app, db, chefe, doCard, roteiro, falso } = await comServidor();
    const comArte = (texto: string) => JSON.stringify({ type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: texto, marks: [{ type: 'arte', attrs: { id: 'arte-1', subtipo: 'selo', sugerido: false } }] }] }] });
    const mexer = (texto: string) => db.prepare("UPDATE roteiros SET doc = ? WHERE id = 'rotNaEspera'").run(comArte(texto));
    roteiro('rotNaEspera', { claquete: 'Show da Noite 28/11 RJ', praca: 'RJ', programa: 'Show da Noite', dataExibicao: '2026-11-28' });
    mexer('SELO DE ESTREIA');
    await chefe('/api/roteiros/rotNaEspera/trello', { method: 'POST', body: JSON.stringify({ artes: ['SELO DE ESTREIA'], segurar: true }) });
    mexer('SELO DE REPRISE');
    await app.enviarOSeguradoAgora('rotNaEspera');
    expect(falso.pedidos.filter((p) => p === 'POST /cards')).toHaveLength(1);
    await expect.poll(async () => (await doCard('cardEnviado1'))[0]?.artes, { timeout: 3000 }).toEqual(['SELO DE REPRISE']);
  });

  describe('#645: a mudança do roteiro depois do envio desce para as artes do card', () => {
    it('a versão nova que chega na espera leva as artes dela ao card da anterior', async () => {
      const s = await comRoteiro('SELO UM', 'SELO DOIS');
      await s.pedir('rotPrimeiro', { artes: ['SELO UM', 'SELO DOIS'], segurar: true });
      s.roteiro('rotSegunda', { ...META, versao: 2 });
      s.mexer('rotSegunda', 'SELO UM NOVO', 'SELO DOIS', 'SELO TRES');
      expect(await s.pedir('rotSegunda', { herdarDe: 'rotPrimeiro' })).toEqual({ herdado: true });
      await s.pedir('rotSegunda', { artes: ['SELO UM NOVO', 'SELO DOIS', 'SELO TRES'], segurar: true });
      await s.app.enviarOSeguradoAgora('rotSegunda');
      expect(s.cards()).toBe(1);
      expect(s.checklist()).toEqual(['SELO UM NOVO', 'SELO DOIS', 'SELO TRES']);
      expect((await s.doCard('cardEnviado1'))[0].artes).toEqual(['SELO UM NOVO', 'SELO DOIS', 'SELO TRES']);
    });

    it('a edição logo depois de um envio comum', async () => {
      const s = await comRoteiro('SELO UM', 'SELO DOIS');
      await s.enviar('rotPrimeiro', ['SELO UM', 'SELO DOIS']);
      await s.gravar('rotPrimeiro', 'SELO UM NOVO', 'SELO DOIS', 'SELO TRES');
      await expect.poll(s.checklist, { timeout: 5000 }).toEqual(['SELO UM NOVO', 'SELO DOIS', 'SELO TRES']);
    });

    it('a edição com o envio ainda no Trello', async () => {
      const s = await comRoteiro('SELO UM', 'SELO DOIS');
      let mexeu: Promise<void> | undefined;
      s.falso.aoPedir = (pedido) => {
        if (pedido === 'POST /checklists') mexeu ??= s.gravar('rotPrimeiro', 'SELO UM NOVO', 'SELO DOIS', 'SELO TRES');
      };
      await s.enviar('rotPrimeiro', ['SELO UM', 'SELO DOIS']);
      await mexeu;
      await expect.poll(s.checklist, { timeout: 5000 }).toEqual(['SELO UM NOVO', 'SELO DOIS', 'SELO TRES']);
    });

    it('o que o design mudou no checklist fica: o renomeado, o apagado e o incluído', async () => {
      const s = await comRoteiro('SELO UM', 'SELO DOIS', 'SELO QUATRO');
      await s.enviar('rotPrimeiro', ['SELO UM', 'SELO DOIS', 'SELO QUATRO']);
      const [{ id }] = await s.doCard('cardEnviado1');
      await s.chefe(`/api/producoes/aberta?producao=${id}`);
      const lista = s.falso.cards.cardEnviado1.checklists![0];
      lista.checkItems[1].name = 'SELO DOIS DO DESIGN';
      lista.checkItems.splice(2, 1);
      lista.checkItems.push({ id: 'iDoDesign', name: 'VINHETA', state: 'incomplete' });
      await s.avisar({ action: acao('acaoDoDesign', 'createCheckItem', new Date().toISOString(), { card: { id: 'cardEnviado1' }, checklist: { id: lista.id }, checkItem: { id: 'iDoDesign', name: 'VINHETA', state: 'incomplete' } }) });
      await expect.poll(async () => (await s.doCard('cardEnviado1'))[0].artes, { timeout: 5000 }).toEqual(['SELO UM', 'SELO DOIS DO DESIGN', 'VINHETA']);
      await s.gravar('rotPrimeiro', 'SELO UM', 'SELO DOIS', 'SELO QUATRO', 'SELO TRES');
      await expect.poll(s.checklist, { timeout: 5000 }).toEqual(['SELO UM', 'SELO DOIS DO DESIGN', 'VINHETA', 'SELO TRES']);
    });
  });

  describe('#645: o envio que para no meio', () => {
    const [UM, DOIS, TRES] = ['SELO UM', 'SELO DOIS', 'SELO TRES'];

    it('a queda com o checklist pela metade: a Fila avisa, e enviar de novo completa o mesmo card', async () => {
      const s = await comRoteiro(UM, DOIS, TRES);
      const d = await cairEm(s, /POST .*checkItems$/, 2, () => s.enviar('rotPrimeiro', [UM, DOIS, TRES]));
      expect(d.checklist()).toEqual([UM]);
      expect(await aFila(d, 'rotPrimeiro')).toMatchObject({ estado: 'herdado', card: 'cardEnviado1', incompleto: true });
      expect(await d.pedir('rotPrimeiro', { artes: [UM, DOIS, TRES] })).toMatchObject({ estado: 'enviado' });
      expect(d.cards()).toBe(0);
      expect(d.checklist()).toEqual([UM, DOIS, TRES]);
      expect(await d.doCard('cardEnviado1')).toMatchObject([{ artes: [UM, DOIS, TRES], roteiroId: 'rotPrimeiro' }]);
      expect(await aFila(d, 'rotPrimeiro')).toMatchObject({ estado: 'enviado' });
      expect((await aFila(d, 'rotPrimeiro'))?.incompleto).toBeUndefined();
      expect((await d.enviar('rotPrimeiro', [UM])).status).toBe(409);
    });

    it('completar leva a mudança do roteiro e guarda a do design', async () => {
      const s = await comRoteiro(UM, DOIS, TRES);
      const d = await cairEm(s, /POST .*checkItems$/, 3, () => s.enviar('rotPrimeiro', [UM, DOIS, TRES]));
      const [p] = await d.doCard('cardEnviado1');
      await d.chefe(`/api/producoes/aberta?producao=${p.id}`);
      d.falso.cards.cardEnviado1.checklists![0].checkItems[1].name = 'SELO DOIS DO DESIGN';
      await d.gravar('rotPrimeiro', 'SELO UM NOVO', DOIS, TRES);
      await d.pedir('rotPrimeiro', { artes: ['SELO UM NOVO', DOIS, TRES] });
      expect(d.checklist()).toEqual(['SELO UM NOVO', 'SELO DOIS DO DESIGN', TRES]);
    });

    it('a versão nova do que parou no meio completa o card dela', async () => {
      const s = await comRoteiro(UM, DOIS);
      const d = await cairEm(s, /POST .*checkItems$/, 2, () => s.enviar('rotPrimeiro', [UM, DOIS]));
      d.roteiro('rotSegunda', META);
      d.mexer('rotSegunda', 'SELO UM NOVO', DOIS, TRES);
      await d.pedir('rotSegunda', { herdarDe: 'rotPrimeiro' });
      expect(await aFila(d, 'rotSegunda')).toMatchObject({ incompleto: true });
      await d.pedir('rotSegunda', { artes: ['SELO UM NOVO', DOIS, TRES] });
      expect(d.cards()).toBe(0);
      expect(d.checklist().sort()).toEqual([DOIS, TRES, 'SELO UM NOVO']);
    });

    it('a queda no reenvio ao card que já existia: a Fila avisa, e enviar de novo leva o que faltou', async () => {
      const s = await comRoteiro(UM, DOIS);
      await s.enviar('rotPrimeiro', [UM, DOIS]);
      s.roteiro('rotSegunda', META);
      s.mexer('rotSegunda', 'SELO UM NOVO', DOIS, TRES);
      await s.pedir('rotSegunda', { herdarDe: 'rotPrimeiro' });
      const d = await cairEm(s, /PUT .*checkItem/, 1, () => s.enviar('rotSegunda', ['SELO UM NOVO', DOIS, TRES]));
      expect(d.checklist()).toEqual([UM, DOIS]);
      expect(await aFila(d, 'rotSegunda')).toMatchObject({ estado: 'herdado', incompleto: true });
      expect((await d.enviar('rotSegunda', ['SELO UM NOVO', DOIS, TRES])).status).toBe(200);
      expect(d.cards()).toBe(0);
      expect(d.checklist()).toEqual(['SELO UM NOVO', DOIS, TRES]);
    });

    it('completar preenche só o campo vazio do card: o que o design mudou fica', async () => {
      const s = await comRoteiro(UM);
      const d = await cairEm(s, /POST .*attachments$/, 1, () => s.enviar('rotPrimeiro', [UM]));
      const card = d.falso.cards.cardEnviado1;
      card.campos = { cx: { idValue: 'opAlta' } };
      await d.pedir('rotPrimeiro', { artes: [UM] });
      expect(card.campos).toEqual({ cx: { idValue: 'opAlta' } });
      expect(card.anexos).toHaveLength(1);

      const outro = await comRoteiro(UM);
      const e = await cairEm(outro, /PUT .*customField/, 1, () => outro.enviar('rotPrimeiro', [UM]));
      await e.pedir('rotPrimeiro', { artes: [UM] });
      expect(e.falso.cards.cardEnviado1.campos).toEqual({ cx: { idValue: 'opBaixa' } });
    });

    it('completar usa a lista vazia que já existe, e uma só para todos os itens', async () => {
      const s = await comRoteiro(UM, DOIS);
      const vazia = await cairEm(s, /POST .*checkItems$/, 1, () => s.enviar('rotPrimeiro', [UM, DOIS]));
      await vazia.pedir('rotPrimeiro', { artes: [UM, DOIS] });
      expect(vazia.falso.cards.cardEnviado1.checklists).toHaveLength(1);
      expect(vazia.checklist()).toEqual([UM, DOIS]);
      const outro = await comRoteiro(UM, DOIS);
      const sem = await cairEm(outro, /POST \/checklists$/, 1, () => outro.enviar('rotPrimeiro', [UM, DOIS]));
      await sem.pedir('rotPrimeiro', { artes: [UM, DOIS] });
      expect(sem.falso.cards.cardEnviado1.checklists).toHaveLength(1);
      expect(sem.checklist()).toEqual([UM, DOIS]);
    });

    /** O reenvio ao card que já existia, que para no meio. */
    const reenvioQueCai = async (pedido: RegExp, quando: 'aoPedir' | 'depois') => {
      const s = await comRoteiro(UM, DOIS);
      await s.enviar('rotPrimeiro', [UM, DOIS]);
      s.roteiro('rotSegunda', META);
      s.mexer('rotSegunda', 'SELO UM NOVO', DOIS, TRES);
      await s.pedir('rotSegunda', { herdarDe: 'rotPrimeiro' });
      return cairEm(s, pedido, 1, () => s.enviar('rotSegunda', ['SELO UM NOVO', DOIS, TRES]), quando);
    };
    const completarOReenvio = (d: { pedir: (id: string, c: Record<string, unknown>) => Promise<unknown> }) => d.pedir('rotSegunda', { artes: ['SELO UM NOVO', DOIS, TRES] });

    it.each([
      ['antes de o PDF chegar', /POST .*attachments$/, 'aoPedir'],
      ['depois de o PDF chegar', /POST .*attachments$/, 'depois'],
      ['antes de o comentário chegar', /POST .*comments$/, 'aoPedir'],
      ['depois de o comentário chegar', /POST .*comments$/, 'depois'],
    ] as const)('o reenvio que para %s não repete nada ao completar', async (_, pedido, quando) => {
      const d = await reenvioQueCai(pedido, quando);
      expect(await completarOReenvio(d)).toEqual({ estado: 'enviado', url: expect.any(String), avisos: [] });
      const card = d.falso.cards.cardEnviado1;
      expect(card.anexos).toHaveLength(2);
      expect(card.comentarios).toHaveLength(1);
      expect(d.checklist()).toEqual(['SELO UM NOVO', DOIS, TRES]);
    });

    it('o card apagado antes de completar o reenvio: a tela diz, e o aviso sai da Fila', async () => {
      const d = await reenvioQueCai(/POST .*attachments$/, 'aoPedir');
      delete d.falso.cards.cardEnviado1;
      expect(await completarOReenvio(d)).toMatchObject({ estado: 'enviado', avisos: ['o card foi apagado no Trello, e a versão nova ficou só no PROMeiro'], semOCard: true });
      expect(d.cards()).toBe(0);
      expect(await aFila(d, 'rotSegunda')).toMatchObject({ estado: 'enviado' });
      expect((await aFila(d, 'rotSegunda'))?.incompleto).toBeUndefined();
      expect(await d.doCard('cardEnviado1')).toMatchObject([{ artes: ['SELO UM NOVO', DOIS, TRES] }]);
    });

    it('o card arquivado antes de completar o reenvio recebe a versão, e a tela diz', async () => {
      const d = await reenvioQueCai(/POST .*attachments$/, 'aoPedir');
      d.falso.cards.cardEnviado1.closed = true;
      expect(await completarOReenvio(d)).toMatchObject({ estado: 'enviado', avisos: ['o card está arquivado no Trello'] });
      expect(d.falso.cards.cardEnviado1.anexos).toHaveLength(2);
      expect((await aFila(d, 'rotSegunda'))?.incompleto).toBeUndefined();
    });

    it('o card que saiu do Trello antes de completar dá lugar a um novo', async () => {
      const s = await comRoteiro(UM);
      const d = await cairEm(s, /POST .*checkItems$/, 1, () => s.enviar('rotPrimeiro', [UM]));
      delete d.falso.cards.cardEnviado1;
      expect(await d.pedir('rotPrimeiro', { artes: [UM] })).toMatchObject({ estado: 'enviado', avisos: expect.arrayContaining(['o card que tinha nascido foi apagado no Trello, e outro nasceu no lugar']) });
      expect(Object.values(d.falso.cards).map((c) => c.checklists?.[0].checkItems.map((i) => i.name))).toEqual([[UM]]);
    });

    it('a queda no meio do Aprovar: noutro dia, o Enviar completa o card que nasceu, e nenhum outro nasce', async () => {
      const s = await comRoteiro(UM);
      const id = 'escritoUm';
      expect((await s.chefe('/api/roteiros-escritos', { method: 'POST', body: JSON.stringify({ id, titulo: 'Show da Noite 28/11' }) })).status).toBe(201);
      s.db.prepare('UPDATE roteiros SET meta = ?, doc = ? WHERE id = ?').run(JSON.stringify({ ...META, titulo: 'Show da Noite 28/11' }), doc(UM, DOIS), id);
      const passo = (acao: string) => s.chefe(`/api/roteiros-escritos/${id}/aprovacao`, { method: 'POST', body: JSON.stringify({ acao }) });
      expect((await passo('mandar')).status).toBe(200);
      const d = await cairEm(s, /POST .*checkItems$/, 2, () => passo('aprovar'));
      d.db.prepare("UPDATE producoes SET entrada_em = '2026-01-01T12:00:00.000Z'").run();
      const { id: copia } = d.db.prepare('SELECT id FROM roteiros WHERE escrito_de = ?').get(id) as { id: string };
      expect(await aFila(d, copia)).toMatchObject({ estado: 'herdado', card: 'cardEnviado1', incompleto: true });
      expect(await d.pedir(copia, { artes: [UM, DOIS] })).toMatchObject({ estado: 'enviado' });
      expect(d.cards()).toBe(0);
      expect(d.checklist()).toEqual([UM, DOIS]);
      expect(await d.doCard('cardEnviado1')).toHaveLength(1);
    });

    it('o desligar espera o Aprovar, que ninguém atropela', async () => {
      const s = await comRoteiro(UM);
      const id = 'escritoUm';
      await s.chefe('/api/roteiros-escritos', { method: 'POST', body: JSON.stringify({ id, titulo: 'Show da Noite 28/11' }) });
      s.db.prepare('UPDATE roteiros SET meta = ?, doc = ? WHERE id = ?').run(JSON.stringify({ ...META, titulo: 'Show da Noite 28/11' }), doc(UM), id);
      const passo = (acao: string) => s.chefe(`/api/roteiros-escritos/${id}/aprovacao`, { method: 'POST', body: JSON.stringify({ acao }) });
      await passo('mandar');
      let soltar = () => {};
      const noTrello = new Promise<void>((ok) => {
        s.falso.aoPedir = (p) => {
          if (!/POST .*checkItems$/.test(p)) return;
          ok();
          return new Promise<void>((volta) => (soltar = volta));
        };
      });
      const aprovando = passo('aprovar');
      await noTrello;
      const { id: copia } = s.db.prepare('SELECT id FROM roteiros WHERE escrito_de = ?').get(id) as { id: string };
      expect((await s.enviar(copia, [UM])).status).toBe(409);
      setTimeout(() => soltar(), 100);
      await s.app.fechar();
      expect(s.db.prepare('SELECT estado, card_id FROM envios WHERE roteiro_id = ?').get(copia)).toMatchObject({ estado: 'herdado', card_id: 'cardEnviado1' });
      await aprovando;
    });

    it('o banco trancado quando o Trello termina: ninguém manda de novo, e o desfecho é gravado depois', async () => {
      const pasta = mkdtempSync(join(tmpdir(), 'promeiro-teste-'));
      const arquivo = join(pasta, 'banco.db');
      const s = ajudas(await comServidor({ db: abrirBanco(arquivo) as DatabaseSync }));
      parar.push(async () => rmSync(pasta, { recursive: true }));
      s.roteiro('rotPrimeiro', META);
      s.mexer('rotPrimeiro', UM);
      const outro = new DatabaseSync(arquivo);
      s.falso.aoPedir = (p) => void (/POST .*attachments$/.test(p) && outro.exec('BEGIN IMMEDIATE'));
      const indo = s.enviar('rotPrimeiro', [UM]);
      await expect.poll(() => s.falso.pedidos.some((p) => /POST .*attachments$/.test(p))).toBe(true);
      await new Promise((ok) => setTimeout(ok, 1200));
      expect((await s.enviar('rotPrimeiro', [UM])).status).toBe(409);
      outro.exec('COMMIT');
      expect(await (await indo).json()).toMatchObject({ estado: 'enviado' });
      expect(s.cards()).toBe(1);
      expect(await aFila(s, 'rotPrimeiro')).toMatchObject({ estado: 'enviado', card: 'cardEnviado1' });
      outro.close();
    });

    it('"enviando" sem envio em curso não prende: pede para conferir, e o seguinte vai', async () => {
      const s = await comRoteiro(UM);
      s.db.prepare("INSERT INTO envios (roteiro_id, estado, em, por_email, por_nome) VALUES ('rotPrimeiro', 'enviando', '2026-11-20T12:00:00.000Z', ?, 'Chefe')").run(CHEFE);
      expect(await s.pedir('rotPrimeiro', { artes: [UM] })).toMatchObject({ erro: expect.stringMatching(/confira no Trello/) });
      expect(await s.pedir('rotPrimeiro', { artes: [UM] })).toMatchObject({ estado: 'enviado' });
      expect(s.cards()).toBe(1);
    });
  });

  it('#645: o card que nasceu fica anotado no envio na hora, antes de o resto terminar', async () => {
    const { db, roteiro, enviar, falso } = await comServidor();
    roteiro('rotNoMeio', { claquete: 'Show da Noite 28/11 RJ', praca: 'RJ', programa: 'Show da Noite', dataExibicao: '2026-11-28' });
    let noMeio: unknown;
    falso.aoPedir = (pedido) => {
      if (pedido === 'POST /checklists') noMeio = db.prepare("SELECT estado, card_id FROM envios WHERE roteiro_id = 'rotNoMeio'").get();
    };
    await enviar('rotNoMeio', ['SELO']);
    expect(noMeio).toMatchObject({ estado: 'enviando', card_id: 'cardEnviado1' });
  });

  it('com o aviso fora durante o envio, a Produção existe logo depois, com as artes, a praça e o Roteiro; o aviso que chega depois só confirma', async () => {
    const { doCard, roteiro, enviar, avisar, app } = await comServidor();
    roteiro('rotDoRio1', { claquete: 'Show da Noite 28/11 RJ', praca: 'RJ', programa: 'Show da Noite', dataExibicao: '2026-11-28' });
    const r = await enviar('rotDoRio1', ['GC SHOW', 'LETTERING DO SHOW']);
    expect(r.status, await r.clone().text()).toBe(200);
    // nenhum aviso chegou: a Produção já está lá
    const [p, ...outras] = await doCard('cardEnviado1');
    expect(outras).toEqual([]);
    expect(p).toMatchObject({ claquete: 'Show da Noite 28/11 RJ', praca: 'RJ', etapa: 'entrada', artes: ['GC SHOW', 'LETTERING DO SHOW'], artesQuantidade: 2, roteiroId: 'rotDoRio1', teableRegistro: null });
    expect(p.eventos.map((e) => [e.tipo, e.depois])).toEqual([['criada', 'entrada']]);
    // o aviso do card chega depois: confirma, sem outra Produção e sem outro "criada"
    expect((await avisar({ action: criacao('acaoCriou', 'cardEnviado1', 'Show da Noite 28/11 RJ', 'lEntradaRJ'), model: { id: QUADRO } })).status).toBe(200);
    const depois = await doCard('cardEnviado1');
    expect(depois).toHaveLength(1);
    expect(depois[0]).toMatchObject({ id: p.id, praca: 'RJ', artes: ['GC SHOW', 'LETTERING DO SHOW'] });
    expect(depois[0].eventos.filter((e) => e.tipo === 'criada')).toHaveLength(1);
    // e a recuperação, lendo a mesma criação do quadro, também não duplica
    await app.recuperarOQueFaltou();
    expect(await doCard('cardEnviado1')).toHaveLength(1);
  });

  it('o aviso chega antes de o envio terminar: a Produção do aviso fica, e o envio não faz outra', async () => {
    const cards: Record<string, CardFalso> = {};
    const { doCard, roteiro, enviar, avisar } = await comServidor({ cards });
    roteiro('rotDeSP01', { claquete: 'Jornal 29/11 SP', praca: 'SP', programa: 'Jornal', dataExibicao: '2026-11-29' });
    cards.cardEnviado1 = { name: 'Jornal 29/11 SP', idList: 'lEntradaSP', checklists: [] };
    await avisar({ action: criacao('acaoAntes', 'cardEnviado1', 'Jornal 29/11 SP', 'lEntradaSP'), model: { id: QUADRO } });
    expect(await doCard('cardEnviado1')).toHaveLength(1);
    delete cards.cardEnviado1;
    expect((await enviar('rotDeSP01', ['VINHETA'])).status).toBe(200);
    const ps = await doCard('cardEnviado1');
    expect(ps).toHaveLength(1);
    expect(ps[0]).toMatchObject({ artes: ['VINHETA'], roteiroId: 'rotDeSP01' });
    expect(ps[0].eventos.filter((e) => e.tipo === 'criada').map((e) => e.acao)).toEqual(['acaoAntes']);
  });

  it('os designers do envio (os membros do card do filme) entram na Produção na hora, sem esperar o Teable', async () => {
    const MEMBRO: Membro = { id: 'membroDesigner', fullName: 'Designer do Filme', username: 'designerfilme' };
    const cards: Record<string, CardFalso> = { cardDoFilme: { name: 'SESSÃO DE SÁBADO 26/12 - SHREK', idList: 'lFilmes', members: [MEMBRO] } };
    const exibicoes = [{ id: 'exb1', fields: { sessao: { id: 'recSabado', title: 'Sessão de Sábado' }, data_de_exibicao: '2026-12-26T22:30:00.000Z', filme: [{ id: 'recShrek01', title: 'SHREK (2001)' }], exibicao: 'SESSÃO DE SÁBADO - SHREK (2001)', card_ID: 'cardDoFilme', labels: [] } }];
    const atracoes = [{ id: 'recAtrSabado', fields: { atracao: 'Sessão de Sábado', pattern: [{ id: 'k1', title: 'SESSAO DE SABADO' }] } }];
    const { doCard, roteiro, enviar } = await comServidor({ cards, exibicoes, atracoes });
    roteiro('rotSessao', { claquete: 'SESSÃO DE SÁBADO 26/12 SP', praca: 'SP', programa: 'Sessão de Sábado', dataExibicao: '2026-12-26' });
    expect((await enviar('rotSessao', ['GC FILME'])).status).toBe(200);
    const [p] = await doCard('cardEnviado1');
    expect(p).toMatchObject({ etapa: 'produzindo', designers: ['Designer do Filme'], artes: ['GC FILME'] });
  });
});

describe('a recuperação cria a Produção do card que faltou (#354)', () => {
  const ha = (min: number) => new Date(Date.now() - min * 60_000).toISOString();

  it('o card criado numa lista de entrada com o webhook fora vira Produção; o card de fora das entradas, não', async () => {
    const acoes = [
      criacao('criouSP', 'cardEntradaSP', 'Novela das Nove 21/11 SP', 'lEntradaSP', ha(60)),
      acao('pegou', 'addMemberToCard', ha(50), { card: { id: 'cardEntradaSP' }, idMember: 'membroX', member: { id: 'membroX', name: 'Fulano' } }),
      criacao('criouReserva', 'cardReserva', 'Avulso 22/11', 'lReserva', ha(45)),
      // criado numa lista de produção (nem entrada, nem saída): fica como antes
      criacao('criouNoMeio', 'cardNoMeio', 'Card Solto 21/11 SP', 'lProduzindo', ha(40)),
      acao('mexeuNoMeio', 'addMemberToCard', ha(30), { card: { id: 'cardNoMeio' }, idMember: 'membroX', member: { id: 'membroX', name: 'Fulano' } }),
      // o separador (DIA N) não é Produção, nem na entrada
      criacao('criouDia', 'cardDia', 'DIA 21', 'lEntradaSP', ha(35)),
    ];
    const { doCard, subida } = await comServidor({ acoes });
    expect(subida).toMatchObject({ lidas: acoes.length });
    const [p] = await doCard('cardEntradaSP');
    expect(p).toMatchObject({ claquete: 'Novela das Nove 21/11 SP', praca: 'SP', etapa: 'produzindo', designers: ['Fulano'], teableRegistro: null });
    expect(p.eventos.map((e) => e.acao)).toEqual(['criouSP', 'pegou', 'pegou:etapa']);
    expect(await doCard('cardReserva')).toHaveLength(1);
    expect(await doCard('cardNoMeio')).toEqual([]);
    expect(await doCard('cardDia')).toEqual([]);
  });

  it('o card do PROMeiro (o envio conhecido) vira Produção mesmo fora das entradas', async () => {
    const acoes = [criacao('criouMovido', 'cardDoEnvio', 'Jornal 23/11 SP', 'lProduzindo', ha(20)), criacao('criouOutro', 'cardDeOutro', 'Outro 23/11 SP', 'lProduzindo', ha(19))];
    // o envio guardado aponta para o card (o envio terminou antes da criação da Produção, numa versão antiga)
    const db = abrirBanco(':memory:');
    const agora = new Date().toISOString();
    db.prepare("INSERT INTO roteiros (id, dono_email, dono_nome, publico, meta, doc, criado_em, atualizado_em) VALUES ('rotVelho', ?, 'Chefe', 1, ?, '{}', ?, ?)").run(CHEFE, JSON.stringify({ claquete: 'Jornal 23/11 SP', dataExibicao: '2026-11-23' }), agora, agora);
    db.prepare("INSERT INTO envios (roteiro_id, estado, card_id, url, em, por_email, por_nome) VALUES ('rotVelho', 'enviado', 'cardDoEnvio', 'https://trello.com/c/x', ?, ?, 'Chefe')").run(agora, CHEFE);
    const servidor = await comServidor({ db, acoes });
    const [p] = await servidor.doCard('cardDoEnvio');
    expect(p).toMatchObject({ claquete: 'Jornal 23/11 SP', roteiroId: 'rotVelho', etapa: 'produzindo' });
    expect(await servidor.doCard('cardDeOutro')).toEqual([]);
  });

  it('os cards de filme e de VT seguem as regras do aviso: criados na lista dos filmes ou na do VT, viram Produção', async () => {
    const acoes = [criacao('criouVT', 'cardVT', 'VT Show da Noite 24/11 SP', 'lEntradaVT', ha(30)), criacao('criouFilme', 'cardFilme', 'SESSÃO 24/11 - SHREK', 'lFilmes', ha(25))];
    const { doCard } = await comServidor({ acoes });
    expect(await doCard('cardVT')).toMatchObject([{ claquete: 'VT Show da Noite 24/11 SP', etapa: 'entrada' }]);
    expect(await doCard('cardFilme')).toMatchObject([{ claquete: 'SESSÃO 24/11 - SHREK', etapa: 'entrada' }]);
  });
});
