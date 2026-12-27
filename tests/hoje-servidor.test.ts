// @vitest-environment node
import { createServer } from 'node:http';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
// @ts-expect-error módulo JS sem tipos
import { abrirBanco, criarApp } from '../servidor/app.mjs';
// @ts-expect-error módulo JS sem tipos
import { TEABLE_FALSO, teableFalso } from './fixtures/teable-falso.mjs';
// @ts-expect-error módulo JS sem tipos
import { criarTrello } from '../servidor/trello.mjs';
// @ts-expect-error módulo JS sem tipos
import { criarCadastros } from '../servidor/cadastros.mjs';
import { darPapel } from './fixtures/papeis';
import { porProducoes } from './fixtures/producoes-falsas';

/* A leitura do Hoje (#269): GET /api/inicio dá os blocos do Designer, os Meus cards (com as artes do checklist e o que o
   card precisa para o caminho da saída) e o que Chegou (a Entrada sem designer, com quando entrou). Só o que o PROMeiro
   guarda: nada vai ao Trello. Trello e Teable de mentira; claquetes, atrações e pessoas inventadas. */

const DIA = 86_400_000;
const ha = (n: number) => new Date(Date.now() - n * DIA).toISOString();
const card = (n: number) => `c0ffee${String(n).padStart(18, '0')}`;
const registro = (id: string, fields: Record<string, unknown>) => ({ id, fields });
const NOMES = { ARTE_producao: 'arte_producao_pg', exibicoes: 'exibicoes_pg', designers: 'designers_pg', atracoes: 'atracoes_pg' };
const ENV = { CADASTRO_ADMINS: 'chefe@empresa.com', ...TEABLE_FALSO, TEABLE_PG_URL: 'postgres://falso', TEABLE_PG_ESQUEMA: 'bseFalso', TRELLO_KEY: 'chave-falsa', TRELLO_TOKEN: 'token-falso-do-trello', TRELLO_LISTA_SP: 'entradaSP', TRELLO_SAIDA_SP: 'saidaSP', TRELLO_LISTA_RJ: 'entradaRJ', TRELLO_SAIDA_RJ: 'saidaRJ', TRELLO_QUADRO: 'quadroFalso' };
const SAIDA = '\\\\arte-srv\\PROMO\\OUTPUT\\NOVELA DAS NOVE';

let parar: (() => Promise<void>) | null = null;
afterEach(async () => {
  vi.useRealTimers();
  await parar?.();
  parar = null;
});

type Card = { id: string; claquete: string; etapa: string; designers: string[] };
type Inicio = {
  voce: { designer: string | null };
  mudou: string[];
  meus: Card[];
  chegou: Card[];
  extras: Record<string, { artesDoCard?: { nome: string; feita: boolean }[]; pastas?: { saida: string } | null; categoria?: string; ajusteDosCaminhos?: unknown; entradaEm?: string | null }>;
  raizes: { saida: string; projeto: string };
};

async function preparado() {
  const pedidosAoTrello: string[] = [];
  const db = abrirBanco(':memory:');
  const teable = teableFalso(NOMES, {
    registros: {
      ARTE_producao: [
        registro('recMeu', { card_ID: card(1), claquete: 'Novela Sinfonia 20/12 SP', status: '["PRODUZINDO"]', designers: '["Ana Souza"]', artes: 'HOJE | AMANHÃ', data_entrada: ha(2), __last_modified_time: ha(2) }),
        registro('recChegou', { card_ID: card(2), claquete: 'Show da Noite 21/12 SP', artes: 'VINHETA', data_entrada: ha(1), __last_modified_time: ha(1) }),
        registro('recOutro', { card_ID: card(3), claquete: 'Jogo Final 22/12 SP', status: '["PRODUZINDO"]', designers: '["Dora Lima"]', artes: 'HOJE', data_entrada: ha(1), __last_modified_time: ha(1) }),
      ],
      exibicoes: [],
      designers: [registro('recDesignerAna', { designer: 'Ana Souza', email: 'ana@empresa.com', designer_ID: 'membroAna', status: 'ativo' }), registro('recDesignerDora', { designer: 'Dora Lima', email: 'dora@empresa.com', designer_ID: 'membroDora', status: 'ativo' })],
      atracoes: [registro('recAtrNovela', { atracao: 'Novela Sinfonia', categoria: 'Novelas', output_win: SAIDA })],
    },
  });
  const buscar = async (endereco: string, init: RequestInit = {}) => {
    pedidosAoTrello.push(`${init.method ?? 'GET'} ${new URL(endereco).pathname}`);
    return Response.json([]);
  };
  const app = criarApp({ db, env: ENV, buscarNoTeable: teable, abrirPg: teable.abrirPg, cadastros: (env: Record<string, string>) => criarCadastros(env, { buscar: teable }), trello: (env: unknown, deps: Record<string, unknown>) => criarTrello(env, { ...deps, buscar }) });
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
  return { db, como, ana, dora: como('dora@empresa.com'), chefe: como('chefe@empresa.com'), pedidosAoTrello };
}

describe('a leitura do Hoje (#269)', () => {
  it('a designer recebe os Meus cards com as artes e as pastas, e o que Chegou com quando entrou; nada vai ao Trello', async () => {
    const { db, ana, pedidosAoTrello } = await preparado();
    darPapel(db, 'ana@empresa.com', 'designer');
    const antes = pedidosAoTrello.length;
    const r = await ana('/api/inicio');
    expect(r.status).toBe(200);
    const h = (await r.json()) as Inicio;
    expect(h.voce.designer).toBe('Ana Souza');
    expect(h.meus.map((c) => c.claquete)).toEqual(['Novela Sinfonia 20/12 SP']);
    expect(h.chegou.map((c) => c.claquete)).toEqual(['Show da Noite 21/12 SP']);
    const meu = h.extras[h.meus[0].id];
    expect(meu.artesDoCard?.map((a) => [a.nome, a.feita])).toEqual([['HOJE', false], ['AMANHÃ', false]]);
    expect(meu.pastas?.saida).toBe(SAIDA);
    expect(meu.categoria).toBe('Novelas');
    expect(meu.ajusteDosCaminhos).toBeNull();
    expect(typeof h.extras[h.chegou[0].id].entradaEm).toBe('string');
    expect(h.raizes).toHaveProperty('saida');
    expect(pedidosAoTrello.slice(antes)).toEqual([]);
  });

  it('marcar a arte pelo Hoje volta na leitura seguinte', async () => {
    const { db, ana } = await preparado();
    darPapel(db, 'ana@empresa.com', 'designer');
    const h = (await (await ana('/api/inicio')).json()) as Inicio;
    expect((await ana('/api/producoes/arte', { method: 'POST', body: JSON.stringify({ producao: h.meus[0].id, arte: 'HOJE', acao: 'marcar' }) })).status).toBe(200);
    const depois = (await (await ana('/api/inicio')).json()) as Inicio;
    expect(depois.extras[h.meus[0].id].artesDoCard?.map((a) => [a.nome, a.feita])).toEqual([['HOJE', true], ['AMANHÃ', false]]);
  });

  it('quem não atribui arte não recebe os cards do Designer; quem não vê, é recusado', async () => {
    const { db, ana } = await preparado();
    darPapel(db, 'ana@empresa.com', 'redator');
    const h = (await (await ana('/api/inicio')).json()) as Inicio;
    expect([h.meus, h.chegou]).toEqual([[], []]);
    darPapel(db, 'ana@empresa.com', 'convidado');
    expect((await ana('/api/inicio')).status).toBe(403);
  });
});

/* Os blocos do Produtor do design (#274): o Panorama (os números da equipe inteira e as atrasadas, o card seu marcado
   para a linha curta), A equipe hoje pela escala da arte (o turno, a folga e a carga) e os designers para o Atribuir.
   Só para quem atribui arte e cuida da escala da arte; nada vai ao Trello. */
type Panorama = { numeros: Record<string, number>; atrasadas: { card: Card; curta: string | null }[] };
type DaEquipe = { nome: string; voce: boolean; hoje: { trabalha: boolean; turno?: string; motivo?: string }; carga: { andamento: number; atrasadas: number } };

