// @vitest-environment node
import { createHmac } from 'node:crypto';
import { createServer } from 'node:http';
import { afterEach, describe, expect, it } from 'vitest';
// @ts-expect-error módulo JS sem tipos
import { abrirBanco, criarApp } from '../servidor/app.mjs';
import { aprovadoNoBanco } from './fixtures/aprovado';
// @ts-expect-error módulo JS sem tipos
import { TEABLE_FALSO, teableFalso } from './fixtures/teable-falso.mjs';
// @ts-expect-error módulo JS sem tipos
import { criarTrello } from '../servidor/trello.mjs';
// @ts-expect-error módulo JS sem tipos
import { criarCadastros } from '../servidor/cadastros.mjs';
import { darPapel } from './fixtures/papeis';

/* As flags do #340 e do #339 decididas pelo usuário (#364), pela API, com o Trello e o Teable de mentira. #487 (ADR
   0014): nada volta ao roteiro. A mudança vinda do Trello ou da lista muda só a cópia do card: nem a cópia da fila, nem
   o escrito do redator (sem sugestão), nem a V2 que espera a revisão, nem o histórico; sem a marca "mudou", o riscado e
   o "só no card". Ficam: os itens irmãos da mesma arte ("HOJE (RDP)" e "HOJE (CRT)") mudam juntos; o fogo acompanha o
   nome novo; o designer do card marca sem a permissão de atribuir arte; o id real da marca no Enviar (#377, #387). A
   revisão e a escrita leem só a dica "no card: X". O arnês é o do arte-unica-servidor.test.ts. */

const DIA = 86_400_000;
const ha = (n: number) => new Date(Date.now() - n * DIA).toISOString();
const CARD = 'c0ffee000000000000000364';
const CHEFE = 'chefe@empresa.com';
const DORA = 'dora@empresa.com';
const EDU = 'edu@empresa.com';
const NOMES = { ARTE_producao: 'arte_producao_pg', exibicoes: 'exibicoes_pg', designers: 'designers_pg', atracoes: 'atracoes_pg' };
/** O aviso do Trello (o webhook do quadro), de mentira: assinado como o Trello assina (#347). */
const SEGREDO = 'segredo-de-mentira';
const PROMEIRO = 'https://promeiro.exemplo.com';
const ROTA_DO_AVISO = '/api/trello/aviso';
const COM_AVISO = { TRELLO_AVISO: '1', TRELLO_SEGREDO: SEGREDO, PROMEIRO_URL: `${PROMEIRO}/` };
const ENV = { TRELLO_AVISO: '0', CADASTRO_ADMINS: CHEFE, ...TEABLE_FALSO, TEABLE_PG_URL: 'postgres://falso', TEABLE_PG_ESQUEMA: 'bseFalso', TRELLO_KEY: 'chave-falsa', TRELLO_TOKEN: 'token-falso-do-trello', TRELLO_LISTA_RJ: 'entradaRJ', TRELLO_SAIDA_RJ: 'saidaRJ', TRELLO_QUADRO: 'quadroFalso' };

type No = { type: string; text?: string; content?: No[]; marks?: unknown[] };
const P = (...partes: (string | [string, string])[]): No => ({
  type: 'paragraph',
  content: partes.map((x) => (typeof x === 'string' ? { type: 'text', text: x } : { type: 'text', text: x[0], marks: [{ type: 'arte', attrs: { id: x[1], subtipo: '', sugerido: false } }] })),
});
const docCom = (primeira: string) => ({ type: 'doc', content: [P('LOC: HOJE TEM'), P([primeira, 'a1']), P('LOC: E O '), P(['PAREDAO', 'a2'])] });

type Item = { id: string; name: string; state: string };
function trelloFalso(teable: (u: string, i?: RequestInit) => Promise<unknown>, nomes: string[]) {
  const itens: Item[] = nomes.map((name, i) => ({ id: `item${i + 1}`, name, state: 'incomplete' }));
  const escritas: string[] = [];
  const comentarios: string[] = [];
  const buscar = async (endereco: string, init: RequestInit = {}) => {
    const url = new URL(endereco);
    if (url.origin === new URL(TEABLE_FALSO.TEABLE_URL).origin) return teable(endereco, init);
    const metodo = init.method ?? 'GET';
    const c = url.pathname.replace(/^\/1/, '');
    if (metodo !== 'GET') escritas.push(`${metodo} ${c} ${url.searchParams.get('name') ?? ''}`.trim());
    if (metodo === 'POST' && /\/actions\/comments$/.test(c)) comentarios.push(url.searchParams.get('text') ?? '');
    const lista = [{ id: 'lista1', name: 'ARTES PRODUZIDAS', checkItems: itens }];
    if (metodo === 'GET' && /^\/cards\/[^/]+\/checklists$/.test(c)) return Response.json(lista);
    if (metodo === 'GET' && /^\/cards\/[0-9a-f]{24}$/.test(c)) return Response.json({ id: CARD, closed: false, idBoard: 'quadroFalso', checklists: lista, attachments: [] });
    const it = /^\/cards\/[^/]+\/checkItem\/([^/]+)$/.exec(c);
    if (it && metodo === 'PUT') {
      const i = itens.find((x) => x.id === it[1]);
      if (i && url.searchParams.get('name')) i.name = url.searchParams.get('name')!;
      return Response.json(i ?? {});
    }
    const apagado = /^\/checklists\/[^/]+\/checkItems\/([^/]+)$/.exec(c);
    if (apagado && metodo === 'DELETE') {
      const i = itens.findIndex((x) => x.id === apagado[1]);
      if (i >= 0) itens.splice(i, 1);
      return Response.json({});
    }
    const novo = /^\/checklists\/([^/]+)\/checkItems$/.exec(c);
    if (novo && metodo === 'POST') {
      const i = { id: `item${itens.length + 1}`, name: url.searchParams.get('name') ?? '', state: 'incomplete' };
      itens.push(i);
      return Response.json(i);
    }
    return Response.json(metodo === 'GET' ? [] : {});
  };
  return { itens, escritas, comentarios, buscar };
}

let parar: (() => Promise<void>) | null = null;
afterEach(async () => {
  await parar?.();
  parar = null;
});

type Evento = { tipo: string; antes: string | null; depois: string | null; quem: string | null; quando: string; origem?: string; deOnde?: string; desfez?: boolean };
type Duvida = { texto: string; antes: string; opcoes: string[] };
type Aberta = { artesDoCard: { nome: string }[]; foraDoTexto: string[]; artesEmDuvida: Duvida[]; eventos: Evento[] };

/**
 * O card do BBB, com o Roteiro, o card no Trello falso e a linha na produção da arte do Teable falso.
 * @param noTrello o nome da primeira arte no checklist do card (a segunda é PAREDAO); `artes` dá a lista inteira
 * @param noTeable o nome dela na coluna das artes do Teable (o que o envio escreveu, ou o n8n)
 * @param aviso o aviso do Trello ligado (TRELLO_AVISO): `avisar` manda uma ação do card
 */
