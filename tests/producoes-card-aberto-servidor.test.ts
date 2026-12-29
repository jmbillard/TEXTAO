// @vitest-environment node
import { createServer } from 'node:http';
import { afterEach, describe, expect, it, vi } from 'vitest';
// @ts-expect-error módulo JS sem tipos
import { abrirBanco, criarApp } from '../servidor/app.mjs';
// @ts-expect-error módulo JS sem tipos
import { TEABLE_FALSO, teableFalso } from './fixtures/teable-falso.mjs';
// @ts-expect-error módulo JS sem tipos
import { criarTrello } from '../servidor/trello.mjs';
// @ts-expect-error módulo JS sem tipos
import { criarCadastros } from '../servidor/cadastros.mjs';
// @ts-expect-error módulo JS sem tipos
import { criarProjetoDoPadeiro } from '../servidor/projeto-do-padeiro.mjs';
import { chaveDeArte } from '../src/modelo/diferencas';
import { darPapel } from './fixtures/papeis';

/* O card aberto da tela de produções (#160): o prazo, a atração, atribuir e tirar designer e as artes (marcar, apagar,
   desfazer, incluir, o fogo) pela API, com o Trello e o Teable de mentira. Cada ação escreve no Trello (o
   membro, o checklist), grava o evento (origem PROMeiro) e muda a Produção; o Trello que recusa não deixa mudar nada.
   A atração vai ao link da linha do card na produção da arte do Teable (#173); o Teable que recusa também não. */

const DIA = 86_400_000;
const ha = (n: number) => new Date(Date.now() - n * DIA).toISOString();
const card = (n: number) => `c0ffee${String(n).padStart(18, '0')}`;
const registro = (id: string, fields: Record<string, unknown>) => ({ id, fields });
const NOMES = { ARTE_producao: 'arte_producao_pg', exibicoes: 'exibicoes_pg', designers: 'designers_pg', atracoes: 'atracoes_pg' };
const ENV = { TRELLO_AVISO: '0', CADASTRO_ADMINS: 'chefe@empresa.com', ...TEABLE_FALSO, TEABLE_PG_URL: 'postgres://falso', TEABLE_PG_ESQUEMA: 'bseFalso', TRELLO_KEY: 'chave-falsa', TRELLO_TOKEN: 'token-falso-do-trello', TRELLO_LISTA_SP: 'entradaSP', TRELLO_SAIDA_SP: 'saidaSP', TRELLO_QUADRO: 'quadroFalso' };

const linhas = () => [
  registro('recCa1', { card_ID: card(31), claquete: 'Novela Sinfonia 20/12 SP', status: '["PRODUZINDO"]', designers: '["Ana Souza"]', artes: 'HOJE (RDP) | HOJE (CRT) | AMANHÃ | DOMINGO', data_entrada: ha(2), __last_modified_time: ha(2) }),
  registro('recCa2', { card_ID: '', claquete: 'Cozinha de Vó 20/12 SP', status: null, designers: null, artes: 'VINHETA | CHAMADA', data_entrada: ha(1), __last_modified_time: ha(1) }),
];
const designers = () => [
  registro('recDesignerAna', { designer: 'Ana Souza', email: 'ana@empresa.com', designer_ID: 'membroAna', status: 'ativo' }),
  registro('recDesignerCaio', { designer: 'Caio Prates', email: 'caio@empresa.com', designer_ID: 'membroCaio', status: 'ativo' }),
  registro('recDesignerDuda', { designer: 'Duda Reis', email: 'duda@empresa.com', status: 'ativo' }),
];
const atracoes = () => [registro('recAtrNovela', { atracao: 'Novela das Nove', categoria: 'Novelas', projeto_win: '\\\\arte-srv\\PROMO\\PROJETOS\\NOVELA DAS NOVE', output_win: '\\\\arte-srv\\PROMO\\OUTPUT\\NOVELA DAS NOVE' }), registro('recAtrShow', { atracao: 'Show da Noite', categoria: 'Variedades' })];

const ETIQUETAS_DO_QUADRO = [
  { id: 'lbIgnorar', name: 'IGNORAR', color: 'black' },
  { id: 'lbMaterial', name: 'AGUARDANDO MATERIAL', color: 'yellow' },
  { id: 'lbAprovacao', name: 'EM APROVAÇÃO', color: 'purple' },
  { id: 'lbCaiu', name: 'CAIU', color: 'red' },
];
type Pedido = { metodo: string; caminho: string; consulta: Record<string, string> };
type Item = { id: string; name: string; state: 'complete' | 'incomplete' };

/** Só os pedidos ao Trello (#347: a arte apagada, devolvida ou incluída também regrava a coluna das artes do Teable). */
const doTrello = (pedidos: Pedido[]) => pedidos.filter((p) => !p.caminho.startsWith('/api/table/'));

/** O Trello de mentira: o checklist das artes do card 31 (lido e mudado de verdade) e cada pedido anotado (sem a chave). */
function trelloFalso() {
  const pedidos: Pedido[] = [];
  let n = 0;
  const itens: Item[] = ['HOJE (RDP)', 'HOJE (CRT)', 'AMANHÃ', 'DOMINGO'].map((name) => ({ id: `item${++n}`, name, state: 'incomplete' }));
  const estado = { recusar: null as null | ((p: Pedido) => boolean), atraso: 0, itens };
  const buscar = async (endereco: string, init: RequestInit = {}) => {
    const url = new URL(endereco);
    const consulta = Object.fromEntries([...url.searchParams].filter(([k]) => k !== 'key' && k !== 'token'));
    const p = { metodo: init.method ?? 'GET', caminho: url.pathname.replace(/^\/1/, ''), consulta };
    pedidos.push(p);
    if (estado.atraso) await new Promise((ok) => setTimeout(ok, estado.atraso));
    if (estado.recusar?.(p)) return new Response('recusado de mentira', { status: 400 });
    if (p.metodo === 'GET' && /\/checklists$/.test(p.caminho)) return Response.json([{ id: 'listaArtes', name: 'ARTES PRODUZIDAS', checkItems: estado.itens }]);
    // #297: abrir lê o card com o checklist numa leitura só (e vê se ainda está no Trello)
    if (p.metodo === 'GET' && /^\/cards\/[0-9a-f]{24}$/.test(p.caminho)) return Response.json({ closed: false, checklists: [{ id: 'listaArtes', name: 'ARTES PRODUZIDAS', checkItems: estado.itens }] });
    // #237: as etiquetas do quadro (as que já existem; o PROMeiro não cria nenhuma)
    if (p.metodo === 'GET' && p.caminho === '/boards/quadroFalso/labels') return Response.json(ETIQUETAS_DO_QUADRO);
    if (p.metodo === 'GET' && /^\/boards\/quadroFalso\/(lists|customFields)$/.test(p.caminho)) return Response.json([]);
    const marcar = /\/checkItem\/([^/]+)$/.exec(p.caminho);
    if (marcar && p.metodo === 'PUT') Object.assign(estado.itens.find((i) => i.id === marcar[1])!, consulta);
    const apagar = /\/checklists\/[^/]+\/checkItems\/([^/]+)$/.exec(p.caminho);
    if (apagar && p.metodo === 'DELETE') estado.itens = estado.itens.filter((i) => i.id !== apagar[1]);
    if (p.metodo === 'POST' && /\/checklists\/[^/]+\/checkItems$/.test(p.caminho)) {
      const item: Item = { id: `item${++n}`, name: consulta.name, state: consulta.checked === 'true' ? 'complete' : 'incomplete' };
      estado.itens.push(item);
      return Response.json(item);
    }
    return Response.json({});
  };
  return { pedidos, estado, buscar };
}

let parar: (() => Promise<void>) | null = null;
afterEach(async () => {
  vi.useRealTimers();
  await parar?.();
  parar = null;
});

type Card = { id: string; claquete: string; atracao: string; prazo: string | null; prazoSugerido?: string; criadaPor?: string; designers: string[]; artes: { aProduzir: number | null; entregues: number } };
type Evento = { tipo: string; campo?: string; antes: string | null; depois: string | null; quem: string | null; origem?: string; desfez?: boolean };
type ArteDoCard = { nome: string; itens: string[]; feita: boolean; fogo: number | null; ia?: number };
type Linha = { fogo_das_artes: string };
type Banco = { prepare: (sql: string) => { run: (...a: unknown[]) => unknown; get: (...a: unknown[]) => unknown; all: (...a: unknown[]) => unknown[] } };
type Aberta = { eventos: Evento[]; artesDoCard: ArteDoCard[]; designersAtivos: string[]; atracoes: string[]; roteiro: { versao: number; em: string } | null };

async function preparado() {
  const t = trelloFalso();
  const db = abrirBanco(':memory:');
  const producaoDaArte = linhas();
  const teable = teableFalso(NOMES, { registros: { ARTE_producao: producaoDaArte, exibicoes: [], designers: designers(), atracoes: atracoes() } });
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
  const como = (email: string) => (caminho: string, init: RequestInit = {}) => fetch(base + caminho, { ...init, headers: { 'cf-access-authenticated-user-email': email, 'content-type': 'application/json', ...init.headers } });
  const ana = como('ana@empresa.com');
  const bia = como('bia@empresa.com');
  const cards = async () => ((await (await ana('/api/producoes/por-praca')).json()) as { blocos: { colunas: Record<string, Card[]> }[] }).blocos.flatMap((b) => Object.values(b.colunas).flat());
  const daClaquete = async (inicio: string) => (await cards()).find((c) => c.claquete.startsWith(inicio))!;
  const novela = (await daClaquete('Novela Sinfonia')).id;
  const cozinha = (await daClaquete('Cozinha de Vó')).id;
  const pedir = (o: string, corpo: Record<string, unknown>, quem = ana) => quem(`/api/producoes/${o}`, { method: 'POST', body: JSON.stringify(corpo) });
  const aberta = async (id: string) => (await (await ana(`/api/producoes/aberta?producao=${id}`)).json()) as Aberta;
  const doPROMeiro = async (id: string) => (await aberta(id)).eventos.filter((e) => e.origem === 'PROMeiro').map((e) => [e.tipo, e.campo ?? '', e.antes, e.depois, e.desfez ? 'desfez' : '']);
  // o Trello que o teste olha: só o que foi escrito (a leitura do checklist fica de fora)
  const escritas = () => t.pedidos.filter((p) => p.metodo !== 'GET');
  return { db, app, producaoDaArte, ana, bia, trello: t, teable, novela, cozinha, pedir, aberta, daClaquete, doPROMeiro, escritas };
}