describe('os blocos do Produtor do design no Hoje (#274)', () => {
  const hojeSP = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
  const diaDaSemana = (iso: string) => new Date(`${iso}T12:00:00Z`).getUTCDay();

  it('o Panorama conta a equipe inteira e marca o card seu; a equipe vem pela escala da arte, com a folga e a carga', async () => {
    const { db, ana, pedidosAoTrello } = await preparado();
    darPapel(db, 'ana@empresa.com', 'produtor');
    darPapel(db, 'dora@empresa.com', 'designer');
    // o card da Ana e o da Dora atrasados (o prazo de ontem)
    const ontem = new Date(Date.now() - DIA).toISOString();
    db.prepare('UPDATE producoes SET prazo_em = ? WHERE claquete IN (?, ?)').run(ontem, 'Novela Sinfonia 20/12 SP', 'Jogo Final 22/12 SP');
    // a Ana trabalha hoje pelo padrão; a Dora está de folga hoje
    const hoje = hojeSP();
    expect((await ana('/api/escala-da-arte/padrao', { method: 'PUT', body: JSON.stringify({ email: 'ana@empresa.com', turno: 'manha', dias: [diaDaSemana(hoje)] }) })).status).toBe(200);
    expect((await ana('/api/escala-da-arte/excecoes', { method: 'POST', body: JSON.stringify({ email: 'dora@empresa.com', tipo: 'folga', de: hoje }) })).status).toBe(201);
    const antes = pedidosAoTrello.length;
    const h = (await (await ana('/api/inicio')).json()) as Inicio & { panorama: Panorama; equipe: DaEquipe[]; designers: string[] };
    expect(h.panorama.numeros).toEqual({ atrasadas: 2, semDesigner: 1, produzindo: 2, entreguesHoje: 0 });
    expect(h.panorama.atrasadas.map((a) => [a.card.claquete, a.curta])).toEqual([
      ['Novela Sinfonia 20/12 SP', 'meus'],
      ['Jogo Final 22/12 SP', null],
    ]);
    // a Dora, de folga com o card atrasado, vem primeiro
    expect(h.equipe.map((p) => [p.nome, p.voce, p.hoje.trabalha, p.hoje.motivo ?? p.hoje.turno, p.carga.andamento, p.carga.atrasadas])).toEqual([
      ['Dora Lima', false, false, 'folga', 1, 1],
      // #394: a Ana é Produtora do design, que não bate ponto: trabalha o dia, sem turno
      ['Ana Souza', true, true, 'trabalha', 1, 1],
    ]);
    expect(h.designers).toEqual(['Ana Souza', 'Dora Lima']);
    // o Sem designer é o que chegou (a Entrada sem designer)
    expect(h.chegou.map((c) => c.claquete)).toEqual(['Show da Noite 21/12 SP']);
    expect(pedidosAoTrello.slice(antes)).toEqual([]);
  });

  // #624 (A-F1): o Panorama, A equipe hoje e o Sem designer vêm pela permissão, não pelo nome de designer
  it('a Produtora do design sem linha na tabela de designers recebe o Panorama, a equipe e o Sem designer', async () => {
    const { db, como } = await preparado();
    const vera = como('vera@empresa.com');
    await vera('/api/eu');
    darPapel(db, 'vera@empresa.com', 'produtor');
    const h = (await (await vera('/api/inicio')).json()) as Inicio & { panorama: Panorama; equipe: DaEquipe[]; designers: string[] };
    expect(h.voce.designer).toBeNull();
    expect(h.panorama.numeros).toEqual({ atrasadas: 0, semDesigner: 1, produzindo: 2, entreguesHoje: 0 });
    expect(Array.isArray(h.equipe)).toBe(true);
    expect(h.designers).toEqual(['Ana Souza', 'Dora Lima']);
    expect(h.chegou.map((c) => c.claquete)).toEqual(['Show da Noite 21/12 SP']);
    // sem o nome de designer, nada é "seu"
    expect(h.meus).toEqual([]);
  });

  it('o Administrador sem linha na tabela de designers recebe o Panorama, a equipe e o Sem designer; o card atrasado não vira linha curta', async () => {
    const { db, chefe } = await preparado();
    await chefe('/api/eu');
    db.prepare('UPDATE producoes SET prazo_em = ? WHERE claquete = ?').run(new Date(Date.now() - DIA).toISOString(), 'Novela Sinfonia 20/12 SP');
    const h = (await (await chefe('/api/inicio')).json()) as Inicio & { panorama: Panorama; equipe: DaEquipe[]; designers: string[] };
    expect(h.voce.designer).toBeNull();
    expect(h.panorama.numeros.semDesigner).toBe(1);
    expect(h.panorama.atrasadas.map((a) => [a.card.claquete, a.curta])).toEqual([['Novela Sinfonia 20/12 SP', null]]);
    expect(Array.isArray(h.equipe)).toBe(true);
    expect(h.chegou.map((c) => c.claquete)).toEqual(['Show da Noite 21/12 SP']);
  });

  // #636: a Designer sem o nome ligado vê o Chegou (o papel basta); sem cards seus e sem as coordenações
  it('o designer comum sem linha na tabela de designers recebe o Chegou pela permissão, sem cards seus e sem o Panorama', async () => {
    const { db, como } = await preparado();
    const beto = como('beto@empresa.com');
    await beto('/api/eu');
    darPapel(db, 'beto@empresa.com', 'designer');
    const h = (await (await beto('/api/inicio')).json()) as Inicio & Record<string, unknown>;
    expect(h.meus).toEqual([]);
    expect(h.chegou.map((c) => c.claquete)).toEqual(['Show da Noite 21/12 SP']);
    expect([h.panorama, h.equipe, h.designers]).toEqual([undefined, undefined, undefined]);
  });

  it('o designer sem a escala da arte não recebe o Panorama nem a equipe', async () => {
    const { db, ana } = await preparado();
    darPapel(db, 'ana@empresa.com', 'designer');
    const h = (await (await ana('/api/inicio')).json()) as Record<string, unknown>;
    expect([h.panorama, h.equipe, h.designers]).toEqual([undefined, undefined, undefined]);
  });

  it('o Atribuir pelo Hoje tira o card do Sem designer na leitura seguinte, e o desfazer (tirar) o devolve', async () => {
    const { db, ana } = await preparado();
    darPapel(db, 'ana@empresa.com', 'produtor');
    const h = (await (await ana('/api/inicio')).json()) as Inicio;
    const id = h.chegou[0].id;
    expect((await ana('/api/producoes/designer', { method: 'POST', body: JSON.stringify({ producao: id, designer: 'Dora Lima', entra: true }) })).status).toBe(200);
    const depois = (await (await ana('/api/inicio')).json()) as Inicio & { equipe: DaEquipe[] };
    expect(depois.chegou).toEqual([]);
    expect(depois.equipe.find((p) => p.nome === 'Dora Lima')?.carga.andamento).toBe(2);
    expect((await ana('/api/producoes/designer', { method: 'POST', body: JSON.stringify({ producao: id, designer: 'Dora Lima', entra: false }) })).status).toBe(200);
    expect(((await (await ana('/api/inicio')).json()) as Inicio).chegou.map((c) => c.id)).toEqual([id]);
  });
});

/* Os Avisos do Hoje (#270): GET /api/inicio/avisos dá as menções na conversa do card e as alterações pedidas nos cards
   da pessoa; POST /api/inicio/avisos { id } tira o aviso (o ×), lembrado por pessoa, e { id, voltar: true } é o
   desfazer. Nada vai ao Trello na leitura nem no ×. */
type Aviso = { id: string; tipo: string; quem: { nome: string; email: string }; quando: string; texto: string; n: number; producao: string; claquete: string };