async function preparado({ noTrello = '', noTeable = '', artes, primeira, escrito = false, aviso = false, doc: docInicial = null }: { noTrello?: string; noTeable?: string; artes?: string[]; primeira: string; escrito?: boolean; aviso?: boolean; doc?: No | null }) {
  const daColuna = artes ?? [noTeable, 'PAREDAO'];
  const linha = { id: 'recBBB', fields: { card_ID: CARD, claquete: 'BBB FICTICIO 02/12 RJ', status: '[]', designers: '["Dora Lima"]', arquivado: false, entregue: false, artes: daColuna.join(' | '), artes_quantidade: daColuna.length, data_entrada: ha(1), __last_modified_time: ha(1) } };
  // quem pede também é designer (o card aberto muda as artes de quem está ligado a um designer)
  const designers = [
    { id: 'recChefe', fields: { designer: 'Chefe Designer', email: CHEFE, status: 'ativo', designer_ID: 'membroChefe' } },
    { id: 'recDora', fields: { designer: 'Dora Lima', email: DORA, status: 'ativo', designer_ID: 'membroDora' } },
  ];
  // a linha chega ao Teable depois do envio, e o recarregar a carrega com o PROMeiro vazio (#375: só assim ele roda)
  const producaoDaArte: (typeof linha)[] = [];
  const teable = teableFalso(NOMES, { registros: { ARTE_producao: producaoDaArte, exibicoes: [], designers, atracoes: [] } });
  const t = trelloFalso(teable, artes ?? [noTrello, 'PAREDAO']);
  const db = abrirBanco(':memory:');
  const app = criarApp({ db, env: aviso ? { ...ENV, ...COM_AVISO } : ENV, esperaDoAviso: 0, buscarNoTeable: teable, abrirPg: teable.abrirPg, cadastros: (env: Record<string, string>) => criarCadastros(env, { buscar: teable }), trello: (env: unknown, deps: Record<string, unknown>) => criarTrello(env, { ...deps, buscar: t.buscar }) });
  const servidor = createServer(app);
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
  const como = (email: string) => (caminho: string, init: RequestInit = {}) => fetch(base + caminho, { ...init, headers: { 'cf-access-authenticated-user-email': email, 'content-type': 'application/json', ...init.headers } });
  const chefe = (caminho: string, init: RequestInit = {}) => fetch(base + caminho, { ...init, headers: { 'cf-access-authenticated-user-email': CHEFE, 'content-type': 'application/json', ...init.headers } });
  const meta = { claquete: 'BBB FICTICIO 02/12 RJ', titulo: 'BBB', programa: 'BBB Fictício', dataExibicao: new Date(Date.now() + DIA).toISOString().slice(0, 10), praca: 'RJ', status: 'rascunho' };
  const ROT = 'rotbbb364';
  const salvar = async (doc: No) => {
    const r = await chefe(`/api/roteiros/${ROT}`, { method: 'PUT', body: JSON.stringify({ roteiro: { id: ROT, meta, doc, revisao: 1, criadoEm: ha(1), atualizadoEm: ha(1), publico: true }, nArtes: 2 }) });
    expect(r.status).toBe(200);
  };
  // o Roteiro escrito no PROMeiro (#194): a fila e o card recebem a cópia de cada envio
  const enviar = async (doc: No, copia: string, liberada?: boolean) => {
    // #426: só o aprovado vai para a fila pelo Enviar
    aprovadoNoBanco(db, ROT);
    const r = await chefe(`/api/roteiros-escritos/${ROT}/enviar`, { method: 'POST', body: JSON.stringify({ roteiro: { meta, doc }, copia, ...(liberada === undefined ? {} : { liberada }) }) });
    expect(r.status).toBe(201);
  };
  let naFila = ROT;
  if (escrito) {
    expect((await chefe('/api/roteiros-escritos', { method: 'POST', body: JSON.stringify({ id: ROT, titulo: 'BBB' }) })).status).toBe(201);
    const r = await (await chefe(`/api/roteiros/${ROT}`)).json();
    expect((await chefe(`/api/roteiros/${ROT}`, { method: 'PUT', body: JSON.stringify({ roteiro: { ...r, doc: (docInicial ?? docCom(primeira)) }, nArtes: 2 }) })).status).toBe(200);
    await enviar((docInicial ?? docCom(primeira)), 'envio364a');
    naFila = 'envio364a';
  } else await salvar((docInicial ?? docCom(primeira)));
  db.prepare("INSERT OR REPLACE INTO envios (roteiro_id, estado, card_id, url, erro, avisos, em, por_email, por_nome) VALUES (?, 'enviado', ?, ?, NULL, '[]', ?, ?, 'Chefe')").run(naFila, CARD, `https://trello.com/c/${CARD}`, ha(0.9), CHEFE);
  producaoDaArte.push(linha);
  expect((await chefe('/api/producoes/recarregar', { method: 'POST' })).status).toBe(200);
  const producao = String(db.prepare('SELECT id FROM producoes').get().id);
  const aberta = async () => (await (await chefe(`/api/producoes/aberta?producao=${producao}`)).json()) as Aberta;
  const eu = (await (await chefe('/api/eu')).json()) as { nome: string };
    /** A revisão salva o texto da cópia da fila. */
  const revisar = async (id: string, doc: No) => {
    const r = await (await chefe(`/api/roteiros/${id}`)).json();
    expect((await chefe(`/api/roteiros/${id}`, { method: 'PUT', body: JSON.stringify({ roteiro: { ...r, doc }, nArtes: 2 }) })).status).toBe(200);
  };
  const roteiroDaProducao = () => String(db.prepare('SELECT roteiro_id FROM producoes WHERE id = ?').get(producao).roteiro_id);
  /** O aviso do Trello com uma ação do card, e a fila dos avisos andando até o fim (a leitura do card também). */
  const avisar = async (acao: Record<string, unknown>) => {
    const texto = JSON.stringify({ action: acao });
    const r = await fetch(base + ROTA_DO_AVISO, { method: 'POST', body: texto, headers: { 'content-type': 'application/json', 'x-trello-webhook': createHmac('sha1', SEGREDO).update(texto + PROMEIRO + ROTA_DO_AVISO).digest('base64') } });
    expect(r.status).toBe(200);
    await app.avisosEmDia();
    await app.avisosEmDia();
  };
  /** Uma ação do card no card aberto: { arte, acao, alteracao? }. */
  const naArte = async (corpo: Record<string, unknown>) => {
    const r = await chefe('/api/producoes/arte', { method: 'POST', body: JSON.stringify({ producao, ...corpo }) });
    expect(r.status).toBe(200);
  };
  /** "qual arte é esta?" respondida (ou desfeita) no card aberto. */
  const apontar = async (corpo: Record<string, unknown>) => {
    const r = await chefe('/api/producoes/arte-em-duvida', { method: 'POST', body: JSON.stringify({ producao, ...corpo }) });
    expect(r.status).toBe(200);
    return (await r.json()) as { aberta: Aberta };
  };
  /** O Enviar da revisão (o roteiro da fila para o Trello). */
  const enviarDaRevisao = async (id: string) => {
    const r = await chefe(`/api/roteiros/${id}/trello`, { method: 'POST', body: '{}' });
    expect(r.status).toBe(200);
    return r.json();
  };
  return { base, app, db, como, chefe, producao, aberta, salvar, enviar, revisar, roteiroDaProducao, trello: t, teable: linha, eu, ROT, avisar, naArte, apontar, enviarDaRevisao };
}


type Mudou = { deOnde: string; quem: string | null; quando: string; antes: string };
type AbertaComMarca = Omit<Aberta, 'artesDoCard'> & { artesDoCard: { nome: string; itens?: string[]; feita?: boolean; fogo?: number; mudou?: Mudou; origem?: string }[] };
type Texto = { content: { content?: { text?: string; marks?: { type: string }[] }[] }[] };
const textoDasArtes = (doc: Texto) => doc.content.flatMap((p) => (p.content ?? []).filter((n) => n.marks?.some((m) => m.type === 'arte')).map((n) => n.text));
const RENOMEOU = (antes: string, depois: string, id = 'acao364a', quando = ha(0.01), item = 'item1') => ({
  id,
  type: 'updateCheckItem',
  date: quando,
  memberCreator: { id: 'membroJu', fullName: 'Juliana Ficticia', username: 'juficticia' },
  data: { board: { id: 'quadroFalso' }, card: { id: CARD }, checkItem: { id: item, name: depois }, old: { name: antes } },
});
type Sugestao = { id: string; autor: { nome: string }; papel: string; ancora: { trecho: string }; sugestao: { texto: string; decisao: string | null } };
/** Um texto com a arte de dois tipos (rodapé e cartão): o card tem um item por tipo. */
const comDoisTipos = (nome: string): No => ({
  type: 'doc',
  content: [P('LOC: HOJE TEM'), { type: 'paragraph', content: [{ type: 'text', text: nome, marks: [{ type: 'arte', attrs: { id: 'a1', subtipo: 'rodape,cartao', sugerido: false } }] }] }, P('LOC: E O '), P(['PAREDAO', 'a2'])],
});

