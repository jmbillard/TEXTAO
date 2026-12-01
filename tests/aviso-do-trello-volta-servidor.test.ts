// @vitest-environment node
import { createHmac } from 'node:crypto';
import { createServer } from 'node:http';
import { afterEach, describe, expect, it } from 'vitest';
// @ts-expect-error módulo JS sem tipos
import { abrirBanco, criarApp } from '../servidor/app.mjs';
// @ts-expect-error módulo JS sem tipos
import { criarTrello } from '../servidor/trello.mjs';
// @ts-expect-error módulo JS sem tipos
import { criarCadastros } from '../servidor/cadastros.mjs';
// @ts-expect-error módulo JS sem tipos
import { TEABLE_FALSO, teableFalso } from './fixtures/teable-falso.mjs';
import { darPapel } from './fixtures/papeis';

/* #325: a volta inteira com o aviso do Trello ligado (#322, #324). Cada ação do PROMeiro que escreve no Trello vai ao
   Trello de mentira, que guarda o card como o Trello guardaria e devolve, para cada escrita, a ação que o webhook
   mandaria (o `action`, com a hora em que o Trello fez, o membro do token como quem fez, assinado com o segredo). O
   teste devolve o eco pela rota do aviso e confere: nenhuma escrita nova no Trello (sem loop), nenhum evento novo na
   linha do tempo (sem duplicar) e a Produção como estava. Mais o desfazer rápido com o eco chegando depois e uma
   automação de fora mexendo no mesmo card junto com o eco. Trello e Teable de mentira: ids, nomes e segredos inventados. */

const CHEFE = 'chefe@empresa.com';
const SEGREDO = 'segredo-de-mentira';
const PROMEIRO = 'https://promeiro.exemplo.com';
const ROTA = '/api/trello/aviso';
const CALLBACK = `${PROMEIRO}${ROTA}`;
const QUADRO = 'quadroFalso';
const DIA = 86_400_000;
const ha = (n: number) => new Date(Date.now() - n * DIA).toISOString();
const card = (n: number) => `c0ffee${String(n).padStart(18, '0')}`;
const registro = (id: string, fields: Record<string, unknown>) => ({ id, fields });
const NOMES = { ARTE_producao: 'arte_producao_pg', exibicoes: 'exibicoes_pg', designers: 'designers_pg', atracoes: 'atracoes_pg' };
const ENV = {
  TRELLO_AVISO: '1',
  CADASTRO_ADMINS: CHEFE,
  ...TEABLE_FALSO,
  TEABLE_PG_URL: 'postgres://falso',
  TEABLE_PG_ESQUEMA: 'bseFalso',
  TEABLE_ARTE_PRODUCAO: 'tblFalso_bseFalso_ARTE_producao',
  TRELLO_KEY: 'chave-falsa',
  TRELLO_TOKEN: 'token-falso',
  TRELLO_QUADRO: QUADRO,
  TRELLO_LISTA_SP: 'entradaSP',
  TRELLO_SAIDA_SP: 'saidaSP',
  TRELLO_LISTA_ENTREGUES: 'entregues',
  TRELLO_PRACAS: 'SP=opSP,RJ=opRJ',
  TRELLO_CAMPO_PRACA: 'campoPraca',
  TRELLO_CAMPO_PRIORIDADE: 'campoPrioridade',
  TRELLO_PRIORIDADE_ALTA: 'opAlta',
  TRELLO_PRIORIDADE_MEDIA: 'opMedia',
  TRELLO_CAMPO_COMPLEXIDADE: 'campoComplexidade',
  TRELLO_COMPLEXIDADE_OPCOES: 'opBaixa,opMediaC,opAltaC',
  TRELLO_SEGREDO: SEGREDO,
  PROMEIRO_URL: `${PROMEIRO}/`,
};