describe('os Avisos do Hoje (#270)', () => {
  async function comAvisos() {
    const p = await preparado();
    darPapel(p.db, 'ana@empresa.com', 'designer');
    darPapel(p.db, 'dora@empresa.com', 'designer');
    const h = (await (await p.ana('/api/inicio')).json()) as Inicio;
    const id = h.meus[0].id;
    // a Dora pede uma alteração no card da Ana e a cita na conversa do card
    expect((await p.dora('/api/producoes/arte', { method: 'POST', body: JSON.stringify({ producao: id, arte: 'trocar 21h por 22h', acao: 'incluir', alteracao: true }) })).status).toBe(200);
    expect((await p.dora(`/api/producoes/${id}/conversa`, { method: 'POST', body: JSON.stringify({ texto: '@Ana o bloco 2 entra antes do intervalo?' }) })).status).toBe(201);
    return { ...p, id };
  }
  const avisos = async (f: (c: string, i?: RequestInit) => Promise<Response>) => ((await (await f('/api/inicio/avisos')).json()) as { avisos: Aviso[] }).avisos;

  it('a menção e a alteração pedida chegam como aviso, com quem, quando e o card; nada vai ao Trello', async () => {
    const { ana, id, pedidosAoTrello } = await comAvisos();
    const antes = pedidosAoTrello.length;
    const lista = await avisos(ana);
    expect(lista.map((a) => [a.tipo, a.quem.nome, a.texto, a.producao, a.claquete])).toEqual([
      ['mencao', 'Dora Lima', '@Ana o bloco 2 entra antes do intervalo?', id, 'Novela Sinfonia 20/12 SP'],
      ['alteracao', 'Dora Lima', 'trocar 21h por 22h', id, 'Novela Sinfonia 20/12 SP'],
    ]);
    expect(lista.every((a) => typeof a.quando === 'string' && a.quando.includes('T'))).toBe(true);
    expect(pedidosAoTrello.slice(antes)).toEqual([]);
  });

  it('o aviso fica mesmo depois de a conversa ser vista, e só sai no ×, lembrado por pessoa; o desfazer devolve', async () => {
    const { ana, dora, id } = await comAvisos();
    // abrir a conversa do card apaga a bolinha do topo, mas não o aviso do Hoje
    expect((await ana(`/api/producoes/${id}/conversa/visto`, { method: 'POST' })).status).toBe(200);
    const [mencao, alteracao] = await avisos(ana);
    expect(mencao.tipo).toBe('mencao');
    expect((await ana('/api/inicio/avisos', { method: 'POST', body: JSON.stringify({ id: mencao.id }) })).status).toBe(200);
    expect((await avisos(ana)).map((a) => a.id)).toEqual([alteracao.id]);
    // de outra pessoa, nada muda: a Dora não tinha esse aviso
    expect((await avisos(dora)).map((a) => a.id)).not.toContain(mencao.id);
    expect((await ana('/api/inicio/avisos', { method: 'POST', body: JSON.stringify({ id: mencao.id, voltar: true }) })).status).toBe(200);
    expect((await avisos(ana)).map((a) => a.id)).toEqual([mencao.id, alteracao.id]);
  });

  it('#572: a versão nova do roteiro que fica com o card da Ana vira aviso ("V2"), e sai no ×; a primeira, não', async () => {
    const { db, ana, dora, chefe, id } = await comAvisos();
    const doc = { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'LOC: HOJE' }] }] };
    const meta = { claquete: 'Novela Sinfonia 20/12 SP', titulo: 'Novela Sinfonia', programa: 'Novela Sinfonia', praca: 'SP', revisar: ['redator'] };
    const gravar = (m: Record<string, unknown>, revisao: number) => chefe('/api/roteiros/rot-sinfonia', { method: 'PUT', body: JSON.stringify({ roteiro: { id: 'rot-sinfonia', meta: m, doc, revisao, criadoEm: new Date().toISOString(), atualizadoEm: new Date().toISOString(), publico: true }, nArtes: 1 }) });
    expect((await gravar(meta, 1)).ok).toBe(true);
    db.prepare('UPDATE producoes SET roteiro_id = ? WHERE id = ?').run('rot-sinfonia', id);
    expect((await gravar({ ...meta, versao: 2 }, 2)).ok).toBe(true);
    const lista = await avisos(ana);
    const versao = lista.find((a) => a.tipo === 'versao');
    expect(versao).toMatchObject({ texto: 'V2', producao: id, claquete: 'Novela Sinfonia 20/12 SP' });
    expect(JSON.stringify(lista)).not.toMatch(/V1|"A"/);
    // a Dora não é designer do card: não recebe
    expect((await avisos(dora)).some((a) => a.tipo === 'versao')).toBe(false);
    expect((await ana('/api/inicio/avisos', { method: 'POST', body: JSON.stringify({ id: versao!.id }) })).status).toBe(200);
    expect((await avisos(ana)).some((a) => a.tipo === 'versao')).toBe(false);
  });

  it('quem não tem aviso recebe a lista vazia; o pedido sem id é recusado; quem não vê, é recusado', async () => {
    const { db, dora } = await comAvisos();
    expect(await avisos(dora)).toEqual([]);
    expect((await dora('/api/inicio/avisos', { method: 'POST', body: JSON.stringify({}) })).status).toBe(400);
    darPapel(db, 'dora@empresa.com', 'convidado');
    expect((await dora('/api/inicio/avisos')).status).toBe(403);
  });
});

/* A marca "mudou" (#271): POST /api/inicio/aberto { producao } guarda, por pessoa, quando ela abriu o card (o card
   aberto universal manda ao abrir e ao fechar); GET /api/inicio diz, em `mudou`, os cards dos blocos que outra pessoa
   mudou depois disso. Nada vai ao Trello. */
describe('a marca "mudou" do Hoje (#271)', () => {
  const depoisDeUmInstante = () => new Promise((ok) => setTimeout(ok, 5));
  const mudou = async (f: (c: string, i?: RequestInit) => Promise<Response>) => ((await (await f('/api/inicio')).json()) as Inicio).mudou;
  const abriu = (f: (c: string, i?: RequestInit) => Promise<Response>, producao: string) => f('/api/inicio/aberto', { method: 'POST', body: JSON.stringify({ producao }) });

  it('o card que outra pessoa mudou depois da última abertura ganha a marca, e abrir de novo a tira; nada vai ao Trello', async () => {
    const { db, ana, dora, pedidosAoTrello } = await preparado();
    darPapel(db, 'ana@empresa.com', 'designer');
    darPapel(db, 'dora@empresa.com', 'designer');
    const h = (await (await ana('/api/inicio')).json()) as Inicio;
    const id = h.meus[0].id;
    expect(h.mudou).toEqual([]);
    const antes = pedidosAoTrello.length;
    expect((await abriu(ana, id)).status).toBe(200);
    expect(pedidosAoTrello.slice(antes)).toEqual([]);
    await depoisDeUmInstante();
    expect((await dora('/api/producoes/arte', { method: 'POST', body: JSON.stringify({ producao: id, arte: 'HOJE', acao: 'marcar' }) })).status).toBe(200);
    expect(await mudou(ana)).toEqual([id]);
    // é por pessoa: a Dora, que mudou, não tem a marca
    expect(await mudou(dora)).toEqual([]);
    await depoisDeUmInstante();
    expect((await abriu(ana, id)).status).toBe(200);
    expect(await mudou(ana)).toEqual([]);
  });

  it('o que a própria pessoa muda não marca, e o card que ela nunca abriu também não', async () => {
    const { db, ana, dora } = await preparado();
    darPapel(db, 'ana@empresa.com', 'designer');
    darPapel(db, 'dora@empresa.com', 'designer');
    const h = (await (await ana('/api/inicio')).json()) as Inicio;
    const [meu, chegou] = [h.meus[0].id, h.chegou[0].id];
    expect((await abriu(ana, meu)).status).toBe(200);
    await depoisDeUmInstante();
    expect((await ana('/api/producoes/arte', { method: 'POST', body: JSON.stringify({ producao: meu, arte: 'HOJE', acao: 'marcar' }) })).status).toBe(200);
    // a Dora mexe no card que chegou, que a Ana nunca abriu
    expect((await dora('/api/producoes/arte', { method: 'POST', body: JSON.stringify({ producao: chegou, arte: 'VINHETA', acao: 'marcar' }) })).status).toBe(200);
    expect(await mudou(ana)).toEqual([]);
  });

  it('#572: o card em que ela entrou e nunca abriu ganha a marca do que outra pessoa mudou depois; abrir a tira', async () => {
    const { db, ana, dora } = await preparado();
    darPapel(db, 'ana@empresa.com', 'designer');
    darPapel(db, 'dora@empresa.com', 'designer');
    const h = (await (await ana('/api/inicio')).json()) as Inicio;
    const chegou = h.chegou[0].id;
    // a Ana pega o card do Chegou pelo Produzir, sem abri-lo
    expect((await ana('/api/producoes/etapa', { method: 'POST', body: JSON.stringify({ producao: chegou, etapa: 'produzindo' }) })).status).toBe(200);
    expect(await mudou(ana)).toEqual([]);
    await depoisDeUmInstante();
    expect((await dora('/api/producoes/arte', { method: 'POST', body: JSON.stringify({ producao: chegou, arte: 'VINHETA', acao: 'marcar' }) })).status).toBe(200);
    expect(await mudou(ana)).toEqual([chegou]);
    await depoisDeUmInstante();
    expect((await abriu(ana, chegou)).status).toBe(200);
    expect(await mudou(ana)).toEqual([]);
  });

  it('o pedido sem a Produção, ou com uma que não existe, é recusado; quem não vê, é recusado', async () => {
    const { db, ana } = await preparado();
    darPapel(db, 'ana@empresa.com', 'designer');
    expect((await ana('/api/inicio/aberto', { method: 'POST', body: JSON.stringify({}) })).status).toBe(400);
    expect((await abriu(ana, 'nao-existe')).status).toBe(404);
    darPapel(db, 'ana@empresa.com', 'convidado');
    expect((await abriu(ana, 'qualquer')).status).toBe(403);
  });
});

