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
import { chaveDeArte } from '../src/modelo/diferencas';

/* A lista muda a cópia do card (#339; #487, ADR 0014: nada volta ao roteiro), pela API, com o Trello e o Teable de
   mentira: renomear a arte na lista (da revisão ou do card aberto) muda o card, o checklist do Trello, a coluna do Teable
   e a linha do tempo, nunca a marca no texto da cópia da fila; o card sem roteiro (o criado à mão no Trello) edita na própria lista, e o checklist espelha; e o
   administrador sem a ligação de designer também renomeia e marca. O arnês é o do arte-unica-servidor.test.ts. */

const DIA = 86_400_000;
const ha = (n: number) => new Date(Date.now() - n * DIA).toISOString();
const CARD = 'c0ffee000000000000000339';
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
/** @param demora os milissegundos que cada escrita no Trello leva (o Trello lento: a janela entre dois pedidos) */
function trelloFalso(teable: (u: string, i?: RequestInit) => Promise<unknown>, nomes: string[], demora = 0) {
  const itens: Item[] = nomes.map((name, i) => ({ id: `item${i + 1}`, name, state: 'incomplete' }));
  let ultimo = itens.length;
  const escritas: string[] = [];
  const buscar = async (endereco: string, init: RequestInit = {}) => {
    const url = new URL(endereco);
    if (url.origin === new URL(TEABLE_FALSO.TEABLE_URL).origin) return teable(endereco, init);
    const metodo = init.method ?? 'GET';
    if (metodo !== 'GET' && demora) await new Promise((ok) => setTimeout(ok, demora));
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
    const apagado = /^\/checklists\/[^/]+\/checkItems\/([^/]+)$/.exec(c);
    if (apagado && metodo === 'DELETE') {
      const i = itens.findIndex((x) => x.id === apagado[1]);
      if (i >= 0) itens.splice(i, 1);
      return Response.json({});
    }
    const novo = /^\/checklists\/([^/]+)\/checkItems$/.exec(c);
    if (novo && metodo === 'POST') {
      const i = { id: `item${++ultimo}`, name: url.searchParams.get('name') ?? '', state: 'incomplete' };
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

type Evento = { tipo: string; antes: string | null; depois: string | null; quem: string | null; quando: string; origem?: string; deOnde?: string; desfez?: boolean };
type Duvida = { texto: string; antes: string; opcoes: string[] };
type Aberta = { artesDoCard: { nome: string; feita?: boolean; origem?: string; fogo?: number; ia?: number }[]; foraDoTexto: string[]; artesEmDuvida: Duvida[]; eventos: Evento[]; notas: Record<string, { texto: string }[]> };

/**
 * O card do BBB, com o Roteiro, o card no Trello falso e a linha na produção da arte do Teable falso.
 * @param noTrello o nome da primeira arte no checklist do card (a segunda é PAREDAO); `artes` dá a lista inteira
 * @param noTeable o nome dela na coluna das artes do Teable (o que o envio escreveu, ou o n8n)
 * @param texto o texto do Roteiro, no lugar do de `primeira`
 * @param aviso o aviso do Trello ligado (TRELLO_AVISO): `avisar` manda uma ação do card
 */
async function preparado({ noTrello = '', noTeable = '', artes, primeira, texto, escrito = false, aviso = false, semRoteiro = false, semLigacao = false, demora = 0 }: { noTrello?: string; noTeable?: string; artes?: string[]; primeira: string; texto?: ReturnType<typeof docCom>; escrito?: boolean; aviso?: boolean; semRoteiro?: boolean; semLigacao?: boolean; demora?: number }) {
  const daColuna = artes ?? [noTeable, 'PAREDAO'];
  const linha = { id: 'recBBB', fields: { card_ID: CARD, claquete: 'BBB FICTICIO 02/12 RJ', status: '[]', designers: null, arquivado: false, entregue: false, artes: daColuna.join(' | '), artes_quantidade: daColuna.length, data_entrada: ha(1), __last_modified_time: ha(1) } };
  // quem pede também é designer (o card aberto muda as artes de quem está ligado a um designer)
  const designers = semLigacao ? [] : [{ id: 'recChefe', fields: { designer: 'Chefe Designer', email: CHEFE, status: 'ativo', designer_ID: 'membroChefe' } }];
  // a linha chega ao Teable depois do envio, e o recarregar a carrega com o PROMeiro vazio (#375: só assim ele roda)
  const producaoDaArte: (typeof linha)[] = [];
  const teable = teableFalso(NOMES, { registros: { ARTE_producao: producaoDaArte, exibicoes: [], designers, atracoes: [] } });
  const t = trelloFalso(teable, artes ?? [noTrello, 'PAREDAO'], demora);
  const db = abrirBanco(':memory:');
  const app = criarApp({ db, env: aviso ? { ...ENV, ...COM_AVISO } : ENV, esperaDoAviso: 0, buscarNoTeable: teable, abrirPg: teable.abrirPg, cadastros: (env: Record<string, string>) => criarCadastros(env, { buscar: teable }), trello: (env: unknown, deps: Record<string, unknown>) => criarTrello(env, { ...deps, buscar: t.buscar }) });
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
  const ROT = 'rotbbb339';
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
  } else if (!semRoteiro) await salvar(texto ?? docCom(primeira));
  if (!semRoteiro) db.prepare("INSERT OR REPLACE INTO envios (roteiro_id, estado, card_id, url, erro, avisos, em, por_email, por_nome) VALUES (?, 'enviado', ?, ?, NULL, '[]', ?, ?, 'Chefe')").run(naFila, CARD, `https://trello.com/c/${CARD}`, ha(0.9), CHEFE);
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
  return { db, chefe, producao, aberta, salvar, enviar, revisar, roteiroDaProducao, trello: t, teable: linha, eu, ROT, avisar, naArte, apontar, enviarDaRevisao };
}

type Resposta = { aviso?: string; aberta: Aberta };

describe('a lista muda a cópia do card (#339; #487: nada volta ao roteiro)', () => {
  const renomear = async (chefe: (c: string, i?: RequestInit) => Promise<Response>, producao: string, corpo: Record<string, unknown>, status = 200) => {
    const r = await chefe('/api/producoes/renomear-arte', { method: 'POST', body: JSON.stringify({ producao, ...corpo }) });
    expect(r.status).toBe(status);
    return (await r.json()) as Resposta;
  };
  const textoDoRoteiro = (db: { prepare: (s: string) => { get: (...a: unknown[]) => { doc: string } } }, id: string) => JSON.stringify(JSON.parse(db.prepare('SELECT doc FROM roteiros WHERE id = ?').get(id).doc));
  const versoes = (db: { prepare: (s: string) => { get: (...a: unknown[]) => { n: number } } }, id: string) => db.prepare('SELECT COUNT(*) AS n FROM versoes WHERE roteiro_id = ?').get(id).n;

  it('o caso do BBB: renomear na lista muda o card, o Trello e o Teable, com o evento na linha do tempo; o texto do roteiro não (#487)', async () => {
    const { db, chefe, producao, aberta, revisar, trello, teable, ROT } = await preparado({ noTrello: 'AO VIVO HOJE XYZ (BBB)', noTeable: 'AO VIVO HOJE XYZ', primeira: 'AO VIVO HOJE XYZ' });
    expect((await aberta()).artesDoCard.map((a) => a.nome)).toEqual(['AO VIVO HOJE XYZ (BBB)', 'PAREDAO']);
    const antes = textoDoRoteiro(db, ROT);
    const guardadas = versoes(db, ROT);
    const { aberta: a, aviso } = await renomear(chefe, producao, { arte: 'AO VIVO HOJE XYZ (BBB)', nome: 'AO VIVO HOJE' });
    expect(aviso).toBeUndefined();
    expect(a.artesDoCard.map((x) => x.nome)).toEqual(['AO VIVO HOJE', 'PAREDAO']);
    // ADR 0014: nada volta ao roteiro: a marca do texto da cópia da fila fica como estava, sem versão nova no histórico
    expect(textoDoRoteiro(db, ROT)).toBe(antes);
    expect(versoes(db, ROT)).toBe(guardadas);
    // a cópia do card guarda o nome de origem (o do roteiro): a arte está mexida
    expect(a.artesDoCard[0]).toMatchObject({ nome: 'AO VIVO HOJE', origem: 'AO VIVO HOJE XYZ' });
    expect(trello.itens.map((i) => i.name)).toEqual(['AO VIVO HOJE', 'PAREDAO']);
    expect(trello.escritas).toEqual([`PUT /cards/${CARD}/checkItem/item1 AO VIVO HOJE`]);
    expect(teable.fields).toMatchObject({ artes: 'AO VIVO HOJE | PAREDAO', artes_quantidade: 2 });
    expect(a.eventos.filter((e) => e.tipo === 'arte-renomeada' && e.deOnde !== 'trello').map((e) => [e.deOnde, e.antes, e.depois, e.quem])).toEqual([['lista', 'AO VIVO HOJE XYZ (BBB)', 'AO VIVO HOJE', 'Chefe Designer']]);
    // a revisão que salva o texto com o mesmo nome do card depois não muda o card de novo: a arte passa a ser intocada
    await revisar(ROT, docCom('AO VIVO HOJE'));
    const depois = await aberta();
    expect(depois.artesDoCard.map((x) => x.nome)).toEqual(['AO VIVO HOJE', 'PAREDAO']);
    expect(depois.artesDoCard[0]).toMatchObject({ origem: 'AO VIVO HOJE' });
    expect(depois.eventos.filter((e) => e.tipo.startsWith('arte-') && e.deOnde !== 'trello').length).toBe(1);
    expect(trello.escritas.length).toBe(1);
  });

  it('o desfazer devolve o nome no card, marcado como desfeito; o texto do roteiro nunca mudou (#487)', async () => {
    const { db, chefe, producao, aberta, trello, ROT } = await preparado({ noTrello: 'PRIMEIRA', noTeable: 'PRIMEIRA', primeira: 'PRIMEIRA' });
    await aberta();
    const antes = textoDoRoteiro(db, ROT);
    const guardadas = versoes(db, ROT);
    await renomear(chefe, producao, { arte: 'PRIMEIRA', nome: 'SEGUNDA' });
    expect(textoDoRoteiro(db, ROT)).toBe(antes);
    const { aberta: a } = await renomear(chefe, producao, { arte: 'SEGUNDA', nome: 'PRIMEIRA', desfazer: true });
    expect(textoDoRoteiro(db, ROT)).toBe(antes);
    expect(versoes(db, ROT)).toBe(guardadas);
    expect(a.artesDoCard.map((x) => x.nome)).toEqual(['PRIMEIRA', 'PAREDAO']);
    expect(a.artesDoCard[0]).toMatchObject({ origem: 'PRIMEIRA' });
    expect(trello.itens.map((i) => i.name)).toEqual(['PRIMEIRA', 'PAREDAO']);
    expect(a.eventos.filter((e) => e.tipo === 'arte-renomeada').map((e) => [e.antes, e.depois, !!e.desfez])).toEqual([
      ['PRIMEIRA', 'SEGUNDA', false],
      ['SEGUNDA', 'PRIMEIRA', true],
    ]);
  });

  it('a dica "no card: X" do roteiro: aparece com a arte mexida e some quando o card volta ao nome do roteiro (#487)', async () => {
    const { chefe, producao, aberta, ROT } = await preparado({ noTrello: 'SORTEIO 13 DE DEZEMBRO', noTeable: 'SORTEIO 13 DE DEZEMBRO', primeira: 'SORTEIO 13 DE DEZEMBRO' });
    await aberta();
    const dicas = async () => ((await (await chefe(`/api/roteiros/${ROT}/artes-no-card`)).json()) as { artes: unknown[] }).artes;
    expect(await dicas()).toEqual([]);
    await renomear(chefe, producao, { arte: 'SORTEIO 13 DE DEZEMBRO', nome: 'GANHE UM KIT' });
    expect(await dicas()).toEqual([{ roteiro: 'SORTEIO 13 DE DEZEMBRO', card: 'GANHE UM KIT' }]);
    // o "usar a do roteiro" é o renomear de volta ao nome de origem
    await renomear(chefe, producao, { arte: 'GANHE UM KIT', nome: 'SORTEIO 13 DE DEZEMBRO' });
    expect(await dicas()).toEqual([]);
  });

  it('o texto que ainda não foi lido pelo card (sem o visto) também não muda; a arte fica sem vínculo até o card ler o texto (#487)', async () => {
    const { db, chefe, producao, aberta, ROT } = await preparado({ noTrello: 'PRIMEIRA', noTeable: 'PRIMEIRA', primeira: 'PRIMEIRA' });
    await aberta();
    db.prepare('UPDATE producoes SET texto_visto = NULL, artes_origem = NULL WHERE id = ?').run(producao);
    const antes = textoDoRoteiro(db, ROT);
    const guardadas = versoes(db, ROT);
    const { aberta: a } = await renomear(chefe, producao, { arte: 'PRIMEIRA', nome: 'SEGUNDA' });
    expect(textoDoRoteiro(db, ROT)).toBe(antes);
    expect(versoes(db, ROT)).toBe(guardadas);
    expect(a.artesDoCard[0].nome).toBe('SEGUNDA');
    expect(a.artesDoCard[0].origem).toBeUndefined();
  });

  it('o card sem roteiro (criado à mão no Trello): a lista é a fonte, e o checklist espelha', async () => {
    const { chefe, producao, aberta, trello, teable } = await preparado({ noTrello: 'ARTE DO TRELLO', noTeable: 'ARTE DO TRELLO', primeira: '', semRoteiro: true });
    expect((await aberta()).artesDoCard.map((a) => a.nome)).toEqual(['ARTE DO TRELLO', 'PAREDAO']);
    const { aberta: a, aviso } = await renomear(chefe, producao, { arte: 'ARTE DO TRELLO', nome: 'ARTE DA LISTA' });
    expect(aviso).toBeUndefined();
    expect(a.artesDoCard.map((x) => x.nome)).toEqual(['ARTE DA LISTA', 'PAREDAO']);
    expect(trello.itens.map((i) => i.name)).toEqual(['ARTE DA LISTA', 'PAREDAO']);
    expect(teable.fields).toMatchObject({ artes: 'ARTE DA LISTA | PAREDAO', artes_quantidade: 2 });
    expect(a.eventos.filter((e) => e.tipo === 'arte-renomeada').map((e) => [e.deOnde, e.antes, e.depois, e.quem])).toEqual([['lista', 'ARTE DO TRELLO', 'ARTE DA LISTA', 'Chefe Designer']]);
  });

  it('o administrador sem a ligação de designer também renomeia e marca', async () => {
    const { chefe, producao, aberta, trello } = await preparado({ noTrello: 'PRIMEIRA', noTeable: 'PRIMEIRA', primeira: 'PRIMEIRA', semLigacao: true });
    await aberta();
    expect((await renomear(chefe, producao, { arte: 'PRIMEIRA', nome: 'SEGUNDA' })).aberta.artesDoCard.map((x) => x.nome)).toEqual(['SEGUNDA', 'PAREDAO']);
    const r = await chefe('/api/producoes/arte', { method: 'POST', body: JSON.stringify({ producao, arte: 'SEGUNDA', acao: 'marcar' }) });
    expect(r.status).toBe(200);
    expect(trello.escritas.at(-1)).toMatch(/^PUT \/cards\/[0-9a-f]+\/checkItem\/item1/);
    expect(((await r.json()) as Resposta).aberta.artesDoCard.find((x) => x.nome === 'SEGUNDA')).toMatchObject({ feita: true });
    // o resto do card continua pedindo a ligação
    expect((await chefe('/api/producoes/arte', { method: 'POST', body: JSON.stringify({ producao, arte: 'PAREDAO', acao: 'apagar' }) })).status).toBe(403);
  });

  it('recusa o nome que já é de outra arte, a arte que não está no card e a alteração', async () => {
    const { db, chefe, producao, aberta, trello } = await preparado({ noTrello: 'PRIMEIRA', noTeable: 'PRIMEIRA', primeira: 'PRIMEIRA' });
    await aberta();
    await renomear(chefe, producao, { arte: 'PRIMEIRA', nome: 'Paredão!' }, 409);
    await renomear(chefe, producao, { arte: 'NENHUMA', nome: 'OUTRA' }, 404);
    await renomear(chefe, producao, { arte: 'PRIMEIRA', nome: 'ALTERAÇÃO: OUTRA' }, 400);
    await renomear(chefe, producao, { arte: 'PRIMEIRA', nome: ' ! ' }, 400);
    expect(trello.escritas).toEqual([]);
    // quem só vê o card (o editor, o convidado) não renomeia
    for (const papel of ['editor', 'convidado']) {
      darPapel(db, 'ana@empresa.com', papel);
      const r = await fetch((await chefe('/api/eu')).url.replace('/api/eu', '/api/producoes/renomear-arte'), { method: 'POST', body: JSON.stringify({ producao, arte: 'PRIMEIRA', nome: 'OUTRA' }), headers: { 'cf-access-authenticated-user-email': 'ana@empresa.com', 'content-type': 'application/json' } });
      expect(r.status, papel).toBe(403);
    }
  });

  it('#605: a alteração se edita na lista como a arte: o prefixo fica, a caixa fica, e a marca, o fogo, a IA e a nota vão junto', async () => {
    const { chefe, producao, aberta, trello, teable, naArte } = await preparado({ noTrello: 'PRIMEIRA', noTeable: 'PRIMEIRA', primeira: 'PRIMEIRA' });
    await aberta();
    await naArte({ arte: 'sorteio dia 13', acao: 'incluir', alteracao: true });
    const antes = 'ALTERAÇÃO: sorteio dia 13';
    expect((await aberta()).artesDoCard.map((a) => a.nome)).toContain(antes);
    const pedir = (rota: string, corpo: Record<string, unknown>) => chefe(rota, { method: 'POST', body: JSON.stringify({ producao, ...corpo }) });
    expect((await pedir('/api/producoes/fogo', { arte: antes, nivel: 3 })).status).toBe(200);
    expect((await pedir('/api/producoes/ia', { arte: antes, nivel: 2 })).status).toBe(200);
    expect((await pedir('/api/producoes/nota', { arte: antes, texto: 'Era dia 12.' })).status).toBe(200);
    await naArte({ arte: antes, acao: 'marcar' });
    const escritas = trello.escritas.length;
    const { aberta: a } = await renomear(chefe, producao, { arte: antes, nome: 'ALTERAÇÃO: sorteio dia 12 de Dezembro' });
    expect(a.artesDoCard.find((x) => x.nome === 'ALTERAÇÃO: sorteio dia 12 de Dezembro')).toMatchObject({ feita: true, fogo: 3, ia: 2 });
    expect(a.artesDoCard.some((x) => x.nome === antes)).toBe(false);
    expect(Object.values(a.notas).flat().map((n) => n.texto)).toEqual(['Era dia 12.']);
    expect(Object.keys(a.notas)).toEqual([chaveDeArte('ALTERAÇÃO: sorteio dia 12 de Dezembro')]);
    // o checklist do Trello leva o texto novo, com o prefixo e a caixa; a coluna das artes do Teable não tem alteração
    expect(trello.itens.map((i) => i.name)).toContain('ALTERAÇÃO: sorteio dia 12 de Dezembro');
    expect(trello.escritas.slice(escritas)).toEqual([`PUT /cards/${CARD}/checkItem/item3 ALTERAÇÃO: sorteio dia 12 de Dezembro`]);
    expect(teable.fields.artes).toBe('PRIMEIRA | PAREDAO');
    // só a caixa: a mesma alteração, com a marca, o fogo e a nota
    const { aberta: b } = await renomear(chefe, producao, { arte: 'ALTERAÇÃO: sorteio dia 12 de Dezembro', nome: 'ALTERAÇÃO: Sorteio dia 12 de dezembro' });
    expect(b.artesDoCard.find((x) => x.nome === 'ALTERAÇÃO: Sorteio dia 12 de dezembro')).toMatchObject({ feita: true, fogo: 3, ia: 2 });
    // a arte não vira alteração, nem a alteração vira arte
    await renomear(chefe, producao, { arte: 'ALTERAÇÃO: Sorteio dia 12 de dezembro', nome: 'SORTEIO' }, 400);
    await renomear(chefe, producao, { arte: 'PRIMEIRA', nome: 'ALTERAÇÃO: PRIMEIRA' }, 400);
  });

  it('#605: o texto da alteração tem as mensagens dele: o limite de 100 letras e o nome que já é de outra alteração', async () => {
    const { chefe, producao, aberta, trello, naArte } = await preparado({ noTrello: 'PRIMEIRA', noTeable: 'PRIMEIRA', primeira: 'PRIMEIRA' });
    await aberta();
    await naArte({ arte: 'sorteio dia 13', acao: 'incluir', alteracao: true });
    await naArte({ arte: 'trocar a cor', acao: 'incluir', alteracao: true });
    const escritas = trello.escritas.length;
    const r = await renomear(chefe, producao, { arte: 'ALTERAÇÃO: sorteio dia 13', nome: 'ALTERAÇÃO: Trocar a cor' }, 409);
    expect(r).toMatchObject({ erro: 'O card já tem a alteração Trocar a cor.' });
    const longa = await renomear(chefe, producao, { arte: 'ALTERAÇÃO: sorteio dia 13', nome: `ALTERAÇÃO: ${'a'.repeat(101)}` }, 400);
    expect(longa).toMatchObject({ erro: 'O texto da alteração tem no máximo 100 letras.' });
    await renomear(chefe, producao, { arte: 'ALTERAÇÃO: sorteio dia 13', nome: `ALTERAÇÃO: ${'a'.repeat(100)}` });
    expect(trello.escritas.length).toBe(escritas + 1);
  });

  it('#605: a arte fora do texto, no card com Roteiro, leva o fogo e a IA para o nome novo', async () => {
    const { chefe, producao, aberta, naArte } = await preparado({ noTrello: 'PRIMEIRA', noTeable: 'PRIMEIRA', primeira: 'PRIMEIRA' });
    await aberta();
    await naArte({ arte: 'VINHETA', acao: 'incluir' });
    const pedir = (rota: string, corpo: Record<string, unknown>) => chefe(rota, { method: 'POST', body: JSON.stringify({ producao, ...corpo }) });
    expect((await pedir('/api/producoes/fogo', { arte: 'VINHETA', nivel: 3 })).status).toBe(200);
    expect((await pedir('/api/producoes/ia', { arte: 'VINHETA', nivel: 2 })).status).toBe(200);
    const { aberta: a } = await renomear(chefe, producao, { arte: 'VINHETA', nome: 'VINHETA DO SORTEIO' });
    const vinheta = a.artesDoCard.find((x) => x.nome === 'VINHETA DO SORTEIO');
    expect(vinheta?.origem).toBeUndefined();
    expect(vinheta).toMatchObject({ fogo: 3, ia: 2 });
    // o nome antigo não guarda a marca: ele de volta não tem fogo
    await naArte({ arte: 'VINHETA', acao: 'incluir' });
    expect((await aberta()).artesDoCard.find((x) => x.nome === 'VINHETA')).toMatchObject({ fogo: 1, ia: 0 });
  });

  it('#605: a alteração do card sem Roteiro leva o fogo, a IA e a nota para o texto novo', async () => {
    const { chefe, producao, aberta, naArte } = await preparado({ noTrello: 'ARTE DO TRELLO', noTeable: 'ARTE DO TRELLO', primeira: '', semRoteiro: true });
    await aberta();
    await naArte({ arte: 'sorteio dia 13', acao: 'incluir', alteracao: true });
    const antes = 'ALTERAÇÃO: sorteio dia 13';
    const pedir = (rota: string, corpo: Record<string, unknown>) => chefe(rota, { method: 'POST', body: JSON.stringify({ producao, ...corpo }) });
    expect((await pedir('/api/producoes/fogo', { arte: antes, nivel: 2 })).status).toBe(200);
    expect((await pedir('/api/producoes/ia', { arte: antes, nivel: 4 })).status).toBe(200);
    expect((await pedir('/api/producoes/nota', { arte: antes, texto: 'Era dia 12.' })).status).toBe(200);
    const { aberta: a } = await renomear(chefe, producao, { arte: antes, nome: 'ALTERAÇÃO: sorteio dia 12' });
    expect(a.artesDoCard.find((x) => x.nome === 'ALTERAÇÃO: sorteio dia 12')).toMatchObject({ fogo: 2, ia: 4 });
    expect(Object.keys(a.notas)).toEqual([chaveDeArte('ALTERAÇÃO: sorteio dia 12')]);
  });

  it('#605: dois renomeios seguidos com o Trello lento (A → B e B → A): o fogo, a IA e a nota terminam em A', async () => {
    const { chefe, producao, aberta, naArte } = await preparado({ noTrello: 'PRIMEIRA', noTeable: 'PRIMEIRA', primeira: 'PRIMEIRA', demora: 300 });
    await aberta();
    await naArte({ arte: 'sorteio', acao: 'incluir', alteracao: true });
    const [a, b] = ['ALTERAÇÃO: sorteio', 'ALTERAÇÃO: sorteio dia 12'];
    const pedir = (rota: string, corpo: Record<string, unknown>) => chefe(rota, { method: 'POST', body: JSON.stringify({ producao, ...corpo }) });
    expect((await pedir('/api/producoes/fogo', { arte: a, nivel: 3 })).status).toBe(200);
    expect((await pedir('/api/producoes/ia', { arte: a, nivel: 2 })).status).toBe(200);
    expect((await pedir('/api/producoes/nota', { arte: a, texto: 'Era dia 12.' })).status).toBe(200);
    const ida = renomear(chefe, producao, { arte: a, nome: b });
    await new Promise((ok) => setTimeout(ok, 100));
    const volta = renomear(chefe, producao, { arte: b, nome: a });
    await Promise.all([ida, volta]);
    const fim = await aberta();
    expect(fim.artesDoCard.find((x) => x.nome === a)).toMatchObject({ fogo: 3, ia: 2 });
    expect(Object.keys(fim.notas)).toEqual([chaveDeArte(a)]);
  });

  it('#605: quem edita chamadas edita o texto da alteração que ele incluiu, e só dela; o "ver como" editor segue a mesma regra', async () => {
    const { db, chefe, producao, aberta, naArte } = await preparado({ noTrello: 'PRIMEIRA', noTeable: 'PRIMEIRA', primeira: 'PRIMEIRA' });
    await aberta();
    darPapel(db, 'ana@empresa.com', 'editor');
    const base = (await chefe('/api/eu')).url.replace('/api/eu', '');
    const comoAna = (caminho: string, corpo: Record<string, unknown>) => fetch(base + caminho, { method: 'POST', body: JSON.stringify({ producao, ...corpo }), headers: { 'cf-access-authenticated-user-email': 'ana@empresa.com', 'content-type': 'application/json' } });
    await naArte({ arte: 'trocar o selo', acao: 'incluir', alteracao: true });
    expect((await comoAna('/api/producoes/arte', { arte: 'sorteio dia 13', acao: 'incluir', alteracao: true })).status).toBe(200);
    const daAna = (await (await fetch(`${base}/api/producoes/aberta?producao=${producao}`, { headers: { 'cf-access-authenticated-user-email': 'ana@empresa.com' } })).json()) as { artesDoCard: { nome: string; incluidaPorVoce?: boolean }[] };
    expect(daAna.artesDoCard.filter((a) => a.incluidaPorVoce).map((a) => a.nome)).toEqual(['ALTERAÇÃO: sorteio dia 13']);
    // a dela, também de novo depois de editada; a do outro e a arte, não
    expect((await comoAna('/api/producoes/renomear-arte', { arte: 'ALTERAÇÃO: sorteio dia 13', nome: 'ALTERAÇÃO: sorteio dia 12' })).status).toBe(200);
    expect((await comoAna('/api/producoes/renomear-arte', { arte: 'ALTERAÇÃO: sorteio dia 12', nome: 'ALTERAÇÃO: sorteio no domingo' })).status).toBe(200);
    expect((await comoAna('/api/producoes/renomear-arte', { arte: 'ALTERAÇÃO: trocar o selo', nome: 'ALTERAÇÃO: outro selo' })).status).toBe(403);
    expect((await comoAna('/api/producoes/renomear-arte', { arte: 'PRIMEIRA', nome: 'OUTRA' })).status).toBe(403);
    expect((await aberta()).artesDoCard.map((a) => a.nome)).toEqual(['PRIMEIRA', 'PAREDAO', 'ALTERAÇÃO: trocar o selo', 'ALTERAÇÃO: sorteio no domingo']);
    // o administrador vendo como editor: edita a que ele incluiu, não a da Ana
    const comoEditor = (corpo: Record<string, unknown>) => chefe('/api/producoes/renomear-arte', { method: 'POST', body: JSON.stringify({ producao, ...corpo }), headers: { 'x-ver-como': 'editor' } });
    expect((await comoEditor({ arte: 'ALTERAÇÃO: sorteio no domingo', nome: 'ALTERAÇÃO: sorteio' })).status).toBe(403);
    expect((await comoEditor({ arte: 'ALTERAÇÃO: trocar o selo', nome: 'ALTERAÇÃO: trocar o selo da Globo' })).status).toBe(200);
  });

  it('#391: o card aberto diz o que ficou fora do card: as do acervo, as marcadas ✓ e as ✕, com o "N no texto · M a produzir"', async () => {
    const { chefe, aberta, roteiroDaProducao } = await preparado({ noTrello: 'HOJE', noTeable: 'HOJE', primeira: 'HOJE' });
    const id = roteiroDaProducao();
    const r = await (await chefe(`/api/roteiros/${id}`)).json();
    const meta = { ...r.meta, jaExistem: [{ arte: 'HOJE', chave: 'HOJE', tipo: '', claquete: 'BBB 01/12 RJ' }], naoProduzir: ['PAREDAO'] };
    expect((await chefe(`/api/roteiros/${id}`, { method: 'PUT', body: JSON.stringify({ roteiro: { ...r, meta }, nArtes: 0 }) })).status).toBe(200);
    const roteiro = ((await aberta()) as unknown as { roteiro: { artesDoTexto?: unknown } }).roteiro;
    expect(roteiro.artesDoTexto).toEqual({ noTexto: 2, aProduzir: 0, jaExistem: [{ texto: 'HOJE', deOnde: 'acervo', origem: { claquete: 'BBB 01/12 RJ' } }], naoProduzir: ['PAREDAO'] });
  });

  describe('o nome de uma arte apagada', () => {
    const nomes = async (aberta: () => Promise<Aberta>) => (await aberta()).artesDoCard.map((a) => a.nome);

    it('renomear na lista: a arte fica no card, no Trello e no Teable; o desfazer devolve o nome', async () => {
      const { chefe, producao, aberta, naArte, trello, teable } = await preparado({ artes: ['VINHETA', 'HOJE', 'DOMINGO'], semRoteiro: true, primeira: '' });
      await aberta();
      await naArte({ arte: 'HOJE', acao: 'marcar' });
      await naArte({ arte: 'HOJE', acao: 'apagar' });
      const { aberta: a } = await renomear(chefe, producao, { arte: 'VINHETA', nome: 'HOJE' });
      expect(a.artesDoCard.map((x) => [x.nome, x.feita])).toEqual([['HOJE', false], ['DOMINGO', false]]);
      expect(trello.itens.map((i) => i.name)).toEqual(['HOJE', 'DOMINGO']);
      expect(teable.fields).toMatchObject({ artes: 'HOJE | DOMINGO', artes_quantidade: 2 });
      await renomear(chefe, producao, { arte: 'HOJE', nome: 'VINHETA', desfazer: true });
      expect(await nomes(aberta)).toEqual(['VINHETA', 'DOMINGO']);
      expect(teable.fields).toMatchObject({ artes: 'VINHETA | DOMINGO', artes_quantidade: 2 });
    });

    it('a incluída no card e a alteração também', async () => {
      const { chefe, producao, aberta, naArte } = await preparado({ artes: ['HOJE', 'DOMINGO'], semRoteiro: true, primeira: '' });
      await aberta();
      await naArte({ arte: 'HOJE', acao: 'apagar' });
      await naArte({ arte: 'VINHETA', acao: 'incluir' });
      await renomear(chefe, producao, { arte: 'VINHETA', nome: 'HOJE' });
      await naArte({ arte: 'trocar a cor', acao: 'incluir', alteracao: true });
      await naArte({ arte: 'trocar o selo', acao: 'incluir', alteracao: true });
      await naArte({ arte: 'ALTERAÇÃO: trocar a cor', acao: 'apagar' });
      await renomear(chefe, producao, { arte: 'ALTERAÇÃO: trocar o selo', nome: 'ALTERAÇÃO: trocar a cor' });
      expect((await nomes(aberta)).sort()).toEqual(['ALTERAÇÃO: trocar a cor', 'DOMINGO', 'HOJE']);
    });

    it('a arte de vários tipos leva todos os itens', async () => {
      const { chefe, producao, aberta, naArte, trello } = await preparado({ artes: ['HOJE (RDP)', 'HOJE (CRT)', 'VINHETA (RDP)', 'VINHETA (CRT)'], semRoteiro: true, primeira: '' });
      await aberta();
      await naArte({ arte: 'HOJE', acao: 'apagar' });
      await renomear(chefe, producao, { arte: 'VINHETA', nome: 'HOJE' });
      const [hoje, ...resto] = (await aberta()).artesDoCard as { nome: string; itens?: string[] }[];
      expect(hoje).toMatchObject({ nome: 'HOJE', itens: ['HOJE (RDP)', 'HOJE (CRT)'] });
      expect(resto).toEqual([]);
      expect(trello.itens.map((i) => i.name)).toEqual(['HOJE (RDP)', 'HOJE (CRT)']);
    });

    it('incluir de novo a apagada também vale', async () => {
      const { aberta, naArte } = await preparado({ artes: ['VINHETA', 'HOJE'], semRoteiro: true, primeira: '' });
      await aberta();
      await naArte({ arte: 'HOJE', acao: 'apagar' });
      await naArte({ arte: 'HOJE', acao: 'incluir' });
      expect(await nomes(aberta)).toEqual(['VINHETA', 'HOJE']);
    });
  });
});

describe('as marcas da arte que toma o nome de uma apagada', () => {
  const fazer = async (chefe: (c: string, i?: RequestInit) => Promise<Response>, rota: string, corpo: Record<string, unknown>) => expect((await chefe(`/api/producoes/${rota}`, { method: 'POST', body: JSON.stringify(corpo) })).status).toBe(200);

  it('com roteiro, ela mostra as dela; desfeitos o renomear e o apagar, cada uma tem as suas de volta', async () => {
    const { chefe, producao, aberta, naArte } = await preparado({ noTrello: 'PRIMEIRA', noTeable: 'PRIMEIRA', primeira: 'PRIMEIRA' });
    const marcas = async () => Object.fromEntries((await aberta()).artesDoCard.map((a) => [a.nome, [a.fogo, a.ia]]));
    await aberta();
    await fazer(chefe, 'fogo', { producao, arte: 'PRIMEIRA', nivel: 3 });
    await fazer(chefe, 'fogo', { producao, arte: 'PAREDAO', nivel: 2 });
    await fazer(chefe, 'ia', { producao, arte: 'PAREDAO', nivel: 1 });
    await naArte({ arte: 'PAREDAO', acao: 'apagar' });
    await fazer(chefe, 'renomear-arte', { producao, arte: 'PRIMEIRA', nome: 'PAREDAO' });
    expect(await marcas()).toEqual({ PAREDAO: [3, 0] });
    await fazer(chefe, 'renomear-arte', { producao, arte: 'PAREDAO', nome: 'PRIMEIRA', desfazer: true });
    await naArte({ arte: 'PAREDAO', acao: 'voltar' });
    expect(await marcas()).toEqual({ PRIMEIRA: [3, 0], PAREDAO: [2, 1] });
  });

  it('a arte de vários tipos leva o designer quando muda de nome', async () => {
    const { chefe, producao, aberta } = await preparado({ artes: ['VINHETA (RDP)', 'VINHETA (CRT)', 'HOJE'], semRoteiro: true, primeira: '' });
    await aberta();
    await fazer(chefe, 'designer-da-arte', { producao, arte: 'VINHETA', designer: 'Chefe Designer', entra: true });
    await fazer(chefe, 'renomear-arte', { producao, arte: 'VINHETA', nome: 'NOVA' });
    expect((await aberta()).artesDoCard[0]).toMatchObject({ nome: 'NOVA', designers: ['Chefe Designer'] });
  });

  it('a apagada incluída de novo é a mesma: volta com as marcas e segue o roteiro', async () => {
    const { chefe, producao, aberta, naArte, revisar, ROT, trello } = await preparado({ noTrello: 'PRIMEIRA', noTeable: 'PRIMEIRA', primeira: 'PRIMEIRA' });
    await aberta();
    await fazer(chefe, 'fogo', { producao, arte: 'PRIMEIRA', nivel: 3 });
    await fazer(chefe, 'ia', { producao, arte: 'PRIMEIRA', nivel: 1 });
    await fazer(chefe, 'designer-da-arte', { producao, arte: 'PRIMEIRA', designer: 'Chefe Designer', entra: true });
    await naArte({ arte: 'PRIMEIRA', acao: 'marcar' });
    const antes = (await aberta()).artesDoCard.find((a) => a.nome === 'PRIMEIRA');
    await naArte({ arte: 'PRIMEIRA', acao: 'apagar' });
    await naArte({ arte: 'PRIMEIRA', acao: 'incluir' });
    expect((await aberta()).artesDoCard.find((a) => a.nome === 'PRIMEIRA')).toEqual(antes);
    await revisar(ROT, docCom('PRIMEIRA NOVA'));
    const depois = await aberta();
    expect(depois.artesDoCard.map((a) => a.nome).sort()).toEqual(['PAREDAO', 'PRIMEIRA NOVA']);
    expect(depois.eventos.find((e) => e.tipo === 'arte-renomeada')).toMatchObject({ antes: 'PRIMEIRA', depois: 'PRIMEIRA NOVA' });
    expect(trello.itens.map((i) => i.name).sort()).toEqual(['PAREDAO', 'PRIMEIRA NOVA']);
  });

  it('incluir o nome de uma apagada que outra arte tomou e largou traz a apagada', async () => {
    const { chefe, producao, aberta, naArte } = await preparado({ noTrello: 'PRIMEIRA', noTeable: 'PRIMEIRA', primeira: 'PRIMEIRA' });
    await aberta();
    await fazer(chefe, 'fogo', { producao, arte: 'PAREDAO', nivel: 3 });
    await naArte({ arte: 'PAREDAO', acao: 'marcar' });
    await naArte({ arte: 'PAREDAO', acao: 'apagar' });
    await fazer(chefe, 'renomear-arte', { producao, arte: 'PRIMEIRA', nome: 'PAREDAO' });
    await fazer(chefe, 'renomear-arte', { producao, arte: 'PAREDAO', nome: 'PRIMEIRA' });
    await naArte({ arte: 'PAREDAO', acao: 'incluir' });
    const artes = Object.fromEntries((await aberta()).artesDoCard.map((a) => [a.nome, a]));
    expect(artes.PAREDAO).toMatchObject({ feita: true, fogo: 3, origem: 'PAREDAO' });
    expect(artes.PRIMEIRA).toMatchObject({ feita: false, fogo: 1, origem: 'PRIMEIRA' });
  });

  it('incluir o nome de uma arte do texto que o card não tem dá o vínculo; a que o tinha fica com o fogo dela', async () => {
    const { chefe, producao, aberta, naArte } = await preparado({ noTrello: 'PRIMEIRA', noTeable: 'PRIMEIRA', primeira: 'PRIMEIRA' });
    await aberta();
    await fazer(chefe, 'fogo', { producao, arte: 'PRIMEIRA', nivel: 3 });
    await fazer(chefe, 'renomear-arte', { producao, arte: 'PRIMEIRA', nome: 'SELO' });
    await naArte({ arte: 'SELO', acao: 'apagar' });
    await naArte({ arte: 'PRIMEIRA', acao: 'incluir' });
    expect((await aberta()).artesDoCard.find((a) => a.nome === 'PRIMEIRA')).toMatchObject({ origem: 'PRIMEIRA', fogo: 3 });
    await fazer(chefe, 'fogo', { producao, arte: 'PRIMEIRA', nivel: 2 });
    await naArte({ arte: 'SELO', acao: 'voltar' });
    expect((await aberta()).artesDoCard.find((a) => a.nome === 'SELO')).toMatchObject({ fogo: 3 });
  });

  it('a não feita que sai do texto do roteiro e volta fica com o designer', async () => {
    const { chefe, producao, aberta, revisar, ROT } = await preparado({ noTrello: 'PRIMEIRA', noTeable: 'PRIMEIRA', primeira: 'PRIMEIRA' });
    await aberta();
    await fazer(chefe, 'designer-da-arte', { producao, arte: 'PRIMEIRA', designer: 'Chefe Designer', entra: true });
    const inteiro = docCom('PRIMEIRA');
    await revisar(ROT, { ...inteiro, content: inteiro.content.filter((_, i) => i !== 1) });
    expect((await aberta()).artesDoCard.map((a) => a.nome)).toEqual(['PAREDAO']);
    await revisar(ROT, inteiro);
    expect((await aberta()).artesDoCard.find((a) => a.nome === 'PRIMEIRA')).toMatchObject({ designers: ['Chefe Designer'], origem: 'PRIMEIRA' });
  });

  it('a pessoa tirada do card não volta com a apagada que outra arte tinha tomado o nome', async () => {
    const { chefe, producao, aberta, naArte } = await preparado({ artes: ['VINHETA', 'HOJE'], semRoteiro: true, primeira: '' });
    await aberta();
    await fazer(chefe, 'designer-da-arte', { producao, arte: 'HOJE', designer: 'Chefe Designer', entra: true });
    await naArte({ arte: 'HOJE', acao: 'apagar' });
    await fazer(chefe, 'renomear-arte', { producao, arte: 'VINHETA', nome: 'HOJE' });
    await fazer(chefe, 'designer', { producao, designer: 'Chefe Designer', entra: false });
    await fazer(chefe, 'renomear-arte', { producao, arte: 'HOJE', nome: 'VINHETA', desfazer: true });
    await naArte({ arte: 'HOJE', acao: 'voltar' });
    const { artesDoCard } = (await aberta()) as unknown as { artesDoCard: { designers?: string[] }[] };
    expect(artesDoCard.map((a) => a.designers ?? [])).toEqual([[], []]);
  });
});

/* As marcas de cada arte (servidor/marcas-das-artes.mjs) num sorteio de cliques, contra um modelo do que a pessoa pediu:
   a arte leva a feita, o fogo, o uso de IA, o designer e o vínculo com o roteiro quando muda de nome; a apagada fica com
   os dela, e volta com eles quando é incluída de novo com o mesmo nome (à mão ou pelo texto do roteiro).
   `SEMENTES=1-500` roda outras; a falha diz a semente e os cliques. */
describe('as marcas acompanham a arte (sorteio)', () => {
  type Arte = { nome: string; itens: string[]; origem?: string; feita: boolean; fogo: number; ia: number; designers: string[] };
  const NOMES_DAS_ARTES = ['HOJE', 'VINHETA', 'DOMINGO', 'CHAMADA', 'SELO'];
  const TIPOS = ['RDP', 'CRT'];
  const comTipos = (nome: string, varios: boolean) => (varios ? TIPOS.map((t) => `${nome} (${t})`) : [nome]);
  const sorteador = (semente: number) => () => {
    semente = (semente + 0x6d2b79f5) | 0;
    let t = Math.imul(semente ^ (semente >>> 15), 1 | semente);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  // 217, 1058 e 1380: o nível que passa a ficar a parte não deixa cópia no nome da arte; 227 e 1593: nem toma o da apagada ou o do texto
  const sementes = (process.env.SEMENTES ?? '1-8,217,227,1058,1380,1593').split(',').flatMap((faixa) => {
    const [de, ate = de] = faixa.split('-').map(Number);
    return Array.from({ length: ate - de + 1 }, (_, i) => de + i);
  });

  it.each(sementes.flatMap((s) => [[s, 'com roteiro'], [s, 'sem roteiro']] as const))('semente %i, %s', async (semente, qual) => {
    const comRoteiro = qual === 'com roteiro';
    const sorteio = sorteador(semente);
    const um = <T,>(l: readonly T[]) => l[Math.floor(sorteio() * l.length)];
    let vivas: Arte[] = NOMES_DAS_ARTES.slice(0, 3).map((nome) => ({ nome, itens: comTipos(nome, sorteio() < 0.4), ...(comRoteiro ? { origem: nome } : {}), feita: false, fogo: 1, ia: 0, designers: [] }));
    const apagadas: Arte[] = [];
    // as artes do roteiro: os tipos de cada uma, o fogo e o uso de IA marcados nele e se o texto de agora tem a arte
    const doTexto = new Map((comRoteiro ? vivas : []).map((a) => [a.nome, { itens: a.itens, fogo: 1, ia: 0, tem: true, incerto: false }]));
    const texto = () => ({
      type: 'doc',
      content: [P('LOC: SOLTO'), ...[...doTexto].filter(([, a]) => a.tem).flatMap(([nome, a]) => a.itens.map((_, t) => ({ type: 'paragraph', content: [{ type: 'text', text: nome, marks: [{ type: 'arte', attrs: { id: `m${nome}${t}`, subtipo: a.itens.length > 1 ? ['rodape', 'cartao'][t] : '', sugerido: false } }] }] })))],
    });
    const { chefe, producao, aberta, revisar, roteiroDaProducao } = await preparado({ artes: vivas.flatMap((a) => a.itens), primeira: '', texto: texto(), semRoteiro: !comRoteiro });
    const cliques: string[] = [];
    const pedir = async (rota: string, corpo: Record<string, unknown>) => {
      cliques.push(`${rota} ${JSON.stringify(corpo)}`);
      const r = await chefe(`/api/producoes/${rota}`, { method: 'POST', body: JSON.stringify({ producao, ...corpo }) });
      expect(r.status, `${cliques.join('\n')}\n${await r.clone().text()}`.slice(0, 4000)).toBe(200);
    };
    const salvarOTexto = async (o: string) => {
      cliques.push(o);
      await revisar(roteiroDaProducao(), texto());
    };
    const livre = (nome: string) => !vivas.some((a) => a.nome === nome);
    const iguais = (a: string[], b: string[]) => a.join() === b.join();
    const apagada = (nome: string) => apagadas.find((x) => x.nome === nome);
    const devolver = (a: Arte) => {
      apagadas.splice(apagadas.indexOf(a), 1);
      vivas.push(a);
    };
    const apagar = (a: Arte) => {
      vivas = vivas.filter((x) => x !== a);
      apagadas.unshift(a);
    };
    /** A arte do texto que o card não tem é a do roteiro: com o vínculo e as marcas dele. */
    const nova = async (nome: string, itens = [nome], peloTexto = false): Promise<Arte> => {
      const t = doTexto.get(nome);
      const dela = !!t?.tem && iguais(t.itens, itens) && (peloTexto || !vivas.some((a) => a.origem === nome));
      // o texto de agora não tem a arte, e o roteiro pode ter ficado com as marcas do nome: valem as que a tela mostra
      const { fogo, ia } = dela && !t.incerto ? t : t && (!t.tem || dela) ? ((await aberta()).artesDoCard.find((a) => a.nome === nome) as unknown as Arte) : { fogo: 1, ia: 0 };
      return { nome, itens, ...(dela ? { origem: nome } : {}), fogo, ia, feita: false, designers: [] };
    };
    let noCard = false;
    const emOrdem = (l: Arte[]) => l.map((a) => ({ ...a, itens: [...a.itens].sort() })).sort((a, b) => (a.nome < b.nome ? -1 : 1));
    const conferir = async () => {
      for (const a of vivas) if (a.origem === a.nome) Object.assign(doTexto.get(a.nome)!, { fogo: a.fogo, ia: a.ia });
      const naTela = (await aberta()).artesDoCard as unknown as Arte[];
      expect(emOrdem(naTela.map((a) => ({ nome: a.nome, itens: a.itens, ...(a.origem ? { origem: a.origem } : {}), feita: a.feita, fogo: a.fogo, ia: a.ia, designers: a.designers ?? [] }))), cliques.join('\n')).toEqual(emOrdem(vivas));
    };
    await conferir();
    for (let n = 0; n < 25; n++) {
      const a = um(vivas);
      const voltam = apagadas.filter((x) => livre(x.nome));
      const livres = NOMES_DAS_ARTES.filter(livre);
      const o = um(['renomear', 'renomear', 'renomear', 'apagar', 'apagar', 'voltar', 'incluir', 'incluir', 'fogo', 'fogo', 'ia', 'designer', 'designer', 'marcar', 'sair do card', 'texto', 'texto', 'fogo no roteiro']);
      if (o === 'renomear' && a && livres.length) {
        const nome = um(livres);
        await pedir('renomear-arte', { arte: a.nome, nome });
        // a arte que o texto já não tem leva as marcas, e o nome pode ficar no roteiro com as da arte de antes
        const t = doTexto.get(a.nome);
        if (t && !t.tem) t.incerto = true;
        Object.assign(a, { nome, itens: comTipos(nome, a.itens.length > 1) });
      } else if (o === 'apagar' && a && vivas.length > 1) {
        await pedir('arte', { arte: a.nome, acao: 'apagar' });
        apagar(a);
      } else if (o === 'voltar' && voltam.length) {
        // com duas apagadas do mesmo nome, volta a última
        const { nome } = um(voltam);
        await pedir('arte', { arte: nome, acao: 'voltar' });
        devolver(apagada(nome)!);
      } else if (o === 'incluir' && livres.length) {
        const nome = um(livres);
        const volta = apagada(nome);
        // incluir à mão põe um item só: o nome da apagada de vários tipos fica para o `voltar`
        if (volta && volta.itens.length > 1) continue;
        await pedir('arte', { arte: nome, acao: 'incluir' });
        if (volta) devolver(volta);
        else vivas.push(await nova(nome));
      } else if (o === 'fogo' && a) {
        a.fogo = um([1, 2, 3]);
        await pedir('fogo', { arte: a.nome, nivel: a.fogo });
      } else if (o === 'ia' && a) {
        a.ia = um([0, 1, 2, 3, 4]);
        await pedir('ia', { arte: a.nome, nivel: a.ia });
      } else if (o === 'designer' && a) {
        const entra = !a.designers.length;
        await pedir('designer-da-arte', { arte: a.nome, designer: 'Chefe Designer', entra });
        a.designers = entra ? ['Chefe Designer'] : [];
        noCard ||= entra;
      } else if (o === 'sair do card' && noCard) {
        await pedir('designer', { designer: 'Chefe Designer', entra: false });
        noCard = false;
        for (const x of [...vivas, ...apagadas]) x.designers = [];
      } else if (o === 'marcar' && a) {
        a.feita = !a.feita;
        await pedir('arte', { arte: a.nome, acao: a.feita ? 'marcar' : 'desmarcar' });
      } else if (o === 'texto' && comRoteiro) {
        const [nome, t] = um([...doTexto]);
        const dela = vivas.find((x) => x.origem === nome && x.nome === nome) ?? vivas.find((x) => x.origem === nome);
        const comONome = t.tem ? undefined : (vivas.find((x) => x.nome === nome) ?? apagada(nome));
        // a de tipos diferentes dos do texto é outra história: os itens entram um a um
        if ((t.tem && dela && !dela.feita && vivas.length === 1) || (comONome && !iguais(comONome.itens, t.itens))) continue;
        t.tem = !t.tem;
        await salvarOTexto(`o texto ${t.tem ? 'volta a ter' : 'perde'} ${nome}`);
        if (!t.tem) {
          if (dela) delete dela.origem;
          if (dela && !dela.feita) apagar(dela);
        } else if (!comONome) vivas.push(await nova(nome, t.itens, true));
        else if (!vivas.includes(comONome)) {
          devolver(comONome);
          comONome.origem = nome;
        } else comONome.origem ??= nome;
        t.incerto = false;
      } else if (o === 'fogo no roteiro' && comRoteiro && a && a.nome === a.origem) {
        const nivel = um([2, 3]);
        cliques.push(`no roteiro, o fogo de ${a.nome} em ${nivel}`);
        const rota = `/api/roteiros/${roteiroDaProducao()}`;
        const r = await (await chefe(rota)).json();
        expect((await chefe(rota, { method: 'PUT', body: JSON.stringify({ roteiro: { ...r, meta: { ...r.meta, complexidade: { ...r.meta.complexidade, [chaveDeArte(a.nome)]: nivel } } }, nArtes: 2 }) })).status).toBe(200);
        a.fogo = nivel;
      } else continue;
      await conferir();
    }
  });
});