/** O membro do Trello do token do PROMeiro: quem o Trello diz que fez cada escrita do PROMeiro. */
const DO_TOKEN = { id: 'membroDoPROMeiro', fullName: 'PROMeiro', username: 'promeiro' };
const MEMBROS: Record<string, { id: string; fullName: string; username: string }> = {
  membroAna: { id: 'membroAna', fullName: 'Ana Souza', username: 'anasouza' },
  membroCaio: { id: 'membroCaio', fullName: 'Caio Prates', username: 'caioprates' },
};
const ETIQUETAS_DO_QUADRO = [
  { id: 'lbIgnorar', name: 'IGNORAR', color: 'black' },
  { id: 'lbMaterial', name: 'AGUARDANDO MATERIAL', color: 'yellow' },
  { id: 'lbAprovacao', name: 'EM APROVAÇÃO', color: 'purple' },
  { id: 'lbAlteracao', name: 'ALTERAÇÃO', color: 'orange' },
];
const LISTAS: Record<string, string> = { entradaSP: 'SP ENTRADA', saidaSP: 'SP SAÍDA', entregues: 'ENTREGUES' };

type Item = { id: string; name: string; state: 'complete' | 'incomplete' };
type CardNoTrello = {
  id: string;
  name: string;
  idShort: number;
  idList: string;
  closed: boolean;
  due: string | null;
  idMembers: string[];
  idLabels: string[];
  checklists: { id: string; name: string; checkItems: Item[] }[];
  attachments: { id: string; name: string; url: string }[];
  campos: Record<string, string>;
};
type Acao = { id: string; type: string; date: string; idMemberCreator: string; memberCreator: typeof DO_TOKEN; data: Record<string, unknown> };

/**
 * O Trello de mentira, com estado: os cards (a lista, o due, os membros, as etiquetas, o checklist, os anexos, os campos),
 * cada pedido anotado e, para cada escrita, a ação que o Trello mandaria no webhook (os `ecos`), com a hora em que fez.
 */