/* Os blocos do Editor (#272): o GET /api/inicio de quem edita traz a pauta dele (o hoje, a união da pauta do dia com as
   Produções em que ele é o editor gravado, sem repetir, e os próximos dias), o turno, o recado do dia e o que o caminho
   do output pede (de onde a edição pega as artes para importar). A pauta vem do Teable de mentira; nada vai ao Trello. */
describe('a pauta do Editor no Hoje (#272)', () => {
  const HOJE = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
  const mais = (n: number) => new Date(Date.parse(`${HOJE}T12:00:00Z`) + n * DIA).toISOString().slice(0, 10);
  const dm = (dia: string) => `${dia.slice(8)}/${dia.slice(5, 7)}`;
  const sp = (dia: string, h: string) => new Date(`${dia}T${h}:00-03:00`).toISOString();
  // as posições seguem o dia da pauta, que vira às 6h: ao meio-dia, ele é o do calendário
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(sp(HOJE, '12:00')));
  });
  const NA_PAUTA = `Cozinha de Vó ${dm(HOJE)} SP`;
  const OS_DOIS = `Show da Tarde ${dm(HOJE)} SP`;
  const SO_GRAVADO = `Jogo Final ${dm(HOJE)} SP`;
  const AMANHA = `Rio Verão ${dm(mais(1))} SP`;
  const DO_BRUNO = `Novela Sinfonia ${dm(HOJE)} SP`;
  const EDITORES = { teo: { id: 'recEdTeo', title: 'Téo Barreto' }, bruno: { id: 'recEdBruno', title: 'Bruno Regis' } };
  const posicao = (id: string, claquete: string, editor: { id: string; title: string } | null, dia: string, anotacao: boolean | null = null) =>
    registro(id, { claquete, key: claquete.toUpperCase(), editor, data: sp(dia, '00:00'), expediente_inicio: sp(dia, '14:00'), expediente_fim: sp(dia, '22:00'), anotacao, alterado_em: ha(0) });

  async function doEditor(aMais: ReturnType<typeof posicao>[] = []) {
    const db = abrirBanco(':memory:');
    const nomes = { ...NOMES, EDICAO_producao: 'pauta_pg', editores: 'editores_pg', KEY_editores: 'kedi_pg' };
    const arte = (id: string, claquete: string, extra: Record<string, unknown> = {}) => registro(id, { card_ID: card(Number(id.slice(-1))), claquete, status: '["PRODUZINDO"]', designers: '["Dora Lima"]', artes: 'HOJE', data_entrada: ha(2), __last_modified_time: ha(2), ...extra });
    const teable = teableFalso(nomes, {
      registros: {
        ARTE_producao: [arte('recA1', NA_PAUTA, { entregue: true, status: '["ENTREGUE"]' }), arte('recA2', OS_DOIS), arte('recA3', SO_GRAVADO), arte('recA4', AMANHA), arte('recA5', DO_BRUNO)],
        exibicoes: [],
        designers: [registro('recDesignerDora', { designer: 'Dora Lima', email: 'dora@empresa.com', designer_ID: 'membroDora', status: 'ativo' })],
        atracoes: [registro('recAtrCozinha', { atracao: 'Cozinha de Vó', categoria: 'Variedades', output_win: SAIDA })],
        EDICAO_producao: [
          posicao('recPt1', NA_PAUTA, EDITORES.teo, HOJE),
          posicao('recPt2', OS_DOIS, EDITORES.teo, HOJE),
          posicao('recPt3', DO_BRUNO, EDITORES.bruno, HOJE),
          posicao('recPt4', AMANHA, EDITORES.teo, mais(1)),
          // o recado do dia: o aviso sem editor
          posicao('recPt5', 'Reunião de pauta às 17h', null, HOJE, true),
          ...aMais,
        ],
        editores: [registro('recEdTeo', { editor: 'Téo Barreto', email: 'teo@empresa.com' })],
        KEY_editores: [],
      },
    });
    const pedidosAoTrello: string[] = [];
    const buscar = async (endereco: string, init: RequestInit = {}) => {
      pedidosAoTrello.push(`${init.method ?? 'GET'} ${new URL(endereco).pathname}`);
      return Response.json([]);
    };
    const env = { ...ENV, TEABLE_EDITORES: 'tblFalso_bseFalso_editores', TEABLE_KEY_EDITORES: 'tblFalso_bseFalso_KEY_editores' };
    const app = criarApp({ db, env, buscarNoTeable: teable, abrirPg: teable.abrirPg, cadastros: (e: Record<string, string>) => criarCadastros(e, { buscar: teable }), trello: (e: unknown, deps: Record<string, unknown>) => criarTrello(e, { ...deps, buscar }) });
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
    const teo = (caminho: string) => fetch(base + caminho, { headers: { 'cf-access-authenticated-user-email': 'teo@empresa.com' } });
    // o Roteiro ligado com o editor gravado: o Show (também na pauta) e o Jogo (só o nome dele)
    const agora = new Date().toISOString();
    db.prepare("INSERT INTO roteiros (id, meta, doc, revisao, criado_em, atualizado_em, dono_email, dono_nome, publico) VALUES ('rot-teo', ?, '{}', 1, ?, ?, 'rita@empresa.com', 'Rita', 1)").run(JSON.stringify({ editor: 'Téo Barreto' }), agora, agora);
    for (const c of [OS_DOIS, SO_GRAVADO]) db.prepare("UPDATE producoes SET roteiro_id = 'rot-teo' WHERE claquete = ?").run(c);
    // a atração da Cozinha, escolhida no card aberto: o output sai do cadastro dela
    db.prepare("UPDATE producoes SET atracao = 'Cozinha de Vó' WHERE claquete = ?").run(NA_PAUTA);
    return { db, teo, pedidosAoTrello };
  }

  type Pauta = { hoje: { card: Card }[]; proximos: { card: Card; dia: string; de: string }[]; turno: { inicio: string; fim: string } | null; recado: { texto: string }[]; editor: string };

  it('o editor recebe o hoje (a pauta e o nome dele, sem repetir), os próximos dias, o turno, o recado e o output; nada vai ao Trello', async () => {
    const { db, teo, pedidosAoTrello } = await doEditor();
    darPapel(db, 'teo@empresa.com', 'editor');
    const antes = pedidosAoTrello.length;
    const r = await teo('/api/inicio');
    expect(r.status).toBe(200);
    const h = (await r.json()) as Inicio & { voce: { editor: string | null }; pauta: Pauta };
    expect(h.voce.editor).toBe('Téo Barreto');
    expect(h.pauta.hoje.map((i) => i.card.claquete)).toEqual([NA_PAUTA, OS_DOIS, SO_GRAVADO]);
    expect(h.pauta.hoje.find((i) => i.card.claquete === NA_PAUTA)?.card.etapa).toBe('entregue');
    expect(h.pauta.proximos.map((i) => [i.card.claquete, i.dia, i.de])).toEqual([[AMANHA, mais(1), 'pauta']]);
    expect(h.pauta.turno).toEqual({ inicio: '14:00', fim: '22:00' });
    expect(h.pauta.recado.map((l) => l.texto)).toEqual(['Reunião de pauta às 17h']);
    // o que o caminho do output pede: as pastas da atração e a categoria
    const cozinha = h.pauta.hoje[0].card.id;
    expect(h.extras[cozinha].categoria).toBe('Variedades');
    expect(h.extras[cozinha].pastas?.saida).toBe(SAIDA);
    expect([h.meus, h.chegou]).toEqual([[], []]);
    expect(pedidosAoTrello.slice(antes)).toEqual([]);
  });

  it('a claquete gravada na pauta como "(AH)" é a Produção de código solto, "AH"', async () => {
    const { db, teo } = await doEditor([posicao('recPt6', `Circo Verde ${dm(HOJE)} (AH)`, EDITORES.teo, HOJE)]);
    darPapel(db, 'teo@empresa.com', 'editor');
    porProducoes(db, [`Circo Verde ${dm(HOJE)} AH`], { perto: HOJE });
    const h = (await (await teo('/api/inicio')).json()) as { pauta: Pauta };
    expect(h.pauta.hoje.map((i) => i.card.claquete)).toContain(`Circo Verde ${dm(HOJE)} AH`);
  });

  // o dia da pauta vira às 6h: nestas horas de amanhã, a pauta ainda é a de hoje até as 5h59
  it.each([['02:00', true], ['05:59', true], ['06:00', false], ['12:00', false]])('às %s de amanhã, a Minha pauta, o turno, o recado e os próximos seguem o dia da pauta', async (hora, aindaHoje) => {
    const { db, teo } = await doEditor();
    darPapel(db, 'teo@empresa.com', 'editor');
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(sp(mais(1), hora)));
    const { pauta } = (await (await teo('/api/inicio')).json()) as { pauta: Pauta };
    expect(pauta.hoje.map((i) => i.card.claquete)).toEqual(aindaHoje ? [NA_PAUTA, OS_DOIS, SO_GRAVADO] : expect.arrayContaining([AMANHA]));
    expect(pauta.proximos.map((i) => [i.card.claquete, i.dia])).toEqual(aindaHoje ? [[AMANHA, mais(1)]] : []);
    expect(pauta.recado.map((l) => l.texto)).toEqual(aindaHoje ? ['Reunião de pauta às 17h'] : []);
    expect(pauta.turno).toEqual({ inicio: '14:00', fim: '22:00' });
  });

  it('quem não edita não recebe a pauta', async () => {
    const { db, teo } = await doEditor();
    darPapel(db, 'teo@empresa.com', 'redator');
    expect(await (await teo('/api/inicio')).json()).not.toHaveProperty('pauta');
  });
});

