// @vitest-environment node
import { createServer } from 'node:http';
import { afterEach, describe, expect, it, vi } from 'vitest';
// @ts-expect-error módulo JS sem tipos
import { criarAcervo } from '../servidor/acervo.mjs';
// @ts-expect-error módulo JS sem tipos
import { abrirBanco, criarApp } from '../servidor/app.mjs';
// @ts-expect-error módulo JS sem tipos
import { criarCadastros } from '../servidor/cadastros.mjs';
// @ts-expect-error módulo JS sem tipos
import { comTabelas } from '../servidor/tabelas-do-teable.mjs';
// @ts-expect-error módulo JS sem tipos
import { TEABLE_FALSO, teableFalso } from './fixtures/teable-falso.mjs';
// @ts-expect-error módulo JS sem tipos
import { criarTrello } from '../servidor/trello.mjs';
import { darPapel } from './fixtures/papeis';

/* A complexidade e o uso de IA das artes mudam também na Produção Entregue (o card aberto e a janela do After), sem
   mexer em mais nada dela, e a arte que o card levou ao acervo recebe os níveis novos. Trello, Teable e acervo de
   mentira; claquetes, nomes e e-mails inventados. */

const CHEFE = 'chefe@empresa.com';
const ENV = { CADASTRO_ADMINS: CHEFE, ...TEABLE_FALSO, TEABLE_PG_URL: 'postgres://falso', TEABLE_PG_ESQUEMA: 'bseFalso', TRELLO_KEY: 'chave-falsa', TRELLO_TOKEN: 'token-falso-do-trello', TRELLO_LISTA_SP: 'entradaSP', TRELLO_SAIDA_SP: 'saidaSP' };
const ENV_DO_ACERVO = { TEABLE_URL: 'http://teable:3000', TEABLE_TOKEN: 'tok', TEABLE_ACERVO: 'tblAcervo', TEABLE_PG_URL: 'postgres://x', TEABLE_PG_ESQUEMA: 'bseBase', ...comTabelas({ ARTES_acervo: 'acervo', atracoes: 'atracoes', ARTE_producao: 'producao', exibicoes: 'exibicoes' }) };
const NOMES = { ARTE_producao: 'arte_producao_pg', exibicoes: 'exibicoes_pg', designers: 'designers_pg', atracoes: 'atracoes_pg', filmes: 'filmes_pg' };
const ha = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString();
const card = (n: number) => `c0ffee${String(n).padStart(18, '0')}`;
const registro = (id: string, fields: Record<string, unknown>) => ({ id, fields });

const linhas = () => [
  registro('recJogo', { card_ID: card(4), claquete: 'Jogo Final 20/12 SP', status: '["FINALIZADO"]', designers: '["Ana Souza"]', entregue: true, artes: 'PLACAR | CHAMADA (RDP) | CHAMADA (CRT) | ABERTURA', data_entrada: ha(3), data_entrega: ha(1), __last_modified_time: ha(1) }),
  registro('recFesta', { card_ID: card(2), claquete: 'Festa na Praça 20/12 SP', status: '["PRODUZINDO"]', designers: '["Ana Souza"]', artes: 'LETTERING', data_entrada: ha(2), __last_modified_time: ha(2) }),
  registro('recShow', { card_ID: card(1), claquete: 'Show da Noite 20/12 SP', status: '[]', designers: '["Ana Souza"]', artes: 'HOJE', data_entrada: ha(1), __last_modified_time: ha(1) }),
  // entregue há um mês: fora do quadro, mas se abre pela busca
  registro('recCopa', { card_ID: card(6), claquete: 'Copa de Vôlei 20/11 SP', status: '["FINALIZADO"]', designers: '["Ana Souza"]', entregue: true, artes: 'VINHETA', data_entrada: ha(40), data_entrega: ha(30), __last_modified_time: ha(30) }),
];
const designers = () => [
  registro('recDesignerAna', { designer: 'Ana Souza', email: 'ana@empresa.com', designer_ID: 'membroAna', status: 'ativo' }),
  registro('recDesignerCaio', { designer: 'Caio Prates', email: 'caio@empresa.com', designer_ID: 'membroCaio', status: 'ativo' }),
  registro('recDesignerDuda', { designer: 'Duda Reis', email: 'duda@empresa.com', status: 'ativo' }),
];

