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
import { darPapel } from './fixtures/papeis';

/* #239: o card de filme em produção no Trello aparece nas Produções. Os cards de filme não entram na produção da arte
   do Teable: o PROMeiro lê a lista dos filmes (o Trello de mentira) e grava a Produção de cada card ativo, ligado à
   tabela de filmes pela exibição (o card criado pelo PROMeiro) ou pelo nome (o legado do FilmeBOT). Tudo fictício. */

const DIA = 86_400_000;
const daqui = (n: number) => new Date(Date.now() + n * DIA).toISOString();
const ddmm = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
// o id do Trello começa pelos segundos de quando o card foi criado
const idDoCard = (n: number) => Math.floor((Date.now() - 3 * DIA) / 1000).toString(16).padStart(8, '0') + String(n).padStart(16, '0');
const registro = (id: string, fields: Record<string, unknown>) => ({ id, fields });
const NOMES = { ARTE_producao: 'arte_producao_pg', exibicoes: 'exibicoes_pg', filmes: 'filmes_pg', designers: 'designers_pg' };
const ENV = {
  CADASTRO_ADMINS: 'chefe@empresa.com',
  ...TEABLE_FALSO,
  TEABLE_PG_URL: 'postgres://falso',
  TEABLE_PG_ESQUEMA: 'bseFalso',
  TRELLO_KEY: 'chave-falsa',
  TRELLO_TOKEN: 'token-falso-do-trello',
  TRELLO_LISTA_FILMES: 'listaFilmes',
  TRELLO_CAMPO_PRACA: 'campoPraca',
  TRELLO_PRACAS: 'SP=opcaoSP,RJ=opcaoRJ',
  TRELLO_LISTA_SP: 'entradaSP',
  TRELLO_SAIDA_SP: 'saidaSP',
};

type CardFalso = { id: string; name: string; idList: string; closed: boolean; due: string | null; dueComplete: boolean; labels: { name: string }[]; members: { id: string; fullName: string }[]; checklists: { name: string; checkItems: { id: string; name: string; state: string }[] }[]; customFieldItems: { idCustomField: string; idValue: string }[] };
const ARTES = ['TÍTULO', 'CARTÃO', 'HOJE', 'AMANHÃ', 'DOMINGO'];
const cardDe = (n: number, name: string, o: Partial<CardFalso> = {}): CardFalso => ({
  id: idDoCard(n),
  name,
  idList: 'listaFilmes',
  closed: false,
  due: daqui(6),
  dueComplete: false,
  labels: [{ name: 'FILME' }],
  members: [],
  checklists: [{ name: 'ARTES', checkItems: ARTES.map((a, i) => ({ id: `item${n}-${i}`, name: a, state: 'incomplete' })) }],
  customFieldItems: [{ idCustomField: 'campoPraca', idValue: 'opcaoSP' }],
  ...o,
});

const EXIBE = daqui(6);
const ESPACIAL = `CINEMA ESPECIAL ${ddmm(EXIBE)} - FILME ESPACIAL (2022) INÉDITO`;
const MAGO = `CINEMA ESPECIAL ${ddmm(daqui(10))} - DOUTOR MAGO NO MULTIVERSO (2022) INÉDITO`;