/* Os blocos do Redator (#273): GET /api/inicio dá, para quem escreve roteiros, os "Meus roteiros" do Redator em três
   blocos: o que ele está escrevendo, o que voltou para ele (o comentário mais novo ainda não visto no Roteiro escrito
   e as alterações pedidas por outra pessoa na Produção do roteiro) e o resto do ciclo. Nada vai ao Trello. */
type RoteiroNoHoje = { id: string; escrito: string | null; claquete: string; titulo: string; atracao: string; estado: string; producao: string | null; comentario?: { quem: { nome: string; email: string }; texto: string; n: number }; alteracao?: { quem: { nome: string }; texto: string; n: number } };
type DoRedator = { roteiros?: { escrevendo: RoteiroNoHoje[]; voltou: RoteiroNoHoje[]; ciclo: RoteiroNoHoje[] } };

describe('os blocos do Redator no Hoje (#273)', () => {
  /** Um envio do Roteiro escrito: o escrito passa a enviado e a cópia do envio entra na fila, dela. */
  function enviado(db: { prepare: (sql: string) => { run: (...a: unknown[]) => unknown } }, escrito: string, fila: string, meta: Record<string, unknown>) {
    const em = new Date().toISOString();
    db.prepare("UPDATE roteiros SET escrito = 'enviado' WHERE id = ?").run(escrito);
    db.prepare("INSERT INTO roteiros (id, dono_email, dono_nome, publico, meta, doc, criado_em, atualizado_em, escrito_de) VALUES (?, 'ana@empresa.com', 'Ana Souza', 1, ?, '{\"type\":\"doc\",\"content\":[]}', ?, ?, ?)").run(fila, JSON.stringify(meta), em, em, escrito);
  }

  it('Escrevendo, Voltou para você (o comentário e a alteração) e o resto do ciclo; nada vai ao Trello', async () => {
    const { db, ana, dora, pedidosAoTrello } = await preparado();
    darPapel(db, 'ana@empresa.com', 'redator', 'Ana Souza');
    darPapel(db, 'dora@empresa.com', 'designer');
    for (const [id, titulo] of [['esc-premios', 'Noite de Prêmios'], ['esc-riso', 'Clube do Riso'], ['esc-viagem', 'Viagem Sonora']]) expect((await ana('/api/roteiros-escritos', { method: 'POST', body: JSON.stringify({ id, titulo }) })).status).toBe(201);
    enviado(db, 'esc-riso', 'fila-riso', { claquete: 'Novela Sinfonia 20/12 SP', titulo: 'Clube do Riso', programa: 'Clube do Riso', praca: 'SP', dataExibicao: '2099-12-20' });
    enviado(db, 'esc-viagem', 'fila-viagem', { claquete: 'Viagem Sonora 03/12 RJ', titulo: 'Viagem Sonora', programa: 'Viagem Sonora', praca: 'RJ', dataExibicao: '2099-12-03' });
    // a Produção da Novela é a do Clube do Riso: a Dora comenta no escrito e pede uma alteração no card
    db.prepare("UPDATE producoes SET roteiro_id = 'fila-riso' WHERE claquete = 'Novela Sinfonia 20/12 SP'").run();
    const producao = (db as unknown as { prepare: (s: string) => { get: () => { id: string } } }).prepare("SELECT id FROM producoes WHERE claquete = 'Novela Sinfonia 20/12 SP'").get().id;
    expect((await dora('/api/roteiros/esc-riso/comentarios', { method: 'POST', body: JSON.stringify({ texto: 'A locução do bloco 2 mudou?', ancora: { trecho: 'BLOCO 2', antes: '', depois: '', pos: 0 } }) })).status).toBe(201);
    expect((await dora('/api/producoes/arte', { method: 'POST', body: JSON.stringify({ producao, arte: 'trocar quarta por amanhã', acao: 'incluir', alteracao: true }) })).status).toBe(200);
    const antes = pedidosAoTrello.filter((p) => !p.startsWith('GET')).length;
    const h = (await (await ana('/api/inicio')).json()) as DoRedator;
    expect(h.roteiros?.escrevendo.map((r) => [r.id, r.titulo, r.estado])).toEqual([['esc-premios', 'Noite de Prêmios', 'escrevendo']]);
    expect(h.roteiros?.voltou.map((r) => [r.id, r.escrito, r.producao])).toEqual([['fila-riso', 'esc-riso', producao]]);
    const voltou = h.roteiros!.voltou[0];
    expect(voltou.comentario).toMatchObject({ quem: { email: 'dora@empresa.com' }, texto: 'A locução do bloco 2 mudou?', n: 1 });
    expect(voltou.alteracao).toMatchObject({ texto: 'trocar quarta por amanhã', n: 1 });
    expect(h.roteiros?.ciclo.map((r) => [r.id, r.claquete, r.atracao, r.estado])).toEqual([['fila-viagem', 'Viagem Sonora 03/12 RJ', 'Viagem Sonora', 'revisao']]);
    expect(pedidosAoTrello.filter((p) => !p.startsWith('GET')).length).toBe(antes);

    // ver o roteiro tira o comentário; marcar a alteração como feita tira a alteração: o roteiro vai para o ciclo
    expect((await ana('/api/roteiros/esc-riso/comentarios/visto', { method: 'POST' })).status).toBe(200);
    expect((await dora('/api/producoes/arte', { method: 'POST', body: JSON.stringify({ producao, arte: 'ALTERAÇÃO: TROCAR QUARTA POR AMANHÃ', acao: 'marcar' }) })).status).toBe(200);
    const depois = (await (await ana('/api/inicio')).json()) as DoRedator;
    expect(depois.roteiros?.voltou).toEqual([]);
    expect(depois.roteiros?.ciclo.map((r) => r.id).sort()).toEqual(['fila-riso', 'fila-viagem']);
  });

  it('quem não escreve não recebe os blocos do Redator', async () => {
    const { db, ana } = await preparado();
    darPapel(db, 'ana@empresa.com', 'designer');
    expect(await (await ana('/api/inicio')).json()).not.toHaveProperty('roteiros');
  });
});