describe('as flags da arte única (#364)', () => {
  it('1. a mudança do Trello muda só a cópia do card: a cópia da fila e o escrito ficam, sem sugestão; o reenvio não desfaz o card (#487)', async () => {
    const { aberta, avisar, trello, chefe, ROT, enviar, enviarDaRevisao, roteiroDaProducao } = await preparado({ noTrello: 'AO VIVO HOJE XYZ', noTeable: 'AO VIVO HOJE XYZ', primeira: 'AO VIVO HOJE XYZ', escrito: true, aviso: true });
    await aberta();
    trello.itens[0].name = 'AO VIVO HOJE';
    await avisar(RENOMEOU('AO VIVO HOJE XYZ', 'AO VIVO HOJE'));
    expect(textoDasArtes((await (await chefe('/api/roteiros/envio364a')).json()).doc)).toEqual(['AO VIVO HOJE XYZ', 'PAREDAO']);
    expect(textoDasArtes((await (await chefe(`/api/roteiros/${ROT}`)).json()).doc)).toEqual(['AO VIVO HOJE XYZ', 'PAREDAO']);
    const sugestoes = async () => ((await (await chefe(`/api/roteiros/${ROT}/comentarios`)).json()) as { comentarios: Sugestao[] }).comentarios.filter((c) => c.sugestao);
    expect(await sugestoes()).toEqual([]);
    trello.itens[0].name = 'AO VIVO AGORA';
    await avisar(RENOMEOU('AO VIVO HOJE', 'AO VIVO AGORA', 'acao364b'));
    expect(await sugestoes()).toEqual([]);
    // o redator reenvia (V2) o mesmo texto: a cópia nova é a do redator, e a revisão que envia não mexe na arte do card
    await enviar(docCom('AO VIVO HOJE XYZ'), 'envio364b', false);
    expect(roteiroDaProducao()).toBe('envio364b');
    expect(textoDasArtes((await (await chefe('/api/roteiros/envio364b')).json()).doc)).toEqual(['AO VIVO HOJE XYZ', 'PAREDAO']);
    await enviarDaRevisao('envio364b');
    const a = (await aberta()) as AbertaComMarca;
    expect(a.artesDoCard.map((x) => [x.nome, x.origem ?? null])).toEqual([
      ['AO VIVO AGORA', 'AO VIVO HOJE XYZ'],
      ['PAREDAO', 'PAREDAO'],
    ]);
    expect(trello.itens.map((i) => i.name)).toEqual(['AO VIVO AGORA', 'PAREDAO']);
    // a dica de leitura na revisão (a cópia da fila) e na escrita (o escrito)
    for (const id of ['envio364b', ROT]) expect(((await (await chefe(`/api/roteiros/${id}/artes-no-card`)).json()) as { artes: unknown[] }).artes, id).toEqual([{ roteiro: 'AO VIVO HOJE XYZ', card: 'AO VIVO AGORA' }]);
  });
  it('2. os itens irmãos da mesma arte ("X (RDP)" e "X (CRT)") mudam juntos, no card e no Trello; o texto do roteiro fica (#487)', async () => {
    const { aberta, avisar, trello, chefe, ROT, producao } = await preparado({ artes: ['HOJE (RDP)', 'HOJE (CRT)', 'PAREDAO'], primeira: '', doc: comDoisTipos('HOJE'), aviso: true });
    const itens = (a: AbertaComMarca) => a.artesDoCard.flatMap((x) => x.itens ?? [x.nome]);
    expect(itens((await aberta()) as AbertaComMarca)).toEqual(['HOJE (RDP)', 'HOJE (CRT)', 'PAREDAO']);
    // do Trello: um item renomeado, o irmão acompanha (no PROMeiro e no Trello)
    trello.itens[0].name = 'AGORA (RDP)';
    await avisar(RENOMEOU('HOJE (RDP)', 'AGORA (RDP)'));
    let a = (await aberta()) as AbertaComMarca;
    expect(itens(a)).toEqual(['AGORA (RDP)', 'AGORA (CRT)', 'PAREDAO']);
    expect(trello.itens.map((i) => i.name)).toEqual(['AGORA (RDP)', 'AGORA (CRT)', 'PAREDAO']);
    expect(textoDasArtes((await (await chefe(`/api/roteiros/${ROT}`)).json()).doc)).toEqual(['HOJE', 'PAREDAO']);
    // a linha da arte de dois tipos guarda o nome de origem sem o tipo (o nome da marca no texto)
    expect(a.artesDoCard.map((x) => [x.nome, !!x.mudou, x.origem ?? null])).toEqual([
      ['AGORA', false, 'HOJE'],
      ['PAREDAO', false, 'PAREDAO'],
    ]);
    // da lista (a linha da arte de dois tipos): os dois itens
    const r = await chefe('/api/producoes/renomear-arte', { method: 'POST', body: JSON.stringify({ producao, arte: 'AGORA', nome: 'JA' }) });
    expect(r.status).toBe(200);
    a = (await aberta()) as AbertaComMarca;
    expect(itens(a)).toEqual(['JA (RDP)', 'JA (CRT)', 'PAREDAO']);
    expect(trello.itens.map((i) => i.name)).toEqual(['JA (RDP)', 'JA (CRT)', 'PAREDAO']);
    expect(textoDasArtes((await (await chefe(`/api/roteiros/${ROT}`)).json()).doc)).toEqual(['HOJE', 'PAREDAO']);
    expect(((await (await chefe(`/api/roteiros/${ROT}/artes-no-card`)).json()) as { artes: unknown[] }).artes).toEqual([{ roteiro: 'HOJE', card: 'JA' }]);
    // "usar a do roteiro": o renomear de volta ao nome de origem leva os dois itens
    expect((await chefe('/api/producoes/renomear-arte', { method: 'POST', body: JSON.stringify({ producao, arte: 'JA', nome: 'HOJE' }) })).status).toBe(200);
    expect(trello.itens.map((i) => i.name)).toEqual(['HOJE (RDP)', 'HOJE (CRT)', 'PAREDAO']);
    expect(((await (await chefe(`/api/roteiros/${ROT}/artes-no-card`)).json()) as { artes: unknown[] }).artes).toEqual([]);
  });

  it('3. nem a marca "mudou" nem o "viu no roteiro" (#487): quem lê o roteiro, de qualquer papel, vê só a dica "no card: X"', async () => {
    const { db, aberta, avisar, trello, como, ROT } = await preparado({ noTrello: 'AO VIVO HOJE XYZ', noTeable: 'AO VIVO HOJE XYZ', primeira: 'AO VIVO HOJE XYZ', aviso: true });
    darPapel(db, EDU, 'editor', 'Edu Editor');
    darPapel(db, DORA, 'redator', 'Dora Lima');
    await aberta();
    trello.itens[0].name = 'AO VIVO HOJE';
    await avisar(RENOMEOU('AO VIVO HOJE XYZ', 'AO VIVO HOJE'));
    for (const email of [EDU, DORA, CHEFE]) {
      expect(((await (await como(email)(`/api/roteiros/${ROT}/artes-no-card`)).json()) as { artes: unknown[] }).artes, email).toEqual([{ roteiro: 'AO VIVO HOJE XYZ', card: 'AO VIVO HOJE' }]);
      expect((await como(email)(`/api/roteiros/${ROT}/artes-mudadas`, { method: 'POST', body: '{}' })).status, email).toBe(404);
    }
    const a = (await aberta()) as AbertaComMarca;
    expect(a.artesDoCard.every((x) => !x.mudou)).toBe(true);
    expect(a.eventos.some((e) => e.tipo === 'arte-vista')).toBe(false);
  });
  it('4. a V2 que espera a revisão (o "herdado") também não é reescrita (#487): a dica aparece nela', async () => {
    const { aberta, avisar, trello, chefe, enviar, roteiroDaProducao } = await preparado({ noTrello: 'AO VIVO HOJE XYZ', noTeable: 'AO VIVO HOJE XYZ', primeira: 'AO VIVO HOJE XYZ', escrito: true, aviso: true });
    await aberta();
    await enviar(docCom('AO VIVO HOJE XYZ'), 'envio364b', false);
    expect(roteiroDaProducao()).toBe('envio364b');
    trello.itens[0].name = 'AO VIVO HOJE';
    await avisar(RENOMEOU('AO VIVO HOJE XYZ', 'AO VIVO HOJE'));
    expect(textoDasArtes((await (await chefe('/api/roteiros/envio364b')).json()).doc)).toEqual(['AO VIVO HOJE XYZ', 'PAREDAO']);
    const a = (await aberta()) as AbertaComMarca;
    expect(a.artesDoCard.map((x) => [x.nome, x.mudou ?? null])).toEqual([
      ['AO VIVO HOJE', null],
      ['PAREDAO', null],
    ]);
    expect(((await (await chefe('/api/roteiros/envio364b/artes-no-card')).json()) as { artes: unknown[] }).artes).toEqual([{ roteiro: 'AO VIVO HOJE XYZ', card: 'AO VIVO HOJE' }]);
  });
  it('5. renomear na lista da revisão e no card aberto é o mesmo pedido, sem marca nenhuma (#487: o "da revisão" saiu)', async () => {
    const { aberta, chefe, producao } = await preparado({ noTrello: 'PRIMEIRA', noTeable: 'PRIMEIRA', primeira: 'PRIMEIRA' });
    await aberta();
    const renomear = (corpo: Record<string, unknown>) => chefe('/api/producoes/renomear-arte', { method: 'POST', body: JSON.stringify({ producao, ...corpo }) });
    // o navegador de antes ainda pode mandar o daRevisao: o servidor não o lê
    expect((await renomear({ arte: 'PRIMEIRA', nome: 'SEGUNDA', daRevisao: true })).status).toBe(200);
    expect(((await aberta()) as AbertaComMarca).artesDoCard.find((x) => x.nome === 'SEGUNDA')).toMatchObject({ origem: 'PRIMEIRA' });
    expect((await renomear({ arte: 'SEGUNDA', nome: 'TERCEIRA' })).status).toBe(200);
    const a = (await aberta()) as AbertaComMarca;
    expect(a.artesDoCard.find((x) => x.nome === 'TERCEIRA')).toMatchObject({ origem: 'PRIMEIRA' });
    expect(a.artesDoCard.every((x) => !x.mudou)).toBe(true);
  });
  it('6. o fogo acompanha o nome novo na lista e no Trello; o roteiro guarda o fogo pelo nome de origem (#487)', async () => {
    const { aberta, avisar, trello, chefe, como, ROT, producao, db } = await preparado({ noTrello: 'PRIMEIRA', noTeable: 'PRIMEIRA', primeira: 'PRIMEIRA', aviso: true });
    await aberta();
    expect((await chefe('/api/producoes/fogo', { method: 'POST', body: JSON.stringify({ producao, arte: 'PRIMEIRA', nivel: 3 }) })).status).toBe(200);
    const complexidade = () => JSON.parse(String(db.prepare('SELECT meta FROM roteiros WHERE id = ?').get(ROT).meta)).complexidade;
    expect(complexidade()).toEqual({ PRIMEIRA: 3 });
    // #515: o editor vê o fogo, mas não muda: o servidor recusa, e o fogo fica
    darPapel(db, EDU, 'editor', 'Edu Editor');
    const doEditor = await como(EDU)('/api/producoes/fogo', { method: 'POST', body: JSON.stringify({ producao, arte: 'PRIMEIRA', nivel: 1 }) });
    expect(doEditor.status).toBe(403);
    expect(complexidade()).toEqual({ PRIMEIRA: 3 });
    expect(((await aberta()) as AbertaComMarca).artesDoCard.find((x) => x.nome === 'PRIMEIRA')?.fogo).toBe(3);
    // da lista: o roteiro não muda; o card acha o fogo pelo nome de origem
    expect((await chefe('/api/producoes/renomear-arte', { method: 'POST', body: JSON.stringify({ producao, arte: 'PRIMEIRA', nome: 'SEGUNDA' }) })).status).toBe(200);
    expect(complexidade()).toEqual({ PRIMEIRA: 3 });
    expect(((await aberta()) as AbertaComMarca).artesDoCard.find((x) => x.nome === 'SEGUNDA')?.fogo).toBe(3);
    // do Trello
    trello.itens[0].name = 'TERCEIRA';
    await avisar(RENOMEOU('SEGUNDA', 'TERCEIRA'));
    expect(complexidade()).toEqual({ PRIMEIRA: 3 });
    expect(((await aberta()) as AbertaComMarca).artesDoCard.find((x) => x.nome === 'TERCEIRA')?.fogo).toBe(3);
  });
  it('7. o designer do card marca e desmarca sem a permissão de atribuir arte; #395: apagar e incluir também', async () => {
    const { db, aberta, como, producao } = await preparado({ noTrello: 'PRIMEIRA', noTeable: 'PRIMEIRA', primeira: 'PRIMEIRA' });
    darPapel(db, DORA, 'redator', 'Dora Lima');
    darPapel(db, EDU, 'redator', 'Edu');
    await aberta();
    const naArte = (email: string, corpo: Record<string, unknown>) => como(email)('/api/producoes/arte', { method: 'POST', body: JSON.stringify({ producao, ...corpo }) });
    const r1 = await naArte(DORA, { arte: 'PRIMEIRA', acao: 'marcar' });
    expect(r1.status, await r1.clone().text()).toBe(200);
    expect(((await aberta()) as AbertaComMarca).artesDoCard.find((x) => x.nome === 'PRIMEIRA')?.feita).toBe(true);
    expect((await naArte(DORA, { arte: 'PRIMEIRA', acao: 'desmarcar' })).status).toBe(200);
    expect(((await aberta()) as AbertaComMarca).artesDoCard.find((x) => x.nome === 'PRIMEIRA')?.feita).toBe(false);
    expect((await naArte(DORA, { arte: 'PAREDAO', acao: 'apagar' })).status).toBe(200);
    expect((await naArte(DORA, { arte: 'NOVA', acao: 'incluir' })).status).toBe(200);
    // a que já está: a recusa leva o card de agora, para a tela seguir com ela
    const denovo = await naArte(DORA, { arte: 'NOVA', acao: 'incluir' });
    expect(denovo.status).toBe(409);
    expect(((await denovo.json()) as { aberta: AbertaComMarca }).aberta.artesDoCard.map((x) => x.nome)).toContain('NOVA');
    // quem não é do card, não
    expect((await naArte(EDU, { arte: 'PRIMEIRA', acao: 'marcar' })).status).toBe(403);
  });

  it('8. a arte que só existe no card: o renomear não avisa mais "só no card" (#487); ela fica sem nome de origem', async () => {
    const { aberta, chefe, producao } = await preparado({ artes: ['PRIMEIRA', 'PAREDAO', 'SO DO CARD'], primeira: 'PRIMEIRA' });
    await aberta();
    const r = await chefe('/api/producoes/renomear-arte', { method: 'POST', body: JSON.stringify({ producao, arte: 'SO DO CARD', nome: 'SO NO CARD' }) });
    expect(r.status).toBe(200);
    const corpo = (await r.json()) as { soNoCard?: boolean; aberta: AbertaComMarca };
    expect(corpo.soNoCard).toBeUndefined();
    expect(corpo.aberta.artesDoCard.find((x) => x.nome === 'SO NO CARD')?.origem).toBeUndefined();
  });
});