function trelloFalso() {
  const pedidos: { metodo: string; caminho: string }[] = [];
  const ecos: Acao[] = [];
  const cards = new Map<string, CardNoTrello>();
  let n = 0;
  let acoes = 0;
  const novoCard = (id: string, name: string, idList: string, itens: string[], extra: Partial<CardNoTrello> = {}) => {
    const c: CardNoTrello = { id, name, idShort: ++n, idList, closed: false, due: null, idMembers: [], idLabels: [], checklists: [], attachments: [], campos: {}, ...extra };
    if (itens.length) c.checklists.push({ id: `lista${id}`, name: 'ARTES PRODUZIDAS', checkItems: itens.map((name) => ({ id: `item${++n}`, name, state: 'incomplete' })) });
    cards.set(id, c);
    return c;
  };
  const noCard = (c: CardNoTrello) => ({ id: c.id, name: c.name, idShort: c.idShort, shortLink: `s${c.id.slice(-7)}` });
  /** A ação do webhook, como o Trello monta: a hora de agora (a do Trello), o membro do token, o quadro e o card. */
  const eco = (type: string, c: CardNoTrello, data: Record<string, unknown>) =>
    ecos.push({ id: `eco${String(++acoes).padStart(20, '0')}`, type, date: new Date().toISOString(), idMemberCreator: DO_TOKEN.id, memberCreator: DO_TOKEN, data: { board: { id: QUADRO, name: 'Quadro de teste' }, card: noCard(c), list: { id: c.idList, name: LISTAS[c.idList] ?? '' }, ...data } });
  const ok = (dados: unknown) => Response.json(dados);
  const nada = () => new Response('The requested resource was not found.', { status: 404 });
  const lido = (c: CardNoTrello) => ({
    id: c.id,
    name: c.name,
    idBoard: QUADRO,
    idList: c.idList,
    closed: c.closed,
    due: c.due,
    idMembers: c.idMembers,
    members: c.idMembers.map((m) => MEMBROS[m] ?? { id: m, fullName: m, username: m }),
    labels: ETIQUETAS_DO_QUADRO.filter((e) => c.idLabels.includes(e.id)),
    checklists: c.checklists,
    attachments: c.attachments,
    customFieldItems: Object.entries(c.campos).map(([idCustomField, idValue]) => ({ idCustomField, idValue })),
  });

  const buscar = async (endereco: string, init: RequestInit = {}) => {
    const url = new URL(endereco);
    const metodo = init.method ?? 'GET';
    const caminho = url.pathname.replace(/^\/1/, '');
    const q = url.searchParams;
    let corpo: Record<string, unknown> = {};
    try {
      corpo = typeof init.body === 'string' ? JSON.parse(init.body) : {};
    } catch {
      corpo = {};
    }
    pedidos.push({ metodo, caminho });
    if (caminho === '/tokens/token-falso/webhooks' && metodo === 'GET') return ok([]);
    if (caminho === '/webhooks' && metodo === 'POST') return ok({ id: 'webhook1', active: true, ...corpo });
    if (caminho === `/boards/${QUADRO}/labels`) return ok(ETIQUETAS_DO_QUADRO);
    if (caminho.startsWith(`/boards/${QUADRO}/`)) return ok([]);

    // o card novo (o pedido avulso): o Trello cria com a lista, o nome, as etiquetas e o due, numa ação só
    if (caminho === '/cards' && metodo === 'POST') {
      const c = novoCard(`cafe${String(cards.size + 1).padStart(20, '0')}`, String(corpo.name ?? ''), String(corpo.idList ?? ''), [], {
        due: corpo.due ? String(corpo.due) : null,
        idLabels: String(corpo.idLabels ?? '').split(',').filter(Boolean),
      });
      eco('createCard', c, {});
      return ok({ id: c.id, shortUrl: `https://trello.com/c/${noCard(c).shortLink}` });
    }
    if (caminho === '/checklists' && metodo === 'POST') {
      const c = cards.get(q.get('idCard') ?? '');
      if (!c) return nada();
      const l = { id: `lista${c.id}`, name: q.get('name') ?? '', checkItems: [] as Item[] };
      c.checklists.push(l);
      eco('addChecklistToCard', c, { checklist: { id: l.id, name: l.name } });
      return ok({ id: l.id });
    }
    const noChecklist = /^\/checklists\/([^/]+)\/checkItems(?:\/([^/]+))?$/.exec(caminho);
    if (noChecklist) {
      const c = [...cards.values()].find((x) => x.checklists.some((l) => l.id === noChecklist[1]));
      const l = c?.checklists.find((x) => x.id === noChecklist[1]);
      if (!c || !l) return nada();
      if (metodo === 'POST') {
        const item: Item = { id: `item${++n}`, name: q.get('name') ?? '', state: q.get('checked') === 'true' ? 'complete' : 'incomplete' };
        l.checkItems.push(item);
        eco('createCheckItem', c, { checklist: { id: l.id, name: l.name }, checkItem: { ...item } });
        return ok(item);
      }
      if (metodo === 'DELETE') {
        const item = l.checkItems.find((i) => i.id === noChecklist[2]);
        l.checkItems = l.checkItems.filter((i) => i.id !== noChecklist[2]);
        if (item) eco('deleteCheckItem', c, { checklist: { id: l.id, name: l.name }, checkItem: { ...item } });
        return ok({});
      }
    }

    const doCard = /^\/cards\/([0-9a-f]{24})(\/.*)?$/.exec(caminho);
    const c = doCard ? cards.get(doCard[1]) : undefined;
    if (!doCard) return nada();
    if (!c) return nada();
    const resto = doCard[2] ?? '';

    if (resto === '' && metodo === 'GET') return ok(lido(c));
    if (resto === '/checklists' && metodo === 'GET') return ok(c.checklists);
    if (resto === '/actions' && metodo === 'GET') return ok([]);
    if (resto === '' && metodo === 'DELETE') {
      cards.delete(c.id);
      eco('deleteCard', c, { card: { id: c.id, idShort: c.idShort, shortLink: noCard(c).shortLink } });
      return ok({});
    }
    if (resto === '' && metodo === 'PUT') {
      if (q.has('idList')) {
        const antes = c.idList;
        c.idList = q.get('idList')!;
        eco('updateCard', c, { card: { ...noCard(c), idList: c.idList }, old: { idList: antes }, listBefore: { id: antes, name: LISTAS[antes] ?? '' }, listAfter: { id: c.idList, name: LISTAS[c.idList] ?? '' } });
      }
      if (q.has('due')) {
        const antes = c.due;
        c.due = q.get('due') === 'null' ? null : q.get('due');
        if (antes !== c.due) eco('updateCard', c, { card: { ...noCard(c), due: c.due }, old: { due: antes } });
      }
      return ok(lido(c));
    }
    if (resto === '/idMembers' && metodo === 'POST') {
      const m = q.get('value') ?? '';
      if (c.idMembers.includes(m)) return new Response('member is already on the card', { status: 400 });
      c.idMembers.push(m);
      eco('addMemberToCard', c, { idMember: m, member: { id: m, name: MEMBROS[m]?.fullName ?? m } });
      return ok([]);
    }
    const membro = /^\/idMembers\/([^/]+)$/.exec(resto);
    if (membro && metodo === 'DELETE') {
      if (!c.idMembers.includes(membro[1])) return new Response('member is not on the card', { status: 400 });
      c.idMembers = c.idMembers.filter((m) => m !== membro[1]);
      eco('removeMemberFromCard', c, { idMember: membro[1], member: { id: membro[1], name: MEMBROS[membro[1]]?.fullName ?? membro[1] } });
      return ok([]);
    }
    if (resto === '/idLabels' && metodo === 'POST') {
      const e = ETIQUETAS_DO_QUADRO.find((x) => x.id === q.get('value'));
      if (!e) return nada();
      if (!c.idLabels.includes(e.id)) c.idLabels.push(e.id);
      eco('addLabelToCard', c, { label: { ...e }, text: e.name });
      return ok([]);
    }
    const etiqueta = /^\/idLabels\/([^/]+)$/.exec(resto);
    if (etiqueta && metodo === 'DELETE') {
      const e = ETIQUETAS_DO_QUADRO.find((x) => x.id === etiqueta[1]);
      c.idLabels = c.idLabels.filter((x) => x !== etiqueta[1]);
      if (e) eco('removeLabelFromCard', c, { label: { ...e }, text: e.name });
      return ok([]);
    }
    const item = /^\/checkItem\/([^/]+)$/.exec(resto);
    if (item && metodo === 'PUT') {
      const l = c.checklists.find((x) => x.checkItems.some((i) => i.id === item[1]));
      const i = l?.checkItems.find((x) => x.id === item[1]);
      if (!l || !i) return nada();
      if (q.has('state') && q.get('state') !== i.state) {
        i.state = q.get('state') as Item['state'];
        eco('updateCheckItemStateOnCard', c, { checklist: { id: l.id, name: l.name }, checkItem: { ...i } });
      }
      if (q.has('name') && q.get('name') !== i.name) {
        const antes = i.name;
        i.name = q.get('name')!;
        eco('updateCheckItem', c, { checklist: { id: l.id, name: l.name }, checkItem: { ...i }, old: { name: antes } });
      }
      return ok(i);
    }
    const campo = /^\/customField\/([^/]+)\/item$/.exec(resto);
    if (campo && metodo === 'PUT') {
      const antes = c.campos[campo[1]] ?? null;
      const depois = typeof corpo.idValue === 'string' && corpo.idValue ? corpo.idValue : null;
      if (depois) c.campos[campo[1]] = depois;
      else delete c.campos[campo[1]];
      eco('updateCustomFieldItem', c, {
        customField: { id: campo[1], name: campo[1], type: corpo.idValue !== undefined ? 'list' : 'text' },
        customFieldItem: { id: `item-${campo[1]}-${c.id}`, idCustomField: campo[1], idModel: c.id, modelType: 'card', idValue: depois, ...(corpo.value ? { value: corpo.value } : {}) },
        old: { idValue: antes },
      });
      return ok({});
    }
    if (resto === '/attachments' && metodo === 'POST') {
      const form = init.body instanceof FormData ? init.body : null;
      const nome = String(form?.get('name') ?? q.get('url') ?? 'anexo');
      const a = { id: `anexo${++n}`, name: nome, url: `https://trello.com/1/cards/${c.id}/attachments/anexo${n}/download/${encodeURIComponent(nome)}` };
      c.attachments.push(a);
      eco('addAttachmentToCard', c, { attachment: { ...a, previewUrl: null } });
      return ok(a);
    }
    const anexo = /^\/attachments\/([^/]+)$/.exec(resto);
    if (anexo && metodo === 'DELETE') {
      const a = c.attachments.find((x) => x.id === anexo[1]);
      c.attachments = c.attachments.filter((x) => x.id !== anexo[1]);
      if (a) eco('deleteAttachmentFromCard', c, { attachment: { id: a.id, name: a.name } });
      return ok({});
    }
    if (resto === '/actions/comments' && metodo === 'POST') return ok({ id: `comentario${++n}` });
    return ok({});
  };
  return { buscar, pedidos, ecos, cards, novoCard };
}