type LinhaDoAcervo = { id: string; arte: string; tipo: string; atracao: unknown; claquete: unknown; caminho?: string; complexidade?: number | null; uso_IA?: number | null };
const doCard = (registroDoCard: string) => [{ id: registroDoCard, title: '' }];
/** As linhas que já estavam no acervo: as do card entregue (uma por tipo na CHAMADA), e as que não são dele. */
const acervoDeAntes = (): LinhaDoAcervo[] => [
  { id: 'a1', arte: 'PLACAR', tipo: 'LETT', atracao: [{ id: 'recJ', title: 'Jogo Final' }], claquete: doCard('recJogo'), complexidade: 1 },
  { id: 'a2', arte: 'CHAMADA', tipo: 'RDP', atracao: [{ id: 'recJ', title: 'Jogo Final' }], claquete: doCard('recJogo'), complexidade: 1 },
  { id: 'a3', arte: 'CHAMADA', tipo: 'CRT', atracao: [{ id: 'recJ', title: 'Jogo Final' }], claquete: doCard('recJogo'), complexidade: 1 },
  // de outro card, do mesmo nome
  { id: 'a4', arte: 'PLACAR', tipo: 'CRT', atracao: [{ id: 'recJ', title: 'Jogo Final' }], claquete: doCard('recOutro'), complexidade: 2, uso_IA: 3 },
  // a que já existia (✓): sem card
  { id: 'a5', arte: 'ABERTURA', tipo: '', atracao: [{ id: 'recJ', title: 'Jogo Final' }], claquete: [], complexidade: 2 },
  // importada de um arquivo para a linha do card: não nasceu dele
  { id: 'a6', arte: 'PLACAR', tipo: '', atracao: [{ id: 'recJ', title: 'Jogo Final' }], claquete: doCard('recJogo'), caminho: '\\\\arte-srv\\placar.mov', complexidade: 1 },
];

function acervoFalso() {
  const estado = { linhas: acervoDeAntes(), fora: false, preso: false, presas: 0, patches: [] as { id: string; fields: Record<string, unknown> }[][] };
  let n = 0;
  const consultar = async (sql: string, params: unknown[] = []) => {
    if (estado.fora) throw new Error('banco fora');
    if (estado.preso && ++estado.presas) return new Promise<never>(() => {});
    if (sql.includes('"bseBase"."acervo"')) return estado.linhas;
    if (sql.includes('"producao"')) return linhas().filter((l) => l.fields.card_ID === params[0]).map((l) => ({ id: l.id, card_ID: l.fields.card_ID }));
    if (sql.includes('"atracoes"') && sql.includes('"acervo"')) return [{ atracao: 'Jogo Final', acervo: 'próprio' }];
    if (sql.includes('"atracoes"')) return [{ id: 'recJ' }];
    return [];
  };
  const buscar = async (_url: string, init: RequestInit = {}) => {
    if (estado.fora) return new Response('fora', { status: 502 });
    const corpo = init.body ? (JSON.parse(String(init.body)) as { records: { id: string; fields: Record<string, unknown> }[] }) : null;
    if (init.method === 'PATCH') {
      estado.patches.push(corpo!.records);
      for (const r of corpo!.records) Object.assign(estado.linhas.find((l) => l.id === r.id)!, r.fields);
    }
    if (init.method === 'POST') estado.linhas.push(...corpo!.records.map((r) => ({ ...(r.fields as unknown as LinhaDoAcervo), id: `novo${++n}` })));
    return Response.json({});
  };
  const da = (id: string) => estado.linhas.find((l) => l.id === id)!;
  return { estado, da, acervo: criarAcervo(ENV_DO_ACERVO, { consultar, buscar }) };
}