describe('as flags do #364 decididas (#367)', () => {
  it('3. renomear pela lista (do card ou da revisão) não vira sugestão ao escrito (#487); o reenvio sai com o texto do redator', async () => {
    const { aberta, chefe, producao, ROT, enviar, roteiroDaProducao } = await preparado({ noTrello: 'AO VIVO HOJE XYZ', noTeable: 'AO VIVO HOJE XYZ', primeira: 'AO VIVO HOJE XYZ', escrito: true });
    await aberta();
    const renomear = (corpo: Record<string, unknown>) => chefe('/api/producoes/renomear-arte', { method: 'POST', body: JSON.stringify({ producao, ...corpo }) });
    expect((await renomear({ arte: 'AO VIVO HOJE XYZ', nome: 'AO VIVO HOJE' })).status).toBe(200);
    expect(textoDasArtes((await (await chefe('/api/roteiros/envio364a')).json()).doc)).toEqual(['AO VIVO HOJE XYZ', 'PAREDAO']);
    expect(textoDasArtes((await (await chefe(`/api/roteiros/${ROT}`)).json()).doc)).toEqual(['AO VIVO HOJE XYZ', 'PAREDAO']);
    const sugestoes = async () => ((await (await chefe(`/api/roteiros/${ROT}/comentarios`)).json()) as { comentarios: Sugestao[] }).comentarios.filter((c) => c.sugestao);
    expect(await sugestoes()).toEqual([]);
    expect((await renomear({ arte: 'AO VIVO HOJE', nome: 'AO VIVO AGORA', daRevisao: true })).status).toBe(200);
    expect(await sugestoes()).toEqual([]);
    await enviar(docCom('AO VIVO HOJE XYZ'), 'envio367b', false);
    expect(roteiroDaProducao()).toBe('envio367b');
    expect(textoDasArtes((await (await chefe('/api/roteiros/envio367b')).json()).doc)).toEqual(['AO VIVO HOJE XYZ', 'PAREDAO']);
    expect(((await aberta()) as AbertaComMarca).artesDoCard.map((x) => x.nome)).toEqual(['AO VIVO AGORA', 'PAREDAO']);
  });
  it('5. a versão nova subida por arquivo (herdarDe) fica como o arquivo diz; o card fica com o nome do Trello (#487)', async () => {
    const { aberta, avisar, trello, chefe, roteiroDaProducao, ROT } = await preparado({ noTrello: 'AO VIVO HOJE XYZ', noTeable: 'AO VIVO HOJE XYZ', primeira: 'AO VIVO HOJE XYZ', aviso: true });
    await aberta();
    trello.itens[0].name = 'AO VIVO HOJE';
    await avisar(RENOMEOU('AO VIVO HOJE XYZ', 'AO VIVO HOJE'));
    const NOVO = 'rotbbb367v2';
    const meta = { claquete: 'BBB FICTICIO 02/12 RJ', titulo: 'BBB', programa: 'BBB Fictício', dataExibicao: new Date(Date.now() + DIA).toISOString().slice(0, 10), praca: 'RJ', status: 'rascunho' };
    expect((await chefe(`/api/roteiros/${NOVO}`, { method: 'PUT', body: JSON.stringify({ roteiro: { id: NOVO, meta, doc: docCom('AO VIVO HOJE XYZ'), revisao: 1, criadoEm: ha(0), atualizadoEm: ha(0), publico: true }, nArtes: 2 }) })).status).toBe(200);
    const r = await chefe(`/api/roteiros/${NOVO}/trello`, { method: 'POST', body: JSON.stringify({ herdarDe: ROT }) });
    expect(await r.json()).toEqual({ herdado: true });
    expect(roteiroDaProducao()).toBe(NOVO);
    expect(textoDasArtes((await (await chefe(`/api/roteiros/${NOVO}`)).json()).doc)).toEqual(['AO VIVO HOJE XYZ', 'PAREDAO']);
    const a = (await aberta()) as AbertaComMarca;
    expect(a.artesDoCard.map((x) => [x.nome, x.mudou ?? null])).toEqual([
      ['AO VIVO HOJE', null],
      ['PAREDAO', null],
    ]);
    expect(((await (await chefe(`/api/roteiros/${NOVO}/artes-no-card`)).json()) as { artes: unknown[] }).artes).toEqual([{ roteiro: 'AO VIVO HOJE XYZ', card: 'AO VIVO HOJE' }]);
  });
  it('#369: a versão nova subida por arquivo também fica como o arquivo diz, com o nome da lista só no card (#487)', async () => {
    const { aberta, chefe, producao, roteiroDaProducao, ROT } = await preparado({ noTrello: 'AO VIVO HOJE XYZ', noTeable: 'AO VIVO HOJE XYZ', primeira: 'AO VIVO HOJE XYZ' });
    await aberta();
    expect((await chefe('/api/producoes/renomear-arte', { method: 'POST', body: JSON.stringify({ producao, arte: 'AO VIVO HOJE XYZ', nome: 'AO VIVO HOJE' }) })).status).toBe(200);
    const NOVO = 'rotbbb369v2';
    const meta = { claquete: 'BBB FICTICIO 02/12 RJ', titulo: 'BBB', programa: 'BBB Fictício', dataExibicao: new Date(Date.now() + DIA).toISOString().slice(0, 10), praca: 'RJ', status: 'rascunho' };
    expect((await chefe(`/api/roteiros/${NOVO}`, { method: 'PUT', body: JSON.stringify({ roteiro: { id: NOVO, meta, doc: docCom('AO VIVO HOJE XYZ'), revisao: 1, criadoEm: ha(0), atualizadoEm: ha(0), publico: true }, nArtes: 2 }) })).status).toBe(200);
    expect(await (await chefe(`/api/roteiros/${NOVO}/trello`, { method: 'POST', body: JSON.stringify({ herdarDe: ROT }) })).json()).toEqual({ herdado: true });
    expect(roteiroDaProducao()).toBe(NOVO);
    expect(textoDasArtes((await (await chefe(`/api/roteiros/${NOVO}`)).json()).doc)).toEqual(['AO VIVO HOJE XYZ', 'PAREDAO']);
    const a = (await aberta()) as AbertaComMarca;
    expect(a.artesDoCard.map((x) => [x.nome, x.mudou ?? null, x.origem ?? null])).toEqual([
      ['AO VIVO HOJE', null, 'AO VIVO HOJE XYZ'],
      ['PAREDAO', null, 'PAREDAO'],
    ]);
  });
  it('5. a versão nova com outro nome para a arte fica como está', async () => {
    const { aberta, avisar, trello, chefe, ROT } = await preparado({ noTrello: 'AO VIVO HOJE XYZ', noTeable: 'AO VIVO HOJE XYZ', primeira: 'AO VIVO HOJE XYZ', aviso: true });
    await aberta();
    trello.itens[0].name = 'AO VIVO HOJE';
    await avisar(RENOMEOU('AO VIVO HOJE XYZ', 'AO VIVO HOJE'));
    const NOVO = 'rotbbb367v3';
    const meta = { claquete: 'BBB FICTICIO 02/12 RJ', titulo: 'BBB', programa: 'BBB Fictício', dataExibicao: new Date(Date.now() + DIA).toISOString().slice(0, 10), praca: 'RJ', status: 'rascunho' };
    expect((await chefe(`/api/roteiros/${NOVO}`, { method: 'PUT', body: JSON.stringify({ roteiro: { id: NOVO, meta, doc: docCom('AO VIVO AGORA'), revisao: 1, criadoEm: ha(0), atualizadoEm: ha(0), publico: true }, nArtes: 2 }) })).status).toBe(200);
    expect((await chefe(`/api/roteiros/${NOVO}/trello`, { method: 'POST', body: JSON.stringify({ herdarDe: ROT }) })).status).toBe(200);
    expect(textoDasArtes((await (await chefe(`/api/roteiros/${NOVO}`)).json()).doc)).toEqual(['AO VIVO AGORA', 'PAREDAO']);
  });

  it('#369: renomear a arte com o endereço espalhado (pela lista ou pelo Trello) muda só o card; a marca da versão fica (#487)', async () => {
    const versao = (t: string, id: string) => ({ type: 'text', text: t, marks: [{ type: 'arte', attrs: { id, subtipo: '', grupo: 'g1', sugerido: false } }] });
    const doc = { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'LOC: ' }, versao('VEJA EM EXEMPLO.COM/BBB AMANHÃ', 'a1'), { type: 'text', text: '/' }, versao('HOJE', 'a2')] }, P('LOC: E O '), P(['PAREDAO', 'a3'])] };
    const { aberta, avisar, trello, chefe, ROT, producao } = await preparado({ artes: ['VEJA EM EXEMPLO.COM/BBB AMANHÃ', 'VEJA EM EXEMPLO.COM/BBB HOJE', 'PAREDAO'], primeira: '', doc, aviso: true });
    expect((await aberta()).artesDoCard.map((a) => a.nome)).toEqual(['VEJA EM EXEMPLO.COM/BBB AMANHÃ', 'VEJA EM EXEMPLO.COM/BBB HOJE', 'PAREDAO']);
    const marcas = async () => textoDasArtes((await (await chefe(`/api/roteiros/${ROT}`)).json()).doc);
    // pela lista
    expect((await chefe('/api/producoes/renomear-arte', { method: 'POST', body: JSON.stringify({ producao, arte: 'VEJA EM EXEMPLO.COM/BBB HOJE', nome: 'VEJA EM EXEMPLO.COM/BBB HOJE 22H' }) })).status).toBe(200);
    expect(await marcas()).toEqual(['VEJA EM EXEMPLO.COM/BBB AMANHÃ', 'HOJE', 'PAREDAO']);
    expect((await aberta()).artesDoCard.map((a) => a.nome)).toEqual(['VEJA EM EXEMPLO.COM/BBB AMANHÃ', 'VEJA EM EXEMPLO.COM/BBB HOJE 22H', 'PAREDAO']);
    // pelo Trello
    trello.itens[1].name = 'VEJA EM EXEMPLO.COM/BBB AGORA';
    await avisar(RENOMEOU('VEJA EM EXEMPLO.COM/BBB HOJE 22H', 'VEJA EM EXEMPLO.COM/BBB AGORA', 'acao369a', ha(0.01), 'item2'));
    expect(await marcas()).toEqual(['VEJA EM EXEMPLO.COM/BBB AMANHÃ', 'HOJE', 'PAREDAO']);
    const a = (await aberta()) as AbertaComMarca;
    expect(a.artesDoCard.map((x) => [x.nome, x.mudou ?? null, x.origem ?? null])).toEqual([
      ['VEJA EM EXEMPLO.COM/BBB AMANHÃ', null, 'VEJA EM EXEMPLO.COM/BBB AMANHÃ'],
      ['VEJA EM EXEMPLO.COM/BBB AGORA', null, 'VEJA EM EXEMPLO.COM/BBB HOJE'],
      ['PAREDAO', null, 'PAREDAO'],
    ]);
  });
});

