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

/* A arte é um dado só (#337, #338), pela API, com o Trello e o Teable de mentira. O caso do BBB: o item do card foi
   corrigido no Trello ("AO VIVO HOJE XYZ (BBB)") e o texto do roteiro tira o "XYZ". Antes, a regra do #255 pulava a arte
   sem avisar (o nome do card não era o do texto) e a mudança se perdia. Agora vence quem mudou por último: o card, a
   lista, o checklist do Trello e a coluna do Teable ficam iguais, com um evento na linha do tempo que diz quem, de onde e
   o antes e o depois. E o reenvio (V2 ou letra) continua ligado ao card. */

const DIA = 86_400_000;
const ha = (n: number) => new Date(Date.now() - n * DIA).toISOString();
const CARD = 'c0ffee000000000000000338';
const CHEFE = 'chefe@empresa.com';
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
type Aberta = { artesDoCard: { nome: string; origem?: string }[]; foraDoTexto: string[]; artesEmDuvida: Duvida[]; eventos: Evento[] };

/**
 * O card do BBB, com o Roteiro, o card no Trello falso e a linha na produção da arte do Teable falso.
 * @param noTrello o nome da primeira arte no checklist do card (a segunda é PAREDAO); `artes` dá a lista inteira
 * @param noTeable o nome dela na coluna das artes do Teable (o que o envio escreveu, ou o n8n)
 * @param aviso o aviso do Trello ligado (TRELLO_AVISO): `avisar` manda uma ação do card
 */