let parar: (() => Promise<void>) | null = null;
afterEach(async () => {
  await parar?.();
  parar = null;
});

type Evento = { tipo: string; campo?: string; antes: string | null; depois: string | null; acao?: string };
type Producao = { id: string; cardId: string; etapa: string; designers: string[]; artesMarcadas: string[]; eventos: Evento[]; [k: string]: unknown };
type Banco = { prepare: (sql: string) => { run: (...a: unknown[]) => unknown; get: (...a: unknown[]) => unknown; all: (...a: unknown[]) => unknown[] } };

async function preparado() {
  const t = trelloFalso();
  // os cards que já estão no quadro: um na Entrada, sem ninguém (o Produzir); um com a Ana, em Produzindo
  t.novoCard(card(1), 'Novela Sinfonia 20/12 SP', 'entradaSP', ['HOJE', 'AMANHÃ'], { campos: { campoPraca: 'opSP' } });
  t.novoCard(card(2), 'Show da Noite 21/12 SP', 'entradaSP', ['VINHETA', 'CHAMADA'], { idMembers: ['membroAna'], campos: { campoPraca: 'opSP' } });
  const producaoDaArte = [
    registro('recUm', { card_ID: card(1), claquete: 'Novela Sinfonia 20/12 SP', praca: 'SP', status: '["ENTRADA"]', designers: '[]', artes: 'HOJE | AMANHÃ', data_entrada: ha(2), __last_modified_time: ha(2) }),
    registro('recDois', { card_ID: card(2), claquete: 'Show da Noite 21/12 SP', praca: 'SP', status: '["PRODUZINDO"]', designers: '["Ana Souza"]', artes: 'VINHETA | CHAMADA', data_entrada: ha(2), __last_modified_time: ha(2) }),
  ];
  const designers = [
    registro('recAna', { designer: 'Ana Souza', email: 'ana@empresa.com', designer_ID: 'membroAna', status: 'ativo' }),
    registro('recCaio', { designer: 'Caio Prates', email: 'caio@empresa.com', designer_ID: 'membroCaio', status: 'ativo' }),
  ];
  const db = abrirBanco(':memory:') as Banco;
  const teable = teableFalso(NOMES, { registros: { ARTE_producao: producaoDaArte, exibicoes: [], designers, atracoes: [registro('recAtr', { atracao: 'Novela das Nove', categoria: 'Novelas' })] } });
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
  const chefe = como(CHEFE);
  const ana = como('ana@empresa.com');
  darPapel(db, 'ana@empresa.com', 'designer');
  darPapel(db, 'edu@empresa.com', 'editor');
  const post = async (quem: ReturnType<typeof como>, caminho: string, corpo: unknown) => {
    const r = await quem(caminho, { method: 'POST', body: JSON.stringify(corpo) });
    const json = await r.json();
    expect(r.status, `${caminho}: ${JSON.stringify(json)}`).toBeLessThan(300);
    return json;
  };
  /** O Trello avisando: o corpo do webhook, assinado como o Trello assina (HMAC-SHA1 do corpo + o callbackURL). */
  const avisar = async (action: Acao) => {
    const texto = JSON.stringify({ action, model: { id: QUADRO, name: 'Quadro de teste' } });
    const r = await fetch(base + ROTA, { method: 'POST', body: texto, headers: { 'content-type': 'application/json', 'x-trello-webhook': createHmac('sha1', SEGREDO).update(texto + CALLBACK).digest('base64') } });
    expect(r.status).toBe(200);
  };
  /** A fila dos avisos (e as leituras do card que ela pede) andou inteira. */
  const emDia = async () => {
    for (let i = 0; i < 3; i++) await app.avisosEmDia();
  };
  /** A Produção do card como o PROMeiro guarda, com os eventos (sem a hora em que foi gravada). */
  const doCard = async (cardId: string): Promise<Producao> => {
    await emDia();
    const [p] = ((await (await chefe(`/api/producoes?card=${cardId}`)).json()) as { producoes: Producao[] }).producoes;
    const { atualizadaEm: _em, ...resto } = p as Producao & { atualizadaEm?: string };
    return resto as Producao;
  };
  const escritas = () => t.pedidos.filter((p) => p.metodo !== 'GET');
  /** Os ecos das escritas feitas desde a última vez (tirados da fila do Trello de mentira). */
  const ecos = () => t.ecos.splice(0);

  /**
   * A volta inteira: a ação do PROMeiro escreve no Trello; o eco de cada escrita volta pelo aviso (na ordem em que o
   * Trello fez); depois dele, nenhuma escrita nova, nenhum evento novo, a Produção igual. @returns os ecos devolvidos
   */
  async function volta(qualCard: string | (() => string), acao: () => Promise<unknown>) {
    ecos();
    await acao();
    await emDia();
    const cardId = typeof qualCard === 'string' ? qualCard : qualCard();
    const devolver = ecos();
    expect(devolver.length, 'a ação escreveu no Trello').toBeGreaterThan(0);
    const antes = { escritas: escritas().length, producao: await doCard(cardId) };
    for (const e of devolver) await avisar(e);
    const depois = await doCard(cardId);
    expect(escritas().slice(antes.escritas), 'o eco fez o PROMeiro escrever de novo no Trello').toEqual([]);
    expect(ecos(), 'o eco gerou outra escrita no Trello').toEqual([]);
    expect(depois.eventos.map(semAcao), 'o eco virou evento de novo').toEqual(antes.producao.eventos.map(semAcao));
    expect(depois).toEqual(antes.producao);
    return devolver;
  }
  return { app, db, t, chefe, ana, edu: como('edu@empresa.com'), post, avisar, emDia, doCard, escritas, ecos, volta };
}
const semAcao = (e: Evento) => [e.tipo, e.campo ?? null, e.antes, e.depois];
const idDe = async (doCard: (c: string) => Promise<Producao>, c: string) => (await doCard(c)).id;