describe('a origem certa e os ajustes do #369 (#371)', () => {
  type Versao = { motivo: string };
  const versoes = async (chefe: (c: string) => Promise<Response>, id: string) => ((await (await chefe(`/api/roteiros/${id}/versoes`)).json()) as Versao[]).map((v) => v.motivo);

  it('o histórico do texto não ganha versão por renomeio, venha da lista do card, da lista da revisão ou do Trello (#487)', async () => {
    const { aberta, avisar, trello, chefe, ROT, producao } = await preparado({ noTrello: 'PRIMEIRA', noTeable: 'PRIMEIRA', primeira: 'PRIMEIRA', aviso: true });
    await aberta();
    const antes = await versoes(chefe, ROT);
    const renomear = (corpo: Record<string, unknown>) => chefe('/api/producoes/renomear-arte', { method: 'POST', body: JSON.stringify({ producao, ...corpo }) });
    expect((await renomear({ arte: 'PRIMEIRA', nome: 'SEGUNDA' })).status).toBe(200);
    expect((await renomear({ arte: 'SEGUNDA', nome: 'TERCEIRA', daRevisao: true })).status).toBe(200);
    trello.itens[0].name = 'QUARTA';
    await avisar(RENOMEOU('TERCEIRA', 'QUARTA', 'acao371a'));
    expect(await versoes(chefe, ROT)).toEqual(antes);
    // a linha do tempo do card continua dizendo de onde veio cada uma
    const a = (await aberta()) as AbertaComMarca;
    const renomeadas = a.eventos.filter((e) => e.tipo === 'arte-renomeada').map((e) => [e.deOnde, e.antes, e.depois]);
    expect(renomeadas).toHaveLength(3);
    expect(renomeadas).toEqual(expect.arrayContaining([
      ['lista', 'PRIMEIRA', 'SEGUNDA'],
      ['lista', 'SEGUNDA', 'TERCEIRA'],
      ['trello', 'TERCEIRA', 'QUARTA'],
    ]));
  });
  it('nenhuma sugestão ao escrito, nem da lista da revisão (#487)', async () => {
    const { aberta, chefe, producao, ROT } = await preparado({ noTrello: 'AO VIVO HOJE XYZ', noTeable: 'AO VIVO HOJE XYZ', primeira: 'AO VIVO HOJE XYZ', escrito: true });
    await aberta();
    expect((await chefe('/api/producoes/renomear-arte', { method: 'POST', body: JSON.stringify({ producao, arte: 'AO VIVO HOJE XYZ', nome: 'AO VIVO HOJE', daRevisao: true }) })).status).toBe(200);
    const sugestoes = ((await (await chefe(`/api/roteiros/${ROT}/comentarios`)).json()) as { comentarios: Sugestao[] }).comentarios.filter((c) => c.sugestao);
    expect(sugestoes).toEqual([]);
  });
  const versao = (t: string, id: string) => ({ type: 'text', text: t, marks: [{ type: 'arte', attrs: { id, subtipo: '', grupo: 'g1', sugerido: false } }] });
  const comEndereco = (hoje = 'HOJE', extra: No[] = []): No => ({ type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'LOC: ' }, versao('VEJA EM EXEMPLO.COM/BBB AMANHÃ', 'a1'), { type: 'text', text: '/' }, versao(hoje, 'a2')] } as No, P('LOC: E O '), P(['PAREDAO', 'a3']), ...extra] });

  it('#369: o card que ficou só com a versão ("HOJE") recebe o nome inteiro já na leitura, como acerto', async () => {
    const { aberta, trello } = await preparado({ artes: ['VEJA EM EXEMPLO.COM/BBB AMANHÃ', 'HOJE', 'PAREDAO'], primeira: '', doc: comEndereco() });
    const a = await aberta();
    expect(a.artesDoCard.map((x) => x.nome)).toEqual(['VEJA EM EXEMPLO.COM/BBB AMANHÃ', 'VEJA EM EXEMPLO.COM/BBB HOJE', 'PAREDAO']);
    expect(trello.itens.map((i) => i.name)).toEqual(['VEJA EM EXEMPLO.COM/BBB AMANHÃ', 'VEJA EM EXEMPLO.COM/BBB HOJE', 'PAREDAO']);
    // como acerto do texto: não conta como alteração
    const renomeio = a.eventos.find((e) => e.tipo === 'arte-renomeada' && e.depois === 'VEJA EM EXEMPLO.COM/BBB HOJE') as (Evento & { tipoDaMudanca?: string }) | undefined;
    expect(renomeio).toMatchObject({ antes: 'HOJE', deOnde: 'roteiro', tipoDaMudanca: 'acerto' });
  });

  it('#369: renomear duas vezes a arte com o endereço espalhado: nenhuma sugestão, e o nome de origem fica o do roteiro (#487)', async () => {
    const { aberta, chefe, producao, ROT } = await preparado({ artes: ['VEJA EM EXEMPLO.COM/BBB AMANHÃ', 'VEJA EM EXEMPLO.COM/BBB HOJE', 'PAREDAO'], primeira: '', doc: comEndereco(), escrito: true });
    await aberta();
    const renomear = (arte: string, nome: string) => chefe('/api/producoes/renomear-arte', { method: 'POST', body: JSON.stringify({ producao, arte, nome }) });
    expect((await renomear('VEJA EM EXEMPLO.COM/BBB HOJE', 'VEJA EM EXEMPLO.COM/BBB HOJE 22H')).status).toBe(200);
    expect((await renomear('VEJA EM EXEMPLO.COM/BBB HOJE 22H', 'VEJA EM EXEMPLO.COM/BBB HOJE 23H')).status).toBe(200);
    const sugestoes = ((await (await chefe(`/api/roteiros/${ROT}/comentarios`)).json()) as { comentarios: Sugestao[] }).comentarios.filter((c) => c.sugestao);
    expect(sugestoes).toEqual([]);
    expect(((await aberta()) as AbertaComMarca).artesDoCard[1]).toMatchObject({ nome: 'VEJA EM EXEMPLO.COM/BBB HOJE 23H', origem: 'VEJA EM EXEMPLO.COM/BBB HOJE' });
  });
  it('#369: o reenvio sai com o texto do redator: as duas marcas "HOJE" ficam, e o card guarda o nome da lista (#487)', async () => {
    const doc = comEndereco('HOJE', [P('LOC: E '), P(['HOJE', 'a4'])]);
    const { aberta, chefe, producao, enviar } = await preparado({ artes: ['VEJA EM EXEMPLO.COM/BBB AMANHÃ', 'VEJA EM EXEMPLO.COM/BBB HOJE', 'PAREDAO', 'HOJE'], primeira: '', doc, escrito: true });
    await aberta();
    expect((await chefe('/api/producoes/renomear-arte', { method: 'POST', body: JSON.stringify({ producao, arte: 'VEJA EM EXEMPLO.COM/BBB HOJE', nome: 'VEJA EM EXEMPLO.COM/BBB HOJE 22H' }) })).status).toBe(200);
    await enviar(doc, 'envio371c', false);
    expect(textoDasArtes((await (await chefe('/api/roteiros/envio371c')).json()).doc)).toEqual(['VEJA EM EXEMPLO.COM/BBB AMANHÃ', 'HOJE', 'PAREDAO', 'HOJE']);
    expect(((await aberta()) as AbertaComMarca).artesDoCard.map((x) => x.nome)).toEqual(['VEJA EM EXEMPLO.COM/BBB AMANHÃ', 'VEJA EM EXEMPLO.COM/BBB HOJE 22H', 'PAREDAO', 'HOJE']);
  });
});