let parar: (() => Promise<void>) | null = null;
afterEach(async () => {
  await parar?.();
  parar = null;
});

type Banco = { prepare: (sql: string) => { run: (...a: unknown[]) => unknown; get: (...a: unknown[]) => unknown; all: (...a: unknown[]) => unknown[] } };
type Arte = { nome: string; fogo: number; ia?: number; feita: boolean };
type Aberta = { artesDoCard: Arte[]; diarias: unknown; eventos: { tipo: string; campo?: string; antes: string | null; depois: string | null; origem?: string }[]; card: Record<string, unknown> };

const ARTES_DO_ENVIO = [
  { texto: 'PLACAR', tipos: ['LETT'], complexidade: 1, usoDeIa: 0 },
  { texto: 'CHAMADA', tipos: ['RDP', 'CRT'], complexidade: 1, usoDeIa: 0 },
];

async function preparado({ noAcervoEm = ha(1), espera = 20, filmes }: { noAcervoEm?: string | null; espera?: number; filmes?: unknown[] } = {}) {
  const db = abrirBanco(':memory:') as Banco;
  const em = ha(1);
  const meta = { claquete: 'Jogo Final 20/12 SP', programa: 'Jogo Final' };
  db.prepare('INSERT INTO roteiros (id, dono_email, dono_nome, meta, doc, criado_em, atualizado_em) VALUES (?, ?, ?, ?, ?, ?, ?)').run('roteiro-jogo', 'redatora@empresa.com', 'Redatora', JSON.stringify(meta), '{}', em, em);
  db.prepare("INSERT INTO envios (roteiro_id, estado, card_id, em, artes_novas, atracao, acervo_em) VALUES ('roteiro-jogo', 'enviado', ?, ?, ?, 'Jogo Final', ?)").run(card(4), em, JSON.stringify(ARTES_DO_ENVIO), noAcervoEm);
  const teable = teableFalso(NOMES, { registros: { ARTE_producao: linhas(), exibicoes: [], designers: designers(), atracoes: [], filmes: [] } });
  const pedidosAoTrello: string[] = [];
  const trello = async (endereco: string, init: RequestInit = {}) => {
    if ((init.method ?? 'GET') !== 'GET') pedidosAoTrello.push(`${init.method} ${new URL(endereco).pathname}`);
    return Response.json([]);
  };
  const falso = acervoFalso();
  const app = criarApp({
    db,
    env: ENV,
    esperaDoAcervo: espera,
    acervo: falso.acervo,
    buscarNoTeable: teable,
    abrirPg: teable.abrirPg,
    cadastros: (env: Record<string, string>) => criarCadastros(env, { buscar: teable }),
    trello: (env: unknown, deps: Record<string, unknown>) => {
      const t = criarTrello(env, { ...deps, buscar: trello });
      return filmes ? { ...t, filmesProximos: async () => filmes } : t;
    },
  });
  await app.tabelasProntas;
  await app.releituraPronta;
  await app.pessoasProntas;
  const servidor = createServer(app);
  await new Promise<void>((ok) => servidor.listen(0, ok));
  parar = async () => {
    await app.fechar();
    await new Promise<void>((ok) => servidor.close(() => ok()));
  };
  const base = `http://localhost:${(servidor.address() as { port: number }).port}`;
  const como = (email: string) => (caminho: string, init: RequestInit = {}) => fetch(base + caminho, { ...init, headers: { 'cf-access-authenticated-user-email': email, 'content-type': 'application/json', ...init.headers } });
  const ana = como('ana@empresa.com');
  const idDe = (inicio: string) => (db.prepare('SELECT id FROM producoes WHERE claquete LIKE ?').get(`${inicio}%`) as { id: string }).id;
  const jogo = idDe('Jogo Final');
  const marcar = async (marca: 'fogo' | 'ia', arte: string, nivel: number, quem = ana, producao = jogo) => {
    const r = await quem(`/api/producoes/${marca}`, { method: 'POST', body: JSON.stringify({ producao, arte, nivel }) });
    return { status: r.status, corpo: (await r.json()) as { erro?: string; aviso?: string; aberta?: Aberta } };
  };
  const aberta = async (id = jogo) => (await (await ana(`/api/producoes/aberta?producao=${id}`)).json()) as Aberta;
  const colunas = () => db.prepare('SELECT etapa, entrega_em, designers, artes, artes_marcadas, artes_apagadas, etiquetas_trello, prazo_em, marcador FROM producoes WHERE id = ?').get(jogo);
  const dataDoRoteiro = () => (db.prepare("SELECT atualizado_em FROM roteiros WHERE id = 'roteiro-jogo'").get() as { atualizado_em: string }).atualizado_em;
  const levado = () => app.marcasNoAcervo() as Promise<void>;
  return { db, app, base, como, ana, jogo, idDe, marcar, aberta, colunas, dataDoRoteiro, levado, pedidosAoTrello, ...falso };
}