/* A Minha escala (#320; #323; #328): GET /api/inicio dá os 21 dias da pessoa, até o domingo da última semana, e os próximos plantões neles, pela escala da arte (de
   quem é da arte) e pela da edição (do editor ligado); sem escala, nada. GET /api/inicio/escala dá a escala da equipe
   numa semana, uma linha por pessoa, você primeiro. Só o que o PROMeiro guarda: nada vai ao Trello. */
type DiaNaEscala = { dia: string; estado: string; turno?: string; inicio?: string | null; fim?: string | null; ilha?: string; marca?: string; plantao?: boolean; motivo?: string };
type ComEscala = { escala?: { equipes: string[]; minhas: { equipe: string; hoje: string; dias: DiaNaEscala[]; plantoes: DiaNaEscala[] }[] } };
type EscalaDaEquipeLida = { equipe: string; semana: string; dias: string[]; linhas: { nome: string; voce: boolean; dias: DiaNaEscala[] }[] };
const hojeEmSP = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
const maisDias = (iso: string, n: number) => new Date(Date.parse(`${iso}T12:00:00Z`) + n * DIA).toISOString().slice(0, 10);
const fimDeSemana = (iso: string) => [0, 6].includes(new Date(`${iso}T12:00:00Z`).getUTCDay());
/** O último dia da minha escala (#328): o domingo da semana do 21º dia (a semana vai de segunda a domingo). */
const domingoDoUltimo = (hoje: string) => {
  const vigesimo = maisDias(hoje, 20);
  return maisDias(vigesimo, (7 - new Date(`${vigesimo}T12:00:00Z`).getUTCDay()) % 7);
};
const diasAte = (de: string, ate: string) => Math.round((Date.parse(`${ate}T12:00:00Z`) - Date.parse(`${de}T12:00:00Z`)) / DIA) + 1;

describe('a Minha escala da arte no Hoje (#320)', () => {
  it('a designer recebe os 21 dias (o turno, a folga) e os plantões neles; a escala da equipe vem com ela primeiro; nada vai ao Trello', async () => {
    const { db, ana, dora, pedidosAoTrello } = await preparado();
    darPapel(db, 'ana@empresa.com', 'produtor');
    darPapel(db, 'dora@empresa.com', 'designer');
    const hoje = hojeEmSP();
    // a Dora trabalha de segunda a sexta na Manhã, de folga amanhã e de plantão no primeiro dia útil depois de amanhã
    expect((await ana('/api/escala-da-arte/padrao', { method: 'PUT', body: JSON.stringify({ email: 'dora@empresa.com', turno: 'manha', dias: [1, 2, 3, 4, 5] }) })).status).toBe(200);
    expect((await ana('/api/escala-da-arte/excecoes', { method: 'POST', body: JSON.stringify({ email: 'dora@empresa.com', tipo: 'folga', de: maisDias(hoje, 1) }) })).status).toBe(201);
    const util = [2, 3, 4, 5, 6].map((n) => maisDias(hoje, n)).find((d) => !fimDeSemana(d))!;
    expect((await ana('/api/escala-da-arte/excecoes', { method: 'POST', body: JSON.stringify({ email: 'dora@empresa.com', tipo: 'plantao', de: util, turno: 'noite' }) })).status).toBe(201);
    // e de plantão no último domingo (#328: a semana completada também traz os plantões)
    const ultimo = domingoDoUltimo(hoje);
    expect((await ana('/api/escala-da-arte/excecoes', { method: 'POST', body: JSON.stringify({ email: 'dora@empresa.com', tipo: 'plantao', de: ultimo, turno: 'manha' }) })).status).toBe(201);
    const antes = pedidosAoTrello.length;
    const h = (await (await dora('/api/inicio')).json()) as ComEscala;
    expect(h.escala?.equipes).toEqual(['arte']);
    const m = h.escala!.minhas[0];
    expect(m.equipe).toBe('arte');
    expect(m.hoje).toBe(hoje);
    // os 21 dias e o resto da última semana, até o domingo (#328)
    expect(m.dias).toHaveLength(diasAte(hoje, ultimo));
    expect(m.dias.length).toBeGreaterThanOrEqual(21);
    expect(m.dias.at(-1)!.dia).toBe(ultimo);
    expect(m.dias.at(-1)).toMatchObject({ estado: 'trabalha', turno: 'Manhã', marca: 'plantão', plantao: true });
    expect(m.dias[0]).toMatchObject(fimDeSemana(hoje) ? { estado: 'folga' } : { estado: 'trabalha', turno: 'Manhã', inicio: '07:00', fim: '16:00' });
    expect(m.dias[1]).toEqual({ dia: maisDias(hoje, 1), estado: 'folga', motivo: '' });
    expect(m.dias.find((d) => d.dia === util)).toMatchObject({ estado: 'trabalha', turno: 'Noite', marca: 'plantão', plantao: true });
    // o plantão marcado entra nos plantões, mesmo no mês seguinte e na semana completada (os mesmos dias)
    expect(m.plantoes.map((d) => d.dia)).toEqual([util, ultimo]);
    // a escala da equipe: a Dora primeiro, a Ana sem padrão (sem escala)
    const r = await dora(`/api/inicio/escala?equipe=arte&semana=${hoje}`);
    expect(r.status).toBe(200);
    const e = (await r.json()) as EscalaDaEquipeLida;
    expect(e.dias).toHaveLength(7);
    expect(e.linhas.map((l) => [l.nome, l.voce])).toEqual([
      ['Dora Lima', true],
      ['Ana Souza', false],
    ]);
    expect(e.linhas[1].dias.every((d) => d.estado === 'sem')).toBe(true);
    // a Ana, sem escala, não recebe o bloco
    expect(await (await ana('/api/inicio')).json()).not.toHaveProperty('escala');
    expect(pedidosAoTrello.slice(antes)).toEqual([]);
  });

  it('a equipe desconhecida é recusada; quem não vê, é recusado', async () => {
    const { db, ana, dora } = await preparado();
    darPapel(db, 'ana@empresa.com', 'designer');
    expect((await ana('/api/inicio/escala?equipe=som')).status).toBe(400);
    darPapel(db, 'dora@empresa.com', 'convidado');
    expect((await dora('/api/inicio/escala?equipe=arte')).status).toBe(403);
  });
});