describe('o card aberto da tela de produções (#160)', () => {
  it('abrir traz as artes como a janela do After, os designers ativos e as atrações do cadastro; sem Roteiro, sem versão, e o fogo começa na vela (#174)', async () => {
    const { aberta, novela, trello } = await preparado();
    const a = await aberta(novela);
    expect(a.artesDoCard).toEqual([
      { nome: 'HOJE', itens: ['HOJE (RDP)', 'HOJE (CRT)'], feita: false, fogo: 1, ia: 0 },
      { nome: 'AMANHÃ', itens: ['AMANHÃ'], feita: false, fogo: 1, ia: 0 },
      { nome: 'DOMINGO', itens: ['DOMINGO'], feita: false, fogo: 1, ia: 0 },
    ]);
    expect(a.designersAtivos).toEqual(['Ana Souza', 'Caio Prates', 'Duda Reis']);
    expect(a.atracoes).toEqual(['Novela das Nove', 'Show da Noite']);
    expect(a.roteiro).toBeNull();
    // abrir só lê o checklist do card (#255: o nome e a marca das artes seguem o Trello); nada é escrito
    expect(trello.pedidos.map((p) => `${p.metodo} ${p.caminho}`)).toEqual([`GET /cards/${card(31)}`]);
  });

  it('o card aberto universal (#233): a Produção como o card da tela, as pastas da atração e as raízes, a Pauta e as pessoas com o e-mail e o papel', async () => {
    const { db, pedir, novela, ana } = await preparado();
    darPapel(db, 'ana@empresa.com', 'produtor');
    type Universal = { card: Card; pastas: { saida: string; projeto: string } | null; raizes: { saida: string; projeto: string }; naPauta: unknown[]; pessoas: { nome: string; email: string; papel: string }[] };
    const ler = async () => (await (await ana(`/api/producoes/aberta?producao=${novela}`)).json()) as Universal;
    const antes = await ler();
    expect(antes.card.id).toBe(novela);
    expect(antes.card.claquete).toBe('Novela Sinfonia 20/12 SP');
    // a raiz sai das pastas de todas as atrações: é ela que aparece antes do "atração" que falta
    expect(antes.raizes).toEqual({ saida: '\\\\arte-srv\\PROMO\\OUTPUT', projeto: '\\\\arte-srv\\PROMO\\PROJETOS' });
    expect(Array.isArray(antes.naPauta)).toBe(true);
    expect(antes.pessoas).toContainEqual({ nome: 'Ana Souza', email: 'ana@empresa.com', papel: 'Designer' });
    expect((await pedir('atracao', { producao: novela, atracao: 'Novela das Nove' })).status).toBe(200);
    const depois = await ler();
    expect(depois.card.atracao).toBe('Novela das Nove');
    expect(depois.pastas).toEqual({ saida: '\\\\arte-srv\\PROMO\\OUTPUT\\NOVELA DAS NOVE', projeto: '\\\\arte-srv\\PROMO\\PROJETOS\\NOVELA DAS NOVE' });
  });

  it('o editor (#233) vê o card só para ler: sem a permissão de atribuir arte, a atração, os designers e as artes são recusados', async () => {
    const { db, pedir, novela, doPROMeiro } = await preparado();
    darPapel(db, 'ana@empresa.com', 'editor');
    // #395: o designer do card mexe em tudo o que é do card: aqui, a Ana não é do card
    db.prepare("UPDATE producoes SET designers = '[]' WHERE id = ?").run(novela);
    for (const [o, corpo] of [
      ['atracao', { producao: novela, atracao: 'Novela das Nove' }],
      ['designer', { producao: novela, designer: 'Caio Prates', entra: true }],
      ['arte', { producao: novela, arte: 'HOJE', acao: 'apagar' }],
      ['fogo', { producao: novela, arte: 'HOJE' }],
    ] as const) {
      const r = await pedir(o, corpo);
      expect(r.status, o).toBe(403);
    }
    expect(await doPROMeiro(novela)).toEqual([]);
  });

  it('a claquete editada (#233): quem edita chamadas marca e desmarca, com o evento na linha do tempo; quem não edita é recusado', async () => {
    const { db, novela, ana, doPROMeiro } = await preparado();
    const marcar = (editada: boolean) => ana('/api/pauta/editada', { method: 'POST', body: JSON.stringify({ producao: novela, dia: '2026-11-27', claquete: 'Novela Sinfonia 20/12 SP (H)', editada }) });
    darPapel(db, 'ana@empresa.com', 'designer');
    expect((await marcar(true)).status).toBe(403);
    darPapel(db, 'ana@empresa.com', 'editor');
    expect((await marcar(true)).status).toBe(200);
    expect(db.prepare('SELECT dia, claquete FROM editadas').all()).toEqual([{ dia: '2026-11-27', claquete: 'NOVELA SINFONIA 20/12 SP (H)' }]);
    expect((await marcar(false)).status).toBe(200);
    expect(db.prepare('SELECT * FROM editadas').all()).toEqual([]);
    // o estado: editando, depois editada; a Entrada tira a marca
    const estado = (e: string) => ana('/api/pauta/editada', { method: 'POST', body: JSON.stringify({ producao: novela, dia: '2026-11-27', claquete: 'Novela Sinfonia 20/12 SP (H)', estado: e }) });
    expect(await (await estado('editando')).json()).toMatchObject({ ok: true, antes: 'entrada' });
    expect(db.prepare('SELECT estado FROM editadas').all()).toEqual([{ estado: 'editando' }]);
    expect((await estado('pronta')).status).toBe(400);
    expect(await doPROMeiro(novela)).toEqual([
      ['editada', '2026-11-27', 'entrada', 'editada', ''],
      ['editada', '2026-11-27', 'editada', 'entrada', ''],
      ['editada', '2026-11-27', 'entrada', 'editando', ''],
    ]);
  });

  it('a alteração (#234): incluída com "ALTERAÇÃO: " no checklist, na lista dela; o Trello que falha não impede, traz o aviso', async () => {
    const { db, pedir, novela, aberta, trello, doPROMeiro } = await preparado();
    darPapel(db, 'ana@empresa.com', 'designer');
    const r = await pedir('arte', { producao: novela, arte: 'sorteio dia 13', acao: 'incluir', alteracao: true });
    expect(r.status).toBe(200);
    expect(trello.pedidos.filter((x) => x.metodo === 'POST').map((x) => x.consulta.name)).toEqual(['ALTERAÇÃO: sorteio dia 13']);
    expect((await aberta(novela)).artesDoCard.map((a) => a.nome)).toContain('ALTERAÇÃO: sorteio dia 13');
    // a leitura de volta: o item do checklist com o prefixo continua alteração (a marca é pelo nome inteiro)
    expect((await pedir('arte', { producao: novela, arte: 'ALTERAÇÃO: sorteio dia 13', acao: 'marcar' })).status).toBe(200);
    expect(trello.estado.itens.find((i) => i.name === 'ALTERAÇÃO: sorteio dia 13')?.state).toBe('complete');
    // o Trello recusa: a alteração fica no PROMeiro, com o aviso; a arte do pedido continua não mudando
    trello.estado.recusar = (x) => x.metodo !== 'GET';
    const falhou = (await (await pedir('arte', { producao: novela, arte: 'selo a12', acao: 'incluir', alteracao: true })).json()) as { aviso?: string };
    expect(falhou.aviso).toMatch(/^A alteração ficou só no PROMeiro/);
    expect((await aberta(novela)).artesDoCard.map((a) => a.nome)).toContain('ALTERAÇÃO: selo a12');
    expect((await pedir('arte', { producao: novela, arte: 'vinheta', acao: 'incluir' })).status).toBe(502);
    // (as automáticas da "Alteração", #237, entram e saem no meio: aqui, só as das artes)
    expect((await doPROMeiro(novela)).filter((e) => e[0] !== 'etiqueta').map((e) => e.slice(0, 4))).toEqual([
      ['arte-incluida', '', null, 'ALTERAÇÃO: sorteio dia 13'],
      ['arte-marcada', '', null, 'ALTERAÇÃO: sorteio dia 13'],
      ['arte-incluida', '', null, 'ALTERAÇÃO: selo a12'],
    ]);
  });

  it('dois pedidos juntos sobre a mesma arte vão um depois do outro: o segundo incluir encontra a arte, e o checklist fica com uma', async () => {
    const { pedir, novela, aberta, trello, doPROMeiro } = await preparado();
    trello.estado.atraso = 60;
    const incluir = (arte: string) => pedir('arte', { producao: novela, arte, acao: 'incluir' });
    const [um, dois, outra] = await Promise.all([incluir('TARJA'), incluir('tarja'), incluir('CARTELA')]);
    expect([um.status, outra.status]).toEqual([200, 200]);
    expect(dois.status).toBe(409);
    expect(((await dois.json()) as { aberta: Aberta }).aberta.artesDoCard.map((a) => a.nome)).toContain('TARJA');
    expect(trello.estado.itens.filter((i) => /tarja/i.test(i.name))).toHaveLength(1);
    // a arte diferente não esperou: leu o checklist antes de a primeira gravar
    const doChecklist = doTrello(trello.pedidos).filter((p) => /checklists|checkItems/.test(p.caminho)).map((p) => p.metodo);
    expect(doChecklist.slice(0, 2)).toEqual(['GET', 'GET']);
    // o incluir seguido do marcar e do renomear, sem esperar a resposta
    const seguidos = [incluir('SELO'), pedir('arte', { producao: novela, arte: 'SELO', acao: 'marcar' }), pedir('renomear-arte', { producao: novela, arte: 'SELO', nome: 'SELO NOVO' })];
    expect((await Promise.all(seguidos)).map((r) => r.status)).toEqual([200, 200, 200]);
    expect((await aberta(novela)).artesDoCard.find((a) => a.nome === 'SELO NOVO')?.feita).toBe(true);
    // o fogo com o nível, repetido, não sobe de novo nem vira dois eventos
    for (let i = 0; i < 2; i++) expect((await pedir('fogo', { producao: novela, arte: 'TARJA', nivel: 2 })).status).toBe(200);
    expect((await aberta(novela)).artesDoCard.find((a) => a.nome === 'TARJA')?.fogo).toBe(2);
    expect((await doPROMeiro(novela)).filter((e) => e[0] === 'fogo')).toHaveLength(1);
  });

  it('#568: a alteração nova no card entregue o volta para a Entrada pelo Reabrir: os designers ficam, o card volta à entrada da praça e a alteração fica aberta', async () => {
    const { db, pedir, novela, aberta, daClaquete, escritas, trello, doPROMeiro, ana, bia } = await preparado();
    darPapel(db, 'ana@empresa.com', 'designer');
    expect((await pedir('etapa', { producao: novela, etapa: 'entregue' })).status).toBe(200);
    trello.pedidos.length = 0;
    // pelo editor também (quem só inclui alteração, sem ser do card)
    darPapel(db, 'bia@empresa.com', 'editor');
    const r = await pedir('arte', { producao: novela, arte: 'troca o dia', acao: 'incluir', alteracao: true }, bia);
    expect(r.status, await r.clone().text()).toBe(200);
    const c = (await daClaquete('Novela Sinfonia')) as unknown as { etapa: string; designers: string[] };
    expect([c.etapa, c.designers]).toEqual(['entrada', ['Ana Souza']]);
    expect(escritas().map((x) => [x.metodo, x.caminho, x.consulta.idList ?? x.consulta.name ?? ''])).toEqual([
      ['POST', `/checklists/listaArtes/checkItems`, 'ALTERAÇÃO: troca o dia'],
      ['PUT', `/cards/${card(31)}`, 'entradaSP'],
    ]);
    expect((await aberta(novela)).artesDoCard.find((a) => a.nome === 'ALTERAÇÃO: troca o dia')?.feita).toBe(false);
    // o aviso da alteração chega à designer do card
    const avisos = ((await (await ana('/api/inicio/avisos')).json()) as { avisos: { tipo: string; texto: string }[] }).avisos;
    expect(avisos.map((a) => [a.tipo, a.texto])).toEqual([['alteracao', 'troca o dia']]);
    // fora da Entregue, a automática "Alteração" (#237, #391) volta
    expect((await doPROMeiro(novela)).slice(-3).map((e) => e.slice(0, 4))).toEqual([
      ['arte-incluida', '', null, 'ALTERAÇÃO: troca o dia'],
      ['etapa', '', 'entregue', 'entrada'],
      ['etiqueta', 'Alteração', null, 'automatica'],
    ]);
    // fora da Entregue, como antes: a etapa não muda
    trello.pedidos.length = 0;
    expect((await pedir('arte', { producao: novela, arte: 'outra coisa', acao: 'incluir', alteracao: true })).status).toBe(200);
    expect(((await daClaquete('Novela Sinfonia')) as unknown as { etapa: string }).etapa).toBe('entrada');
    expect(escritas().map((x) => x.metodo)).toEqual(['POST']);
  });

  it('#568: o Trello que recusa não impede: a alteração e a volta para a Entrada ficam no PROMeiro, com o aviso', async () => {
    const { db, pedir, novela, daClaquete, trello } = await preparado();
    darPapel(db, 'ana@empresa.com', 'designer');
    expect((await pedir('etapa', { producao: novela, etapa: 'entregue' })).status).toBe(200);
    trello.estado.recusar = (x) => x.metodo === 'PUT';
    const r = (await (await pedir('arte', { producao: novela, arte: 'troca o dia', acao: 'incluir', alteracao: true })).json()) as { aviso?: string };
    expect(r.aviso).toMatch(/^A alteração ficou só no PROMeiro/);
    expect(((await daClaquete('Novela Sinfonia')) as unknown as { etapa: string }).etapa).toBe('entrada');
    // o item posto antes do card recusado sai de novo do checklist
    expect(trello.estado.itens.map((i) => i.name)).not.toContain('ALTERAÇÃO: troca o dia');
  });

  it('o editor (#234) inclui alteração e escreve a nota; as artes do pedido continuam fora do alcance dele', async () => {
    const { db, pedir, novela, aberta, ana } = await preparado();
    darPapel(db, 'ana@empresa.com', 'editor');
    // #395: o designer do card mexe em tudo o que é do card: aqui, a Ana não é do card
    db.prepare("UPDATE producoes SET designers = '[]' WHERE id = ?").run(novela);
    const r0 = await pedir('arte', { producao: novela, arte: 'dia 13', acao: 'incluir', alteracao: true });
    expect(r0.status, await r0.clone().text()).toBe(200);
    expect((await pedir('arte', { producao: novela, arte: 'vinheta', acao: 'incluir' })).status).toBe(403);
    expect((await pedir('arte', { producao: novela, arte: 'HOJE', acao: 'apagar' })).status).toBe(403);
    expect((await pedir('arte', { producao: novela, arte: 'ALTERAÇÃO: DIA 13', acao: 'apagar' })).status).toBe(403);
    const nota = (texto: string, arte = 'ALTERAÇÃO: DIA 13') => ana('/api/producoes/nota', { method: 'POST', body: JSON.stringify({ producao: novela, arte, texto }) });
    expect((await nota('Era dia 12; só troca a data.')).status).toBe(200);
    expect((await nota('', 'ALTERAÇÃO: DIA 13')).status).toBe(400);
    expect((await nota('nada', 'HOJE')).status).toBe(400);
    const notas = ((await aberta(novela)) as unknown as { notas: Record<string, { texto: string; papel: string; autor: { email: string } }[]> }).notas;
    expect(notas['ALTERACAO DIA 13']).toMatchObject([{ texto: 'Era dia 12; só troca a data.', papel: 'edição', autor: { email: 'ana@empresa.com' } }]);
    darPapel(db, 'ana@empresa.com', 'convidado');
    expect((await nota('de fora')).status).toBe(403);
  });

  it('as etiquetas da arte (#237): as do quadro, no PROMeiro e no card do Trello; a recusa diz o aviso; quem não atribui arte não mexe', async () => {
    const { db, novela, ana, aberta, trello, doPROMeiro } = await preparado();
    darPapel(db, 'ana@empresa.com', 'designer');
    const escolhas = (await (await ana('/api/etiquetas-da-arte')).json()) as { escolhas: { nome: string; tom: number | null }[] };
    expect(escolhas.escolhas).toEqual([{ nome: 'AGUARDANDO MATERIAL', tom: 4 }, { nome: 'CAIU', tom: 0 }]);
    const pedir = (etiqueta: string, poe: boolean) => ana('/api/producoes/etiqueta', { method: 'POST', body: JSON.stringify({ producao: novela, etiqueta, poe }) });
    expect((await pedir('Aguardando material', true)).status).toBe(200);
    expect(trello.pedidos.filter((x) => x.metodo !== 'GET').map((x) => [x.metodo, x.caminho, x.consulta.value ?? ''])).toEqual([['POST', `/cards/${card(31)}/idLabels`, 'lbMaterial']]);
    type ComEtiquetas = { card: { etiquetas: { nome: string; automatica: boolean }[] } };
    expect(((await aberta(novela)) as unknown as ComEtiquetas).card.etiquetas).toEqual([{ nome: 'AGUARDANDO MATERIAL', automatica: false }]);
    expect((await pedir('IGNORAR', true)).status).toBe(400);
    expect((await pedir('EM APROVAÇÃO', true)).status).toBe(400);
    trello.estado.recusar = (x) => x.metodo !== 'GET';
    const r = (await (await pedir('Aguardando material', false)).json()) as { aviso?: string };
    expect(r.aviso).toMatch(/^A etiqueta mudou só no PROMeiro/);
    expect(((await aberta(novela)) as unknown as ComEtiquetas).card.etiquetas).toEqual([]);
    expect((await doPROMeiro(novela)).map((e) => e.slice(0, 4))).toEqual([
      ['etiqueta', 'AGUARDANDO MATERIAL', null, 'posta'],
      ['etiqueta', 'AGUARDANDO MATERIAL', 'posta', null],
    ]);
    // #395: o designer do card mexe nas etiquetas mesmo sem a permissão: aqui, a Ana não é do card
    db.prepare("UPDATE producoes SET designers = '[]' WHERE id = ?").run(novela);
    darPapel(db, 'ana@empresa.com', 'editor');
    expect((await pedir('CAIU', true)).status).toBe(403);
  });

  it('a automática (#237): marcar a última arte põe o "Em aprovação" no PROMeiro e no card; desmarcar tira', async () => {
    const { db, pedir, novela, aberta, trello, doPROMeiro } = await preparado();
    darPapel(db, 'ana@empresa.com', 'designer');
    for (const arte of ['HOJE', 'AMANHÃ', 'DOMINGO']) expect((await pedir('arte', { producao: novela, arte, acao: 'marcar' })).status).toBe(200);
    type ComEtiquetas = { card: { etiquetas: { nome: string; automatica: boolean }[] } };
    expect(((await aberta(novela)) as unknown as ComEtiquetas).card.etiquetas).toEqual([{ nome: 'Em aprovação', automatica: true }]);
    expect(trello.pedidos.filter((x) => /idLabels/.test(x.caminho)).map((x) => [x.metodo, x.consulta.value ?? x.caminho.split('/').pop()])).toEqual([['POST', 'lbAprovacao']]);
    expect((await pedir('arte', { producao: novela, arte: 'DOMINGO', acao: 'desmarcar' })).status).toBe(200);
    expect(((await aberta(novela)) as unknown as ComEtiquetas).card.etiquetas).toEqual([]);
    expect(trello.pedidos.filter((x) => /idLabels/.test(x.caminho)).map((x) => x.metodo)).toEqual(['POST', 'DELETE']);
    expect((await doPROMeiro(novela)).filter((e) => e[0] === 'etiqueta').map((e) => e.slice(0, 4))).toEqual([
      ['etiqueta', 'Em aprovação', null, 'automatica'],
      ['etiqueta', 'Em aprovação', 'automatica', null],
    ]);
  });

  it('#391: o card entregue sem nada marcado perde a "Alteração" no PROMeiro, na lista e no card do Trello', async () => {
    ETIQUETAS_DO_QUADRO.push({ id: 'lbAlteracao', name: 'ALTERAÇÃO', color: 'orange' });
    try {
      const { db, pedir, novela, aberta, trello, doPROMeiro, daClaquete } = await preparado();
      darPapel(db, 'ana@empresa.com', 'designer');
      type ComEtiquetas = { card: { etiquetas: { nome: string; automatica: boolean }[] } };
      expect((await pedir('arte', { producao: novela, arte: 'troca o dia', acao: 'incluir', alteracao: true })).status).toBe(200);
      expect(((await aberta(novela)) as unknown as ComEtiquetas).card.etiquetas).toEqual([{ nome: 'Alteração', automatica: true }]);
      expect((await pedir('etapa', { producao: novela, etapa: 'entregue' })).status).toBe(200);
      expect(((await aberta(novela)) as unknown as ComEtiquetas).card.etiquetas).toEqual([]);
      expect(trello.pedidos.filter((x) => /idLabels/.test(x.caminho)).map((x) => [x.metodo, x.consulta.value ?? x.caminho.split('/').pop()])).toEqual([
        ['POST', 'lbAlteracao'],
        ['DELETE', 'lbAlteracao'],
      ]);
      expect((await doPROMeiro(novela)).filter((e) => e[0] === 'etiqueta').map((e) => e.slice(0, 4))).toEqual([
        ['etiqueta', 'Alteração', null, 'automatica'],
        ['etiqueta', 'Alteração', 'automatica', null],
      ]);
      // a lista das Produções também: o card entregue não leva a automática
      expect(((await daClaquete('Novela Sinfonia')) as unknown as { etiquetas?: { nome: string }[] }).etiquetas ?? []).toEqual([]);
    } finally {
      ETIQUETAS_DO_QUADRO.splice(ETIQUETAS_DO_QUADRO.findIndex((e) => e.id === 'lbAlteracao'), 1);
    }
  });

  it('as etiquetas da edição (#237): a lista na Configuração (quem monta a pauta) e a posta na claquete (quem edita)', async () => {
    const { db, novela, ana, aberta } = await preparado();
    darPapel(db, 'ana@empresa.com', 'editor');
    const lista = (await (await ana('/api/etiquetas-da-edicao')).json()) as { lista: { id: string; nome: string; cor: number; automatica?: true }[] };
    expect(lista.lista.map((e) => e.nome)).toEqual(['Aguardando arte', 'Aguardando locução', 'Em aprovação', 'Alteração']);
    const salvar = (l: unknown) => ana('/api/etiquetas-da-edicao', { method: 'PUT', body: JSON.stringify({ lista: l }) });
    expect((await salvar([...lista.lista, { id: 'trilha', nome: 'Sem trilha', cor: 2 }])).status).toBe(403);
    const pos = (etiqueta: string, poe = true) => ana('/api/pauta/etiqueta', { method: 'POST', body: JSON.stringify({ producao: novela, dia: '2026-11-27', claquete: 'Novela Sinfonia 20/12 SP', etiqueta, poe }) });
    expect((await pos('aguardando-locucao')).status).toBe(200);
    expect((await pos('aguardando-arte')).status).toBe(400);
    expect(db.prepare('SELECT etiqueta FROM etiquetas_da_edicao').all()).toEqual([{ etiqueta: 'aguardando-locucao' }]);
    expect((await aberta(novela)).eventos.some((e) => e.tipo === 'etiqueta-da-edicao')).toBe(true);
    darPapel(db, 'ana@empresa.com', 'produtor-edicao');
    expect((await salvar([...lista.lista, { id: 'trilha', nome: 'Sem trilha', cor: 2 }])).status).toBe(200);
    expect((await salvar(lista.lista.filter((e) => e.id !== 'alteracao'))).status).toBe(400);
    darPapel(db, 'ana@empresa.com', 'designer');
    expect((await pos('aguardando-locucao', false)).status).toBe(403);
  });

  it('o prazo (#222): dia e hora no PROMeiro, com o evento; o due do card no Trello recebe o mesmo; tirar limpa', async () => {
    const { db, pedir, novela, cozinha, daClaquete, doPROMeiro, escritas, trello } = await preparado();
    darPapel(db, 'ana@empresa.com', 'produtor');
    // 15h de São Paulo
    const prazo = '2026-12-04T18:00:00.000Z';
    const r = await pedir('prazo', { producao: novela, prazo });
    expect(r.status).toBe(200);
    const corpo = await r.json();
    expect(corpo).toMatchObject({ feito: { eventos: ['campo'], trello: ['prazo-mudou'] }, producao: { id: novela, prazo } });
    expect(corpo).not.toHaveProperty('aviso');
    expect(corpo.aberta.eventos.at(-1)).toMatchObject({ tipo: 'campo', campo: 'prazo', antes: null, depois: prazo, quem: 'Ana Souza', origem: 'PROMeiro' });
    expect((await daClaquete('Novela Sinfonia')).prazo).toBe(prazo);
    // o due vai com o dia e a hora do prazo, em UTC
    expect(escritas()).toEqual([{ metodo: 'PUT', caminho: `/cards/${card(31)}`, consulta: { due: prazo } }]);
    // o mesmo prazo de novo não grava nada nem vai ao Trello
    expect((await (await pedir('prazo', { producao: novela, prazo })).json()).feito.eventos).toEqual([]);
    expect(escritas()).toHaveLength(1);
    // tirar o prazo limpa o due
    const tirou = await (await pedir('prazo', { producao: novela, prazo: null })).json();
    expect(tirou.feito.trello).toEqual(['prazo-tirado']);
    expect(escritas().at(-1)).toEqual({ metodo: 'PUT', caminho: `/cards/${card(31)}`, consulta: { due: 'null' } });
    expect((await daClaquete('Novela Sinfonia')).prazo).toBeNull();
    expect(await doPROMeiro(novela)).toEqual([
      ['campo', 'prazo', null, prazo, ''],
      ['campo', 'prazo', prazo, null, ''],
    ]);
    // só o dia (sem a hora) e o que não é data não valem
    expect((await pedir('prazo', { producao: novela, prazo: '2026-12-04' })).status).toBe(400);
    expect((await pedir('prazo', { producao: novela, prazo: 'amanhã' })).status).toBe(400);
    // a Produção sem card muda só no PROMeiro, sem aviso
    const n = escritas().length;
    const semCard = await (await pedir('prazo', { producao: cozinha, prazo })).json();
    expect(semCard.feito.trello).toEqual([]);
    expect(semCard).not.toHaveProperty('aviso');
    expect(escritas()).toHaveLength(n);
    // o Trello que recusa: o prazo fica gravado no PROMeiro, com o aviso
    trello.estado.recusar = () => true;
    const recusado = await pedir('prazo', { producao: novela, prazo });
    expect(recusado.status).toBe(200);
    const rc = await recusado.json();
    expect(rc.feito.trello).toEqual([]);
    expect(rc.aviso).toMatch(/O prazo mudou só no PROMeiro: o Trello recusou/);
    expect((await daClaquete('Novela Sinfonia')).prazo).toBe(prazo);
  });

  it('o prazo sugerido (#293): a proposta pela exibição vem à parte, não é prazo nem vai ao Trello; aceitar é definir o prazo, e ele vai ao due', async () => {
    // antes da exibição da claquete (20/12): depois dela, o card não tem sugestão
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-10T12:00:00-03:00'));
    const { db, pedir, novela, daClaquete, escritas } = await preparado();
    darPapel(db, 'ana@empresa.com', 'produtor');
    // sem histórico, nada de sugestão
    expect((await daClaquete('Novela Sinfonia')).prazoSugerido).toBeUndefined();
    // três entregues de SP, cada uma 2 dias antes de ir ao ar
    const inserir = db.prepare("INSERT INTO producoes (id, claquete, praca, etapa, artes, entrega_em, exibicao_em, criada_em, atualizada_em) VALUES (?, ?, 'SP', 'entregue', '[]', ?, ?, ?, ?)");
    for (const n of [1, 2, 3]) inserir.run(`antiga${n}`, `Antiga ${n}`, ha(10 + n), new Date(Date.now() - (8 + n) * DIA).toISOString().slice(0, 10), ha(20), ha(20));
    const comSugestao = await daClaquete('Novela Sinfonia');
    expect(comSugestao.prazo).toBeNull();
    expect(comSugestao.prazoSugerido).toMatch(/^\d{4}-\d{2}-\d{2}T21:00:00\.000Z$/);
    // a sugestão não vai ao Trello
    expect(escritas()).toEqual([]);
    // aceitar: o prazo do card é a sugestão, o due no Trello recebe o mesmo, e a sugestão sai
    const r = await (await pedir('prazo', { producao: novela, prazo: comSugestao.prazoSugerido })).json();
    expect(r.producao).toMatchObject({ prazo: comSugestao.prazoSugerido });
    expect(r.producao.prazoSugerido).toBeUndefined();
    expect(escritas()).toEqual([{ metodo: 'PUT', caminho: `/cards/${card(31)}`, consulta: { due: comSugestao.prazoSugerido } }]);
  });

  it('o prazo (#222): só quem tem a permissão (na praça da Produção) ou quem criou a Produção; o servidor confere', async () => {
    const { db, pedir, ana, novela, daClaquete } = await preparado();
    const prazo = '2026-12-04T18:00:00.000Z';
    // a designer (sem a permissão do prazo) não define, mesmo ligada a um designer
    const recusa = await pedir('prazo', { producao: novela, prazo });
    expect(recusa.status).toBe(403);
    expect((await recusa.json()).erro).toMatch(/permissão do prazo/);
    // o Produtor da edição, sem designer ligado, define
    const edu = (caminho: string, init: RequestInit = {}) => ana(caminho, { ...init, headers: { 'cf-access-authenticated-user-email': 'edu@empresa.com' } });
    await edu('/api/eu');
    darPapel(db, 'edu@empresa.com', 'produtor-edicao');
    expect((await pedir('prazo', { producao: novela, prazo }, edu)).status).toBe(200);
    // só na praça dele: a Produção é do SP
    db.prepare("UPDATE usuarios SET pracas = ? WHERE email = 'edu@empresa.com'").run(JSON.stringify(['RJ']));
    expect((await pedir('prazo', { producao: novela, prazo: null }, edu)).status).toBe(403);
    // quem criou a Produção (mandou o card pelo PROMeiro) define, mesmo sem a permissão
    const agora = new Date().toISOString();
    db.prepare('INSERT INTO roteiros (id, dono_email, dono_nome, meta, doc, criado_em, atualizado_em) VALUES (?, ?, ?, ?, ?, ?, ?)').run('rotNovela', 'ana@empresa.com', 'Ana', JSON.stringify({ claquete: 'Novela Sinfonia 20/12 SP' }), '{}', agora, agora);
    db.prepare("INSERT INTO envios (roteiro_id, estado, card_id, em, por_email, por_nome) VALUES ('rotNovela', 'ok', ?, ?, 'ANA@empresa.com', 'Ana')").run(card(31), agora);
    expect((await daClaquete('Novela Sinfonia')).criadaPor).toBe('ana@empresa.com');
    expect((await pedir('prazo', { producao: novela, prazo: null })).status).toBe(200);
  });

  it('a atração: uma do cadastro (na grafia dele) ou desligada; vale sobre a da claquete; o card do Trello não muda', async () => {
    const { pedir, novela, daClaquete, doPROMeiro, trello } = await preparado();
    const r = await pedir('atracao', { producao: novela, atracao: 'novela das nove' });
    expect(r.status).toBe(200);
    expect((await r.json()).producao.atracao).toBe('Novela das Nove');
    expect((await daClaquete('Novela Sinfonia')).atracao).toBe('Novela das Nove');
    expect((await pedir('atracao', { producao: novela, atracao: 'Não Existe' })).status).toBe(404);
    expect((await pedir('atracao', { producao: novela, atracao: '' })).status).toBe(200);
    expect((await daClaquete('Novela Sinfonia')).atracao).toBe('');
    expect((await doPROMeiro(novela)).map((e) => e.slice(0, 4))).toEqual([
      ['campo', 'atracao', null, 'Novela das Nove'],
      ['campo', 'atracao', 'Novela das Nove', null],
    ]);
    // o card do Trello não tem o campo da atração (abrir só lê o checklist, #255)
    expect(trello.pedidos.filter((p) => p.metodo !== 'GET')).toEqual([]);
  });

  describe('a atração no Teable (#173): o link `atracao` da linha do card na produção da arte', () => {
    const linkDa = (producaoDaArte: { id: string; fields: Record<string, unknown> }[]) => producaoDaArte.find((l) => l.id === 'recCa1')!.fields.atracao;
    const patches = (teable: { estado: { pedidos: string[] } }) => teable.estado.pedidos.filter((x) => x.startsWith('PATCH '));

    it('ligar: a atração nova em primeiro, as que a linha já tinha depois', async () => {
      const { pedir, novela, producaoDaArte, teable } = await preparado();
      producaoDaArte[0].fields.atracao = [{ id: 'recAtrAvulsa', title: 'Avulsa' }];
      const r = await pedir('atracao', { producao: novela, atracao: 'Novela das Nove' });
      expect(r.status).toBe(200);
      expect((await r.json()).feito).toEqual({ eventos: ['campo'], trello: [], teable: ['atracao-ligada'] });
      expect(linkDa(producaoDaArte)).toEqual([{ id: 'recAtrNovela' }, { id: 'recAtrAvulsa' }]);
      expect(patches(teable)).toEqual(['PATCH /api/table/tblFalso_bseFalso_ARTE_producao/record/recCa1']);
    });

    it('trocar: a nova entra em primeiro e a que saiu deixa o link; a mesma de novo não grava', async () => {
      const { pedir, novela, producaoDaArte, teable } = await preparado();
      producaoDaArte[0].fields.atracao = [{ id: 'recAtrAvulsa', title: 'Avulsa' }];
      await pedir('atracao', { producao: novela, atracao: 'Novela das Nove' });
      // o Postgres do Teable devolve o link com o título
      producaoDaArte[0].fields.atracao = [{ id: 'recAtrNovela', title: 'Novela das Nove' }, { id: 'recAtrAvulsa', title: 'Avulsa' }];
      expect((await pedir('atracao', { producao: novela, atracao: 'Show da Noite' })).status).toBe(200);
      expect(linkDa(producaoDaArte)).toEqual([{ id: 'recAtrShow' }, { id: 'recAtrAvulsa' }]);
      expect((await (await pedir('atracao', { producao: novela, atracao: 'show da noite' })).json()).feito).toEqual({ eventos: [], trello: [], teable: [] });
      expect(patches(teable)).toHaveLength(2);
    });

    it('desligar: o link fica vazio (nenhuma atração antiga sobra para voltar)', async () => {
      const { pedir, novela, producaoDaArte, daClaquete } = await preparado();
      producaoDaArte[0].fields.atracao = [{ id: 'recAtrAvulsa', title: 'Avulsa' }];
      await pedir('atracao', { producao: novela, atracao: 'Novela das Nove' });
      const r = await pedir('atracao', { producao: novela, atracao: '' });
      expect(r.status).toBe(200);
      expect((await r.json()).feito.teable).toEqual(['atracao-desligada']);
      expect(linkDa(producaoDaArte)).toEqual([]);
      expect((await daClaquete('Novela Sinfonia')).atracao).toBe('');
    });

    it('o Teable recusa: nada muda no PROMeiro, nenhum evento, e o erro volta', async () => {
      const { pedir, novela, producaoDaArte, teable, daClaquete, doPROMeiro } = await preparado();
      teable.estado.falhar = (metodo: string) => metodo === 'PATCH';
      const r = await pedir('atracao', { producao: novela, atracao: 'Novela das Nove' });
      expect(r.status).toBe(502);
      expect((await r.json()).erro).toMatch(/O banco de dados recusou.*Nada mudou no PROMeiro/s);
      expect((await daClaquete('Novela Sinfonia')).atracao).not.toBe('Novela das Nove');
      expect(linkDa(producaoDaArte)).toBeUndefined();
      expect(await doPROMeiro(novela)).toEqual([]);
    });

    it('a releitura do Teable não volta a atração antiga', async () => {
      const { pedir, novela, producaoDaArte, app, daClaquete } = await preparado();
      await pedir('atracao', { producao: novela, atracao: 'Novela das Nove' });
      producaoDaArte[0].fields.atracao = [{ id: 'recAtrNovela', title: 'Novela das Nove' }];
      await pedir('atracao', { producao: novela, atracao: 'Show da Noite' });
      // a linha mudou no Teable depois (a releitura a traz de novo)
      Object.assign(producaoDaArte[0].fields, { artes: 'HOJE (RDP) | HOJE (CRT) | AMANHÃ | DOMINGO | SEGUNDA', __last_modified_time: new Date().toISOString() });
      await app.relerAProducao();
      expect((await daClaquete('Novela Sinfonia')).atracao).toBe('Show da Noite');
      expect(linkDa(producaoDaArte)).toEqual([{ id: 'recAtrShow' }]);
    });

    it('a Produção sem card muda só no PROMeiro', async () => {
      const { pedir, cozinha, teable } = await preparado();
      expect((await pedir('atracao', { producao: cozinha, atracao: 'Show da Noite' })).status).toBe(200);
      expect(patches(teable)).toEqual([]);
    });

    it('a escrita do #144 só grava na base do PROMeiro: a tabela de outra base fica sem escrita', async () => {
      const teable = teableFalso(NOMES, { registros: { ARTE_producao: linhas() } });
      const { ligarAAtracao } = criarProjetoDoPadeiro({ buscar: teable });
      const trello = { producaoDosCards: async () => [{ card: card(31), registro: 'recCa1', inteira: {} }] };
      const env = { ...ENV, tabelas: { ARTE_producao: { id: 'tblFalso_bseFalso_ARTE_producao', pg: 'arte_producao_pg', esquema: 'bseOutra' } } };
      expect(await ligarAAtracao(env, trello, card(31), { nova: 'recAtrShow' })).toBe('a produção da arte não está na base do PROMeiro');
      expect(await ligarAAtracao({ ...env, tabelas: { ARTE_producao: { ...env.tabelas.ARTE_producao, esquema: 'bseFalso' } } }, trello, card(31), { nova: 'recAtrShow' })).toBe('');
      expect(teable.estado.pedidos).toEqual(['PATCH /api/table/tblFalso_bseFalso_ARTE_producao/record/recCa1']);
    });
  });

  it('atribuir e tirar designer: o membro dele entra e sai do card; a etapa não muda', async () => {
    const { pedir, novela, daClaquete, doPROMeiro, escritas } = await preparado();
    const r = await pedir('designer', { producao: novela, designer: 'caio prates', entra: true });
    expect(r.status).toBe(200);
    expect((await r.json()).producao).toMatchObject({ designers: ['Ana Souza', 'Caio Prates'] });
    expect((await pedir('designer', { producao: novela, designer: 'Ana Souza', entra: false })).status).toBe(200);
    expect(await daClaquete('Novela Sinfonia')).toMatchObject({ etapa: 'produzindo', designers: ['Caio Prates'] });
    expect(escritas()).toEqual([
      { metodo: 'POST', caminho: `/cards/${card(31)}/idMembers`, consulta: { value: 'membroCaio' } },
      { metodo: 'DELETE', caminho: `/cards/${card(31)}/idMembers/membroAna`, consulta: {} },
    ]);
    expect(await doPROMeiro(novela)).toEqual([
      ['designer-entrou', '', null, 'Caio Prates', ''],
      ['designer-saiu', '', 'Ana Souza', null, ''],
    ]);
    // quem não está no cadastro não entra; quem não tem o membro do Trello não entra no card que tem card
    expect((await pedir('designer', { producao: novela, designer: 'Zé Ninguém', entra: true })).status).toBe(404);
    const semMembro = await pedir('designer', { producao: novela, designer: 'Duda Reis', entra: true });
    expect(semMembro.status).toBe(403);
    expect((await semMembro.json()).erro).toMatch(/Duda Reis.*membro no Trello/);
  });

  it('a Produção sem card: o designer muda só no PROMeiro', async () => {
    const { pedir, cozinha, daClaquete, trello } = await preparado();
    expect((await pedir('designer', { producao: cozinha, designer: 'Duda Reis', entra: true })).status).toBe(200);
    expect(await daClaquete('Cozinha de Vó')).toMatchObject({ designers: ['Duda Reis'], prazo: null });
    expect(trello.pedidos).toEqual([]);
  });

  it('marcar e desmarcar a arte: os itens dela no checklist do card; a contagem da tela muda', async () => {
    const { pedir, novela, daClaquete, doPROMeiro, escritas, trello } = await preparado();
    const r = await pedir('arte', { producao: novela, arte: 'HOJE', acao: 'marcar' });
    expect(r.status).toBe(200);
    const corpo = await r.json();
    expect(corpo.feito).toEqual({ eventos: ['arte-marcada', 'arte-marcada'], trello: ['item-marcado', 'item-marcado'] });
    expect(corpo.aberta.artesDoCard[0]).toMatchObject({ nome: 'HOJE', feita: true });
    expect(escritas()).toEqual([
      { metodo: 'PUT', caminho: `/cards/${card(31)}/checkItem/item1`, consulta: { state: 'complete' } },
      { metodo: 'PUT', caminho: `/cards/${card(31)}/checkItem/item2`, consulta: { state: 'complete' } },
    ]);
    expect((await daClaquete('Novela Sinfonia')).artes).toMatchObject({ aProduzir: 3, entregues: 1 });
    expect((await pedir('arte', { producao: novela, arte: 'HOJE', acao: 'desmarcar' })).status).toBe(200);
    expect(trello.estado.itens.map((i) => i.state)).toEqual(['incomplete', 'incomplete', 'incomplete', 'incomplete']);
    expect((await doPROMeiro(novela)).map((e) => e[0])).toEqual(['arte-marcada', 'arte-marcada', 'arte-desmarcada', 'arte-desmarcada']);
  });

  it('apagar a arte tira os itens do checklist; o desfazer põe de volta, com a marca de antes, e marca o evento', async () => {
    const { pedir, novela, aberta, daClaquete, doPROMeiro, trello } = await preparado();
    await pedir('arte', { producao: novela, arte: 'AMANHÃ', acao: 'marcar' });
    const r = await pedir('arte', { producao: novela, arte: 'AMANHÃ', acao: 'apagar' });
    expect(r.status).toBe(200);
    expect((await r.json()).feito).toEqual({ eventos: ['arte-apagada'], trello: ['item-apagado'] });
    expect(trello.estado.itens.map((i) => i.name)).toEqual(['HOJE (RDP)', 'HOJE (CRT)', 'DOMINGO']);
    expect((await aberta(novela)).artesDoCard.map((a) => a.nome)).toEqual(['HOJE', 'DOMINGO']);
    expect((await daClaquete('Novela Sinfonia')).artes).toMatchObject({ aProduzir: 2, entregues: 0 });
    // o desfazer
    const v = await pedir('arte', { producao: novela, arte: 'AMANHÃ', acao: 'voltar' });
    expect(v.status).toBe(200);
    expect(doTrello(trello.pedidos).at(-1)).toEqual({ metodo: 'POST', caminho: '/checklists/listaArtes/checkItems', consulta: { name: 'AMANHÃ', pos: 'bottom', checked: 'true' } });
    expect((await aberta(novela)).artesDoCard.map((a) => [a.nome, a.feita])).toEqual([
      ['HOJE', false],
      ['AMANHÃ', true],
      ['DOMINGO', false],
    ]);
    expect((await doPROMeiro(novela)).slice(1)).toEqual([
      ['arte-apagada', '', 'AMANHÃ', null, ''],
      ['arte-incluida', '', null, 'AMANHÃ', 'desfez'],
    ]);
    // não dá para voltar o que não está apagado
    expect((await pedir('arte', { producao: novela, arte: 'AMANHÃ', acao: 'voltar' })).status).toBe(404);
  });

  it('a arte apagada continua apagada quando a releitura do Teable traz a coluna de artes de novo', async () => {
    const { pedir, novela, aberta, app, producaoDaArte } = await preparado();
    await pedir('arte', { producao: novela, arte: 'DOMINGO', acao: 'apagar' });
    // o Teable mudou a linha (uma arte a mais), ainda com a apagada
    Object.assign(producaoDaArte[0].fields, { artes: 'HOJE (RDP) | HOJE (CRT) | AMANHÃ | DOMINGO | SEGUNDA', __last_modified_time: new Date().toISOString() });
    await app.relerAProducao();
    expect((await aberta(novela)).artesDoCard.map((a) => a.nome)).toEqual(['HOJE', 'AMANHÃ', 'SEGUNDA']);
  });

  it('incluir uma arte: entra no fim do checklist e na Produção; a que já existe, não', async () => {
    const { pedir, novela, aberta, trello } = await preparado();
    const r = await pedir('arte', { producao: novela, arte: 'PEÇA SOCIAL 1:1', acao: 'incluir' });
    expect(r.status).toBe(200);
    expect(doTrello(trello.pedidos).at(-1)).toEqual({ metodo: 'POST', caminho: '/checklists/listaArtes/checkItems', consulta: { name: 'PEÇA SOCIAL 1:1', pos: 'bottom' } });
    expect((await aberta(novela)).artesDoCard.map((a) => a.nome)).toEqual(['HOJE', 'AMANHÃ', 'DOMINGO', 'PEÇA SOCIAL 1:1']);
    expect((await pedir('arte', { producao: novela, arte: 'amanha', acao: 'incluir' })).status).toBe(409);
    // a incluída que é apagada sai de vez (e o desfazer a traz de novo)
    await pedir('arte', { producao: novela, arte: 'PEÇA SOCIAL 1:1', acao: 'apagar' });
    expect((await aberta(novela)).artesDoCard).toHaveLength(3);
    await pedir('arte', { producao: novela, arte: 'PEÇA SOCIAL 1:1', acao: 'voltar' });
    expect((await aberta(novela)).artesDoCard).toHaveLength(4);
  });

  it('o Trello recusa: nada muda na Produção e nenhum evento; o passo que já foi é desfeito', async () => {
    const { pedir, novela, aberta, doPROMeiro, trello } = await preparado();
    trello.estado.recusar = (p) => p.metodo === 'PUT' && p.caminho.endsWith('/item2');
    const r = await pedir('arte', { producao: novela, arte: 'HOJE', acao: 'marcar' });
    expect(r.status).toBe(502);
    expect((await r.json()).erro).toMatch(/Trello recusou.*Nada mudou/s);
    // o item1 foi marcado e desmarcado de volta
    expect(trello.pedidos.filter((p) => p.metodo === 'PUT').map((p) => [p.caminho.split('/').at(-1), p.consulta.state])).toEqual([
      ['item1', 'complete'],
      ['item2', 'complete'],
      ['item1', 'incomplete'],
    ]);
    expect((await aberta(novela)).artesDoCard[0].feita).toBe(false);
    trello.estado.recusar = () => true;
    expect((await pedir('designer', { producao: novela, designer: 'Caio Prates', entra: true })).status).toBe(502);
    expect(await doPROMeiro(novela)).toEqual([]);
  });

  it('o fogo: sobe o nível da arte no Roteiro ligado, com o evento', async () => {
    const { db, pedir, novela, aberta } = await preparado();
    const agora = new Date().toISOString();
    db.prepare('INSERT INTO roteiros (id, dono_email, dono_nome, meta, doc, criado_em, atualizado_em) VALUES (?, ?, ?, ?, ?, ?, ?)').run('rotNovela', 'ana@empresa.com', 'Ana', JSON.stringify({ claquete: 'Novela Sinfonia 20/12 SP', versao: 2 }), '{}', agora, agora);
    db.prepare('UPDATE producoes SET roteiro_id = ? WHERE id = ?').run('rotNovela', novela);
    expect((await aberta(novela)).roteiro).toMatchObject({ versao: 2 });
    const r = await pedir('fogo', { producao: novela, arte: 'HOJE' });
    expect(r.status).toBe(200);
    const corpo = await r.json();
    expect(corpo.aberta.artesDoCard[0]).toMatchObject({ nome: 'HOJE', fogo: 2 });
    expect(corpo.aberta.eventos.at(-1)).toMatchObject({ tipo: 'fogo', campo: 'HOJE', antes: '1', depois: '2', origem: 'PROMeiro' });
    expect((await pedir('fogo', { producao: novela, arte: 'HOJE', nivel: 7 })).status).toBe(400);
  });

  it('o pedido mal feito: sem ligação a um designer, a Produção que não existe, a ação desconhecida e o método', async () => {
    const { pedir, bia, ana, novela, trello } = await preparado();
    const r = await pedir('prazo', { producao: novela, prazo: '2026-12-04' }, bia);
    expect(r.status).toBe(403);
    expect((await r.json()).erro).toMatch(/administrador/);
    expect((await pedir('designer', { producao: 'nao-existe', designer: 'Caio Prates', entra: true })).status).toBe(404);
    expect((await pedir('arte', { producao: novela, arte: 'HOJE', acao: 'pintar' })).status).toBe(400);
    expect((await pedir('arte', { producao: novela, arte: 'NÃO TEM', acao: 'apagar' })).status).toBe(404);
    expect((await ana('/api/producoes/prazo')).status).toBe(405);
    expect(trello.pedidos).toEqual([]);
  });
});