async function preparado({ noTrello = '', noTeable = '', artes, primeira, escrito = false, aviso = false, cadastro = [], env = {}, doc: docInicial }: { noTrello?: string; noTeable?: string; artes?: string[]; primeira: string; escrito?: boolean; aviso?: boolean; cadastro?: { id: string; fields: Record<string, string> }[]; env?: Record<string, string>; /** o texto do primeiro envio (sem ele, `docCom(primeira)`) */ doc?: ReturnType<typeof docCom> }) {
  const daColuna = artes ?? [noTeable, 'PAREDAO'];
  const linha = { id: 'recBBB', fields: { card_ID: CARD, claquete: 'BBB FICTICIO 02/12 RJ', status: '[]', designers: null, arquivado: false, entregue: false, artes: daColuna.join(' | '), artes_quantidade: daColuna.length, data_entrada: ha(1), __last_modified_time: ha(1) } };
  // quem pede também é designer (o card aberto muda as artes de quem está ligado a um designer)
  const designers = [{ id: 'recChefe', fields: { designer: 'Chefe Designer', email: CHEFE, status: 'ativo', designer_ID: 'membroChefe' } }, ...cadastro];
  // a linha chega ao Teable depois do envio, e o recarregar a carrega com o PROMeiro vazio (#375: só assim ele roda)
  const producaoDaArte: (typeof linha)[] = [];
  const teable = teableFalso(NOMES, { registros: { ARTE_producao: producaoDaArte, exibicoes: [], designers, atracoes: [] } });
  const t = trelloFalso(teable, artes ?? [noTrello, 'PAREDAO']);
  const db = abrirBanco(':memory:');
  const app = criarApp({ db, env: { ...(aviso ? { ...ENV, ...COM_AVISO } : ENV), ...env }, esperaDoAviso: 0, buscarNoTeable: teable, abrirPg: teable.abrirPg, cadastros: (env: Record<string, string>) => criarCadastros(env, { buscar: teable }), trello: (env: unknown, deps: Record<string, unknown>) => criarTrello(env, { ...deps, buscar: t.buscar }) });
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
  const chefe = (caminho: string, init: RequestInit = {}) => fetch(base + caminho, { ...init, headers: { 'cf-access-authenticated-user-email': CHEFE, 'content-type': 'application/json', ...init.headers } });
  const meta = { claquete: 'BBB FICTICIO 02/12 RJ', titulo: 'BBB', programa: 'BBB Fictício', dataExibicao: new Date(Date.now() + DIA).toISOString().slice(0, 10), praca: 'RJ', status: 'rascunho' };
  const ROT = 'rotbbb338';
  const salvar = async (doc: ReturnType<typeof docCom>) => {
    const r = await chefe(`/api/roteiros/${ROT}`, { method: 'PUT', body: JSON.stringify({ roteiro: { id: ROT, meta, doc, revisao: 1, criadoEm: ha(1), atualizadoEm: ha(1), publico: true }, nArtes: 2 }) });
    expect(r.status).toBe(200);
  };
  // o Roteiro escrito no PROMeiro (#194): a fila e o card recebem a cópia de cada envio
  const enviar = async (doc: ReturnType<typeof docCom>, copia: string, liberada?: boolean) => {
    // #426: só o aprovado vai para a fila pelo Enviar
    aprovadoNoBanco(db, ROT);
    const r = await chefe(`/api/roteiros-escritos/${ROT}/enviar`, { method: 'POST', body: JSON.stringify({ roteiro: { meta, doc }, copia, ...(liberada === undefined ? {} : { liberada }) }) });
    expect(r.status).toBe(201);
  };
  let naFila = ROT;
  if (escrito) {
    expect((await chefe('/api/roteiros-escritos', { method: 'POST', body: JSON.stringify({ id: ROT, titulo: 'BBB' }) })).status).toBe(201);
    const r = await (await chefe(`/api/roteiros/${ROT}`)).json();
    const primeiro = docInicial ?? docCom(primeira);
    expect((await chefe(`/api/roteiros/${ROT}`, { method: 'PUT', body: JSON.stringify({ roteiro: { ...r, doc: primeiro }, nArtes: 2 }) })).status).toBe(200);
    await enviar(primeiro, 'envio338a');
    naFila = 'envio338a';
  } else await salvar(docInicial ?? docCom(primeira));
  db.prepare("INSERT OR REPLACE INTO envios (roteiro_id, estado, card_id, url, erro, avisos, em, por_email, por_nome) VALUES (?, 'enviado', ?, ?, NULL, '[]', ?, ?, 'Chefe')").run(naFila, CARD, `https://trello.com/c/${CARD}`, ha(0.9), CHEFE);
  producaoDaArte.push(linha);
  expect((await chefe('/api/producoes/recarregar', { method: 'POST' })).status).toBe(200);
  const producao = String(db.prepare('SELECT id FROM producoes').get().id);
  const aberta = async () => (await (await chefe(`/api/producoes/aberta?producao=${producao}`)).json()) as Aberta;
  const eu = (await (await chefe('/api/eu')).json()) as { nome: string };
    /** A revisão salva o texto da cópia da fila. */
  const revisar = async (id: string, doc: ReturnType<typeof docCom>) => {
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
  return { base, app, db, chefe, producao, aberta, salvar, enviar, revisar, roteiroDaProducao, trello: t, teable: linha, eu, ROT, avisar, naArte, apontar, enviarDaRevisao };
}

describe('a arte é um dado só (#338)', () => {
  it('o caso do BBB (#487): o nome corrigido no Trello é a cópia mexida; o texto que perde o "XYZ" não passa por cima dela', async () => {
    const { aberta, salvar, trello, teable, chefe, ROT } = await preparado({ noTrello: 'AO VIVO HOJE XYZ (BBB)', noTeable: 'AO VIVO HOJE XYZ', primeira: 'AO VIVO HOJE XYZ' });
    // a primeira abertura: o nome corrigido no Trello vale no card, com o nome de origem do roteiro
    const antes = await aberta();
    expect(antes.artesDoCard.map((a) => a.nome)).toEqual(['AO VIVO HOJE XYZ (BBB)', 'PAREDAO']);
    expect(antes.artesDoCard[0]).toMatchObject({ origem: 'AO VIVO HOJE XYZ' });
    // a revisão tira o "XYZ" do texto: a arte mexida no card fica com o nome do card (ADR 0014, regra 3)
    await salvar(docCom('AO VIVO HOJE'));
    const a = await aberta();
    expect(a.artesDoCard.map((x) => x.nome)).toEqual(['AO VIVO HOJE XYZ (BBB)', 'PAREDAO']);
    expect(a.artesDoCard[0]).toMatchObject({ origem: 'AO VIVO HOJE' });
    expect(a.foraDoTexto).toBeUndefined();
    expect(trello.itens.map((i) => i.name)).toEqual(['AO VIVO HOJE XYZ (BBB)', 'PAREDAO']);
    expect(trello.escritas).toEqual([]);
    // o Teable segue a cópia do card (regra 4)
    expect(teable.fields).toMatchObject({ artes: 'AO VIVO HOJE XYZ (BBB) | PAREDAO', artes_quantidade: 2 });
    // a linha do tempo avisa ("o roteiro mudou esta arte para X"), e a revisão mostra a dica "no card: X"
    expect(a.eventos.filter((e) => e.deOnde === 'roteiro').map((e) => [e.tipo, e.antes, e.depois])).toEqual([['arte-mantida', 'AO VIVO HOJE', 'AO VIVO HOJE XYZ (BBB)']]);
    expect(((await (await chefe(`/api/roteiros/${ROT}/artes-no-card`)).json()) as { artes: unknown[] }).artes).toEqual([{ roteiro: 'AO VIVO HOJE', card: 'AO VIVO HOJE XYZ (BBB)' }]);
    expect(a.eventos.some((e) => e.quem === 'O texto do roteiro')).toBe(false);
  });

  it('#487: a arte intocada no card segue o roteiro sozinha: o card, o Trello e o Teable', async () => {
    const { aberta, salvar, trello, teable, eu, chefe, ROT } = await preparado({ noTrello: 'AO VIVO HOJE XYZ', noTeable: 'AO VIVO HOJE XYZ', primeira: 'AO VIVO HOJE XYZ' });
    await aberta();
    await salvar(docCom('AO VIVO HOJE'));
    const a = await aberta();
    expect(a.artesDoCard.map((x) => x.nome)).toEqual(['AO VIVO HOJE', 'PAREDAO']);
    expect(a.artesDoCard[0]).toMatchObject({ origem: 'AO VIVO HOJE' });
    expect(trello.escritas).toEqual(['PUT /cards/c0ffee000000000000000338/checkItem/item1 AO VIVO HOJE']);
    expect(teable.fields).toMatchObject({ artes: 'AO VIVO HOJE | PAREDAO', artes_quantidade: 2 });
    expect(a.eventos.filter((e) => e.deOnde === 'roteiro').map((e) => [e.tipo, e.antes, e.depois, e.quem])).toEqual([['arte-renomeada', 'AO VIVO HOJE XYZ', 'AO VIVO HOJE', eu.nome]]);
    expect(((await (await chefe(`/api/roteiros/${ROT}/artes-no-card`)).json()) as { artes: unknown[] }).artes).toEqual([]);
  });

  it('#487: o texto que tira uma arte não feita tira ela do card, do Trello e do Teable; a feita fica, e a linha do tempo diz', async () => {
    const { aberta, salvar, trello, teable, naArte } = await preparado({ noTrello: 'AO VIVO HOJE XYZ (BBB)', noTeable: 'AO VIVO HOJE XYZ', artes: ['AO VIVO HOJE XYZ (BBB)', 'PAREDAO', 'VINHETA'], primeira: 'AO VIVO HOJE XYZ' });
    await salvar({ type: 'doc', content: [P('LOC: HOJE TEM'), P(['AO VIVO HOJE XYZ', 'a1']), P('LOC: E O '), P(['PAREDAO', 'a2']), P(['VINHETA', 'a3'])] });
    await aberta();
    await naArte({ arte: 'PAREDAO', acao: 'marcar' });
    const escritas = trello.escritas.length;
    // a revisão tira as duas: a não feita some, a feita fica (sem selo), com "saiu do roteiro" na linha do tempo
    await salvar({ type: 'doc', content: [P('LOC: HOJE TEM'), P(['AO VIVO HOJE XYZ', 'a1'])] });
    const a = await aberta();
    expect(a.foraDoTexto).toBeUndefined();
    expect(a.artesDoCard.map((x) => x.nome)).toEqual(['AO VIVO HOJE XYZ (BBB)', 'PAREDAO']);
    expect(trello.itens.map((i) => i.name)).toEqual(['AO VIVO HOJE XYZ (BBB)', 'PAREDAO']);
    expect(trello.escritas.slice(escritas)).toEqual(['DELETE /checklists/lista1/checkItems/item3']);
    expect(teable.fields).toMatchObject({ artes_quantidade: 2 });
    expect(a.eventos.filter((e) => e.deOnde === 'roteiro').map((e) => [e.tipo, e.antes, e.depois])).toEqual([
      ['arte-apagada', 'VINHETA', null],
      ['arte-saiu', 'PAREDAO', null],
    ]);
  });

  it('#347: o reenvio (V2 e letra) só mantém o vínculo e entra na Fila; o card e o Trello mudam quando a revisão envia', async () => {
    // #487: a arte intocada no card (o nome do card é o do roteiro), que segue o roteiro sozinha
    const { aberta, enviar, revisar, enviarDaRevisao, roteiroDaProducao, trello, teable, eu, chefe } = await preparado({ noTrello: 'AO VIVO HOJE XYZ', noTeable: 'AO VIVO HOJE XYZ', primeira: 'AO VIVO HOJE XYZ', escrito: true });
    expect(roteiroDaProducao()).toBe('envio338a');
    expect((await aberta()).artesDoCard.map((a) => a.nome)).toEqual(['AO VIVO HOJE XYZ', 'PAREDAO']);
    const noTeable = String(teable.fields.artes);
    const naFila = async (id: string) => ((await (await chefe('/api/roteiros')).json()) as { id: string; trello?: { estado: string } }[]).find((r) => r.id === id);
    // a V2 (ainda não liberada): a cópia nova fica com a Produção, mas o card, o Trello e o Teable não mudam
    await enviar(docCom('AO VIVO HOJE'), 'envio338b', false);
    expect(roteiroDaProducao()).toBe('envio338b');
    expect((await naFila('envio338b'))?.trello?.estado).toBe('herdado');
    expect((await aberta()).artesDoCard.map((a) => a.nome)).toEqual(['AO VIVO HOJE XYZ', 'PAREDAO']);
    // a revisão mexe no texto: ainda nada no card
    await revisar('envio338b', docCom('AO VIVO HOJE NA TV'));
    expect((await aberta()).artesDoCard.map((a) => a.nome)).toEqual(['AO VIVO HOJE XYZ', 'PAREDAO']);
    expect(trello.escritas).toEqual([]);
    expect(teable.fields.artes).toBe(noTeable);
    // a revisão envia: as artes vão ao card, ao Trello e ao Teable, com o nome de quem enviou
    expect(await enviarDaRevisao('envio338b')).toMatchObject({ estado: 'enviado' });
    expect((await naFila('envio338b'))?.trello?.estado).toBe('enviado');
    expect((await aberta()).artesDoCard.map((a) => a.nome)).toEqual(['AO VIVO HOJE NA TV', 'PAREDAO']);
    expect(trello.itens.map((i) => i.name)).toEqual(['AO VIVO HOJE NA TV', 'PAREDAO']);
    // a letra nova (já liberada para exibição): o mesmo
    await enviar(docCom('AO VIVO AGORA NA TV'), 'envio338c', true);
    expect(roteiroDaProducao()).toBe('envio338c');
    expect((await aberta()).artesDoCard.map((a) => a.nome)).toEqual(['AO VIVO HOJE NA TV', 'PAREDAO']);
    expect(trello.itens.map((i) => i.name)).toEqual(['AO VIVO HOJE NA TV', 'PAREDAO']);
    await enviarDaRevisao('envio338c');
    const a = await aberta();
    expect(a.artesDoCard.map((x) => x.nome)).toEqual(['AO VIVO AGORA NA TV', 'PAREDAO']);
    expect(trello.itens.map((i) => i.name)).toEqual(['AO VIVO AGORA NA TV', 'PAREDAO']);
    expect(teable.fields).toMatchObject({ artes: 'AO VIVO AGORA NA TV | PAREDAO', artes_quantidade: 2 });
    // nada novo no Trello além do nome do item, e nenhum card novo; #340: o PDF e o comentário de cada versão nova, como o
    // fluxo antigo
    expect(trello.escritas.filter((e) => e.includes('/checkItem'))).toEqual(['PUT /cards/c0ffee000000000000000338/checkItem/item1 AO VIVO HOJE NA TV', 'PUT /cards/c0ffee000000000000000338/checkItem/item1 AO VIVO AGORA NA TV']);
    expect(trello.escritas.filter((e) => !e.includes('/checkItem'))).toEqual([`POST /cards/${CARD}/attachments`, `POST /cards/${CARD}/actions/comments`, `POST /cards/${CARD}/attachments`, `POST /cards/${CARD}/actions/comments`]);
    expect(trello.comentarios).toEqual([`V2 enviada por ${eu.nome}`, `B enviada por ${eu.nome}`]);
    expect(a.eventos.filter((e) => e.deOnde === 'roteiro').map((e) => [e.antes, e.depois, e.quem])).toEqual([
      ['AO VIVO HOJE XYZ', 'AO VIVO HOJE NA TV', eu.nome],
      ['AO VIVO HOJE NA TV', 'AO VIVO AGORA NA TV', eu.nome],
    ]);
  });

  it('#487: a V2 enviada pela revisão: a mexida fica com o nome do card (com o aviso), a nova entra e a feita que saiu fica', async () => {
    const { aberta, enviar, enviarDaRevisao, trello, naArte, chefe } = await preparado({ artes: ['AO VIVO HOJE XYZ (BBB)', 'PAREDAO', 'VINHETA'], primeira: 'AO VIVO HOJE XYZ', escrito: true, doc: { type: 'doc', content: [P(['AO VIVO HOJE XYZ', 'a1']), P(['PAREDAO', 'a2']), P(['VINHETA', 'a3'])] } });
    await aberta();
    await naArte({ arte: 'VINHETA', acao: 'marcar' });
    // a V2: muda a mexida, tira a VINHETA (feita) e põe O CORAL
    await enviar({ type: 'doc', content: [P(['AO VIVO HOJE', 'a1']), P(['PAREDAO', 'a2']), P(['O CORAL', 'a4'])] }, 'envio487b', false);
    await enviarDaRevisao('envio487b');
    const a = await aberta();
    expect(a.artesDoCard.map((x) => x.nome)).toEqual(['AO VIVO HOJE XYZ (BBB)', 'PAREDAO', 'VINHETA', 'O CORAL']);
    expect(trello.itens.map((i) => i.name)).toEqual(['AO VIVO HOJE XYZ (BBB)', 'PAREDAO', 'VINHETA', 'O CORAL']);
    expect(a.eventos.filter((e) => e.deOnde === 'roteiro' && e.tipo !== 'arte-incluida').map((e) => [e.tipo, e.antes, e.depois])).toEqual([
      ['arte-mantida', 'AO VIVO HOJE', 'AO VIVO HOJE XYZ (BBB)'],
      ['arte-saiu', 'VINHETA', 'V2'],
    ]);
    expect(a.eventos.some((e) => e.deOnde === 'roteiro' && e.tipo === 'arte-incluida' && e.depois === 'O CORAL')).toBe(true);
    // a dica de leitura na revisão (a cópia da fila da V2) e na escrita (o escrito)
    for (const id of ['envio487b', 'rotbbb338']) expect(((await (await chefe(`/api/roteiros/${id}/artes-no-card`)).json()) as { artes: unknown[] }).artes, id).toEqual([{ roteiro: 'AO VIVO HOJE', card: 'AO VIVO HOJE XYZ (BBB)' }]);
  });

  it('o card mudou a arte depois do texto: vence o card, e a linha do tempo conta o que o texto pediu', async () => {
    const { aberta, db, ROT } = await preparado({ noTrello: 'AO VIVO HOJE XYZ (BBB)', noTeable: 'AO VIVO HOJE XYZ', primeira: 'AO VIVO HOJE XYZ' });
    // a correção do Trello é lida agora
    await aberta();
    // o texto mudado meio dia atrás (gravado por fora, sem passar pelo salvar), que o PROMeiro só vê agora
    db.prepare('UPDATE roteiros SET doc = ?, atualizado_em = ? WHERE id = ?').run(JSON.stringify(docCom('AO VIVO HOJE')), ha(0.5), ROT);
    const a = await aberta();
    expect(a.artesDoCard.map((x) => x.nome)).toEqual(['AO VIVO HOJE XYZ (BBB)', 'PAREDAO']);
    expect(a.eventos.filter((e) => e.tipo === 'arte-mantida').map((e) => [e.antes, e.depois, e.deOnde])).toEqual([['AO VIVO HOJE', 'AO VIVO HOJE XYZ (BBB)', 'roteiro']]);
  });

  it('#347: a mudança de arte do Trello leva a hora e a pessoa da ação do card; #487: o texto mudado depois não passa por cima dela', async () => {
    const { aberta, avisar, trello, db, ROT } = await preparado({ noTrello: 'AO VIVO HOJE XYZ (BBB)', noTeable: 'AO VIVO HOJE XYZ', primeira: 'AO VIVO HOJE XYZ', aviso: true });
    await aberta();
    // a Juliana renomeia o item no Trello às "14h02" (uns 5 h atrás); o aviso chega agora
    const as1402 = ha(0.2);
    trello.itens[0].name = 'AO VIVO HOJE XYZ (TV)';
    await avisar({
      id: 'acao347a',
      type: 'updateCheckItem',
      date: as1402,
      idMemberCreator: 'membroJu',
      memberCreator: { id: 'membroJu', fullName: 'Juliana Ficticia', username: 'juficticia' },
      data: { board: { id: 'quadroFalso' }, card: { id: CARD, name: 'BBB FICTICIO 02/12 RJ' }, checklist: { id: 'lista1' }, checkItem: { id: 'item1', name: 'AO VIVO HOJE XYZ (TV)', state: 'incomplete' }, old: { name: 'AO VIVO HOJE XYZ (BBB)' } },
    });
    let a = await aberta();
    expect(a.artesDoCard.map((x) => x.nome)).toEqual(['AO VIVO HOJE XYZ (TV)', 'PAREDAO']);
    const doTrello = a.eventos.filter((e) => e.deOnde === 'trello' && e.tipo === 'arte-renomeada' && e.depois === 'AO VIVO HOJE XYZ (TV)');
    expect(doTrello.map((e) => [e.quem, e.quando])).toEqual([['Juliana Ficticia', as1402]]);
    // o texto mudado depois da Juliana (uns 2 h atrás), visto só agora: a arte mexida no card fica (ADR 0014; antes, a
    // hora decidia quem vencia), e a linha do tempo avisa
    db.prepare('UPDATE roteiros SET doc = ?, atualizado_em = ? WHERE id = ?').run(JSON.stringify(docCom('AO VIVO HOJE')), ha(0.1), ROT);
    a = await aberta();
    expect(a.artesDoCard.map((x) => x.nome)).toEqual(['AO VIVO HOJE XYZ (TV)', 'PAREDAO']);
    expect(a.eventos.filter((e) => e.tipo === 'arte-mantida').map((e) => [e.antes, e.depois])).toEqual([['AO VIVO HOJE', 'AO VIVO HOJE XYZ (TV)']]);
  });

  it('#347: a do Trello mudada depois do texto vence, pela hora da ação (o texto fica na linha do tempo)', async () => {
    const { aberta, avisar, trello, db, ROT } = await preparado({ noTrello: 'AO VIVO HOJE XYZ (BBB)', noTeable: 'AO VIVO HOJE XYZ', primeira: 'AO VIVO HOJE XYZ', aviso: true });
    await aberta();
    // o texto mudou uns 5 h atrás (sem ninguém ver); a Juliana renomeou no Trello uns 2 h atrás
    db.prepare('UPDATE roteiros SET atualizado_em = ? WHERE id = ?').run(ha(0.2), ROT);
    trello.itens[0].name = 'AO VIVO HOJE XYZ (TV)';
    await avisar({
      id: 'acao347b',
      type: 'updateCheckItem',
      date: ha(0.1),
      memberCreator: { id: 'membroJu', fullName: 'Juliana Ficticia', username: 'juficticia' },
      data: { board: { id: 'quadroFalso' }, card: { id: CARD }, checkItem: { id: 'item1', name: 'AO VIVO HOJE XYZ (TV)' }, old: { name: 'AO VIVO HOJE XYZ (BBB)' } },
    });
    db.prepare('UPDATE roteiros SET doc = ?, atualizado_em = ? WHERE id = ?').run(JSON.stringify(docCom('AO VIVO HOJE')), ha(0.2), ROT);
    const a = await aberta();
    expect(a.artesDoCard.map((x) => x.nome)).toEqual(['AO VIVO HOJE XYZ (TV)', 'PAREDAO']);
    expect(a.eventos.filter((e) => e.tipo === 'arte-mantida').map((e) => [e.antes, e.depois])).toEqual([['AO VIVO HOJE', 'AO VIVO HOJE XYZ (TV)']]);
  });

  it('#347: duas artes parecidas sem nome anterior: nenhuma casa sozinha, o card pergunta, e a escolha grava (com o desfazer)', async () => {
    const artes = ['AO VIVO HOJE XYZ NA TV', 'AO VIVO HOJE XYZ NO SITE', 'PAREDAO'];
    const { aberta, salvar, apontar, trello, teable, eu } = await preparado({ artes, primeira: 'AO VIVO HOJE XYZ' });
    expect((await aberta()).artesDoCard.map((a) => a.nome)).toEqual(artes);
    // o texto tira o "XYZ": nenhuma das duas é claramente a mais parecida
    await salvar(docCom('AO VIVO HOJE'));
    let a = await aberta();
    expect(a.artesDoCard.map((x) => x.nome)).toEqual(artes);
    expect(trello.escritas).toEqual([]);
    expect(a.artesEmDuvida).toEqual([{ texto: 'AO VIVO HOJE', antes: 'AO VIVO HOJE XYZ', opcoes: ['AO VIVO HOJE XYZ NA TV', 'AO VIVO HOJE XYZ NO SITE'] }]);
    // alguém aponta: é a do site
    const duvida = a.artesEmDuvida[0];
    a = (await apontar({ texto: 'AO VIVO HOJE', arte: 'AO VIVO HOJE XYZ NO SITE' })).aberta;
    expect(a.artesDoCard.map((x) => x.nome)).toEqual(['AO VIVO HOJE XYZ NA TV', 'AO VIVO HOJE', 'PAREDAO']);
    expect(a.artesEmDuvida).toEqual([]);
    expect(trello.itens.map((i) => i.name)).toEqual(['AO VIVO HOJE XYZ NA TV', 'AO VIVO HOJE', 'PAREDAO']);
    expect(teable.fields).toMatchObject({ artes: 'AO VIVO HOJE XYZ NA TV | AO VIVO HOJE | PAREDAO', artes_quantidade: 3 });
    expect(a.eventos.filter((e) => e.deOnde === 'lista').map((e) => [e.antes, e.depois, e.quem])).toEqual([['AO VIVO HOJE XYZ NO SITE', 'AO VIVO HOJE', eu.nome]]);
    // o desfazer devolve o nome e a pergunta
    a = (await apontar({ texto: 'AO VIVO HOJE', arte: 'AO VIVO HOJE XYZ NO SITE', desfazer: true, antes: duvida.antes, opcoes: duvida.opcoes })).aberta;
    expect(a.artesDoCard.map((x) => x.nome)).toEqual(artes);
    expect(a.artesEmDuvida).toEqual([duvida]);
    expect(trello.itens.map((i) => i.name)).toEqual(artes);
    expect(a.eventos.filter((e) => e.deOnde === 'lista' && e.desfez).map((e) => [e.antes, e.depois])).toEqual([['AO VIVO HOJE', 'AO VIVO HOJE XYZ NO SITE']]);
    // a escolha grava: lida de novo, a da TV
    await apontar({ texto: 'AO VIVO HOJE', arte: 'AO VIVO HOJE XYZ NA TV' });
    a = await aberta();
    expect(a.artesDoCard.map((x) => x.nome)).toEqual(['AO VIVO HOJE', 'AO VIVO HOJE XYZ NO SITE', 'PAREDAO']);
    expect(a.artesEmDuvida).toEqual([]);
  });

  it('apontar a dúvida com o nome de uma arte apagada: a arte apontada fica no card', async () => {
    const { aberta, salvar, apontar, naArte } = await preparado({ artes: ['AO VIVO HOJE', 'AO VIVO HOJE XYZ NA TV', 'AO VIVO HOJE XYZ NO SITE', 'PAREDAO'], primeira: 'AO VIVO HOJE XYZ' });
    await aberta();
    await naArte({ arte: 'AO VIVO HOJE', acao: 'apagar' });
    await salvar(docCom('AO VIVO HOJE'));
    expect((await aberta()).artesEmDuvida.map((d) => d.texto)).toEqual(['AO VIVO HOJE']);
    const { aberta: a } = await apontar({ texto: 'AO VIVO HOJE', arte: 'AO VIVO HOJE XYZ NO SITE' });
    expect(a.artesDoCard.map((x) => x.nome)).toEqual(['AO VIVO HOJE XYZ NA TV', 'AO VIVO HOJE', 'PAREDAO']);
  });

  it('#347: o Teable fica só com as artes do pedido, e o desfazer de uma arte apagada regrava a coluna', async () => {
    const { aberta, naArte, teable } = await preparado({ noTrello: 'AO VIVO HOJE XYZ', noTeable: 'AO VIVO HOJE XYZ', primeira: 'AO VIVO HOJE XYZ' });
    await aberta();
    await naArte({ arte: 'PAREDAO', acao: 'apagar' });
    expect(teable.fields).toMatchObject({ artes: 'AO VIVO HOJE XYZ', artes_quantidade: 1 });
    // o desfazer do apagar: a arte volta ao Teable
    await naArte({ arte: 'PAREDAO', acao: 'voltar' });
    expect(teable.fields).toMatchObject({ artes: 'AO VIVO HOJE XYZ | PAREDAO', artes_quantidade: 2 });
    // a alteração tem a lista dela: não vai à coluna das artes
    await naArte({ arte: 'TROCAR A COR', acao: 'incluir', alteracao: true });
    expect((await aberta()).artesDoCard.map((a) => a.nome)).toContain('ALTERAÇÃO: TROCAR A COR');
    expect(teable.fields).toMatchObject({ artes: 'AO VIVO HOJE XYZ | PAREDAO', artes_quantidade: 2 });
  });
});

/* #340: do Trello e do card ao roteiro. #487 (ADR 0014): nada volta ao roteiro. O item do checklist renomeado no Trello
   (o aviso do Trello) muda só a cópia do card, com o evento na linha do tempo (quem, de onde, o antes e o depois); o
   texto do roteiro, a sala ao vivo e o histórico ficam como estão, e a marca "mudou" saiu. A revisão mostra só a dica
   "no card: X". */
type Mudou = { deOnde: string; quem: string | null; quando: string; antes: string };
type AbertaComMarca = Omit<Aberta, 'artesDoCard'> & { artesDoCard: { nome: string; mudou?: Mudou; origem?: string }[] };
const textoDasArtes = (doc: { content: { content?: { text?: string; marks?: { type: string }[] }[] }[] }) =>
  doc.content.flatMap((p) => (p.content ?? []).filter((n) => n.marks?.some((m) => m.type === 'arte')).map((n) => n.text));
const RENOMEOU = (antes: string, depois: string, id = 'acao340a', quando = ha(0.01)) => ({
  id,
  type: 'updateCheckItem',
  date: quando,
  memberCreator: { id: 'membroJu', fullName: 'Juliana Ficticia', username: 'juficticia' },
  data: { board: { id: 'quadroFalso' }, card: { id: CARD }, checkItem: { id: 'item1', name: depois }, old: { name: antes } },
});

describe('do Trello ao card, nunca ao roteiro (#340, #487)', () => {
  it('o item renomeado no Trello muda a cópia do card; o roteiro, o histórico e a marca "mudou" não (#487)', async () => {
    const { aberta, avisar, trello, chefe, ROT } = await preparado({ noTrello: 'AO VIVO HOJE XYZ', noTeable: 'AO VIVO HOJE XYZ', primeira: 'AO VIVO HOJE XYZ', aviso: true });
    await aberta();
    const versoesAntes = ((await (await chefe(`/api/roteiros/${ROT}/versoes`)).json()) as unknown[]).length;
    const quando = ha(0.01);
    trello.itens[0].name = 'AO VIVO HOJE XYZ (TV)';
    await avisar(RENOMEOU('AO VIVO HOJE XYZ', 'AO VIVO HOJE XYZ (TV)', 'acao340a', quando));
    // o texto do roteiro fica como estava, sem versão nova no histórico
    const r = await (await chefe(`/api/roteiros/${ROT}`)).json();
    expect(textoDasArtes(r.doc)).toEqual(['AO VIVO HOJE XYZ', 'PAREDAO']);
    expect(((await (await chefe(`/api/roteiros/${ROT}/versoes`)).json()) as unknown[]).length).toBe(versoesAntes);
    // o card muda, sem a marca "mudou", com o nome de origem; o evento na linha do tempo diz quem e de onde
    let a = (await aberta()) as AbertaComMarca;
    expect(a.artesDoCard.map((x) => [x.nome, x.mudou ?? null, x.origem ?? null])).toEqual([
      ['AO VIVO HOJE XYZ (TV)', null, 'AO VIVO HOJE XYZ'],
      ['PAREDAO', null, 'PAREDAO'],
    ]);
    expect(a.eventos.filter((e) => e.deOnde === 'trello' && e.tipo === 'arte-renomeada').map((e) => [e.antes, e.depois, e.quem, e.quando])).toEqual([['AO VIVO HOJE XYZ', 'AO VIVO HOJE XYZ (TV)', 'Juliana Ficticia', quando]]);
    // nada volta ao Trello (fora o registro do aviso), e a releitura do texto não vira mudança do roteiro
    expect(trello.escritas.filter((e) => !e.startsWith('POST /webhooks'))).toEqual([]);
    a = (await aberta()) as AbertaComMarca;
    expect(a.eventos.filter((e) => e.deOnde === 'roteiro')).toEqual([]);
    // a revisão lê a dica "no card: X"; a rota das artes mudadas (a marca "mudou") saiu
    expect(((await (await chefe(`/api/roteiros/${ROT}/artes-no-card`)).json()) as { artes: unknown[] }).artes).toEqual([{ roteiro: 'AO VIVO HOJE XYZ', card: 'AO VIVO HOJE XYZ (TV)' }]);
    expect((await chefe(`/api/roteiros/${ROT}/artes-mudadas`, { method: 'POST', body: '{}' })).status).toBe(404);
  });

  it('#418: o evento do Trello diz o nome do cadastro, pelo id do membro; o membro do token é a automação', async () => {
    // a Juliana no cadastro dos designers, com o id do membro do Trello (o designer_ID); o Trello manda outro nome
    const cadastro = [{ id: 'recJu', fields: { designer: 'Juliana do Cadastro', email: 'ju@empresa.com', status: 'ativo', designer_ID: 'membroJu' } }];
    const { aberta, avisar, trello } = await preparado({ noTrello: 'AO VIVO HOJE XYZ', noTeable: 'AO VIVO HOJE XYZ', primeira: 'AO VIVO HOJE XYZ', aviso: true, cadastro, env: { TRELLO_MEMBRO_DO_TOKEN: 'membroDoToken' } });
    await aberta();
    trello.itens[0].name = 'AO VIVO HOJE XYZ (TV)';
    await avisar(RENOMEOU('AO VIVO HOJE XYZ', 'AO VIVO HOJE XYZ (TV)', 'acao418a'));
    const renomeadas = (a: AbertaComMarca) => a.eventos.filter((e) => e.deOnde === 'trello' && e.tipo === 'arte-renomeada').map((e) => [e.depois, e.quem]);
    expect(renomeadas((await aberta()) as AbertaComMarca)).toEqual([['AO VIVO HOJE XYZ (TV)', 'Juliana do Cadastro']]);
    // o membro dono do token renomeia de novo: o evento diz "automação do Trello", nunca o nome dele
    trello.itens[0].name = 'AO VIVO HOJE XYZ (SITE)';
    await avisar({ ...RENOMEOU('AO VIVO HOJE XYZ (TV)', 'AO VIVO HOJE XYZ (SITE)', 'acao418b'), memberCreator: { id: 'membroDoToken', fullName: 'Dono do Token', username: 'dono.token' } });
    const a = (await aberta()) as AbertaComMarca;
    expect(a.artesDoCard[0]).toMatchObject({ nome: 'AO VIVO HOJE XYZ (SITE)', origem: 'AO VIVO HOJE XYZ' });
    expect(renomeadas(a).at(-1)).toEqual(['AO VIVO HOJE XYZ (SITE)', 'automação do Trello']);
  });

  it('o caso do BBB: a arte já mexida renomeada de novo no Trello guarda o nome de origem do roteiro (#487)', async () => {
    const { aberta, avisar, trello, chefe, ROT } = await preparado({ noTrello: 'AO VIVO HOJE XYZ (BBB)', noTeable: 'AO VIVO HOJE XYZ', primeira: 'AO VIVO HOJE XYZ', aviso: true });
    await aberta();
    trello.itens[0].name = 'AO VIVO HOJE (BBB)';
    await avisar(RENOMEOU('AO VIVO HOJE XYZ (BBB)', 'AO VIVO HOJE (BBB)'));
    expect(textoDasArtes((await (await chefe(`/api/roteiros/${ROT}`)).json()).doc)).toEqual(['AO VIVO HOJE XYZ', 'PAREDAO']);
    expect(((await aberta()) as AbertaComMarca).artesDoCard[0]).toMatchObject({ nome: 'AO VIVO HOJE (BBB)', origem: 'AO VIVO HOJE XYZ' });
  });

  it('o eco da própria ação do PROMeiro (#325) não vira mudança', async () => {
    const { aberta, avisar, trello, salvar, chefe, ROT } = await preparado({ noTrello: 'AO VIVO HOJE XYZ', noTeable: 'AO VIVO HOJE XYZ', primeira: 'AO VIVO HOJE XYZ', aviso: true });
    await aberta();
    // a revisão muda o texto: o PROMeiro renomeia o item no Trello
    await salvar(docCom('AO VIVO AGORA'));
    expect(trello.itens[0].name).toBe('AO VIVO AGORA');
    const escritas = [...trello.escritas];
    // o Trello devolve o eco do que o PROMeiro fez
    await avisar({ ...RENOMEOU('AO VIVO HOJE XYZ', 'AO VIVO AGORA', 'eco340'), memberCreator: { id: 'membroPROMeiro', fullName: 'PROMeiro', username: 'promeiro' } });
    const a = (await aberta()) as AbertaComMarca;
    expect(a.artesDoCard.map((x) => [x.nome, x.origem ?? null])).toEqual([
      ['AO VIVO AGORA', 'AO VIVO AGORA'],
      ['PAREDAO', 'PAREDAO'],
    ]);
    expect(trello.escritas).toEqual(escritas);
    expect(a.eventos.filter((e) => e.deOnde === 'trello' && e.tipo === 'arte-renomeada')).toEqual([]);
    expect(((await (await chefe(`/api/roteiros/${ROT}/artes-no-card`)).json()) as { artes: unknown[] }).artes).toEqual([]);
  });

  it('com a revisão aberta (a sala ao vivo), a mudança do Trello não entra na sala (#487)', async () => {
    const { base, aberta, avisar, trello, ROT } = await preparado({ noTrello: 'AO VIVO HOJE XYZ', noTeable: 'AO VIVO HOJE XYZ', primeira: 'AO VIVO HOJE XYZ', aviso: true });
    await aberta();
    const Y = await import('yjs');
    const sinc = await import('y-protocols/sync');
    const cod = await import('lib0/encoding');
    const dec = await import('lib0/decoding');
    // @ts-expect-error módulo JS sem tipos
    const { docDaSala } = await import('../servidor/doc-da-sala.mjs');
    const { default: WS } = await import('ws');
    const doc = new Y.Doc();
    const ws = new WS(base.replace('http', 'ws') + `/api/colab/${ROT}`, { headers: { 'cf-access-authenticated-user-email': CHEFE } });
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
      if (origem === ws) return;
      const e = cod.createEncoder();
      cod.writeVarUint(e, 0);
      sinc.writeUpdate(e, u);
      ws.send(cod.toUint8Array(e));
    });
    await new Promise<void>((ok) => ws.on('open', () => ok()));
    const pausa = () => new Promise((ok) => setTimeout(ok, 150));
    // quem abriu a revisão preenche a sala com o texto (como o editor faz)
    doc.transact(() => {
      const frag = doc.getXmlFragment('doc');
      for (const partes of [[['LOC: HOJE TEM', null]], [['AO VIVO HOJE XYZ', 'a1']], [['LOC: E O ', null]], [['PAREDAO', 'a2']]] as [string, string | null][][]) {
        const p = new Y.XmlElement('paragraph');
        const t = new Y.XmlText();
        p.insert(0, [t]);
        frag.push([p]);
        for (const [texto, id] of partes) t.insert(t.length, texto, id ? { arte: { id, subtipo: '', sugerido: false } } : {});
      }
    });
    await pausa();
    trello.itens[0].name = 'AO VIVO HOJE XYZ (TV)';
    await avisar(RENOMEOU('AO VIVO HOJE XYZ', 'AO VIVO HOJE XYZ (TV)'));
    await pausa();
    expect(textoDasArtes(docDaSala(doc))).toEqual(['AO VIVO HOJE XYZ', 'PAREDAO']);
    expect(((await aberta()) as AbertaComMarca).artesDoCard[0].nome).toBe('AO VIVO HOJE XYZ (TV)');
    ws.close();
  });

  it('o upload antigo (herdarDe, a versão nova por arquivo na Fila) é igual ao reenvio do escrito: herdado, a Produção religada, o card só na revisão', async () => {
    const { aberta, chefe, roteiroDaProducao, enviarDaRevisao, trello } = await preparado({ noTrello: 'AO VIVO HOJE XYZ', noTeable: 'AO VIVO HOJE XYZ', primeira: 'AO VIVO HOJE XYZ' });
    await aberta();
    const NOVO = 'rotbbb338v2';
    const meta = { claquete: 'BBB FICTICIO 02/12 RJ', titulo: 'BBB', programa: 'BBB Fictício', dataExibicao: new Date(Date.now() + DIA).toISOString().slice(0, 10), praca: 'RJ', status: 'rascunho' };
    expect((await chefe(`/api/roteiros/${NOVO}`, { method: 'PUT', body: JSON.stringify({ roteiro: { id: NOVO, meta, doc: docCom('AO VIVO AGORA'), revisao: 1, criadoEm: ha(0), atualizadoEm: ha(0), publico: true }, nArtes: 2 }) })).status).toBe(200);
    const r = await chefe(`/api/roteiros/${NOVO}/trello`, { method: 'POST', body: JSON.stringify({ herdarDe: 'rotbbb338' }) });
    expect(await r.json()).toEqual({ herdado: true });
    expect((await (await chefe(`/api/roteiros/${NOVO}/trello`)).json()).estado).toBe('herdado');
    expect(roteiroDaProducao()).toBe(NOVO);
    // o card ainda não muda
    expect((await aberta()).artesDoCard.map((a) => a.nome)).toEqual(['AO VIVO HOJE XYZ', 'PAREDAO']);
    expect(trello.escritas.filter((e) => e.includes('checkItem'))).toEqual([]);
    // a revisão envia: o card muda
    await enviarDaRevisao(NOVO);
    expect((await aberta()).artesDoCard.map((a) => a.nome)).toEqual(['AO VIVO AGORA', 'PAREDAO']);
  });

  it('a revisão que envia a versão nova ao card que já existe anexa o PDF e comenta no Trello, como o fluxo antigo', async () => {
    const { aberta, enviar, enviarDaRevisao, trello } = await preparado({ noTrello: 'AO VIVO HOJE XYZ', noTeable: 'AO VIVO HOJE XYZ', primeira: 'AO VIVO HOJE XYZ', escrito: true });
    await aberta();
    await enviar(docCom('AO VIVO HOJE'), 'envio340b', false);
    await enviarDaRevisao('envio340b');
    expect(trello.escritas).toContain(`POST /cards/${CARD}/attachments`);
    expect(trello.escritas.find((e) => e.startsWith(`POST /cards/${CARD}/actions/comments`))).toBeTruthy();
    expect(trello.comentarios).toEqual([expect.stringMatching(/^V2 enviada por /)]);
  });
});
