// @vitest-environment node
import { createHmac } from 'node:crypto';
import { createServer } from 'node:http';
import { afterEach, describe, expect, it } from 'vitest';
// @ts-expect-error módulo JS sem tipos
import { abrirBanco, criarApp } from '../servidor/app.mjs';
// @ts-expect-error módulo JS sem tipos
import { TEABLE_FALSO, teableFalso } from './fixtures/teable-falso.mjs';
// @ts-expect-error módulo JS sem tipos
import { criarTrello } from '../servidor/trello.mjs';
// @ts-expect-error módulo JS sem tipos
import { criarCadastros } from '../servidor/cadastros.mjs';
import { darPapel } from './fixtures/papeis';

/* As flags do #340 e do #339 decididas pelo usuário (#364), pela API, com o Trello e o Teable de mentira: a mudança
   vinda do Trello chega ao escrito do redator como sugestão (e o reenvio antes de aceitar não a desfaz); os itens irmãos
   da mesma arte ("HOJE (RDP)" e "HOJE (CRT)") mudam juntos; só quem é do card tira a marca "mudou no Trello"; a V2 que
   espera a revisão também é reescrita; o fogo acompanha o nome novo; o designer do card marca sem a permissão de
   atribuir arte; e o renomear da arte que não está no roteiro avisa. O arnês é o do arte-unica-servidor.test.ts. */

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
type AbertaComMarca = Omit<Aberta, 'artesDoCard'> & { artesDoCard: { nome: string; itens?: string[]; feita?: boolean; fogo?: number; mudou?: Mudou }[] };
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
  it('1. a mudança do Trello chega ao escrito do redator como sugestão; o reenvio antes de aceitar não a desfaz', async () => {
    const { aberta, avisar, trello, chefe, ROT, enviar, enviarDaRevisao, roteiroDaProducao } = await preparado({ noTrello: 'AO VIVO HOJE XYZ', noTeable: 'AO VIVO HOJE XYZ', primeira: 'AO VIVO HOJE XYZ', escrito: true, aviso: true });
    await aberta();
    trello.itens[0].name = 'AO VIVO HOJE';
    await avisar(RENOMEOU('AO VIVO HOJE XYZ', 'AO VIVO HOJE'));
    // a cópia da fila mudou; o escrito, não: ele recebe a sugestão, com quem mudou no Trello
    expect(textoDasArtes((await (await chefe('/api/roteiros/envio364a')).json()).doc)).toEqual(['AO VIVO HOJE', 'PAREDAO']);
    expect(textoDasArtes((await (await chefe(`/api/roteiros/${ROT}`)).json()).doc)).toEqual(['AO VIVO HOJE XYZ', 'PAREDAO']);
    const lidas = (await (await chefe(`/api/roteiros/${ROT}/comentarios`)).json()) as { comentarios: Sugestao[] };
    const sugestoes = lidas.comentarios.filter((c) => c.sugestao);
    expect(sugestoes.map((s) => [s.autor.nome, s.papel, s.ancora.trecho, s.sugestao.texto, s.sugestao.decisao])).toEqual([['Juliana Ficticia', 'Trello', 'AO VIVO HOJE XYZ', 'AO VIVO HOJE', null]]);
    // a mesma arte mudada de novo no Trello antes de o redator decidir: a mesma sugestão, com o nome novo
    trello.itens[0].name = 'AO VIVO AGORA';
    await avisar(RENOMEOU('AO VIVO HOJE', 'AO VIVO AGORA', 'acao364b'));
    const de2 = ((await (await chefe(`/api/roteiros/${ROT}/comentarios`)).json()) as { comentarios: Sugestao[] }).comentarios.filter((c) => c.sugestao);
    expect(de2.map((s) => [s.ancora.trecho, s.sugestao.texto])).toEqual([['AO VIVO HOJE XYZ', 'AO VIVO AGORA']]);
    // o redator reenvia (V2) sem aceitar: a cópia nova já vem com o nome do Trello, e a revisão que envia não o desfaz
    await enviar(docCom('AO VIVO HOJE XYZ'), 'envio364b', false);
    expect(roteiroDaProducao()).toBe('envio364b');
    expect(textoDasArtes((await (await chefe('/api/roteiros/envio364b')).json()).doc)).toEqual(['AO VIVO AGORA', 'PAREDAO']);
    await enviarDaRevisao('envio364b');
    expect((await aberta()).artesDoCard.map((a) => a.nome)).toEqual(['AO VIVO AGORA', 'PAREDAO']);
    expect(trello.itens.map((i) => i.name)).toEqual(['AO VIVO AGORA', 'PAREDAO']);
    // o aceitar funciona (o navegador troca o trecho no escrito; o servidor guarda a decisão)
    const r = await chefe(`/api/roteiros/${ROT}/comentarios/${de2[0].id}/aceitar`, { method: 'POST', body: '{}' });
    expect(r.status).toBe(200);
    expect(((await r.json()) as { comentario: Sugestao }).comentario.sugestao.decisao).toBe('aceita');
  });

  it('2. os itens irmãos da mesma arte ("X (RDP)" e "X (CRT)") mudam juntos, no card e no Trello', async () => {
    const { aberta, avisar, trello, chefe, ROT, producao } = await preparado({ artes: ['HOJE (RDP)', 'HOJE (CRT)', 'PAREDAO'], primeira: '', doc: comDoisTipos('HOJE'), aviso: true });
    const itens = (a: AbertaComMarca) => a.artesDoCard.flatMap((x) => x.itens ?? [x.nome]);
    expect(itens((await aberta()) as AbertaComMarca)).toEqual(['HOJE (RDP)', 'HOJE (CRT)', 'PAREDAO']);
    // do Trello: um item renomeado, o irmão acompanha (no PROMeiro e no Trello)
    trello.itens[0].name = 'AGORA (RDP)';
    await avisar(RENOMEOU('HOJE (RDP)', 'AGORA (RDP)'));
    let a = (await aberta()) as AbertaComMarca;
    expect(itens(a)).toEqual(['AGORA (RDP)', 'AGORA (CRT)', 'PAREDAO']);
    expect(trello.itens.map((i) => i.name)).toEqual(['AGORA (RDP)', 'AGORA (CRT)', 'PAREDAO']);
    expect(textoDasArtes((await (await chefe(`/api/roteiros/${ROT}`)).json()).doc)).toEqual(['AGORA', 'PAREDAO']);
    expect(a.artesDoCard.map((x) => [x.nome, !!x.mudou])).toEqual([
      ['AGORA', true],
      ['PAREDAO', false],
    ]);
    // da lista (a linha da arte de dois tipos): os dois itens
    const r = await chefe('/api/producoes/renomear-arte', { method: 'POST', body: JSON.stringify({ producao, arte: 'AGORA', nome: 'JA' }) });
    expect(r.status).toBe(200);
    a = (await aberta()) as AbertaComMarca;
    expect(itens(a)).toEqual(['JA (RDP)', 'JA (CRT)', 'PAREDAO']);
    expect(trello.itens.map((i) => i.name)).toEqual(['JA (RDP)', 'JA (CRT)', 'PAREDAO']);
    expect(textoDasArtes((await (await chefe(`/api/roteiros/${ROT}`)).json()).doc)).toEqual(['JA', 'PAREDAO']);
  });

  it('3. a marca "mudou no Trello" só some para quem é do card (designer, redator, editor) ou quem atribui arte', async () => {
    const { db, aberta, avisar, trello, como, ROT } = await preparado({ noTrello: 'AO VIVO HOJE XYZ', noTeable: 'AO VIVO HOJE XYZ', primeira: 'AO VIVO HOJE XYZ', aviso: true });
    darPapel(db, EDU, 'editor', 'Edu Editor');
    darPapel(db, DORA, 'redator', 'Dora Lima');
    await aberta();
    trello.itens[0].name = 'AO VIVO HOJE';
    await avisar(RENOMEOU('AO VIVO HOJE XYZ', 'AO VIVO HOJE'));
    const ver = async (email: string) => (await (await como(email)(`/api/roteiros/${ROT}/artes-mudadas`, { method: 'POST', body: '{}' })).json()) as { artes: { arte: string }[] };
    // quem só lê (o editor que não é deste card) vê a marca na revisão, mas ela fica
    expect((await ver(EDU)).artes.map((m) => m.arte)).toEqual(['AO VIVO HOJE']);
    expect(((await aberta()) as AbertaComMarca).artesDoCard[0].mudou).toBeTruthy();
    // a designer do card (mesmo sem atribuir arte) tira
    expect((await ver(DORA)).artes.map((m) => m.arte)).toEqual(['AO VIVO HOJE']);
    const a = (await aberta()) as AbertaComMarca;
    expect(a.artesDoCard.every((x) => !x.mudou)).toBe(true);
    expect(a.eventos.filter((e) => e.tipo === 'arte-vista').length).toBe(1);
  });

  it('4. a V2 que espera a revisão (o "herdado") também é reescrita, com a mesma marca', async () => {
    const { aberta, avisar, trello, chefe, enviar, roteiroDaProducao } = await preparado({ noTrello: 'AO VIVO HOJE XYZ', noTeable: 'AO VIVO HOJE XYZ', primeira: 'AO VIVO HOJE XYZ', escrito: true, aviso: true });
    await aberta();
    await enviar(docCom('AO VIVO HOJE XYZ'), 'envio364b', false);
    expect(roteiroDaProducao()).toBe('envio364b');
    trello.itens[0].name = 'AO VIVO HOJE';
    await avisar(RENOMEOU('AO VIVO HOJE XYZ', 'AO VIVO HOJE'));
    expect(textoDasArtes((await (await chefe('/api/roteiros/envio364b')).json()).doc)).toEqual(['AO VIVO HOJE', 'PAREDAO']);
    const a = (await aberta()) as AbertaComMarca;
    expect(a.artesDoCard.map((x) => [x.nome, x.mudou?.deOnde ?? null])).toEqual([
      ['AO VIVO HOJE', 'trello'],
      ['PAREDAO', null],
    ]);
    const vistas = (await (await chefe('/api/roteiros/envio364b/artes-mudadas', { method: 'POST', body: '{}' })).json()) as { artes: { arte: string }[] };
    expect(vistas.artes.map((m) => m.arte)).toEqual(['AO VIVO HOJE']);
  });

  it('5. renomear na lista da própria revisão não deixa a marca; no card aberto, deixa', async () => {
    const { aberta, chefe, producao } = await preparado({ noTrello: 'PRIMEIRA', noTeable: 'PRIMEIRA', primeira: 'PRIMEIRA' });
    await aberta();
    const renomear = (corpo: Record<string, unknown>) => chefe('/api/producoes/renomear-arte', { method: 'POST', body: JSON.stringify({ producao, ...corpo }) });
    expect((await renomear({ arte: 'PRIMEIRA', nome: 'SEGUNDA', daRevisao: true })).status).toBe(200);
    expect(((await aberta()) as AbertaComMarca).artesDoCard.find((x) => x.nome === 'SEGUNDA')?.mudou).toBeUndefined();
    expect((await renomear({ arte: 'SEGUNDA', nome: 'TERCEIRA' })).status).toBe(200);
    expect(((await aberta()) as AbertaComMarca).artesDoCard.find((x) => x.nome === 'TERCEIRA')?.mudou).toMatchObject({ deOnde: 'lista' });
  });

  it('6. o fogo acompanha o nome novo: na lista, no Trello e no roteiro (meta.complexidade)', async () => {
    const { aberta, avisar, trello, chefe, ROT, producao, db } = await preparado({ noTrello: 'PRIMEIRA', noTeable: 'PRIMEIRA', primeira: 'PRIMEIRA', aviso: true });
    await aberta();
    expect((await chefe('/api/producoes/fogo', { method: 'POST', body: JSON.stringify({ producao, arte: 'PRIMEIRA', nivel: 3 }) })).status).toBe(200);
    const complexidade = () => JSON.parse(String(db.prepare('SELECT meta FROM roteiros WHERE id = ?').get(ROT).meta)).complexidade;
    expect(complexidade()).toEqual({ PRIMEIRA: 3 });
    // da lista
    expect((await chefe('/api/producoes/renomear-arte', { method: 'POST', body: JSON.stringify({ producao, arte: 'PRIMEIRA', nome: 'SEGUNDA' }) })).status).toBe(200);
    expect(complexidade()).toEqual({ SEGUNDA: 3 });
    expect(((await aberta()) as AbertaComMarca).artesDoCard.find((x) => x.nome === 'SEGUNDA')?.fogo).toBe(3);
    // do Trello
    trello.itens[0].name = 'TERCEIRA';
    await avisar(RENOMEOU('SEGUNDA', 'TERCEIRA'));
    expect(complexidade()).toEqual({ TERCEIRA: 3 });
    expect(((await aberta()) as AbertaComMarca).artesDoCard.find((x) => x.nome === 'TERCEIRA')?.fogo).toBe(3);
  });

  it('7. o designer do card marca e desmarca sem a permissão de atribuir arte; apagar e incluir, não', async () => {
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
    expect((await naArte(DORA, { arte: 'PAREDAO', acao: 'apagar' })).status).toBe(403);
    expect((await naArte(DORA, { arte: 'NOVA', acao: 'incluir' })).status).toBe(403);
    // quem não é do card, não
    expect((await naArte(EDU, { arte: 'PRIMEIRA', acao: 'marcar' })).status).toBe(403);
  });

  it('8. a arte que só existe no card (ou na dúvida): o renomear avisa "só no card: não está no roteiro"', async () => {
    const { aberta, chefe, producao } = await preparado({ artes: ['PRIMEIRA', 'PAREDAO', 'SO DO CARD'], primeira: 'PRIMEIRA' });
    await aberta();
    const r = await chefe('/api/producoes/renomear-arte', { method: 'POST', body: JSON.stringify({ producao, arte: 'SO DO CARD', nome: 'SO NO CARD' }) });
    expect(r.status).toBe(200);
    expect(await r.json()).toMatchObject({ soNoCard: true });
    const r2 = await chefe('/api/producoes/renomear-arte', { method: 'POST', body: JSON.stringify({ producao, arte: 'PRIMEIRA', nome: 'SEGUNDA' }) });
    expect(((await r2.json()) as { soNoCard?: boolean }).soNoCard).toBeUndefined();
  });
});