describe('a Minha escala da edição no Hoje (#320)', () => {
  const HOJE = hojeEmSP();
  const mais = (n: number) => maisDias(HOJE, n);

  async function daEdicao() {
    const db = abrirBanco(':memory:');
    const nomes = { ...NOMES, EDICAO_producao: 'pauta_pg', editores: 'editores_pg', KEY_editores: 'kedi_pg' };
    const teable = teableFalso(nomes, {
      registros: {
        ARTE_producao: [],
        exibicoes: [],
        designers: [],
        atracoes: [],
        EDICAO_producao: [],
        editores: [registro('recEdTeo', { editor: 'Téo Barreto', email: 'teo@empresa.com' }), registro('recEdBruno', { editor: 'Bruno Regis', email: 'bruno@empresa.com' })],
        KEY_editores: [],
      },
    });
    const pedidosAoTrello: string[] = [];
    const buscar = async (endereco: string, init: RequestInit = {}) => {
      pedidosAoTrello.push(`${init.method ?? 'GET'} ${new URL(endereco).pathname}`);
      return Response.json([]);
    };
    const env = { ...ENV, TEABLE_EDITORES: 'tblFalso_bseFalso_editores', TEABLE_KEY_EDITORES: 'tblFalso_bseFalso_KEY_editores', PAUTA_NO_TEABLE: 'sim' };
    const app = criarApp({ db, env, buscarNoTeable: teable, abrirPg: teable.abrirPg, cadastros: (e: Record<string, string>) => criarCadastros(e, { buscar: teable }), trello: (e: unknown, deps: Record<string, unknown>) => criarTrello(e, { ...deps, buscar }) });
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
    const chefe = como('chefe@empresa.com');
    // a semana publicada (a virada ligada): o Téo hoje na Tarde (AVID 3) e, depois de amanhã, no plantão das 10h às 19h;
    // o Bruno de manhã; amanhã o Téo não está na escala (folga)
    const em = new Date().toISOString();
    db.prepare("INSERT INTO ilhas (id, tipo, numero, nome, por, em) VALUES ('ilha-avid-3', 'AVID', '3', '', 'chefe@empresa.com', ?)").run(em);
    const dias: [string, { id: string; turno: string; editor: string; ilha: string; horario: string }[]][] = [
      [HOJE, [{ id: 'p1', turno: 'tarde', editor: 'Téo Barreto', ilha: 'ilha-avid-3', horario: '14h às 22h' }, { id: 'p2', turno: 'manha', editor: 'Bruno Regis', ilha: '', horario: '6h às 15h' }]],
      [mais(1), [{ id: 'p3', turno: 'manha', editor: 'Bruno Regis', ilha: '', horario: '6h às 15h' }]],
      [mais(2), [{ id: 'p4', turno: 'manha', editor: 'Téo Barreto', ilha: '', horario: '10h às 19h' }]],
      // o último domingo da escala (#328): o Téo de plantão na semana completada
      [domingoDoUltimo(HOJE), [{ id: 'p5', turno: 'manha', editor: 'Téo Barreto', ilha: '', horario: '6h às 15h' }]],
    ];
    for (const [dia, posicoes] of dias) {
      const put = await chefe(`/api/montar-pauta?dia=${dia}`, { method: 'PUT', body: JSON.stringify({ posicoes: posicoes.map((p) => ({ ...p, demandas: [], avisos: [] })), recado: '' }) });
      expect(put.status, await put.clone().text()).toBe(200);
      expect((await chefe(`/api/montar-pauta/publicar?dia=${dia}`, { method: 'POST', body: '{}' })).status).toBe(200);
      db.prepare('INSERT INTO pauta_no_teable_dias (dia, em, erro) VALUES (?, ?, NULL) ON CONFLICT (dia) DO UPDATE SET em = excluded.em, erro = NULL').run(dia, em);
    }
    // o Bruno de DM depois de amanhã
    expect((await chefe(`/api/montar-pauta/ausencias?dia=${mais(2)}`, { method: 'POST', body: JSON.stringify({ editor: 'Bruno Regis', tipo: 'dm', de: mais(2) }) })).status).toBe(200);
    return { db, como, pedidosAoTrello };
  }

  it('o editor recebe os dias (o turno, a ilha, a folga) e o plantão do turno especial; a equipe mostra "fora" sem o motivo', async () => {
    const { db, como, pedidosAoTrello } = await daEdicao();
    darPapel(db, 'teo@empresa.com', 'editor');
    darPapel(db, 'bruno@empresa.com', 'editor');
    const teo = como('teo@empresa.com');
    const antes = pedidosAoTrello.length;
    const h = (await (await teo('/api/inicio')).json()) as ComEscala;
    expect(h.escala?.equipes).toEqual(['edicao']);
    const m = h.escala!.minhas[0];
    expect(m.equipe).toBe('edicao');
    expect(m.dias[0]).toEqual({ dia: HOJE, estado: 'trabalha', turno: 'Tarde', inicio: '14:00', fim: '22:00', ilha: 'AVID 3', marca: '', plantao: fimDeSemana(HOJE) });
    expect(m.dias[1]).toEqual({ dia: mais(1), estado: 'folga', motivo: '' });
    expect(m.dias[2]).toMatchObject({ estado: 'trabalha', inicio: '10:00', fim: '19:00', plantao: true });
    // os dias sem escala publicada: sem escala
    expect(m.dias[3]).toEqual({ dia: mais(3), estado: 'sem', motivo: '' });
    // os dias vão até o domingo da última semana (#328), com o plantão dele
    expect(m.dias.at(-1)).toMatchObject({ dia: domingoDoUltimo(HOJE), estado: 'trabalha', plantao: true });
    expect(m.dias).toHaveLength(diasAte(HOJE, domingoDoUltimo(HOJE)));
    expect(m.plantoes.map((d) => d.dia)).toEqual([...[HOJE, mais(2)].filter((d) => d !== HOJE || fimDeSemana(HOJE)), domingoDoUltimo(HOJE)]);
    const e = (await (await teo(`/api/inicio/escala?equipe=edicao&semana=${HOJE}`)).json()) as EscalaDaEquipeLida;
    expect(e.linhas.map((l) => [l.nome, l.voce])).toEqual([
      ['Téo Barreto', true],
      ['Bruno Regis', false],
    ]);
    // o motivo é pessoal: na equipe, só "fora"; para o próprio Bruno, "DM"
    const naSemana = (await (await teo(`/api/inicio/escala?equipe=edicao&semana=${mais(2)}`)).json()) as EscalaDaEquipeLida;
    expect(naSemana.linhas.find((l) => l.nome === 'Bruno Regis')!.dias.find((d) => d.dia === mais(2))).toEqual({ dia: mais(2), estado: 'ausente', motivo: 'ausente' });
    const doProprio = (await (await como('bruno@empresa.com')('/api/inicio')).json()) as ComEscala;
    expect(doProprio.escala!.minhas[0].dias[2]).toEqual({ dia: mais(2), estado: 'ausente', motivo: 'DM' });
    expect(pedidosAoTrello.slice(antes)).toEqual([]);
  });
});

/* Os blocos do Produtor da edição (#275): GET /api/inicio dá, para quem monta a pauta, Hoje na edição (a arte atrasada
   do que a edição faz hoje e o que sobrou sem editor), Amanhã (o rascunho do Montar e as claquetes sem Produção) e as
   ausências que chegaram. Junto, a Minha pauta de quem também é editor, sem repetir o card. Nada vai ao Trello. */