function cenario() {
  const cards = [
    // criado pelo PROMeiro: a exibição tem o card_ID; com designer e PRODUZINDO
    cardDe(1, ESPACIAL, { members: [{ id: 'membroAna', fullName: 'Ana S.' }], labels: [{ name: 'FILME' }, { name: 'PRODUZINDO' }] }),
    // legado do FilmeBOT: a exibição sem o card_ID, casada pelo nome; sem designer
    cardDe(2, MAGO),
    // o separador de sessão, o IGNORAR e o card sem filme não entram
    cardDe(3, 'CINEMA ESPECIAL', { checklists: [] }),
    cardDe(4, `SUPERCINE ${ddmm(daqui(7))} - FILME QUALQUER`, { labels: [{ name: 'IGNORAR' }] }),
    cardDe(5, `AVISO ${ddmm(daqui(7))} - SEM FILME NENHUM`),
    // o card de filme que a produção da arte já tem (a linha do Teable): não duplica
    cardDe(6, `CORUJÃO ${ddmm(daqui(8))} - FILME DA MADRUGADA (1999)`, { members: [{ id: 'membroAna', fullName: 'Ana S.' }] }),
  ];
  const registros = {
    ARTE_producao: [registro('recLinhaCorujao', { card_ID: idDoCard(6), claquete: cards[5].name, status: '["PRODUZINDO"]', designers: '["Ana Souza"]', data_entrada: daqui(-2) })],
    exibicoes: [
      registro('recExib1', { card_ID: idDoCard(1), exibicao: ESPACIAL, sessao: [{ id: 'recSessao', title: 'Cinema Especial' }], data_de_exibicao: EXIBE, filme: [{ id: 'recFilmeEspacial', title: 'Filme Espacial (2022)' }] }),
      registro('recExib2', { card_ID: '', exibicao: '', sessao: [{ id: 'recSessao', title: 'Cinema Especial' }], data_de_exibicao: daqui(10), filme: [{ id: 'recFilmeMago', title: 'Doutor Mago no Multiverso (2022)' }] }),
      registro('recExib6', { card_ID: idDoCard(6), exibicao: cards[5].name, sessao: 'Corujão', data_de_exibicao: daqui(8), filme: [{ id: 'recFilmeMadrugada', title: 'Filme da Madrugada (1999)' }] }),
    ],
    filmes: [registro('recFilmeEspacial', { titulo: 'Filme Espacial', ano_de_producao: 2022 }), registro('recFilmeMago', { titulo: 'Doutor Mago no Multiverso', ano_de_producao: 2022 })],
    designers: [registro('recDesignerAna', { designer: 'Ana Souza', email: 'ana@empresa.com', designer_ID: 'membroAna', status: 'ativo' }), registro('recDesignerCaio', { designer: 'Caio Prates', email: 'caio@empresa.com', designer_ID: 'membroCaio', status: 'ativo' })],
  };
  return { cards, registros };
}

type Pedido = { metodo: string; caminho: string; consulta: Record<string, string> };
function trelloFalso(cards: CardFalso[]) {
  const pedidos: Pedido[] = [];
  const doId = (id: string) => cards.find((c) => c.id === id);
  const buscar = async (endereco: string, init: RequestInit = {}) => {
    const url = new URL(endereco);
    const consulta = Object.fromEntries([...url.searchParams].filter(([k]) => k !== 'key' && k !== 'token'));
    const p = { metodo: init.method ?? 'GET', caminho: url.pathname.replace(/^\/1/, ''), consulta };
    pedidos.push(p);
    const daLista = /^\/lists\/([^/]+)\/cards$/.exec(p.caminho);
    if (p.metodo === 'GET' && daLista) return Response.json(structuredClone(cards.filter((c) => c.idList === daLista[1] && !c.closed)));
    if (p.metodo === 'GET' && p.caminho === '/batch')
      return Response.json(consulta.urls.split(',').map((u) => {
        const c = doId(/\/cards\/([0-9a-f]{24})/.exec(u)?.[1] ?? '');
        return c ? { 200: structuredClone(c) } : { 404: 'not found' };
      }));
    const membro = /^\/cards\/([^/]+)\/idMembers(?:\/([^/]+))?$/.exec(p.caminho);
    if (membro && p.metodo === 'POST') doId(membro[1])!.members.push({ id: consulta.value, fullName: consulta.value });
    if (membro && p.metodo === 'DELETE') doId(membro[1])!.members = doId(membro[1])!.members.filter((m) => m.id !== membro[2]);
    const mover = /^\/cards\/([^/]+)$/.exec(p.caminho);
    if (mover && p.metodo === 'PUT' && consulta.idList) doId(mover[1])!.idList = consulta.idList;
    if (mover && p.metodo === 'PUT' && 'due' in consulta) doId(mover[1])!.due = consulta.due || null;
    if (p.metodo === 'GET' && /\/checklists$/.test(p.caminho)) return Response.json(doId(p.caminho.split('/')[2])?.checklists ?? []);
    return Response.json({});
  };
  return { pedidos, buscar };
}