describe('o fogo das artes com ou sem Roteiro (#174)', () => {
  const roteiro = (db: Banco, id: string, meta: Record<string, unknown>) => {
    const agora = new Date().toISOString();
    db.prepare('INSERT INTO roteiros (id, dono_email, dono_nome, meta, doc, criado_em, atualizado_em) VALUES (?, ?, ?, ?, ?, ?, ?)').run(id, 'ana@empresa.com', 'Ana', JSON.stringify(meta), '{}', agora, agora);
  };
  const metaDe = (db: Banco, id: string) => JSON.parse((db.prepare('SELECT meta FROM roteiros WHERE id = ?').get(id) as { meta: string }).meta);
  const fogosDa = (db: Banco, id: string) => JSON.parse((db.prepare('SELECT fogo_das_artes FROM producoes WHERE id = ?').get(id) as Linha).fogo_das_artes);
  const fogos = (a: Aberta) => a.artesDoCard.map((x) => [x.nome, x.fogo]);

  it('sem Roteiro: o clique sobe o nível (vela, fogueira, incêndio e volta), guardado na Produção, com o evento; o `nivel` leva direto', async () => {
    const { db, pedir, novela, aberta } = await preparado();
    const r = await pedir('fogo', { producao: novela, arte: 'AMANHÃ' });
    expect(r.status).toBe(200);
    const corpo = await r.json();
    expect(fogos(corpo.aberta)).toEqual([['HOJE', 1], ['AMANHÃ', 2], ['DOMINGO', 1]]);
    expect(corpo.aberta.eventos.at(-1)).toMatchObject({ tipo: 'fogo', campo: 'AMANHÃ', antes: '1', depois: '2', origem: 'PROMeiro' });
    expect(fogosDa(db, novela)).toEqual({ [chaveDeArte('AMANHÃ')]: 2 });
    await pedir('fogo', { producao: novela, arte: 'AMANHÃ' });
    expect(fogos(await aberta(novela))[1]).toEqual(['AMANHÃ', 3]);
    await pedir('fogo', { producao: novela, arte: 'AMANHÃ' });
    // a BAIXA não é guardada, como no Roteiro
    expect(fogosDa(db, novela)).toEqual({});
    expect((await (await pedir('fogo', { producao: novela, arte: 'HOJE', nivel: 3 })).json()).aberta.artesDoCard[0].fogo).toBe(3);
    expect(fogosDa(db, novela)).toEqual({ HOJE: 3 });
  });

  it('a arte incluída pelo "+ arte" também tem fogo', async () => {
    const { pedir, novela, aberta } = await preparado();
    expect((await pedir('arte', { producao: novela, arte: 'PEÇA SOCIAL 1:1', acao: 'incluir' })).status).toBe(200);
    expect(fogos(await aberta(novela)).at(-1)).toEqual(['PEÇA SOCIAL 1:1', 1]);
    await pedir('fogo', { producao: novela, arte: 'PEÇA SOCIAL 1:1' });
    expect(fogos(await aberta(novela)).at(-1)).toEqual(['PEÇA SOCIAL 1:1', 2]);
  });

  it('o Roteiro ligado depois: o fogo dele vale; a arte sem fogo nele recebe o da Produção, que passa para o Roteiro', async () => {
    const { db, pedir, novela, aberta } = await preparado();
    await pedir('fogo', { producao: novela, arte: 'HOJE' });
    await pedir('fogo', { producao: novela, arte: 'AMANHÃ', nivel: 3 });
    expect(fogosDa(db, novela)).toEqual({ HOJE: 2, [chaveDeArte('AMANHÃ')]: 3 });
    // o Roteiro já marcou a AMANHÃ como MÉDIA; a HOJE, não
    roteiro(db, 'rotNovela', { claquete: 'Novela Sinfonia 20/12 SP', complexidade: { [chaveDeArte('AMANHÃ')]: 2 } });
    db.prepare('UPDATE producoes SET roteiro_id = ? WHERE id = ?').run('rotNovela', novela);
    expect(fogos(await aberta(novela))).toEqual([['HOJE', 2], ['AMANHÃ', 2], ['DOMINGO', 1]]);
    expect(metaDe(db, 'rotNovela').complexidade).toEqual({ HOJE: 2, [chaveDeArte('AMANHÃ')]: 2 });
    expect(fogosDa(db, novela)).toEqual({});
    // daí em diante, o fogo muda no Roteiro
    await pedir('fogo', { producao: novela, arte: 'DOMINGO' });
    expect(metaDe(db, 'rotNovela').complexidade).toEqual({ HOJE: 2, [chaveDeArte('AMANHÃ')]: 2, DOMINGO: 2 });
    expect(fogosDa(db, novela)).toEqual({});
  });

});