describe('a volta inteira do aviso do Trello: a ação do PROMeiro, o eco do webhook, sem loop (#325)', () => {
  it('Produzir (o membro entra no card): o eco do membro não escreve, não duplica e não muda a Produção', async () => {
    const { volta, post, ana, doCard } = await preparado();
    const id = await idDe(doCard, card(1));
    const ecos = await volta(card(1), () => post(ana, '/api/producoes/etapa', { producao: id, etapa: 'produzindo' }));
    expect(ecos.map((e) => e.type)).toEqual(['addMemberToCard']);
    expect(await doCard(card(1))).toMatchObject({ etapa: 'produzindo', designers: ['Ana Souza'] });
  });

  it('Entregar (o card vai para a saída e o checklist é marcado): os ecos da lista e dos itens não voltam', async () => {
    const { volta, post, ana, doCard } = await preparado();
    const id = await idDe(doCard, card(2));
    const ecos = await volta(card(2), () => post(ana, '/api/producoes/etapa', { producao: id, etapa: 'entregue', assimMesmo: true }));
    expect(ecos.map((e) => e.type)).toEqual(expect.arrayContaining(['updateCard', 'updateCheckItemStateOnCard']));
    expect(await doCard(card(2))).toMatchObject({ etapa: 'entregue', artesMarcadas: ['VINHETA', 'CHAMADA'] });
  });

  it('marcar e desmarcar a arte (o item do checklist): cada eco volta sem evento novo', async () => {
    const { volta, post, ana, doCard } = await preparado();
    const id = await idDe(doCard, card(2));
    const marcou = await volta(card(2), () => post(ana, '/api/producoes/arte', { producao: id, arte: 'VINHETA', acao: 'marcar' }));
    expect(marcou.map((e) => e.type)).toContain('updateCheckItemStateOnCard');
    expect(await doCard(card(2))).toMatchObject({ artesMarcadas: ['VINHETA'] });
    await volta(card(2), () => post(ana, '/api/producoes/arte', { producao: id, arte: 'VINHETA', acao: 'desmarcar' }));
    expect(await doCard(card(2))).toMatchObject({ artesMarcadas: [] });
  });

  it('definir e tirar o prazo (o due do card): o eco do due não vira "entrega" de novo', async () => {
    const { volta, post, chefe, doCard } = await preparado();
    const id = await idDe(doCard, card(1));
    const pos = await volta(card(1), () => post(chefe, '/api/producoes/prazo', { producao: id, prazo: '2026-12-20T21:00:00.000Z' }));
    expect(pos.map((e) => e.type)).toEqual(['updateCard']);
    expect(await doCard(card(1))).toMatchObject({ prazoEm: '2026-12-20T21:00:00.000Z' });
    await volta(card(1), () => post(chefe, '/api/producoes/prazo', { producao: id, prazo: null }));
    expect(await doCard(card(1))).toMatchObject({ prazoEm: null });
  });

  it('mudar a prioridade (o campo Prioridade do card): o eco da ALTA e o da tirada não voltam', async () => {
    const { volta, post, chefe, doCard } = await preparado();
    const id = await idDe(doCard, card(1));
    const pos = await volta(card(1), () => post(chefe, '/api/prioridade', { producoes: [id], com: true }));
    expect(pos.map((e) => e.type)).toEqual(['updateCustomFieldItem']);
    await volta(card(1), () => post(chefe, '/api/prioridade', { producoes: [id], com: false }));
  });

  it('incluir o anexo (os anexos do card) e tirar: os ecos não mexem na Produção', async () => {
    const { volta, chefe, doCard } = await preparado();
    const id = await idDe(doCard, card(1));
    let anexo = '';
    const ecos = await volta(card(1), async () => {
      const r = await chefe(`/api/producoes/anexo?producao=${id}`, { method: 'POST', body: new Uint8Array(Buffer.from('%PDF-1.4 de mentira')), headers: { 'content-type': 'application/octet-stream', 'x-arquivo': encodeURIComponent('briefing.pdf') } });
      const json = (await r.json()) as { anexo?: { id: string }; anexos?: { id: string }[] };
      expect(r.status, JSON.stringify(json)).toBeLessThan(300);
      anexo = json.anexo?.id ?? json.anexos?.[0]?.id ?? '';
    });
    expect(ecos.map((e) => e.type)).toEqual(['addAttachmentToCard']);
    expect(anexo).not.toBe('');
  });

  it('apagar no card aberto (o card sai do Trello depois do prazo do desfazer): o eco do apagado não duplica', async () => {
    const { volta, post, chefe, doCard, app } = await preparado();
    const id = await idDe(doCard, card(1));
    const ecos = await volta(card(1), async () => {
      await post(chefe, '/api/producoes/apagar', { producao: id, trello: true });
      expect(await app.apagarNoTrelloAgora(id)).toMatchObject({ ok: true });
    });
    expect(ecos.map((e) => e.type)).toEqual(['deleteCard']);
  });

  it('o pedido avulso (o card novo, com o checklist, a praça e a etiqueta): os ecos da criação não fazem outra Produção nem outro evento', async () => {
    const { volta, post, edu, t, db } = await preparado();
    let novo = '';
    const ecos = await volta(
      () => novo,
      async () => {
        const r = (await post(edu, '/api/producoes/pedido', { acao: 'criar', claquete: 'novela 05/12 chroma', praca: 'SP', artes: ['chroma 1', 'chroma 2'], classificacao: 'alteracao', atracao: 'Novela das Nove', prazo: '2026-12-05T18:00:00.000Z' })) as { producao: { id: string } };
        novo = [...t.cards.keys()].find((k) => k.startsWith('cafe'))!;
        expect(r.producao.id).toBeTruthy();
      },
    );
    expect(novo).not.toBe('');
    expect(ecos.map((e) => e.type)).toEqual(expect.arrayContaining(['createCard', 'addChecklistToCard', 'createCheckItem', 'updateCustomFieldItem']));
    expect(db.prepare('SELECT COUNT(*) AS n FROM producoes WHERE card_id = ?').get(novo)).toEqual({ n: 1 });
  });
  it('o desfazer rápido com o eco atrasado: o Produzir e o desfazer vão ao Trello, os dois ecos chegam depois (e fora de ordem); fica o desfazer', async () => {
    const { post, ana, doCard, avisar, ecos, escritas, emDia } = await preparado();
    const id = await idDe(doCard, card(1));
    ecos();
    await post(ana, '/api/producoes/etapa', { producao: id, etapa: 'produzindo' });
    await post(ana, '/api/producoes/desfazer', { producao: id });
    await emDia();
    const devolver = ecos();
    expect(devolver.map((e) => e.type)).toEqual(['addMemberToCard', 'removeMemberFromCard']);
    const antes = { escritas: escritas().length, producao: await doCard(card(1)) };
    expect(antes.producao).toMatchObject({ etapa: 'entrada', designers: [] });
    // o eco do desfazer chega primeiro; o do Produzir, atrasado, depois (e de novo, como o Trello reenvia)
    for (const e of [devolver[1], devolver[0], devolver[0]]) await avisar(e);
    const depois = await doCard(card(1));
    expect(escritas().slice(antes.escritas)).toEqual([]);
    expect(ecos()).toEqual([]);
    expect(depois.eventos.map(semAcao)).toEqual(antes.producao.eventos.map(semAcao));
    expect(depois).toEqual(antes.producao);
  });

  it('a automação de fora (outro membro entra no mesmo card logo depois) chega junto do eco: vira um evento só dela, sem loop', async () => {
    const { post, ana, doCard, avisar, ecos, escritas, emDia } = await preparado();
    const id = await idDe(doCard, card(1));
    ecos();
    await post(ana, '/api/producoes/etapa', { producao: id, etapa: 'produzindo' });
    await emDia();
    const [eco] = ecos();
    const antes = { escritas: escritas().length, producao: await doCard(card(1)) };
    // o Caio entra no card pelo Trello (uma automação do quadro, ou ele mesmo) um segundo depois do Produzir
    const caio = MEMBROS.membroCaio;
    const deFora: Acao = {
      ...eco,
      id: `fora${'0'.repeat(20)}`,
      date: new Date(Date.parse(eco.date) + 1000).toISOString(),
      idMemberCreator: caio.id,
      memberCreator: caio as typeof DO_TOKEN,
      data: { ...eco.data, idMember: caio.id, member: { id: caio.id, name: caio.fullName } },
    };
    // os dois chegam juntos, o de fora antes do eco
    await Promise.all([avisar(deFora), avisar(eco)]);
    await avisar(deFora);
    const depois = await doCard(card(1));
    expect(escritas().slice(antes.escritas)).toEqual([]);
    expect(ecos()).toEqual([]);
    expect(depois.eventos.map(semAcao)).toEqual([...antes.producao.eventos.map(semAcao), ['designer-entrou', null, null, 'Caio Prates']]);
    expect(depois).toMatchObject({ etapa: 'produzindo', designers: ['Ana Souza', 'Caio Prates'] });
  });
});