describe('os blocos do Produtor da edição no Hoje (#275)', () => {
  const HOJE = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
  const mais = (n: number) => new Date(Date.parse(`${HOJE}T12:00:00Z`) + n * DIA).toISOString().slice(0, 10);
  const dm = (dia: string) => `${dia.slice(8)}/${dia.slice(5, 7)}`;
  const sp = (dia: string, h: string) => new Date(`${dia}T${h}:00-03:00`).toISOString();
  // as posições seguem o dia da pauta, que vira às 6h: ao meio-dia, ele é o do calendário
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(sp(HOJE, '12:00')));
  });
  const DO_TEO = `Cozinha de Vó ${dm(HOJE)} SP`;
  const DO_RUI = `Show da Tarde ${dm(HOJE)} SP`;
  const SOBROU = `Viagem Sonora ${dm(HOJE)} SP`;
  const NO_PRAZO = `Jogo Final ${dm(HOJE)} SP`;
  const AMANHA = `Rio Verão ${dm(mais(1))} SP`;
  const AMANHA_VAGA = `Bola Rolando ${dm(mais(1))} SP`;
  const SEM_PRODUCAO = `Feira do Livro ${dm(mais(1))} SP`;
  const EDITORES = { teo: { id: 'recEdTeo', title: 'Téo Barreto' }, rui: { id: 'recEdRui', title: 'Rui Paiva' } };
  const posicao = (id: string, claquete: string, editor: { id: string; title: string } | null, dia: string) =>
    registro(id, { claquete, key: claquete.toUpperCase(), editor, data: sp(dia, '00:00'), expediente_inicio: sp(dia, '09:00'), expediente_fim: sp(dia, '18:00'), anotacao: null, alterado_em: ha(0) });

  async function doProdutor(outras: string[] = []) {
    const db = abrirBanco(':memory:');
    const nomes = { ...NOMES, EDICAO_producao: 'pauta_pg', editores: 'editores_pg', KEY_editores: 'kedi_pg' };
    const arte = (id: string, claquete: string) => registro(id, { card_ID: card(Number(id.slice(-1))), claquete, status: '["PRODUZINDO"]', designers: '["Dora Lima"]', artes: 'HOJE', data_entrada: ha(2), __last_modified_time: ha(2) });
    const teable = teableFalso(nomes, {
      registros: {
        ARTE_producao: [arte('recA1', DO_TEO), arte('recA2', DO_RUI), arte('recA3', SOBROU), arte('recA4', NO_PRAZO), arte('recA5', AMANHA), arte('recA6', AMANHA_VAGA), ...outras.map((c, i) => arte(`recB${i}`, c))],
        exibicoes: [],
        designers: [registro('recDesignerDora', { designer: 'Dora Lima', email: 'dora@empresa.com', designer_ID: 'membroDora', status: 'ativo' })],
        atracoes: [],
        EDICAO_producao: [posicao('recPt1', DO_TEO, EDITORES.teo, HOJE), posicao('recPt2', DO_RUI, EDITORES.rui, HOJE), posicao('recPt3', SOBROU, null, HOJE), posicao('recPt4', NO_PRAZO, EDITORES.teo, HOJE), posicao('recPt5', SEM_PRODUCAO, EDITORES.teo, mais(1))],
        editores: [registro('recEdTeo', { editor: 'Téo Barreto', email: 'teo@empresa.com' }), registro('recEdRui', { editor: 'Rui Paiva', email: 'rui@empresa.com' })],
        KEY_editores: [],
      },
    });
    const pedidosAoTrello: string[] = [];
    const buscar = async (endereco: string, init: RequestInit = {}) => {
      pedidosAoTrello.push(`${init.method ?? 'GET'} ${new URL(endereco).pathname}`);
      return Response.json([]);
    };
    const env = { ...ENV, TEABLE_EDITORES: 'tblFalso_bseFalso_editores', TEABLE_KEY_EDITORES: 'tblFalso_bseFalso_KEY_editores' };
    const app = criarApp({ db, env, buscarNoTeable: teable, abrirPg: teable.abrirPg, cadastros: (e: Record<string, string>) => criarCadastros(e, { buscar: teable }), trello: (e: unknown, deps: Record<string, unknown>) => criarTrello(e, { ...deps, buscar }) });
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
    // as atrasadas: a do Téo e a do Rui, com o prazo de ontem; a do Jogo, no prazo
    for (const c of [DO_TEO, DO_RUI, SOBROU]) db.prepare('UPDATE producoes SET prazo_em = ? WHERE claquete = ?').run(sp(mais(-1), '18:00'), c);
    db.prepare('UPDATE producoes SET prazo_em = ? WHERE claquete = ?').run(sp(mais(2), '18:00'), NO_PRAZO);
    darPapel(db, 'rui@empresa.com', 'produtor-edicao');
    darPapel(db, 'bia@empresa.com', 'produtor-edicao');
    return { db, rui: como('rui@empresa.com'), bia: como('bia@empresa.com'), teo: como('teo@empresa.com'), pedidosAoTrello };
  }

  type Edicao = {
    edicao: { atrasadas: { card: Card; editor: string; noAr: boolean; curta: string | null }[]; sobrou: { claquete: string }[] };
    amanha: { dia: string; estado: string; claquetes: number; semEditor: number; ausencias: number; semProducao: string[] };
    ausencias: { editor: string; tipo: string; de: string; ate: string; por: string }[];
    pauta: { hoje: { card: Card }[] };
  };

  it('Hoje na edição, Amanhã e as ausências que chegaram; o card da Minha pauta vira a linha curta; nada vai ao Trello', async () => {
    const { rui, bia, pedidosAoTrello } = await doProdutor();
    // o rascunho de amanhã: o Téo com uma claquete e a vaga com outra; a ausência marcada pela Bia
    const rascunho = [
      { id: 'pos-1', turno: 'tarde', editor: 'Téo Barreto', horario: '14h às 22h', demandas: [{ id: 'd-1', texto: AMANHA }] },
      { id: 'pos-2', turno: 'manha', editor: '', horario: '6h às 15h', demandas: [{ id: 'd-2', texto: AMANHA_VAGA }] },
    ];
    expect((await bia(`/api/montar-pauta?dia=${mais(1)}`, { method: 'PUT', body: JSON.stringify({ posicoes: rascunho }) })).status).toBe(200);
    expect((await bia(`/api/montar-pauta/ausencias?dia=${mais(1)}`, { method: 'POST', body: JSON.stringify({ editor: 'Lia Moraes', tipo: 'folga', de: mais(1) }) })).status).toBe(200);
    const antes = pedidosAoTrello.length;
    const r = await rui('/api/inicio');
    expect(r.status).toBe(200);
    const h = (await r.json()) as Edicao;
    expect(h.pauta.hoje.map((i) => i.card.claquete)).toEqual([DO_RUI]);
    expect(h.edicao.atrasadas.map((a) => [a.card.claquete, a.editor, a.noAr, a.curta])).toEqual([
      [DO_TEO, 'Téo Barreto', true, null],
      [DO_RUI, 'Rui Paiva', true, 'pauta'],
      [SOBROU, '', true, null],
    ]);
    expect(h.edicao.sobrou.map((s) => s.claquete)).toEqual([SOBROU]);
    expect(h.amanha).toEqual({ dia: mais(1), estado: 'rascunho', claquetes: 2, semEditor: 1, ausencias: 1, semProducao: [SEM_PRODUCAO] });
    expect(h.ausencias.map((a) => [a.editor, a.tipo, a.de, a.por])).toEqual([['Lia Moraes', 'folga', mais(1), 'Bia']]);
    // quem marcou não recebe a própria ausência como chegada
    expect(((await (await bia('/api/inicio')).json()) as Edicao).ausencias).toEqual([]);
    expect(pedidosAoTrello.slice(antes)).toEqual([]);
  });

  it('#515: em Amanhã, a claquete sem data que veio de um roteiro conta como claquete, como na Pauta', async () => {
    const MOSTRA = 'Mostra Fict 2027';
    const { db, bia } = await doProdutor([MOSTRA]);
    const em = new Date().toISOString();
    db.prepare("INSERT INTO roteiros (id, dono_email, dono_nome, meta, doc, criado_em, atualizado_em) VALUES ('rotFict', 'ana@empresa.com', 'Ana', ?, '{}', ?, ?)").run(JSON.stringify({ claquete: MOSTRA }), em, em);
    db.prepare('UPDATE producoes SET roteiro_id = ? WHERE claquete = ?').run('rotFict', MOSTRA);
    const rascunho = [{ id: 'pos-1', turno: 'manha', editor: '', horario: '6h às 15h', demandas: [{ id: 'd-1', texto: MOSTRA }, { id: 'd-2', texto: 'COMUNICAÇÃO' }] }];
    expect((await bia(`/api/montar-pauta?dia=${mais(1)}`, { method: 'PUT', body: JSON.stringify({ posicoes: rascunho }) })).status).toBe(200);
    const h = (await (await bia('/api/inicio')).json()) as Edicao;
    expect(h.amanha).toMatchObject({ claquetes: 1, semEditor: 1, semProducao: [SEM_PRODUCAO] });
  });

  it.each([['02:00', 1], ['05:59', 1], ['06:00', 2], ['12:00', 2]])('às %s de amanhã, o Hoje na edição, o Amanhã e o Montar sem dia seguem o dia da pauta', async (hora, amanhaDaPauta) => {
    const { bia } = await doProdutor();
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(sp(mais(1), hora)));
    const h = (await (await bia('/api/inicio')).json()) as Edicao;
    expect(h.amanha.dia).toBe(mais(amanhaDaPauta));
    expect(h.edicao.sobrou.map((s) => s.claquete)).toEqual(amanhaDaPauta === 1 ? [SOBROU] : []);
    for (const rota of ['montar-pauta', 'montar-pauta/claquetes', 'montar-pauta/foto', 'montar-pauta/ausencias']) {
      const lido = (await (await bia(`/api/${rota}`)).json()) as { dia: string };
      expect([rota, lido.dia]).toEqual([rota, mais(amanhaDaPauta)]);
    }
  });

  it('o Editor, que não monta a pauta, não recebe os blocos da coordenação da edição', async () => {
    const { db, teo } = await doProdutor();
    darPapel(db, 'teo@empresa.com', 'editor');
    const h = await (await teo('/api/inicio')).json();
    expect(h).toHaveProperty('pauta');
    for (const k of ['edicao', 'amanha', 'ausencias']) expect(h).not.toHaveProperty(k);
  });
});
