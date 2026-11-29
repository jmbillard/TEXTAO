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

/* A conversa do card aberto universal (#246): os comentários da Produção, com o fio, as respostas, as menções e o aviso
   no topo, editar e apagar (com o desfazer) pelas permissões conferidas aqui, e os novos desde a última visita. Nada vai
   ao Trello: o Trello de mentira anota cada pedido, e a conversa não faz nenhum. */

const DIA = 86_400_000;
const ha = (n: number) => new Date(Date.now() - n * DIA).toISOString();
const card = (n: number) => `c0ffee${String(n).padStart(18, '0')}`;
const registro = (id: string, fields: Record<string, unknown>) => ({ id, fields });
const NOMES = { ARTE_producao: 'arte_producao_pg', exibicoes: 'exibicoes_pg', designers: 'designers_pg', atracoes: 'atracoes_pg' };
const ENV = { CADASTRO_ADMINS: 'chefe@empresa.com', ...TEABLE_FALSO, TEABLE_PG_URL: 'postgres://falso', TEABLE_PG_ESQUEMA: 'bseFalso', TRELLO_KEY: 'chave-falsa', TRELLO_TOKEN: 'token-falso-do-trello', TRELLO_LISTA_SP: 'entradaSP', TRELLO_SAIDA_SP: 'saidaSP', TRELLO_QUADRO: 'quadroFalso' };

type Comentario = { id: string; fio: string | null; autor: { nome: string; email: string }; papel: string; texto: string; criadoEm: string; editadoEm?: string | null };
type Conversa = { comentarios: Comentario[]; ultimaVisita: string | null; pessoas: { nome: string; email: string }[]; escreve: boolean; admin: boolean };

let parar: (() => Promise<void>) | null = null;
afterEach(async () => {
  await parar?.();
  parar = null;
});

async function preparado() {
  const pedidosAoTrello: string[] = [];
  const buscar = async (endereco: string, init: RequestInit = {}) => {
    pedidosAoTrello.push(`${init.method ?? 'GET'} ${new URL(endereco).pathname}`);
    return Response.json([]);
  };
  const db = abrirBanco(':memory:');
  const teable = teableFalso(NOMES, {
    registros: {
      ARTE_producao: [registro('recCa1', { card_ID: card(31), claquete: 'Novela Sinfonia 20/12 SP', status: '["PRODUZINDO"]', designers: '["Ana Souza"]', artes: 'HOJE', data_entrada: ha(2), __last_modified_time: ha(2) })],
      exibicoes: [],
      designers: [registro('recDesignerAna', { designer: 'Ana Souza', email: 'ana@empresa.com', designer_ID: 'membroAna', status: 'ativo' })],
      atracoes: [],
    },
  });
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
  const edu = como('edu@empresa.com');
  const chefe = como('chefe@empresa.com');
  darPapel(db, 'ana@empresa.com', 'designer', 'Ana Souza');
  darPapel(db, 'edu@empresa.com', 'editor', 'Edu Lopes');
  // quem já entrou no PROMeiro é citável
  db.prepare("UPDATE usuarios SET visto_em = ? WHERE email IN ('ana@empresa.com', 'edu@empresa.com')").run(new Date().toISOString());
  const cards = ((await (await ana('/api/producoes/por-praca')).json()) as { blocos: { colunas: Record<string, { id: string }[]> }[] }).blocos.flatMap((b) => Object.values(b.colunas).flat());
  const producao = cards[0].id;
  const url = `/api/producoes/${encodeURIComponent(producao)}/conversa`;
  const ler = async (quem = ana) => (await (await quem(url)).json()) as Conversa;
  const escrever = (quem: typeof ana, texto: string, fio?: string) => quem(url, { method: 'POST', body: JSON.stringify({ texto, ...(fio ? { fio } : {}) }) });
  const mexer = (quem: typeof ana, id: string, acao: string, corpo: Record<string, unknown> = {}) => quem(`${url}/${id}/${acao}`, { method: 'POST', body: JSON.stringify(corpo) });
  pedidosAoTrello.length = 0;
  return { db, ana, edu, chefe, producao, url, ler, escrever, mexer, pedidosAoTrello };
}