describe('as flags do #364 decididas (#367)', () => {
  it('3. renomear pela lista (do card ou da revisão) também vira sugestão ao escrito do redator; o reenvio antes de aceitar não a desfaz', async () => {
    const { aberta, chefe, producao, ROT, enviar, roteiroDaProducao } = await preparado({ noTrello: 'AO VIVO HOJE XYZ', noTeable: 'AO VIVO HOJE XYZ', primeira: 'AO VIVO HOJE XYZ', escrito: true });
    await aberta();
    const renomear = (corpo: Record<string, unknown>) => chefe('/api/producoes/renomear-arte', { method: 'POST', body: JSON.stringify({ producao, ...corpo }) });
    expect((await renomear({ arte: 'AO VIVO HOJE XYZ', nome: 'AO VIVO HOJE' })).status).toBe(200);
    // a cópia da fila mudou; o escrito, não: ele recebe a sugestão, com quem renomeou e de onde
    expect(textoDasArtes((await (await chefe('/api/roteiros/envio364a')).json()).doc)).toEqual(['AO VIVO HOJE', 'PAREDAO']);
    expect(textoDasArtes((await (await chefe(`/api/roteiros/${ROT}`)).json()).doc)).toEqual(['AO VIVO HOJE XYZ', 'PAREDAO']);
    const sugestoes = async () => ((await (await chefe(`/api/roteiros/${ROT}/comentarios`)).json()) as { comentarios: Sugestao[] }).comentarios.filter((c) => c.sugestao);
    expect((await sugestoes()).map((x) => [x.autor.nome, x.papel, x.ancora.trecho, x.sugestao.texto, x.sugestao.decisao])).toEqual([['Chefe Designer', 'Card', 'AO VIVO HOJE XYZ', 'AO VIVO HOJE', null]]);
    // da lista da própria revisão: a mesma sugestão, com o nome novo
    expect((await renomear({ arte: 'AO VIVO HOJE', nome: 'AO VIVO AGORA', daRevisao: true })).status).toBe(200);
    expect((await sugestoes()).map((x) => [x.ancora.trecho, x.sugestao.texto])).toEqual([['AO VIVO HOJE XYZ', 'AO VIVO AGORA']]);
    // o reenvio antes de aceitar sai com o nome da lista
    await enviar(docCom('AO VIVO HOJE XYZ'), 'envio367b', false);
    expect(roteiroDaProducao()).toBe('envio367b');
    expect(textoDasArtes((await (await chefe('/api/roteiros/envio367b')).json()).doc)).toEqual(['AO VIVO AGORA', 'PAREDAO']);
  });

  it('5. a versão nova subida por arquivo (herdarDe) recebe os nomes corrigidos no Trello que ainda não tinha, com a marca "mudou"', async () => {
    const { aberta, avisar, trello, chefe, roteiroDaProducao, ROT } = await preparado({ noTrello: 'AO VIVO HOJE XYZ', noTeable: 'AO VIVO HOJE XYZ', primeira: 'AO VIVO HOJE XYZ', aviso: true });
    await aberta();
    trello.itens[0].name = 'AO VIVO HOJE';
    await avisar(RENOMEOU('AO VIVO HOJE XYZ', 'AO VIVO HOJE'));
    // a marca do Trello no roteiro de antes já foi vista
    expect((await chefe(`/api/roteiros/${ROT}/artes-mudadas`, { method: 'POST', body: '{}' })).status).toBe(200);
    expect(((await aberta()) as AbertaComMarca).artesDoCard.every((x) => !x.mudou)).toBe(true);
    // a versão nova, feita do arquivo de antes, ainda diz o nome de antes
    const NOVO = 'rotbbb367v2';
    const meta = { claquete: 'BBB FICTICIO 02/12 RJ', titulo: 'BBB', programa: 'BBB Fictício', dataExibicao: new Date(Date.now() + DIA).toISOString().slice(0, 10), praca: 'RJ', status: 'rascunho' };
    expect((await chefe(`/api/roteiros/${NOVO}`, { method: 'PUT', body: JSON.stringify({ roteiro: { id: NOVO, meta, doc: docCom('AO VIVO HOJE XYZ'), revisao: 1, criadoEm: ha(0), atualizadoEm: ha(0), publico: true }, nArtes: 2 }) })).status).toBe(200);
    const r = await chefe(`/api/roteiros/${NOVO}/trello`, { method: 'POST', body: JSON.stringify({ herdarDe: ROT }) });
    expect(await r.json()).toEqual({ herdado: true });
    expect(roteiroDaProducao()).toBe(NOVO);
    expect(textoDasArtes((await (await chefe(`/api/roteiros/${NOVO}`)).json()).doc)).toEqual(['AO VIVO HOJE', 'PAREDAO']);
    const a = (await aberta()) as AbertaComMarca;
    expect(a.artesDoCard.map((x) => [x.nome, x.mudou?.deOnde ?? null, x.mudou?.antes ?? null])).toEqual([
      ['AO VIVO HOJE', 'trello', 'AO VIVO HOJE XYZ'],
      ['PAREDAO', null, null],
    ]);
  });

  it('#369: a versão nova subida por arquivo também recebe o nome renomeado pela lista do card, com a marca "mudou"', async () => {
    const { aberta, chefe, producao, roteiroDaProducao, ROT } = await preparado({ noTrello: 'AO VIVO HOJE XYZ', noTeable: 'AO VIVO HOJE XYZ', primeira: 'AO VIVO HOJE XYZ' });
    await aberta();
    expect((await chefe('/api/producoes/renomear-arte', { method: 'POST', body: JSON.stringify({ producao, arte: 'AO VIVO HOJE XYZ', nome: 'AO VIVO HOJE' }) })).status).toBe(200);
    expect((await chefe(`/api/roteiros/${ROT}/artes-mudadas`, { method: 'POST', body: '{}' })).status).toBe(200);
    const NOVO = 'rotbbb369v2';
    const meta = { claquete: 'BBB FICTICIO 02/12 RJ', titulo: 'BBB', programa: 'BBB Fictício', dataExibicao: new Date(Date.now() + DIA).toISOString().slice(0, 10), praca: 'RJ', status: 'rascunho' };
    expect((await chefe(`/api/roteiros/${NOVO}`, { method: 'PUT', body: JSON.stringify({ roteiro: { id: NOVO, meta, doc: docCom('AO VIVO HOJE XYZ'), revisao: 1, criadoEm: ha(0), atualizadoEm: ha(0), publico: true }, nArtes: 2 }) })).status).toBe(200);
    expect(await (await chefe(`/api/roteiros/${NOVO}/trello`, { method: 'POST', body: JSON.stringify({ herdarDe: ROT }) })).json()).toEqual({ herdado: true });
    expect(roteiroDaProducao()).toBe(NOVO);
    expect(textoDasArtes((await (await chefe(`/api/roteiros/${NOVO}`)).json()).doc)).toEqual(['AO VIVO HOJE', 'PAREDAO']);
    const a = (await aberta()) as AbertaComMarca;
    expect(a.artesDoCard.map((x) => [x.nome, x.mudou?.deOnde ?? null, x.mudou?.antes ?? null])).toEqual([
      ['AO VIVO HOJE', 'lista', 'AO VIVO HOJE XYZ'],
      ['PAREDAO', null, null],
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

  it('#369: renomear a arte com o endereço espalhado (pela lista ou pelo Trello) reescreve só a versão, na marca dela', async () => {
    const versao = (t: string, id: string) => ({ type: 'text', text: t, marks: [{ type: 'arte', attrs: { id, subtipo: '', grupo: 'g1', sugerido: false } }] });
    const doc = { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'LOC: ' }, versao('VEJA EM EXEMPLO.COM/BBB AMANHÃ', 'a1'), { type: 'text', text: '/' }, versao('HOJE', 'a2')] }, P('LOC: E O '), P(['PAREDAO', 'a3'])] };
    const { aberta, avisar, trello, chefe, ROT, producao } = await preparado({ artes: ['VEJA EM EXEMPLO.COM/BBB AMANHÃ', 'VEJA EM EXEMPLO.COM/BBB HOJE', 'PAREDAO'], primeira: '', doc, aviso: true });
    expect((await aberta()).artesDoCard.map((a) => a.nome)).toEqual(['VEJA EM EXEMPLO.COM/BBB AMANHÃ', 'VEJA EM EXEMPLO.COM/BBB HOJE', 'PAREDAO']);
    const marcas = async () => textoDasArtes((await (await chefe(`/api/roteiros/${ROT}`)).json()).doc);
    // pela lista
    expect((await chefe('/api/producoes/renomear-arte', { method: 'POST', body: JSON.stringify({ producao, arte: 'VEJA EM EXEMPLO.COM/BBB HOJE', nome: 'VEJA EM EXEMPLO.COM/BBB HOJE 22H' }) })).status).toBe(200);
    expect(await marcas()).toEqual(['VEJA EM EXEMPLO.COM/BBB AMANHÃ', 'HOJE 22H', 'PAREDAO']);
    expect((await aberta()).artesDoCard.map((a) => a.nome)).toEqual(['VEJA EM EXEMPLO.COM/BBB AMANHÃ', 'VEJA EM EXEMPLO.COM/BBB HOJE 22H', 'PAREDAO']);
    // pelo Trello
    trello.itens[1].name = 'VEJA EM EXEMPLO.COM/BBB AGORA';
    await avisar(RENOMEOU('VEJA EM EXEMPLO.COM/BBB HOJE 22H', 'VEJA EM EXEMPLO.COM/BBB AGORA', 'acao369a', ha(0.01), 'item2'));
    expect(await marcas()).toEqual(['VEJA EM EXEMPLO.COM/BBB AMANHÃ', 'AGORA', 'PAREDAO']);
    const a = (await aberta()) as AbertaComMarca;
    expect(a.artesDoCard.map((x) => [x.nome, x.mudou?.deOnde ?? null])).toEqual([
      ['VEJA EM EXEMPLO.COM/BBB AMANHÃ', null],
      ['VEJA EM EXEMPLO.COM/BBB AGORA', 'trello'],
      ['PAREDAO', null],
    ]);
  });
});