type ArteComFora = { nome: string; itens?: string[]; soNoCard?: boolean };
describe('#372: o "+ arte" para a arte fora do texto (QR Code, a proposta da arte)', () => {
  const QR = 'QR CODE EXEMPLO.COM';
  const fora = async (aberta: () => Promise<Aberta>) => ((await aberta()).artesDoCard as ArteComFora[]).map((a) => [a.nome, !!a.soNoCard]);

  it('incluída: vai ao card, ao checklist do Trello e ao Teable, sem marca (#418: nem o soNoCard), e não conta como alteração', async () => {
    const { aberta, naArte, trello, teable } = await preparado({ noTrello: 'PRIMEIRA', noTeable: 'PRIMEIRA', primeira: 'PRIMEIRA' });
    expect(await fora(aberta)).toEqual([
      ['PRIMEIRA', false],
      ['PAREDAO', false],
    ]);
    await naArte({ arte: QR, acao: 'incluir' });
    expect(await fora(aberta)).toEqual([
      ['PRIMEIRA', false],
      ['PAREDAO', false],
      [QR, false],
    ]);
    expect(trello.itens.map((i) => i.name)).toEqual(['PRIMEIRA', 'PAREDAO', QR]);
    expect(teable.fields).toMatchObject({ artes: `PRIMEIRA | PAREDAO | ${QR}`, artes_quantidade: 3 });
    // não é alteração: sem o prefixo, na lista do pedido, e sem a etiqueta automática "Alteração"
    const a = await aberta();
    expect(a.eventos.filter((e) => e.tipo === 'arte-incluida').map((e) => e.depois)).toEqual([QR]);
    expect(a.eventos.some((e) => e.tipo === 'etiqueta')).toBe(false);
  });

  it('sobrevive à releitura e ao reenvio (V2), sem a pergunta "saiu do texto" e sem marca (#418)', async () => {
    const { aberta, naArte, revisar, roteiroDaProducao, enviar, enviarDaRevisao } = await preparado({ noTrello: 'PRIMEIRA', noTeable: 'PRIMEIRA', primeira: 'PRIMEIRA', escrito: true });
    await aberta();
    await naArte({ arte: QR, acao: 'incluir' });
    // a releitura: a revisão muda uma arte do texto
    await revisar(roteiroDaProducao(), docCom('PRIMEIRA VEZ'));
    let a = await aberta();
    expect(a.artesDoCard.map((x) => x.nome)).toEqual(['PRIMEIRA VEZ', 'PAREDAO', QR]);
    expect(a.foraDoTexto).toBeUndefined();
    // o reenvio (V2), enviado pela revisão ao card que já existe
    await enviar(docCom('PRIMEIRA VEZ'), 'envio372b', false);
    await enviarDaRevisao('envio372b');
    a = await aberta();
    expect(await fora(aberta)).toEqual([
      ['PRIMEIRA VEZ', false],
      ['PAREDAO', false],
      [QR, false],
    ]);
    expect(a.foraDoTexto).toBeUndefined();
    // marcada no texto, continua sem marca (e a arte não entra de novo)
    await revisar(roteiroDaProducao(), { type: 'doc', content: [...docCom('PRIMEIRA VEZ').content!, P([QR, 'a3'])] });
    expect(await fora(aberta)).toEqual([
      ['PRIMEIRA VEZ', false],
      ['PAREDAO', false],
      [QR, false],
    ]);
  });
});