describe('a conversa do card (#246)', () => {
  it('o designer e o editor conversam no mesmo card: o fio, a resposta, a área de cada um; todos veem; nada vai ao Trello', async () => {
    const { ana, edu, ler, escrever, pedidosAoTrello } = await preparado();
    const r1 = await escrever(ana, 'As bases já estão no EDIT RJ?');
    expect(r1.status).toBe(201);
    const c1 = ((await r1.json()) as { comentario: Comentario }).comentario;
    expect(c1).toMatchObject({ fio: null, papel: 'design', autor: { email: 'ana@empresa.com', nome: 'Ana Souza' } });
    const r2 = await escrever(edu, 'Já estão, pode pegar.', c1.id);
    expect(r2.status).toBe(201);
    const daAna = await ler(ana);
    const doEdu = await ler(edu);
    expect(daAna.comentarios.map((c) => [c.texto, c.papel, c.fio])).toEqual([
      ['As bases já estão no EDIT RJ?', 'design', null],
      ['Já estão, pode pegar.', 'edição', c1.id],
    ]);
    expect(doEdu.comentarios).toEqual(daAna.comentarios);
    expect(daAna.escreve).toBe(true);
    // a resposta de uma resposta não vale (o fio é de um nível, como o da escrita)
    const resposta = daAna.comentarios[1];
    expect((await escrever(ana, 'e isso?', resposta.id)).status).toBe(404);
    expect((await escrever(ana, '   ')).status).toBe(400);
    // nada foi ao Trello, nem a leitura
    expect(pedidosAoTrello).toEqual([]);
  });

  it('a Produção que não existe é recusada; quem não comenta (o Convidado) só lê', async () => {
    const { db, ana, escrever } = await preparado();
    expect((await ana('/api/producoes/nao-existe/conversa')).status).toBe(404);
    darPapel(db, 'ana@empresa.com', 'convidado');
    expect((await escrever(ana, 'oi')).status).toBe(403);
  });

  it('a menção: quem é citado ganha o aviso no topo, que leva ao card; some quando ele abre a conversa', async () => {
    const { ana, edu, producao, url, escrever } = await preparado();
    expect((await escrever(ana, '@Edu Lopes a arte 5 vai sair em duas linhas.')).status).toBe(201);
    // quem escreveu não ganha aviso; o citado, sim, pelo card
    const avisos = async (quem: typeof ana) => ((await (await quem('/api/avisos')).json()) as { cards?: Record<string, { n: number }> }).cards ?? {};
    expect(await avisos(ana)).toEqual({});
    expect(await avisos(edu)).toEqual({ [producao]: { n: 1, claquete: 'Novela Sinfonia 20/12 SP' } });
    expect((await edu(`${url}/visto`, { method: 'POST' })).status).toBe(200);
    expect(await avisos(edu)).toEqual({});
  });

  it('os novos desde a última visita: por pessoa e por card, contados a partir do visto', async () => {
    const { ana, edu, url, ler, escrever } = await preparado();
    expect((await ler(edu)).ultimaVisita).toBeNull();
    await escrever(ana, 'primeiro');
    expect((await edu(`${url}/visto`, { method: 'POST' })).status).toBe(200);
    const visita = (await ler(edu)).ultimaVisita;
    expect(visita).toBeTruthy();
    // a Ana nunca abriu a conversa: a visita dela continua vazia
    expect((await ler(ana)).ultimaVisita).toBeNull();
  });

  it('editar: só quem escreveu, a qualquer momento, com a marca "editado"; o administrador não edita o dos outros', async () => {
    const { ana, edu, chefe, ler, escrever, mexer } = await preparado();
    const c = ((await (await escrever(ana, 'a arte 5 em uma linha')).json()) as { comentario: Comentario }).comentario;
    expect(c.editadoEm ?? null).toBeNull();
    expect((await mexer(edu, c.id, 'editar', { texto: 'mudei' })).status).toBe(403);
    expect((await mexer(chefe, c.id, 'editar', { texto: 'mudei' })).status).toBe(403);
    expect((await mexer(ana, c.id, 'editar', { texto: '' })).status).toBe(400);
    const r = await mexer(ana, c.id, 'editar', { texto: 'a arte 5 em duas linhas' });
    expect(r.status).toBe(200);
    const [lido] = (await ler(edu)).comentarios;
    expect(lido.texto).toBe('a arte 5 em duas linhas');
    expect(lido.editadoEm).toBeTruthy();
  });

  it('apagar: quem escreveu e o administrador; o desfazer devolve; os outros são recusados', async () => {
    const { ana, edu, chefe, ler, escrever, mexer, pedidosAoTrello } = await preparado();
    const c = ((await (await escrever(ana, 'vou apagar')).json()) as { comentario: Comentario }).comentario;
    const r = ((await (await escrever(edu, 'resposta', c.id)).json()) as { comentario: Comentario }).comentario;
    expect((await mexer(edu, c.id, 'apagar')).status).toBe(403);
    expect((await mexer(ana, c.id, 'apagar')).status).toBe(200);
    // o comentário apagado leva as respostas junto (voltam no desfazer)
    expect((await ler(edu)).comentarios).toEqual([]);
    expect((await mexer(edu, c.id, 'voltar')).status).toBe(403);
    expect((await mexer(ana, c.id, 'voltar')).status).toBe(200);
    expect((await ler(edu)).comentarios.map((x) => x.id)).toEqual([c.id, r.id]);
    // o administrador apaga o dos outros (e desfaz)
    expect((await mexer(chefe, r.id, 'apagar')).status).toBe(200);
    expect((await ler(ana)).comentarios.map((x) => x.id)).toEqual([c.id]);
    expect((await mexer(chefe, r.id, 'voltar')).status).toBe(200);
    expect((await ler(ana)).comentarios.map((x) => x.id)).toEqual([c.id, r.id]);
    expect((await ler(chefe)).admin).toBe(true);
    expect((await ler(ana)).admin).toBe(false);
    expect(pedidosAoTrello).toEqual([]);
  });
});
