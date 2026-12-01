// @vitest-environment node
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
const ENV = { CADASTRO_ADMINS: CHEFE, ...TEABLE_FALSO, TEABLE_PG_URL: 'postgres://falso', TEABLE_PG_ESQUEMA: 'bseFalso', TRELLO_KEY: 'chave-falsa', TRELLO_TOKEN: 'token-falso-do-trello', TRELLO_LISTA_RJ: 'entradaRJ', TRELLO_SAIDA_RJ: 'saidaRJ', TRELLO_QUADRO: 'quadroFalso' };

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
  const buscar = async (endereco: string, init: RequestInit = {}) => {
    const url = new URL(endereco);
    if (url.origin === new URL(TEABLE_FALSO.TEABLE_URL).origin) return teable(endereco, init);
    const metodo = init.method ?? 'GET';
    const c = url.pathname.replace(/^\/1/, '');
    if (metodo !== 'GET') escritas.push(`${metodo} ${c} ${url.searchParams.get('name') ?? ''}`.trim());
    const lista = [{ id: 'lista1', name: 'ARTES PRODUZIDAS', checkItems: itens }];
    if (metodo === 'GET' && /^\/cards\/[^/]+\/checklists$/.test(c)) return Response.json(lista);
    if (metodo === 'GET' && /^\/cards\/[0-9a-f]{24}$/.test(c)) return Response.json({ id: CARD, closed: false, idBoard: 'quadroFalso', checklists: lista, attachments: [] });
    const it = /^\/cards\/[^/]+\/checkItem\/([^/]+)$/.exec(c);
    if (it && metodo === 'PUT') {
      const i = itens.find((x) => x.id === it[1]);
      if (i && url.searchParams.get('name')) i.name = url.searchParams.get('name')!;
      return Response.json(i ?? {});
    }
    const novo = /^\/checklists\/([^/]+)\/checkItems$/.exec(c);
    if (novo && metodo === 'POST') {
      const i = { id: `item${itens.length + 1}`, name: url.searchParams.get('name') ?? '', state: 'incomplete' };
      itens.push(i);
      return Response.json(i);
    }
    return Response.json(metodo === 'GET' ? [] : {});
  };
  return { itens, escritas, buscar };
}

let parar: (() => Promise<void>) | null = null;
afterEach(async () => {
  await parar?.();
  parar = null;
});

type Evento = { tipo: string; antes: string | null; depois: string | null; quem: string | null; origem?: string; deOnde?: string };
type Aberta = { artesDoCard: { nome: string }[]; foraDoTexto: string[]; eventos: Evento[] };

async function preparado({ noTrello, noTeable, primeira, escrito = false }: { noTrello: string; noTeable: string; primeira: string; escrito?: boolean }) {
  const linha = { id: 'recBBB', fields: { card_ID: CARD, claquete: 'BBB FICTICIO 02/12 RJ', status: '[]', designers: null, arquivado: false, entregue: false, artes: `${noTeable} | PAREDAO`, artes_quantidade: 2, data_entrada: ha(1), __last_modified_time: ha(1) } };
  const teable = teableFalso(NOMES, { registros: { ARTE_producao: [linha], exibicoes: [], designers: [], atracoes: [] } });
  const t = trelloFalso(teable, [noTrello, 'PAREDAO']);
  const db = abrirBanco(':memory:');
  const app = criarApp({ db, env: ENV, buscarNoTeable: teable, abrirPg: teable.abrirPg, cadastros: (env: Record<string, string>) => criarCadastros(env, { buscar: teable }), trello: (env: unknown, deps: Record<string, unknown>) => criarTrello(env, { ...deps, buscar: t.buscar }) });
  const servidor = createServer(app);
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
    const r = await chefe(`/api/roteiros-escritos/${ROT}/enviar`, { method: 'POST', body: JSON.stringify({ roteiro: { meta, doc }, copia, ...(liberada === undefined ? {} : { liberada }) }) });
    expect(r.status).toBe(201);
  };
  let naFila = ROT;
  if (escrito) {
    expect((await chefe('/api/roteiros-escritos', { method: 'POST', body: JSON.stringify({ id: ROT, titulo: 'BBB' }) })).status).toBe(201);
    const r = await (await chefe(`/api/roteiros/${ROT}`)).json();
    expect((await chefe(`/api/roteiros/${ROT}`, { method: 'PUT', body: JSON.stringify({ roteiro: { ...r, doc: docCom(primeira) }, nArtes: 2 }) })).status).toBe(200);
    await enviar(docCom(primeira), 'envio338a');
    naFila = 'envio338a';
  } else await salvar(docCom(primeira));
  db.prepare("INSERT OR REPLACE INTO envios (roteiro_id, estado, card_id, url, erro, avisos, em, por_email, por_nome) VALUES (?, 'enviado', ?, ?, NULL, '[]', ?, ?, 'Chefe')").run(naFila, CARD, `https://trello.com/c/${CARD}`, ha(0.9), CHEFE);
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
  return { db, chefe, producao, aberta, salvar, enviar, revisar, roteiroDaProducao, trello: t, teable: linha, eu, ROT };
}