/* #377 e #387 (o riscado para todos, até o envio): #487 (ADR 0014): o riscado saiu; no lugar dele, a dica "no card: X",
   para todos, enquanto a arte do card tem outro nome que a do roteiro. Fica o id real da marca no Enviar. */
describe('#377: a dica para todos e o desfazer que a tira (#487: no lugar do riscado)', () => {
  const ver = async (como: (e: string) => (c: string, i?: RequestInit) => Promise<Response>, email: string, ROT: string) =>
    ((await (await como(email)(`/api/roteiros/${ROT}/artes-no-card`)).json()) as { artes: { roteiro: string; card: string }[] }).artes.map((d) => [d.card, d.roteiro]);

  it('a renomeada na lista da revisão: sem riscado nem marca "mudou"; a dica "no card" para todos, com o nome de origem (#487)', async () => {
    const { db, aberta, chefe, como, producao, ROT } = await preparado({ noTrello: 'PRIMEIRA', noTeable: 'PRIMEIRA', primeira: 'PRIMEIRA' });
    darPapel(db, DORA, 'redator', 'Dora Lima');
    await aberta();
    const renomear = (corpo: Record<string, unknown>) => chefe('/api/producoes/renomear-arte', { method: 'POST', body: JSON.stringify({ producao, ...corpo }) });
    expect((await renomear({ arte: 'PRIMEIRA', nome: 'SEGUNDA' })).status).toBe(200);
    expect(await ver(como, DORA, ROT)).toEqual([['SEGUNDA', 'PRIMEIRA']]);
    expect(await ver(como, CHEFE, ROT)).toEqual([['SEGUNDA', 'PRIMEIRA']]);
    expect(await ver(como, DORA, ROT)).toEqual([['SEGUNDA', 'PRIMEIRA']]);
    const a = (await aberta()) as AbertaComMarca;
    expect(a.artesDoCard.every((x) => !x.mudou)).toBe(true);
    expect(a.eventos.some((e) => e.tipo === 'arte-vista')).toBe(false);
    // renomear de novo: o nome de origem segue o do roteiro
    expect((await renomear({ arte: 'SEGUNDA', nome: 'TERCEIRA' })).status).toBe(200);
    expect(await ver(como, DORA, ROT)).toEqual([['TERCEIRA', 'PRIMEIRA']]);
  });
  it('o desfazer (e o "usar a do roteiro") que volta ao nome do roteiro tira a dica, sem marca nova (#487)', async () => {
    const { aberta, chefe, como, producao, ROT } = await preparado({ noTrello: 'PRIMEIRA', noTeable: 'PRIMEIRA', primeira: 'PRIMEIRA' });
    await aberta();
    const renomear = (corpo: Record<string, unknown>) => chefe('/api/producoes/renomear-arte', { method: 'POST', body: JSON.stringify({ producao, ...corpo }) });
    expect((await renomear({ arte: 'PRIMEIRA', nome: 'SEGUNDA' })).status).toBe(200);
    expect(await ver(como, EDU, ROT)).toEqual([['SEGUNDA', 'PRIMEIRA']]);
    expect((await renomear({ arte: 'SEGUNDA', nome: 'PRIMEIRA', desfazer: true })).status).toBe(200);
    expect(await ver(como, EDU, ROT)).toEqual([]);
    expect((await renomear({ arte: 'PRIMEIRA', nome: 'SEGUNDA' })).status).toBe(200);
    expect((await renomear({ arte: 'SEGUNDA', nome: 'PRIMEIRA' })).status).toBe(200);
    expect(((await aberta()) as AbertaComMarca).artesDoCard.every((x) => !x.mudou)).toBe(true);
    expect(await ver(como, EDU, ROT)).toEqual([]);
  });
  const versao = (t: string, id: string) => ({ type: 'text', text: t, marks: [{ type: 'arte', attrs: { id, subtipo: '', grupo: 'g1', sugerido: false } }] });
  const comEndereco = (extra: No[] = []): No => ({ type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'LOC: ' }, versao('VEJA EM EXEMPLO.COM/BBB AMANHÃ', 'a1'), { type: 'text', text: '/' }, versao('HOJE', 'a2')] } as No, P('LOC: E O '), P(['PAREDAO', 'a3']), ...extra] });

  it('#395: o texto com a versão "HOJE" e uma arte "HOJE" só dela: o PROMeiro não muda nada (nem renomeia, nem pergunta)', async () => {
    const { aberta, trello } = await preparado({ artes: ['VEJA EM EXEMPLO.COM/BBB AMANHÃ', 'HOJE', 'PAREDAO'], primeira: '', doc: comEndereco([P('LOC: E '), P(['HOJE', 'a4'])]) });
    const a = await aberta();
    expect(a.artesDoCard.map((x) => x.nome)).toEqual(['VEJA EM EXEMPLO.COM/BBB AMANHÃ', 'HOJE', 'PAREDAO']);
    expect(trello.itens.map((i) => i.name)).toEqual(['VEJA EM EXEMPLO.COM/BBB AMANHÃ', 'HOJE', 'PAREDAO']);
    expect(a.eventos.some((e) => e.tipo === 'arte-renomeada')).toBe(false);
    expect(a.artesEmDuvida).toEqual([]);
    // a releitura também não muda nada
    const b = await aberta();
    expect(b.artesEmDuvida).toEqual([]);
    expect(b.artesDoCard.map((x) => x.nome)).toEqual(['VEJA EM EXEMPLO.COM/BBB AMANHÃ', 'HOJE', 'PAREDAO']);
  });

  it('o escrito guarda o id real da marca (#377): o renomear na lista não muda o escrito nem a cópia, e o reenvio leva o texto do redator (#487)', async () => {
    // o trecho do tipo arte sem a marca (o texto gravado antes da folha cobrir o trecho)
    const trecho = (t: string): No => ({ type: 'paragraph', attrs: { tipo: 'arte' }, content: [{ type: 'text', text: t }] } as No);
    const doc: No = { type: 'doc', content: [P('LOC: HOJE TEM'), trecho('AO VIVO HOJE XYZ'), P('LOC: E O '), P(['PAREDAO', 'a2'])] };
    const { aberta, chefe, producao, ROT, enviar } = await preparado({ noTrello: 'AO VIVO HOJE XYZ', noTeable: 'AO VIVO HOJE XYZ', primeira: '', escrito: true, doc });
    await aberta();
    const escrito = (await (await chefe(`/api/roteiros/${ROT}`)).json()) as { doc: { content: No[] } };
    const id = ((escrito.doc.content[1].content ?? [])[0].marks as { type: string; attrs: { id: string } }[])?.find((m) => m.type === 'arte')?.attrs.id;
    expect(id).toBeTruthy();
    expect(id).not.toMatch(/^arte-do-trecho-/);
    expect((await chefe('/api/producoes/renomear-arte', { method: 'POST', body: JSON.stringify({ producao, arte: 'AO VIVO HOJE XYZ', nome: 'AO VIVO AGORA' }) })).status).toBe(200);
    expect(((await (await chefe(`/api/roteiros/${ROT}/comentarios`)).json()) as { comentarios: { sugestao?: unknown }[] }).comentarios.filter((c) => c.sugestao)).toEqual([]);
    expect(await (await chefe(`/api/roteiros/${ROT}`)).json()).toMatchObject({ doc: escrito.doc });
    // o redator insere parágrafos antes: o reenvio leva o texto dele, e o card fica com o nome da lista
    const depois: No = { type: 'doc', content: [P('LOC: ABERTURA'), trecho('AO VIVO HOJE XYZ'), ...escrito.doc.content] };
    await enviar(depois, 'envio377e', false);
    expect(textoDasArtes((await (await chefe('/api/roteiros/envio377e')).json()).doc)).toEqual(['AO VIVO HOJE XYZ', 'AO VIVO HOJE XYZ', 'PAREDAO']);
    expect(((await aberta()) as AbertaComMarca).artesDoCard.map((x) => x.nome)).toEqual(['AO VIVO AGORA', 'PAREDAO']);
  });
});

