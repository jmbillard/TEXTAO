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

/* Os arquivos da conversa (#526): a imagem sobe antes (…/conversa/arquivo, o arquivo cru e o nome em x-arquivo, como o
   anexo do card) e vai junto do comentário pelo id; o texto fica opcional. Tudo por fora: manda pela API e lê pela API. */
describe('a imagem na conversa do card (#526)', () => {
  // um PNG de 1 x 1 de verdade (a assinatura confere)
  const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
  type Arquivo = { id: string; nome: string; mime: string; tamanho: number; caminho: string };
  const subir = (quem: (c: string, i?: RequestInit) => Promise<Response>, url: string, nome: string, dados: Uint8Array = PNG) =>
    quem(`${url}/arquivo`, { method: 'POST', body: new Uint8Array(dados), headers: { 'content-type': 'application/octet-stream', 'x-arquivo': encodeURIComponent(nome) } });
  const arquivoDe = async (r: Response) => ((await r.json()) as { arquivo: Arquivo }).arquivo;
  const comentar = (quem: (c: string, i?: RequestInit) => Promise<Response>, url: string, corpo: Record<string, unknown>) => quem(url, { method: 'POST', body: JSON.stringify(corpo) });

  it('manda com texto e só com a imagem; quem lê vê a miniatura pelo endereço; nada vai ao Trello', async () => {
    const { ana, edu, url, ler, pedidosAoTrello } = await preparado();
    const r = await subir(ana, url, 'referencia.png');
    expect(r.status).toBe(201);
    const a = await arquivoDe(r);
    expect(a).toMatchObject({ nome: 'referencia.png', mime: 'image/png', tamanho: PNG.length });
    expect((await comentar(ana, url, { texto: 'olha a referência', arquivos: [a.id] })).status).toBe(201);
    const b = await arquivoDe(await subir(ana, url, 'so-a-imagem.png'));
    const soImagem = await comentar(ana, url, { texto: '', arquivos: [b.id] });
    expect(soImagem.status).toBe(201);
    const [com, sem] = (await ler(edu)).comentarios as (Comentario & { arquivos: Arquivo[] })[];
    expect(com.texto).toBe('olha a referência');
    expect(com.arquivos.map((x) => x.nome)).toEqual(['referencia.png']);
    expect(sem.texto).toBe('');
    expect(sem.arquivos.map((x) => x.id)).toEqual([b.id]);
    // o arquivo abre na página, como imagem
    const img = await edu(com.arquivos[0].caminho);
    expect(img.status).toBe(200);
    expect(img.headers.get('content-type')).toBe('image/png');
    expect(img.headers.get('content-disposition')).toMatch(/^inline/);
    expect(Buffer.from(await img.arrayBuffer()).equals(PNG)).toBe(true);
    expect(pedidosAoTrello).toEqual([]);
  });

  it('sem texto e sem arquivo, não sai; o arquivo de outra pessoa, ou já usado, não vai junto', async () => {
    const { ana, edu, url } = await preparado();
    expect((await comentar(ana, url, { texto: ' ', arquivos: [] })).status).toBe(400);
    const a = await arquivoDe(await subir(ana, url, 'da-ana.png'));
    expect((await comentar(edu, url, { texto: 'roubei', arquivos: [a.id] })).status).toBe(400);
    expect((await comentar(ana, url, { arquivos: [a.id] })).status).toBe(201);
    expect((await comentar(ana, url, { texto: 'de novo', arquivos: [a.id] })).status).toBe(400);
  });

  it('recusa acima de 30 MB, o que não é imagem e a imagem de mentira, com o motivo', async () => {
    const { ana, url } = await preparado();
    const grande = await subir(ana, url, 'enorme.png', new Uint8Array(30 * 1024 * 1024 + 1));
    expect(grande.status).toBe(413);
    expect(((await grande.json()) as { erro: string }).erro).toMatch(/enorme\.png é grande demais: a conversa recebe até 30 MB/);
    const pdf = await subir(ana, url, 'roteiro.pdf', Buffer.from('%PDF-1.4'));
    expect(pdf.status).toBe(400);
    expect(((await pdf.json()) as { erro: string }).erro).toMatch(/não é imagem/);
    const falsa = await subir(ana, url, 'falsa.png', Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>'));
    expect(falsa.status).toBe(400);
    expect(((await falsa.json()) as { erro: string }).erro).toMatch(/não parece uma imagem/);
  });

  it('quem não tem a permissão de comentar vê a imagem, mas não manda', async () => {
    const { db, ana, edu, chefe, url, ler } = await preparado();
    const a = await arquivoDe(await subir(ana, url, 'para-todos.png'));
    await comentar(ana, url, { texto: 'veja', arquivos: [a.id] });
    expect((await chefe('/api/configuracao/papeis', { method: 'POST', body: JSON.stringify({ acao: 'criar', nome: 'Só vê', permissoes: ['ver'] }) })).status).toBe(200);
    darPapel(db, 'edu@empresa.com', 'so-ve');
    const lida = await ler(edu);
    expect(lida.escreve).toBe(false);
    const [c] = lida.comentarios as (Comentario & { arquivos: Arquivo[] })[];
    expect((await edu(c.arquivos[0].caminho)).status).toBe(200);
    expect((await subir(edu, url, 'nao-vai.png')).status).toBe(403);
  });

  it('apagar o comentário apaga a imagem; o desfazer devolve os dois', async () => {
    const { ana, edu, url, ler, mexer } = await preparado();
    const a = await arquivoDe(await subir(ana, url, 'errada.png'));
    const c = ((await (await comentar(ana, url, { texto: 'mandei errado', arquivos: [a.id] })).json()) as { comentario: Comentario }).comentario;
    expect((await mexer(ana, c.id, 'apagar')).status).toBe(200);
    expect((await ler(edu)).comentarios).toEqual([]);
    expect((await edu(a.caminho)).status).toBe(404);
    expect((await mexer(ana, c.id, 'voltar')).status).toBe(200);
    const [devolvido] = (await ler(edu)).comentarios as (Comentario & { arquivos: Arquivo[] })[];
    expect(devolvido.arquivos.map((x) => x.id)).toEqual([a.id]);
    expect((await edu(a.caminho)).status).toBe(200);
  });

  it('o aviso da menção diz o texto e "uma imagem"', async () => {
    const { ana, edu, url } = await preparado();
    const a = await arquivoDe(await subir(ana, url, 'print.png'));
    expect((await comentar(ana, url, { texto: '@Edu Lopes olha o print', arquivos: [a.id] })).status).toBe(201);
    const { avisos } = (await (await edu('/api/inicio/avisos')).json()) as { avisos: { tipo: string; texto: string; arquivos?: string }[] };
    expect(avisos.find((x) => x.tipo === 'mencao')).toMatchObject({ texto: '@Edu Lopes olha o print', arquivos: 'uma imagem' });
  });
});