describe('a arte é um dado só (#338)', () => {
  it('o caso do BBB: o nome do card corrigido no Trello e o texto que perde o "XYZ" ficam iguais em todo lugar', async () => {
    const { aberta, salvar, trello, teable, eu } = await preparado({ noTrello: 'AO VIVO HOJE XYZ (BBB)', noTeable: 'AO VIVO HOJE XYZ', primeira: 'AO VIVO HOJE XYZ' });
    // a primeira abertura: o nome corrigido no Trello vale no card
    expect((await aberta()).artesDoCard.map((a) => a.nome)).toEqual(['AO VIVO HOJE XYZ (BBB)', 'PAREDAO']);
    // a revisão tira o "XYZ" do texto
    await salvar(docCom('AO VIVO HOJE'));
    const a = await aberta();
    expect(a.artesDoCard.map((x) => x.nome)).toEqual(['AO VIVO HOJE', 'PAREDAO']);
    expect(a.foraDoTexto).toEqual([]);
    expect(trello.itens.map((i) => i.name)).toEqual(['AO VIVO HOJE', 'PAREDAO']);
    // nada novo no Trello além do nome do item
    expect(trello.escritas).toEqual(['PUT /cards/c0ffee000000000000000338/checkItem/item1 AO VIVO HOJE']);
    expect(teable.fields).toMatchObject({ artes: 'AO VIVO HOJE | PAREDAO', artes_quantidade: 2 });
    const doTexto = a.eventos.filter((e) => e.deOnde === 'roteiro');
    expect(doTexto.map((e) => [e.tipo, e.antes, e.depois, e.quem])).toEqual([['arte-renomeada', 'AO VIVO HOJE XYZ (BBB)', 'AO VIVO HOJE', eu.nome]]);
    expect(a.eventos.some((e) => e.quem === 'O texto do roteiro')).toBe(false);
  });

  it('o texto que tira uma arte com outro nome no card pede a confirmação dela (não some em silêncio)', async () => {
    const { aberta, salvar } = await preparado({ noTrello: 'AO VIVO HOJE XYZ (BBB)', noTeable: 'AO VIVO HOJE XYZ', primeira: 'AO VIVO HOJE XYZ' });
    await aberta();
    await salvar({ type: 'doc', content: [P('LOC: E O '), P(['PAREDAO', 'a2'])] });
    expect((await aberta()).foraDoTexto).toEqual(['AO VIVO HOJE XYZ (BBB)']);
  });

  it('o reenvio (V2 e letra) continua ligado ao card: a edição do texto segue chegando a ele', async () => {
    const { aberta, enviar, revisar, roteiroDaProducao, trello, teable, eu } = await preparado({ noTrello: 'AO VIVO HOJE XYZ (BBB)', noTeable: 'AO VIVO HOJE XYZ', primeira: 'AO VIVO HOJE XYZ', escrito: true });
    expect(roteiroDaProducao()).toBe('envio338a');
    expect((await aberta()).artesDoCard.map((a) => a.nome)).toEqual(['AO VIVO HOJE XYZ (BBB)', 'PAREDAO']);
    // a V2 (ainda não liberada): a cópia nova assume a Produção na hora, e o texto dela chega ao card
    await enviar(docCom('AO VIVO HOJE'), 'envio338b', false);
    expect(roteiroDaProducao()).toBe('envio338b');
    expect((await aberta()).artesDoCard.map((a) => a.nome)).toEqual(['AO VIVO HOJE', 'PAREDAO']);
    // a revisão da V2 também chega
    await revisar('envio338b', docCom('AO VIVO HOJE NA TV'));
    expect((await aberta()).artesDoCard.map((a) => a.nome)).toEqual(['AO VIVO HOJE NA TV', 'PAREDAO']);
    // a letra nova (já liberada para exibição): o mesmo
    await enviar(docCom('AO VIVO AGORA NA TV'), 'envio338c', true);
    expect(roteiroDaProducao()).toBe('envio338c');
    const a = await aberta();
    expect(a.artesDoCard.map((x) => x.nome)).toEqual(['AO VIVO AGORA NA TV', 'PAREDAO']);
    expect(trello.itens.map((i) => i.name)).toEqual(['AO VIVO AGORA NA TV', 'PAREDAO']);
    expect(teable.fields).toMatchObject({ artes: 'AO VIVO AGORA NA TV | PAREDAO', artes_quantidade: 2 });
    expect(a.eventos.filter((e) => e.deOnde === 'roteiro').map((e) => [e.antes, e.depois, e.quem])).toEqual([
      ['AO VIVO HOJE XYZ (BBB)', 'AO VIVO HOJE', eu.nome],
      ['AO VIVO HOJE', 'AO VIVO HOJE NA TV', eu.nome],
      ['AO VIVO HOJE NA TV', 'AO VIVO AGORA NA TV', eu.nome],
    ]);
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
});