let parar: (() => Promise<void>) | null = null;
afterEach(async () => {
  await parar?.();
  parar = null;
});

type CardNaTela = { id: string; claquete: string; praca: string; etapa: string; designers: string[]; filme?: boolean; poster?: string; prazo: string | null; artes: { aProduzir: number | null; entregues: number }; semCard: boolean };

async function preparado(c = cenario()) {
  const t = trelloFalso(c.cards);
  const db = abrirBanco(':memory:');
  const teable = teableFalso(NOMES, { registros: c.registros });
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
  await app.cardsDeFilmeProntos;
  const base = `http://localhost:${(servidor.address() as { port: number }).port}`;
  const como = (email: string) => (caminho: string, init: RequestInit = {}) => fetch(base + caminho, { ...init, headers: { 'cf-access-authenticated-user-email': email, 'content-type': 'application/json', ...init.headers } });
  const ana = como('ana@empresa.com');
  const caio = como('caio@empresa.com');
  const naTela = async () => ((await (await ana('/api/producoes/por-praca')).json()) as { blocos: { colunas: Record<string, CardNaTela[]> }[] }).blocos.flatMap((b) => Object.values(b.colunas).flat());
  const doCard = async (inicio: string) => (await naTela()).filter((x) => x.claquete.startsWith(inicio));
  return { app, db, cards: c.cards, trello: t, ana, caio, naTela, doCard };
}