describe('a origem certa e os ajustes do #369 (#371)', () => {
  type Versao = { motivo: string };
  const versoes = async (chefe: (c: string) => Promise<Response>, id: string) => ((await (await chefe(`/api/roteiros/${id}/versoes`)).json()) as Versao[]).map((v) => v.motivo);

  it('o histórico do texto diz de onde veio o renomeio: na lista do card, na lista da revisão ou no Trello', async () => {
    const { aberta, avisar, trello, chefe, ROT, producao } = await preparado({ noTrello: 'PRIMEIRA', noTeable: 'PRIMEIRA', primeira: 'PRIMEIRA', aviso: true });
    await aberta();
    const renomear = (corpo: Record<string, unknown>) => chefe('/api/producoes/renomear-arte', { method: 'POST', body: JSON.stringify({ producao, ...corpo }) });
    expect((await renomear({ arte: 'PRIMEIRA', nome: 'SEGUNDA' })).status).toBe(200);
    expect((await renomear({ arte: 'SEGUNDA', nome: 'TERCEIRA', daRevisao: true })).status).toBe(200);
    trello.itens[0].name = 'QUARTA';
    await avisar(RENOMEOU('TERCEIRA', 'QUARTA', 'acao371a'));
    const motivos = await versoes(chefe, ROT);
    expect(motivos).toContain('mudou a arte na lista do card: PRIMEIRA → SEGUNDA');
    expect(motivos).toContain('mudou a arte na lista da revisão: SEGUNDA → TERCEIRA');
    expect(motivos).toContain('mudou a arte no Trello: TERCEIRA → QUARTA');
  });

  it('a sugestão ao escrito diz de onde veio: a lista da revisão tem o papel dela', async () => {
    const { aberta, chefe, producao, ROT } = await preparado({ noTrello: 'AO VIVO HOJE XYZ', noTeable: 'AO VIVO HOJE XYZ', primeira: 'AO VIVO HOJE XYZ', escrito: true });
    await aberta();
    expect((await chefe('/api/producoes/renomear-arte', { method: 'POST', body: JSON.stringify({ producao, arte: 'AO VIVO HOJE XYZ', nome: 'AO VIVO HOJE', daRevisao: true }) })).status).toBe(200);
    const sugestoes = ((await (await chefe(`/api/roteiros/${ROT}/comentarios`)).json()) as { comentarios: Sugestao[] }).comentarios.filter((c) => c.sugestao);
    expect(sugestoes.map((x) => [x.papel, x.ancora.trecho, x.sugestao.texto])).toEqual([['Revisão', 'AO VIVO HOJE XYZ', 'AO VIVO HOJE']]);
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

  it('#369: o segundo renomeio atualiza a sugestão aberta achada pela marca da versão', async () => {
    const { aberta, chefe, producao, ROT } = await preparado({ artes: ['VEJA EM EXEMPLO.COM/BBB AMANHÃ', 'VEJA EM EXEMPLO.COM/BBB HOJE', 'PAREDAO'], primeira: '', doc: comEndereco(), escrito: true });
    await aberta();
    const renomear = (arte: string, nome: string) => chefe('/api/producoes/renomear-arte', { method: 'POST', body: JSON.stringify({ producao, arte, nome }) });
    expect((await renomear('VEJA EM EXEMPLO.COM/BBB HOJE', 'VEJA EM EXEMPLO.COM/BBB HOJE 22H')).status).toBe(200);
    const sugestoes = async () => ((await (await chefe(`/api/roteiros/${ROT}/comentarios`)).json()) as { comentarios: Sugestao[] }).comentarios.filter((c) => c.sugestao);
    expect((await sugestoes()).map((x) => [x.ancora.trecho, x.sugestao.texto])).toEqual([['HOJE', 'HOJE 22H']]);
    expect((await renomear('VEJA EM EXEMPLO.COM/BBB HOJE 22H', 'VEJA EM EXEMPLO.COM/BBB HOJE 23H')).status).toBe(200);
    expect((await sugestoes()).map((x) => [x.ancora.trecho, x.sugestao.texto])).toEqual([['HOJE', 'HOJE 23H']]);
  });

  it('#369: a sugestão guarda o id da marca: o reenvio troca só aquela marca, não outra com o mesmo texto', async () => {
    const doc = comEndereco('HOJE', [P('LOC: E '), P(['HOJE', 'a4'])]);
    const { aberta, chefe, producao, ROT, enviar } = await preparado({ artes: ['VEJA EM EXEMPLO.COM/BBB AMANHÃ', 'VEJA EM EXEMPLO.COM/BBB HOJE', 'PAREDAO', 'HOJE'], primeira: '', doc, escrito: true });
    await aberta();
    expect((await chefe('/api/producoes/renomear-arte', { method: 'POST', body: JSON.stringify({ producao, arte: 'VEJA EM EXEMPLO.COM/BBB HOJE', nome: 'VEJA EM EXEMPLO.COM/BBB HOJE 22H' }) })).status).toBe(200);
    // o reenvio antes de aceitar: só a marca da versão leva o nome novo; a outra "HOJE" fica
    await enviar(doc, 'envio371c', false);
    expect(textoDasArtes((await (await chefe('/api/roteiros/envio371c')).json()).doc)).toEqual(['VEJA EM EXEMPLO.COM/BBB AMANHÃ', 'HOJE 22H', 'PAREDAO', 'HOJE']);
    expect(ROT).toBeTruthy();
  });
});

type ArteComFora = { nome: string; itens?: string[]; soNoCard?: boolean };
describe('#372: o "+ arte" para a arte fora do texto (QR Code, a proposta da arte)', () => {
  const QR = 'QR CODE EXEMPLO.COM';
  const fora = async (aberta: () => Promise<Aberta>) => ((await aberta()).artesDoCard as ArteComFora[]).map((a) => [a.nome, !!a.soNoCard]);

  it('incluída: vai ao card, ao checklist do Trello e ao Teable, com "fora do texto", e não conta como alteração', async () => {
    const { aberta, naArte, trello, teable } = await preparado({ noTrello: 'PRIMEIRA', noTeable: 'PRIMEIRA', primeira: 'PRIMEIRA' });
    expect(await fora(aberta)).toEqual([
      ['PRIMEIRA', false],
      ['PAREDAO', false],
    ]);
    await naArte({ arte: QR, acao: 'incluir' });
    expect(await fora(aberta)).toEqual([
      ['PRIMEIRA', false],
      ['PAREDAO', false],
      [QR, true],
    ]);
    expect(trello.itens.map((i) => i.name)).toEqual(['PRIMEIRA', 'PAREDAO', QR]);
    expect(teable.fields).toMatchObject({ artes: `PRIMEIRA | PAREDAO | ${QR}`, artes_quantidade: 3 });
    // não é alteração: sem o prefixo, na lista do pedido, e sem a etiqueta automática "Alteração"
    const a = await aberta();
    expect(a.eventos.filter((e) => e.tipo === 'arte-incluida').map((e) => e.depois)).toEqual([QR]);
    expect(a.eventos.some((e) => e.tipo === 'etiqueta')).toBe(false);
  });

  it('sobrevive à releitura e ao reenvio (V2), sem a pergunta "saiu do texto"; marcada no texto, a etiqueta sai', async () => {
    const { aberta, naArte, revisar, roteiroDaProducao, enviar, enviarDaRevisao } = await preparado({ noTrello: 'PRIMEIRA', noTeable: 'PRIMEIRA', primeira: 'PRIMEIRA', escrito: true });
    await aberta();
    await naArte({ arte: QR, acao: 'incluir' });
    // a releitura: a revisão muda uma arte do texto
    await revisar(roteiroDaProducao(), docCom('PRIMEIRA VEZ'));
    let a = await aberta();
    expect(a.artesDoCard.map((x) => x.nome)).toEqual(['PRIMEIRA VEZ', 'PAREDAO', QR]);
    expect(a.foraDoTexto).toEqual([]);
    // o reenvio (V2), enviado pela revisão ao card que já existe
    await enviar(docCom('PRIMEIRA VEZ'), 'envio372b', false);
    await enviarDaRevisao('envio372b');
    a = await aberta();
    expect(await fora(aberta)).toEqual([
      ['PRIMEIRA VEZ', false],
      ['PAREDAO', false],
      [QR, true],
    ]);
    expect(a.foraDoTexto).toEqual([]);
    // marcada no texto, a etiqueta sai (e a arte não entra de novo)
    await revisar(roteiroDaProducao(), { type: 'doc', content: [...docCom('PRIMEIRA VEZ').content!, P([QR, 'a3'])] });
    expect(await fora(aberta)).toEqual([
      ['PRIMEIRA VEZ', false],
      ['PAREDAO', false],
      [QR, false],
    ]);
  });
});

type Riscado = { arte: string; antes: string; deOnde: string };
describe('#377: o riscado para todos e o desfazer que limpa', () => {
  const ver = async (como: (e: string) => (c: string, i?: RequestInit) => Promise<Response>, email: string, ROT: string) =>
    ((await (await como(email)(`/api/roteiros/${ROT}/artes-mudadas`, { method: 'POST', body: '{}' })).json()) as { artes: Riscado[] }).artes.map((m) => [m.arte, m.antes, m.deOnde]);

  it('a renomeada na lista da revisão fica guardada: outra pessoa e quem abrir depois recebem o riscado, sem a marca "mudou"', async () => {
    const { db, aberta, chefe, como, producao, ROT } = await preparado({ noTrello: 'PRIMEIRA', noTeable: 'PRIMEIRA', primeira: 'PRIMEIRA' });
    darPapel(db, DORA, 'redator', 'Dora Lima');
    await aberta();
    const renomear = (corpo: Record<string, unknown>) => chefe('/api/producoes/renomear-arte', { method: 'POST', body: JSON.stringify({ producao, ...corpo }) });
    expect((await renomear({ arte: 'PRIMEIRA', nome: 'SEGUNDA', daRevisao: true })).status).toBe(200);
    // a outra pessoa na sala (o aviso das Produções faz a página pedir de novo) e quem abre depois, mais de uma vez
    expect(await ver(como, DORA, ROT)).toEqual([['SEGUNDA', 'PRIMEIRA', 'revisao']]);
    expect(await ver(como, CHEFE, ROT)).toEqual([['SEGUNDA', 'PRIMEIRA', 'revisao']]);
    expect(await ver(como, DORA, ROT)).toEqual([['SEGUNDA', 'PRIMEIRA', 'revisao']]);
    // sem a marca "mudou" no card, e ver o riscado não é "arte-vista"
    const a = (await aberta()) as AbertaComMarca;
    expect(a.artesDoCard.every((x) => !x.mudou)).toBe(true);
    expect(a.eventos.some((e) => e.tipo === 'arte-vista')).toBe(false);
    // renomear de novo guarda o nome de antes do primeiro
    expect((await renomear({ arte: 'SEGUNDA', nome: 'TERCEIRA', daRevisao: true })).status).toBe(200);
    expect(await ver(como, DORA, ROT)).toEqual([['TERCEIRA', 'PRIMEIRA', 'revisao']]);
  });

  it('o desfazer que volta ao nome que o texto já tinha tira o riscado e a marca "mudou", sem marca nova', async () => {
    const { aberta, chefe, como, producao, ROT } = await preparado({ noTrello: 'PRIMEIRA', noTeable: 'PRIMEIRA', primeira: 'PRIMEIRA' });
    await aberta();
    const renomear = (corpo: Record<string, unknown>) => chefe('/api/producoes/renomear-arte', { method: 'POST', body: JSON.stringify({ producao, ...corpo }) });
    // a lista da revisão
    expect((await renomear({ arte: 'PRIMEIRA', nome: 'SEGUNDA', daRevisao: true })).status).toBe(200);
    expect((await renomear({ arte: 'SEGUNDA', nome: 'PRIMEIRA', daRevisao: true, desfazer: true })).status).toBe(200);
    expect(await ver(como, EDU, ROT)).toEqual([]);
    // a lista do card (e a caixinha do desfazer, o mesmo pedido)
    expect((await renomear({ arte: 'PRIMEIRA', nome: 'SEGUNDA' })).status).toBe(200);
    expect(((await aberta()) as AbertaComMarca).artesDoCard.find((x) => x.nome === 'SEGUNDA')?.mudou).toMatchObject({ deOnde: 'lista' });
    expect((await renomear({ arte: 'SEGUNDA', nome: 'PRIMEIRA', desfazer: true })).status).toBe(200);
    expect(((await aberta()) as AbertaComMarca).artesDoCard.every((x) => !x.mudou)).toBe(true);
    expect(await ver(como, EDU, ROT)).toEqual([]);
    // a marca já vista (saiu ao abrir) e o desfazer depois: o texto volta ao nome que tinha visto, sem marca nova
    expect((await renomear({ arte: 'PRIMEIRA', nome: 'SEGUNDA' })).status).toBe(200);
    expect(await ver(como, CHEFE, ROT)).toEqual([['SEGUNDA', 'PRIMEIRA', 'lista']]);
    expect((await renomear({ arte: 'SEGUNDA', nome: 'PRIMEIRA', desfazer: true })).status).toBe(200);
    expect(((await aberta()) as AbertaComMarca).artesDoCard.every((x) => !x.mudou)).toBe(true);
    expect(await ver(como, EDU, ROT)).toEqual([]);
  });

  const versao = (t: string, id: string) => ({ type: 'text', text: t, marks: [{ type: 'arte', attrs: { id, subtipo: '', grupo: 'g1', sugerido: false } }] });
  const comEndereco = (extra: No[] = []): No => ({ type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'LOC: ' }, versao('VEJA EM EXEMPLO.COM/BBB AMANHÃ', 'a1'), { type: 'text', text: '/' }, versao('HOJE', 'a2')] } as No, P('LOC: E O '), P(['PAREDAO', 'a3']), ...extra] });

  it('"qual arte é esta?": o texto com a versão "HOJE" e uma arte "HOJE" só dela pergunta, e não renomeia sozinho', async () => {
    const { aberta, trello, apontar } = await preparado({ artes: ['VEJA EM EXEMPLO.COM/BBB AMANHÃ', 'HOJE', 'PAREDAO'], primeira: '', doc: comEndereco([P('LOC: E '), P(['HOJE', 'a4'])]) });
    const a = await aberta();
    expect(a.artesDoCard.map((x) => x.nome)).toEqual(['VEJA EM EXEMPLO.COM/BBB AMANHÃ', 'HOJE', 'PAREDAO']);
    expect(trello.itens.map((i) => i.name)).toEqual(['VEJA EM EXEMPLO.COM/BBB AMANHÃ', 'HOJE', 'PAREDAO']);
    expect(a.eventos.some((e) => e.tipo === 'arte-renomeada')).toBe(false);
    expect(a.artesEmDuvida.map((d) => [d.texto, d.opcoes])).toEqual([['VEJA EM EXEMPLO.COM/BBB HOJE', ['HOJE']]]);
    // a resposta: o item do card é a versão da arte com o endereço
    const r = await apontar({ texto: 'VEJA EM EXEMPLO.COM/BBB HOJE', arte: 'HOJE' });
    expect(r.aberta.artesDoCard.map((x) => x.nome)).toEqual(['VEJA EM EXEMPLO.COM/BBB AMANHÃ', 'VEJA EM EXEMPLO.COM/BBB HOJE', 'PAREDAO']);
    expect(r.aberta.artesEmDuvida).toEqual([]);
  });

  it('o escrito guarda o id real da marca: inserir parágrafos antes dela não muda o id, e o reenvio acha a marca por ele', async () => {
    // o trecho do tipo arte sem a marca (o texto gravado antes da folha cobrir o trecho)
    const trecho = (t: string): No => ({ type: 'paragraph', attrs: { tipo: 'arte' }, content: [{ type: 'text', text: t }] } as No);
    const doc: No = { type: 'doc', content: [P('LOC: HOJE TEM'), trecho('AO VIVO HOJE XYZ'), P('LOC: E O '), P(['PAREDAO', 'a2'])] };
    const { aberta, chefe, producao, ROT, enviar } = await preparado({ noTrello: 'AO VIVO HOJE XYZ', noTeable: 'AO VIVO HOJE XYZ', primeira: '', escrito: true, doc });
    await aberta();
    expect((await chefe('/api/producoes/renomear-arte', { method: 'POST', body: JSON.stringify({ producao, arte: 'AO VIVO HOJE XYZ', nome: 'AO VIVO AGORA' }) })).status).toBe(200);
    type ComId = { ancora: { trecho: string; arte?: string }; sugestao: { texto: string } };
    const [s] = ((await (await chefe(`/api/roteiros/${ROT}/comentarios`)).json()) as { comentarios: (ComId & { sugestao?: unknown })[] }).comentarios.filter((c) => c.sugestao);
    // um id real, e não o número do parágrafo; o escrito guarda a marca com ele
    expect(s.ancora.arte).toBeTruthy();
    expect(s.ancora.arte).not.toMatch(/^arte-do-trecho-/);
    const escrito = (await (await chefe(`/api/roteiros/${ROT}`)).json()) as { doc: { content: No[] } };
    const marca = (escrito.doc.content[1].content ?? [])[0].marks as { type: string; attrs: { id: string } }[];
    expect(marca?.find((m) => m.type === 'arte')?.attrs.id).toBe(s.ancora.arte);
    // o redator insere parágrafos antes (outro trecho com o mesmo nome, ainda sem a marca); o reenvio troca só a marca dela
    const depois: No = { type: 'doc', content: [P('LOC: ABERTURA'), trecho('AO VIVO HOJE XYZ'), ...escrito.doc.content] };
    await enviar(depois, 'envio377e', false);
    expect(textoDasArtes((await (await chefe('/api/roteiros/envio377e')).json()).doc)).toEqual(['AO VIVO HOJE XYZ', 'AO VIVO AGORA', 'PAREDAO']);
  });
});