describe('a complexidade e o uso de IA na Produção Entregue', () => {
  it('mudam pelo card aberto, com a linha do tempo, e nada mais da Produção muda nem vai ao Trello', async () => {
    const { marcar, aberta, colunas, dataDoRoteiro, pedidosAoTrello } = await preparado();
    const antes = { colunas: colunas(), data: dataDoRoteiro(), diarias: (await aberta()).diarias };
    expect((await marcar('fogo', 'PLACAR', 3)).status).toBe(200);
    const r = await marcar('ia', 'PLACAR', 2);
    expect(r.status).toBe(200);
    const a = await aberta();
    expect(a.artesDoCard.find((x) => x.nome === 'PLACAR')).toMatchObject({ fogo: 3, ia: 2, feita: true });
    expect(a.eventos.filter((e) => e.origem === 'PROMeiro').map((e) => [e.tipo, e.campo, e.antes, e.depois])).toEqual([
      ['fogo', 'PLACAR', '1', '3'],
      ['ia', 'PLACAR', '0', '2'],
    ]);
    expect(colunas()).toEqual(antes.colunas);
    expect(a.diarias).toEqual(antes.diarias);
    expect(dataDoRoteiro()).toBe(antes.data);
    expect(pedidosAoTrello).toEqual([]);
  });

  it('não marca o card como "mudou" no Hoje de quem já o abriu', async () => {
    const { marcar, db, como, jogo } = await preparado();
    db.prepare('INSERT INTO cards_abertos (email, producao, aberto_em) VALUES (?, ?, ?)').run('ana@empresa.com', jogo, ha(0.5));
    db.prepare("UPDATE producoes SET entrega_em = ? WHERE id = ?").run(new Date().toISOString(), jogo);
    expect((await marcar('fogo', 'PLACAR', 3, como('caio@empresa.com'))).status).toBe(200);
    const hoje = (await (await como('ana@empresa.com')('/api/inicio')).json()) as { mudou: string[] };
    expect(hoje.mudou).toEqual([]);
    // a mesma marca num card em produção conta como mudança: é a Entregue que não conta
    db.prepare("UPDATE producoes SET etapa = 'produzindo', entrega_em = NULL WHERE id = ?").run(jogo);
    expect(((await (await como('ana@empresa.com')('/api/inicio')).json()) as { mudou: string[] }).mudou).toEqual([jogo]);
  });

  it('o Produtor da edição é recusado na Entregue, pelo card aberto, e nada muda nem vai ao acervo', async () => {
    const { marcar, db, como, aberta, colunas, levado, estado, pedidosAoTrello } = await preparado();
    darPapel(db, 'pia@empresa.com', 'produtor-edicao', 'Pia Produtora');
    const antes = { colunas: colunas(), artes: (await aberta()).artesDoCard };
    for (const [marca, nivel] of [['fogo', 3], ['ia', 2]] as const) {
      const r = await marcar(marca, 'PLACAR', nivel, como('pia@empresa.com'));
      expect([marca, r.status, r.corpo.erro]).toEqual([marca, 403, expect.stringMatching(/atribuir arte/)]);
    }
    await levado();
    expect(colunas()).toEqual(antes.colunas);
    expect((await aberta()).artesDoCard).toEqual(antes.artes);
    expect(estado.patches).toEqual([]);
    expect(pedidosAoTrello).toEqual([]);
  });

  /* quem, com que papel, e o que a rota responde; igual na Entrada, em produção e na Entregue */
  const QUEM: [quem: string, email: string, papel: string | null, pracas: string | null, status: number, assina?: string][] = [
    ['o designer do card', 'ana@empresa.com', null, null, 200, 'Ana Souza'],
    ['o designer do card que atribui arte em outra praça', 'ana@empresa.com', 'designer', '["RJ"]', 200, 'Ana Souza'],
    ['o designer do card sem a permissão de atribuir arte', 'ana@empresa.com', 'redator', null, 200, 'Ana Souza'],
    // o papel Designer atribui arte: já podia antes, e segue podendo
    ['o designer de outro card', 'caio@empresa.com', 'designer', null, 200, 'Caio Prates'],
    ['o designer de outro card sem a permissão de atribuir arte', 'caio@empresa.com', 'redator', null, 403],
    ['o produtor do design sem designer ligado', 'pia@empresa.com', 'produtor', null, 200, 'Pia Produtora'],
    ['o produtor do design com designer ligado', 'duda@empresa.com', 'produtor', null, 200, 'Duda Reis'],
    ['o produtor de outra praça', 'pia@empresa.com', 'produtor', '["RJ"]', 403],
    ['o produtor da edição (o papel não atribui arte)', 'pia@empresa.com', 'produtor-edicao', null, 403],
    ['o administrador sem designer ligado', CHEFE, null, null, 200, 'Chefe'],
    ['o administrador com designer ligado', 'duda@empresa.com', 'admin', null, 200, 'Duda Reis'],
    ['o redator', 'rita@empresa.com', 'redator', null, 403],
    ['o editor', 'edu@empresa.com', 'editor', null, 403],
    ['o convidado', 'vivi@empresa.com', 'convidado', null, 403],
  ];
  it.each(QUEM)('%s', async (_quem, email, papel, pracas, status, assina) => {
    const { marcar, db, como, idDe, jogo, ana } = await preparado();
    if (papel) darPapel(db, email, papel, email.startsWith('pia') ? 'Pia Produtora' : '');
    // a pessoa entra uma vez, para a linha dela existir com o papel
    else await como(email)('/api/eu');
    if (pracas) db.prepare('UPDATE usuarios SET pracas = ? WHERE email = ?').run(pracas, email);
    void ana;
    for (const [producao, arte] of [[idDe('Show da Noite'), 'HOJE'], [idDe('Festa na Praça'), 'LETTERING'], [jogo, 'PLACAR']]) {
      for (const [marca, nivel] of [['fogo', 2], ['ia', 1]] as const) expect([arte, marca, (await marcar(marca, arte, nivel, como(email), producao)).status]).toEqual([arte, marca, status]);
      const autores = db.prepare("SELECT DISTINCT quem_nome FROM eventos WHERE producao_id = ? AND tipo IN ('fogo', 'ia')").all(producao) as { quem_nome: string }[];
      expect(autores.map((a) => a.quem_nome)).toEqual(assina ? [assina] : []);
    }
  });

  it('cliques seguidos em artes diferentes do mesmo card: nenhuma se perde nem volta', async () => {
    const { marcar, aberta, levado, da } = await preparado();
    await Promise.all([marcar('fogo', 'PLACAR', 3), marcar('ia', 'CHAMADA', 2), marcar('fogo', 'CHAMADA', 2), marcar('ia', 'ABERTURA', 4), marcar('ia', 'PLACAR', 1), marcar('fogo', 'ABERTURA', 3)]);
    expect(Object.fromEntries((await aberta()).artesDoCard.map((a) => [a.nome, [a.fogo, a.ia]]))).toEqual({ PLACAR: [3, 1], CHAMADA: [2, 2], ABERTURA: [3, 4] });
    await levado();
    expect([da('a1'), da('a2'), da('a3')].map((l) => [l.complexidade, l.uso_IA])).toEqual([[3, 1], [2, 2], [2, 2]]);
  });

  it('a entregue há um mês se abre com as artes e as marcas mudam', async () => {
    const { marcar, aberta, idDe } = await preparado();
    const copa = idDe('Copa de Vôlei');
    expect((await marcar('fogo', 'VINHETA', 3, undefined, copa)).status).toBe(200);
    expect((await aberta(copa)).artesDoCard).toMatchObject([{ nome: 'VINHETA', fogo: 3, ia: 0 }]);
  });

  it('o resto do card entregue segue como antes: entregar de novo é recusado', async () => {
    const { ana, jogo, colunas } = await preparado();
    const antes = colunas();
    const r = await ana('/api/producoes/etapa', { method: 'POST', body: JSON.stringify({ producao: jogo, etapa: 'entregue' }) });
    expect(r.status).toBeGreaterThanOrEqual(400);
    expect(colunas()).toEqual(antes);
  });
});