describe('#387: a dica até o roteiro ter o nome do card, e o id da marca no Enviar (#487)', () => {
  const ver = async (como: (e: string) => (c: string, i?: RequestInit) => Promise<Response>, email: string, id: string) =>
    ((await (await como(email)(`/api/roteiros/${id}/artes-no-card`)).json()) as { artes: { roteiro: string; card: string }[] }).artes.map((d) => [d.card, d.roteiro]);

  it('a renomeada na V2 que espera: a dica fica até o roteiro passar a ter o nome do card e a revisão enviar (#487)', async () => {
    const { aberta, chefe, como, producao, enviar, enviarDaRevisao, roteiroDaProducao } = await preparado({ noTrello: 'PRIMEIRA', noTeable: 'PRIMEIRA', primeira: 'PRIMEIRA', escrito: true });
    await aberta();
    await enviar(docCom('PRIMEIRA'), 'envio387b', false);
    expect(roteiroDaProducao()).toBe('envio387b');
    expect((await chefe('/api/producoes/renomear-arte', { method: 'POST', body: JSON.stringify({ producao, arte: 'PRIMEIRA', nome: 'SEGUNDA' }) })).status).toBe(200);
    expect(await ver(como, EDU, 'envio387b')).toEqual([['SEGUNDA', 'PRIMEIRA']]);
    // a revisão envia o mesmo texto: nada volta ao roteiro, e a dica fica
    await enviarDaRevisao('envio387b');
    expect(await ver(como, EDU, 'envio387b')).toEqual([['SEGUNDA', 'PRIMEIRA']]);
    // a V3 com o nome do card: enviada pela revisão, a arte passa a ser intocada, e a dica some
    await enviar(docCom('SEGUNDA'), 'envio387c', false);
    expect(roteiroDaProducao()).toBe('envio387c');
    await enviarDaRevisao('envio387c');
    expect(await ver(como, EDU, 'envio387c')).toEqual([]);
    expect(((await aberta()) as AbertaComMarca).artesDoCard[0]).toMatchObject({ nome: 'SEGUNDA', origem: 'SEGUNDA' });
  });
  it('o envio de novo da revisão (o "enviar de novo") não reescreve o texto do roteiro (#487)', async () => {
    const { db, aberta, chefe, producao, ROT } = await preparado({ noTrello: 'PRIMEIRA', noTeable: 'PRIMEIRA', primeira: 'PRIMEIRA' });
    await aberta();
    expect((await chefe('/api/producoes/renomear-arte', { method: 'POST', body: JSON.stringify({ producao, arte: 'PRIMEIRA', nome: 'SEGUNDA' }) })).status).toBe(200);
    const antes = String(db.prepare('SELECT doc FROM roteiros WHERE id = ?').get(ROT).doc);
    const r = await chefe(`/api/roteiros/${ROT}/trello`, { method: 'POST', body: JSON.stringify({ deNovo: true }) });
    expect(r.status).toBe(200);
    expect(textoDasArtes(JSON.parse(String(db.prepare('SELECT doc FROM roteiros WHERE id = ?').get(ROT).doc)))).toEqual(textoDasArtes(JSON.parse(antes)));
  });
  it('depois do primeiro envio, toda marca de arte do escrito tem um id real, o mesmo da cópia da fila', async () => {
    const trecho = (t: string): No => ({ type: 'paragraph', attrs: { tipo: 'arte' }, content: [{ type: 'text', text: t }] } as No);
    const doc: No = { type: 'doc', content: [P('LOC: HOJE TEM'), trecho('AO VIVO HOJE XYZ'), P('LOC: E O '), trecho('PAREDAO')] };
    // o preparado já faz o primeiro envio (a cópia envio364a)
    const { chefe, ROT } = await preparado({ noTrello: 'AO VIVO HOJE XYZ', noTeable: 'AO VIVO HOJE XYZ', primeira: '', escrito: true, doc });
    type Marcado = { content: { attrs?: { tipo?: string }; content?: { text?: string; marks?: { type: string; attrs: { id: string } }[] }[] }[] };
    const idsDasArtes = (d: Marcado) => d.content.filter((p) => p.attrs?.tipo === 'arte').map((p) => (p.content ?? []).map((t) => t.marks?.find((m) => m.type === 'arte')?.attrs.id ?? null));
    const escrito = idsDasArtes(((await (await chefe(`/api/roteiros/${ROT}`)).json()) as { doc: Marcado }).doc);
    expect(escrito).toHaveLength(2);
    for (const ids of escrito) {
      expect(ids[0]).toBeTruthy();
      expect(ids[0]).not.toMatch(/^arte-do-trecho-/);
    }
    expect(escrito[0][0]).not.toBe(escrito[1][0]);
    // a cópia da fila leva os mesmos ids
    expect(idsDasArtes(((await (await chefe('/api/roteiros/envio364a')).json()) as { doc: Marcado }).doc)).toEqual(escrito);
  });
});