describe('o uso de IA das artes, pelo caminho do fogo (#548)', () => {
  const roteiro = (db: Banco, id: string, meta: Record<string, unknown>) => {
    const agora = new Date().toISOString();
    db.prepare('INSERT INTO roteiros (id, dono_email, dono_nome, meta, doc, criado_em, atualizado_em) VALUES (?, ?, ?, ?, ?, ?, ?)').run(id, 'ana@empresa.com', 'Ana', JSON.stringify(meta), '{}', agora, agora);
  };
  const metaDe = (db: Banco, id: string) => JSON.parse((db.prepare('SELECT meta FROM roteiros WHERE id = ?').get(id) as { meta: string }).meta);
  const iasDa = (db: Banco, id: string) => JSON.parse((db.prepare('SELECT ia_das_artes FROM producoes WHERE id = ?').get(id) as { ia_das_artes: string }).ia_das_artes);
  const ias = (a: Aberta) => a.artesDoCard.map((x) => [x.nome, x.ia]);

  it('sem Roteiro: começa sem IA; o clique sobe até o 4 e volta a sem IA, guardado na Produção, com o evento; o `nivel` leva direto', async () => {
    const { db, pedir, novela, aberta } = await preparado();
    expect(ias(await aberta(novela))).toEqual([['HOJE', 0], ['AMANHÃ', 0], ['DOMINGO', 0]]);
    const r = await pedir('ia', { producao: novela, arte: 'AMANHÃ' });
    expect(r.status).toBe(200);
    const corpo = await r.json();
    expect(ias(corpo.aberta)).toEqual([['HOJE', 0], ['AMANHÃ', 1], ['DOMINGO', 0]]);
    expect(corpo.aberta.eventos.at(-1)).toMatchObject({ tipo: 'ia', campo: 'AMANHÃ', antes: '0', depois: '1', origem: 'PROMeiro' });
    expect(iasDa(db, novela)).toEqual({ [chaveDeArte('AMANHÃ')]: 1 });
    for (const n of [2, 3, 4]) {
      await pedir('ia', { producao: novela, arte: 'AMANHÃ' });
      expect(ias(await aberta(novela))[1]).toEqual(['AMANHÃ', n]);
    }
    await pedir('ia', { producao: novela, arte: 'AMANHÃ' });
    // a sem IA não é guardada
    expect(iasDa(db, novela)).toEqual({});
    expect((await (await pedir('ia', { producao: novela, arte: 'HOJE', nivel: 4 })).json()).aberta.artesDoCard[0].ia).toBe(4);
    expect(iasDa(db, novela)).toEqual({ HOJE: 4 });
    expect((await pedir('ia', { producao: novela, arte: 'HOJE', nivel: 5 })).status).toBe(400);
    // o fogo não mudou
    expect((await aberta(novela)).artesDoCard.map((x) => x.fogo)).toEqual([1, 1, 1]);
  });

  it('com Roteiro: fica na meta dele; o da Produção passa para o Roteiro ligado depois, sem pisar no que ele já marcou', async () => {
    const { db, pedir, novela, aberta } = await preparado();
    await pedir('ia', { producao: novela, arte: 'HOJE', nivel: 2 });
    await pedir('ia', { producao: novela, arte: 'AMANHÃ', nivel: 4 });
    roteiro(db, 'rotNovela', { claquete: 'Novela Sinfonia 20/12 SP', usoDeIa: { [chaveDeArte('AMANHÃ')]: 1 } });
    db.prepare('UPDATE producoes SET roteiro_id = ? WHERE id = ?').run('rotNovela', novela);
    expect(ias(await aberta(novela))).toEqual([['HOJE', 2], ['AMANHÃ', 1], ['DOMINGO', 0]]);
    expect(metaDe(db, 'rotNovela').usoDeIa).toEqual({ HOJE: 2, [chaveDeArte('AMANHÃ')]: 1 });
    expect(iasDa(db, novela)).toEqual({});
    await pedir('ia', { producao: novela, arte: 'DOMINGO' });
    expect(metaDe(db, 'rotNovela').usoDeIa).toEqual({ HOJE: 2, [chaveDeArte('AMANHÃ')]: 1, DOMINGO: 1 });
    // o fogo do Roteiro não é tocado
    expect(metaDe(db, 'rotNovela').complexidade).toBeUndefined();
  });

  it('com as permissões do fogo: quem não é do card, não; a designer do card, sim; a Entregue muda como as outras', async () => {
    const r = await preparado();
    darPapel(r.db, 'ana@empresa.com', 'redator');
    darPapel(r.db, 'caio@empresa.com', 'redator');
    const caio = (caminho: string, init: RequestInit = {}) => r.ana(caminho, { ...init, headers: { ...init.headers, 'cf-access-authenticated-user-email': 'caio@empresa.com' } });
    expect((await r.pedir('ia', { producao: r.novela, arte: 'HOJE' }, caio)).status).toBe(403);
    expect((await r.pedir('ia', { producao: r.novela, arte: 'HOJE' })).status).toBe(200);
    r.db.prepare("UPDATE producoes SET etapa = 'entregue' WHERE id = ?").run(r.novela);
    const entregue = await r.pedir('ia', { producao: r.novela, arte: 'HOJE' });
    expect(entregue.status).toBe(200);
    expect((await r.pedir('ia', { producao: r.novela, arte: 'HOJE' }, caio)).status).toBe(403);
  });
});