describe('o acervo acompanha a marca mudada no card', () => {
  it('só as linhas que nasceram deste card, todas as de cada arte; sem IA limpa o campo', async () => {
    const { marcar, levado, da, estado } = await preparado();
    await marcar('fogo', 'PLACAR', 3);
    await marcar('ia', 'PLACAR', 2);
    await marcar('ia', 'CHAMADA', 4);
    await marcar('fogo', 'ABERTURA', 3);
    await levado();
    expect(da('a1')).toMatchObject({ complexidade: 3, uso_IA: 2 });
    expect([da('a2').uso_IA, da('a3').uso_IA]).toEqual([4, 4]);
    expect(estado.linhas.filter((l) => ['a4', 'a5', 'a6'].includes(l.id))).toEqual(acervoDeAntes().slice(3));
    await marcar('ia', 'PLACAR', 0);
    await levado();
    expect(da('a1')).toMatchObject({ complexidade: 3, uso_IA: null });
  });

  it('os cliques seguidos viram uma gravação só, com o nível final', async () => {
    const { marcar, da, estado } = await preparado({ espera: 400 });
    for (const nivel of [2, 3, 1, 2]) await marcar('fogo', 'PLACAR', nivel);
    await vi.waitFor(() => expect(estado.patches).toHaveLength(1), { timeout: 3000 });
    expect(estado.patches[0]).toEqual([{ id: 'a1', fields: { complexidade: 2 } }]);
    expect(da('a1').complexidade).toBe(2);
  });

  it('com o banco fora, a marca do card fica gravada sem erro na tela, e o acervo recebe depois', async () => {
    const { marcar, levado, aberta, da, estado } = await preparado();
    estado.fora = true;
    const r = await marcar('fogo', 'PLACAR', 3);
    expect(r.status).toBe(200);
    expect(r.corpo.aviso).toBeUndefined();
    await levado();
    expect((await aberta()).artesDoCard.find((x) => x.nome === 'PLACAR')!.fogo).toBe(3);
    expect(da('a1').complexidade).toBe(1);
    estado.fora = false;
    await levado();
    expect(da('a1').complexidade).toBe(3);
  });

  it('o card que ainda não foi ao acervo entra já com a complexidade e o uso de IA de agora', async () => {
    const { marcar, ana, estado } = await preparado({ noAcervoEm: null });
    estado.linhas = [];
    await marcar('fogo', 'PLACAR', 3);
    await marcar('ia', 'PLACAR', 2);
    await ana('/api/andamento');
    await vi.waitFor(() => expect(estado.linhas.length).toBe(3), { timeout: 3000 });
    expect(estado.linhas.find((l) => l.arte === 'PLACAR')).toMatchObject({ complexidade: 3, uso_IA: 2 });
    expect(estado.linhas.find((l) => l.arte === 'CHAMADA')).toMatchObject({ complexidade: 1 });
  });

  it('a V2 que entra no mesmo card não apaga a marca que esperava', async () => {
    const { marcar, ana, da } = await preparado({ noAcervoEm: null, espera: 60_000 });
    await marcar('fogo', 'PLACAR', 3);
    await ana('/api/andamento');
    await vi.waitFor(() => expect(da('a1').complexidade).toBe(3), { timeout: 3000 });
  });

  it('a passada dos filmes não apaga a marca que esperava', async () => {
    const filme = { id: 'recEx', filme: 'recFilme', card: card(4), data: '2026-11-30', sessao: 'Jogo Final', titulo: 'Filme', ano: null, status: ['FINALIZADO'], entregue: true, artes: ['PLACAR'], existentes: [] };
    const { marcar, ana, da } = await preparado({ espera: 60_000, filmes: [filme] });
    await marcar('fogo', 'PLACAR', 3);
    await ana('/api/filmes');
    await vi.waitFor(() => expect(da('a1').complexidade).toBe(3), { timeout: 3000 });
  });

  it('desligar não espera a gravação do acervo que não volta', async () => {
    const { marcar, app, estado } = await preparado({ espera: 1 });
    estado.preso = true;
    await marcar('fogo', 'PLACAR', 3);
    await vi.waitFor(() => expect(estado.presas).toBeGreaterThan(0), { timeout: 3000 });
    await app.fechar();
  }, 5000);

  it('a janela do After também muda a Entregue, e a ação repetida não sobe o nível de novo nem grava de novo', async () => {
    const { base, como, jogo, levado, da } = await preparado();
    const padeiro = (caminho: string, corpo: unknown, chave?: string) => fetch(base + caminho, { method: 'POST', headers: { 'content-type': 'application/json', ...(chave ? { 'x-chave-do-padeiro': chave } : {}) }, body: JSON.stringify(corpo) });
    const chefe = como(CHEFE);
    const { chave } = (await (await padeiro('/api/padeiro/cadastro', { usuario: 'ana.souza', computador: 'MAC-ARTE-07', sistema: 'macOS', sigla: 'ANA' })).json()) as { chave: string };
    const [p] = ((await (await chefe('/api/cadastros/padeiros')).json()) as { padeiros: { id: string }[] }).padeiros;
    await chefe(`/api/cadastros/padeiros/${p.id}/ligar`, { method: 'POST', body: JSON.stringify({ designer: 'recDesignerAna' }) });
    const agir = async () => (await padeiro('/api/padeiro/fogo', { acao: 'sobe-1', feitaEm: new Date().toISOString(), producao: jogo, arte: 'PLACAR' }, chave)).json() as Promise<{ repetido?: boolean; producao: { etapa: string; artes: Arte[] } }>;
    const r = await agir();
    expect(r.producao.etapa).toBe('entregue');
    expect(r.producao.artes.find((a) => a.nome === 'PLACAR')!.fogo).toBe(2);
    const repetida = await agir();
    expect(repetida.repetido).toBe(true);
    expect(repetida.producao.artes.find((a) => a.nome === 'PLACAR')!.fogo).toBe(2);
    await levado();
    expect(da('a1').complexidade).toBe(2);
  });
});
