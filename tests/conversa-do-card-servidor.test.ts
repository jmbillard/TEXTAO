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

async function preparado({ env = {}, buscarNoN8n }: { env?: Record<string, string>; buscarNoN8n?: typeof fetch } = {}) {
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
  const app = criarApp({ db, env: { ...ENV, ...env }, ...(buscarNoN8n ? { buscarNoN8n } : {}), buscarNoTeable: teable, abrirPg: teable.abrirPg, cadastros: (env: Record<string, string>) => criarCadastros(env, { buscar: teable }), trello: (env: unknown, deps: Record<string, unknown>) => criarTrello(env, { ...deps, buscar }) });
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

  it('recusa acima de 30 MB e o arquivo de mentira (a imagem e o PDF que não conferem), com o motivo', async () => {
    const { ana, url } = await preparado();
    const grande = await subir(ana, url, 'enorme.png', new Uint8Array(30 * 1024 * 1024 + 1));
    expect(grande.status).toBe(413);
    expect(((await grande.json()) as { erro: string }).erro).toMatch(/enorme\.png é grande demais: a conversa recebe até 30 MB/);
    const falsa = await subir(ana, url, 'falsa.png', Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>'));
    expect(falsa.status).toBe(400);
    expect(((await falsa.json()) as { erro: string }).erro).toMatch(/não parece uma imagem/);
    const pdfFalso = await subir(ana, url, 'falso.pdf', Buffer.from('não sou PDF'));
    expect(pdfFalso.status).toBe(400);
    expect(((await pdfFalso.json()) as { erro: string }).erro).toMatch(/não parece um PDF/);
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

/* Qualquer arquivo na conversa (#527): o que não é imagem vai como arquivo. O PDF abre na página, como nos anexos do
   card; o resto baixa com o nome original. O SVG, o
   HTML e o tipo desconhecido vão num tipo que o navegador não roda; a assinatura só barra o tipo conhecido que não
   confere. */
describe('qualquer arquivo na conversa do card (#527)', () => {
  type Arquivo = { id: string; nome: string; mime: string; tamanho: number; caminho: string };
  const subir = (quem: (c: string, i?: RequestInit) => Promise<Response>, url: string, nome: string, dados: Uint8Array) =>
    quem(`${url}/arquivo`, { method: 'POST', body: new Uint8Array(dados), headers: { 'content-type': 'application/octet-stream', 'x-arquivo': encodeURIComponent(nome) } });
  const arquivoDe = async (r: Response) => ((await r.json()) as { arquivo: Arquivo }).arquivo;
  const comentar = (quem: (c: string, i?: RequestInit) => Promise<Response>, url: string, corpo: Record<string, unknown>) => quem(url, { method: 'POST', body: JSON.stringify(corpo) });
  // o docx é um ZIP: o começo PK basta (a assinatura do Office não é conferida)
  const PDF = Buffer.from('%PDF-1.4\n%fictício\n');
  const DOCX = Buffer.from([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00, 0x06, 0x00]);
  const DESCONHECIDO = Buffer.from([0x00, 0x13, 0x37, 0x42, 0x99]);
  const SVG = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"><script>alert(2)</script></svg>');
  const HTML = Buffer.from('<!doctype html><script>alert(1)</script>');

  /** Manda o arquivo num comentário e lê de volta, como quem lê a conversa. */
  async function mandarELer(nome: string, dados: Uint8Array) {
    const { ana, edu, url, ler } = await preparado();
    const r = await subir(ana, url, nome, dados);
    expect(r.status).toBe(201);
    const a = await arquivoDe(r);
    expect((await comentar(ana, url, { arquivos: [a.id] })).status).toBe(201);
    const [c] = (await ler(edu)).comentarios as (Comentario & { arquivos: Arquivo[] })[];
    const lido = await edu(c.arquivos[0].caminho);
    return { a, lidos: c.arquivos, lido };
  }

  it('o PDF abre na página, como nos anexos do card, sem o navegador adivinhar o tipo', async () => {
    const { a, lido } = await mandarELer('roteiro da chamada.pdf', PDF);
    expect(a).toMatchObject({ mime: 'application/pdf', tamanho: PDF.length });
    expect(lido.status).toBe(200);
    expect(lido.headers.get('content-type')).toBe('application/pdf');
    expect(lido.headers.get('content-disposition')).toBe(`inline; filename="roteiro da chamada.pdf"; filename*=UTF-8''${encodeURIComponent('roteiro da chamada.pdf')}`);
    expect(lido.headers.get('x-content-type-options')).toBe('nosniff');
    expect(Buffer.from(await lido.arrayBuffer()).equals(PDF)).toBe(true);
  });

  it.each([
    ['o arquivo do Office', 'orçamento final.docx', DOCX, 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
    ['o tipo desconhecido', 'projeto.aep', DESCONHECIDO, 'application/octet-stream'],
  ])('%s vira o arquivo do comentário e baixa com o nome original', async (_, nome, dados, mime) => {
    const { a, lidos, lido } = await mandarELer(nome as string, dados as Uint8Array);
    expect(a).toMatchObject({ nome, mime, tamanho: (dados as Uint8Array).length });
    expect(lidos.map((x) => x.nome)).toEqual([nome]);
    expect(lido.status).toBe(200);
    expect(lido.headers.get('content-type')).toBe(mime);
    expect(lido.headers.get('content-disposition')).toBe(`attachment; filename="${(nome as string).replace(/[^\x20-\x7e]/g, '_')}"; filename*=UTF-8''${encodeURIComponent(nome as string)}`);
    expect(Buffer.from(await lido.arrayBuffer()).equals(Buffer.from(dados as Uint8Array))).toBe(true);
  });

  it.each([
    ['o SVG', 'desenho.svg', SVG],
    ['o HTML', 'pagina.html', HTML],
  ])('%s só baixa: num tipo que não roda, sem o navegador adivinhar', async (_, nome, dados) => {
    const { a, lido } = await mandarELer(nome as string, dados as Uint8Array);
    expect(a.mime).toBe('application/octet-stream');
    expect(lido.status).toBe(200);
    expect(lido.headers.get('content-type')).toBe('application/octet-stream');
    expect(lido.headers.get('content-disposition')).toMatch(/^attachment; /);
    expect(lido.headers.get('x-content-type-options')).toBe('nosniff');
  });

  it('o aviso da menção diz o nome do arquivo; com vários, as contas', async () => {
    const { ana, edu, url } = await preparado();
    const pdf = await arquivoDe(await subir(ana, url, 'roteiro.pdf', PDF));
    expect((await comentar(ana, url, { texto: '@Edu Lopes o roteiro', arquivos: [pdf.id] })).status).toBe(201);
    const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
    const varios = [await subir(ana, url, 'print.png', PNG), await subir(ana, url, 'a.pdf', PDF), await subir(ana, url, 'b.docx', DOCX)];
    const ids = await Promise.all(varios.map(async (r) => (await arquivoDe(r)).id));
    expect((await comentar(ana, url, { texto: '@Edu Lopes tudo junto', arquivos: ids })).status).toBe(201);
    const { avisos } = (await (await edu('/api/inicio/avisos')).json()) as { avisos: { tipo: string; texto: string; arquivos?: string }[] };
    const mencoes = avisos.filter((x) => x.tipo === 'mencao');
    expect(mencoes.find((x) => x.texto === '@Edu Lopes o roteiro')).toMatchObject({ arquivos: 'roteiro.pdf' });
    expect(mencoes.find((x) => x.texto === '@Edu Lopes tudo junto')).toMatchObject({ arquivos: 'uma imagem e dois arquivos' });
  });
});

/* A mensagem de voz (#529): o áudio gravado no navegador sobe como os outros arquivos, com a duração em ms no cabeçalho
   x-duracao, e volta com ela. O servidor aceita até 5 minutos, com uma folga, e entrega o áudio para tocar na página, por
   pedaços (o player do Safari pede assim). */
describe('a mensagem de voz na conversa do card (#529)', () => {
  type Arquivo = { id: string; nome: string; mime: string; tamanho: number; caminho: string; duracao?: number };
  type Quem = (c: string, i?: RequestInit) => Promise<Response>;
  // o começo de um webm de mentira (a assinatura do áudio não é conferida)
  const VOZ = Buffer.from([0x1a, 0x45, 0xdf, 0xa3, ...Array.from({ length: 60 }, (_, i) => i)]);
  const subirVoz = (quem: Quem, url: string, nome: string, duracao: string | number, dados: Uint8Array = VOZ) =>
    quem(`${url}/arquivo`, { method: 'POST', body: new Uint8Array(dados), headers: { 'content-type': 'application/octet-stream', 'x-arquivo': encodeURIComponent(nome), 'x-duracao': String(duracao) } });
  const arquivoDe = async (r: Response) => ((await r.json()) as { arquivo: Arquivo }).arquivo;
  const comentar = (quem: Quem, url: string, corpo: Record<string, unknown>) => quem(url, { method: 'POST', body: JSON.stringify(corpo) });

  it('manda e lê a voz com a duração; o áudio toca na página, por pedaços, sem o navegador adivinhar o tipo', async () => {
    const { ana, edu, url, ler } = await preparado();
    const r = await subirVoz(ana, url, 'voz-08-12-14h05.weba', 42_300);
    expect(r.status).toBe(201);
    const a = await arquivoDe(r);
    expect(a).toMatchObject({ nome: 'voz-08-12-14h05.weba', mime: 'audio/webm', tamanho: VOZ.length, duracao: 42_300 });
    expect((await comentar(ana, url, { arquivos: [a.id] })).status).toBe(201);
    const [c] = (await ler(edu)).comentarios as (Comentario & { arquivos: Arquivo[] })[];
    expect(c.arquivos).toEqual([a]);
    const lido = await edu(a.caminho);
    expect(lido.status).toBe(200);
    expect(lido.headers.get('content-type')).toBe('audio/webm');
    expect(lido.headers.get('content-disposition')).toMatch(/^inline; /);
    expect(lido.headers.get('x-content-type-options')).toBe('nosniff');
    expect(lido.headers.get('accept-ranges')).toBe('bytes');
    // o anexo já é comprimido: nunca em gzip, nem o pedaço dele (o fetch daqui aceita gzip)
    expect(lido.headers.get('content-encoding')).toBeNull();
    expect(Buffer.from(await lido.arrayBuffer()).equals(VOZ)).toBe(true);
    const pedaco = await edu(a.caminho, { headers: { range: 'bytes=4-9' } });
    expect(pedaco.status).toBe(206);
    expect(pedaco.headers.get('content-encoding')).toBeNull();
    expect(pedaco.headers.get('content-range')).toBe(`bytes 4-9/${VOZ.length}`);
    expect(Buffer.from(await pedaco.arrayBuffer()).equals(VOZ.subarray(4, 10))).toBe(true);
    const fim = await edu(a.caminho, { headers: { range: 'bytes=60-' } });
    expect(fim.status).toBe(206);
    expect(Buffer.from(await fim.arrayBuffer()).equals(VOZ.subarray(60))).toBe(true);
    expect((await edu(a.caminho, { headers: { range: `bytes=${VOZ.length}-` } })).status).toBe(416);
  });

  it('a voz do Safari (m4a) vai como audio/mp4', async () => {
    const { ana, url } = await preparado();
    expect(await arquivoDe(await subirVoz(ana, url, 'voz-08-12-14h05.m4a', 9_000))).toMatchObject({ mime: 'audio/mp4', duracao: 9_000 });
  });

  it('aceita até 5 minutos com folga; recusa acima, a duração malformada e a duração em arquivo que não é áudio', async () => {
    const { ana, url } = await preparado();
    expect((await subirVoz(ana, url, 'voz.weba', 5 * 60_000 + 800)).status).toBe(201);
    const longa = await subirVoz(ana, url, 'voz.weba', 6 * 60_000);
    expect(longa.status).toBe(400);
    expect(((await longa.json()) as { erro: string }).erro).toBe('A mensagem de voz tem 6:00: a conversa recebe até 5:00.');
    for (const ruim of ['abc', '0', '-3']) expect((await subirVoz(ana, url, 'voz.weba', ruim)).status).toBe(400);
    const pdf = await subirVoz(ana, url, 'roteiro.pdf', 1_000, Buffer.from('%PDF-1.4\n'));
    expect(pdf.status).toBe(400);
    expect(((await pdf.json()) as { erro: string }).erro).toBe('Só o áudio leva a duração.');
  });

  it('o aviso da menção diz "mensagem de voz, 0:42"; junto de outros, as contas', async () => {
    const { ana, edu, url } = await preparado();
    const voz = await arquivoDe(await subirVoz(ana, url, 'voz.weba', 42_300));
    expect((await comentar(ana, url, { texto: '@Edu Lopes ouve aí', arquivos: [voz.id] })).status).toBe(201);
    const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
    const imagem = await arquivoDe(await ana(`${url}/arquivo`, { method: 'POST', body: new Uint8Array(PNG), headers: { 'content-type': 'application/octet-stream', 'x-arquivo': 'print.png' } }));
    const outra = await arquivoDe(await subirVoz(ana, url, 'voz.m4a', 3_000));
    expect((await comentar(ana, url, { texto: '@Edu Lopes tudo junto', arquivos: [imagem.id, outra.id] })).status).toBe(201);
    const { avisos } = (await (await edu('/api/inicio/avisos')).json()) as { avisos: { tipo: string; texto: string; arquivos?: string }[] };
    const mencoes = avisos.filter((x) => x.tipo === 'mencao');
    expect(mencoes.find((x) => x.texto === '@Edu Lopes ouve aí')).toMatchObject({ arquivos: 'mensagem de voz, 0:42' });
    expect(mencoes.find((x) => x.texto === '@Edu Lopes tudo junto')).toMatchObject({ arquivos: 'uma imagem e uma mensagem de voz' });
  });
});

/* A transcrição da mensagem de voz (#531): depois que a voz sobe, o PROMeiro manda o áudio ao fluxo do n8n (o endereço vem
   de N8N_VOZ_TRANSCREVER) e grava o texto que volta junto da mensagem. Aqui o n8n é falso: guarda o que recebeu e responde
   o que o teste manda. Sem o fluxo, ou com o n8n fora, a voz fica sem transcrição e sem erro. */
describe('a transcrição da mensagem de voz (#531)', () => {
  type Quem = (c: string, i?: RequestInit) => Promise<Response>;
  type Arquivo = { id: string; nome: string; transcricao?: string; transcrevendo?: boolean; duracao?: number };
  const FLUXO = 'http://n8n.falso/webhook/transcrever';
  const VOZ = Buffer.from([0x1a, 0x45, 0xdf, 0xa3, ...Array.from({ length: 60 }, (_, i) => i)]);
  const subirVoz = (quem: Quem, url: string, nome = 'voz-08-12-14h05.weba', duracao = 42_300) =>
    quem(`${url}/arquivo`, { method: 'POST', body: new Uint8Array(VOZ), headers: { 'content-type': 'application/octet-stream', 'x-arquivo': encodeURIComponent(nome), 'x-duracao': String(duracao) } });
  const arquivoDe = async (r: Response) => ((await r.json()) as { arquivo: Arquivo }).arquivo;
  const comentar = (quem: Quem, url: string, corpo: Record<string, unknown>) => quem(url, { method: 'POST', body: JSON.stringify(corpo) });
  const lidos = async (quem: Quem, url: string) => ((await (await quem(url)).json()) as { comentarios: { arquivos: Arquivo[] }[] }).comentarios.flatMap((c) => c.arquivos);
  /** Espera (até 1 s) a condição valer. */
  const ate = async (cond: () => boolean | Promise<boolean>) => {
    for (let i = 0; i < 100 && !(await cond()); i++) await new Promise((ok) => setTimeout(ok, 10));
  };
  /** Espera a voz sair do "a caminho" (com texto ou sem). */
  const ateTerminar = async (quem: Quem, url: string) => {
    await ate(async () => (await lidos(quem, url))[0]?.transcrevendo !== true);
    return (await lidos(quem, url))[0];
  };

  /** O n8n falso: anota os pedidos (o endereço, o áudio e os campos) e responde com `responder`. */
  function n8nFalso(responder: () => Response | Promise<Response>) {
    const pedidos: { endereco: string; metodo: string; audio: Uint8Array; campos: Record<string, string>; nomeDoAudio: string; tipoDoAudio: string }[] = [];
    const buscar = async (endereco: string, init: RequestInit = {}) => {
      expect(new Headers(init.headers).get('user-agent')).toMatch(/^Mozilla\/5\.0 \(compatible; PROMeiro\//);
      const form = init.body as FormData;
      const audio = form.get('audio') as File;
      pedidos.push({
        endereco,
        metodo: init.method ?? 'GET',
        audio: new Uint8Array(await audio.arrayBuffer()),
        nomeDoAudio: audio.name,
        tipoDoAudio: audio.type,
        campos: Object.fromEntries([...form.entries()].filter(([, v]) => typeof v === 'string').map(([k, v]) => [k, String(v)])),
      });
      return responder();
    };
    return { buscar: buscar as unknown as typeof fetch, pedidos };
  }

  it('o áudio vai ao fluxo, o texto volta e é gravado junto da mensagem; o aviso da menção mostra o começo dele', async () => {
    const n8n = n8nFalso(() => Response.json({ texto: '  Oi Edu, preciso que você confira o chroma da abertura.  ' }));
    const { ana, edu, url } = await preparado({ env: { N8N_VOZ_TRANSCREVER: FLUXO }, buscarNoN8n: n8n.buscar });
    const voz = await arquivoDe(await subirVoz(ana, url));
    await ate(() => n8n.pedidos.length > 0);
    expect(n8n.pedidos).toHaveLength(1);
    expect(n8n.pedidos[0]).toMatchObject({ endereco: FLUXO, metodo: 'POST', nomeDoAudio: 'voz-08-12-14h05.webm', tipoDoAudio: 'audio/webm', campos: { nome: 'voz-08-12-14h05.weba', mime: 'audio/webm', duracao_ms: '42300' } });
    expect([...n8n.pedidos[0].audio]).toEqual([...VOZ]);
    expect((await comentar(ana, url, { texto: '@Edu Lopes ouve aí', arquivos: [voz.id] })).status).toBe(201);
    const pronto = await ateTerminar(ana, url);
    expect(pronto).toMatchObject({ id: voz.id, transcricao: 'Oi Edu, preciso que você confira o chroma da abertura.' });
    expect(pronto.transcrevendo).toBeUndefined();
    const { avisos } = (await (await edu('/api/inicio/avisos')).json()) as { avisos: { tipo: string; arquivos?: string }[] };
    expect(avisos.find((x) => x.tipo === 'mencao')?.arquivos).toBe('mensagem de voz, 0:42: “Oi Edu, preciso que você confira o chroma da abertura.”');
  });

  it('o Whisper não aceita .weba: o áudio vai com a extensão .webm, e o nome guardado continua o da mensagem', async () => {
    const n8n = n8nFalso(() => Response.json({ texto: 'ok' }));
    const { ana, url } = await preparado({ env: { N8N_VOZ_TRANSCREVER: FLUXO }, buscarNoN8n: n8n.buscar });
    const voz = await arquivoDe(await subirVoz(ana, url, 'voz-08-12-14h05.weba'));
    await ate(() => n8n.pedidos.length > 0);
    expect(n8n.pedidos[0].nomeDoAudio).toBe('voz-08-12-14h05.webm');
    expect(n8n.pedidos[0].campos.nome).toBe('voz-08-12-14h05.weba');
    expect(voz.nome).toBe('voz-08-12-14h05.weba');
  });

  it('enquanto o texto não volta, a mensagem diz que a transcrição está a caminho; ao voltar, vira o texto', async () => {
    let soltar: (r: Response) => void = () => {};
    const n8n = n8nFalso(() => new Promise<Response>((ok) => (soltar = ok)));
    const { ana, url } = await preparado({ env: { N8N_VOZ_TRANSCREVER: FLUXO }, buscarNoN8n: n8n.buscar });
    const voz = await arquivoDe(await subirVoz(ana, url));
    expect((await comentar(ana, url, { texto: '', arquivos: [voz.id] })).status).toBe(201);
    await ate(() => n8n.pedidos.length > 0);
    const [a] = await lidos(ana, url);
    expect(a).toMatchObject({ id: voz.id, transcrevendo: true });
    expect(a.transcricao).toBeUndefined();
    soltar(Response.json({ texto: 'Já vai.' }));
    expect(await ateTerminar(ana, url)).toMatchObject({ transcricao: 'Já vai.' });
  });

  it('sem o fluxo configurado, a voz funciona sem transcrição e sem o "a caminho"', async () => {
    const n8n = n8nFalso(() => Response.json({ texto: 'não devia chamar' }));
    const { ana, url } = await preparado({ buscarNoN8n: n8n.buscar });
    const voz = await arquivoDe(await subirVoz(ana, url));
    expect((await comentar(ana, url, { texto: 'oi', arquivos: [voz.id] })).status).toBe(201);
    await new Promise((ok) => setTimeout(ok, 50));
    expect(n8n.pedidos).toHaveLength(0);
    const [lido] = await lidos(ana, url);
    expect(lido).toMatchObject({ id: voz.id, duracao: 42_300 });
    expect(lido.transcricao).toBeUndefined();
    expect(lido.transcrevendo).toBeUndefined();
  });

  it.each([
    ['o n8n responde com erro', () => new Response('quebrou', { status: 500 })],
    ['o n8n responde com lixo', () => new Response('<html>oi</html>', { status: 200 })],
    ['o n8n responde sem texto', () => Response.json({ texto: '   ' })],
    ['o n8n está fora', () => Promise.reject(new Error('ECONNREFUSED'))],
  ])('com falha (%s), a mensagem de voz fica sem transcrição e sem erro', async (_motivo, responder) => {
    const n8n = n8nFalso(responder as () => Response | Promise<Response>);
    const { ana, url } = await preparado({ env: { N8N_VOZ_TRANSCREVER: FLUXO }, buscarNoN8n: n8n.buscar });
    const voz = await arquivoDe(await subirVoz(ana, url));
    expect((await comentar(ana, url, { texto: '', arquivos: [voz.id] })).status).toBe(201);
    await ate(() => n8n.pedidos.length > 0);
    const lido = await ateTerminar(ana, url);
    expect(lido).toMatchObject({ id: voz.id, duracao: 42_300 });
    expect(lido.transcricao).toBeUndefined();
    expect(lido.transcrevendo).toBeUndefined();
  });

  it('só a mensagem de voz é transcrita: o áudio do clipe (sem duração) não vai ao n8n', async () => {
    const n8n = n8nFalso(() => Response.json({ texto: 'x' }));
    const { ana, url } = await preparado({ env: { N8N_VOZ_TRANSCREVER: FLUXO }, buscarNoN8n: n8n.buscar });
    await ana(`${url}/arquivo`, { method: 'POST', body: new Uint8Array(VOZ), headers: { 'content-type': 'application/octet-stream', 'x-arquivo': 'trilha.mp3' } });
    await new Promise((ok) => setTimeout(ok, 50));
    expect(n8n.pedidos).toHaveLength(0);
  });
});