describe('#395: o designer do card mexe em tudo o que é do card, mesmo sem a permissão de atribuir arte', () => {
  // a Ana é a designer do card da Novela; com o papel de redator, não tem a permissão de atribuir arte. O Caio é
  // designer, mas não é do card: com o mesmo papel, é recusado em tudo
  const semPermissao = async () => {
    const r = await preparado();
    darPapel(r.db, 'ana@empresa.com', 'redator');
    darPapel(r.db, 'caio@empresa.com', 'redator');
    const caio = (caminho: string, init: RequestInit = {}) => r.ana(caminho, { ...init, headers: { ...init.headers, 'cf-access-authenticated-user-email': 'caio@empresa.com' } });
    return { ...r, caio };
  };
  const status = async (r: Response) => [r.status, r.status === 200 ? '' : await r.text()];

  it('as artes e as alterações: incluir, apagar, devolver, o fogo, a nota e o "qual arte é esta?"', async () => {
    const { pedir, novela, aberta, ana, caio, db } = await semPermissao();
    // quem não é do card, não
    for (const [o, corpo] of [
      ['arte', { producao: novela, arte: 'VINHETA', acao: 'incluir' }],
      ['arte', { producao: novela, arte: 'DOMINGO', acao: 'apagar' }],
      ['fogo', { producao: novela, arte: 'AMANHÃ', nivel: 3 }],
      ['arte', { producao: novela, arte: 'dia 13', acao: 'incluir', alteracao: true }],
    ] as const)
      expect((await pedir(o, corpo, caio)).status, `${o} ${JSON.stringify(corpo)}`).toBe(403);
    // a designer do card, sim
    expect(await status(await pedir('arte', { producao: novela, arte: 'VINHETA', acao: 'incluir' }))).toEqual([200, '']);
    expect(await status(await pedir('arte', { producao: novela, arte: 'DOMINGO', acao: 'apagar' }))).toEqual([200, '']);
    expect(await status(await pedir('arte', { producao: novela, arte: 'DOMINGO', acao: 'voltar' }))).toEqual([200, '']);
    expect(await status(await pedir('fogo', { producao: novela, arte: 'AMANHÃ', nivel: 3 }))).toEqual([200, '']);
    expect(await status(await pedir('arte', { producao: novela, arte: 'dia 13', acao: 'incluir', alteracao: true }))).toEqual([200, '']);
    expect(await status(await pedir('arte', { producao: novela, arte: 'ALTERAÇÃO: DIA 13', acao: 'apagar' }))).toEqual([200, '']);
    expect(await status(await pedir('arte', { producao: novela, arte: 'ALTERAÇÃO: DIA 13', acao: 'voltar' }))).toEqual([200, '']);
    const nota = (quem: typeof ana) => quem('/api/producoes/nota', { method: 'POST', body: JSON.stringify({ producao: novela, arte: 'ALTERAÇÃO: DIA 13', texto: 'Só a data.' }) });
    expect((await nota(caio)).status).toBe(403);
    expect(await status(await nota(ana))).toEqual([200, '']);
    const a = await aberta(novela);
    expect(a.artesDoCard.map((x) => x.nome)).toEqual(['HOJE', 'AMANHÃ', 'DOMINGO', 'VINHETA', 'ALTERAÇÃO: dia 13']);
    expect(a.artesDoCard.find((x) => x.nome === 'AMANHÃ')?.fogo).toBe(3);
    // "qual arte é esta?" (#347): a dúvida de uma arte do texto entre duas do card
    db.prepare('UPDATE producoes SET artes_em_duvida = ? WHERE id = ?').run(JSON.stringify([{ texto: 'AMANHÃ CEDO', antes: 'AMANHÃ ANTES', opcoes: ['AMANHÃ', 'DOMINGO'], quem: null, quando: new Date().toISOString() }]), novela);
    const apontar = (quem: typeof ana) => quem('/api/producoes/arte-em-duvida', { method: 'POST', body: JSON.stringify({ producao: novela, texto: 'AMANHÃ CEDO', arte: 'AMANHÃ' }) });
    expect((await apontar(caio)).status).toBe(403);
    expect(await status(await apontar(ana))).toEqual([200, '']);
    expect((await aberta(novela)).artesDoCard.map((x) => x.nome)).toContain('AMANHÃ CEDO');
  });

  it('#418: o "manter" da arte que saiu do texto não existe mais', async () => {
    const { novela, ana } = await semPermissao();
    const manter = await ana('/api/producoes/fora-do-texto', { method: 'POST', body: JSON.stringify({ producao: novela, arte: 'DOMINGO' }) });
    expect(manter.status).toBe(404);
  });

  it('a atração, a etapa (entregar e o desfazer), as etiquetas, os caminhos, a descrição e os anexos', async () => {
    const { pedir, novela, ana, caio, aberta } = await semPermissao();
    const em = (o: string, corpo: Record<string, unknown>, quem = ana) => quem(`/api/producoes/${o}`, { method: 'POST', body: JSON.stringify({ producao: novela, ...corpo }) });
    const anexar = (quem: typeof ana) => quem(`/api/producoes/anexo?producao=${encodeURIComponent(novela)}`, { method: 'POST', body: new Uint8Array(Buffer.from('%PDF-1.4 de mentira')), headers: { 'content-type': 'application/octet-stream', 'x-arquivo': encodeURIComponent('briefing.pdf') } });
    const acoes: [string, () => Promise<Response>, () => Promise<Response>][] = [
      ['atração', () => pedir('atracao', { producao: novela, atracao: 'Novela das Nove' }, caio), () => pedir('atracao', { producao: novela, atracao: 'Novela das Nove' })],
      ['etiqueta', () => em('etiqueta', { etiqueta: 'AGUARDANDO MATERIAL', poe: true }, caio), () => em('etiqueta', { etiqueta: 'AGUARDANDO MATERIAL', poe: true })],
      ['caminhos', () => em('caminhos', { qual: 'saida', valor: '\\\\arte-srv\\PROMO\\OUTPUT\\NOVELA' }, caio), () => em('caminhos', { qual: 'saida', valor: '\\\\arte-srv\\PROMO\\OUTPUT\\NOVELA' })],
      ['descrição', () => em('descricao', { descricao: 'Usar o logo novo.' }, caio), () => em('descricao', { descricao: 'Usar o logo novo.' })],
      ['anexo', () => anexar(caio), () => anexar(ana)],
      ['entregar', () => em('etapa', { etapa: 'entregue' }, caio), () => em('etapa', { etapa: 'entregue' })],
      ['desfazer a entrega', () => em('desfazer', {}, caio), () => em('desfazer', {})],
    ];
    for (const [nome, deFora, doCard] of acoes) {
      expect((await deFora()).status, `${nome}: quem não é do card`).toBe(403);
      expect(await status(await doCard()), `${nome}: a designer do card`).toEqual([200, '']);
    }
    // o anexo: tirar e voltar
    const anexo = ((await aberta(novela)) as unknown as { anexos: { id: string }[] }).anexos[0].id;
    expect((await em('anexo/tirar', { anexo }, caio)).status).toBe(403);
    expect(await status(await em('anexo/tirar', { anexo }))).toEqual([200, '']);
    expect(await status(await em('anexo/voltar', { anexo }))).toEqual([200, '']);
  });

  it('o que não é só do card continua pedindo a permissão: os designers, o prazo, a prioridade e apagar o card', async () => {
    const { pedir, novela, ana } = await semPermissao();
    expect((await pedir('designer', { producao: novela, designer: 'Caio Prates', entra: true })).status).toBe(403);
    expect((await pedir('designer', { producao: novela, designer: 'Ana Souza', entra: false })).status).toBe(403);
    expect((await pedir('prazo', { producao: novela, prazo: new Date(Date.now() + DIA).toISOString() })).status).toBe(403);
    expect((await ana('/api/prioridade', { method: 'POST', body: JSON.stringify({ producoes: [novela], com: true }) })).status).toBe(403);
    expect((await pedir('apagar', { producao: novela })).status).toBe(403);
  });
});