describe('#387: o riscado até o envio, "é a outra" e o id da marca no Enviar', () => {
  const ver = async (como: (e: string) => (c: string, i?: RequestInit) => Promise<Response>, email: string, id: string) =>
    ((await (await como(email)(`/api/roteiros/${id}/artes-mudadas`, { method: 'POST', body: '{}' })).json()) as { artes: Riscado[] }).artes.map((m) => [m.arte, m.antes, m.deOnde]);

  it('o riscado da lista da revisão sai quando a revisão envia: a versão seguinte chega limpa', async () => {
    const { aberta, chefe, como, producao, enviar, enviarDaRevisao, roteiroDaProducao } = await preparado({ noTrello: 'PRIMEIRA', noTeable: 'PRIMEIRA', primeira: 'PRIMEIRA', escrito: true });
    await aberta();
    // a V2 espera a revisão (o "herdado"); a revisão renomeia na lista dela
    await enviar(docCom('PRIMEIRA'), 'envio387b', false);
    expect(roteiroDaProducao()).toBe('envio387b');
    expect((await chefe('/api/producoes/renomear-arte', { method: 'POST', body: JSON.stringify({ producao, arte: 'PRIMEIRA', nome: 'SEGUNDA', daRevisao: true }) })).status).toBe(200);
    expect(await ver(como, EDU, 'envio387b')).toEqual([['SEGUNDA', 'PRIMEIRA', 'revisao']]);
    // até o envio, o riscado fica; a revisão envia, e ele sai
    await enviarDaRevisao('envio387b');
    expect(await ver(como, EDU, 'envio387b')).toEqual([]);
    // a V3 chega sem o riscado
    await enviar(docCom('SEGUNDA'), 'envio387c', false);
    expect(roteiroDaProducao()).toBe('envio387c');
    expect(await ver(como, EDU, 'envio387c')).toEqual([]);
  });

  it('o riscado sai também no envio da revisão que cria o card (o "enviar de novo")', async () => {
    const { aberta, chefe, como, producao, ROT } = await preparado({ noTrello: 'PRIMEIRA', noTeable: 'PRIMEIRA', primeira: 'PRIMEIRA' });
    await aberta();
    expect((await chefe('/api/producoes/renomear-arte', { method: 'POST', body: JSON.stringify({ producao, arte: 'PRIMEIRA', nome: 'SEGUNDA', daRevisao: true }) })).status).toBe(200);
    expect(await ver(como, EDU, ROT)).toEqual([['SEGUNDA', 'PRIMEIRA', 'revisao']]);
    const r = await chefe(`/api/roteiros/${ROT}/trello`, { method: 'POST', body: JSON.stringify({ deNovo: true }) });
    expect(r.status).toBe(200);
    expect(await ver(como, EDU, ROT)).toEqual([]);
  });

  const versao = (t: string, id: string) => ({ type: 'text', text: t, marks: [{ type: 'arte', attrs: { id, subtipo: '', grupo: 'g1', sugerido: false } }] });
  const comEndereco = (extra: No[] = []): No => ({ type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'LOC: ' }, versao('VEJA EM EXEMPLO.COM/BBB AMANHÃ', 'a1'), { type: 'text', text: '/' }, versao('HOJE', 'a2')] } as No, P('LOC: E O '), P(['PAREDAO', 'a3']), ...extra] });

  it('"é a outra" dispensa a pergunta sem renomear nada; a leitura seguinte não pergunta de novo; o desfazer a traz de volta', async () => {
    const { aberta, trello, apontar } = await preparado({ artes: ['VEJA EM EXEMPLO.COM/BBB AMANHÃ', 'HOJE', 'PAREDAO'], primeira: '', doc: comEndereco([P('LOC: E '), P(['HOJE', 'a4'])]) });
    const a = await aberta();
    const duvida = a.artesEmDuvida[0] as Duvida & { daVersao?: boolean };
    expect([duvida.texto, duvida.opcoes, duvida.daVersao]).toEqual(['VEJA EM EXEMPLO.COM/BBB HOJE', ['HOJE'], true]);
    const r = await apontar({ texto: duvida.texto, arte: 'HOJE', outra: true });
    expect(r.aberta.artesEmDuvida).toEqual([]);
    expect(r.aberta.artesDoCard.map((x) => x.nome)).toEqual(['VEJA EM EXEMPLO.COM/BBB AMANHÃ', 'HOJE', 'PAREDAO']);
    expect(trello.itens.map((i) => i.name)).toEqual(['VEJA EM EXEMPLO.COM/BBB AMANHÃ', 'HOJE', 'PAREDAO']);
    expect(r.aberta.eventos.some((e) => e.tipo === 'arte-renomeada')).toBe(false);
    // a releitura do card não faz a pergunta de novo
    expect((await aberta()).artesEmDuvida).toEqual([]);
    // o desfazer traz a pergunta de volta, e nada mudou de nome
    const d = await apontar({ texto: duvida.texto, arte: 'HOJE', outra: true, desfazer: true });
    expect(d.aberta.artesEmDuvida.map((x) => [x.texto, x.opcoes])).toEqual([['VEJA EM EXEMPLO.COM/BBB HOJE', ['HOJE']]]);
    expect(d.aberta.artesDoCard.map((x) => x.nome)).toEqual(['VEJA EM EXEMPLO.COM/BBB AMANHÃ', 'HOJE', 'PAREDAO']);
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