describe('os cards de filme nas Produções (#239)', () => {
  it('o card de filme com designer em produção aparece como Produção da praça, com as artes, o filme e o pôster, sem prazo (o due não é prazo)', async () => {
    const { doCard, ana } = await preparado();
    const espacial = (await doCard('CINEMA ESPECIAL')).find((x) => x.claquete === ESPACIAL);
    expect(espacial).toMatchObject({ claquete: ESPACIAL, praca: 'SP', etapa: 'produzindo', designers: ['Ana Souza'], filme: true, poster: '/api/filmes/poster/recFilmeEspacial', prazo: null, artes: { aProduzir: 5, entregues: 0 }, semCard: false, daPrevia: true });
    // #282: o card da prévia fica no bloco dos Filmes, com designer, em Produzindo (não na praça do campo)
    const tela = (await (await ana('/api/producoes/por-praca')).json()) as { blocos: { praca: string; colunas: Record<string, { claquete: string }[]> }[] };
    expect(tela.blocos.find((b) => b.praca === 'FILMES')!.colunas.produzindo.map((c) => c.claquete)).toContain(ESPACIAL);
    expect(tela.blocos.find((b) => b.praca === 'SP')!.colunas.produzindo.map((c) => c.claquete)).not.toContain(ESPACIAL);
  });

  it('o card legado do FilmeBOT (a exibição sem o card) casa pelo nome e, sem designer, fica na Entrada (o bloco dos filmes sem designer)', async () => {
    const { doCard } = await preparado();
    const [mago] = await doCard(MAGO.slice(0, 30));
    expect(mago).toMatchObject({ etapa: 'entrada', designers: [], filme: true, poster: '/api/filmes/poster/recFilmeMago' });
  });

  it('o separador, o IGNORAR e o card sem filme não entram; o card que a produção da arte já tem não duplica', async () => {
    const { naTela, doCard } = await preparado();
    const claquetes = (await naTela()).map((x) => x.claquete);
    expect(claquetes.filter((x) => x === 'CINEMA ESPECIAL' || x.startsWith('SUPERCINE') || x.startsWith('AVISO'))).toEqual([]);
    expect(await doCard('CORUJÃO')).toHaveLength(1);
    expect(claquetes.filter((x) => x.startsWith('CINEMA ESPECIAL'))).toHaveLength(2);
  });

  it('ler de novo não duplica; o que mudou no Trello (o membro, a arte marcada) vira evento e muda a Produção; o due não vira prazo', async () => {
    const { app, cards, doCard, ana } = await preparado();
    const mago = cards[1];
    mago.members.push({ id: 'membroCaio', fullName: 'Caio P.' });
    mago.checklists[0].checkItems[0].state = 'complete';
    mago.due = daqui(9);
    const r = await app.lerOsCardsDeFilme();
    expect(r).toMatchObject({ novas: 0 });
    const lidos = await doCard(MAGO.slice(0, 30));
    expect(lidos).toHaveLength(1);
    expect(lidos[0]).toMatchObject({ etapa: 'produzindo', designers: ['Caio Prates'], artes: { entregues: 1 }, prazo: null });
    const aberta = (await (await ana(`/api/producoes/aberta?producao=${lidos[0].id}`)).json()) as { eventos: { tipo: string; depois: string | null }[] };
    expect(aberta.eventos.map((e) => e.tipo)).toEqual(expect.arrayContaining(['criada', 'etapa', 'designer-entrou', 'arte-marcada']));
    expect(aberta.eventos.map((e) => e.tipo)).not.toContain('campo');
    expect(await app.lerOsCardsDeFilme()).toMatchObject({ novas: 0, anotados: 0 });
  });

  it('pegar no PROMeiro põe o membro no card (espelha no Trello); entregar move o card para a saída, e a próxima leitura não desfaz', async () => {
    const { app, cards, caio, doCard, trello } = await preparado();
    const [mago] = await doCard(MAGO.slice(0, 30));
    const pegar = await caio('/api/producoes/etapa', { method: 'POST', body: JSON.stringify({ producao: mago.id, etapa: 'produzindo' }) });
    expect(pegar.status).toBe(200);
    expect(trello.pedidos.some((p) => p.metodo === 'POST' && p.caminho === `/cards/${cards[1].id}/idMembers` && p.consulta.value === 'membroCaio')).toBe(true);
    await app.lerOsCardsDeFilme();
    expect((await doCard(MAGO.slice(0, 30)))[0]).toMatchObject({ etapa: 'produzindo', designers: ['Caio Prates'] });
    const entregar = await caio('/api/producoes/etapa', { method: 'POST', body: JSON.stringify({ producao: mago.id, etapa: 'entregue', assimMesmo: true }) });
    expect(entregar.status).toBe(200);
    expect(cards[1].idList).toBe('saidaSP');
    // fora da lista dos filmes, o card é lido pelo id e continua Entregue
    await app.lerOsCardsDeFilme();
    expect((await doCard(MAGO.slice(0, 30)))[0]).toMatchObject({ etapa: 'entregue' });
  });

  it('o card entregue no Trello (o concluído) e o arquivado mudam a Produção', async () => {
    const { app, cards, doCard } = await preparado();
    cards[0].dueComplete = true;
    cards[1].closed = true;
    await app.lerOsCardsDeFilme();
    expect((await doCard(ESPACIAL))[0]).toMatchObject({ etapa: 'entregue' });
    expect(await doCard(MAGO.slice(0, 30))).toEqual([]);
  });

  it('o prazo definido no card aberto vai ao due do card, e a próxima leitura não o muda', async () => {
    const { app, db, cards, ana, doCard, trello } = await preparado();
    darPapel(db, 'ana@empresa.com', 'produtor');
    const [mago] = await doCard(MAGO.slice(0, 30));
    const prazo = '2026-12-04T18:00:00.000Z';
    const r = await ana('/api/producoes/prazo', { method: 'POST', body: JSON.stringify({ producao: mago.id, prazo }) });
    expect(r.status).toBe(200);
    expect(trello.pedidos.some((p) => p.metodo === 'PUT' && p.caminho === `/cards/${cards[1].id}` && p.consulta.due === prazo)).toBe(true);
    // o due mudado depois no Trello não vira prazo
    cards[1].due = daqui(20);
    expect(await app.lerOsCardsDeFilme()).toMatchObject({ anotados: 0 });
    expect((await doCard(MAGO.slice(0, 30)))[0].prazo).toBe(prazo);
  });
});
